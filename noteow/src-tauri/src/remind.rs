//! Reminders. The interface sends the full plan whenever something changes; this keeps the clock.
use crate::{db, err, AppDb};
use serde::Deserialize;
use std::collections::HashMap;
use std::sync::Mutex;
use std::time::{Duration, SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Emitter, Manager, State};

const FIRED: &str = "reminders.fired";
const SEEN: &str = "reminders.seen";
const HOUR: i64 = 3_600_000;

#[derive(Deserialize, Clone, Debug)]
pub struct Reminder {
    key: String,
    at: i64,
    until: i64,
    title: String,
    body: String,
    open: String,
}

#[derive(Default)]
pub struct Plan(Mutex<Option<Vec<Reminder>>>);

/// What to show now. `seen` is when we last looked. Something missed while the laptop slept is still
/// shown, for up to 12 hours; something written down after its time has passed is not.
fn due<'a>(plan: &'a [Reminder], fired: &HashMap<String, i64>, seen: i64, now: i64) -> Vec<&'a Reminder> {
    let from = seen.max(now - 12 * HOUR);
    plan.iter().filter(|r| r.at <= now && !fired.contains_key(&r.key) && (r.until > now || r.at > from)).collect()
}

fn now() -> i64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_millis() as i64).unwrap_or(0)
}

#[tauri::command]
pub fn reminders_set(state: State<Plan>, list: Vec<Reminder>) -> Result<(), String> {
    *state.0.lock().map_err(err)? = Some(list);
    Ok(())
}

#[tauri::command]
pub fn reminder_test(app: AppHandle) -> Result<(), String> {
    show(&app, "This is a reminder", "Click it to open Noteow on today.", "today")
}

pub fn start(app: AppHandle) {
    std::thread::spawn(move || loop {
        std::thread::sleep(Duration::from_secs(5));
        if let Err(e) = tick(&app) {
            eprintln!("reminders: {e}");
        }
    });
}

fn tick(app: &AppHandle) -> Result<(), String> {
    // Until the notes are loaded there is no plan, and "last looked" must not move on.
    let Some(plan) = app.state::<Plan>().0.lock().map_err(err)?.clone() else { return Ok(()) };
    let t = now();
    let hits: Vec<Reminder> = {
        let state = app.state::<AppDb>();
        let conn = state.0.lock().map_err(err)?;
        let get = |k| db::meta_get(&conn, k).map_err(err);
        let last: Option<i64> = get(SEEN)?.and_then(|s| s.parse().ok());
        let mut fired: HashMap<String, i64> = get(FIRED)?.and_then(|s| serde_json::from_str(&s).ok()).unwrap_or_default();
        let hits: Vec<Reminder> = due(&plan, &fired, last.unwrap_or(t), t).into_iter().cloned().collect();
        // Written down before showing: better one missed than the same one again at every start.
        if !hits.is_empty() {
            fired.retain(|_, at| *at > t - 48 * HOUR);
            fired.extend(hits.iter().map(|r| (r.key.clone(), r.until.max(t))));
            db::meta_set(&conn, FIRED, &serde_json::to_string(&fired).map_err(err)?).map_err(err)?;
        }
        if last.map_or(true, |l| t - l > 60_000) {
            db::meta_set(&conn, SEEN, &t.to_string()).map_err(err)?;
        }
        hits
    };
    if hits.len() > 3 {
        let names: Vec<&str> = hits.iter().take(3).map(|r| r.title.as_str()).collect();
        return show(app, &format!("{} reminders", hits.len()), &names.join("\n"), "today");
    }
    hits.iter().try_for_each(|r| show(app, &r.title, &r.body, &r.open))
}

pub fn reveal(app: &AppHandle) {
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.show();
        let _ = w.unminimize();
        let _ = w.set_focus();
    }
}

#[cfg(windows)]
fn show(app: &AppHandle, title: &str, body: &str, open: &str) -> Result<(), String> {
    use tauri_winrt_notification::Toast;
    // Windows only accepts the name of an installed app. Run from the build folder, we borrow PowerShell's.
    let built = std::env::current_exe().ok().and_then(|p| p.parent()?.file_name().map(|n| n == "debug" || n == "release")).unwrap_or(false);
    let id = if built { Toast::POWERSHELL_APP_ID.to_string() } else { app.config().identifier.clone() };
    let (app, open) = (app.clone(), open.to_string());
    Toast::new(&id)
        .title(title)
        .text1(body)
        .on_activated(move |_| {
            reveal(&app);
            let _ = app.emit("reminder-open", &open);
            Ok(())
        })
        .show()
        .map_err(err)
}
#[cfg(not(windows))]
fn show(_: &AppHandle, _: &str, _: &str, _: &str) -> Result<(), String> {
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn r(key: &str, at: i64, until: i64) -> Reminder {
        Reminder { key: key.into(), at, until, title: String::new(), body: String::new(), open: String::new() }
    }
    fn keys(p: &[Reminder], fired: &[&str], seen: i64, now: i64) -> Vec<String> {
        due(p, &fired.iter().map(|k| (k.to_string(), 0)).collect(), seen, now).iter().map(|r| r.key.clone()).collect()
    }

    #[test]
    fn reminder_fires_once_at_its_time() {
        let p = [r("a", 100, 100)];
        assert!(keys(&p, &[], 90, 99).is_empty());
        assert_eq!(keys(&p, &[], 95, 100), ["a"]);
        assert!(keys(&p, &["a"], 95, 101).is_empty());
    }

    #[test]
    fn reminder_written_inside_the_lead_time_fires_but_a_past_one_does_not() {
        let p = [r("soon", 100, 200), r("past", 100, 100)];
        assert_eq!(keys(&p, &[], 150, 155), ["soon"]);
    }

    #[test]
    fn reminders_catch_up_after_sleep_but_not_after_days() {
        let p = [r("slept", 10 * HOUR, 10 * HOUR), r("old", HOUR, HOUR)];
        assert_eq!(keys(&p, &[], 0, 14 * HOUR), ["slept"]);
    }
}
