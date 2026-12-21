package main

import (
	"fmt"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"time"
)

const version = "2.0.0"

func main() {
	args := os.Args[1:]
	if len(args) == 0 {
		args = []string{"serve"}
	}
	if args[0] == "--version" {
		fmt.Println(version)
		return
	}
	dir := env("STUDIO_DATA", filepath.Join(must(os.UserHomeDir()), ".studio-canvas", "data"))
	db := openStore(dir)
	defer db.Close()
	port := env("PORT", "8765")
	switch args[0] {
	case "serve":
		fmt.Println("http://127.0.0.1:" + port)
		srv := http.Server{Addr: "127.0.0.1:" + port, Handler: api(db, port), ReadHeaderTimeout: 10 * time.Second}
		log.Fatal(srv.ListenAndServe())
	case "call":
		cliCall(db, localConfig(db, must(os.Getwd())), args[1:])
	case "link":
		if len(args) != 5 {
			log.Fatal("link ENVIRONMENT PROJECT NAME ROOT")
		}
		linkWorkspace(db, args[1:])
	case "mcp":
		if len(args) == 1 || len(args) == 3 && args[1] == "--root" {
			path := must(os.Getwd())
			if len(args) == 3 {
				path = args[2]
			}
			runMCP(db, localConfig(db, path))
			return
		}
		if len(args) != 5 {
			log.Fatal("mcp ENVIRONMENT PROJECT NAME ROOT")
		}
		if _, err := os.Stat(args[4]); err == nil {
			linkWorkspace(db, args[1:])
		}
		runMCP(db, args[1:])
	default:
		log.Fatal("Usage: studio-canvas [serve | mcp ENVIRONMENT PROJECT NAME ROOT | --version]")
	}
}
