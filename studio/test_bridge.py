import base64
import tempfile
import unittest
from contextlib import closing
from pathlib import Path
from unittest.mock import patch
import bridge
import server


class BridgeTest(unittest.TestCase):
    def test_scoped_tools(self):
        with tempfile.TemporaryDirectory() as tmp, patch.object(server, "DATA", Path(tmp)):
            server.initialize()
            with closing(server.connect()) as db, db:
                def run(tool, project="a", **args):
                    result = bridge.execute(db, ("local",project,"Demo",tmp), tool,args)
                    db.commit()
                    return result

                pid = run("canvas_read")[0]["id"]
                aid = run("canvas_add_frame", title="A",kind="html",content="v1",thread="test")["id"]
                self.assertEqual(run("canvas_read","b")[0]["artifacts"], [])
                with self.assertRaises(ValueError):
                    run("canvas_read","b",canvas=pid)
                item = run("canvas_read",canvas=pid)["artifacts"][0]
                self.assertTrue(item["thread"].endswith("/test"))
                base = item["versions"][0]["id"]
                run("canvas_update_frame", artifact=aid,base=base,content="v2")
                latest = run("canvas_read")[0]["artifacts"][0]["versions"][-1]["id"]
                run("canvas_restore",artifact=aid,base=latest,version=base)
                self.assertEqual(run("canvas_read",canvas=pid)["artifacts"][0]["versions"][-1]["content"],"v1")
                with self.assertRaises(ValueError):
                    run("canvas_screenshot",path="../outside.png",title="Outside",thread="test")
                Path(tmp,"shot.png").write_bytes(base64.b64decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII="))
                run("canvas_screenshot",path="shot.png",title="Shot",thread="test")
                with patch.object(bridge.tempfile,"mkdtemp",return_value=tmp):
                    out = run("canvas_render")
                self.assertIn("data:image/png",Path(out["path"]).read_text())
                self.assertIn("#ticket=",run("canvas_open")["url"])


if __name__ == "__main__":
    unittest.main()
