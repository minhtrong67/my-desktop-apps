use crate::settings::Settings;
use std::{
    collections::HashMap,
    path::PathBuf,
    sync::{mpsc::Sender, Mutex, RwLock},
};
use tauri::{AppHandle, Manager};

pub struct AppState {
    pub settings: RwLock<Settings>,
    pub data_dir: PathBuf,
    pub win_tx: Mutex<Option<Sender<()>>>,
    /// Last position of every shelf window (this session only).
    pub shelf_pos: Mutex<HashMap<String, (i32, i32)>>,
}

pub fn current(app: &AppHandle) -> Settings {
    app.state::<AppState>()
        .settings
        .read()
        .map(|s| s.clone())
        .unwrap_or_default()
}

pub fn settings_path(app: &AppHandle) -> PathBuf {
    app.state::<AppState>().data_dir.join("settings.json")
}

pub fn clips_dir(app: &AppHandle) -> PathBuf {
    app.state::<AppState>().data_dir.join("clips")
}

/// Shows the library window. It is destroyed while the app idles in the tray
/// (saves memory), so it is created again on demand.
pub fn show_main(app: &AppHandle) {
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.show();
        let _ = w.unminimize();
        let _ = w.set_focus();
        return;
    }
    let app = app.clone();
    std::thread::spawn(move || {
        let _ = create_main(&app);
    });
}

pub fn create_main(app: &AppHandle) -> tauri::Result<()> {
    if app.get_webview_window("main").is_some() {
        return Ok(());
    }
    let Some(cfg) = app.config().app.windows.iter().find(|w| w.label == "main") else {
        return Ok(());
    };
    let w = tauri::WebviewWindowBuilder::from_config(app, cfg)?.build()?;
    let s = current(app);
    crate::look::apply(&w, &s);
    crate::winstate::restore(app, &w, &s.window_mode);
    // Failsafe: never leave the window hidden if the page fails to load.
    std::thread::spawn(move || {
        std::thread::sleep(std::time::Duration::from_secs(4));
        if !w.is_visible().unwrap_or(true) {
            let _ = w.show();
        }
    });
    Ok(())
}
