use crate::capture;
use crate::error::{AppError, R};
use crate::ocr::{self, OcrLanguage, OcrOutput};
use crate::settings::{self, Settings};
use crate::state::AppState;
use crate::{history, shortcuts, sys, tray, wnd};
use serde::{Deserialize, Serialize};
use std::path::PathBuf;
use tauri::ipc::{InvokeBody, Request};
use tauri::{AppHandle, Emitter, Manager, State};
use tauri_plugin_autostart::ManagerExt as _;
use tauri_plugin_notification::NotificationExt as _;

// ------------------------------------------------------------------ helpers

pub fn toast(app: &AppHandle, kind: &str, message: &str) {
    let _ = app.emit("toast", serde_json::json!({ "kind": kind, "message": message }));
}

/// Windows notification, only when enabled. Never called while an overlay is open.
pub fn notify(app: &AppHandle, title: &str, body: &str) {
    if app.state::<AppState>().settings().notifications {
        let _ = app.notification().builder().title(title).body(body).show();
    }
}

fn header(req: &Request<'_>, name: &str) -> Option<String> {
    req.headers().get(name).and_then(|v| v.to_str().ok()).map(|s| s.to_string())
}

fn raw_body(req: &Request<'_>) -> R<Vec<u8>> {
    match req.body() {
        InvokeBody::Raw(b) => Ok(b.clone()),
        _ => Err(AppError::new("bad_request", "expected a binary payload")),
    }
}

pub fn pct_decode(s: &str) -> String {
    let b = s.as_bytes();
    let mut out = Vec::with_capacity(b.len());
    let mut i = 0;
    while i < b.len() {
        if b[i] == b'%' && i + 2 < b.len() {
            if let Ok(v) = u8::from_str_radix(&s[i + 1..i + 3], 16) {
                out.push(v);
                i += 3;
                continue;
            }
        }
        out.push(if b[i] == b'+' { b' ' } else { b[i] });
        i += 1;
    }
    String::from_utf8_lossy(&out).into_owned()
}

fn decode_rgba(bytes: &[u8]) -> R<(u32, u32, Vec<u8>)> {
    let img = image::load_from_memory(bytes)?.to_rgba8();
    Ok((img.width(), img.height(), img.into_raw()))
}

fn set_clipboard_rgba(w: usize, h: usize, rgba: Vec<u8>) -> R<()> {
    if rgba.len() != w * h * 4 {
        return Err(AppError::new("bad_request", "bad image size"));
    }
    arboard::Clipboard::new()?.set_image(arboard::ImageData { width: w, height: h, bytes: rgba.into() })?;
    Ok(())
}

fn set_clipboard_image(bytes: &[u8]) -> R<()> {
    let (w, h, rgba) = decode_rgba(bytes)?;
    let mut cb = arboard::Clipboard::new()?;
    cb.set_image(arboard::ImageData { width: w as usize, height: h as usize, bytes: rgba.into() })?;
    Ok(())
}

fn unique_path(dir: &str, ext: &str) -> R<PathBuf> {
    std::fs::create_dir_all(dir)?;
    let stamp = chrono::Local::now().format("%Y-%m-%d %H-%M-%S");
    let mut p = PathBuf::from(dir).join(format!("Capture {stamp}.{ext}"));
    let mut n = 1;
    while p.exists() {
        p = PathBuf::from(dir).join(format!("Capture {stamp} ({n}).{ext}"));
        n += 1;
    }
    Ok(p)
}

// ------------------------------------------------------------------ settings

#[tauri::command]
pub fn get_settings(state: State<'_, AppState>) -> Settings {
    state.settings()
}

pub fn apply_settings(app: &AppHandle, old: Option<&Settings>, s: &Settings) -> R<()> {
    shortcuts::apply(&s.shortcuts).map_err(|m| AppError::new("shortcut_conflict", m))?;
    shortcuts::set_paused(s.shortcuts_paused);
    tray::set_visible(app, s.show_tray);
    tray::sync_pause(app, s.shortcuts_paused);
    if old.map(|o| o.start_with_windows) != Some(s.start_with_windows) {
        let m = app.autolaunch();
        let on = m.is_enabled().unwrap_or(false);
        if s.start_with_windows && !on {
            let _ = m.enable();
        } else if !s.start_with_windows && on {
            let _ = m.disable();
        }
    }
    Ok(())
}

