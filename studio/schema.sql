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
CREATE TABLE IF NOT EXISTS reviews(
 version INTEGER PRIMARY KEY REFERENCES versions, status TEXT NOT NULL
 CHECK(status IN ('draft','review','approved','implemented')));
CREATE TABLE IF NOT EXISTS sections(id INTEGER PRIMARY KEY, project INTEGER REFERENCES projects, name TEXT, UNIQUE(project,name));
CREATE TABLE IF NOT EXISTS membership(artifact INTEGER PRIMARY KEY REFERENCES artifacts, section INTEGER REFERENCES sections);
CREATE TABLE IF NOT EXISTS transitions(id INTEGER PRIMARY KEY, project INTEGER REFERENCES projects, source INTEGER REFERENCES artifacts, target INTEGER REFERENCES artifacts, u REAL, v REAL, label TEXT);
CREATE TABLE IF NOT EXISTS sources(artifact INTEGER PRIMARY KEY REFERENCES artifacts, widget TEXT, test TEXT, commit_ref TEXT);
CREATE TABLE IF NOT EXISTS selections(project INTEGER PRIMARY KEY REFERENCES projects, payload TEXT);
