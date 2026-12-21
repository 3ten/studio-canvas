package main

import (
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestPortable(t *testing.T) {
	dir := t.TempDir()
	db := openStore(dir)
	defer db.Close()
	root := filepath.Join(dir, "project")
	check(os.MkdirAll(filepath.Join(root, ".git"), 0700))
	sub := filepath.Join(root, "nested")
	check(os.Mkdir(sub, 0700))
	cfg := []string{"env", "id", "Example", root}
	linkWorkspace(db, cfg)
	shared := localConfig(db, sub)
	if shared[0] != "env" || shared[1] != "id" {
		t.Fatal(shared)
	}
	transaction(db, func(tx store) any {
		return tx.call(shared, "canvas_add_frame", M{"title": "Shared", "kind": "html", "content": "Hello"})
	})
	msg := M{"id": 1, "method": "tools/call", "params": M{"name": "canvas_view"}}
	result := reply(db, cfg, msg)["result"].(M)
	if !strings.Contains(result["_meta"].(M)["studioHTML"].(string), "Hello") {
		t.Fatal("missing snapshot")
	}
	if strings.Contains(encode(reply(db, localConfig(db, t.TempDir()), msg)), "Hello") {
		t.Fatal("unrelated project")
	}
	srv, port, err := browserServer(db)
	check(err)
	defer srv.Close()
	res := must(http.Get("http://127.0.0.1:" + port + "/"))
	defer res.Body.Close()
	if res.StatusCode != 200 || !strings.Contains(string(must(io.ReadAll(res.Body))), "canvas.js") {
		t.Fatal("browser server")
	}
}
