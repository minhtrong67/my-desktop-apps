//! Settings and window-state files. Stored as JSON in the app config folder.

use serde::{Deserialize, Serialize};
use serde_json::{Map, Value};
use std::{fs, path::{Path, PathBuf}};
use tauri::{AppHandle, Manager};

#[derive(Serialize, Deserialize, Clone, Copy)]
pub struct WindowState {
    pub width: f64,
    pub height: f64,
}

pub const DEFAULT_SHORTCUT: &str = "Control+Shift+KeyR";

pub fn config_dir(app: &AppHandle) -> PathBuf {
    app.path()
        .app_config_dir()
        .unwrap_or_else(|_| std::env::temp_dir().join("fluent-recorder"))
}

fn write_atomic(path: &Path, text: &str) -> Result<(), String> {
    if let Some(dir) = path.parent() {
        fs::create_dir_all(dir).map_err(|e| e.to_string())?;
    }
    let tmp = path.with_extension("tmp");
    fs::write(&tmp, text).map_err(|e| e.to_string())?;
    fs::rename(&tmp, path).map_err(|e| e.to_string())
}

pub fn read_settings(app: &AppHandle) -> Value {
    fs::read_to_string(config_dir(app).join("settings.json"))
        .ok()
        .and_then(|s| serde_json::from_str::<Value>(&s).ok())
        .filter(|v| v.is_object())
        .unwrap_or_else(|| Value::Object(Map::new()))
}

pub fn get_bool(settings: &Value, key: &str, default: bool) -> bool {
    settings.get(key).and_then(Value::as_bool).unwrap_or(default)
}

pub fn get_str<'a>(settings: &'a Value, key: &str, default: &'a str) -> &'a str {
    settings.get(key).and_then(Value::as_str).unwrap_or(default)
}

pub fn read_window_state(app: &AppHandle) -> Option<WindowState> {
    let text = fs::read_to_string(config_dir(app).join("window.json")).ok()?;
    let state: WindowState = serde_json::from_str(&text).ok()?;
    (state.width >= 300.0 && state.height >= 300.0).then_some(state)
}

pub fn write_window_state(app: &AppHandle, state: WindowState) {
    if let Ok(text) = serde_json::to_string(&state) {
        let _ = write_atomic(&config_dir(app).join("window.json"), &text);
    }
}

/// Default folder for new recordings: Videos\Fluent Recorder.
pub fn default_output_dir(app: &AppHandle) -> PathBuf {
    app.path()
        .video_dir()
        .or_else(|_| app.path().home_dir())
        .unwrap_or_else(|_| std::env::temp_dir())
        .join("Fluent Recorder")
}

#[tauri::command]
pub fn load_settings(app: AppHandle) -> Value {
    read_settings(&app)
}

#[tauri::command]
pub fn save_settings(app: AppHandle, settings: Value) -> Result<(), String> {
    let text = serde_json::to_string_pretty(&settings).map_err(|e| e.to_string())?;
    write_atomic(&config_dir(&app).join("settings.json"), &text)
}

#[tauri::command]
pub fn get_default_output_dir(app: AppHandle) -> String {
    default_output_dir(&app).to_string_lossy().into_owned()
}
