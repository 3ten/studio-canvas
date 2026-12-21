import base64
import hashlib
import hmac
import json
import os
import secrets
import sqlite3
import time
import urllib.request
from contextlib import closing
from http.cookies import SimpleCookie
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent
DATA = Path(os.getenv("STUDIO_DATA", ROOT / "data"))
MODEL = os.getenv("STUDIO_MODEL")
URL = os.getenv("STUDIO_URL", "http://127.0.0.1:11434/v1/chat/completions")
LIMIT = 1024 * 1024


def connect():
    db = sqlite3.connect(DATA / "studio.sqlite")
    db.row_factory = sqlite3.Row
    db.execute("PRAGMA foreign_keys=ON")
    return db


def initialize():
    DATA.mkdir(mode=0o700, parents=True, exist_ok=True)
    with closing(connect()) as db:
        db.executescript("""
        CREATE TABLE IF NOT EXISTS users(
          id INTEGER PRIMARY KEY, name TEXT UNIQUE, salt BLOB, digest BLOB);
        CREATE TABLE IF NOT EXISTS sessions(
          token TEXT PRIMARY KEY, uid INTEGER REFERENCES users, expires INTEGER);
        CREATE TABLE IF NOT EXISTS projects(
          id INTEGER PRIMARY KEY, owner INTEGER REFERENCES users, name TEXT);
        CREATE TABLE IF NOT EXISTS artifacts(
          id INTEGER PRIMARY KEY, project INTEGER REFERENCES projects, title TEXT, kind TEXT);
        CREATE TABLE IF NOT EXISTS versions(
          id INTEGER PRIMARY KEY, artifact INTEGER REFERENCES artifacts, content TEXT,
          prompt TEXT, created TEXT DEFAULT CURRENT_TIMESTAMP);
        CREATE TABLE IF NOT EXISTS frames(
          artifact INTEGER PRIMARY KEY REFERENCES artifacts, x REAL, y REAL, w REAL, h REAL);
        CREATE TABLE IF NOT EXISTS annotations(
          project INTEGER PRIMARY KEY REFERENCES projects, revision INTEGER, marks TEXT);
        CREATE TABLE IF NOT EXISTS origins(
          artifact INTEGER PRIMARY KEY REFERENCES artifacts, thread TEXT);
        CREATE TABLE IF NOT EXISTS spaces(
          environment TEXT, external TEXT, uid INTEGER UNIQUE REFERENCES users,
          PRIMARY KEY(environment, external));
        CREATE TABLE IF NOT EXISTS tickets(
          digest TEXT PRIMARY KEY, uid INTEGER REFERENCES users, expires INTEGER);
        CREATE INDEX IF NOT EXISTS history ON versions(artifact,id);
        """)


class Problem(Exception):
    def __init__(self, status, message):
        self.status, self.message = status, message


def field(data, key, size=120, required=True):
    value = data.get(key, "")
    if not isinstance(value, str) or len(value) > size or (required and not value.strip()):
        raise Problem(400, "Проверьте поле " + key)
    return value


def image_html(raw):
    if raw.startswith(b"\x89PNG\r\n\x1a\n"):
        mime = "png"
    elif raw.startswith(b"\xff\xd8\xff"):
        mime = "jpeg"
    elif raw[:4] == b"RIFF" and raw[8:12] == b"WEBP":
        mime = "webp"
    else:
        raise Problem(400, "Нужен PNG, JPEG или WebP")
    encoded = base64.b64encode(raw).decode()
    return f'<!doctype html><style>html,body{{height:100%;margin:0}}img{{display:block;width:100%;height:100%;object-fit:contain}}</style><img alt="Скриншот" src="data:image/{mime};base64,{encoded}">'


