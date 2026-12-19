//! Push-to-talk voice notes. Records the microphone, writes a 16 kHz mono WAV, runs the
//! whisper.cpp command-line program on it, and deletes the WAV. Audio never leaves memory/temp.
use cpal::traits::{DeviceTrait, HostTrait, StreamTrait};
use serde::Serialize;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{mpsc, Arc, Mutex};
use tauri::{AppHandle, Emitter};

const MAX_SECONDS: usize = 300;
const TARGET_RATE: u32 = 16_000;

enum Cmd {
    Start,
    Stop(mpsc::Sender<Result<(Vec<f32>, u32), String>>),
}

pub struct Recorder {
    tx: Mutex<mpsc::Sender<Cmd>>,
    pub active: AtomicBool,
}

#[derive(Serialize, Clone, Debug)]
pub struct Transcript {
    pub text: String,
    pub seconds: f32,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Status {
    pub ready: bool,
    pub has_program: bool,
    pub has_model: bool,
    pub models: Vec<String>,
    pub dir: String,
}

impl Recorder {
    /// The cpal stream is not Send, so one thread owns it and we talk to it over a channel.
    pub fn spawn(app: AppHandle) -> Arc<Recorder> {
        let (tx, rx) = mpsc::channel::<Cmd>();
        std::thread::spawn(move || {
            let mut running: Option<(cpal::Stream, Arc<Mutex<Vec<f32>>>, u32)> = None;
            for cmd in rx {
                match cmd {
                    Cmd::Start => {
                        if running.is_none() {
                            match open_stream(app.clone()) {
                                Ok(r) => running = Some(r),
                                Err(e) => { let _ = app.emit("voice-error", e); }
                            }
                        }
                    }
                    Cmd::Stop(reply) => {
                        let out = match running.take() {
                            Some((stream, buf, rate)) => { drop(stream); Ok((std::mem::take(&mut *buf.lock().unwrap()), rate)) }
                            None => Err("Not recording".to_string()),
                        };
                        let _ = reply.send(out);
                    }
                }
            }
        });
        Arc::new(Recorder { tx: Mutex::new(tx), active: AtomicBool::new(false) })
    }

    pub fn start(&self) {
        if self.active.swap(true, Ordering::SeqCst) { return; } // key repeat while held
        let _ = self.tx.lock().unwrap().send(Cmd::Start);
    }

