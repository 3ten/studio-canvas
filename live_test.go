package main

import (
	"context"
	"github.com/coder/websocket"
	"github.com/coder/websocket/wsjson"
	"testing"
	"time"
)

func TestLiveReview(t *testing.T) {
	db := openStore(t.TempDir())
	defer db.Close()
	s := store{db}
	uid := s.insert("INSERT INTO users(name) VALUES('test')")
	pid := s.insert("INSERT INTO projects(owner,name) VALUES(?,'test')", uid)
	srv, port, err := browserServer(db)
	check(err)
	defer srv.Close()
	link := s.reviewLink(pid, "ws://127.0.0.1:"+port)
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	read := func(c *websocket.Conn) M { var m M; check(wsjson.Read(ctx, c, &m)); return m }
	connect := func(key any) *websocket.Conn {
		c, _, e := websocket.Dial(ctx, link["url"].(string), nil)
		check(e)
		check(wsjson.Write(ctx, c, M{"key": key}))
		return c
	}
	invalid := connect("no")
	defer invalid.CloseNow()
	if _, _, e := invalid.Read(ctx); websocket.CloseStatus(e) != websocket.StatusPolicyViolation {
		t.Fatal(e)
	}
	a := connect(link["key"])
	defer a.CloseNow()
	b := connect(link["key"])
	defer b.CloseNow()
	read(a)
	read(b)
	op := M{"id": "note", "after": M{"id": "note", "text": "hello", "x": 1, "y": 1, "type": "comment"}}
	write := func(op M) M {
		check(wsjson.Write(ctx, a, M{"seq": 1, "ops": []M{op}}))
		return read(a)
	}
	if id(write(op), "revision") != 1 || id(read(b), "revision") != 1 {
		t.Fatal("missing broadcast")
	}
	if id(write(op), "revision") != 1 {
		t.Fatal("duplicate retry")
	}
	if write(M{"id": "note", "before": nil, "after": M{"text": "stale"}})["error"] == nil {
		t.Fatal("lost update")
	}
	if len(s.feedback(pid, "canvas_get_feedback", M{})["comments"].([]M)) != 1 {
		t.Fatal("MCP feedback")
	}
	if id(write(M{"id": "note", "before": op["after"], "after": nil}), "revision") != 2 {
		t.Fatal("delete")
	}
}
