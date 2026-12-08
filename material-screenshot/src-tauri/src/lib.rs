use serde_json::{json, Value};
use std::{
    fs,
    path::{Path, PathBuf},
    sync::{
        atomic::{AtomicBool, AtomicU64, Ordering},
        Mutex,
    },
    time::{Duration, SystemTime, UNIX_EPOCH},
};
use tauri::{ipc::InvokeBody, AppHandle, Manager, Monitor, PhysicalPosition, PhysicalSize, State, WebviewWindow, Window, WindowEvent};
use tauri_plugin_dialog::DialogExt;

/* ---------- window preferences (stored in the app config folder) ----------
 *
 * window.json keys
 *   mode       "remember" | "maximized"   (set from Settings)
 *   lw, lh     last normal size in LOGICAL pixels (so it survives DPI / monitor changes)
 *   x, y       last normal position in physical pixels (virtual desktop)
 *   maximized  whether the window was maximized when it was last closed
 */

/// Must match minWidth / minHeight in tauri.conf.json (logical pixels).
const MIN_W: f64 = 640.0;
const MIN_H: f64 = 480.0;

static PREFS_LOCK: Mutex<()> = Mutex::new(());

fn prefs_path(app: &AppHandle) -> Option<PathBuf> {
    app.path().app_config_dir().ok().map(|d| d.join("window.json"))
}

fn load_prefs(app: &AppHandle) -> Value {
    prefs_path(app)
        .and_then(|p| fs::read_to_string(p).ok())
        .and_then(|s| serde_json::from_str::<Value>(&s).ok())
        .filter(|v| v.is_object())
        .unwrap_or_else(|| json!({}))
}

/// Writes through a temp file so a crash or kill can never leave a half-written window.json.
fn store_prefs(app: &AppHandle, v: &Value) {
    if let Some(p) = prefs_path(app) {
        if let Some(dir) = p.parent() {
            let _ = fs::create_dir_all(dir);
        }
        let tmp = p.with_extension("json.tmp");
        if fs::write(&tmp, v.to_string()).is_ok() && fs::rename(&tmp, &p).is_err() {
            let _ = fs::write(&p, v.to_string());
            let _ = fs::remove_file(&tmp);
        }
    }
}

/// Read-modify-write under a lock; the file is only touched when something actually changed.
fn update_prefs(app: &AppHandle, f: impl FnOnce(&mut Value)) {
    let _guard = PREFS_LOCK.lock().unwrap_or_else(|e| e.into_inner());
    let before = load_prefs(app);
    let mut after = before.clone();
    f(&mut after);
    if after != before {
        store_prefs(app, &after);
    }
}

fn is_max_mode(prefs: &Value) -> bool {
    prefs.get("mode").and_then(Value::as_str) == Some("maximized")
}

/// "remember" (reopen at the last size and position) or "maximized" (always start maximized).
#[tauri::command]
fn set_window_mode(app: AppHandle, mode: String) {
    let m = if mode == "maximized" { "maximized" } else { "remember" };
    update_prefs(&app, |v| v["mode"] = json!(m));
}

/// Called by the frontend once colours and fonts are ready; the window is created hidden to avoid a white flash.
#[tauri::command]
fn app_ready(window: WebviewWindow) {
    let _ = window.show();
    let _ = window.set_focus();
}

/// Windows accent colour as "#rrggbb" (used by the "Automatic" theme colour).
#[tauri::command]
fn get_accent_color() -> Result<String, String> {
    #[cfg(windows)]
    {
        use winreg::{enums::HKEY_CURRENT_USER, RegKey};
        let dwm = RegKey::predef(HKEY_CURRENT_USER)
            .open_subkey("Software\\Microsoft\\Windows\\DWM")
            .map_err(|e| e.to_string())?;
        if let Ok(v) = dwm.get_value::<u32, _>("AccentColor") {
            // stored as 0xAABBGGRR
            return Ok(format!("#{:02x}{:02x}{:02x}", v & 0xFF, (v >> 8) & 0xFF, (v >> 16) & 0xFF));
        }
        let v: u32 = dwm.get_value("ColorizationColor").map_err(|e| e.to_string())?;
        // stored as 0xAARRGGBB
        Ok(format!("#{:02x}{:02x}{:02x}", (v >> 16) & 0xFF, (v >> 8) & 0xFF, v & 0xFF))
    }
    #[cfg(not(windows))]
    {
        Err("unsupported".into())
    }
}