    pub fn stop(&self) -> Result<(Vec<f32>, u32), String> {
        if !self.active.swap(false, Ordering::SeqCst) { return Err("Not recording".into()); }
        let (rtx, rrx) = mpsc::channel();
        self.tx.lock().unwrap().send(Cmd::Stop(rtx)).map_err(|e| e.to_string())?;
        rrx.recv().map_err(|e| e.to_string())?
    }
}

fn open_stream(app: AppHandle) -> Result<(cpal::Stream, Arc<Mutex<Vec<f32>>>, u32), String> {
    let device = cpal::default_host().default_input_device().ok_or("No microphone found")?;
    let cfg = device.default_input_config().map_err(|e| e.to_string())?;
    let rate = cfg.sample_rate().0;
    let ch = cfg.channels() as usize;
    let buf: Arc<Mutex<Vec<f32>>> = Arc::new(Mutex::new(Vec::new()));
    let cap = MAX_SECONDS * rate as usize;
    let err_fn = |e| eprintln!("mic stream error: {e}");

    let mut push = {
        let buf = buf.clone();
        let app = app.clone();
        let mut n = 0u32;
        move |mono: Vec<f32>| {
            let rms = (mono.iter().map(|x| x * x).sum::<f32>() / mono.len().max(1) as f32).sqrt();
            n += 1;
            if n % 4 == 0 { let _ = app.emit("voice-level", rms); }
            let mut b = buf.lock().unwrap();
            if b.len() < cap { b.extend(mono); }
        }
    };
    let stream = match cfg.sample_format() {
        cpal::SampleFormat::F32 => device.build_input_stream(&cfg.into(), move |d: &[f32], _| push(downmix(d.iter().copied(), ch)), err_fn, None),
        cpal::SampleFormat::I16 => device.build_input_stream(&cfg.into(), move |d: &[i16], _| push(downmix(d.iter().map(|s| *s as f32 / 32768.0), ch)), err_fn, None),
        cpal::SampleFormat::U16 => device.build_input_stream(&cfg.into(), move |d: &[u16], _| push(downmix(d.iter().map(|s| (*s as f32 - 32768.0) / 32768.0), ch)), err_fn, None),
        f => return Err(format!("Unsupported microphone format {f:?}")),
    }
    .map_err(|e| e.to_string())?;
    stream.play().map_err(|e| e.to_string())?;
    Ok((stream, buf, rate))
}

pub fn downmix(samples: impl Iterator<Item = f32>, channels: usize) -> Vec<f32> {
    let all: Vec<f32> = samples.collect();
    if channels <= 1 { return all; }
    all.chunks(channels).map(|c| c.iter().sum::<f32>() / c.len() as f32).collect()
}

/// Linear resample. Good enough for speech going into Whisper.
pub fn resample(input: &[f32], from: u32, to: u32) -> Vec<f32> {
    if from == to || input.is_empty() { return input.to_vec(); }
    let ratio = from as f64 / to as f64;
    let len = (input.len() as f64 / ratio) as usize;
    (0..len).map(|i| {
        let pos = i as f64 * ratio;
        let i0 = pos as usize;
        let i1 = (i0 + 1).min(input.len() - 1);
        let t = (pos - i0 as f64) as f32;
        input[i0] * (1.0 - t) + input[i1] * t
    }).collect()
}

pub fn wav_bytes(samples: &[f32], rate: u32) -> Vec<u8> {
    let data_len = (samples.len() * 2) as u32;
    let mut v = Vec::with_capacity(44 + data_len as usize);
    v.extend_from_slice(b"RIFF"); v.extend_from_slice(&(36 + data_len).to_le_bytes()); v.extend_from_slice(b"WAVEfmt ");
    v.extend_from_slice(&16u32.to_le_bytes()); v.extend_from_slice(&1u16.to_le_bytes()); v.extend_from_slice(&1u16.to_le_bytes());
    v.extend_from_slice(&rate.to_le_bytes()); v.extend_from_slice(&(rate * 2).to_le_bytes());
    v.extend_from_slice(&2u16.to_le_bytes()); v.extend_from_slice(&16u16.to_le_bytes());
    v.extend_from_slice(b"data"); v.extend_from_slice(&data_len.to_le_bytes());
    for s in samples { v.extend_from_slice(&((s.clamp(-1.0, 1.0) * 32767.0) as i16).to_le_bytes()); }
    v
}

pub fn clean_output(raw: &str) -> String {
    raw.lines().map(str::trim).filter(|l| !l.is_empty() && !l.starts_with('[') ).collect::<Vec<_>>().join(" ")
}

/// All installed model files (ggml-*.bin), sorted by name.
pub fn models(dir: &Path) -> Vec<PathBuf> {
    let mut v: Vec<PathBuf> = std::fs::read_dir(dir).map(|rd| rd.flatten().map(|e| e.path()).collect()).unwrap_or_default();
    v.retain(|p| p.extension().map_or(false, |x| x == "bin") && p.file_name().map_or(false, |n| n.to_string_lossy().starts_with("ggml-")));
    v.sort();
    v
}

/// `prefer` is "base" or "small". If that model is not installed, any installed model is used.
pub fn find_files(dir: &Path, prefer: &str) -> (Option<PathBuf>, Option<PathBuf>) {
    let program = ["whisper-cli.exe"].iter().map(|n| dir.join(n)).find(|p| p.exists());
    let all = models(dir);
    let model = all.iter().find(|p| p.file_name().map_or(false, |n| n.to_string_lossy().contains(prefer))).or(all.first()).cloned();
    (program, model)
}

pub fn status(dir: &Path) -> Status {
    let (p, m) = find_files(dir, "base");
    let names = models(dir).iter().filter_map(|p| p.file_name().map(|n| n.to_string_lossy().to_string())).collect();
    Status { ready: p.is_some() && m.is_some(), has_program: p.is_some(), has_model: m.is_some(), models: names, dir: dir.display().to_string() }
}

/// lang is "auto", "en" or "ar".
pub fn transcribe(dir: &Path, samples: Vec<f32>, rate: u32, lang: &str, model_pref: &str) -> Result<Transcript, String> {
    let (program, model) = find_files(dir, model_pref);
    let (program, model) = match (program, model) { (Some(p), Some(m)) => (p, m), _ => return Err("voice_not_installed".into()) };
    let mono = resample(&samples, rate, TARGET_RATE);
    let seconds = mono.len() as f32 / TARGET_RATE as f32;
    if seconds < 0.4 { return Err("Too short. Hold the key while you speak.".into()); }
    let peak = mono.iter().fold(0f32, |a, b| a.max(b.abs()));
    if peak < 0.005 { return Err("No sound was captured. Check Windows Settings, Privacy, Microphone.".into()); }

    let wav = dir.join(format!("tmp-{}.wav", std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_millis()).unwrap_or(0)));
    std::fs::write(&wav, wav_bytes(&mono, TARGET_RATE)).map_err(|e| e.to_string())?;
    let out = run_whisper(&program, &model, &wav, lang);
    let _ = std::fs::remove_file(&wav); // the recording is always deleted, success or not
    let text = clean_output(&out?);
    if text.is_empty() { return Err("Nothing was recognised.".into()); }
    Ok(Transcript { text, seconds })
}

