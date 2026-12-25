use serde::Serialize;
use serde_json::Value;
use tauri::{AppHandle, Manager, State};
use tauri_plugin_autostart::ManagerExt;

use crate::audio::AudioError;
use crate::models::settings::{AppSettings, EqPreset, Preferences};
use crate::services::{updater, window};
use crate::state::AppState;

type CmdResult<T> = Result<T, AudioError>;

#[tauri::command]
pub fn get_app_settings(state: State<'_, AppState>) -> AppSettings {
    state.settings.get()
}

fn merge(base: &mut Value, patch: Value) {
    match (base, patch) {
        (Value::Object(b), Value::Object(p)) => {
            for (k, v) in p {
                merge(b.entry(k).or_insert(Value::Null), v);
            }
        }
        (b, p) => *b = p,
    }
}

fn apply_side_effects(app: &AppHandle, old: &AppSettings, new: &AppSettings) {
    if old.launch_on_startup != new.launch_on_startup {
        let launcher = app.autolaunch();
        let _ = if new.launch_on_startup { launcher.enable() } else { launcher.disable() };
    }
    if old.theme != new.theme {
        if let Some(w) = app.get_webview_window(window::MAIN) {
            window::apply_theme(&w, &new.theme);
        }
    }
    if old.session_interval_ms != new.session_interval_ms || old.background_interval_ms != new.background_interval_ms || old.session_monitoring != new.session_monitoring {
        if let Some(m) = app.state::<AppState>().monitor.lock().unwrap().as_ref() {
            m.wake();
        }
    }
}

/// Deep-merges a partial settings object, validates it and persists it.
#[tauri::command]
pub fn update_app_settings(app: AppHandle, state: State<'_, AppState>, patch: Value) -> CmdResult<AppSettings> {
    let old = state.settings.get();
    let mut value = serde_json::to_value(&old).map_err(|e| e.to_string())?;
    merge(&mut value, patch);
    let new: AppSettings = serde_json::from_value(value).map_err(|e| AudioError::new("INVALID_SETTINGS", e.to_string()))?;
    let saved = state.settings.replace(new)?;
    apply_side_effects(&app, &old, &saved);
    Ok(saved)
}

#[tauri::command]
pub fn reset_app_settings(app: AppHandle, state: State<'_, AppState>) -> CmdResult<AppSettings> {
    let old = state.settings.get();
    let saved = state.settings.replace(AppSettings::default())?;
    apply_side_effects(&app, &old, &saved);
    Ok(saved)
}

#[tauri::command]
pub fn get_preferences(state: State<'_, AppState>) -> Preferences {
    state.prefs.get()
}

#[tauri::command]
pub fn save_routing_preferences(state: State<'_, AppState>, routes: Vec<crate::models::routing::SavedRoute>) -> CmdResult<()> {
    state.prefs.update(|p| p.routes = routes).map_err(Into::into)
}

#[tauri::command]
pub fn clear_saved_routes(state: State<'_, AppState>) -> CmdResult<()> {
    state.prefs.update(|p| p.routes.clear()).map_err(Into::into)
}

#[tauri::command]
pub fn clear_device_preferences(state: State<'_, AppState>) -> CmdResult<()> {
    state
        .prefs
        .update(|p| {
            p.known_devices.clear();
            p.routes.clear();
            p.volumes.clear();
        })
        .map_err(Into::into)
}

#[tauri::command]
pub fn save_eq_preset(state: State<'_, AppState>, name: String, gains: [f32; 5]) -> CmdResult<Vec<EqPreset>> {
    let name = name.trim().to_string();
    if name.is_empty() || name.eq_ignore_ascii_case("flat") {
        return Err(AudioError::new("INVALID_NAME", "Enter a preset name (\"Flat\" is reserved)."));
    }
    state.prefs.save_preset(EqPreset { name, gains: gains.map(|g| g.clamp(-12.0, 12.0)) })?;
    Ok(state.prefs.get().eq_presets)
}