fn monitor_contains(m: &Monitor, x: i64, y: i64) -> bool {
    let (p, s) = (m.position(), m.size());
    x >= p.x as i64 && x < p.x as i64 + s.width as i64 && y >= p.y as i64 && y < p.y as i64 + s.height as i64
}

/// Restores size, position and maximized state before the window is first shown.
fn apply_window_prefs(win: &WebviewWindow) {
    let prefs = load_prefs(win.app_handle());
    if is_max_mode(&prefs) {
        let _ = win.maximize();
        return;
    }
    if let (Some(lw), Some(lh)) = (prefs.get("lw").and_then(Value::as_f64), prefs.get("lh").and_then(Value::as_f64)) {
        let saved = prefs.get("x").and_then(Value::as_i64).zip(prefs.get("y").and_then(Value::as_i64));
        let monitors = win.available_monitors().unwrap_or_default();
        // the saved spot is only reused while its top-left corner is still on a connected monitor
        let target = saved.and_then(|(x, y)| monitors.iter().find(|m| monitor_contains(m, x + 40, y + 20)).cloned());
        let scale = target.as_ref().map(|m| m.scale_factor()).or_else(|| win.scale_factor().ok()).unwrap_or(1.0);
        let area = target.clone().or_else(|| win.current_monitor().ok().flatten()).or_else(|| win.primary_monitor().ok().flatten());
        let (mut pw, mut ph) = ((lw * scale).round(), (lh * scale).round());
        if let Some(m) = &area {
            pw = pw.min(m.size().width as f64);
            ph = ph.min(m.size().height as f64);
        }
        pw = pw.max((MIN_W * scale).round());
        ph = ph.max((MIN_H * scale).round());
        let size = PhysicalSize::new(pw as u32, ph as u32);
        match (target, saved) {
            (Some(m), Some((x, y))) => {
                let (mp, ms) = (m.position(), m.size());
                let max_x = (mp.x as i64 + ms.width as i64 - pw as i64).max(mp.x as i64);
                let max_y = (mp.y as i64 + ms.height as i64 - ph as i64).max(mp.y as i64);
                let pos = PhysicalPosition::new(x.clamp(mp.x as i64, max_x) as i32, y.clamp(mp.y as i64, max_y) as i32);
                // position first (a different DPI re-scales the window), then size, then position again
                let _ = win.set_position(pos);
                let _ = win.set_size(size);
                let _ = win.set_position(pos);
            }
            _ => {
                let _ = win.set_size(size);
                let _ = win.center();
            }
        }
    }
    if prefs.get("maximized").and_then(Value::as_bool) == Some(true) {
        let _ = win.maximize();
    }
}

/// Stores the current window state (normal bounds are kept while maximized).
fn save_window_state(window: &Window) {
    let app = window.app_handle();
    // "always maximized" never overwrites the remembered size
    if is_max_mode(&load_prefs(app)) {
        return;
    }
    if window.is_minimized().unwrap_or(false) {
        return;
    }
    let maximized = window.is_maximized().unwrap_or(false);
    let normal = if !maximized && !window.is_fullscreen().unwrap_or(false) {
        match (window.inner_size(), window.outer_position(), window.scale_factor()) {
            (Ok(s), Ok(p), Ok(f)) if f > 0.0 && s.width >= 200 && s.height >= 200 => Some((s.width as f64 / f, s.height as f64 / f, p.x, p.y)),
            _ => None,
        }
    } else {
        None
    };
    update_prefs(app, |v| {
        if let Some((w, h, x, y)) = normal {
            v["lw"] = json!(w.round());
            v["lh"] = json!(h.round());
            v["x"] = json!(x);
            v["y"] = json!(y);
        }
        v["maximized"] = json!(maximized);
    });
}

