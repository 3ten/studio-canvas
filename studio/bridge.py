"""Project-scoped T3 stdio MCP. No network listener."""
import hashlib
import json
import os
import secrets
import sys
import tempfile
import time
from contextlib import closing
from pathlib import Path
from urllib.parse import quote

import server
from inline import render

TOOLS = {
    "canvas_read": ("List this T3 project's canvases, frames and annotations. Pass canvas to read contents.", "canvas"),
    "canvas_create": ("Create a named canvas in this project.", "title!"),
    "canvas_add_frame": ("Save an html, svg or text screen. Supply current T3 thread id.", "canvas title! kind! content! thread!"),
    "canvas_update_frame": ("Append a version using latest version id as base.", "canvas artifact! base! content!"),
    "canvas_restore": ("Restore a version as a new version.", "canvas artifact! base! version!"),
    "canvas_screenshot": ("Import a PNG/JPEG/WebP capture from a project-relative path. Supply current thread id.", "canvas title! path! thread!"),
    "canvas_render": ("Export this board to a self-contained HTML path. Use html_preview then html_render in T3.", "canvas"),
    "canvas_open": ("Get a single-use local Studio link for this project. Start studio/server.py if needed. Keep link private.", ""),
}


def catalog():
    for name, (description, fields) in TOOLS.items():
        props = {k.rstrip("!"): {"type": "integer" if k.rstrip("!") in ("canvas","artifact","base","version") else "string"}
                 for k in fields.split()}
        yield dict(name=name, description=description, inputSchema=dict(type="object", properties=props,
                   required=[k[:-1] for k in fields.split() if k.endswith("!")], additionalProperties=False))


def space(db, env, external, name):
    db.execute("BEGIN IMMEDIATE")
    row = db.execute("SELECT uid FROM spaces WHERE environment=? AND external=?", (env,external)).fetchone()
    if row:
        uid = row[0]
    else:
        uid = db.execute("INSERT INTO users(name) VALUES(?)", ("T3 · " + name + " · " + secrets.token_hex(6),)).lastrowid
        db.execute("INSERT INTO spaces VALUES(?,?,?)", (env,external,uid))
        db.execute("INSERT INTO projects(owner,name) VALUES(?,?)", (uid,name))
    db.commit()
    return uid


def execute(db, config, name, args):
    env, external, title, root = config
    uid = space(db, env, external, title)
    boards = server.state(db, dict(id=uid,name=title))["projects"]
    if name == "canvas_create":
        return dict(id=db.execute("INSERT INTO projects(owner,name) VALUES(?,?)",
                                  (uid,server.field(args,"title"))).lastrowid)
    if name == "canvas_open":
        token = secrets.token_urlsafe(32)
        db.execute("INSERT INTO tickets VALUES(?,?,?)", (hashlib.sha256(token.encode()).hexdigest(),uid,time.time()+300))
        return dict(url="http://127.0.0.1:" + os.getenv("PORT","8765") + "/#ticket=" + token)
    if name == "canvas_read" and "canvas" not in args:
        for b in boards:
            for a in b["artifacts"]:
                for v in a["versions"]:
                    v.pop("content")
        return boards
    board = next((b for b in boards if b["id"] == args.get("canvas", boards[0]["id"])), None)
    if not board:
        raise ValueError("Холст не найден")
    if name == "canvas_read":
        return board
    if name == "canvas_render":
        out = Path(tempfile.mkdtemp(prefix="studio-")) / "canvas.html"
        render(dict(board, scope=json.dumps([env, external, board["id"]])), out)
        return dict(path=str(out))
    data = dict(project=board["id"])
    if name in ("canvas_add_frame","canvas_screenshot"):
        thread = server.field(args,"thread",512)
        data.update(title=args["title"],kind=args.get("kind"),content=args.get("content"))
        if name == "canvas_screenshot":
            path = (Path(root) / args["path"]).resolve()
            path.relative_to(Path(root).resolve())
            if not path.is_file() or path.stat().st_size > 8*1024*1024:
                raise ValueError("Нужен файл изображения до 8 МБ")
            data.update(kind="html",content=server.image_html(path.read_bytes()))
        result = server.save(db,uid,data,False)
        link = "t3-thread://v2/" + quote(env,safe="") + "/" + quote(thread,safe=":")
        db.execute("INSERT INTO origins VALUES(?,?)", (result["id"],link))
        return result
    if name in ("canvas_update_frame","canvas_restore"):
        item = next(a for a in board["artifacts"] if a["id"] == args["artifact"])
        content = args.get("content")
        if name == "canvas_restore":
            content = next(v["content"] for v in item["versions"] if v["id"] == args["version"])
        data.update(artifact=item["id"],base=args["base"],kind=item["kind"],title=item["title"],content=content)
        return server.save(db,uid,data,False)
    raise ValueError("Unknown tool")


def handle(msg, config):
    method, params = msg["method"], msg.get("params", {})
    if method == "initialize":
        return dict(protocolVersion=params["protocolVersion"], capabilities={"tools":{}},
                    serverInfo=dict(name="studio",version="1.0"),
                    instructions="For visual design tasks use canvas_read first, save frames in this project's canvas, then canvas_render and T3 html_preview/html_render. Never include secrets.")
    if method == "tools/list":
        return {"tools": list(catalog())}
    if method == "ping":
        return {}
    if method != "tools/call":
        raise ValueError("Unknown method")
    try:
        with closing(server.connect()) as db, db:
            value = execute(db,config,params["name"],params.get("arguments",{}))
        return {"content":[dict(type="text",text=json.dumps(value,ensure_ascii=False))]}
    except Exception as e:
        return {"isError":True,"content":[dict(type="text",text=str(e) or "Объект не найден")]}


if __name__ == "__main__":
    server.initialize()
    for line in sys.stdin:
        reply = {"jsonrpc":"2.0","id":None}
        try:
            msg = json.loads(line)
            if "id" not in msg:
                continue
            reply["id"] = msg["id"]
            reply["result"] = handle(msg,sys.argv[1:])
        except Exception as e:
            reply["error"] = {"code":-32602,"message":str(e)}
        print(json.dumps(reply,ensure_ascii=False),flush=True)
