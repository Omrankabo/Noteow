//! Local SQLite store. The schema lives in ../db/schema.sql and is shared with the JS test.
use rusqlite::{params, Connection, OptionalExtension};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;

const SCHEMA: &str = include_str!("../../db/schema.sql");

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct Image {
    pub id: String,
    pub mime: String,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct ProjectRef {
    pub id: String,
    pub stage: String,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Item {
    pub id: String,
    #[serde(rename = "type")]
    pub kind: String,
    pub title: String,
    pub body: String,
    pub space: String,
    pub pinned: bool,
    pub tags: Vec<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub due_at: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub done: Option<bool>,
    pub created_at: String,
    pub updated_at: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub deleted_at: Option<String>,
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub images: Vec<Image>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub project: Option<ProjectRef>,
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub people: Vec<String>,
}

/// Makes Arabic and Latin text comparable. Mirrors src/lib/normalize.ts.
pub fn normalize(text: &str) -> String {
    text.chars()
        .filter(|c| !matches!(*c, '\u{064B}'..='\u{065F}' | '\u{0670}' | '\u{0640}'))
        .map(|c| match c {
            '\u{0622}' | '\u{0623}' | '\u{0625}' => '\u{0627}',
            '\u{0649}' => '\u{064A}',
            '\u{0629}' => '\u{0647}',
            c => c,
        })
        .collect::<String>()
        .to_lowercase()
}

pub fn open(path: &std::path::Path) -> rusqlite::Result<Connection> {
    let conn = Connection::open(path)?;
    prepare(&conn)?;
    Ok(conn)
}

fn prepare(conn: &Connection) -> rusqlite::Result<()> {
    conn.execute_batch(SCHEMA)?;
    // Databases made before pictures existed.
    if conn.prepare("SELECT images FROM item LIMIT 0").is_err() {
        conn.execute_batch("ALTER TABLE item ADD COLUMN images TEXT NOT NULL DEFAULT '[]'")?;
    }
    // Databases made before projects existed. The record table also has to accept the new kind, and
    // SQLite can only change that rule by copying the table. All of it happens, or none of it.
    let rule: String = conn.query_row("SELECT sql FROM sqlite_master WHERE name='record'", [], |r| r.get(0))?;
    if !rule.contains("'project'") {
        let tx = conn.unchecked_transaction()?;
        tx.execute_batch(
            "CREATE TABLE record_new (
               id TEXT PRIMARY KEY,
               kind TEXT NOT NULL CHECK (kind IN ('contact','deal','invoice','profile','project')),
               json TEXT NOT NULL,
               updated_at TEXT NOT NULL
             );
             INSERT INTO record_new SELECT id,kind,json,updated_at FROM record;
             DROP TABLE record;
             ALTER TABLE record_new RENAME TO record;
             CREATE INDEX record_kind ON record(kind);",
        )?;
        tx.commit()?;
    }
    if conn.prepare("SELECT project FROM item LIMIT 0").is_err() {
        conn.execute_batch("ALTER TABLE item ADD COLUMN project TEXT")?;
    }
    if conn.prepare("SELECT people FROM item LIMIT 0").is_err() {
        conn.execute_batch("ALTER TABLE item ADD COLUMN people TEXT NOT NULL DEFAULT '[]'")?;
    }
    Ok(())
}

#[cfg(test)]
pub fn open_memory() -> rusqlite::Result<Connection> {
    let conn = Connection::open_in_memory()?;
    prepare(&conn)?;
    Ok(conn)
}

pub fn upsert(conn: &mut Connection, it: &Item) -> rusqlite::Result<()> {
    let tx = conn.transaction()?;
    tx.execute(
        "INSERT INTO item(id,type,title,body_md,space_id,pinned,due_at,status,created_at,updated_at,deleted_at,images,project,people)
         VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,?13,?14)
         ON CONFLICT(id) DO UPDATE SET type=?2,title=?3,body_md=?4,space_id=?5,pinned=?6,due_at=?7,status=?8,updated_at=?10,deleted_at=?11,images=?12,project=?13,people=?14",
        params![
            it.id, it.kind, it.title, it.body, it.space.to_lowercase(), it.pinned as i32, it.due_at,
            if it.done == Some(true) { "done" } else { "open" }, it.created_at, it.updated_at, it.deleted_at, serde_json::to_string(&it.images).unwrap_or_else(|_| "[]".into()),
            it.project.as_ref().and_then(|p| serde_json::to_string(p).ok()), serde_json::to_string(&it.people).unwrap_or_else(|_| "[]".into())
        ],
    )?;
    tx.execute("DELETE FROM item_tag WHERE item_id=?1", params![it.id])?;
    for t in &it.tags {
        tx.execute("INSERT OR IGNORE INTO tag(id,name) VALUES (?1,?1)", params![t])?;
        tx.execute("INSERT OR IGNORE INTO item_tag(item_id,tag_id) VALUES (?1,?2)", params![it.id, t])?;
    }
    tx.execute("DELETE FROM item_search WHERE item_id=?1", params![it.id])?;
    if it.deleted_at.is_none() {
        let tags = it.tags.join(" ");
        tx.execute(
            "INSERT INTO item_search(item_id,title,body) VALUES (?1,?2,?3)",
            params![it.id, normalize(&it.title), normalize(&format!("{} {}", it.body, tags))],
        )?;
    }
    tx.commit()
}

