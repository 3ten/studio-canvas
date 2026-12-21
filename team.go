package main

import (
	"encoding/json"
	"fmt"
	"net/http"
	"net/url"
	"os"
	"strings"
	"sync"
	"time"

	"github.com/jmoiron/sqlx"
)

func teamOrigin() string { return strings.TrimSuffix(os.Getenv("STUDIO_TEAM_ORIGIN"), "/") }
func teamSpace(s store) int64 {
	row := s.one("SELECT uid FROM spaces WHERE environment='team' AND external='shared'")
	if row != nil {
		return id(row, "uid")
	}
	uid := s.insert("INSERT INTO users(name) VALUES(?)", "workspace-"+token())
	s.exec("INSERT INTO spaces VALUES('team','shared',?)", uid)
	s.exec("INSERT INTO projects(owner,name) VALUES(?,'Team')", uid)
	return uid
}
func teamCommand(db *sqlx.DB, args []string) {
	if teamOrigin() == "" {
		panic("Set STUDIO_TEAM_ORIGIN and a dedicated STUDIO_DATA first")
	}
	role := "editor"
	if len(args) > 1 {
		role = args[1]
	}
	key := token()
	switch args[0] {
	case "invite":
		if role != "editor" && role != "viewer" {
			panic("Use invite editor or invite viewer")
		}
		store{db}.exec("INSERT INTO team_invites VALUES(?,?,?)", hash(key), role, time.Now().Unix()+86400)
		fmt.Println(teamOrigin() + "/#invite=" + key)
	case "agent-key":
		store{db}.exec("INSERT INTO team_tokens VALUES(?,?,?)", hash(key), role, time.Now().Unix()+30*86400)
		fmt.Println(key)
	case "revoke":
		if len(args) != 2 {
			panic("revoke USERNAME")
		}
		transaction(db, func(tx store) any {
			tx.exec("DELETE FROM sessions WHERE uid=(SELECT id FROM users WHERE name=?)", role)
			tx.exec("DELETE FROM team_members WHERE uid=(SELECT id FROM users WHERE name=?)", role)
			return nil
		})
	case "revoke-keys":
		store{db}.exec("DELETE FROM team_tokens")
		store{db}.exec("DELETE FROM comment_grants")
	}
}
func initTeam(db *sqlx.DB) {
	origin := teamOrigin()
	u, err := url.Parse(origin)
	if err != nil || u.Host == "" || u.User != nil || u.Path != "" || u.RawQuery != "" || u.Fragment != "" ||
		(u.Scheme != "https" && !(u.Scheme == "http" && (u.Hostname() == "127.0.0.1" || u.Hostname() == "localhost"))) {
		panic("Use an HTTPS origin or loopback HTTP")
	}
	if os.Getenv("STUDIO_DATA") == "" {
		panic("A separate STUDIO_DATA directory is required")
	}
	transaction(db, func(tx store) any {
		if tx.one("SELECT 1 FROM spaces WHERE environment!='team' LIMIT 1") != nil ||
			(tx.one("SELECT 1 FROM spaces WHERE environment='team' AND external='shared'") == nil && tx.one("SELECT 1 FROM users LIMIT 1") != nil) {
			panic("Do not expose a local database in team mode")
		}
		teamSpace(tx)
		return nil
	})
}
func teamAgent(db *sqlx.DB, w http.ResponseWriter, r *http.Request) {
	h := r.Header.Get("Authorization")
	if r.Method != "POST" || !strings.HasPrefix(h, "Bearer ") || r.Header.Get("Origin") != "" {
		fail(403, "Forbidden")
	}
	if (store{db}).one("SELECT 1 FROM team_tokens WHERE digest=? AND expires>?", hash(h[7:]), time.Now().Unix()) == nil {
		fail(403, "Invalid key")
	}
	var req struct {
		Name      string
		Arguments M
	}
	if json.NewDecoder(http.MaxBytesReader(w, r.Body, 16<<20)).Decode(&req) != nil {
		fail(400, "Invalid request")
	}
	switch req.Name {
	case "canvas_patch_comments", "canvas_review_link", "canvas_read", "canvas_create", "canvas_add_frame", "canvas_update_frame", "canvas_restore", "canvas_get_feedback", "canvas_resolve_comment", "canvas_import_feedback", "canvas_set_status", "canvas_move_frame", "canvas_create_section", "canvas_connect", "canvas_disconnect", "canvas_source", "canvas_get_selection", "canvas_branch", "canvas_design_system":
	default:
		fail(400, "Tool unavailable on team server")
	}
	result := transaction(db, func(tx store) any {
		return tx.call([]string{"team", "shared", "Team", "", "remote"}, req.Name, req.Arguments)
	})
	check(json.NewEncoder(w).Encode(result))
}
func remoteCall(name string, args M) any {
	base := strings.TrimSuffix(os.Getenv("STUDIO_TEAM_URL"), "/")
	u := must(url.Parse(base))
	if u.Scheme != "https" && !(u.Scheme == "http" && (u.Hostname() == "127.0.0.1" || u.Hostname() == "localhost")) {
		fail(400, "Team URL requires HTTPS")
	}
	if name == "canvas_open" {
		return M{"url": base}
	}
	req := must(http.NewRequest("POST", base+"/api/agent", strings.NewReader(encode(M{"name": name, "arguments": args}))))
	req.Header.Set("Authorization", "Bearer "+os.Getenv("STUDIO_TEAM_KEY"))
	client := http.Client{Timeout: 30 * time.Second, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}
	res := must(client.Do(req))
	defer res.Body.Close()
	var out any
	check(json.NewDecoder(res.Body).Decode(&out))
	if res.StatusCode != 200 {
		fail(res.StatusCode, "Team server rejected request: "+encode(out))
	}
	return out
}

type cursor struct {
	project int64
	seen    time.Time
	data    M
}

func presence() func(int64, M, M) []M {
	var lock sync.Mutex
	peers := map[int64]cursor{}
	return func(pid int64, user, m M) []M {
		uid := id(user, "id")
		lock.Lock()
		defer lock.Unlock()
		if m["x"] != nil {
			peers[uid] = cursor{pid, time.Now(), M{"name": user["name"], "x": number(m, "x"), "y": number(m, "y")}}
		}
		out := []M{}
		for k, p := range peers {
			if time.Since(p.seen) > 4*time.Second {
				delete(peers, k)
				continue
			}
			if k != uid && pid == p.project {
				out = append(out, p.data)
			}
		}
		return out
	}
}
