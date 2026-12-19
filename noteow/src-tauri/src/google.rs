//! Google: sign-in through the system browser, and the Firestore and Drive REST calls.
//! Only talks HTTP. What to send and how to merge lives in sync.rs.
use base64::{engine::general_purpose::URL_SAFE_NO_PAD, Engine};
use serde_json::{json, Value};
use sha2::{Digest, Sha256};
use std::io::{Read, Write};
use std::net::TcpListener;
use std::time::{Duration, Instant};

const SCOPES: &str = "openid email https://www.googleapis.com/auth/drive.file";
const MAX_IMAGE: u64 = 25 * 1024 * 1024;

#[derive(Debug, PartialEq)]
pub enum Error {
    /// No network. Try again later, nothing is lost.
    Offline,
    /// Google no longer accepts the saved sign-in.
    SignedOut,
    /// A document changed on another device since we last read it.
    Conflict,
    NotFound,
    Other(String),
}

impl std::fmt::Display for Error {
    fn fmt(&self, f: &mut std::fmt::Formatter) -> std::fmt::Result {
        match self {
            // The first two are codes the interface turns into words.
            Error::Offline => write!(f, "offline"),
            Error::SignedOut => write!(f, "signed_out"),
            Error::Conflict => write!(f, "Another device is changing the same notes. Try again in a moment."),
            Error::NotFound => write!(f, "Google could not find it"),
            Error::Other(m) => write!(f, "{m}"),
        }
    }
}
type Res<T> = Result<T, Error>;
pub fn other(e: impl std::fmt::Display) -> Error {
    Error::Other(e.to_string())
}

#[derive(Clone)]
pub struct Urls {
    pub auth: String,
    pub token: String,
    pub identity: String,
    pub secure: String,
    pub firestore: String,
    pub drive: String,
    pub upload: String,
}
impl Default for Urls {
    fn default() -> Self {
        Urls {
            auth: "https://accounts.google.com/o/oauth2/v2/auth".into(),
            token: "https://oauth2.googleapis.com/token".into(),
            identity: "https://identitytoolkit.googleapis.com/v1/accounts:signInWithIdp".into(),
            secure: "https://securetoken.googleapis.com/v1/token".into(),
            firestore: "https://firestore.googleapis.com/v1".into(),
            drive: "https://www.googleapis.com/drive/v3/files".into(),
            upload: "https://www.googleapis.com/upload/drive/v3/files".into(),
        }
    }
}

#[derive(Clone)]
pub struct Config {
    pub project_id: String,
    pub api_key: String,
    pub client_id: String,
    pub client_secret: String,
}

struct Token {
    value: String,
    until: Instant,
}
impl Token {
    fn new(value: &str, seconds: u64) -> Token {
        Token { value: value.into(), until: Instant::now() + Duration::from_secs(seconds.saturating_sub(120)) }
    }
    fn fresh(t: &Option<Token>) -> Option<String> {
        t.as_ref().filter(|t| t.until > Instant::now()).map(|t| t.value.clone())
    }
}

pub struct Session {
    pub cfg: Config,
    pub urls: Urls,
    pub uid: String,
    pub email: String,
    pub google_refresh: String,
    pub firebase_refresh: String,
    agent: ureq::Agent,
    access: Option<Token>,
    id_token: Option<Token>,
}

fn agent() -> ureq::Agent {
    ureq::AgentBuilder::new().timeout_connect(Duration::from_secs(10)).timeout(Duration::from_secs(90)).build()
}

/// Turns ureq's result into ours, keeping Google's own explanation.
fn check(r: Result<ureq::Response, ureq::Error>) -> Res<ureq::Response> {
    match r {
        Ok(r) => Ok(r),
        Err(ureq::Error::Transport(_)) => Err(Error::Offline),
        Err(ureq::Error::Status(code, r)) => {
            let v: Value = r.into_json().unwrap_or(Value::Null);
            // Streaming endpoints wrap the error in a list.
            let e = if v.is_array() { &v[0]["error"] } else { &v["error"] };
            let status = e["status"].as_str().or(e.as_str()).unwrap_or("");
            let msg = e["message"].as_str().or(v["error_description"].as_str()).unwrap_or("no details");
            if status == "invalid_grant" || ["TOKEN_EXPIRED", "INVALID_REFRESH_TOKEN", "USER_DISABLED", "USER_NOT_FOUND"].iter().any(|m| msg.starts_with(m)) {
                return Err(Error::SignedOut);
            }
            Err(match (code, status) {
                (_, "FAILED_PRECONDITION") | (_, "ALREADY_EXISTS") | (_, "ABORTED") | (409, _) => Error::Conflict,
                (404, _) => Error::NotFound,
                (_, "PERMISSION_DENIED") => Error::Other(format!("Google refused access: {msg}")),
                _ => Error::Other(format!("Google answered {code}: {msg}")),
            })
        }
    }
}
fn body(r: ureq::Response) -> Res<Value> {
    r.into_json().map_err(other)
}
fn text(v: &Value, key: &str) -> Res<String> {
    v[key].as_str().map(String::from).ok_or_else(|| Error::Other(format!("Google's answer had no {key}")))
}
fn seconds(v: &Value) -> u64 {
    v.as_u64().or_else(|| v.as_str().and_then(|s| s.parse().ok())).unwrap_or(3600)
}