#[tauri::command]
pub fn update_settings(app: AppHandle, state: State<'_, AppState>, mut settings: Settings) -> R<Settings> {
    settings.normalize(&app);
    let old = state.settings();
    apply_settings(&app, Some(&old), &settings).map_err(|e| {
        // keep the previous, valid shortcuts active
        let _ = shortcuts::apply(&old.shortcuts);
        e
    })?;
    settings::save(&app, &settings)?;
    *state.settings.write().unwrap() = settings.clone();
    tray::rebuild_labels(&app);
    wnd::refresh_idle(&app);
    let _ = app.emit("settings-changed", &settings);
    Ok(settings)
}

#[tauri::command]
pub fn reset_settings(app: AppHandle, state: State<'_, AppState>) -> R<Settings> {
    update_settings(app, state, Settings::default())
}

#[tauri::command]
pub fn set_shortcuts_paused(app: AppHandle, state: State<'_, AppState>, paused: bool) -> R<Settings> {
    let mut s = state.settings();
    s.shortcuts_paused = paused;
    update_settings(app, state, s)
}

#[tauri::command]
pub fn get_accent_color() -> Option<String> {
    sys::accent_color()
}

#[tauri::command]
pub fn get_monitors() -> Vec<capture::MonitorInfo> {
    capture::enum_monitors()
}

// ------------------------------------------------------------------ capture flow

pub fn run_shortcut(app: &AppHandle, id: &str) {
    let a = app.clone();
    match id {
        "screenshot" | "screenshot_prtsc" => {
            std::thread::spawn(move || wnd::start_capture(&a, "screenshot", false, None));
        }
        "ocr" => {
            std::thread::spawn(move || wnd::start_capture(&a, "ocr", false, Some(0)));
        }
        "color" => {
            std::thread::spawn(move || wnd::start_capture(&a, "color", false, Some(0)));
        }
        "record" => notify(app, "Fluent Capture", "Screen recording is not available in this build yet."),
        "active_window" => {
            // Windows copies the active window itself; we only confirm once it has done so.
            std::thread::spawn(move || {
                std::thread::sleep(std::time::Duration::from_millis(400));
                if arboard::Clipboard::new().and_then(|mut c| c.get_image().map(|_| ())).is_ok() {
                    notify(&a, "Fluent Capture", "Active window copied to the clipboard");
                }
            });
        }
        _ => {}
    }
}

#[tauri::command]
pub fn trigger_capture(app: AppHandle, kind: String, delay: Option<u32>) {
    std::thread::spawn(move || wnd::start_capture(&app, &kind, true, delay));
}

#[tauri::command]
pub fn overlay_loaded(state: State<'_, AppState>, label: String) {
    state.loaded.lock().unwrap().insert(label);
}

#[tauri::command]
pub fn overlay_ready(app: AppHandle, label: String, focus: bool) {
    wnd::overlay_ready(&app, &label, focus);
}

