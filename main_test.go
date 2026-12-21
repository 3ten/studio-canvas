package main

import (
	"encoding/json"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestStudio(t *testing.T) {
	dir := t.TempDir()
	db := openStore(dir)
	defer db.Close()
	apiHandler := api(db, "8765")
	session := ""
	call := func(path string, data M, want int) M {
		method := "POST"
		if data == nil {
			method = "GET"
		}
		req := httptest.NewRequest(method, "http://localhost:8765/api/"+path, strings.NewReader(encode(data)))
		req.Header.Set("Content-Type", "application/json")
		req.Header.Set("Origin", "http://localhost:8765")
		req.Header.Set("X-Studio-Session", session)
		w := httptest.NewRecorder()
		apiHandler(w, req)
		if w.Code != want {
			t.Fatalf("%s %d %s", path, w.Code, w.Body.String())
		}
		if cs := w.Result().Cookies(); len(cs) > 0 {
			session = cs[0].Value
		}
		var out M
		check(json.Unmarshal(w.Body.Bytes(), &out))
		return out
	}
	login := M{"username": "Example", "password": "testing123"}
	call("register", login, 200)
	pid := call("project", M{"name": "demo"}, 200)["id"]
	doc := M{"project": pid, "title": "Test", "content": "v1", "kind": "html"}
	doc["artifact"] = call("save", doc, 200)["id"]
	doc["base"] = 1
	doc["content"] = "v2"
	call("save", doc, 200)
	call("save", doc, 409)
	call("layout", M{"project": pid, "artifact": doc["artifact"], "x": 10, "y": 0, "w": 300, "h": 400}, 200)
	marks := M{"project": pid, "revision": 0, "marks": []M{{"id": "note", "type": "comment"}}}
	call("marks", marks, 200)
	call("marks", marks, 409)
	call("logout", M{}, 200)
	call("save", doc, 401)
	call("login", login, 200)
	if !strings.Contains(encode(call("state", nil, 200)), "v2") {
		t.Fatal("missing history")
	}
	cfg := []string{"env", "project", "Demo", dir}
	tool := func(name string, args M) M {
		return reply(db, cfg, M{"id": 1, "method": "tools/call", "params": M{"name": "canvas_" + name, "arguments": args}})["result"].(M)
	}
	run := func(name string, args M) M {
		out := tool(name, args)
		if out["isError"] == true {
			t.Fatal(name, out)
		}
		var data M
		check(json.Unmarshal([]byte(out["content"].([]M)[0]["text"].(string)), &data))
		return data
	}
	if tool("read", M{"canvas": pid})["isError"] != true {
		t.Fatal("cross-account read")
	}
	ticket := M{"ticket": strings.Split(run("open", M{})["url"].(string), "#ticket=")[1]}
	session = call("ticket", ticket, 200)["session"].(string)
	call("ticket", ticket, 401)
	call("save", doc, 404)
	frame := run("add_frame", M{"thread": "t", "title": "A", "content": "</script>", "kind": "html"})
	if tool("screenshot", M{"thread": "t", "title": "B", "path": "../outside"})["isError"] != true {
		t.Fatal("path escape")
	}
	run("update_frame", M{"artifact": frame["id"], "base": float64(3), "content": "changed"})
	run("restore", M{"artifact": frame["id"], "base": float64(4), "version": float64(3)})
	file := run("render", M{})["path"].(string)
	defer os.RemoveAll(filepath.Dir(file))
	html := string(must(os.ReadFile(file)))
	if !strings.Contains(html, `\u003c/script\u003e`) || strings.Contains(html, "@@PROJECT@@") {
		t.Fatal("bad export")
	}
}