pub fn all(conn: &Connection) -> rusqlite::Result<Vec<Item>> {
    let mut tags: HashMap<String, Vec<String>> = HashMap::new();
    let mut st = conn.prepare("SELECT it.item_id, t.name FROM item_tag it JOIN tag t ON t.id = it.tag_id ORDER BY t.name")?;
    for r in st.query_map([], |r| Ok((r.get::<_, String>(0)?, r.get::<_, String>(1)?)))? {
        let (id, name) = r?;
        tags.entry(id).or_default().push(name);
    }
    let mut st = conn.prepare(
        "SELECT i.id,i.type,i.title,i.body_md,COALESCE(s.name,'Studies'),i.pinned,i.due_at,i.status,i.created_at,i.updated_at,i.deleted_at,i.images,i.project,i.people
         FROM item i LEFT JOIN space s ON s.id = i.space_id ORDER BY i.created_at DESC",
    )?;
    let rows = st.query_map([], |r| {
        let id: String = r.get(0)?;
        let status: String = r.get(7)?;
        Ok(Item {
            tags: tags.get(&id).cloned().unwrap_or_default(),
            id,
            kind: r.get(1)?,
            title: r.get(2)?,
            body: r.get(3)?,
            space: r.get(4)?,
            pinned: r.get::<_, i32>(5)? != 0,
            due_at: r.get(6)?,
            done: if status == "done" { Some(true) } else { None },
            created_at: r.get(8)?,
            updated_at: r.get(9)?,
            deleted_at: r.get(10)?,
            images: serde_json::from_str(&r.get::<_, String>(11)?).unwrap_or_default(),
            project: r.get::<_, Option<String>>(12)?.and_then(|p| serde_json::from_str(&p).ok()),
            people: serde_json::from_str(&r.get::<_, String>(13)?).unwrap_or_default(),
        })
    })?;
    rows.collect()
}

pub fn remove(conn: &mut Connection, ids: &[String]) -> rusqlite::Result<()> {
    let tx = conn.transaction()?;
    for id in ids {
        tx.execute("DELETE FROM item WHERE id=?1", params![id])?;
        tx.execute("DELETE FROM item_search WHERE item_id=?1", params![id])?;
    }
    tx.commit()
}

