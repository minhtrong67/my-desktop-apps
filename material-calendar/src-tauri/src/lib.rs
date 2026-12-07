use serde::{Deserialize, Serialize};
use std::{fs, path::PathBuf, sync::Mutex, time::Duration};
use tauri::{LogicalSize, Manager, State, WebviewWindow, Window, WindowEvent};

const MIN_W: f64 = 860.0;
const MIN_H: f64 = 580.0;

/// Window geometry kept on disk so it is restored before the window is shown.
#[derive(Serialize, Deserialize, Clone)]
#[serde(default)]
struct WinState {
    mode: String, // "remember" | "maximized"
    width: f64,   // logical px
    height: f64,
    maximized: bool,
}

impl Default for WinState {
    fn default() -> Self {
        Self { mode: "remember".into(), width: 1200.0, height: 800.0, maximized: false }
    }
}

struct Store {
    state: Mutex<WinState>,
    path: PathBuf,
}

fn load(path: &PathBuf) -> WinState {
    fs::read_to_string(path).ok().and_then(|s| serde_json::from_str(&s).ok()).unwrap_or_default()
}

fn persist(path: &PathBuf, st: &WinState) {
    if let Some(dir) = path.parent() {
        let _ = fs::create_dir_all(dir);
    }
    if let Ok(json) = serde_json::to_string(st) {
        let _ = fs::write(path, json);
    }
}

fn apply(win: &WebviewWindow, st: &WinState) {
    if st.mode == "maximized" {
        let _ = win.maximize();
        return;
    }
    let (mut w, mut h) = (st.width.max(MIN_W), st.height.max(MIN_H));
    if let Ok(Some(m)) = win.current_monitor() {
        let sf = m.scale_factor();
        w = w.min(m.size().width as f64 / sf);
        h = h.min(m.size().height as f64 / sf);
    }
    let _ = win.set_size(LogicalSize::new(w, h));
    let _ = win.center();
    if st.maximized {
        let _ = win.maximize();
    }
}

/// Record the current geometry; `flush` also writes it to disk.
fn track(window: &Window, flush: bool) {
    let Some(store) = window.try_state::<Store>() else { return };
    let Ok(mut st) = store.state.lock() else { return };
    if !window.is_minimized().unwrap_or(false) {
        let maximized = window.is_maximized().unwrap_or(false);
        st.maximized = maximized;
        if !maximized && !window.is_fullscreen().unwrap_or(false) {
            if let (Ok(size), Ok(sf)) = (window.inner_size(), window.scale_factor()) {
                let (w, h) = (size.width as f64 / sf, size.height as f64 / sf);
                if w >= MIN_W && h >= MIN_H {
                    st.width = w.round();
                    st.height = h.round();
                }
            }
        }
    }
    if flush {
        persist(&store.path, &st);
    }
}

#[tauri::command]
fn set_window_mode(store: State<Store>, mode: String) {
    if mode != "remember" && mode != "maximized" {
        return;
    }
    if let Ok(mut st) = store.state.lock() {
        if st.mode != mode {
            st.mode = mode;
            persist(&store.path, &st);
        }
    }
}

/// Called by the UI once the first frame is painted.
#[tauri::command]
async fn app_ready(window: WebviewWindow) {
    let _ = window.show();
}

#[cfg(windows)]
fn accent() -> Option<String> {
    use winreg::{enums::HKEY_CURRENT_USER, RegKey};
    let key = RegKey::predef(HKEY_CURRENT_USER).open_subkey("Software\\Microsoft\\Windows\\DWM").ok()?;
    let v: u32 = key.get_value("AccentColor").ok()?; // 0xAABBGGRR
    Some(format!("#{:02x}{:02x}{:02x}", v & 0xff, (v >> 8) & 0xff, (v >> 16) & 0xff))
}

#[cfg(not(windows))]
fn accent() -> Option<String> {
    None
}

/// System accent colour as `#rrggbb` (Windows). Other platforms fall back to CSS in the UI.
#[tauri::command]
fn system_accent() -> Option<String> {
    accent()
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_notification::init())
        .invoke_handler(tauri::generate_handler![set_window_mode, app_ready, system_accent])
        .setup(|app| {
            let path = app
                .path()
                .app_config_dir()
                .map(|d| d.join("window.json"))
                .unwrap_or_else(|_| std::env::temp_dir().join("material-calendar-window.json"));
            let st = load(&path);
            if let Some(win) = app.get_webview_window("main") {
                apply(&win, &st);
                // Safety net: never leave the window hidden if the UI fails to start.
                let w = win.clone();
                std::thread::spawn(move || {
                    std::thread::sleep(Duration::from_secs(6));
                    if !w.is_visible().unwrap_or(true) {
                        let _ = w.show();
                    }
                });
            }
            app.manage(Store { state: Mutex::new(st), path });
            Ok(())
        })
        .on_window_event(|window, event| {
            if window.label() != "main" {
                return;
            }
            match event {
                WindowEvent::Resized(_) => track(window, false),
                WindowEvent::CloseRequested { .. } | WindowEvent::Destroyed => track(window, true),
                _ => {}
            }
        })
        .run(tauri::generate_context!())
        .expect("error while running Material Calendar");
}
