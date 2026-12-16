//! Screen recording: Windows Graphics Capture + Media Foundation encoder (H.264 / H.265, MP4).
//!
//! One supervisor thread owns a whole recording: wait for the timer, start capture and audio,
//! watch for stop requests, then finish the file and report back with events:
//!   - `recording-state`    { phase: idle | waiting | recording | stopping, ... }
//!   - `recording-finished` { ok, path, durationSecs, size, ... } or { ok: false, error }

use crate::audio::{AudioPipeline, AudioPlan, SharedEncoder};
use crate::{mp4, settings};
use serde::Deserialize;
use serde_json::{json, Value};
use std::ffi::c_void;
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::thread::{self, JoinHandle};
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Emitter, Manager, State};
use windows_capture::capture::{CaptureControl, Context, GraphicsCaptureApiHandler};
use windows_capture::encoder::{
    AudioSettingsBuilder, AudioSettingsSubType, ContainerSettingsBuilder, VideoEncoder,
    VideoSettingsBuilder, VideoSettingsSubType,
};
use windows_capture::frame::Frame;
use windows_capture::graphics_capture_api::{GraphicsCaptureApi, InternalCaptureControl};
use windows_capture::monitor::Monitor;
use windows_capture::settings::{
    ColorFormat, CursorCaptureSettings, DirtyRegionSettings, DrawBorderSettings,
    GraphicsCaptureItemType, MinimumUpdateIntervalSettings, SecondaryWindowSettings, Settings,
};
use windows_capture::window::Window;

type BoxError = Box<dyn std::error::Error + Send + Sync>;
type Control = CaptureControl<Recorder, BoxError>;

#[derive(Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct RecordConfig {
    /// "screen" or "window"
    pub source: String,
    pub monitor_index: usize,
    pub window_handle: i64,
    pub fps: u32,
    /// "h264" or "h265"
    pub codec: String,
    pub bitrate_mbps: u32,
    pub cursor: bool,
    pub border: bool,
    pub mic: bool,
    /// Empty = default microphone.
    pub mic_device: String,
    pub system_audio: bool,
    /// Volume boost in percent (100 = original).
    pub boost: u32,
    /// Empty = Videos\Fluent Recorder.
    pub output_dir: String,
    pub start_delay_secs: u64,
    /// 0 = until stopped.
    pub stop_after_secs: u64,
    pub hide_from_recording: bool,
    pub minimize_on_start: bool,
    /// File name starts with this text. Empty = "Fluent Recorder".
    #[serde(default)]
    pub file_prefix: String,
}

struct Active {
    stop: Arc<AtomicBool>,
}

#[derive(Default)]
pub struct RecorderState {
    active: Mutex<Option<Active>>,
    last: Mutex<Value>,
    quit_after: AtomicBool,
}

/// Data shared between the supervisor, the capture thread and the audio thread.
struct Shared {
    encoder: SharedEncoder,
    first_frame: Arc<AtomicBool>,
    audio_on: AtomicBool,
    codec_fallback: AtomicBool,
    error: Mutex<Option<String>>,
}

impl Shared {
    fn set_error(&self, message: String) {
        if let Ok(mut e) = self.error.lock() {
            if e.is_none() {
                *e = Some(message);
            }
        }
    }
}

struct Flags {
    shared: Arc<Shared>,
    path: PathBuf,
    fps: u32,
    bitrate_bps: u32,
    h265: bool,
}

struct Recorder {
    flags: Flags,
    created: bool,
    /// Time (100 ns units) when the next frame is due. Extra frames are dropped.
    next_due: Option<i64>,
    interval: i64,
}

fn build_encoder(
    width: u32,
    height: u32,
    flags: &Flags,
    sub_type: VideoSettingsSubType,
) -> Result<VideoEncoder, String> {
    let video = VideoSettingsBuilder::new(width, height)
        .sub_type(sub_type)
        .bitrate(flags.bitrate_bps)
        .frame_rate(flags.fps);
    let audio = if flags.shared.audio_on.load(Ordering::Acquire) {
        AudioSettingsBuilder::default()
            .sub_type(AudioSettingsSubType::AAC)
            .bitrate(192_000)
            .channel_count(2)
            .sample_rate(48_000)
            .bit_per_sample(16)
    } else {
        AudioSettingsBuilder::default().disabled(true)
    };
    VideoEncoder::new(video, audio, ContainerSettingsBuilder::default(), &flags.path)
        .map_err(|e| e.to_string())
}