/// Ids of live items matching every word of the query (prefix match), best first.
pub fn search(conn: &Connection, q: &str, limit: usize) -> rusqlite::Result<Vec<String>> {
    let fts = normalize(q)
        .split_whitespace()
        .map(|w| format!("\"{}\"*", w.replace('"', "")))
        .collect::<Vec<_>>()
        .join(" ");
    if fts.is_empty() {
        return Ok(vec![]);
    }
    let mut st = conn.prepare("SELECT item_id FROM item_search WHERE item_search MATCH ?1 ORDER BY rank LIMIT ?2")?;
    let ids = st.query_map(params![fts, limit as i64], |r| r.get(0))?;
    ids.collect()
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Record {
    pub id: String,
    pub kind: String,
    pub json: String,
    pub updated_at: String,
}

pub fn records_all(conn: &Connection) -> rusqlite::Result<Vec<Record>> {
    let mut st = conn.prepare("SELECT id,kind,json,updated_at FROM record")?;
    let rows = st.query_map([], |r| Ok(Record { id: r.get(0)?, kind: r.get(1)?, json: r.get(2)?, updated_at: r.get(3)? }))?;
    rows.collect()
}

pub fn record_upsert(conn: &Connection, r: &Record) -> rusqlite::Result<()> {
    conn.execute(
        "INSERT INTO record(id,kind,json,updated_at) VALUES (?1,?2,?3,?4)
         ON CONFLICT(id) DO UPDATE SET json=?3, updated_at=?4",
        params![r.id, r.kind, r.json, r.updated_at],
    )?;
    Ok(())
}

pub fn meta_get(conn: &Connection, key: &str) -> rusqlite::Result<Option<String>> {
    conn.query_row("SELECT value FROM meta WHERE key=?1", params![key], |r| r.get(0)).optional()
}
pub fn meta_set(conn: &Connection, key: &str, value: &str) -> rusqlite::Result<()> {
    conn.execute("INSERT INTO meta(key,value) VALUES (?1,?2) ON CONFLICT(key) DO UPDATE SET value=?2", params![key, value])?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn item(id: &str, title: &str, body: &str) -> Item {
        Item { id: id.into(), kind: "note".into(), title: title.into(), body: body.into(), space: "Studies".into(), pinned: false, tags: vec![], due_at: None, done: None,
               created_at: "2026-12-18T10:00:00Z".into(), updated_at: "2026-12-18T10:00:00Z".into(), deleted_at: None, images: vec![], project: None, people: vec![] }
    }

    #[test]
    fn roundtrip_keeps_every_field() {
        let mut c = open_memory().unwrap();
        let mut it = item("a", "Quote", "Send it");
        it.tags = vec!["quote".into(), "work".into()];
        it.pinned = true;
        it.due_at = Some("2026-12-18T16:30".into());
        it.done = Some(true);
        it.space = "Work".into();
        it.images = vec![Image { id: "p".into(), mime: "image/png".into() }];
        it.project = Some(ProjectRef { id: "p1".into(), stage: "s1".into() });
        it.people = vec!["c1".into(), "c2".into()];
        upsert(&mut c, &it).unwrap();
        let mut got = all(&c).unwrap();
        assert_eq!(got.len(), 1);
        got[0].tags.sort();
        assert_eq!(got[0], it);
    }

    #[test]
    fn update_replaces_tags_and_search_text() {
        let mut c = open_memory().unwrap();
        let mut it = item("a", "Rust", "borrow checker");
        it.tags = vec!["old".into()];
        upsert(&mut c, &it).unwrap();
        it.body = "lifetimes".into();
        it.tags = vec!["new".into()];
        upsert(&mut c, &it).unwrap();
        assert_eq!(all(&c).unwrap()[0].tags, vec!["new".to_string()]);
        assert!(search(&c, "borrow", 5).unwrap().is_empty());
        assert_eq!(search(&c, "lifetimes", 5).unwrap(), vec!["a".to_string()]);
        assert_eq!(search(&c, "new", 5).unwrap(), vec!["a".to_string()]);
    }

    #[test]
    fn arabic_matches_with_and_without_marks() {
        let mut c = open_memory().unwrap();
        upsert(&mut c, &item("b", "قائمة المشتريات", "ورق للطابعة\nقهوة")).unwrap();
        upsert(&mut c, &item("c", "x", "قَهْوَة طازجة")).unwrap();
        let mut plain = search(&c, "قهوة", 5).unwrap();
        plain.sort();
        assert_eq!(plain, vec!["b".to_string(), "c".to_string()]);
        assert_eq!(search(&c, "قَهْوَة", 5).unwrap().len(), 2);
        assert_eq!(search(&c, "المشتريات", 5).unwrap(), vec!["b".to_string()]);
    }

    #[test]
    fn deleted_items_leave_the_index_and_remove_wipes_rows() {
        let mut c = open_memory().unwrap();
        let mut it = item("a", "Gone", "soon");
        upsert(&mut c, &it).unwrap();
        it.deleted_at = Some("2026-12-18T11:00:00Z".into());
        upsert(&mut c, &it).unwrap();
        assert!(search(&c, "gone", 5).unwrap().is_empty());
        assert_eq!(all(&c).unwrap().len(), 1);
        remove(&mut c, &["a".to_string()]).unwrap();
        assert!(all(&c).unwrap().is_empty());
    }

    #[test]
    fn records_save_update_and_reject_unknown_kinds() {
        let c = open_memory().unwrap();
        let mut r = Record { id: "i1".into(), kind: "invoice".into(), json: r#"{"number":"INV-1"}"#.into(), updated_at: "1".into() };
        record_upsert(&c, &r).unwrap();
        r.json = r#"{"number":"INV-2"}"#.into();
        record_upsert(&c, &r).unwrap();
        assert_eq!(records_all(&c).unwrap(), vec![r.clone()]);
        r.id = "x".into();
        r.kind = "nonsense".into();
        assert!(record_upsert(&c, &r).is_err());
    }

    #[test]
    fn older_database_gains_the_images_column_and_keeps_its_notes() {
        let mut c = open_memory().unwrap();
        upsert(&mut c, &item("a", "Old", "note")).unwrap();
        c.execute_batch("ALTER TABLE item DROP COLUMN images").unwrap();
        prepare(&c).unwrap();
        assert_eq!(all(&c).unwrap(), vec![item("a", "Old", "note")]);
    }

    #[test]
    fn database_from_before_projects_keeps_everything_and_accepts_projects() {
        let mut c = Connection::open_in_memory().unwrap();
        c.execute_batch(include_str!("../../db/schema-before-projects.sql")).unwrap();
        c.execute_batch(
            "INSERT INTO item(id,type,title,body_md,space_id,created_at,updated_at) VALUES ('a','note','Old','note','studies','2026-12-18T10:00:00Z','2026-12-18T10:00:00Z');
             INSERT INTO record VALUES ('d','deal','{}','1');",
        ).unwrap();
        let deal = Record { id: "d".into(), kind: "deal".into(), json: "{}".into(), updated_at: "1".into() };
        let project = Record { id: "p".into(), kind: "project".into(), json: "{}".into(), updated_at: "1".into() };
        assert!(record_upsert(&c, &project).is_err());
        prepare(&c).unwrap();
        prepare(&c).unwrap(); // and again, as on the next start
        assert_eq!(all(&c).unwrap(), vec![item("a", "Old", "note")]);
        record_upsert(&c, &project).unwrap();
        assert_eq!(records_all(&c).unwrap(), vec![deal, project]);
        let mut it = item("a", "Old", "note");
        it.project = Some(ProjectRef { id: "p".into(), stage: "s".into() });
        upsert(&mut c, &it).unwrap();
        assert_eq!(all(&c).unwrap(), vec![it]);
    }

    #[test]
    fn meta_roundtrip() {
        let c = open_memory().unwrap();
        assert_eq!(meta_get(&c, "seeded").unwrap(), None);
        meta_set(&c, "seeded", "1").unwrap();
        meta_set(&c, "seeded", "2").unwrap();
        assert_eq!(meta_get(&c, "seeded").unwrap(), Some("2".to_string()));
    }
}
