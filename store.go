package main

import (
	"crypto/rand"
	"crypto/sha256"
	"database/sql"
	"embed"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"github.com/jmoiron/sqlx"
	"math"
	_ "modernc.org/sqlite"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"unicode/utf8"
)

//go:embed studio/static/* studio/app-resource.html studio/schema.sql studio/inline.html studio/tools.json
var assets embed.FS

type M = map[string]any
type problem struct {
	Status  int
	Message string
}

func fail(code int, msg string) { panic(problem{code, msg}) }
func check(err error) {
	if err != nil {
		panic(err)
	}
}
func must[T any](v T, err error) T { check(err); return v }
func asset(name string) string     { return string(must(assets.ReadFile("studio/" + name))) }
func encode(v any) string          { return string(must(json.Marshal(v))) }
func token() string                { b := make([]byte, 32); must(rand.Read(b)); return hex.EncodeToString(b) }
func hash(s string) string         { b := sha256.Sum256([]byte(s)); return hex.EncodeToString(b[:]) }
func env(k, d string) string {
	if v := os.Getenv(k); v != "" {
		return v
	}
	return d
}
func openStore(dir string) *sqlx.DB {
	check(os.MkdirAll(dir, 0700))
	db := must(sqlx.Open("sqlite", filepath.ToSlash(filepath.Join(dir, "studio.sqlite"))+"?_pragma=foreign_keys(1)&_pragma=busy_timeout(5000)&_txlock=immediate"))
	must(db.Exec(asset("schema.sql")))
	return db
}

type store struct{ sqlx.Ext }

func (s store) rows(q string, args ...any) []M {
	rows := must(s.Queryx(q, args...))
	defer rows.Close()
	res := []M{}
	for rows.Next() {
		m := M{}
		check(rows.MapScan(m))
		res = append(res, m)
	}
	check(rows.Err())
	return res
}
func (s store) one(q string, args ...any) M {
	rows := s.rows(q, args...)
	if len(rows) == 0 {
		return nil
	}
	return rows[0]
}
func (s store) exec(q string, args ...any) sql.Result { return must(s.Exec(q, args...)) }
func (s store) insert(q string, args ...any) int64    { return must(s.exec(q, args...).LastInsertId()) }
func transaction(db *sqlx.DB, fn func(store) any) any {
	tx := must(db.Beginx())
	defer tx.Rollback()
	v := fn(store{tx})
	check(tx.Commit())
	return v
}
func field(m M, k string, n int) string {
	v, _ := m[k].(string)
	if strings.TrimSpace(v) == "" || utf8.RuneCountInString(v) > n {
		fail(400, "Проверьте поле "+k)
	}
	return v
}
func number(m M, k string) float64 {
	v, ok := m[k].(float64)
	if !ok || math.Abs(v) > 1e15 {
		fail(400, "Проверьте поле "+k)
	}
	return v
}
func id(m M, k string) int64 {
	if v, ok := m[k].(int64); ok {
		return v
	}
	v := number(m, k)
	if v != math.Trunc(v) {
		fail(400, "Неверный ID")
	}
	return int64(v)
}
func (s store) boards(uid int64, content bool) []M {
	boards := s.rows("SELECT id,name FROM projects WHERE owner=? ORDER BY id", uid)
	cols := "id,prompt,created,coalesce((SELECT status FROM reviews WHERE version=versions.id),'draft') AS status"
	if content {
		cols += ",content"
	}
	for _, p := range boards {
		p["sections"] = s.rows("SELECT id,name FROM sections WHERE project=? ORDER BY id", p["id"])
		p["links"] = s.rows("SELECT id,source,target,u,v,label FROM transitions WHERE project=? ORDER BY id", p["id"])
		p["tokens"] = s.design(id(p, "id"), M{})
		p["revision"] = 0
		p["marks"] = []M{}
		if a := s.one("SELECT revision,marks FROM annotations WHERE project=?", p["id"]); a != nil {
			p["revision"] = a["revision"]
			p["marks"] = json.RawMessage(a["marks"].(string))
		}
		frames := s.rows("SELECT id,title,kind,thread FROM artifacts LEFT JOIN origins ON artifact=id WHERE project=? ORDER BY id", p["id"])
		for _, a := range frames {
			a["section"] = s.one("SELECT id,name FROM sections JOIN membership ON section=id WHERE artifact=?", a["id"])
			a["source"] = s.one("SELECT widget,test,commit_ref AS revision FROM sources WHERE artifact=?", a["id"])
			a["parentVersion"] = s.one("SELECT parent_version FROM branches WHERE artifact=?", a["id"])["parent_version"]
			a["layout"] = s.one("SELECT x,y,w,h FROM frames WHERE artifact=?", a["id"])
			a["versions"] = s.rows("SELECT "+cols+" FROM versions WHERE artifact=? ORDER BY id", a["id"])
		}
		p["artifacts"] = frames
	}
	return boards
}
func (s store) owner(uid, pid int64) {
	if s.one("SELECT 1 FROM projects WHERE id=? AND owner=?", pid, uid) == nil {
		fail(404, "Проект не найден")
	}
}
func (s store) frame(uid int64, m M) int64 {
	aid := id(m, "artifact")
	if s.one("SELECT 1 FROM artifacts a JOIN projects p ON p.id=a.project WHERE a.id=? AND p.id=? AND owner=?", aid, id(m, "project"), uid) == nil {
		fail(404, "Экран не найден")
	}
	return aid
}
func screenshot(data []byte) string {
	mime := http.DetectContentType(data)
	if len(data) > 8<<20 || !(mime == "image/png" || mime == "image/jpeg" || mime == "image/webp") {
		fail(400, "Нужен PNG, JPEG или WebP до 8 МБ")
	}
	return `<!doctype html><style>html,body{height:100%;margin:0}img{width:100%;height:100%;object-fit:contain}</style><img alt="Скриншот" src="data:` + mime + ";base64," + base64.StdEncoding.EncodeToString(data) + `">`
}
func (s store) save(uid int64, m M, prompt string) M {
	pid := id(m, "project")
	s.owner(uid, pid)
	title := strings.TrimSpace(field(m, "title", 120))
	kind := field(m, "kind", 8)
	if kind != "html" && kind != "text" && kind != "svg" {
		fail(400, "Формат не поддерживается")
	}
	content, ok := m["content"].(string)
	if !ok || len(content) > 12<<20 {
		fail(400, "Проверьте содержимое")
	}
	var aid int64
	if m["artifact"] == nil {
		if m["base"] != nil {
			fail(409, "Неверная версия")
		}
		aid = s.insert("INSERT INTO artifacts(project,title,kind) VALUES(?,?,?)", pid, title, kind)
	} else {
		aid = s.frame(uid, m)
		if m["base"] == nil || s.one("SELECT max(id) AS latest FROM versions WHERE artifact=?", aid)["latest"] != id(m, "base") {
			fail(409, "Версия изменилась. Обновите страницу")
		}
		s.exec("UPDATE artifacts SET title=?,kind=? WHERE id=?", title, kind, aid)
	}
	s.exec("INSERT INTO versions(artifact,content,prompt) VALUES(?,?,?)", aid, content, prompt)
	return M{"id": aid}
}