static LAST_CHANGE: AtomicU64 = AtomicU64::new(0);
static SAVER_RUNNING: AtomicBool = AtomicBool::new(false);

fn now_ms() -> u64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_millis() as u64).unwrap_or(0)
}

/// Debounced save while the user drags or resizes: one background thread, never one per event.
fn schedule_save(window: &Window) {
    LAST_CHANGE.store(now_ms(), Ordering::SeqCst);
    if SAVER_RUNNING.swap(true, Ordering::SeqCst) {
        return;
    }
    let w = window.clone();
    std::thread::spawn(move || loop {
        std::thread::sleep(Duration::from_millis(300));
        if now_ms().saturating_sub(LAST_CHANGE.load(Ordering::SeqCst)) >= 600 {
            save_window_state(&w);
            SAVER_RUNNING.store(false, Ordering::SeqCst);
            break;
        }
    });
}

/* ---------- image commands ---------- */

const IMAGE_EXTS: [&str; 6] = ["png", "jpg", "jpeg", "gif", "webp", "bmp"];

fn is_image(path: &str) -> bool {
    let ext = Path::new(path).extension().and_then(|e| e.to_str()).unwrap_or("").to_lowercase();
    IMAGE_EXTS.contains(&ext.as_str())
}

/// Image path passed on the command line / by "Open with" (consumed once by the frontend).
struct LaunchFile(Option<String>);

#[tauri::command]
fn get_launch_file(state: State<LaunchFile>) -> Option<String> {
    state.0.clone()
}

/// Reads an image chosen by the user and returns the raw bytes (binary IPC, no base64 overhead).
#[tauri::command]
async fn read_image(path: String) -> Result<tauri::ipc::Response, String> {
    if !is_image(&path) {
        return Err("unsupported".into());
    }
    let len = fs::metadata(&path).map_err(|e| e.to_string())?.len();
    if len > 120_000_000 {
        return Err("too large".into());
    }
    let bytes = fs::read(&path).map_err(|e| e.to_string())?;
    Ok(tauri::ipc::Response::new(bytes))
}

/// Windows "Downloads" folder (used as the default save location).
#[tauri::command]
fn get_download_dir(app: AppHandle) -> String {
    app.path().download_dir().map(|p| p.to_string_lossy().to_string()).unwrap_or_default()
}

fn unique_path(dir: &Path, name: &str) -> PathBuf {
    let first = dir.join(name);
    if !first.exists() {
        return first;
    }
    let p = Path::new(name);
    let stem = p.file_stem().and_then(|s| s.to_str()).unwrap_or("image");
    let ext = p.extension().and_then(|s| s.to_str()).unwrap_or("png");
    for i in 1..10_000 {
        let c = dir.join(format!("{stem} ({i}).{ext}"));
        if !c.exists() {
            return c;
        }
    }
    first
}

/// Minimal percent-decoder for the header values sent by the frontend (names / paths may be non-ASCII).
fn pct_decode(s: &str) -> String {
    let b = s.as_bytes();
    let mut out = Vec::with_capacity(b.len());
    let mut i = 0;
    while i < b.len() {
        if b[i] == b'%' && i + 2 < b.len() {
            if let Some(v) = s.get(i + 1..i + 3).and_then(|h| u8::from_str_radix(h, 16).ok()) {
                out.push(v);
                i += 3;
                continue;
            }
        }
        out.push(b[i]);
        i += 1;
    }
    String::from_utf8_lossy(&out).to_string()
}

