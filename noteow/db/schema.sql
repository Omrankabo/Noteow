-- Noteow local database. Source of truth on the laptop. Rust (rusqlite) will run this same file.
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS space (
  id    TEXT PRIMARY KEY,
  name  TEXT NOT NULL UNIQUE,
  color TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS item (
  id          TEXT PRIMARY KEY,
  type        TEXT NOT NULL CHECK (type IN ('note','voice','task','checklist','tutorial','project','person','event','image')),
  title       TEXT NOT NULL DEFAULT '',
  body_md     TEXT NOT NULL DEFAULT '',
  space_id    TEXT REFERENCES space(id),
  pinned      INTEGER NOT NULL DEFAULT 0,
  due_at      TEXT,
  remind_at   TEXT,
  status      TEXT NOT NULL DEFAULT 'open',
  source      TEXT NOT NULL DEFAULT 'text',
  lang        TEXT,
  created_at  TEXT NOT NULL,
  updated_at  TEXT NOT NULL,
  deleted_at  TEXT,
  images      TEXT NOT NULL DEFAULT '[]', -- [{id, mime}]; files are in image_file
  project     TEXT,                       -- {id, stage}; the project is a record
  people      TEXT NOT NULL DEFAULT '[]'  -- contact ids
);
CREATE INDEX IF NOT EXISTS item_created ON item(created_at);
CREATE INDEX IF NOT EXISTS item_due ON item(due_at);

CREATE TABLE IF NOT EXISTS meta (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

-- Contacts, deals, invoices, projects and the business profile. One row per record, fields kept as JSON
-- (shapes in src/lib/business.ts) so they sync the same way and can gain fields without migrations.
CREATE TABLE IF NOT EXISTS record (
  id         TEXT PRIMARY KEY,
  kind       TEXT NOT NULL CHECK (kind IN ('contact','deal','invoice','profile','project')),
  json       TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS record_kind ON record(kind);

-- Sync. `base` is the version this laptop and the server last agreed on (see src-tauri/src/sync.rs).
CREATE TABLE IF NOT EXISTS sync_state (
  id          TEXT PRIMARY KEY,
  base        TEXT NOT NULL,
  remote_time TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS image_file (
  id       TEXT PRIMARY KEY,
  mime     TEXT NOT NULL,
  uploaded INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS tag (
  id   TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE
);
CREATE TABLE IF NOT EXISTS item_tag (
  item_id TEXT NOT NULL REFERENCES item(id) ON DELETE CASCADE,
  tag_id  TEXT NOT NULL REFERENCES tag(id) ON DELETE CASCADE,
  PRIMARY KEY (item_id, tag_id)
);

CREATE TABLE IF NOT EXISTS link (
  id      TEXT PRIMARY KEY,
  from_id TEXT NOT NULL REFERENCES item(id) ON DELETE CASCADE,
  to_id   TEXT NOT NULL REFERENCES item(id) ON DELETE CASCADE,
  kind    TEXT NOT NULL DEFAULT 'wikilink'
);

-- Full-text search. The app normalises text first (see src/lib/normalize.ts) and writes
-- title/body here itself. SQLite's own tokenizer does not strip Arabic diacritics, so triggers
-- cannot do this job.
CREATE VIRTUAL TABLE IF NOT EXISTS item_search USING fts5(
  item_id UNINDEXED, title, body, tokenize="unicode61 remove_diacritics 2"
);

INSERT OR IGNORE INTO space(id, name, color) VALUES
  ('studies','Studies','yellow'), ('work','Work','orange'),
  ('personal','Personal','green'), ('sales','Sales','blue');
