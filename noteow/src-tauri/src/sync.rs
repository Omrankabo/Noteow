//! Keeps local SQLite and Firestore the same. SQLite stays the truth; this runs beside it.
//!
//! For every row we remember the version both sides last agreed on (`sync_state.base`).
//! A row that differs from its base has local edits. When the server also changed, fields are
//! merged three ways, so edits to different fields of one note both survive.
use crate::db::{self, Item, Record};
use crate::google::{other, Error, Put, Session};
use rusqlite::{params, Connection};
use serde::Serialize;
use serde_json::{Map, Value};
use std::collections::{BTreeMap, HashMap};
use std::path::Path;
use std::sync::Mutex;

/// Firestore refuses documents over 1 MiB.
const MAX_ROW: usize = 900_000;
const MAX_IMAGE: usize = 20 * 1024 * 1024;

#[derive(Clone, Debug, PartialEq)]
struct Row {
    kind: String,
    data: Value,
    updated_at: String,
}

#[derive(Serialize, Default, Debug)]
#[serde(rename_all = "camelCase")]
pub struct Outcome {
    pub items: Vec<Item>,
    pub records: Vec<Record>,
    pub sent: usize,
    pub too_large: usize,
    pub image_error: Option<String>,
}

fn rows(conn: &Connection) -> Result<BTreeMap<String, Row>, Error> {
    let mut out = BTreeMap::new();
    for it in db::all(conn).map_err(other)? {
        // The sample notes exist on every install; they are not the user's data.
        if it.id.starts_with("seed-") { continue; }
        out.insert(it.id.clone(), Row { kind: "item".into(), updated_at: it.updated_at.clone(), data: serde_json::to_value(&it).map_err(other)? });
    }
    for r in db::records_all(conn).map_err(other)? {
        out.insert(r.id, Row { kind: r.kind, updated_at: r.updated_at, data: serde_json::from_str(&r.json).map_err(other)? });
    }
    Ok(out)
}

/// id → (agreed version, server's version stamp)
fn states(conn: &Connection) -> Result<HashMap<String, (Value, String)>, Error> {
    let mut st = conn.prepare("SELECT id, base, remote_time FROM sync_state").map_err(other)?;
    let all = st.query_map([], |r| Ok((r.get::<_, String>(0)?, r.get::<_, String>(1)?, r.get::<_, String>(2)?))).map_err(other)?;
    all.map(|r| { let (id, base, t) = r.map_err(other)?; Ok((id, (serde_json::from_str(&base).map_err(other)?, t))) }).collect()
}
fn agree(conn: &Connection, id: &str, base: &str, time: &str) -> Result<(), Error> {
    conn.execute("INSERT INTO sync_state(id,base,remote_time) VALUES (?1,?2,?3) ON CONFLICT(id) DO UPDATE SET base=?2, remote_time=?3", params![id, base, time]).map(|_| ()).map_err(other)
}

fn merge(base: Option<&Value>, local: &Row, remote: &Row) -> Row {
    let newer_local = local.updated_at > remote.updated_at;
    let updated_at = local.updated_at.clone().max(remote.updated_at.clone());
    // Mixing two versions of an invoice could give one nobody wrote, so the newer one wins whole.
    if local.kind == "invoice" {
        return if base == Some(&local.data) || (base != Some(&remote.data) && !newer_local) { remote.clone() } else { local.clone() };
    }
    let empty = Map::new();
    let b = base.and_then(Value::as_object).unwrap_or(&empty);
    let (l, r) = (local.data.as_object().unwrap_or(&empty), remote.data.as_object().unwrap_or(&empty));
    let mut out = Map::new();
    for k in l.keys().chain(r.keys()) {
        let (bv, lv, rv) = (b.get(k), l.get(k), r.get(k));
        let pick = if k == "updatedAt" { if newer_local { lv } else { rv } }
            else if lv == rv || lv == bv { rv }
            else if rv == bv { lv }
            else if newer_local { lv } else { rv };
        if let Some(v) = pick { out.insert(k.clone(), v.clone()); }
    }
    Row { kind: local.kind.clone(), data: Value::Object(out), updated_at }
}

