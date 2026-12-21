package main

import (
	"bufio"
	"encoding/json"
	"fmt"
	"github.com/jmoiron/sqlx"
	"io"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"time"
)

func exportBoard(p M, scope string) string {
	frames := []M{}
	for _, a := range p["artifacts"].([]M) {
		vs := a["versions"].([]M)
		if len(vs) == 0 {
			continue
		}
		v := vs[len(vs)-1]
		frames = append(frames, M{"id": a["id"], "kind": a["kind"], "layout": a["layout"], "title": a["title"], "versions": []M{{"id": v["id"], "content": v["content"], "status": v["status"]}}})
	}
	payload := M{"id": p["id"], "name": p["name"], "marks": p["marks"], "revision": p["revision"], "viewScope": hash(scope), "artifacts": frames}
	page := strings.NewReplacer("@@CANVAS@@", asset("static/canvas.js"), "@@PROJECT@@", encode(payload)).Replace(asset("inline.html"))
	path := filepath.Join(must(os.MkdirTemp("", "studio-")), "canvas.html")
	check(os.WriteFile(path, []byte(page), 0600))
	return path
}
func (s store) call(cfg []string, name string, m M) any {
	envID, project, title, root := cfg[0], cfg[1], cfg[2], cfg[3]
	space := s.one("SELECT uid FROM spaces WHERE environment=? AND external=?", envID, project)
	var uid int64
	if space == nil {
		uid = s.insert("INSERT INTO users(name) VALUES(?)", "T3 · "+title+" · "+token()[:12])
		s.exec("INSERT INTO spaces VALUES(?,?,?)", envID, project, uid)
		s.exec("INSERT INTO projects(owner,name) VALUES(?,?)", uid, title)
	} else {
		uid = id(space, "uid")
	}
	switch name {
	case "canvas_open":
		v := token()
		s.exec("INSERT INTO tickets VALUES(?,?,?)", hash(v), uid, time.Now().Unix()+300)
		return M{"url": "http://127.0.0.1:" + env("PORT", "8765") + "/#ticket=" + v}
	case "canvas_create":
		return M{"id": s.insert("INSERT INTO projects(owner,name) VALUES(?,?)", uid, field(m, "title", 120))}
	case "canvas_read":
		if m["canvas"] == nil {
			return s.boards(uid, false)
		}
	}
	pid := id(s.one("SELECT min(id) AS id FROM projects WHERE owner=?", uid), "id")
	if m["canvas"] != nil {
		pid = id(m, "canvas")
	}
	s.owner(uid, pid)
	data := M{"project": pid, "title": m["title"], "kind": m["kind"], "content": m["content"]}
	switch name {
	case "canvas_get_feedback", "canvas_resolve_comment", "canvas_import_feedback":
		return s.feedback(pid, name, m)
	case "canvas_move_frame", "canvas_set_status":
		m["project"] = pid
		if name == "canvas_move_frame" {
			return s.move(uid, m)
		}
		return s.status(uid, m)
	case "canvas_read", "canvas_render":
		for _, b := range s.boards(uid, true) {
			if b["id"] == pid {
				if name == "canvas_read" {
					return b
				}
				scope := "[" + encode(envID) + ", " + encode(project) + ", " + encode(pid) + "]"
				return M{"path": exportBoard(b, scope)}
			}
		}
	case "canvas_add_frame", "canvas_screenshot":
		thread := field(m, "thread", 512)
		if name == "canvas_screenshot" {
			r := must(os.OpenRoot(root))
			defer r.Close()
			f := must(r.Open(field(m, "path", 4096)))
			defer f.Close()
			if !must(f.Stat()).Mode().IsRegular() {
				fail(400, "Expected a regular file")
			}
			data["kind"] = "html"
			data["content"] = screenshot(must(io.ReadAll(io.LimitReader(f, (8<<20)+1))))
		}
		result := s.save(uid, data, "")
		s.exec("INSERT INTO origins VALUES(?,?)", result["id"], "t3-thread://v2/"+url.PathEscape(envID)+"/"+url.PathEscape(thread))
		return result
	case "canvas_update_frame", "canvas_restore":
		aid := id(m, "artifact")
		a := s.one("SELECT title,kind FROM artifacts WHERE id=? AND project=?", aid, pid)
		if a == nil {
			fail(404, "Frame not found")
		}
		data["artifact"] = aid
		data["base"] = id(m, "base")
		data["title"] = a["title"]
		data["kind"] = a["kind"]
		if name == "canvas_restore" {
			data["content"] = s.one("SELECT content FROM versions WHERE id=? AND artifact=?", id(m, "version"), aid)["content"]
		}
		return s.save(uid, data, "")
	}
	fail(400, "Unknown tool")
	return nil
}
func reply(db *sqlx.DB, cfg []string, msg M) (out M) {
	out = M{"jsonrpc": "2.0", "id": msg["id"]}
	defer func() {
		if e := recover(); e != nil {
			reason := "Could not process request"
			if p, ok := e.(problem); ok {
				reason = p.Message
			}
			out["result"] = M{"isError": true, "content": []M{{"type": "text", "text": reason}}}
		}
	}()
	params, _ := msg["params"].(M)
	switch msg["method"] {
	case "initialize":
		out["result"] = M{"protocolVersion": params["protocolVersion"], "capabilities": M{"tools": M{}}, "serverInfo": M{"name": "studio", "version": version}, "instructions": "For visual design use canvas_read first, save frames, then canvas_render and T3 html_preview/html_render. Never include secrets."}
	case "ping":
		out["result"] = M{}
	case "tools/list":
		out["result"] = M{"tools": json.RawMessage(asset("tools.json"))}
	case "tools/call":
		args, _ := params["arguments"].(M)
		result := transaction(db, func(tx store) any { return tx.call(cfg, field(params, "name", 64), args) })
		out["result"] = M{"content": []M{{"type": "text", "text": encode(result)}}}
	default:
		out["error"] = M{"code": -32601, "message": "Method not found"}
	}
	return
}
func runMCP(db *sqlx.DB, cfg []string) {
	scanner := bufio.NewScanner(os.Stdin)
	scanner.Buffer(nil, 32<<20)
	for scanner.Scan() {
		var msg M
		if json.Unmarshal(scanner.Bytes(), &msg) != nil {
			fmt.Println(`{"jsonrpc":"2.0","id":null,"error":{"code":-32700,"message":"Parse error"}}`)
			continue
		}
		if _, ok := msg["id"]; ok {
			fmt.Println(encode(reply(db, cfg, msg)))
		}
	}
	check(scanner.Err())
}
