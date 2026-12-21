package main

import (
	"encoding/json"
	"io"
	"io/fs"
	"os"
	"path/filepath"
	"strings"
)

func (s store) workflow(uid, pid int64, name string, m M) M {
	s.owner(uid, pid)
	m["project"] = pid
	switch name {
	case "create_section":
		title := field(m, "name", 120)
		s.exec("INSERT OR IGNORE INTO sections(project,name) VALUES(?,?)", pid, title)
		sec := s.one("SELECT id,name FROM sections WHERE project=? AND name=?", pid, title)
		members, ok := m["artifacts"].([]any)
		if !ok || len(members) == 0 {
			fail(400, "Выберите экраны")
		}
		for _, a := range members {
			aid := s.frame(uid, M{"project": pid, "artifact": a})
			s.exec("INSERT OR REPLACE INTO membership VALUES(?,?)", aid, sec["id"])
		}
		return sec
	case "connect":
		a := s.frame(uid, m)
		b := s.frame(uid, M{"project": pid, "artifact": m["target"]})
		u, v := number(m, "u"), number(m, "v")
		if a == b || u < 0 || v < 0 || u > 1 || v > 1 {
			fail(400, "Проверьте точку перехода и целевой экран")
		}
		return M{"id": s.insert("INSERT INTO transitions(project,source,target,u,v,label) VALUES(?,?,?,?,?,?)", pid, a, b, u, v, field(m, "label", 120))}
	case "disconnect":
		s.exec("DELETE FROM transitions WHERE id=? AND project=?", id(m, "link"), pid)
		return M{}
	case "source":
		a := s.frame(uid, m)
		values := []string{}
		for _, k := range []string{"widget", "test", "commit"} {
			val, _ := m[k].(string)
			if len(val) > 512 {
				fail(400, "Слишком длинное значение")
			}
			values = append(values, val)
		}
		s.exec("INSERT OR REPLACE INTO sources VALUES(?,?,?,?)", a, values[0], values[1], values[2])
		return M{"id": a}
	case "selection":
		if a := m["artifact"]; a != nil {
			s.frame(uid, m)
		}
		if len(encode(m)) > 8192 {
			fail(400, "Слишком большое выделение")
		}
		s.exec("INSERT OR REPLACE INTO selections VALUES(?,?)", pid, encode(m))
		return M{}
	case "get_selection":
		out := M{}
		if row := s.one("SELECT payload FROM selections WHERE project=?", pid); row != nil {
			check(json.Unmarshal([]byte(row["payload"].(string)), &out))
		}
		return out
	}
	fail(400, "Неизвестная операция")
	return nil
}

func capture(root string, m M) string {
	path := field(m, "path", 4096)
	if !filepath.IsLocal(path) {
		fail(400, "Нужен относительный путь")
	}
	dir := must(os.OpenRoot(root))
	defer dir.Close()
	file := must(dir.Open(path))
	defer file.Close()
	if !must(file.Stat()).Mode().IsRegular() {
		fail(400, "Нужен файл изображения")
	}
	return screenshot(must(io.ReadAll(io.LimitReader(file, (8<<20)+1))))
}
func (s store) compare(pid int64, m M) M {
	a := id(m, "artifact")
	b := a
	if m["other"] != nil {
		b = id(m, "other")
	}
	pair := []M{}
	for i, key := range []string{"left", "right"} {
		aid := []int64{a, b}[i]
		row := s.one("SELECT a.id,a.title,a.kind,f.w,f.h FROM artifacts a LEFT JOIN frames f ON a.id=f.artifact WHERE a.project=? AND a.id=?", pid, aid)
		if row == nil {
			fail(404, "Экран не найден")
		}
		v := s.one("SELECT id,content,coalesce((SELECT status FROM reviews WHERE version=versions.id),'draft') AS status FROM versions WHERE id=? AND artifact=?", id(m, key), aid)
		if v == nil {
			fail(404, "Версия не найдена")
		}
		row["layout"] = M{"w": row["w"], "h": row["h"]}
		row["versions"] = []M{v}
		if i == 1 && a == b {
			pair[0]["versions"] = append(pair[0]["versions"].([]M), v)
		} else {
			pair = append(pair, row)
		}
	}
	return M{"id": pid, "tokens": s.design(pid, M{}), "name": "Сравнение", "marks": []M{}, "artifacts": pair, "comparison": M{"left": m["left"], "right": m["right"]}}
}

// collect imports exports only from a named directory inside the active project.
func (s store) collect(uid, pid int64, root string, m M) M {
	path := field(m, "path", 4096)
	if !filepath.IsLocal(path) {
		fail(400, "Use a project-relative folder")
	}
	dir := must(os.OpenRoot(root))
	defer dir.Close()
	files := must(fs.ReadDir(dir.FS(), filepath.ToSlash(path)))
	frames := []M{}
	total := 0
	for _, entry := range files {
		if !entry.Type().IsRegular() || strings.HasPrefix(entry.Name(), ".") {
			continue
		}
		name := entry.Name()
		rel := filepath.Join(path, name)
		data := M{"project": pid, "title": name}
		switch strings.ToLower(filepath.Ext(name)) {
		case ".png", ".jpg", ".jpeg", ".webp":
			data["kind"] = "html"
			data["content"] = capture(root, M{"path": rel})
		case ".svg":
			if must(entry.Info()).Size() > 8<<20 {
				fail(400, "SVG too large")
			}
			data["kind"] = "svg"
			data["content"] = string(must(dir.ReadFile(rel)))
		default:
			continue
		}
		total += len(data["content"].(string))
		if len(frames) >= 50 || total > 64<<20 {
			fail(400, "Import up to 50 files / 64 MiB per folder")
		}
		frames = append(frames, s.save(uid, data, ""))
	}
	return M{"frames": frames}
}
