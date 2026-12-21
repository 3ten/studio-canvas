package main

import (
	"crypto/hmac"
	"crypto/pbkdf2"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"github.com/jmoiron/sqlx"
	"golang.org/x/text/cases"
	"io"
	"log"
	"net/http"
	"os"
	"strings"
	"time"
	"unicode/utf8"
)

func generate(m M, prompt string) string {
	model := os.Getenv("STUDIO_MODEL")
	if model == "" {
		fail(503, "Задайте STUDIO_MODEL")
	}
	body := encode(M{"model": model, "messages": []M{
		{"role": "system", "content": "Return only a standalone " + field(m, "kind", 8) + " file without Markdown fences or external assets."},
		{"role": "user", "content": encode(M{"file": m["content"], "request": prompt})},
	}})
	req := must(http.NewRequest("POST", env("STUDIO_URL", "http://127.0.0.1:11434/v1/chat/completions"), strings.NewReader(body)))
	req.Header.Set("Content-Type", "application/json")
	if key := os.Getenv("STUDIO_KEY"); key != "" {
		req.Header.Set("Authorization", "Bearer "+key)
	}
	client := http.Client{Timeout: 120 * time.Second, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}
	res, err := client.Do(req)
	if err != nil {
		fail(502, "Модель недоступна")
	}
	defer res.Body.Close()
	var out struct {
		Choices []struct {
			Message struct{ Content string }
			Finish  string `json:"finish_reason"`
		}
	}
	if res.StatusCode != 200 || json.NewDecoder(io.LimitReader(res.Body, 4<<20)).Decode(&out) != nil || len(out.Choices) == 0 || out.Choices[0].Finish == "length" {
		fail(502, "Ошибка ответа модели")
	}
	v := strings.TrimSpace(out.Choices[0].Message.Content)
	fence := strings.Repeat(string(rune(96)), 3)
	if strings.HasPrefix(v, fence) && strings.HasSuffix(v, fence) {
		_, v, _ = strings.Cut(v, "\n")
		v = strings.TrimSuffix(v, fence)
	}
	if v == "" {
		fail(502, "Пустой ответ модели")
	}
	return v
}
func api(db *sqlx.DB, port string) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-store")
		w.Header().Set("X-Frame-Options", "DENY")
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("Content-Type", "application/json; charset=utf-8")
		defer func() {
			if e := recover(); e != nil {
				p, ok := e.(problem)
				if !ok {
					log.Printf("API failure: %T", e)
					p = problem{500, "Ошибка сервера"}
				}
				w.WriteHeader(p.Status)
				json.NewEncoder(w).Encode(M{"error": p.Message})
			}
		}()
		if r.Host != "127.0.0.1:"+port && r.Host != "localhost:"+port {
			fail(403, "Неверный адрес")
		}
		path := r.URL.Path
		if r.Method == "GET" && !strings.HasPrefix(path, "/api/") {
			if path == "/" {
				path = "/index.html"
			}
			b, err := assets.ReadFile("studio/static" + path)
			if err != nil {
				fail(404, "Не найдено")
			}
			w.Header().Del("Content-Type")
			http.ServeContent(w, r, path, time.Time{}, strings.NewReader(string(b)))
			return
		}
		sid := r.Header.Get("X-Studio-Session")
		if sid == "" {
			if c, err := r.Cookie("studio"); err == nil {
				sid = c.Value
			}
		}
		key := hash(sid)
		s := store{db}
		now := time.Now().Unix()
		user := s.one("SELECT id,name FROM users JOIN sessions ON uid=id WHERE token=? AND expires>?", key, now)
		uid, _ := user["id"].(int64)
		send := func(v any) { json.NewEncoder(w).Encode(v) }
		if r.Method == "GET" && (path == "/api/state" || path == "/api/changes") {
			revision := s.one("SELECT coalesce(max(revision),0) AS rev FROM changes WHERE uid=?", uid)["rev"]
			if path == "/api/changes" {
				if uid == 0 {
					fail(401, "Войдите в аккаунт")
				}
				send(M{"revision": revision})
				return
			}
			send(M{"revision": revision, "user": user["name"], "projects": s.boards(uid, true), "ai": os.Getenv("STUDIO_MODEL") != ""})
			return
		}
		if r.Method != "POST" || r.Header.Get("Origin") != "http://"+r.Host || strings.Split(r.Header.Get("Content-Type"), ";")[0] != "application/json" {
			fail(403, "Запрос отклонён")
		}
		var m M
		if json.NewDecoder(http.MaxBytesReader(w, r.Body, 16<<20)).Decode(&m) != nil || m == nil {
			fail(400, "Проверьте запрос")
		}
		cookie := func(value string, age int) {
			http.SetCookie(w, &http.Cookie{Name: "studio", Value: value, HttpOnly: true, Path: "/", SameSite: http.SameSiteStrictMode, MaxAge: age})
		}
		switch path {
		case "/api/logout":
			s.exec("DELETE FROM sessions WHERE token=?", key)
			cookie("", -1)
			send(M{})
			return
		case "/api/ticket":
			send(transaction(db, func(tx store) any {
				row := tx.one("DELETE FROM tickets WHERE digest=? AND expires>? RETURNING uid", hash(field(m, "ticket", 120)), now)
				if row == nil {
					fail(401, "Получите новую ссылку через canvas_open")
				}
				v := token()
				tx.exec("INSERT INTO sessions VALUES(?,?,?)", hash(v), row["uid"], now+86400)
				return M{"session": v}
			}))
			return
		case "/api/register", "/api/login":
			name := cases.Fold().String(strings.TrimSpace(field(m, "username", 64)))
			pwd := field(m, "password", 256)
			if utf8.RuneCountInString(pwd) < 8 {
				fail(400, "Пароль от 8 символов")
			}
			u := s.one("SELECT * FROM users WHERE name=?", name)
			salt := []byte(token())
			if u != nil {
				if u["salt"] == nil {
					fail(401, "Вход через T3")
				}
				salt = u["salt"].([]byte)
			}
			digest := must(pbkdf2.Key(sha256.New, pwd, salt, 600000, 32))
			if path == "/api/register" {
				row := s.one("INSERT OR IGNORE INTO users(name,salt,digest) VALUES(?,?,?) RETURNING id", name, salt, digest)
				if row == nil {
					fail(409, "Имя занято")
				}
				uid = id(row, "id")
			} else {
				if u == nil || !hmac.Equal(digest, u["digest"].([]byte)) {
					fail(401, "Неверное имя или пароль")
				}
				uid = id(u, "id")
			}
			v := token()
			s.exec("DELETE FROM sessions WHERE expires<=? OR token=?", now, key)
			s.exec("INSERT INTO sessions VALUES(?,?,?)", hash(v), uid, now+604800)
			cookie(v, 604800)
			send(M{})
			return
		}
		if uid == 0 {
			fail(401, "Войдите в аккаунт")
		}
		prompt := ""
		if path == "/api/generate" {
			s.owner(uid, id(m, "project"))
			prompt = field(m, "prompt", 16000)
			m["content"] = generate(m, prompt)
		}
		send(transaction(db, func(tx store) any {
			switch path {
			case "/api/project":
				return M{"id": tx.insert("INSERT INTO projects(owner,name) VALUES(?,?)", uid, strings.TrimSpace(field(m, "name", 120)))}
			case "/api/screenshot":
				b, err := base64.StdEncoding.DecodeString(field(m, "image", 12<<20))
				if err != nil {
					fail(400, "Некорректное изображение")
				}
				m["content"] = screenshot(b)
				m["kind"] = "html"
				delete(m, "artifact")
				fallthrough
			case "/api/save", "/api/generate":
				return tx.save(uid, m, prompt)
			case "/api/workflow":
				return tx.workflow(uid, id(m, "project"), field(m, "action", 32), m)
			case "/api/layout":
				return tx.move(uid, m)
			case "/api/status":
				return tx.status(uid, m)
			case "/api/marks":
				pid, rev := id(m, "project"), id(m, "revision")
				tx.owner(uid, pid)
				marks, ok := m["marks"].([]any)
				if !ok {
					fail(400, "Неверная разметка")
				}
				for _, v := range marks {
					mark, _ := v.(M)
					field(mark, "id", 512)
					field(mark, "type", 64)
				}
				old := tx.one("SELECT revision FROM annotations WHERE project=?", pid)
				if old == nil && rev != 0 || old != nil && old["revision"] != rev {
					fail(409, "Разметка изменилась в другой вкладке")
				}
				tx.exec("INSERT OR REPLACE INTO annotations VALUES(?,?,?)", pid, rev+1, encode(marks))
				return M{"revision": rev + 1}
			}
			fail(404, "Нет метода")
			return nil
		}))
	}
}