/// Saves an image sent as raw bytes (binary IPC). Headers (percent-encoded): x-name, x-dir, x-ask ("1" = ask).
/// Without `ask` the file is written straight into the chosen folder (default: Downloads) and never overwrites;
/// with `ask` a native save dialog opens. Returns the saved path, or None when the dialog was cancelled.
#[tauri::command]
async fn save_image(app: AppHandle, request: tauri::ipc::Request<'_>) -> Result<Option<String>, String> {
    let InvokeBody::Raw(bytes) = request.body() else {
        return Err("expected raw bytes".into());
    };
    let header = |k: &str| request.headers().get(k).and_then(|v| v.to_str().ok()).map(pct_decode).unwrap_or_default();
    let name = {
        let n = header("x-name");
        if n.is_empty() { "image.png".to_string() } else { n.replace(['/', '\\', ':', '*', '?', '"', '<', '>', '|'], "_") }
    };
    let dir = header("x-dir");
    let ask = header("x-ask") == "1";
    let folder = Some(dir)
        .filter(|d| !d.is_empty())
        .map(PathBuf::from)
        .filter(|p| p.is_dir() || fs::create_dir_all(p).is_ok())
        .or_else(|| app.path().download_dir().ok());
    let target = if ask {
        let ext = name.rsplit('.').next().unwrap_or("png").to_string();
        let mut dlg = app.dialog().file().set_file_name(&name).add_filter(ext.to_uppercase(), &[ext.as_str()]);
        if let Some(f) = &folder {
            dlg = dlg.set_directory(f);
        }
        let Some(fp) = dlg.blocking_save_file() else { return Ok(None) };
        fp.into_path().map_err(|e| e.to_string())?
    } else {
        let f = folder.ok_or("no save folder")?;
        fs::create_dir_all(&f).map_err(|e| e.to_string())?;
        unique_path(&f, &name)
    };
    fs::write(&target, bytes).map_err(|e| e.to_string())?;
    Ok(Some(target.to_string_lossy().to_string()))
}

/// Captures the monitor under the mouse cursor. The window is hidden first (and shown again afterwards).
/// Reply layout: width (u32 LE) + height (u32 LE) + RGBA pixels.
#[tauri::command]
async fn capture_screen(window: WebviewWindow, delay_ms: u64) -> Result<tauri::ipc::Response, String> {
    let win = window.clone();
    let job = tauri::async_runtime::spawn_blocking(move || -> Result<Vec<u8>, String> {
        let _ = win.hide();
        std::thread::sleep(Duration::from_millis(350 + delay_ms.min(10_000)));
        let result = (|| -> Result<Vec<u8>, String> {
            let by_cursor = win
                .cursor_position()
                .ok()
                .and_then(|p| xcap::Monitor::from_point(p.x as i32, p.y as i32).ok());
            let monitor = match by_cursor {
                Some(m) => m,
                None => {
                    let all = xcap::Monitor::all().map_err(|e| e.to_string())?;
                    let primary = all.iter().position(|m| m.is_primary().unwrap_or(false)).unwrap_or(0);
                    all.into_iter().nth(primary).ok_or("no monitor")?
                }
            };
            let img = monitor.capture_image().map_err(|e| e.to_string())?;
            let (w, h) = (img.width(), img.height());
            let raw = img.into_raw();
            let mut out = Vec::with_capacity(raw.len() + 8);
            out.extend_from_slice(&w.to_le_bytes());
            out.extend_from_slice(&h.to_le_bytes());
            out.extend_from_slice(&raw);
            Ok(out)
        })();
        let _ = win.show();
        let _ = win.set_focus();
        result
    });
    let bytes = job.await.map_err(|e| e.to_string())??;
    Ok(tauri::ipc::Response::new(bytes))
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let launch = std::env::args().skip(1).find(|a| is_image(a) && Path::new(a).is_file());
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .manage(LaunchFile(launch))
        .setup(|app| {
            if let Some(win) = app.get_webview_window("main") {
                apply_window_prefs(&win);
                // Safety net: never leave the window hidden if the frontend fails to start.
                std::thread::spawn(move || {
                    std::thread::sleep(Duration::from_millis(4000));
                    let _ = win.show();
                });
            }
            Ok(())
        })
        .on_window_event(|window, event| {
            if window.label() != "main" {
                return;
            }
            match event {
                WindowEvent::CloseRequested { .. } => save_window_state(window),
                WindowEvent::Resized(_) | WindowEvent::Moved(_) => schedule_save(window),
                _ => {}
            }
        })
        .invoke_handler(tauri::generate_handler![
            read_image,
            save_image,
            capture_screen,
            get_launch_file,
            get_download_dir,
            set_window_mode,
            get_accent_color,
            app_ready
        ])
        .run(tauri::generate_context!())
        .expect("error while running Material Screenshot");
}