def generate(kind, content, prompt):
    if not MODEL:
        raise Problem(503, "Задайте STUDIO_MODEL и перезапустите сервер")
    messages = [
        {"role": "system", "content": f"Return only a complete standalone {kind} file. "
         "No Markdown fences, network calls or external assets. Preserve existing functionality."},
        {"role": "user", "content": json.dumps({"file": content, "request": prompt}, ensure_ascii=False)}
    ]
    headers = {"Content-Type": "application/json"}
    if os.getenv("STUDIO_KEY"):
        headers["Authorization"] = "Bearer " + os.environ["STUDIO_KEY"]
    body = json.dumps(dict(model=MODEL, messages=messages)).encode()
    try:
        req = urllib.request.Request(URL, body, headers)
        with urllib.request.urlopen(req, timeout=120) as response:
            choice = json.loads(response.read(4 * LIMIT))["choices"][0]
            result = choice["message"]["content"].strip()
            if choice.get("finish_reason") == "length":
                raise Problem(502, "Модель обрезала ответ")
            if result.startswith("```") and result.endswith("```"):
                result = result.partition("\n")[2][:-3].rstrip()
            if result and len(result.encode()) <= LIMIT:
                return result
    except (OSError, ValueError, KeyError, IndexError, TypeError, AttributeError):
        pass
    raise Problem(502, "Проверьте доступность модели и формат ответа")


def state(db, user):
    projects = []
    if user:
        for row in db.execute("SELECT id,name FROM projects WHERE owner=? ORDER BY id", (user["id"],)):
            project = dict(row, artifacts=[])
            annotation = db.execute("SELECT * FROM annotations WHERE project=?", (row["id"],)).fetchone()
            project.update(revision=annotation["revision"] if annotation else 0,
                           marks=json.loads(annotation["marks"]) if annotation else [])
            projects.append(project)
            for item in db.execute("SELECT id,title,kind,thread FROM artifacts LEFT JOIN origins ON artifact=id WHERE project=? ORDER BY id", (row["id"],)):
                history = db.execute("SELECT id,content,prompt,created FROM versions WHERE artifact=? ORDER BY id", (item["id"],))
                frame = db.execute("SELECT x,y,w,h FROM frames WHERE artifact=?", (item["id"],)).fetchone()
                project["artifacts"].append(dict(item, layout=dict(frame) if frame else None, versions=list(map(dict, history))))
    return dict(user=user and user["name"], projects=projects, ai=bool(MODEL))


def save(db, uid, data, ai):
    pid, aid, base = (data.get(k) for k in ("project", "artifact", "base"))
    if type(pid) != int or any(x is not None and type(x) != int for x in (aid, base)):
        raise Problem(400, "Неверный идентификатор")
    if not db.execute("SELECT 1 FROM projects WHERE id=? AND owner=?", (pid, uid)).fetchone():
        raise Problem(404, "Проект не найден")
    kind = field(data, "kind")
    if kind not in ("html", "svg", "text"):
        raise Problem(400, "Неизвестный формат")
    title = field(data, "title").strip()
    content = field(data, "content", 12 * LIMIT, False)
    prompt = field(data, "prompt", 16000) if ai else ""
    if aid is not None and not db.execute("SELECT 1 FROM artifacts WHERE id=? AND project=?", (aid, pid)).fetchone():
        raise Problem(404, "Артефакт не найден")
    if ai:
        content = generate(kind, content, prompt)
    db.execute("BEGIN IMMEDIATE")
    latest = db.execute("SELECT max(id) FROM versions WHERE artifact=?", (aid,)).fetchone()[0]
    if latest != base:
        raise Problem(409, "Версия изменилась. Скопируйте правки и обновите страницу")
    if aid is None:
        aid = db.execute("INSERT INTO artifacts(project,title,kind) VALUES(?,?,?)", (pid, title, kind)).lastrowid
    else:
        db.execute("UPDATE artifacts SET title=?,kind=? WHERE id=?", (title, kind, aid))
    db.execute("INSERT INTO versions(artifact,content,prompt) VALUES(?,?,?)", (aid, content, prompt))
    return dict(id=aid)


