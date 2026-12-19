//! Commands for the account and pictures. Sign-in secrets live in Windows Credential Manager.
use crate::google::{self, Config, Session, Urls};
use crate::{db, err, sync, AppDb};
use serde::Serialize;
use std::path::PathBuf;
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::Mutex;
use tauri::{ipc, AppHandle, Manager, State};

#[derive(Default)]
pub struct Cloud {
    session: Mutex<Option<Session>>,
    /// Goes up with every sign-in or cancel, so an abandoned browser tab stops waiting.
    attempt: AtomicU64,
}

const SECRET: &str = "google-client-secret";
const GOOGLE: &str = "google-refresh";
const FIREBASE: &str = "firebase-refresh";

fn vault(app: &AppHandle, name: &str) -> Result<keyring::Entry, String> {
    keyring::Entry::new(&app.config().identifier, name).map_err(err)
}
fn secret(app: &AppHandle, name: &str) -> Option<String> {
    vault(app, name).ok()?.get_password().ok()
}
fn meta(app: &AppHandle, key: &str) -> Option<String> {
    let db = app.state::<AppDb>();
    let conn = db.0.lock().ok()?;
    db::meta_get(&conn, key).ok().flatten().filter(|v| !v.is_empty())
}
fn set_meta(app: &AppHandle, key: &str, value: &str) -> Result<(), String> {
    let db = app.state::<AppDb>();
    let conn = db.0.lock().map_err(err)?;
    db::meta_set(&conn, key, value).map_err(err)
}
fn config(app: &AppHandle) -> Option<Config> {
    Some(Config { project_id: meta(app, "google.project")?, api_key: meta(app, "google.api_key")?, client_id: meta(app, "google.client_id")?, client_secret: secret(app, SECRET)? })
}
fn images(app: &AppHandle) -> Result<PathBuf, String> {
    Ok(app.path().app_data_dir().map_err(err)?.join("images"))
}
fn forget(app: &AppHandle) -> Result<(), String> {
    *app.state::<Cloud>().session.lock().map_err(err)? = None;
    for n in [GOOGLE, FIREBASE] {
        match vault(app, n)?.delete_credential() { Ok(()) | Err(keyring::Error::NoEntry) => {}, Err(e) => return Err(err(e)) }
    }
    set_meta(app, "google.email", "")
}

/// Runs `f` with the signed-in session, restoring it after a restart.
fn with_session<T>(app: &AppHandle, f: impl FnOnce(&mut Session) -> Result<T, google::Error>) -> Result<T, String> {
    let cloud = app.state::<Cloud>();
    let mut held = cloud.session.lock().map_err(err)?;
    if held.is_none() {
        let restore = || Some(Session::restore(config(app)?, Urls::default(), meta(app, "google.uid")?, meta(app, "google.email")?, secret(app, GOOGLE)?, secret(app, FIREBASE)?));
        *held = Some(restore().ok_or("signed_out")?);
    }
    let s = held.as_mut().unwrap();
    let before = s.firebase_refresh.clone();
    let out = f(s);
    if s.firebase_refresh != before { vault(app, FIREBASE)?.set_password(&s.firebase_refresh).map_err(err)?; }
    out.map_err(err)
}

async fn background<T: Send + 'static>(f: impl FnOnce() -> Result<T, String> + Send + 'static) -> Result<T, String> {
    tauri::async_runtime::spawn_blocking(f).await.map_err(err)?
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Status { configured: bool, project_id: Option<String>, email: Option<String> }

#[tauri::command]
pub fn cloud_status(app: AppHandle) -> Status {
    Status { configured: config(&app).is_some(), project_id: meta(&app, "google.project"), email: meta(&app, "google.email") }
}

#[tauri::command]
pub async fn cloud_setup(app: AppHandle, project_id: String, api_key: String, client_id: String, client_secret: String) -> Result<(), String> {
    background(move || {
        let [p, k, c, s] = [project_id.trim(), api_key.trim(), client_id.trim(), client_secret.trim()];
        if p.is_empty() || !p.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'-') { return Err("That project ID does not look right.".into()); }
        if k.is_empty() || s.is_empty() || !c.ends_with(".apps.googleusercontent.com") { return Err("The key file or the web API key is missing something.".into()); }
        forget(&app)?;
        vault(&app, SECRET)?.set_password(s).map_err(err)?;
        set_meta(&app, "google.project", p)?;
        set_meta(&app, "google.api_key", k)?;
        set_meta(&app, "google.client_id", c)
    }).await
}

#[tauri::command]
pub async fn cloud_sign_in(app: AppHandle) -> Result<String, String> {
    background(move || {
        let cfg = config(&app).ok_or("Connect your Google project first.")?;
        let cloud = app.state::<Cloud>();
        let mine = cloud.attempt.fetch_add(1, Ordering::SeqCst) + 1;
        let s = google::sign_in(cfg, Urls::default(), |link| open::that_detached(link).map_err(err), &|| cloud.attempt.load(Ordering::SeqCst) != mine).map_err(err)?;
        vault(&app, GOOGLE)?.set_password(&s.google_refresh).map_err(err)?;
        vault(&app, FIREBASE)?.set_password(&s.firebase_refresh).map_err(err)?;
        let email = if s.email.is_empty() { "Google account".to_string() } else { s.email.clone() };
        set_meta(&app, "google.uid", &s.uid)?;
        set_meta(&app, "google.email", &email)?;
        *cloud.session.lock().map_err(err)? = Some(s);
        if let Some(w) = app.get_webview_window("main") { let _ = w.set_focus(); }
        Ok(email)
    }).await
}

#[tauri::command]
pub fn cloud_cancel(cloud: State<Cloud>) {
    cloud.attempt.fetch_add(1, Ordering::SeqCst);
}

#[tauri::command]
pub async fn cloud_sign_out(app: AppHandle) -> Result<(), String> {
    background(move || forget(&app)).await
}

#[tauri::command]
pub async fn cloud_sync(app: AppHandle) -> Result<sync::Outcome, String> {
    background(move || {
        let dir = images(&app)?;
        with_session(&app, |s| sync::run(&app.state::<AppDb>().0, s, &dir))
    }).await
}

/// The picture arrives as raw bytes; its type is in the "mime" header.
#[tauri::command]
pub fn image_save(app: AppHandle, state: State<AppDb>, request: ipc::Request) -> Result<String, String> {
    let ipc::InvokeBody::Raw(bytes) = request.body() else { return Err("No picture data".into()) };
    let mime = request.headers().get("mime").and_then(|v| v.to_str().ok()).unwrap_or("");
    let conn = state.0.lock().map_err(err)?;
    sync::image_save(&conn, &images(&app)?, mime, bytes).map_err(err)
}

#[tauri::command]
pub async fn image_get(app: AppHandle, id: String, mime: String) -> Result<ipc::Response, String> {
    background(move || {
        let dir = images(&app)?;
        let bytes = match sync::image_local(&dir, &id, &mime).map_err(err)? {
            Some(b) => b,
            None => with_session(&app, |s| sync::image_fetch(&app.state::<AppDb>().0, s, &dir, &id, &mime))?,
        };
        Ok(ipc::Response::new(bytes))
    }).await
}
