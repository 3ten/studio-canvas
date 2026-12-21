package main

import "encoding/json"

func (s store) move(uid int64, m M) M {
	aid := s.frame(uid, m)
	x, y := number(m, "x"), number(m, "y")
	w, h := 960.0, 640.0
	if old := s.one("SELECT w,h FROM frames WHERE artifact=?", aid); old != nil {
		w, h = number(old, "w"), number(old, "h")
	}
	if m["w"] != nil {
		w = number(m, "w")
	}
	if m["h"] != nil {
		h = number(m, "h")
	}
	if w < 1 || h < 1 || w > 32768 || h > 32768 || x < -1e9 || x > 1e9 || y < -1e9 || y > 1e9 {
		fail(400, "Неверные размеры")
	}
	s.exec("INSERT OR REPLACE INTO frames VALUES(?,?,?,?,?)", aid, x, y, w, h)
	return M{"artifact": aid, "x": x, "y": y, "w": w, "h": h}
}
func (s store) status(uid int64, m M) M {
	aid := s.frame(uid, m)
	v := id(m, "version")
	status := field(m, "status", 32)
	if s.one("SELECT id FROM versions WHERE id=? AND artifact=?", v, aid) == nil {
		fail(404, "Версия не найдена")
	}
	switch status {
	case "draft", "review", "approved", "implemented":
	default:
		fail(400, "Неверный статус")
	}
	s.exec("INSERT OR REPLACE INTO reviews VALUES(?,?)", v, status)
	return M{"artifact": aid, "version": v, "status": status}
}
func (s store) feedback(pid int64, action string, m M) M {
	var marks []M
	var rev int64
	if row := s.one("SELECT revision,marks FROM annotations WHERE project=?", pid); row != nil {
		rev = id(row, "revision")
		check(json.Unmarshal([]byte(row["marks"].(string)), &marks))
	}
	items := []M{}
	if action == "canvas_get_feedback" {
		for _, mark := range marks {
			if mark["type"] != "comment" || mark["resolved"] == true && m["include_resolved"] != true {
				continue
			}
			if m["artifact"] != nil && mark["artifact"] != m["artifact"] {
				continue
			}
			items = append(items, mark)
		}
		return M{"canvas": pid, "revision": rev, "comments": items}
	}
	if id(m, "revision") != rev {
		fail(409, "Замечания изменились. Повторите canvas_get_feedback")
	}
	if action == "canvas_resolve_comment" {
		found := false
		for _, mark := range marks {
			if mark["type"] == "comment" && mark["id"] == field(m, "comment", 512) {
				mark["resolved"] = m["resolved"] != false
				found = true
				break
			}
		}
		if !found {
			fail(404, "Комментарий не найден")
		}
	} else {
		incoming, ok := m["comments"].([]any)
		if !ok || len(incoming) == 0 {
			fail(400, "Нет комментариев")
		}
		for _, v := range incoming {
			c, _ := v.(M)
			cid := field(c, "id", 512)
			field(c, "text", 16000)
			number(c, "x")
			number(c, "y")
			if c["artifact"] != nil && s.one("SELECT 1 FROM versions v JOIN artifacts a ON a.id=v.artifact WHERE v.id=? AND a.id=? AND a.project=?", id(c, "version"), id(c, "artifact"), pid) == nil {
				fail(404, "Версия не найдена")
			}
			c["type"] = "comment"
			c["resolved"] = false
			for _, prev := range marks {
				if prev["id"] == cid {
					fail(409, "Комментарий уже существует")
				}
			}
			marks = append(marks, c)
		}
	}
	s.exec("INSERT OR REPLACE INTO annotations VALUES(?,?,?)", pid, rev+1, encode(marks))
	return M{"canvas": pid, "revision": rev + 1}
}