/// Create the encoder from the first frame (so the size is exact). H.265 falls back to H.264.
fn create_encoder(width: u32, height: u32, flags: &Flags) -> Result<(VideoEncoder, bool), String> {
    // Video sizes must be even.
    let (w, h) = (width & !1, height & !1);
    if w < 16 || h < 16 {
        return Err("source_too_small".to_string());
    }
    if flags.h265 {
        match build_encoder(w, h, flags, VideoSettingsSubType::HEVC) {
            Ok(enc) => return Ok((enc, false)),
            Err(_) => {
                let _ = std::fs::remove_file(&flags.path);
                let enc = build_encoder(w, h, flags, VideoSettingsSubType::H264)?;
                return Ok((enc, true));
            }
        }
    }
    build_encoder(w, h, flags, VideoSettingsSubType::H264).map(|e| (e, false))
}

impl GraphicsCaptureApiHandler for Recorder {
    type Flags = Flags;
    type Error = BoxError;

    fn new(ctx: Context<Self::Flags>) -> Result<Self, Self::Error> {
        let interval = 10_000_000i64 / ctx.flags.fps.max(1) as i64;
        Ok(Self { flags: ctx.flags, created: false, next_due: None, interval })
    }

    fn on_frame_arrived(
        &mut self,
        frame: &mut Frame,
        capture_control: InternalCaptureControl,
    ) -> Result<(), Self::Error> {
        // Windows can deliver frames faster than the chosen frame rate (for example 60 Hz while
        // recording at 30 fps). Drop the extra ones before they reach the encoder: less CPU,
        // less GPU memory, smaller queue.
        let ts = frame.timestamp().map(|t| t.Duration).unwrap_or(0);
        match self.next_due {
            Some(due) if ts + self.interval / 8 < due => return Ok(()),
            Some(due) => {
                let next = due + self.interval;
                // If we fell behind, restart the pace from now.
                self.next_due = Some(if next < ts { ts + self.interval } else { next });
            }
            None => self.next_due = Some(ts + self.interval),
        }

        let shared = self.flags.shared.clone();
        let mut guard = match shared.encoder.lock() {
            Ok(g) => g,
            Err(_) => {
                capture_control.stop();
                return Ok(());
            }
        };

        if guard.is_none() {
            // Already finished (taken by the supervisor): stop quietly.
            if self.created {
                capture_control.stop();
                return Ok(());
            }
            match create_encoder(frame.width(), frame.height(), &self.flags) {
                Ok((enc, fallback)) => {
                    shared.codec_fallback.store(fallback, Ordering::Relaxed);
                    *guard = Some(enc);
                    self.created = true;
                    shared.first_frame.store(true, Ordering::Release);
                }
                Err(e) => {
                    shared.set_error(e);
                    capture_control.stop();
                    return Ok(());
                }
            }
        }

        if let Some(enc) = guard.as_mut() {
            if let Err(e) = enc.send_frame(frame) {
                shared.set_error(e.to_string());
                drop(guard);
                capture_control.stop();
                return Ok(());
            }
        }
        Ok(())
    }
}

fn launch<T>(item: T, cfg: &RecordConfig, flags: Flags) -> Result<Control, String>
where
    T: TryInto<GraphicsCaptureItemType> + Send + 'static,
{
    // Only use options this version of Windows supports.
    let cursor = if GraphicsCaptureApi::is_cursor_settings_supported().unwrap_or(false) {
        if cfg.cursor {
            CursorCaptureSettings::WithCursor
        } else {
            CursorCaptureSettings::WithoutCursor
        }
    } else {
        CursorCaptureSettings::Default
    };
    let border = if GraphicsCaptureApi::is_border_settings_supported().unwrap_or(false) {
        if cfg.border {
            DrawBorderSettings::WithBorder
        } else {
            DrawBorderSettings::WithoutBorder
        }
    } else {
        DrawBorderSettings::Default
    };
    let interval = if cfg.fps < 60
        && GraphicsCaptureApi::is_minimum_update_interval_supported().unwrap_or(false)
    {
        MinimumUpdateIntervalSettings::Custom(Duration::from_micros(
            1_000_000 / cfg.fps.max(1) as u64,
        ))
    } else {
        MinimumUpdateIntervalSettings::Default
    };

    let settings = Settings::new(
        item,
        cursor,
        border,
        SecondaryWindowSettings::Default,
        interval,
        DirtyRegionSettings::Default,
        ColorFormat::Bgra8,
        flags,
    );
    Recorder::start_free_threaded(settings).map_err(|e| e.to_string())
}

fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