fn pull(db: &Mutex<Connection>, s: &mut Session, out: &mut Outcome) -> Result<(), Error> {
    let since = db::meta_get(&*db.lock().map_err(other)?, "sync.cursor").map_err(other)?;
    let (docs, read) = s.changes(since.as_deref())?;
    let mut conn = db.lock().map_err(other)?;
    // Read inside this lock, so an edit made while we were downloading is seen and merged.
    let (local, known) = (rows(&conn)?, states(&conn)?);
    for d in docs {
        let seen = known.get(&d.id);
        if seen.is_some_and(|(_, t)| *t == d.update_time) { continue; } // our own save coming back
        let remote = Row { kind: d.kind, data: serde_json::from_str(&d.data).map_err(other)?, updated_at: d.updated_at };
        let mine = local.get(&d.id);
        let merged = match mine { Some(l) => merge(seen.map(|(b, _)| b), l, &remote), None => remote };
        if mine != Some(&merged) {
            if merged.kind == "item" {
                let it: Item = serde_json::from_value(merged.data).map_err(other)?;
                db::upsert(&mut conn, &it).map_err(other)?;
                out.items.retain(|x| x.id != it.id);
                out.items.push(it);
            } else {
                let r = Record { id: d.id.clone(), kind: merged.kind, json: merged.data.to_string(), updated_at: merged.updated_at };
                db::record_upsert(&conn, &r).map_err(other)?;
                out.records.retain(|x| x.id != r.id);
                out.records.push(r);
            }
        }
        agree(&conn, &d.id, &d.data, &d.update_time)?;
    }
    // Step back a minute so a save that was still landing on the server is not missed. Seen rows are skipped above.
    if let Ok(t) = chrono::DateTime::parse_from_rfc3339(&read) {
        let c = (t - chrono::Duration::seconds(60)).to_rfc3339_opts(chrono::SecondsFormat::Micros, true).replace("+00:00", "Z");
        if since.map_or(true, |s| c > s) { db::meta_set(&conn, "sync.cursor", &c).map_err(other)?; }
    }
    Ok(())
}

fn push(db: &Mutex<Connection>, s: &mut Session, out: &mut Outcome) -> Result<(), Error> {
    let (mut batches, mut size): (Vec<Vec<Put>>, usize) = (vec![vec![]], 0);
    {
        let conn = db.lock().map_err(other)?;
        let known = states(&conn)?;
        out.too_large = 0;
        for (id, r) in rows(&conn)? {
            let seen = known.get(&id);
            if seen.is_some_and(|(b, _)| *b == r.data) { continue; }
            let data = r.data.to_string();
            if data.len() > MAX_ROW { out.too_large += 1; continue; }
            if batches.last().unwrap().len() == 200 || size + data.len() > 4_000_000 { batches.push(vec![]); size = 0; }
            size += data.len();
            batches.last_mut().unwrap().push(Put { id, kind: r.kind, data, updated_at: r.updated_at, seen: seen.map(|(_, t)| t.clone()) });
        }
    }
    for b in batches.iter().filter(|b| !b.is_empty()) {
        let times = s.commit(b)?;
        let conn = db.lock().map_err(other)?;
        // Agree on what was sent, not on what is there now: newer typing stays marked as unsent.
        for (p, t) in b.iter().zip(times) { agree(&conn, &p.id, &p.data, &t)?; }
        out.sent += b.len();
    }
    Ok(())
}

/// One full round. Safe to call at any time and to interrupt: every step can be repeated.
pub fn run(db: &Mutex<Connection>, s: &mut Session, images: &Path) -> Result<Outcome, Error> {
    let mut out = Outcome::default();
    {
        let conn = db.lock().map_err(other)?;
        if db::meta_get(&conn, "sync.uid").map_err(other)?.as_deref() != Some(&s.uid) {
            conn.execute_batch("DELETE FROM sync_state; DELETE FROM meta WHERE key='sync.cursor'; UPDATE image_file SET uploaded=0;").map_err(other)?;
            db::meta_set(&conn, "sync.uid", &s.uid).map_err(other)?;
        }
    }
    let mut tries = 0;
    loop {
        pull(db, s, &mut out)?;
        match push(db, s, &mut out) {
            Err(Error::Conflict) if tries < 4 => tries += 1,
            r => break r?,
        }
    }
    // Trouble with Drive must not hold back the notes.
    out.image_error = send_images(db, s, images).err().map(|e| e.to_string());
    Ok(out)
}