fn run_whisper(program: &Path, model: &Path, wav: &Path, lang: &str) -> Result<String, String> {
    let mut cmd = std::process::Command::new(program);
    cmd.current_dir(program.parent().unwrap_or(Path::new(".")))
        .args(["-m"]).arg(model).args(["-f"]).arg(wav)
        .args(["-l", if matches!(lang, "en" | "ar") { lang } else { "auto" }, "-nt", "-np", "-t", "4"]);
    #[cfg(windows)]
    { use std::os::windows::process::CommandExt; cmd.creation_flags(0x0800_0000); }
    let out = cmd.output().map_err(|e| format!("Could not start the voice program: {e}"))?;
    if !out.status.success() { return Err(format!("Voice program failed: {}", String::from_utf8_lossy(&out.stderr).lines().last().unwrap_or(""))); }
    Ok(String::from_utf8_lossy(&out.stdout).to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn downmix_averages_channels() {
        assert_eq!(downmix([1.0, 0.0, 0.5, 0.5].into_iter(), 2), vec![0.5, 0.5]);
        assert_eq!(downmix([1.0, 2.0].into_iter(), 1), vec![1.0, 2.0]);
    }

    #[test]
    fn resample_changes_length_by_ratio() {
        let one_sec_48k: Vec<f32> = (0..48_000).map(|i| (i as f32 / 100.0).sin()).collect();
        let out = resample(&one_sec_48k, 48_000, 16_000);
        assert!((out.len() as i64 - 16_000).abs() <= 1);
        assert_eq!(resample(&one_sec_48k, 48_000, 48_000).len(), 48_000);
    }

    #[test]
    fn wav_header_is_valid() {
        let w = wav_bytes(&[0.0, 0.5, -0.5, 1.0], 16_000);
        assert_eq!(&w[0..4], b"RIFF");
        assert_eq!(&w[8..12], b"WAVE");
        assert_eq!(u32::from_le_bytes(w[24..28].try_into().unwrap()), 16_000);
        assert_eq!(u32::from_le_bytes(w[40..44].try_into().unwrap()), 8);
        assert_eq!(w.len(), 44 + 8);
        assert_eq!(i16::from_le_bytes(w[48..50].try_into().unwrap()), -16383);
    }

    #[test]
    fn output_cleaning_drops_markers_and_joins_lines() {
        assert_eq!(clean_output("[BLANK_AUDIO]\n"), "");
        assert_eq!(clean_output(" Call the site manager. \n\n and ask for the drawings.\n"), "Call the site manager. and ask for the drawings.");
        assert_eq!(clean_output("مرحبا بالعالم\n"), "مرحبا بالعالم");
    }

    #[test]
    fn missing_files_report_not_installed_and_delete_nothing() {
        let dir = std::env::temp_dir().join("noteow-voice-test-empty");
        std::fs::create_dir_all(&dir).unwrap();
        assert!(!status(&dir).ready);
        let r = transcribe(&dir, vec![0.1; 48_000], 48_000, "auto", "base");
        assert_eq!(r.unwrap_err(), "voice_not_installed");
    }

    #[test]
    fn model_choice_prefers_the_requested_one_and_falls_back() {
        let dir = std::env::temp_dir().join("noteow-voice-test-models");
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).unwrap();
        std::fs::write(dir.join("whisper-cli.exe"), b"x").unwrap();
        std::fs::write(dir.join("ggml-small-q5_1.bin"), b"x").unwrap();
        let name = |p: Option<PathBuf>| p.unwrap().file_name().unwrap().to_string_lossy().to_string();
        assert_eq!(name(find_files(&dir, "base").1), "ggml-small-q5_1.bin"); // base missing, falls back
        std::fs::write(dir.join("ggml-base-q5_1.bin"), b"x").unwrap();
        assert_eq!(name(find_files(&dir, "base").1), "ggml-base-q5_1.bin");
        assert_eq!(name(find_files(&dir, "small").1), "ggml-small-q5_1.bin");
        assert_eq!(status(&dir).models.len(), 2);
    }

    #[test]
    fn silence_and_short_clips_are_rejected_before_any_program_runs() {
        let dir = std::env::temp_dir().join("noteow-voice-test-fake");
        std::fs::create_dir_all(&dir).unwrap();
        std::fs::write(dir.join("whisper-cli.exe"), b"x").unwrap();
        std::fs::write(dir.join("ggml-test.bin"), b"x").unwrap();
        assert!(status(&dir).ready);
        assert!(transcribe(&dir, vec![0.2; 1000], 16_000, "auto", "base").unwrap_err().starts_with("Too short"));
        assert!(transcribe(&dir, vec![0.0; 32_000], 16_000, "auto", "base").unwrap_err().starts_with("No sound"));
        assert!(std::fs::read_dir(&dir).unwrap().flatten().all(|e| !e.file_name().to_string_lossy().starts_with("tmp-")));
    }
}
