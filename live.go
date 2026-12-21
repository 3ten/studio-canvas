package main

import (
	"context"
	"encoding/json"
	"net/http"
	"time"

	"github.com/coder/websocket"
	"github.com/coder/websocket/wsjson"
	"github.com/jmoiron/sqlx"
)

// A review link never authorizes file access, login or edits to frame content.
func (s store) reviewLink(pid int64, endpoint string) M {
	key := token()
	s.exec("DELETE FROM comment_grants WHERE expires<=?", time.Now().Unix())
	s.exec("INSERT INTO comment_grants VALUES(?,?,?)", hash(key), pid, time.Now().Add(8*time.Hour).Unix())
	return M{"url": endpoint + "/api/comments", "key": key}
}
func (s store) annotations(pid int64) (int64, []M) {
	marks := []M{}
	row := s.one("SELECT revision,marks FROM annotations WHERE project=?", pid)
	if row == nil {
		return 0, marks
	}
	check(json.Unmarshal([]byte(row["marks"].(string)), &marks))
	return id(row, "revision"), marks
}
func (s store) commentState(pid int64) M {
	rev, marks := s.annotations(pid)
	comments := []M{}
	for _, v := range marks {
		if v["type"] == "comment" {
			comments = append(comments, v)
		}
	}
	return M{"revision": rev, "comments": comments}
}

// Compare only the edited comment. Independent changes and duplicate retries are safe.
func (s store) patchComments(pid int64, ops []M) M {
	if len(ops) == 0 || len(ops) > 500 {
		fail(400, "Invalid patch")
	}
	rev, marks := s.annotations(pid)
	changed := false
	for _, op := range ops {
		key := field(op, "id", 512)
		var old M
		at := -1
		for i, v := range marks {
			if v["id"] == key {
				old = v
				at = i
				break
			}
		}
		if old != nil && old["type"] != "comment" {
			fail(403, "Comments only")
		}
		next, _ := op["after"].(M)
		if encode(old) == encode(next) {
			continue
		}
		if encode(old) != encode(op["before"]) {
			fail(409, "Комментарий уже изменён в другом окне")
		}
		if next == nil {
			if op["after"] != nil {
				fail(400, "Invalid comment")
			}
			marks = append(marks[:at], marks[at+1:]...)
		} else {
			if next["type"] != "comment" || next["id"] != key {
				fail(400, "Invalid comment")
			}
			field(next, "text", 16000)
			number(next, "x")
			number(next, "y")
			if next["artifact"] != nil && s.one("SELECT 1 FROM versions v JOIN artifacts a ON a.id=v.artifact WHERE a.project=? AND a.id=? AND v.id=?", pid, id(next, "artifact"), id(next, "version")) == nil {
				fail(400, "Экран ещё не сохранён в проекте")
			}
			if at < 0 {
				marks = append(marks, next)
			} else {
				marks[at] = next
			}
		}
		changed = true
	}
	if changed {
		s.exec("INSERT OR REPLACE INTO annotations VALUES(?,?,?)", pid, rev+1, encode(marks))
		s.exec("INSERT INTO changes(uid,revision) SELECT owner,1 FROM projects WHERE id=? ON CONFLICT(uid) DO UPDATE SET revision=revision+1", pid)
	}
	return s.commentState(pid)
}
func socketPatch(db *sqlx.DB, pid int64, ops []M) (out M) {
	defer func() {
		if r := recover(); r != nil {
			out = M{"error": "Не удалось записать комментарий"}
			if p, ok := r.(problem); ok {
				out["error"] = p.Message
			}
		}
	}()
	return transaction(db, func(tx store) any { return tx.patchComments(pid, ops) }).(M)
}
func commentSocket(db *sqlx.DB, w http.ResponseWriter, r *http.Request) {
	// Sandboxed previews have opaque origins. Never use cookies here. Authenticate
	// with an expiring board-specific grant in the first message, outside the URL.
	c, err := websocket.Accept(w, r, &websocket.AcceptOptions{InsecureSkipVerify: true})
	if err != nil {
		return
	}
	defer c.CloseNow()
	defer func() { recover() }()
	c.SetReadLimit(1 << 20)
	auth, stop := context.WithTimeout(r.Context(), 5*time.Second)
	defer stop()
	var hello struct{ Key string }
	if wsjson.Read(auth, c, &hello) != nil || hello.Key == "" {
		return
	}
	s := store{db}
	grant := s.one("SELECT project,expires FROM comment_grants WHERE digest=? AND expires>?", hash(hello.Key), time.Now().Unix())
	if grant == nil {
		c.Close(websocket.StatusPolicyViolation, "Expired")
		return
	}
	pid := id(grant, "project")
	ctx, cancel := context.WithDeadline(r.Context(), time.Unix(id(grant, "expires"), 0))
	defer cancel()
	send := func(m M) bool {
		write, done := context.WithTimeout(ctx, 5*time.Second)
		defer done()
		return wsjson.Write(write, c, m) == nil
	}
	type patch struct {
		Seq int64
		Ops []M
	}
	messages := make(chan patch)
	go func() {
		defer close(messages)
		for {
			var p patch
			if wsjson.Read(ctx, c, &p) != nil {
				return
			}
			select {
			case messages <- p:
			case <-ctx.Done():
				return
			}
		}
	}()
	tick := time.NewTicker(600 * time.Millisecond)
	defer tick.Stop()
	state := s.commentState(pid)
	if !send(state) {
		return
	}
	rev := id(state, "revision")
	for {
		select {
		case <-ctx.Done():
			return
		case p, ok := <-messages:
			if !ok {
				return
			}
			result := socketPatch(db, pid, p.Ops)
			result["ack"] = p.Seq
			if !send(result) {
				return
			}
			if result["error"] == nil {
				rev = id(result, "revision")
			}
		case <-tick.C:
			if s.one("SELECT 1 FROM comment_grants WHERE digest=?", hash(hello.Key)) == nil {
				return
			}
			row := s.one("SELECT revision FROM annotations WHERE project=?", pid)
			if row != nil && id(row, "revision") != rev {
				state = s.commentState(pid)
				rev = id(state, "revision")
				if !send(state) {
					return
				}
			}
		}
	}
}

