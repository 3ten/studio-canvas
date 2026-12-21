import json
import bridge
import tempfile
import threading
import unittest
from http.client import HTTPConnection
from pathlib import Path
from unittest.mock import patch
import server


class StudioTest(unittest.TestCase):
    def test_workspace(self):
        with tempfile.TemporaryDirectory() as tmp, patch.object(server, "DATA", Path(tmp)):
            server.initialize()
            with server.ThreadingHTTPServer(("127.0.0.1", 0), server.Handler) as http:
                threading.Thread(target=http.serve_forever, daemon=True).start()
                try:
                    self.exercise(http.server_port)
                finally:
                    http.shutdown()

    def exercise(self, port):
        cookie = ""
        def call(route, data=None, status=200):
            nonlocal cookie
            conn = HTTPConnection("127.0.0.1", port)
            conn.request("GET" if data is None else "POST", "/api/" + route,
                         json.dumps(data) if data is not None else None,
                         {"Content-Type":"application/json","Origin":f"http://127.0.0.1:{port}","Cookie":cookie})
            response = conn.getresponse()
            cookie = response.getheader("Set-Cookie", cookie).split(";")[0]
            result = json.loads(response.read())
            conn.close()
            self.assertEqual(response.status, status, result)
            return result

        for path, mime in [("/", "text/html"), ("/app.js", "text/javascript"), ("/canvas.js", "text/javascript"), ("/style.css", "text/css")]:
            conn = HTTPConnection("127.0.0.1", port)
            conn.request("GET", path)
            response = conn.getresponse()
            self.assertEqual(response.status, 200)
            self.assertEqual(response.headers.get_content_type(), mime)
            self.assertTrue(response.read())
            conn.close()
        self.assertIsNone(call("state")["user"])
        from contextlib import closing
        with closing(server.connect()) as db, db:
            link = bridge.execute(db, ("local","p1","Studio",str(server.DATA)), "canvas_open", {})
        ticket = dict(ticket=link["url"].split("#ticket=")[1])
        session = call("ticket",ticket)["session"]
        call("ticket",ticket,401)
        conn = HTTPConnection("127.0.0.1",port)
        conn.request("GET","/api/state",headers={"X-Studio-Session":session})
        self.assertEqual(json.loads(conn.getresponse().read())["projects"][0]["name"],"Studio")
        conn.close()
        self.assertIsNone(call("state")["user"])
        alice = dict(username="Алиса", password="test-pass")
        call("register", alice)
        pid = call("project", dict(name="А"))["id"]
        doc = dict(project=pid, title="Макет", kind="html", content="one")
        doc["artifact"] = call("save", doc)["id"]
        doc.update(base=call("state")["projects"][0]["artifacts"][0]["versions"][0]["id"], content="two")
        call("save", doc)
        call("save", doc, 409)
        doc["base"] = call("state")["projects"][0]["artifacts"][0]["versions"][-1]["id"]
        with patch.object(server, "MODEL", "local"), patch.object(server.urllib.request, "urlopen") as post:
            post.return_value.__enter__.return_value.read.return_value = json.dumps(
                {"choices":[{"message":{"content":"```html\nthree\n```"}}]})
            call("generate", dict(doc, prompt="Добавь заголовок"))
            self.assertEqual(json.loads(post.call_args.args[0].data)["model"], "local")
        frame = dict(project=pid, artifact=doc["artifact"], x=-40.5, y=20, w=900, h=620)
        marks = dict(project=pid,revision=0,marks=[dict(id="note",type="comment",text="Тест")])
        self.assertEqual(call("marks",marks)["revision"],1)
        call("marks",marks,409)
        self.assertEqual(call("state")["projects"][0]["marks"],marks["marks"])
        call("layout", frame)
        call("layout", dict(frame, w=-1), 400)
        call("logout", {})
        call("save", doc, 401)
        call("layout", frame, 401)
        call("register", dict(alice, username="Боб"))
        call("marks", marks, 404)
        call("layout", frame, 404)
        self.assertEqual(call("state")["projects"], [])
        call("save", doc, 404)
        doc["project"] = call("project", dict(name="Б"))["id"]
        call("save", doc, 404)
        call("login", alice)
        self.assertEqual(call("state")["projects"][0]["artifacts"][0]["layout"]["x"], -40.5)
        history = call("state")["projects"][0]["artifacts"][0]["versions"]
        self.assertEqual([v["content"] for v in history], ["one", "two", "three"])


if __name__ == "__main__":
    unittest.main()