pub fn random_hex() -> String {
    let mut b = [0u8; 32];
    getrandom::getrandom(&mut b).expect("Windows random numbers");
    b.iter().map(|x| format!("{x:02x}")).collect()
}

const PAGE: &str = "<!doctype html><meta charset=utf-8><title>Noteow</title><body style=\"font:18px monospace;background:#eeece8;color:#26212b;padding:15vh 10vw\">";

/// Waits on the local address Google sends the browser back to, and returns the one-time code.
fn wait_for_code(l: TcpListener, state: &str, cancelled: &dyn Fn() -> bool) -> Res<String> {
    l.set_nonblocking(true).map_err(other)?;
    let end = Instant::now() + Duration::from_secs(300);
    while Instant::now() < end {
        if cancelled() {
            return Err(Error::Other("Sign-in was cancelled.".into()));
        }
        let Ok((mut s, _)) = l.accept() else {
            std::thread::sleep(Duration::from_millis(100));
            continue;
        };
        let _ = s.set_nonblocking(false);
        let _ = s.set_read_timeout(Some(Duration::from_secs(5)));
        let mut buf = [0u8; 8192];
        let mut n = 0;
        while n < buf.len() && !buf[..n].windows(2).any(|w| w == b"\r\n") {
            match s.read(&mut buf[n..]) {
                Ok(k) if k > 0 => n += k,
                _ => break,
            }
        }
        let line = String::from_utf8_lossy(&buf[..n]).to_string();
        let path = line.split_whitespace().nth(1).unwrap_or("/");
        let q: std::collections::HashMap<String, String> = url::Url::parse(&format!("http://127.0.0.1{path}")).map(|u| u.query_pairs().into_owned().collect()).unwrap_or_default();
        // Anything without our secret state (favicon, other programs) is ignored.
        let ours = q.get("state").map(String::as_str) == Some(state);
        let (code, page) = match (ours, q.get("code")) {
            (true, Some(_)) => ("200 OK", format!("{PAGE}You are signed in. Go back to Noteow; you can close this tab.")),
            (true, None) => ("200 OK", format!("{PAGE}Sign-in was not finished. Go back to Noteow to try again.")),
            _ => ("404 Not Found", String::new()),
        };
        let _ = write!(s, "HTTP/1.1 {code}\r\nContent-Type: text/html\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{page}", page.len());
        if ours {
            return q.get("code").cloned().ok_or_else(|| Error::Other("Sign-in was cancelled in the browser.".into()));
        }
    }
    Err(Error::Other("Sign-in timed out after 5 minutes.".into()))
}