fn emit_state(app: &AppHandle, value: Value) {
    if let Some(state) = app.try_state::<RecorderState>() {
        if let Ok(mut last) = state.last.lock() {
            *last = value.clone();
        }
    }
    let _ = app.emit("recording-state", value);
}

struct Done {
    path: PathBuf,
    duration: Option<f64>,
    size: u64,
    codec_fallback: bool,
    warnings: Vec<String>,
}

/// Returns Ok(None) when the recording was cancelled before it started.
fn run_session(
    app: &AppHandle,
    cfg: &RecordConfig,
    stop: &Arc<AtomicBool>,
) -> Result<Option<Done>, String> {
    // 1. Timer: wait before starting.
    if cfg.start_delay_secs > 0 {
        let starts_at = now_ms() + cfg.start_delay_secs * 1000;
        emit_state(app, json!({ "phase": "waiting", "startsAt": starts_at }));
        while now_ms() < starts_at {
            if stop.load(Ordering::Relaxed) {
                return Ok(None);
            }
            thread::sleep(Duration::from_millis(100));
        }
    }
    if stop.load(Ordering::Relaxed) {
        return Ok(None);
    }

    // 2. Output file.
    let dir = if cfg.output_dir.trim().is_empty() {
        settings::default_output_dir(app)
    } else {
        PathBuf::from(cfg.output_dir.trim())
    };
    std::fs::create_dir_all(&dir).map_err(|_| "output_dir".to_string())?;
    let stamp = chrono::Local::now().format("%Y-%m-%d %H-%M-%S");
    let prefix: String = cfg
        .file_prefix
        .chars()
        .filter(|c| !matches!(c, '<' | '>' | ':' | '"' | '/' | '\\' | '|' | '?' | '*') && !c.is_control())
        .collect();
    let prefix = prefix.trim();
    let prefix = if prefix.is_empty() { "Fluent Recorder" } else { prefix };
    let path = dir.join(format!("{prefix} {stamp}.mp4"));

    let shared = Arc::new(Shared {
        encoder: Arc::new(Mutex::new(None)),
        first_frame: Arc::new(AtomicBool::new(false)),
        audio_on: AtomicBool::new(false),
        codec_fallback: AtomicBool::new(false),
        error: Mutex::new(None),
    });

    // 3. Audio. If it cannot start, record without it and warn.
    let mut warnings: Vec<String> = Vec::new();
    let mut audio: Option<AudioPipeline> = None;
    if cfg.mic || cfg.system_audio {
        let plan = AudioPlan {
            mic: cfg.mic.then(|| cfg.mic_device.clone()),
            system: cfg.system_audio,
            gain: cfg.boost.clamp(100, 400) as f32 / 100.0,
        };
        match AudioPipeline::start(plan, shared.encoder.clone(), shared.first_frame.clone()) {
            Ok((pipeline, failed)) => {
                shared.audio_on.store(true, Ordering::Release);
                warnings.extend(failed);
                audio = Some(pipeline);
            }
            Err(_) => warnings.push("audio".to_string()),
        }
    }

    // 4. Keep this app out of the recording.
    let window = app.get_webview_window("main");
    if cfg.hide_from_recording {
        if let Some(w) = &window {
            let _ = w.set_content_protected(true);
        }
    }

    // 5. Start capture.
    let flags = Flags {
        shared: shared.clone(),
        path: path.clone(),
        fps: cfg.fps.clamp(1, 60),
        bitrate_bps: cfg.bitrate_mbps.clamp(1, 100) * 1_000_000,
        h265: cfg.codec == "h265",
    };
    let started = if cfg.source == "window" {
        let w = Window::from_raw_hwnd(cfg.window_handle as usize as *mut c_void);
        if w.is_valid() {
            launch(w, cfg, flags)
        } else {
            Err("source_missing".to_string())
        }
    } else {
        match Monitor::from_index(cfg.monitor_index.max(1)) {
            Ok(m) => launch(m, cfg, flags),
            Err(_) => Err("source_missing".to_string()),
        }
    };
    let control = match started {
        Ok(c) => c,
        Err(e) => {
            if let Some(a) = audio.take() {
                a.stop();
            }
            return Err(e);
        }
    };

    let began = Instant::now();
    emit_state(
        app,
        json!({
            "phase": "recording",
            "startedAt": now_ms(),
            "stopAfterSecs": cfg.stop_after_secs,
            "warnings": warnings,
        }),
    );
    if cfg.minimize_on_start {
        if let Some(w) = &window {
            let _ = w.minimize();
        }
    }

    // 6. Run until stopped, the timer ends, the window closes or an error happens.
    let limit = (cfg.stop_after_secs > 0).then(|| Duration::from_secs(cfg.stop_after_secs));
    loop {
        if stop.load(Ordering::Relaxed) || control.is_finished() {
            break;
        }
        if limit.is_some_and(|l| began.elapsed() >= l) {
            break;
        }
        if shared.error.lock().map(|e| e.is_some()).unwrap_or(false) {
            break;
        }
        thread::sleep(Duration::from_millis(100));
    }

    // 7. Finish the file: video first, then audio, then the encoder.
    emit_state(app, json!({ "phase": "stopping" }));
    let _ = control.stop();
    if let Some(a) = audio.take() {
        a.stop();
    }
    let encoder = shared.encoder.lock().ok().and_then(|mut g| g.take());
    let mut finish_error: Option<String> = None;
    match encoder {
        Some(enc) => {
            if let Err(e) = enc.finish() {
                finish_error = Some(e.to_string());
            }
        }
        None => {
            if shared.error.lock().map(|e| e.is_none()).unwrap_or(true) {
                shared.set_error("no_frames".to_string());
            }
        }
    }

    let size = std::fs::metadata(&path).map(|m| m.len()).unwrap_or(0);
    let error = shared
        .error
        .lock()
        .ok()
        .and_then(|e| e.clone())
        .or(finish_error);
    if let Some(e) = error {
        if size < 4096 {
            let _ = std::fs::remove_file(&path);
            return Err(e);
        }
        warnings.push("partial".to_string());
    }

    Ok(Some(Done {
        duration: mp4::duration_secs(&path),
        codec_fallback: shared.codec_fallback.load(Ordering::Relaxed),
        path,
        size,
        warnings,
    }))
}