// Browser clients authenticate on the same origin. Only send revision numbers.
// Each MCP process can use its own port against the same SQLite database.
func revisionSocket(db *sqlx.DB, w http.ResponseWriter, r *http.Request, sid string, team bool) {
	c, err := websocket.Accept(w, r, nil)
	if err != nil {
		return
	}
	defer c.CloseNow()
	defer func() { recover() }()
	c.SetReadLimit(2048)
	ctx, done := context.WithTimeout(r.Context(), 5*time.Second)
	defer done()
	var hello struct{ Session string }
	if wsjson.Read(ctx, c, &hello) != nil {
		return
	}
	if hello.Session != "" {
		sid = hello.Session
	}
	s := store{db}
	session := hash(sid)
	closed := c.CloseRead(r.Context())
	ticker := time.NewTicker(600 * time.Millisecond)
	defer ticker.Stop()
	last := int64(-1)
	for {
		row := s.one("SELECT uid FROM sessions WHERE token=? AND expires>?", session, time.Now().Unix())
		if row == nil {
			return
		}
		uid := id(row, "uid")
		if team {
			if s.one("SELECT 1 FROM team_members WHERE uid=?", uid) == nil {
				return
			}
			uid = teamSpace(s)
		}
		rev := id(s.one("SELECT coalesce(max(revision),0) AS rev FROM changes WHERE uid=?", uid), "rev")
		if last != rev {
			write, cancel := context.WithTimeout(closed, 5*time.Second)
			err := wsjson.Write(write, c, M{"revision": rev})
			cancel()
			if err != nil {
				return
			}
			last = rev
		}
		select {
		case <-closed.Done():
			return
		case <-ticker.C:
		}
	}
}
