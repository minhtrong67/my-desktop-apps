use crate::{
    look, shelves,
    settings::{self, Settings},
    state::{clips_dir, current, settings_path, AppState},
    tray,
};
use serde::Serialize;
use serde_json::{json, Value};
use std::{fs, path::Path, sync::atomic::Ordering, time::UNIX_EPOCH};
use tauri::{AppHandle, Emitter, Manager, WebviewWindow};
use tauri_plugin_opener::OpenerExt;

#[tauri::command]
pub fn get_settings(app: AppHandle) -> Settings {
    current(&app)
}

#[tauri::command]
pub async fn set_settings(app: AppHandle, settings: Settings) -> Result<(), String> {
    settings::save(&settings_path(&app), &settings)?;
    if let Ok(mut s) = app.state::<AppState>().settings.write() {
        *s = settings.clone();
    }
    look::apply_all(&app, &settings);
    let _ = app.emit("settings-changed", settings);
    Ok(())
}

#[tauri::command]
pub fn get_platform_info() -> Value {
    json!({ "win11": look::is_win11() })
}

#[tauri::command]
pub fn get_accent() -> Option<String> {
    look::system_accent()
}

/// The page calls this after its first paint, so windows never flash white.
#[tauri::command]
pub fn window_ready(window: WebviewWindow) {
    let app = window.app_handle();
    if window.label() == "main" && app.state::<AppState>().start_hidden.swap(false, Ordering::SeqCst) {
        return;
    }
    let _ = window.show();
    let _ = window.set_focus();
}

#[tauri::command]
pub fn set_tray_language(app: AppHandle, lang: String) {
    if let Some(t) = app.tray_by_id("main") {
        if let Ok(menu) = tray::build_menu(&app, &lang) {
            let _ = t.set_menu(Some(menu));
        }
    }
}

#[tauri::command]
pub fn open_library(app: AppHandle) {
    crate::state::show_main(&app);
}

#[tauri::command]
pub fn quit_app(app: AppHandle) {
    crate::winstate::save_now(&app);
    app.exit(0);
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PathInfo {
    path: String,
    name: String,
    exists: bool,
    is_dir: bool,
    size: u64,
    modified: u64,
}

#[tauri::command]
pub fn stat_paths(paths: Vec<String>) -> Vec<PathInfo> {
    paths
        .into_iter()
        .map(|p| {
            let path = Path::new(&p);
            let name = path
                .file_name()
                .map(|n| n.to_string_lossy().to_string())
                .unwrap_or_else(|| p.clone());
            match fs::metadata(path) {
                Ok(m) => PathInfo {
                    path: p,
                    name,
                    exists: true,
                    is_dir: m.is_dir(),
                    size: if m.is_dir() { 0 } else { m.len() },
                    modified: m
                        .modified()
                        .ok()
                        .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
                        .map(|d| d.as_millis() as u64)
                        .unwrap_or(0),
                },
                Err(_) => PathInfo {
                    path: p,
                    name,
                    exists: false,
                    is_dir: false,
                    size: 0,
                    modified: 0,
                },
            }
        })
        .collect()
}

#[tauri::command]
pub fn open_path(app: AppHandle, path: String) -> Result<(), String> {
    if !Path::new(&path).exists() {
        return Err("not found".into());
    }
    app.opener()
        .open_path(path, None::<&str>)
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn reveal_path(app: AppHandle, path: String) -> Result<(), String> {
    app.opener().reveal_item_in_dir(path).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn open_url(app: AppHandle, url: String) -> Result<(), String> {
    let l = url.to_ascii_lowercase();
    if !(l.starts_with("http://") || l.starts_with("https://") || l.starts_with("ftp://") || l.starts_with("mailto:")) {
        return Err("unsupported link".into());
    }
    app.opener().open_url(url, None::<&str>).map_err(|e| e.to_string())
}

/// Small PNG used as the drag preview when dragging files out of a shelf.
#[tauri::command]
pub fn drag_icon(app: AppHandle) -> Result<String, String> {
    let dir = app
        .path()
        .app_cache_dir()
        .map_err(|e| e.to_string())?;
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let p = dir.join("drag-icon.png");
    if !p.exists() {
        fs::write(&p, include_bytes!("../icons/32x32.png")).map_err(|e| e.to_string())?;
    }
    Ok(p.to_string_lossy().to_string())
}

/// Stores a pasted image (raw bytes) and returns its path.
#[tauri::command]
pub fn save_clip_image(app: AppHandle, request: tauri::ipc::Request<'_>) -> Result<String, String> {
    let tauri::ipc::InvokeBody::Raw(data) = request.body() else {
        return Err("no data".into());
    };
    let ext = request
        .headers()
        .get("x-ext")
        .and_then(|v| v.to_str().ok())
        .filter(|e| !e.is_empty() && e.len() <= 5 && e.chars().all(|c| c.is_ascii_alphanumeric()))
        .unwrap_or("png")
        .to_string();
    let dir = clips_dir(&app);
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let path = dir.join(format!("image-{}.{}", uuid::Uuid::new_v4().simple(), ext));
    fs::write(&path, data).map_err(|e| e.to_string())?;
    Ok(path.to_string_lossy().to_string())
}

/// Deletes an app-owned file (pasted image). Other paths are never touched.
#[tauri::command]
pub fn delete_managed(app: AppHandle, path: String) {
    if shelves::is_clip(&app, &path) {
        let _ = fs::remove_file(path);
    }
}

/// Writes a link (.url) or a text snippet (.txt) so it can be dragged out as a file.
#[tauri::command]
pub fn export_item(app: AppHandle, kind: String, name: String, value: String) -> Result<String, String> {
    let dir = app
        .state::<AppState>()
        .data_dir
        .join("exports");
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let mut base: String = name
        .chars()
        .map(|c| if c.is_control() || "<>:\"/\\|?*".contains(c) { ' ' } else { c })
        .collect();
    base = base.split_whitespace().collect::<Vec<_>>().join(" ");
    base = base.chars().take(60).collect::<String>().trim().trim_end_matches('.').to_string();
    if base.is_empty() {
        base = if kind == "url" { "link".into() } else { "snippet".into() };
    }
    let (ext, body) = if kind == "url" {
        ("url", format!("[InternetShortcut]\r\nURL={}\r\n", value.trim()))
    } else {
        ("txt", value)
    };
    let path = dir.join(format!("{base}.{ext}"));
    fs::write(&path, body).map_err(|e| e.to_string())?;
    Ok(path.to_string_lossy().to_string())
}
