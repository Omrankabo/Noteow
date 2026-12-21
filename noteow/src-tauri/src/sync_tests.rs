//! Two "laptops" syncing over real HTTP with a small stand-in for Google.
use super::*;
use crate::google::{sign_in, Config, Urls};
use serde_json::json;
use std::io::{BufRead, BufReader, Read, Write};
use std::net::{TcpListener, TcpStream};
use std::path::PathBuf;
use std::sync::Arc;

#[derive(Default)]
struct Cloud {
    docs: BTreeMap<String, Value>, // name → document
    files: Vec<(String, String, Vec<u8>)>, // id, name, bytes
    pending: String,
    clock: u64,
    queries: usize,
    revoked: bool,
    page_cap: Option<usize>,
    before_commit: Option<(String, Value)>, // another device slips in right before a save
}
fn stamp(n: u64) -> String { format!("2026-12-19T10:{:02}:{:02}.000000Z", n / 60 % 60, n % 60) }

fn answer(c: &mut Cloud, base: &str, method: &str, path: &str, auth: &str, body: &[u8]) -> (u16, Vec<u8>, String) {
    let j = |v: Value| (200, v.to_string().into_bytes(), String::new());
    let fail = |code: u16, status: &str| (code, json!({ "error": { "status": status, "message": status } }).to_string().into_bytes(), String::new());
    let v: Value = serde_json::from_slice(body).unwrap_or(Value::Null);
    let u = url::Url::parse(&format!("http://x{path}")).unwrap();
    let q: HashMap<String, String> = u.query_pairs().into_owned().collect();
    let form: HashMap<String, String> = url::form_urlencoded::parse(body).into_owned().collect();
    match u.path() {
        "/token" => {
            if c.revoked { return (400, br#"{"error":"invalid_grant"}"#.to_vec(), String::new()); }
            if form["grant_type"] == "authorization_code" { assert_eq!(form["code"], "the-code"); assert_eq!(form["code_verifier"].len(), 64); }
            j(json!({ "access_token": "drive-token", "refresh_token": "g-refresh", "id_token": "google-id", "expires_in": 3600, "scope": "openid https://www.googleapis.com/auth/drive.file" }))
        }
        "/identity" => { assert!(v["postBody"].as_str().unwrap().contains("id_token=google-id")); j(json!({ "localId": "u1", "email": "someone@example.com", "idToken": "fb-token", "refreshToken": "f-refresh", "expiresIn": "3600" })) }
        "/secure" => if c.revoked { fail(400, "TOKEN_EXPIRED") } else { j(json!({ "id_token": "fb-token", "refresh_token": "f-refresh-2", "expires_in": "3600" })) },
        p if p.ends_with(":runQuery") => {
            assert_eq!(auth, "Bearer fb-token");
            c.queries += 1; c.clock += 1;
            let s = &v["structuredQuery"];
            let key = |d: &Value| (d["fields"]["synced_at"]["timestampValue"].as_str().unwrap().to_string(), d["name"].as_str().unwrap().to_string());
            let mut ds: Vec<Value> = c.docs.values().cloned().collect();
            ds.sort_by_key(key);
            if let Some(from) = s["where"]["fieldFilter"]["value"]["timestampValue"].as_str() { ds.retain(|d| key(d).0.as_str() >= from); }
            if let Some(a) = s["startAt"]["values"].as_array() { let a = (a[0]["timestampValue"].as_str().unwrap().to_string(), a[1]["referenceValue"].as_str().unwrap().to_string()); ds.retain(|d| key(d) > a); }
            ds.truncate(c.page_cap.unwrap_or(s["limit"].as_u64().unwrap() as usize));
            let t = stamp(c.clock);
            j(if ds.is_empty() { json!([{ "readTime": t }]) } else { ds.into_iter().map(|d| json!({ "document": d, "readTime": t })).collect() })
        }
        p if p.ends_with(":commit") => {
            assert_eq!(auth, "Bearer fb-token");
            c.clock += 1;
            if let Some((name, d)) = c.before_commit.take() { c.docs.insert(name, d); c.clock += 1; }
            let t = stamp(c.clock);
            for w in v["writes"].as_array().unwrap() {
                let old = c.docs.get(w["update"]["name"].as_str().unwrap());
                if w["currentDocument"]["exists"] == json!(false) && old.is_some() { return fail(409, "ALREADY_EXISTS"); }
                if let Some(seen) = w["currentDocument"]["updateTime"].as_str() { if old.map(|d| d["updateTime"] == json!(seen)) != Some(true) { return fail(400, "FAILED_PRECONDITION"); } }
            }
            let ws = v["writes"].as_array().unwrap();
            for w in ws {
                let mut d = w["update"].clone();
                d["fields"]["synced_at"] = json!({ "timestampValue": t });
                d["updateTime"] = json!(t);
                c.docs.insert(d["name"].as_str().unwrap().into(), d);
            }
            j(json!({ "writeResults": ws.iter().map(|_| json!({ "updateTime": t })).collect::<Vec<_>>() }))
        }
        "/drive" if method == "GET" => { let hit: Vec<Value> = c.files.iter().filter(|f| q["q"].contains(&format!("name='{}'", f.1))).map(|f| json!({ "id": f.0 })).collect(); j(json!({ "files": hit })) }
        "/drive" => { c.files.push(("folder".into(), v["name"].as_str().unwrap().into(), vec![])); j(json!({ "id": "folder" })) }
        "/upload" => { assert_eq!(v["parents"][0], "folder"); c.pending = v["name"].as_str().unwrap().into(); (200, vec![], format!("Location: {base}/put\r\n")) }
        "/put" => { let id = format!("f{}", c.files.len()); let n = c.pending.clone(); c.files.push((id, n, body.to_vec())); j(json!({})) }
        p if p.starts_with("/drive/") => { assert_eq!(auth, "Bearer drive-token"); (200, c.files.iter().find(|f| p.ends_with(&f.0)).unwrap().2.clone(), String::new()) }
        p => panic!("unexpected call {method} {p}"),
    }
}

fn serve(c: Arc<Mutex<Cloud>>) -> String {
    let l = TcpListener::bind("127.0.0.1:0").unwrap();
    let base = format!("http://{}", l.local_addr().unwrap());
    let b = base.clone();
    std::thread::spawn(move || for s in l.incoming() {
        let mut s = s.unwrap();
        let mut r = BufReader::new(s.try_clone().unwrap());
        let mut line = String::new();
        if r.read_line(&mut line).unwrap_or(0) == 0 { continue; }
        let (mut len, mut auth, mut chunked) = (0, String::new(), false);
        loop {
            let mut h = String::new(); r.read_line(&mut h).unwrap();
            let h = h.trim(); if h.is_empty() { break; }
            let (k, v) = h.split_once(':').unwrap();
            match k.to_lowercase().as_str() { "content-length" => len = v.trim().parse().unwrap(), "authorization" => auth = v.trim().into(), "transfer-encoding" => chunked = true, _ => {} }
        }
        assert!(!chunked);
        let mut body = vec![0; len]; r.read_exact(&mut body).unwrap();
        let mut w = line.split_whitespace();
        let (code, out, extra) = answer(&mut c.lock().unwrap(), &b, w.next().unwrap(), w.next().unwrap(), &auth, &body);
        let _ = write!(s, "HTTP/1.1 {code} X\r\nContent-Length: {}\r\nConnection: close\r\n{extra}\r\n", out.len());
        let _ = s.write_all(&out);
    });
    base
}
fn urls(b: &str) -> Urls {
    Urls { auth: format!("{b}/auth"), token: format!("{b}/token"), identity: format!("{b}/identity"), secure: format!("{b}/secure"), firestore: format!("{b}/fs"), drive: format!("{b}/drive"), upload: format!("{b}/upload") }
}
fn cfg() -> Config { Config { project_id: "p".into(), api_key: "k".into(), client_id: "c".into(), client_secret: "s".into() } }

struct Laptop { db: Mutex<Connection>, s: Session, dir: PathBuf }
impl Laptop {
    fn new(base: &str) -> Laptop {
        let s = Session::restore(cfg(), urls(base), "u1".into(), String::new(), "g-refresh".into(), "f-refresh".into());
        Laptop { db: Mutex::new(db::open_memory().unwrap()), s, dir: std::env::temp_dir().join(format!("noteow-sync-{}", crate::google::random_hex())) }
    }
    fn sync(&mut self) -> Outcome { run(&self.db, &mut self.s, &self.dir).unwrap() }
    fn put(&self, it: &Item) { db::upsert(&mut self.db.lock().unwrap(), it).unwrap() }
    fn get(&self, id: &str) -> Item { db::all(&self.db.lock().unwrap()).unwrap().into_iter().find(|i| i.id == id).unwrap() }
    fn edit(&self, id: &str, at: &str, f: impl Fn(&mut Item)) { let mut i = self.get(id); f(&mut i); i.updated_at = at.into(); self.put(&i) }
}
fn note(id: &str, body: &str) -> Item {
    serde_json::from_value(json!({ "id": id, "type": "note", "title": "", "body": body, "space": "Work", "pinned": false, "tags": ["a"], "createdAt": "1", "updatedAt": "1" })).unwrap()
}
fn world() -> (Arc<Mutex<Cloud>>, Laptop, Laptop) {
    let c = Arc::new(Mutex::new(Cloud::default()));
    let b = serve(c.clone());
    (c, Laptop::new(&b), Laptop::new(&b))
}

#[test]
fn notes_records_and_deletes_reach_the_other_laptop() {
    let (c, mut a, mut b) = world();
    a.put(&note("n1", "قهوة"));
    a.put(&note("seed-1", "sample"));
    let deal = Record { id: "d1".into(), kind: "deal".into(), json: r#"{"title":"Site","valueCents":100}"#.into(), updated_at: "1".into() };
    db::record_upsert(&a.db.lock().unwrap(), &deal).unwrap();
    assert_eq!(a.sync().sent, 2);
    let got = b.sync();
    assert_eq!((got.items.len(), got.records.len(), got.sent), (1, 1, 0));
    assert_eq!(b.get("n1"), a.get("n1"));
    b.edit("n1", "2", |i| i.deleted_at = Some("2".into()));
    b.sync();
    assert_eq!(a.sync().items[0].deleted_at.as_deref(), Some("2"));
    assert_eq!(c.lock().unwrap().docs.len(), 2);
    // Nothing new: nothing sent, nothing reported.
    let idle = a.sync();
    assert_eq!((idle.items.len(), idle.records.len(), idle.sent), (0, 0, 0));
}

#[test]
fn offline_edits_to_different_fields_both_survive() {
    let (_c, mut a, mut b) = world();
    a.put(&note("n1", "first"));
    a.sync(); b.sync();
    a.edit("n1", "5", |i| i.body = "from a".into());
    b.edit("n1", "6", |i| { i.pinned = true; i.due_at = Some("2026-12-20".into()); i.people = vec!["c1".into()]; i.project = Some(db::ProjectRef { id: "p".into(), stage: "s".into() }) });
    a.sync(); b.sync(); a.sync();
    let (x, y) = (a.get("n1"), b.get("n1"));
    assert_eq!(x, y);
    assert_eq!((x.body.as_str(), x.pinned, x.due_at.as_deref(), x.updated_at.as_str()), ("from a", true, Some("2026-12-20"), "6"));
}

#[test]
fn same_field_newer_edit_wins_and_removed_dates_stay_removed() {
    let (_c, mut a, mut b) = world();
    let mut n = note("n1", "first"); n.due_at = Some("2026-12-20".into());
    a.put(&n); a.sync(); b.sync();
    a.edit("n1", "9", |i| i.body = "newer".into());
    b.edit("n1", "8", |i| { i.body = "older".into(); i.due_at = None });
    a.sync(); b.sync(); a.sync();
    assert_eq!(a.get("n1"), b.get("n1"));
    assert_eq!((a.get("n1").body.as_str(), a.get("n1").due_at), ("newer", None));
}

#[test]
fn invoices_are_never_mixed() {
    let (_c, mut a, mut b) = world();
    let put = |l: &Laptop, at: &str, j: &str| db::record_upsert(&l.db.lock().unwrap(), &Record { id: "i1".into(), kind: "invoice".into(), json: j.into(), updated_at: at.into() }).unwrap();
    put(&a, "1", r#"{"status":"draft","lines":[1]}"#); a.sync(); b.sync();
    put(&a, "2", r#"{"status":"sent","lines":[1]}"#);
    put(&b, "3", r#"{"status":"draft","lines":[1,2]}"#);
    a.sync(); b.sync(); a.sync();
    let want: Value = serde_json::from_str(r#"{"status":"draft","lines":[1,2]}"#).unwrap();
    for l in [&a, &b] { assert_eq!(serde_json::from_str::<Value>(&db::records_all(&l.db.lock().unwrap()).unwrap()[0].json).unwrap(), want); }
}

#[test]
fn a_save_that_races_another_device_is_merged_not_lost() {
    let (c, mut a, mut b) = world();
    a.put(&note("n1", "first")); a.sync(); b.sync();
    b.edit("n1", "5", |i| i.title = "title from b".into());
    let name = c.lock().unwrap().docs.keys().next().unwrap().clone();
    b.sync();
    let theirs = c.lock().unwrap().docs[&name].clone();
    // Put the server back to before b's save; it lands between a's read and a's write.
    { let mut k = c.lock().unwrap(); let mut old = theirs.clone(); old["updateTime"] = json!(stamp(1));
      let mut first = serde_json::to_value(a.get("n1")).unwrap(); first["title"] = json!(""); old["fields"]["data"]["stringValue"] = json!(first.to_string()); old["fields"]["synced_at"]["timestampValue"] = json!(stamp(1));
      let mut late = theirs; late["fields"]["synced_at"]["timestampValue"] = json!(stamp(59)); late["updateTime"] = json!(stamp(59));
      k.docs.insert(name.clone(), old); k.before_commit = Some((name, late)); k.clock = 60; }
    a.db.lock().unwrap().execute("UPDATE sync_state SET remote_time=?1", params![stamp(1)]).unwrap();
    a.edit("n1", "4", |i| i.body = "body from a".into());
    a.sync(); b.sync();
    assert_eq!((a.get("n1").title.as_str(), a.get("n1").body.as_str()), ("title from b", "body from a"));
    assert_eq!(a.get("n1"), b.get("n1"));
}

#[test]
fn many_notes_page_through_and_big_ones_do_not_block() {
    let (c, mut a, mut b) = world();
    for i in 0..650 { a.put(&note(&format!("n{i:04}"), "x")); }
    a.put(&note("huge", &"y".repeat(1_000_000)));
    let o = a.sync();
    assert_eq!((o.sent, o.too_large), (650, 1));
    assert_eq!(b.sync().items.len(), 650);
    assert_eq!(c.lock().unwrap().queries, 4); // 1 empty read by a, 3 pages by b
}

#[test]
fn pictures_go_to_drive_and_come_back() {
    let (c, mut a, mut b) = world();
    let bytes = vec![7u8; 3000];
    let id = image_save(&a.db.lock().unwrap(), &a.dir, "image/png", &bytes).unwrap();
    image_save(&a.db.lock().unwrap(), &a.dir, "image/png", b"discarded draft").unwrap();
    let mut n = note("n1", "with picture"); n.images = vec![db::Image { id: id.clone(), mime: "image/png".into() }];
    a.put(&n);
    assert_eq!(a.sync().image_error, None);
    a.sync();
    assert_eq!(c.lock().unwrap().files.len(), 2); // folder + one picture, once
    let im = b.sync().items[0].images[0].clone();
    assert_eq!(image_local(&b.dir, &im.id, &im.mime).unwrap(), None);
    assert_eq!(image_fetch(&b.db, &mut b.s, &b.dir, &im.id, &im.mime).unwrap(), bytes);
    assert_eq!(image_local(&b.dir, &im.id, &im.mime).unwrap(), Some(bytes));
    assert!(image_local(&b.dir, "../../secrets", "image/png").is_err());
    assert!(image_save(&a.db.lock().unwrap(), &a.dir, "image/svg+xml", b"<svg/>").is_err());
    for l in [&a, &b] { let _ = std::fs::remove_dir_all(&l.dir); }
}

#[test]
fn offline_and_revoked_are_told_apart_and_keep_local_edits() {
    let (c, mut a, _) = world();
    a.put(&note("n1", "keep me"));
    c.lock().unwrap().revoked = true;
    assert_eq!(run(&a.db, &mut a.s, &a.dir).unwrap_err(), Error::SignedOut);
    a.s = Session::restore(cfg(), urls("http://127.0.0.1:1"), "u1".into(), String::new(), String::new(), String::new());
    assert_eq!(run(&a.db, &mut a.s, &a.dir).unwrap_err(), Error::Offline);
    assert_eq!(a.get("n1").body, "keep me");
}

#[test]
fn sign_in_returns_through_the_browser_and_ignores_strangers() {
    let c = Arc::new(Mutex::new(Cloud::default()));
    let b = serve(c);
    let visit = |link: &str| {
        let u = url::Url::parse(link).unwrap();
        let q: HashMap<String, String> = u.query_pairs().into_owned().collect();
        assert_eq!((q["code_challenge_method"].as_str(), q["access_type"].as_str()), ("S256", "offline"));
        std::thread::spawn(move || {
            let host = q["redirect_uri"].trim_start_matches("http://").to_string();
            for path in ["/favicon.ico".to_string(), "/?code=stolen&state=wrong".into(), format!("/?code=the-code&state={}", q["state"])] {
                let mut s = TcpStream::connect(&host).unwrap();
                write!(s, "GET {path} HTTP/1.1\r\nHost: x\r\n\r\n").unwrap();
                let mut r = String::new(); let _ = s.read_to_string(&mut r);
            }
        });
        Ok(())
    };
    let s = sign_in(cfg(), urls(&b), visit, &|| false).unwrap();
    assert_eq!((s.uid.as_str(), s.email.as_str(), s.google_refresh.as_str()), ("u1", "someone@example.com", "g-refresh"));
    assert!(sign_in(cfg(), urls(&b), |_| Ok(()), &|| true).is_err());
}