class Handler(BaseHTTPRequestHandler):
    cookie = None

    def send(self, status, body, mime="application/json"):
        if isinstance(body, dict):
            body = json.dumps(body, ensure_ascii=False).encode()
        self.send_response(status)
        self.send_header("Content-Type", mime + "; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Frame-Options", "DENY")
        self.send_header("X-Content-Type-Options", "nosniff")
        if self.cookie:
            self.send_header("Set-Cookie", self.cookie + "; HttpOnly; SameSite=Strict; Path=/")
        self.end_headers()
        self.wfile.write(body)

    def dispatch(self, db):
        host = self.headers.get("Host")
        if host not in (f"127.0.0.1:{self.server.server_port}", f"localhost:{self.server.server_port}"):
            raise Problem(403, "Недопустимый адрес")
        path = self.path.split("?")[0]
        if self.command == "GET" and path in ("/", "/index.html", "/style.css", "/canvas.js", "/app.js"):
            file = ROOT / "static" / (path[1:] or "index.html")
            self.send(200, file.read_bytes(), {".html":"text/html",".css":"text/css",".js":"text/javascript"}[file.suffix])
            return
        cookies = SimpleCookie(self.headers.get("Cookie", ""))
        sid = cookies["studio"].value if "studio" in cookies else ""
        sid = self.headers.get("X-Studio-Session", sid)
        token = hashlib.sha256(sid.encode()).hexdigest()
        user = db.execute("SELECT id,name FROM users JOIN sessions ON uid=id WHERE token=? AND expires>?", (token, time.time())).fetchone()
        if self.command == "GET":
            if path == "/api/state":
                return state(db, user)
            raise Problem(404, "Нет страницы")
        if self.headers.get("Origin") != "http://" + host or self.headers.get_content_type() != "application/json":
            raise Problem(403, "Запрос отклонён")
        size = int(self.headers.get("Content-Length", 0))
        if not 0 < size <= 16 * LIMIT:
            raise Problem(413, "Недопустимый размер запроса")
        data = json.loads(self.rfile.read(size))
        if not isinstance(data, dict):
            raise Problem(400, "Ожидается объект")
        if path == "/api/ticket":
            key = hashlib.sha256(field(data, "ticket").encode()).hexdigest()
            db.execute("BEGIN IMMEDIATE")
            ticket = db.execute("SELECT uid FROM tickets WHERE digest=? AND expires>?", (key,time.time())).fetchone()
            if not ticket:
                raise Problem(401, "Получите новую ссылку через canvas_open")
            db.execute("DELETE FROM tickets WHERE digest=? OR expires<=?", (key,time.time()))
            sid = secrets.token_hex(32)
            db.execute("INSERT INTO sessions VALUES(?,?,?)", (hashlib.sha256(sid.encode()).hexdigest(),ticket["uid"],time.time()+86400))
            return dict(session=sid)
        if path == "/api/logout":
            db.execute("DELETE FROM sessions WHERE token=?", (token,))
            self.cookie = "studio=; Max-Age=0"
            return {}
        if path in ("/api/register", "/api/login"):
            name = field(data, "username", 64).strip().casefold()
            password = field(data, "password", 256)
            if len(password) < 8:
                raise Problem(400, "Пароль от 8 символов")
            row = db.execute("SELECT * FROM users WHERE name=?", (name,)).fetchone()
            if row and row["salt"] is None:
                raise Problem(401, "Используйте вход через T3")
            salt = row["salt"] if row else secrets.token_bytes(16)
            digest = hashlib.pbkdf2_hmac("sha256", password.encode(), salt, 600000)
            if path == "/api/register":
                try:
                    uid = db.execute("INSERT INTO users(name,salt,digest) VALUES(?,?,?)", (name,salt,digest)).lastrowid
                except sqlite3.IntegrityError:
                    raise Problem(409, "Имя занято")
            elif row and hmac.compare_digest(row["digest"], digest):
                uid = row["id"]
            else:
                raise Problem(401, "Неверное имя или пароль")
            sid = secrets.token_hex(32)
            db.execute("DELETE FROM sessions WHERE expires<=? OR token=?", (time.time(), token))
            db.execute("INSERT INTO sessions VALUES(?,?,?)", (hashlib.sha256(sid.encode()).hexdigest(),uid,time.time()+604800))
            self.cookie = "studio=" + sid + "; Max-Age=604800"
            return {}
        if not user:
            raise Problem(401, "Войдите в аккаунт")
        if path == "/api/project":
            return dict(id=db.execute("INSERT INTO projects(owner,name) VALUES(?,?)", (user["id"],field(data,"name").strip())).lastrowid)
        if path == "/api/screenshot":
            raw = base64.b64decode(field(data,"image",12*LIMIT), validate=True)
            if len(raw) > 8*LIMIT:
                raise Problem(413, "Изображение больше 8 МБ")
            return save(db,user["id"],dict(project=data.get("project"), title=data.get("title"),
                                            kind="html",content=image_html(raw)),False)
        if path == "/api/marks":
            pid, base, marks = (data.get(key) for key in ("project","revision","marks"))
            if type(pid) != int or type(base) != int or not isinstance(marks, list) or not all(
                isinstance(m,dict) and isinstance(m.get("id"),str) and isinstance(m.get("type"),str) for m in marks
            ):
                raise Problem(400, "Неверная разметка")
            db.execute("BEGIN IMMEDIATE")
            if not db.execute("SELECT 1 FROM projects WHERE owner=? AND id=?", (user["id"],pid)).fetchone():
                raise Problem(404, "Холст не найден")
            old = db.execute("SELECT revision FROM annotations WHERE project=?", (pid,)).fetchone()
            if base != (old[0] if old else 0):
                raise Problem(409, "Разметка изменилась в другой вкладке. Ваши правки не сохранены")
            db.execute("INSERT OR REPLACE INTO annotations VALUES(?,?,?)", (pid,base+1,json.dumps(marks,allow_nan=False)))
            return dict(revision=base+1)
        if path == "/api/layout":
            aid, pid = data.get("artifact"), data.get("project")
            if type(aid) != int or type(pid) != int or not db.execute(
                "SELECT 1 FROM artifacts a JOIN projects p ON p.id=a.project "
                "WHERE a.id=? AND p.id=? AND p.owner=?", (aid, pid, user["id"])
            ).fetchone():
                raise Problem(404, "Экран не найден")
            box = [data.get(k) for k in ("x", "y", "w", "h")]
            if not all(type(v) in (float, int) and abs(v) <= 1e9 for v in box) or not all(
                1 <= v <= 32768 for v in box[2:]
            ):
                raise Problem(400, "Недопустимые размеры или координаты")
            db.execute("INSERT OR REPLACE INTO frames VALUES(?,?,?,?,?)", (aid, *box))
            return {}
        if path in ("/api/save", "/api/generate"):
            return save(db, user["id"], data, path == "/api/generate")
        raise Problem(404, "Нет метода")

    def do_GET(self):
        try:
            with closing(connect()) as db, db:
                result = self.dispatch(db)
            if result is not None:
                self.send(200, result)
        except Problem as e:
            self.send(e.status, dict(error=e.message))
        except (ValueError, OverflowError):
            self.send(400, dict(error="Некорректные данные"))

    do_POST = do_GET


if __name__ == "__main__":
    if not (ROOT / "static" / "index.html").is_file():
        raise SystemExit("Не найден интерфейс studio/static/index.html")
    initialize()
    with ThreadingHTTPServer(("127.0.0.1", int(os.getenv("PORT", 8765))), Handler) as server:
        print(f"http://127.0.0.1:{server.server_port}", flush=True)
        server.serve_forever()