#[tauri::command]
pub fn overlay_close(app: AppHandle) {
    wnd::hide_overlays(&app);
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FinishResult {
    pub path: Option<String>,
    pub copied: bool,
}

/// Binary payload = encoded PNG/JPEG. Headers: x-action, x-format, x-px, x-py.
#[tauri::command]
pub async fn finish_capture(app: AppHandle, state: State<'_, AppState>, request: Request<'_>) -> R<FinishResult> {
    let bytes = raw_body(&request)?;
    let action = header(&request, "x-action").unwrap_or_else(|| "auto".into());
    let ext = if header(&request, "x-format").as_deref() == Some("jpeg") { "jpg" } else { "png" };
    let at = match (header(&request, "x-px"), header(&request, "x-py")) {
        (Some(x), Some(y)) => x.parse::<i32>().ok().zip(y.parse::<i32>().ok()),
        _ => None,
    };
    // Fast path: a plain copy arrives as raw RGBA (no PNG encode/decode round trip).
    if header(&request, "x-raw").is_some() {
        let w = header(&request, "x-w").and_then(|v| v.parse::<usize>().ok()).unwrap_or(0);
        let h = header(&request, "x-h").and_then(|v| v.parse::<usize>().ok()).unwrap_or(0);
        wnd::hide_overlays(&app);
        set_clipboard_rgba(w, h, bytes)?;
        notify(&app, "Fluent Capture", "Copied to clipboard");
        return Ok(FinishResult { path: None, copied: true });
    }
    let s = state.settings();
    let (mut copy, mut save, mut pin, mut editor) = (false, false, false, false);
    match action.as_str() {
        "copy" => copy = true,
        "save" => save = true,
        "pin" => pin = true,
        "editor" => editor = true,
        _ => {
            copy = s.auto_copy || !s.auto_save;
            save = s.auto_save;
        }
    }
    wnd::hide_overlays(&app); // feels instant; errors are reported by notification below
    let mut res = FinishResult { path: None, copied: false };
    if copy {
        set_clipboard_image(&bytes)?;
        res.copied = true;
    }
    if save {
        let p = unique_path(&s.save_dir, ext)?;
        std::fs::write(&p, &bytes)?;
        res.path = Some(p.to_string_lossy().into_owned());
    }
    if pin || editor {
        let dims = image::ImageReader::new(std::io::Cursor::new(&bytes)).with_guessed_format()?.into_dimensions()?;
        let id = wnd::store_doc(&app, bytes);
        if pin {
            wnd::open_pin(&app, id, dims, at);
        } else {
            wnd::open_editor(&app, id);
        }
    }
    match (res.copied, &res.path) {
        (true, Some(_)) => notify(&app, "Fluent Capture", "Copied and saved"),
        (true, None) if !pin && !editor => notify(&app, "Fluent Capture", "Copied to clipboard"),
        (false, Some(_)) => notify(&app, "Fluent Capture", "Saved"),
        _ => {}
    }
    Ok(res)
}

/// Used by the editor: Copy / Save as. Header x-action = copy | save_as (+ x-path, percent-encoded).
#[tauri::command]
pub async fn editor_output(app: AppHandle, request: Request<'_>) -> R<FinishResult> {
    let bytes = raw_body(&request)?;
    match header(&request, "x-action").as_deref() {
        Some("copy") => {
            set_clipboard_image(&bytes)?;
            notify(&app, "Fluent Capture", "Copied to clipboard");
            Ok(FinishResult { path: None, copied: true })
        }
        Some("save_as") => {
            let path = pct_decode(&header(&request, "x-path").unwrap_or_default());
            if path.is_empty() {
                return Err(AppError::new("bad_request", "missing path"));
            }
            std::fs::write(&path, &bytes)?;
            notify(&app, "Fluent Capture", "Saved");
            Ok(FinishResult { path: Some(path), copied: false })
        }
        Some("pin") => {
            let dims = image::ImageReader::new(std::io::Cursor::new(&bytes)).with_guessed_format()?.into_dimensions()?;
            let id = wnd::store_doc(&app, bytes);
            wnd::open_pin(&app, id, dims, None);
            Ok(FinishResult { path: None, copied: false })
        }
        _ => Err(AppError::new("bad_request", "unknown action")),
    }
}

// ------------------------------------------------------------------ OCR / QR / text

#[derive(Deserialize)]
pub struct Region {
    pub monitor: usize,
    pub x: i32,
    pub y: i32,
    pub w: i32,
    pub h: i32,
}

#[tauri::command]
pub async fn ocr_region(state: State<'_, AppState>, region: Region) -> R<OcrOutput> {
    let frozen = state.frozen.lock().unwrap().clone().ok_or_else(|| AppError::new("no_capture", "no active capture"))?;
    let shot = frozen.shots.get(region.monitor).ok_or_else(|| AppError::new("no_capture", "unknown monitor"))?;
    let (mw, mh) = (shot.info.w, shot.info.h);
    let x = region.x.clamp(0, mw - 1);
    let y = region.y.clamp(0, mh - 1);
    let w = region.w.min(mw - x).max(1);
    let h = region.h.min(mh - y).max(1);
    let src = shot.pixels();
    let mut crop = Vec::with_capacity((w * h * 4) as usize);
    for row in y..y + h {
        let start = ((row * mw + x) * 4) as usize;
        crop.extend_from_slice(&src[start..start + (w * 4) as usize]);
    }
    let lang = state.settings().ocr_language;
    let (cw, ch) = (w as u32, h as u32);
    tauri::async_runtime::spawn_blocking(move || {
        let qr = ocr::decode_qr(&crop, cw, ch);
        match ocr::recognize(&crop, cw, ch, &lang) {
            Ok(mut out) => {
                out.qr = qr;
                Ok(out)
            }
            Err(e) => Ok(OcrOutput { lines: vec![], qr, language: String::new(), ocr_error: Some(e.message) }),
        }
    })
    .await
    .map_err(|e| AppError::new("task", e.to_string()))?
}

#[tauri::command]
pub fn get_ocr_languages() -> R<Vec<OcrLanguage>> {
    ocr::languages()
}

#[tauri::command]
pub fn copy_text(app: AppHandle, text: String) -> R<()> {
    arboard::Clipboard::new()?.set_text(text)?;
    let _ = app;
    Ok(())
}

// ------------------------------------------------------------------ files, history, editor

#[tauri::command]
pub fn open_with_default(path: String) -> R<()> {
    sys::open_default(&path)
}

// Window-creating commands are async on purpose: a sync command runs on the main thread,
// and building a WebView window from there deadlocks on Windows.
#[tauri::command]
pub async fn open_image_file(app: AppHandle, path: String) -> R<()> {
    let bytes = std::fs::read(&path)?;
    image::ImageReader::new(std::io::Cursor::new(&bytes)).with_guessed_format()?.into_dimensions()?;
    let id = wnd::store_doc(&app, bytes);
    wnd::open_editor(&app, id);
    Ok(())
}

#[tauri::command]
pub async fn open_doc_in_editor(app: AppHandle, id: u64) {
    wnd::open_editor(&app, id);
}

#[tauri::command]
pub async fn open_editor_window(app: AppHandle) {
    wnd::open_editor(&app, 0);
}

#[tauri::command]
pub async fn show_main_window(app: AppHandle, page: Option<String>) {
    wnd::show_main(&app, page.as_deref());
}

#[tauri::command]
pub fn get_history(state: State<'_, AppState>, limit: Option<usize>) -> Vec<history::HistoryItem> {
    let s = state.settings();
    history::list(&s.save_dir, &s.recording_dir, limit.unwrap_or(500))
}

#[tauri::command]
pub fn delete_capture(path: String) -> R<()> {
    sys::recycle(&path)
}

#[tauri::command]
pub fn reveal_in_folder(path: String) {
    sys::reveal_in_folder(&path);
}

#[tauri::command]
pub fn open_folder(path: String) {
    std::fs::create_dir_all(&path).ok();
    sys::open_folder(&path);
}

#[tauri::command]
pub fn copy_file_image(path: String) -> R<()> {
    set_clipboard_image(&std::fs::read(path)?)
}

#[tauri::command]
pub fn save_copy_of(path: String, dest: String) -> R<()> {
    std::fs::copy(path, dest)?;
    Ok(())
}

fn cache_dir(app: &AppHandle) -> Option<PathBuf> {
    app.path().app_cache_dir().ok().map(|d| d.join("thumbs"))
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CacheInfo {
    pub files: usize,
    pub bytes: u64,
}

#[tauri::command]
pub fn get_cache_info(app: AppHandle) -> CacheInfo {
    let mut info = CacheInfo { files: 0, bytes: 0 };
    if let Some(rd) = cache_dir(&app).and_then(|d| std::fs::read_dir(d).ok()) {
        for e in rd.flatten() {
            if let Ok(m) = e.metadata() {
                info.files += 1;
                info.bytes += m.len();
            }
        }
    }
    info
}

#[tauri::command]
pub fn clear_cache(app: AppHandle) {
    if let Some(d) = cache_dir(&app) {
        let _ = std::fs::remove_dir_all(d);
    }
}

/// Sends every capture in the screenshot folder that this app created to the Recycle Bin.
#[tauri::command]
pub fn clear_history(state: State<'_, AppState>) -> R<usize> {
    let s = state.settings();
    let mut n = 0;
    for it in history::list(&s.save_dir, "", 5000) {
        if it.name.starts_with("Capture ") {
            sys::recycle(&it.path)?;
            n += 1;
        }
    }
    Ok(n)
}

pub fn thumb_path(app: &AppHandle, path: &str) -> Option<PathBuf> {
    use std::hash::{Hash, Hasher};
    let md = std::fs::metadata(path).ok()?;
    let mut h = std::collections::hash_map::DefaultHasher::new();
    path.hash(&mut h);
    md.len().hash(&mut h);
    md.modified().ok()?.hash(&mut h);
    Some(cache_dir(app)?.join(format!("{:016x}.jpg", h.finish())))
}

#[tauri::command]
pub fn quit_app(app: AppHandle) {
    app.exit(0);
}
