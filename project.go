package main

import (
	"encoding/json"
	"regexp"
)

func normalizeBoard(input any) M {
	var p M
	check(json.Unmarshal([]byte(encode(input)), &p))
	var frames []M
	check(json.Unmarshal([]byte(encode(p["artifacts"])), &frames))
	for _, a := range frames {
		var versions []M
		check(json.Unmarshal([]byte(encode(a["versions"])), &versions))
		a["versions"] = versions
	}
	p["artifacts"] = frames
	return p
}

var colorPattern = regexp.MustCompile("^#[a-fA-F0-9]{6}$")

func (s store) design(pid int64, m M) M {
	if m["tokens"] == nil {
		result := M{}
		row := s.one("SELECT tokens FROM design_systems WHERE project=?", pid)
		if row != nil {
			check(json.Unmarshal([]byte(row["tokens"].(string)), &result))
		}
		return result
	}
	tokens, ok := m["tokens"].(M)
	if !ok {
		fail(400, "Expected tokens")
	}
	for key, v := range tokens {
		switch key {
		case "accent", "background", "ink", "surface":
			value, _ := v.(string)
			if !colorPattern.MatchString(value) {
				fail(400, "Use #RRGGBB")
			}
		case "font":
			if v != "system-ui" && v != "Georgia" && v != "monospace" && v != "Arial" {
				fail(400, "Unknown font")
			}
		case "radius":
			n := number(tokens, key)
			if n < 0 || n > 80 {
				fail(400, "Radius 0–80")
			}
		default:
			fail(400, "Unknown token")
		}
	}
	s.exec("INSERT OR REPLACE INTO design_systems VALUES(?,?)", pid, encode(tokens))
	return tokens
}
func (s store) branch(uid, pid int64, m M) M {
	m["project"] = pid
	aid := s.frame(uid, m)
	version := id(m, "version")
	row := s.one("SELECT a.kind,v.content FROM versions v JOIN artifacts a ON a.id=v.artifact WHERE v.id=? AND a.id=?", version, aid)
	if row == nil {
		fail(404, "Unknown version")
	}
	result := s.save(uid, M{"project": pid, "title": field(m, "title", 120), "kind": row["kind"], "content": row["content"]}, "")
	s.exec("INSERT INTO branches VALUES(?,?)", result["id"], version)
	s.exec("INSERT INTO membership SELECT ?,section FROM membership WHERE artifact=?", result["id"], aid)
	return result
}
func (s store) importBoard(uid int64, input M) M {
	if input["format"] != "studio-board-1" {
		fail(400, "Expected a Studio Canvas backup")
	}
	p := normalizeBoard(input["board"])
	pid := s.insert("INSERT INTO projects(owner,name) VALUES(?,?)", uid, field(p, "name", 120))
	ids, versions := map[int64]int64{}, map[int64]int64{}
	for _, a := range p["artifacts"].([]M) {
		old := id(a, "id")
		if ids[old] != 0 {
			fail(400, "Duplicate frame")
		}
		m := M{"project": pid, "kind": a["kind"], "title": a["title"]}
		for _, v := range a["versions"].([]M) {
			m["content"] = v["content"]
			prompt, _ := v["prompt"].(string)
			aid := id(s.save(uid, m, prompt), "id")
			ids[old] = aid
			m["artifact"] = aid
			vid := id(s.one("SELECT max(id) AS id FROM versions WHERE artifact=?", aid), "id")
			m["base"] = vid
			versions[id(v, "id")] = vid
			if v["status"] != nil {
				s.status(uid, M{"project": pid, "artifact": aid, "version": vid, "status": v["status"]})
			}
		}
		if ids[old] == 0 {
			fail(400, "Missing versions")
		}
		if box, ok := a["layout"].(M); ok {
			box["project"] = pid
			box["artifact"] = ids[old]
			s.move(uid, box)
		}
		if sec, ok := a["section"].(M); ok {
			s.workflow(uid, pid, "create_section", M{"artifacts": []any{ids[old]}, "name": sec["name"]})
		}
		if src, ok := a["source"].(M); ok {
			src["artifact"] = ids[old]
			src["commit"] = src["revision"]
			s.workflow(uid, pid, "source", src)
		}
	}
	for _, a := range p["artifacts"].([]M) {
		if a["parentVersion"] != nil {
			if v := versions[id(a, "parentVersion")]; v != 0 {
				s.exec("INSERT INTO branches VALUES(?,?)", ids[id(a, "id")], v)
			}
		}
	}
	links, _ := p["links"].([]any)
	for _, v := range links {
		l, _ := v.(M)
		l["artifact"] = ids[id(l, "source")]
		l["target"] = ids[id(l, "target")]
		s.workflow(uid, pid, "connect", l)
	}
	marks, _ := p["marks"].([]any)
	for _, v := range marks {
		mark, _ := v.(M)
		field(mark, "id", 512)
		field(mark, "type", 64)
		if mark["artifact"] != nil {
			mark["artifact"] = ids[id(mark, "artifact")]
		}
		if mark["version"] != nil {
			mark["version"] = versions[id(mark, "version")]
		}
	}
	if len(marks) > 0 {
		s.exec("INSERT INTO annotations VALUES(?,1,?)", pid, encode(marks))
	}
	if p["tokens"] != nil {
		s.design(pid, M{"tokens": p["tokens"]})
	}
	return M{"id": pid}
}
