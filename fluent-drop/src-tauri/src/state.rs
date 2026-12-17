use crate::settings::Settings;
use std::{
    collections::HashMap,
    path::PathBuf,
    sync::{atomic::AtomicBool, mpsc::Sender, Mutex, RwLock},
};
use tauri::{AppHandle, Manager};

pub struct AppState {
    pub settings: RwLock<Settings>,
    pub data_dir: PathBuf,
    /// True when launched with `--hidden` (autostart): first `ready` keeps main hidden.
    pub start_hidden: AtomicBool,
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

pub fn show_main(app: &AppHandle) {
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.show();
        let _ = w.unminimize();
        let _ = w.set_focus();
    }
}