/// Full sign-in. `open` shows the address in the user's own browser.
pub fn sign_in(cfg: Config, urls: Urls, open: impl FnOnce(&str) -> Result<(), String>, cancelled: &dyn Fn() -> bool) -> Res<Session> {
    let l = TcpListener::bind("127.0.0.1:0").map_err(other)?;
    let redirect = format!("http://127.0.0.1:{}", l.local_addr().map_err(other)?.port());
    let (state, verifier) = (random_hex(), random_hex());
    let challenge = URL_SAFE_NO_PAD.encode(Sha256::digest(verifier.as_bytes()));
    let link = url::Url::parse_with_params(&urls.auth, [
        ("client_id", cfg.client_id.as_str()), ("redirect_uri", &redirect), ("response_type", "code"), ("scope", SCOPES), ("state", &state),
        ("code_challenge", &challenge), ("code_challenge_method", "S256"), ("access_type", "offline"), ("prompt", "consent"),
    ]).map_err(other)?;
    open(link.as_str()).map_err(Error::Other)?;
    let code = wait_for_code(l, &state, cancelled)?;

    let agent = agent();
    let t = body(check(agent.post(&urls.token).send_form(&[
        ("client_id", &cfg.client_id), ("client_secret", &cfg.client_secret), ("code", &code), ("code_verifier", &verifier),
        ("grant_type", "authorization_code"), ("redirect_uri", &redirect),
    ]))?)?;
    if !t["scope"].as_str().unwrap_or("").contains("drive.file") {
        return Err(Error::Other("Google Drive was not allowed. Sign in again and tick the Google Drive box.".into()));
    }
    let post = url::form_urlencoded::Serializer::new(String::new()).append_pair("id_token", &text(&t, "id_token")?).append_pair("providerId", "google.com").finish();
    let f = body(check(agent.post(&urls.identity).query("key", &cfg.api_key)
        .send_json(json!({ "postBody": post, "requestUri": "http://localhost", "returnSecureToken": true })))?)?;
    Ok(Session {
        uid: text(&f, "localId")?,
        email: f["email"].as_str().unwrap_or("").into(),
        google_refresh: text(&t, "refresh_token")?,
        firebase_refresh: text(&f, "refreshToken")?,
        access: Some(Token::new(&text(&t, "access_token")?, seconds(&t["expires_in"]))),
        id_token: Some(Token::new(&text(&f, "idToken")?, seconds(&f["expiresIn"]))),
        agent, cfg, urls,
    })
}

/// One document in users/{uid}/rows.
#[derive(Clone, Debug)]
pub struct Doc {
    pub id: String,
    pub kind: String,
    pub data: String,
    pub updated_at: String,
    pub update_time: String,
}
pub struct Put {
    pub id: String,
    pub kind: String,
    pub data: String,
    pub updated_at: String,
    /// The version we last saw, or None when we believe it is new.
    pub seen: Option<String>,
}

impl Session {
    pub fn restore(cfg: Config, urls: Urls, uid: String, email: String, google_refresh: String, firebase_refresh: String) -> Session {
        Session { cfg, urls, uid, email, google_refresh, firebase_refresh, agent: agent(), access: None, id_token: None }
    }

    fn access(&mut self) -> Res<String> {
        if let Some(t) = Token::fresh(&self.access) {
            return Ok(t);
        }
        let v = body(check(self.agent.post(&self.urls.token).send_form(&[
            ("client_id", &self.cfg.client_id), ("client_secret", &self.cfg.client_secret), ("refresh_token", &self.google_refresh), ("grant_type", "refresh_token"),
        ]))?)?;
        let t = text(&v, "access_token")?;
        self.access = Some(Token::new(&t, seconds(&v["expires_in"])));
        Ok(t)
    }

    fn id_token(&mut self) -> Res<String> {
        if let Some(t) = Token::fresh(&self.id_token) {
            return Ok(t);
        }
        let v = body(check(self.agent.post(&self.urls.secure).query("key", &self.cfg.api_key)
            .send_form(&[("grant_type", "refresh_token"), ("refresh_token", &self.firebase_refresh)]))?)?;
        let t = text(&v, "id_token")?;
        self.firebase_refresh = text(&v, "refresh_token")?;
        self.id_token = Some(Token::new(&t, seconds(&v["expires_in"])));
        Ok(t)
    }

    fn root(&self) -> String {
        format!("projects/{}/databases/(default)/documents", self.cfg.project_id)
    }

    /// Documents saved to the server since `since`, oldest first, plus the server time of the read.
    pub fn changes(&mut self, since: Option<&str>) -> Res<(Vec<Doc>, String)> {
        const PAGE: usize = 300;
        let auth = format!("Bearer {}", self.id_token()?);
        let url = format!("{}/{}/users/{}:runQuery", self.urls.firestore, self.root(), self.uid);
        let field = |p: &str| json!({ "field": { "fieldPath": p }, "direction": "ASCENDING" });
        let (mut docs, mut first_read, mut after) = (vec![], String::new(), Value::Null);
        loop {
            let mut q = json!({ "from": [{ "collectionId": "rows" }], "orderBy": [field("synced_at"), field("__name__")], "limit": PAGE });
            if let Some(s) = since {
                q["where"] = json!({ "fieldFilter": { "field": { "fieldPath": "synced_at" }, "op": "GREATER_THAN_OR_EQUAL", "value": { "timestampValue": s } } });
            }
            if !after.is_null() {
                q["startAt"] = after.clone();
            }
            let v = body(check(self.agent.post(&url).set("Authorization", &auth).send_json(json!({ "structuredQuery": q })))?)?;
            let rows = v.as_array().cloned().unwrap_or_default();
            if first_read.is_empty() {
                first_read = rows.first().and_then(|r| r["readTime"].as_str()).unwrap_or("").into();
            }
            let mut n = 0;
            for d in rows.iter().map(|r| &r["document"]).filter(|d| d.is_object()) {
                n += 1;
                let name = text(d, "name")?;
                let s = |k: &str| text(&d["fields"][k], "stringValue");
                docs.push(Doc { id: name.rsplit('/').next().unwrap_or("").into(), kind: s("kind")?, data: s("data")?, updated_at: s("updated_at")?, update_time: text(d, "updateTime")? });
                after = json!({ "values": [d["fields"]["synced_at"], { "referenceValue": name }], "before": false });
            }
            if n < PAGE {
                return Ok((docs, first_read));
            }
        }
    }