// ---- images: kept as files next to the database, copied to the Noteow folder in Drive ----

pub fn ext(mime: &str) -> Option<&'static str> {
    match mime { "image/png" => Some("png"), "image/jpeg" => Some("jpg"), "image/webp" => Some("webp"), "image/gif" => Some("gif"), _ => None }
}
/// Ids arrive from other devices and become file names, so only our own form is accepted.
fn file_name(id: &str, mime: &str) -> Result<String, Error> {
    let ok = id.len() == 64 && id.bytes().all(|b| b.is_ascii_hexdigit());
    match ext(mime) { Some(e) if ok => Ok(format!("{id}.{e}")), _ => Err(Error::Other("Not a picture Noteow can show".into())) }
}

pub fn image_save(conn: &Connection, dir: &Path, mime: &str, bytes: &[u8]) -> Result<String, Error> {
    if bytes.len() > MAX_IMAGE { return Err(Error::Other("That picture is over 20 MB.".into())); }
    let id = crate::google::random_hex();
    let name = file_name(&id, mime).map_err(|_| Error::Other("Use a PNG, JPEG, WebP or GIF picture.".into()))?;
    std::fs::create_dir_all(dir).map_err(other)?;
    std::fs::write(dir.join(name), bytes).map_err(other)?;
    conn.execute("INSERT INTO image_file(id,mime,uploaded) VALUES (?1,?2,0)", params![id, mime]).map_err(other)?;
    Ok(id)
}

pub fn image_local(dir: &Path, id: &str, mime: &str) -> Result<Option<Vec<u8>>, Error> {
    Ok(std::fs::read(dir.join(file_name(id, mime)?)).ok())
}

pub fn image_fetch(db: &Mutex<Connection>, s: &mut Session, dir: &Path, id: &str, mime: &str) -> Result<Vec<u8>, Error> {
    let name = file_name(id, mime)?;
    let bytes = s.download(&name)?;
    std::fs::create_dir_all(dir).map_err(other)?;
    // Write then rename, so a crash cannot leave half a picture behind.
    let part = dir.join(format!("{name}.part"));
    std::fs::write(&part, &bytes).map_err(other)?;
    std::fs::rename(&part, dir.join(&name)).map_err(other)?;
    db.lock().map_err(other)?.execute("INSERT OR IGNORE INTO image_file(id,mime,uploaded) VALUES (?1,?2,1)", params![id, mime]).map_err(other)?;
    Ok(bytes)
}

fn send_images(db: &Mutex<Connection>, s: &mut Session, dir: &Path) -> Result<(), Error> {
    let waiting: Vec<(String, String)> = {
        let conn = db.lock().map_err(other)?;
        let used: std::collections::HashSet<String> = db::all(&conn).map_err(other)?.into_iter()
            .filter(|i| i.deleted_at.is_none() && !i.id.starts_with("seed-")).flat_map(|i| i.images).map(|i| i.id).collect();
        let mut st = conn.prepare("SELECT id, mime FROM image_file WHERE uploaded=0").map_err(other)?;
        let v = st.query_map([], |r| Ok((r.get(0)?, r.get(1)?))).map_err(other)?.collect::<Result<Vec<(String, String)>, _>>().map_err(other)?;
        v.into_iter().filter(|(id, _)| used.contains(id)).collect()
    };
    if waiting.is_empty() { return Ok(()); }
    let folder = s.folder()?;
    for (id, mime) in waiting {
        let Some(bytes) = image_local(dir, &id, &mime)? else { continue };
        s.upload(&folder, &file_name(&id, &mime)?, &mime, &bytes)?;
        db.lock().map_err(other)?.execute("UPDATE image_file SET uploaded=1 WHERE id=?1", params![id]).map_err(other)?;
    }
    Ok(())
}

#[cfg(test)]
#[path = "sync_tests.rs"]
mod tests;