fn supervise(app: AppHandle, cfg: RecordConfig, stop: Arc<AtomicBool>) {
    let outcome = run_session(&app, &cfg, &stop);

    if let Some(w) = app.get_webview_window("main") {
        let _ = w.set_content_protected(false);
        if cfg.minimize_on_start {
            let _ = w.unminimize();
            let _ = w.show();
            let _ = w.set_focus();
        }
    }

    let payload = match outcome {
        Ok(Some(done)) => json!({
            "ok": true,
            "path": done.path.to_string_lossy(),
            "durationSecs": done.duration,
            "size": done.size,
            "codecFallback": done.codec_fallback,
            "warnings": done.warnings,
        }),
        Ok(None) => json!({ "ok": true, "cancelled": true }),
        Err(e) => json!({ "ok": false, "error": e }),
    };

    let mut quit = false;
    if let Some(state) = app.try_state::<RecorderState>() {
        if let Ok(mut active) = state.active.lock() {
            active.take();
        }
        quit = state.quit_after.load(Ordering::Relaxed);
    }
    emit_state(&app, json!({ "phase": "idle" }));
    let _ = app.emit("recording-finished", payload);
    if quit {
        app.exit(0);
    }
}

#[tauri::command]
pub fn start_recording(
    app: AppHandle,
    state: State<'_, RecorderState>,
    config: RecordConfig,
) -> Result<(), String> {
    let mut active = state.active.lock().map_err(|_| "state".to_string())?;
    if active.is_some() {
        return Err("busy".to_string());
    }
    let stop = Arc::new(AtomicBool::new(false));
    let (app2, stop2) = (app.clone(), stop.clone());
    let _supervisor: JoinHandle<()> = thread::spawn(move || supervise(app2, config, stop2));
    *active = Some(Active { stop });
    Ok(())
}

#[tauri::command]
pub fn stop_recording(state: State<'_, RecorderState>) {
    if let Ok(active) = state.active.lock() {
        if let Some(a) = active.as_ref() {
            a.stop.store(true, Ordering::Relaxed);
        }
    }
}

#[tauri::command]
pub fn recording_status(state: State<'_, RecorderState>) -> Value {
    match state.last.lock() {
        Ok(v) if !v.is_null() => v.clone(),
        _ => json!({ "phase": "idle" }),
    }
}

/// Called when the window is closing. If a recording is running, ask it to finish first and
/// quit afterwards. Returns true when the close must wait.
pub fn finish_before_quit(app: &AppHandle) -> bool {
    let Some(state) = app.try_state::<RecorderState>() else {
        return false;
    };
    let Ok(active) = state.active.lock() else {
        return false;
    };
    match active.as_ref() {
        Some(a) => {
            state.quit_after.store(true, Ordering::Relaxed);
            a.stop.store(true, Ordering::Relaxed);
            true
        }
        None => false,
    }
}
