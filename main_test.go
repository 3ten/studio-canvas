package main

import (
	"encoding/base64"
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
	run("set_status", M{"artifact": frame["id"], "version": float64(3), "status": "approved"})
	run("move_frame", M{"artifact": frame["id"], "x": -20.5, "y": 50.0, "w": 380.0, "h": 760.0})
	run("import_feedback", M{"revision": float64(0), "comments": []any{M{"id": "c1", "text": "Move it", "artifact": frame["id"], "version": float64(3), "x": 2.0, "y": 3.0}}})
	if len(run("get_feedback", M{})["comments"].([]any)) != 1 {
		t.Fatal("missing feedback")
	}
	if tool("resolve_comment", M{"comment": "c1", "revision": float64(0)})["isError"] != true {
		t.Fatal("stale revision accepted")
	}
	run("resolve_comment", M{"comment": "c1", "revision": float64(1)})
	if len(run("get_feedback", M{})["comments"].([]any)) != 0 {
		t.Fatal("comment not resolved")
	}
	run("update_frame", M{"artifact": frame["id"], "base": float64(3), "content": "changed"})
	item := run("read", M{"canvas": float64(2)})["artifacts"].([]any)[0].(M)
	history := item["versions"].([]any)
	if history[0].(M)["status"] != "approved" || history[1].(M)["status"] != "draft" || item["layout"].(M)["x"] != -20.5 {
		t.Fatal("review or layout mismatch")
	}
	run("restore", M{"artifact": frame["id"], "base": float64(4), "version": float64(3)})
	ids := []any{frame["id"]}
	run("create_section", M{"name": "Schedule", "artifacts": ids})
	run("source", M{"artifact": frame["id"], "widget": "schedule.dart"})
	call("workflow", M{"project": 2, "action": "selection", "artifact": frame["id"], "element": "button"}, 200)
	if run("get_selection", M{})["element"] != "button" {
		t.Fatal("selection")
	}
	if tool("batch", M{"operations": []any{M{"tool": "canvas_add_frame", "thread": "x", "title": "A", "content": "a", "kind": "html"}, M{"tool": "invalid"}}})["isError"] != true {
		t.Fatal("bad batch")
	}
	if len(run("read", M{"canvas": float64(2)})["artifacts"].([]any)) != 1 {
		t.Fatal("partial batch")
	}
	run("batch", M{"operations": []any{M{"tool": "canvas_add_frame", "thread": "x", "title": "A", "content": "a", "kind": "html"}}})
	run("connect", M{"artifact": frame["id"], "target": float64(3), "u": 0.5, "v": 0.4, "label": "Open"})
	pair := run("compare", M{"artifact": frame["id"], "left": float64(3), "right": float64(4)})
	defer os.RemoveAll(filepath.Dir(pair["path"].(string)))
	check(os.WriteFile(filepath.Join(dir, "shot.png"), must(base64.StdEncoding.DecodeString("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=")), 0600))
	impl := run("implementation", M{"artifact": frame["id"], "base": float64(5), "path": "shot.png"})
	defer os.RemoveAll(filepath.Dir(impl["path"].(string)))
	if impl["left"] != float64(3) || impl["right"] != float64(7) {
		t.Fatal(impl)
	}
	file := run("render", M{})["path"].(string)
	defer os.RemoveAll(filepath.Dir(file))
	html := string(must(os.ReadFile(pair["path"].(string))))
	if !strings.Contains(html, `\u003c/script\u003e`) || strings.Contains(html, "@@PROJECT@@") {
		t.Fatal("bad export")
	}
}
