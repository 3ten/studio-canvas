package main

import (
	"fmt"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"time"
)

const version = "1.3.0"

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
	case "mcp":
		if len(args) != 5 {
			log.Fatal("mcp ENVIRONMENT PROJECT NAME ROOT")
		}
		runMCP(db, args[1:])
	default:
		log.Fatal("Usage: studio-canvas [serve | mcp ENVIRONMENT PROJECT NAME ROOT | --version]")
	}
}
