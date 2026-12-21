package main

import (
	"bufio"
	"encoding/json"
	"fmt"
	"github.com/jmoiron/sqlx"

	"net/http"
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
		visible := []M{}
		for i, v := range vs {
			if p["comparison"] == nil && i != len(vs)-1 {
				continue
			}
			visible = append(visible, M{"id": v["id"], "content": v["content"], "status": v["status"]})
		}
		frames = append(frames, M{"id": a["id"], "kind": a["kind"], "layout": a["layout"], "title": a["title"], "versions": visible, "section": a["section"]})
	}
	payload := M{"live": p["live"], "id": p["id"], "name": p["name"], "marks": p["marks"], "tokens": p["tokens"], "revision": p["revision"], "viewScope": hash(scope), "comparison": p["comparison"], "links": p["links"], "sections": p["sections"], "artifacts": frames}
	page := strings.NewReplacer("@@CANVAS@@", asset("static/canvas.js")+"\n"+asset("static/review.js")+"\n"+asset("static/live.js"), "@@PROJECT@@", encode(payload)).Replace(asset("inline.html"))
	path := filepath.Join(must(os.MkdirTemp("", "studio-")), "canvas.html")
	check(os.WriteFile(path, []byte(page), 0600))
	return path
}
func (s store) call(cfg []string, name string, m M) any {
	envID, project, title, root := cfg[0], cfg[1], cfg[2], cfg[3]
	space := s.one("SELECT uid FROM spaces WHERE environment=? AND external=?", envID, project)
	var uid int64
	if space == nil {
		uid = s.insert("INSERT INTO users(name) VALUES(?)", "Studio · "+title+" · "+token()[:12])
		s.exec("INSERT INTO spaces VALUES(?,?,?)", envID, project, uid)
		s.exec("INSERT INTO projects(owner,name) VALUES(?,?)", uid, title)
	} else {
		uid = id(space, "uid")
	}
	switch name {
	case "canvas_review_link", "canvas_open", "canvas_read", "canvas_render", "canvas_compare", "canvas_get_selection", "canvas_get_feedback":
	default:
		s.exec("INSERT INTO changes(uid,revision) VALUES(?,1) ON CONFLICT(uid) DO UPDATE SET revision=revision+1", uid)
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
	case "canvas_collect":
		return s.collect(uid, pid, root, m)
	case "canvas_review_link":
		if teamOrigin() == "" {
			fail(400, "Team only")
		}
		return s.reviewLink(pid, "ws"+strings.TrimPrefix(teamOrigin(), "http"))
	case "canvas_patch_comments":
		var ops []M
		check(json.Unmarshal([]byte(encode(m["ops"])), &ops))
		return s.patchComments(pid, ops)
	case "canvas_branch":
		return s.branch(uid, pid, m)
	case "canvas_design_system":
		return s.design(pid, m)
	case "canvas_create_section", "canvas_connect", "canvas_get_selection", "canvas_source", "canvas_disconnect":
		return s.workflow(uid, pid, strings.TrimPrefix(name, "canvas_"), m)
	case "canvas_batch":
		ops, ok := m["operations"].([]any)
		if !ok || len(ops) == 0 || len(ops) > 50 {
			fail(400, "Нужно от 1 до 50 действий")
		}
		results := []any{}
		for _, op := range ops {
			entry, ok := op.(M)
			if !ok {
				fail(400, "Неверное действие")
			}
			tool := field(entry, "tool", 64)
			switch tool {
			case "canvas_add_frame", "canvas_update_frame", "canvas_move_frame", "canvas_screenshot":
			default:
				fail(400, "Недопустимое действие")
			}
			entry["canvas"] = pid
			results = append(results, s.call(cfg, tool, entry))
		}
		return M{"results": results}
	case "canvas_compare", "canvas_implementation":
		if name == "canvas_implementation" {
			aid := id(m, "artifact")
			a := s.one("SELECT title,kind FROM artifacts WHERE id=? AND project=?", aid, pid)
			if a == nil || a["kind"] != "html" {
				fail(400, "Нужен HTML-экран или скриншот")
			}
			approved := s.one("SELECT max(id) AS id FROM versions JOIN reviews ON version=id WHERE artifact=? AND status='approved'", aid)
			if approved["id"] == nil {
				fail(409, "Сначала согласуйте версию")
			}
			data["title"] = a["title"]
			data["kind"] = "html"
			data["artifact"] = aid
			data["base"] = id(m, "base")
			data["content"] = capture(root, m)
			s.save(uid, data, "")
			v := s.one("SELECT max(id) AS id FROM versions WHERE artifact=?", aid)["id"]
			s.status(uid, M{"project": pid, "artifact": aid, "version": v, "status": "implemented"})
			m["left"] = approved["id"]
			m["right"] = v
			delete(m, "other")
		}
		scope := "[" + encode(envID) + ", " + encode(project) + ", " + encode(pid) + "]"
		return M{"path": exportBoard(s.compare(pid, m), scope), "left": m["left"], "right": m["right"]}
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
				if livePort != "" && m["offline"] != true {
					b["live"] = s.reviewLink(pid, "ws://127.0.0.1:"+livePort)
				}
				return M{"path": exportBoard(b, scope), "canvas": pid}
			}
		}
	case "canvas_add_frame", "canvas_screenshot":
		thread, _ := m["thread"].(string)
		if name == "canvas_screenshot" {
			data["kind"] = "html"
			data["content"] = capture(root, m)
		}
		result := s.save(uid, data, "")
		if len(cfg) == 4 && thread != "" {
			s.exec("INSERT INTO origins VALUES(?,?)", result["id"], "t3-thread://v2/"+url.PathEscape(envID)+"/"+url.PathEscape(thread))
		}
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
		out["result"] = M{"protocolVersion": params["protocolVersion"], "capabilities": M{"tools": M{}, "resources": M{}}, "serverInfo": M{"name": "studio", "version": version}, "instructions": "Use canvas_read first. Save frames and show canvas_view in MCP Apps, canvas_render for HTML, or canvas_open for a private interactive browser link. For live comments in T3 use canvas_view (native MCP App). Use canvas_render then html_preview/html_render for standalone snapshots. If sockets are blocked provide a private canvas_open link for synced comments. Use offline=true before sharing exports. Never include secrets. Build one HTML layout using CSS variables --studio-bg, --studio-surface, --studio-text, --studio-accent, --studio-radius and --studio-font with fallbacks for native theme comparison."}
	case "ping":
		out["result"] = M{}
	case "resources/list":
		out["result"] = M{"resources": []M{{"uri": "ui://studio/board.html", "name": "Studio Canvas", "mimeType": "text/html;profile=mcp-app"}}}
	case "resources/templates/list":
		out["result"] = M{"resourceTemplates": []M{}}
	case "resources/read":
		if params["uri"] != "ui://studio/board.html" {
			out["error"] = M{"code": -32002, "message": "Unknown resource"}
			return
		}
		resource := M{"uri": params["uri"], "mimeType": "text/html;profile=mcp-app", "text": asset("app-resource.html")}
		if livePort != "" {
			resource["_meta"] = M{"ui": M{"csp": M{"connectDomains": []string{"ws://127.0.0.1:" + livePort}}}}
		}
		out["result"] = M{"contents": []M{resource}}
	case "tools/list":
		out["result"] = M{"tools": json.RawMessage(asset("tools.json"))}
	case "tools/call":
		args, _ := params["arguments"].(M)
		name := field(params, "name", 64)
		inline := name == "canvas_view"
		bridge := inline && args["offline"] != true
		if inline {
			if args == nil {
				args = M{}
			}
			args["offline"] = true
		}
		if inline {
			name = "canvas_render"
		}
		var result any
		if os.Getenv("STUDIO_TEAM_URL") != "" {
			if name == "canvas_render" {
				if args["canvas"] == nil {
					fail(400, "Specify canvas ID")
				}
				remote := remoteCall("canvas_read", args)
				board := normalizeBoard(remote)
				if args["offline"] != true {
					board["live"] = remoteCall("canvas_review_link", args)
				}
				result = M{"path": exportBoard(board, encode(args["canvas"])), "canvas": args["canvas"]}
			} else {
				result = remoteCall(name, args)
			}
		} else {
			result = transaction(db, func(tx store) any { return tx.call(cfg, name, args) })
		}
		if inline {
			path := result.(M)["path"].(string)
			meta := M{"studioHTML": string(must(os.ReadFile(path)))}
			if bridge {
				meta["studioCanvas"] = result.(M)["canvas"]
				if livePort != "" && os.Getenv("STUDIO_TEAM_URL") == "" {
					meta["studioSocket"] = store{db}.reviewLink(id(result.(M), "canvas"), "ws://127.0.0.1:"+livePort)
				}
			}
			out["result"] = M{"_meta": meta, "content": []M{{"type": "text", "text": encode(result)}}}
			return
		}
		out["result"] = M{"content": []M{{"type": "text", "text": encode(result)}}}
	default:
		out["error"] = M{"code": -32601, "message": "Method not found"}
	}
	return
}

