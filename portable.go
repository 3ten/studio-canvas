package main

import (
	"encoding/json"
	"fmt"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"time"

	"github.com/jmoiron/sqlx"
)

// Canonicalize a local worktree, without trusting commands or config from it.
func workspace(path string) string {
	root := must(filepath.EvalSymlinks(must(filepath.Abs(path))))
	if !must(os.Stat(root)).IsDir() {
		fail(400, "Expected a workspace directory")
	}
	for d := root; ; d = filepath.Dir(d) {
		if _, err := os.Stat(filepath.Join(d, ".git")); err == nil {
			return d
		}
		if filepath.Dir(d) == d {
			break
		}
	}
	return root
}

func localConfig(db *sqlx.DB, path string) []string {
	root := workspace(path)
	if filepath.Dir(root) == root || root == must(os.UserHomeDir()) {
		root = filepath.Join(must(os.UserHomeDir()), ".studio-canvas", "inbox")
		check(os.MkdirAll(root, 0700))
	}
	row := store{db}.one("SELECT environment,external FROM workspace_links WHERE path=?", root)
	cfg := []string{"local", hash(root), filepath.Base(root), root, "portable"}
	if row != nil {
		cfg[0] = row["environment"].(string)
		cfg[1] = row["external"].(string)
	}
	return cfg
}

func linkWorkspace(db *sqlx.DB, cfg []string) {
	root := workspace(cfg[3])
	if (store{db}).one("SELECT uid FROM spaces WHERE environment='local' AND external=?", hash(root)) != nil {
		return
	}
	store{db}.exec("INSERT INTO workspace_links(path,environment,external) VALUES(?,?,?) ON CONFLICT(path) DO NOTHING", root, cfg[0], cfg[1])
}

// Start only when the agent requests an interactive link. The server belongs
// to this stdio process, with an OS-assigned port and no background daemon.
func browserServer(db *sqlx.DB) (*http.Server, string, error) {
	l, err := net.Listen("tcp4", "127.0.0.1:0")
	if err != nil {
		return nil, "", err
	}
	port := fmt.Sprint(l.Addr().(*net.TCPAddr).Port)
	srv := &http.Server{Handler: api(db, port), ReadHeaderTimeout: 10 * time.Second}
	go srv.Serve(l)
	return srv, port, nil
}

func cliCall(db *sqlx.DB, cfg []string, args []string) {
	if len(args) < 1 || len(args) > 2 {
		fmt.Fprintln(os.Stderr, "call TOOL [JSON or -]")
		os.Exit(2)
	}
	data := M{}
	if len(args) == 2 {
		if args[1] == "-" {
			check(json.NewDecoder(os.Stdin).Decode(&data))
		} else {
			check(json.Unmarshal([]byte(args[1]), &data))
		}
	}
	name := args[0]
	if !strings.HasPrefix(name, "canvas_") {
		name = "canvas_" + name
	}
	result := reply(db, cfg, M{"id": 1, "method": "tools/call", "params": M{"name": name, "arguments": data}})["result"].(M)
	body := result["content"].([]M)[0]["text"].(string)
	if result["isError"] == true {
		fmt.Fprintln(os.Stderr, body)
		os.Exit(1)
	}
	fmt.Println(body)
}
