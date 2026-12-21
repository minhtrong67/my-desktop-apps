mod commands;
pub mod components;
pub mod convert;
pub mod db;
pub mod error;
mod files;
mod formats;
pub mod models;
mod queue;
mod settings;
mod state;

use settings::Settings;
use state::AppState;
use std::collections::{HashMap, HashSet};
use std::sync::atomic::{AtomicU64, AtomicUsize};
use std::sync::{Arc, Mutex};
use tauri::utils::config::WindowEffectsConfig;
use tauri::window::{Effect, EffectsBuilder};
use tauri::{AppHandle, Manager, Theme};

/// Apply the Mica backdrop (Windows 11; harmlessly ignored elsewhere) and the native theme.
pub fn apply_window(app: &AppHandle, s: &Settings) {
    let Some(win) = app.get_webview_window("main") else { return };
    let cfg: Option<WindowEffectsConfig> = Some(EffectsBuilder::new().effect(Effect::Mica).build());
    let _ = win.set_effects(cfg);
    let theme = match s.theme.as_str() {
        "dark" => Some(Theme::Dark),
        "light" => Some(Theme::Light),
        _ => None,
    };
    let _ = win.set_theme(theme);
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_window_state::Builder::default().build())
        .setup(|app| {
            let cfg_dir = app.path().app_config_dir()?;
            let data_dir = app.path().app_data_dir()?;
            let settings_path = cfg_dir.join("settings.json");
            let db_path = data_dir.join("fluent-converter.db");
            let settings = Settings::load(&settings_path);
            let conn = db::open(&db_path).map_err(|e| e.to_string())?;
            let _ = db::prune_history(&conn, settings.history_retention_days);
            let n = settings.max_concurrent as usize;
            let state = Arc::new(AppState {
                db: Mutex::new(conn),
                settings: Mutex::new(settings.clone()),
                settings_path,
                db_path,
                resource_dir: app.path().resource_dir().ok(),
                tools_dir: app.path().app_local_data_dir()?.join("tools"),
                installs: Mutex::new(HashMap::new()),
                tasks: Mutex::new(vec![]),
                cancels: Mutex::new(HashMap::new()),
                reserved: Mutex::new(HashSet::new()),
                sem: Arc::new(tokio::sync::Semaphore::new(n)),
                limit: AtomicUsize::new(n),
                counter: AtomicU64::new(0),
            });
            app.manage(state);
            apply_window(app.handle(), &settings);
            // The window starts hidden and is shown by the frontend after its first paint (no white flash).
            // Failsafe: show it anyway if the frontend never does.
            if let Some(w) = app.get_webview_window("main") {
                std::thread::spawn(move || {
                    std::thread::sleep(std::time::Duration::from_secs(5));
                    if !w.is_visible().unwrap_or(true) {
                        let _ = w.show();
                    }
                });
            }
            if settings.start_maximized {
                if let Some(w) = app.get_webview_window("main") {
                    let _ = w.maximize();
                }
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::get_settings,
            commands::save_settings,
            commands::reset_settings,
            commands::get_capabilities,
            commands::ffmpeg_status,
            commands::office_status,
            commands::components_status,
            commands::install_component,
            commands::cancel_install,
            commands::remove_ffmpeg,
            commands::open_component_page,
            commands::inspect_files,
            commands::file_metadata,
            commands::hash_file,
            commands::dir_size,
            commands::find_duplicates,
            commands::enqueue,
            commands::list_tasks,
            commands::cancel_task,
            commands::cancel_all,
            commands::retry_tasks,
            commands::remove_finished,
            commands::clear_queue,
            commands::history_list,
            commands::history_delete,
            commands::history_clear,
            commands::history_retry,
            commands::get_stats,
            commands::presets_list,
            commands::preset_save,
            commands::preset_delete,
            commands::presets_export,
            commands::presets_import,
            commands::storage_info,
            commands::open_path,
            commands::app_dir,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Fluent Converter");
}
