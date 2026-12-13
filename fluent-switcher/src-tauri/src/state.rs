//! Shared application state and the helpers every module needs.

use std::{
    path::Path,
    sync::{
        atomic::{AtomicBool, AtomicU64, Ordering},
        Mutex, MutexGuard,
    },
    time::{SystemTime, UNIX_EPOCH},
};

use serde::Serialize;
use tauri::{AppHandle, Emitter, Manager};

use crate::{
    config::{self, Backdrop, Config, Theme},
    sys,
};

pub struct AppState {
    pub config: Mutex<Config>,
    /// Settings changed in memory (window size) but not written yet.
    pub dirty: AtomicBool,
    /// When a wallpaper was last applied (ms since epoch), 0 = not yet.
    pub last_applied: AtomicU64,
    /// A window is being created right now; ignore further open requests.
    pub creating_window: AtomicBool,
}

impl AppState {
    pub fn new(config: Config) -> Self {
        Self {
            config: Mutex::new(config),
            dirty: AtomicBool::new(false),
            last_applied: AtomicU64::new(0),
            creating_window: AtomicBool::new(false),
        }
    }
}

/// Lock a mutex and keep going even if another thread panicked while holding it.
pub fn lock<T>(m: &Mutex<T>) -> MutexGuard<'_, T> {
    m.lock().unwrap_or_else(|e| e.into_inner())
}

pub fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

// ───────────────────────── Window materials ─────────────────────────

#[derive(Serialize)]
pub struct BackdropSupport {
    pub mica: bool,
    pub mica_alt: bool,
    pub acrylic: bool,
    pub smoke: bool,
}

/// Which materials this Windows build can draw (build numbers from the DWM / window-vibrancy docs).
pub fn backdrop_support() -> BackdropSupport {
    let build = sys::build_number();
    BackdropSupport {
        mica: build >= 22000,
        mica_alt: build >= 22523,
        acrylic: build >= 17763,
        smoke: build >= 17763,
    }
}

/// The material actually used: the chosen one, or the closest that works, or `solid`.
pub fn effective_backdrop(kind: Backdrop) -> &'static str {
    let s = backdrop_support();
    match kind {
        Backdrop::Mica if s.mica => "mica",
        Backdrop::MicaAlt if s.mica_alt => "mica_alt",
        Backdrop::MicaAlt if s.mica => "mica",
        Backdrop::Acrylic if s.acrylic => "acrylic",
        Backdrop::Smoke if s.smoke => "smoke",
        _ => "solid",
    }
}

// ───────────────────────── Snapshot for the UI ─────────────────────────

#[derive(Serialize)]
pub struct BackdropInfo {
    pub effective: &'static str,
    pub support: BackdropSupport,
}

/// Everything the UI needs in one object.
#[derive(Serialize)]
pub struct Snapshot {
    /// Windows' current light/dark mode.
    pub theme: Theme,
    pub config: Config,
    pub system_accent: Option<String>,
    pub wallpaper_accent: Option<String>,
    pub backdrop: BackdropInfo,
    pub last_applied_ms: u64,
    pub packaged: bool,
    pub version: &'static str,
}

pub fn snapshot(state: &AppState) -> Snapshot {
    let theme = sys::system_theme();
    let config = lock(&state.config).clone();
    Snapshot {
        theme,
        wallpaper_accent: config.wallpaper_accent(theme),
        backdrop: BackdropInfo {
            effective: effective_backdrop(config.backdrop),
            support: backdrop_support(),
        },
        config,
        system_accent: sys::system_accent(),
        last_applied_ms: state.last_applied.load(Ordering::Relaxed),
        packaged: sys::is_packaged(),
        version: env!("CARGO_PKG_VERSION"),
    }
}

// ───────────────────────── Actions shared by commands, tray and watcher ─────────────────────────

/// Set the desktop wallpaper of the active set for `theme`. Does nothing if no image is chosen.
pub fn apply_wallpaper(app: &AppHandle, theme: Theme) -> Result<(), String> {
    let state = app.state::<AppState>();
    let target = lock(&state.config).target(theme);
    let Some((path, fit)) = target else {
        return Ok(());
    };
    sys::set_wallpaper(Path::new(&path), fit)?;
    let now = now_ms();
    state.last_applied.store(now, Ordering::Relaxed);
    let _ = app.emit("wallpaper-applied", now);
    Ok(())
}

/// Make `id` the active set and apply it.
pub fn activate_set(app: &AppHandle, id: &str) -> Result<(), String> {
    let state = app.state::<AppState>();
    {
        let mut cfg = lock(&state.config);
        if !cfg.sets.iter().any(|s| s.id == id) {
            return Err("E_NO_SET".into());
        }
        cfg.active_set = id.to_string();
        config::save(app, &cfg)?;
    }
    apply_wallpaper(app, sys::system_theme())
}

/// Write pending in-memory changes to disk.
pub fn save_if_dirty(app: &AppHandle) {
    if let Some(state) = app.try_state::<AppState>() {
        if state.dirty.swap(false, Ordering::SeqCst) {
            let cfg = lock(&state.config).clone();
            let _ = config::save(app, &cfg);
        }
    }
}
