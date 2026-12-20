mod cloud;
mod db;
mod google;
mod remind;
mod sync;
mod voice;

use db::{Item, Record};
use rusqlite::Connection;
use std::sync::{Arc, Mutex};
use tauri::{AppHandle, Emitter, Manager, State};
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState};

struct AppDb(Mutex<Connection>);
struct Voice(Arc<voice::Recorder>);

fn voice_dir(app: &AppHandle) -> Result<std::path::PathBuf, String> {
    let d = app.path().app_data_dir().map_err(err)?.join("voice");
    std::fs::create_dir_all(&d).map_err(err)?;
    Ok(d)
}

fn setting(app: &AppHandle, key: &str, default: &str) -> String {
    let db = app.state::<AppDb>();
    let conn = db.0.lock().ok();
    conn.and_then(|c| db::meta_get(&c, key).ok().flatten()).unwrap_or_else(|| default.into())
}

/// Stop recording, transcribe, and return the text. Shared by the button and the hotkey.
fn finish_recording(app: &AppHandle, rec: &voice::Recorder) -> Result<voice::Transcript, String> {
    let (samples, rate) = rec.stop()?;
    voice::transcribe(&voice_dir(app)?, samples, rate, &setting(app, "voice.lang", "auto"), &setting(app, "voice.model", "base"))
}

fn err(e: impl std::fmt::Display) -> String {
    e.to_string()
}

#[tauri::command]
fn items_all(state: State<AppDb>) -> Result<Vec<Item>, String> {
    let conn = state.0.lock().map_err(err)?;
    db::all(&conn).map_err(err)
}

#[tauri::command]
fn items_upsert(state: State<AppDb>, items: Vec<Item>) -> Result<(), String> {
    let mut conn = state.0.lock().map_err(err)?;
    for it in &items {
        db::upsert(&mut conn, it).map_err(err)?;
    }
    Ok(())
}

#[tauri::command]
fn items_remove(state: State<AppDb>, ids: Vec<String>) -> Result<(), String> {
    let mut conn = state.0.lock().map_err(err)?;
    db::remove(&mut conn, &ids).map_err(err)
}

#[tauri::command]
fn items_search(state: State<AppDb>, query: String) -> Result<Vec<String>, String> {
    let conn = state.0.lock().map_err(err)?;
    db::search(&conn, &query, 8).map_err(err)
}

#[tauri::command]
fn records_all(state: State<AppDb>) -> Result<Vec<Record>, String> {
    let conn = state.0.lock().map_err(err)?;
    db::records_all(&conn).map_err(err)
}

#[tauri::command]
fn record_upsert(state: State<AppDb>, record: Record) -> Result<(), String> {
    let conn = state.0.lock().map_err(err)?;
    db::record_upsert(&conn, &record).map_err(err)
}

#[tauri::command]
fn meta_get(state: State<AppDb>, key: String) -> Result<Option<String>, String> {
    let conn = state.0.lock().map_err(err)?;
    db::meta_get(&conn, &key).map_err(err)
}

#[tauri::command]
fn meta_set(state: State<AppDb>, key: String, value: String) -> Result<(), String> {
    let conn = state.0.lock().map_err(err)?;
    db::meta_set(&conn, &key, &value).map_err(err)
}

#[tauri::command]
fn voice_status(app: AppHandle) -> Result<voice::Status, String> {
    Ok(voice::status(&voice_dir(&app)?))
}

#[tauri::command]
fn voice_start(state: State<Voice>) {
    state.0.start();
}

#[tauri::command]
async fn voice_stop(app: AppHandle, state: State<'_, Voice>) -> Result<voice::Transcript, String> {
    let rec = state.0.clone();
    tauri::async_runtime::spawn_blocking(move || finish_recording(&app, &rec)).await.map_err(err)?
}

/// The icon near the clock: click to open, right-click to quit.
fn tray(app: &tauri::App) -> tauri::Result<()> {
    use tauri::menu::{Menu, MenuItem};
    use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
    let open = MenuItem::with_id(app, "open", "Open Noteow", true, None::<&str>)?;
    let quit = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;
    let mut t = TrayIconBuilder::new()
        .tooltip("Noteow")
        .menu(&Menu::with_items(app, &[&open, &quit])?)
        .show_menu_on_left_click(false)
        .on_menu_event(|app, e| if e.id.as_ref() == "quit" { app.exit(0) } else { remind::reveal(app) })
        .on_tray_icon_event(|t, e| {
            if let TrayIconEvent::Click { button: MouseButton::Left, button_state: MouseButtonState::Up, .. } = e {
                remind::reveal(t.app_handle());
            }
        });
    if let Some(i) = app.default_window_icon() {
        t = t.icon(i.clone());
    }
    t.build(app)?;
    Ok(())
}

pub fn run() {
    tauri::Builder::default()
        // Opening Noteow again brings back the running one, which may be hidden near the clock.
        .plugin(tauri_plugin_single_instance::init(|app, _, _| remind::reveal(app)))
        .on_window_event(|w, event| {
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                if setting(w.app_handle(), "app.keep", "0") == "1" {
                    api.prevent_close();
                    let _ = w.hide();
                }
            }
        })
        .setup(|app| {
            let dir = app.path().app_data_dir()?;
            std::fs::create_dir_all(&dir)?;
            let conn = db::open(&dir.join("noteow.db"))?;
            app.manage(AppDb(Mutex::new(conn)));
            app.manage(cloud::Cloud::default());
            app.manage(remind::Plan::default());
            remind::start(app.handle().clone());
            tray(app)?;

            let rec = voice::Recorder::spawn(app.handle().clone());
            app.manage(Voice(rec.clone()));

            // Hold Ctrl+Alt+Space anywhere in Windows to talk. Release to transcribe.
            let hotkey = Shortcut::new(Some(Modifiers::CONTROL | Modifiers::ALT), Code::Space);
            app.handle().plugin(
                tauri_plugin_global_shortcut::Builder::new()
                    .with_handler(move |app, sc, event| {
                        if sc != &hotkey { return; }
                        match event.state() {
                            ShortcutState::Pressed => { rec.start(); let _ = app.emit("voice-recording", true); }
                            ShortcutState::Released => {
                                if !rec.active.load(std::sync::atomic::Ordering::SeqCst) { return; }
                                let (app, rec) = (app.clone(), rec.clone());
                                let _ = app.emit("voice-recording", false);
                                std::thread::spawn(move || match finish_recording(&app, &rec) {
                                    Ok(t) => {
                                        if let Some(w) = app.get_webview_window("main") { let _ = w.show(); let _ = w.set_focus(); }
                                        let _ = app.emit("voice-transcript", t);
                                    }
                                    Err(e) => { let _ = app.emit("voice-error", e); }
                                });
                            }
                        }
                    })
                    .build(),
            )?;
            if let Err(e) = app.global_shortcut().register(hotkey) {
                let _ = app.emit("voice-error", format!("Ctrl+Alt+Space is taken by another app: {e}"));
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            items_all, items_upsert, items_remove, items_search, records_all, record_upsert, meta_get, meta_set,
            voice_status, voice_start, voice_stop,
            cloud::cloud_status, cloud::cloud_setup, cloud::cloud_sign_in, cloud::cloud_cancel, cloud::cloud_sign_out, cloud::cloud_sync,
            cloud::image_save, cloud::image_get,
            remind::reminders_set, remind::reminder_test
        ])
        .run(tauri::generate_context!())
        .expect("error while running Noteow");
}
