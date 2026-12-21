package main

import (
	"encoding/json"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

func TestTeamRoundTrip(t *testing.T) {
	dir := t.TempDir()
	const origin = "http://localhost:8765"
	t.Setenv("STUDIO_DATA", dir)
	t.Setenv("STUDIO_TEAM_ORIGIN", origin)
	db := openStore(dir)
	defer db.Close()
	initTeam(db)
	h := api(db, "8765")
	session := ""
	call := func(path string, data M, want int) M {
		method := "POST"
		if data == nil {
			method = "GET"
		}
		r := httptest.NewRequest(method, origin+"/api/"+path, strings.NewReader(encode(data)))
		r.Header.Set("Origin", origin)
		r.Header.Set("Content-Type", "application/json")
		r.Header.Set("X-Studio-Session", session)
		w := httptest.NewRecorder()
		h(w, r)
		if w.Code != want {
			t.Fatalf("%s: %d %s", path, w.Code, w.Body.String())
		}
		if cs := w.Result().Cookies(); len(cs) > 0 {
			session = cs[0].Value
		}
		var out M
		check(json.Unmarshal(w.Body.Bytes(), &out))
		return out
	}
	for _, role := range []string{"editor", "viewer"} {
		session = ""
		store{db}.exec("INSERT INTO team_invites VALUES(?,?,?)", hash(role), role, time.Now().Unix()+60)
		call("register", M{"username": role, "password": "testpass123", "invite": role}, 200)
		call("register", M{"username": "other", "password": "testpass123", "invite": role}, 403)
		state := call("state", nil, 200)
		if state["role"] != role {
			t.Fatal(state)
		}
		if role == "viewer" {
			call("project", M{"name": "blocked"}, 403)
			if len(state["projects"].([]any)) != 2 {
				t.Fatal(state)
			}
			continue
		}
		call("save", M{"project": 1, "title": "demo", "kind": "html", "content": "v1"}, 200)
		call("branch", M{"project": 1, "artifact": 1, "version": 1, "title": "branch"}, 200)
		call("design", M{"project": 1, "tokens": M{"accent": "invalid"}}, 400)
		call("design", M{"project": 1, "tokens": M{"accent": "#ff0022"}}, 200)
		p := call("state", nil, 200)["projects"].([]any)[0]
		call("import", M{"board": p, "format": "studio-board-1"}, 200)
		copy := call("state", nil, 200)["projects"].([]any)[1].(M)
		if !strings.Contains(encode(copy), "#ff0022") || id(copy["artifacts"].([]any)[1].(M), "parentVersion") != 3 {
			t.Fatal(copy)
		}
	}
}