    /// Saves all or none. Returns each document's new version. Conflict if any changed meanwhile.
    pub fn commit(&mut self, puts: &[Put]) -> Res<Vec<String>> {
        let auth = format!("Bearer {}", self.id_token()?);
        let root = self.root();
        let writes: Vec<Value> = puts.iter().map(|p| json!({
            "update": { "name": format!("{root}/users/{}/rows/{}", self.uid, p.id), "fields": { "kind": { "stringValue": p.kind }, "data": { "stringValue": p.data }, "updated_at": { "stringValue": p.updated_at } } },
            "updateTransforms": [{ "fieldPath": "synced_at", "setToServerValue": "REQUEST_TIME" }],
            "currentDocument": match &p.seen { Some(t) => json!({ "updateTime": t }), None => json!({ "exists": false }) },
        })).collect();
        let v = body(check(self.agent.post(&format!("{}/{root}:commit", self.urls.firestore)).set("Authorization", &auth).send_json(json!({ "writes": writes })))?)?;
        let times: Vec<String> = v["writeResults"].as_array().map(|a| a.iter().filter_map(|r| r["updateTime"].as_str().map(String::from)).collect()).unwrap_or_default();
        if times.len() == puts.len() { Ok(times) } else { Err(Error::Other("Google's answer to a save was incomplete".into())) }
    }

    fn find(&mut self, q: &str) -> Res<Option<String>> {
        let auth = format!("Bearer {}", self.access()?);
        let v = body(check(self.agent.get(&self.urls.drive).query("q", q).query("fields", "files(id)").query("pageSize", "1").set("Authorization", &auth).call())?)?;
        Ok(v["files"][0]["id"].as_str().map(String::from))
    }

    /// The "Noteow" folder in Drive, made on first use.
    pub fn folder(&mut self) -> Res<String> {
        const KIND: &str = "application/vnd.google-apps.folder";
        if let Some(id) = self.find(&format!("name='Noteow' and mimeType='{KIND}' and trashed=false"))? {
            return Ok(id);
        }
        let auth = format!("Bearer {}", self.access()?);
        text(&body(check(self.agent.post(&self.urls.drive).set("Authorization", &auth).send_json(json!({ "name": "Noteow", "mimeType": KIND })))?)?, "id")
    }

    /// `name` is made by us (hex and an extension), so it is safe inside the query.
    pub fn upload(&mut self, folder: &str, name: &str, mime: &str, bytes: &[u8]) -> Res<()> {
        if self.find(&format!("name='{name}' and trashed=false"))?.is_some() {
            return Ok(()); // An earlier try got through.
        }
        let auth = format!("Bearer {}", self.access()?);
        let r = check(self.agent.post(&self.urls.upload).query("uploadType", "resumable").set("Authorization", &auth).set("X-Upload-Content-Type", mime)
            .send_json(json!({ "name": name, "parents": [folder], "mimeType": mime })))?;
        let to = r.header("Location").ok_or_else(|| Error::Other("Drive gave no upload address".into()))?.to_string();
        check(self.agent.put(&to).set("Content-Type", mime).send_bytes(bytes)).map(|_| ())
    }

    pub fn download(&mut self, name: &str) -> Res<Vec<u8>> {
        let id = self.find(&format!("name='{name}' and trashed=false"))?.ok_or(Error::NotFound)?;
        let auth = format!("Bearer {}", self.access()?);
        let r = check(self.agent.get(&format!("{}/{id}", self.urls.drive)).query("alt", "media").set("Authorization", &auth).call())?;
        let mut out = vec![];
        r.into_reader().take(MAX_IMAGE).read_to_end(&mut out).map_err(|_| Error::Offline)?;
        Ok(out)
    }
}