var livePort string

func runMCP(db *sqlx.DB, cfg []string) {
	var srv *http.Server
	defer func() {
		if srv != nil {
			srv.Close()
		}
	}()
	scanner := bufio.NewScanner(os.Stdin)
	scanner.Buffer(nil, 32<<20)
	for scanner.Scan() {
		var msg M
		if json.Unmarshal(scanner.Bytes(), &msg) != nil {
			fmt.Println(`{"jsonrpc":"2.0","id":null,"error":{"code":-32700,"message":"Parse error"}}`)
			continue
		}
		if _, ok := msg["id"]; ok {
			params, _ := msg["params"].(M)
			needsServer := msg["method"] == "resources/read" && params["uri"] == "ui://studio/board.html" || msg["method"] == "tools/call" && (params["name"] == "canvas_open" || params["name"] == "canvas_render" || params["name"] == "canvas_view")
			if needsServer && srv == nil && os.Getenv("STUDIO_TEAM_URL") == "" {
				var port string
				var err error
				srv, port, err = browserServer(db)
				if err != nil {
					fmt.Println(encode(M{"jsonrpc": "2.0", "id": msg["id"], "error": M{"code": -32603, "message": "Loopback server unavailable"}}))
					continue
				}
				livePort = port
				check(os.Setenv("PORT", port))
			}
			fmt.Println(encode(reply(db, cfg, msg)))
		}
	}
	check(scanner.Err())
}