#[tauri::command]
pub fn delete_eq_preset(state: State<'_, AppState>, name: String) -> CmdResult<Vec<EqPreset>> {
    state.prefs.update(|p| {
        p.eq_presets.retain(|x| x.name != name);
        p.eq_presets.clone()
    })
    .map_err(Into::into)
}

#[derive(serde::Serialize, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
struct ExportFile {
    app: String,
    version: u32,
    settings: AppSettings,
    preferences: Preferences,
}

#[tauri::command]
pub fn export_settings(state: State<'_, AppState>, path: String) -> CmdResult<()> {
    let file = ExportFile { app: "Fluent Sound".into(), version: 1, settings: state.settings.get(), preferences: state.prefs.get() };
    crate::storage::write_json_atomic(std::path::Path::new(&path), &file).map_err(Into::into)
}

#[tauri::command]
pub fn import_settings(app: AppHandle, state: State<'_, AppState>, path: String) -> CmdResult<AppSettings> {
    let bytes = std::fs::read(&path).map_err(|e| AudioError::new("IO", e.to_string()))?;
    let file: ExportFile = serde_json::from_slice(&bytes)
        .map_err(|e| AudioError::new("INVALID_FILE", format!("Not a Fluent Sound settings file ({e}).")))?;
    let old = state.settings.get();
    let saved = state.settings.replace(file.settings)?;
    state.prefs.update(|p| *p = file.preferences)?;
    apply_side_effects(&app, &old, &saved);
    Ok(saved)
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AppInfo {
    pub name: String,
    pub version: String,
    pub window_effect: bool,
    pub data_dir: String,
}

#[tauri::command]
pub fn get_app_info(app: AppHandle, state: State<'_, AppState>) -> AppInfo {
    AppInfo {
        name: "Fluent Sound".into(),
        version: app.package_info().version.to_string(),
        window_effect: state.window_effect.load(std::sync::atomic::Ordering::Relaxed),
        data_dir: app.path().app_data_dir().map(|p| p.display().to_string()).unwrap_or_default(),
    }
}

/// Windows accent colour as `#rrggbb`.
#[tauri::command]
pub fn get_system_accent() -> Option<String> {
    use windows::UI::ViewManagement::{UIColorType, UISettings};
    let ui = UISettings::new().ok()?;
    let c = ui.GetColorValue(UIColorType::Accent).ok()?;
    Some(format!("#{:02x}{:02x}{:02x}", c.R, c.G, c.B))
}

#[tauri::command]
pub fn apply_window_theme(app: AppHandle, theme: String) {
    if let Some(w) = app.get_webview_window(window::MAIN) {
        window::apply_theme(&w, &theme);
    }
}

#[tauri::command]
pub async fn check_for_updates(app: AppHandle) -> CmdResult<updater::UpdateInfo> {
    updater::check(&app).await.map_err(Into::into)
}

#[tauri::command]
pub async fn install_update(app: AppHandle) -> CmdResult<()> {
    updater::install(&app).await.map_err(Into::into)
}

/// The UI has rendered: show the window and return a page requested from the tray, if any.
#[tauri::command]
pub fn app_ready(app: AppHandle) -> Option<String> {
    window::on_ready(&app)
}

#[tauri::command]
pub fn show_main_window(app: AppHandle) {
    window::show_main(&app);
}

#[tauri::command]
pub fn hide_main_window(app: AppHandle) {
    window::hide_main(&app);
}

#[tauri::command]
pub fn quit_app(app: AppHandle) {
    quit(&app);
}

/// Stop every background service (COM objects, capture streams, threads) and exit.
pub fn shutdown(app: &AppHandle) {
    let state = app.state::<AppState>();
    // Take first, drop after the guard is released (dropping joins the worker threads).
    let mic = state.mic.lock().unwrap().take();
    let eq = state.eq.lock().unwrap().take();
    let monitor = state.monitor.lock().unwrap().take();
    let watcher = state.watcher.lock().unwrap().take();
    drop((mic, eq, monitor, watcher));
}

pub fn quit(app: &AppHandle) {
    app.state::<AppState>().quitting.store(true, std::sync::atomic::Ordering::SeqCst);
    shutdown(app);
    app.exit(0);
}
