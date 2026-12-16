mod appearance;
mod audio;
mod audio_math;
mod color;
mod mp4;
mod recorder;
mod settings;
mod sources;

use serde::Serialize;
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use std::time::{Instant, UNIX_EPOCH};
use tauri::{AppHandle, Emitter, Manager, WindowEvent};
use tauri_plugin_dialog::DialogExt;
use tauri_plugin_global_shortcut::{GlobalShortcutExt, ShortcutState};
use tauri_plugin_opener::OpenerExt;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct Recording {
    path: String,
    name: String,
    size: u64,
    modified_ms: u64,
    duration_secs: Option<f64>,
}

fn is_mp4(path: &Path) -> bool {
    path.extension()
        .and_then(|e| e.to_str())
        .map(|e| e.eq_ignore_ascii_case("mp4"))
        .unwrap_or(false)
}

#[tauri::command]
fn list_recordings(app: AppHandle, dir: String) -> Vec<Recording> {
    let dir = if dir.trim().is_empty() {
        settings::default_output_dir(&app)
    } else {
        PathBuf::from(dir.trim())
    };
    let Ok(entries) = std::fs::read_dir(&dir) else {
        return Vec::new();
    };
    let mut items: Vec<Recording> = entries
        .filter_map(|e| e.ok())
        .filter_map(|e| {
            let path = e.path();
            if !is_mp4(&path) {
                return None;
            }
            let meta = e.metadata().ok()?;
            let modified_ms = meta
                .modified()
                .ok()
                .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
                .map(|d| d.as_millis() as u64)
                .unwrap_or(0);
            Some(Recording {
                name: path.file_name()?.to_string_lossy().into_owned(),
                duration_secs: mp4::duration_secs(&path),
                path: path.to_string_lossy().into_owned(),
                size: meta.len(),
                modified_ms,
            })
        })
        .collect();
    items.sort_by(|a, b| b.modified_ms.cmp(&a.modified_ms));
    items
}

#[tauri::command]
fn open_file(app: AppHandle, path: String) -> Result<(), String> {
    app.opener()
        .open_path(path, None::<&str>)
        .map_err(|e| e.to_string())
}

#[tauri::command]
fn show_in_folder(app: AppHandle, path: String) -> Result<(), String> {
    app.opener().reveal_item_in_dir(path).map_err(|e| e.to_string())
}

#[tauri::command]
fn open_folder(app: AppHandle, dir: String) -> Result<(), String> {
    let dir = if dir.trim().is_empty() {
        settings::default_output_dir(&app)
    } else {
        PathBuf::from(dir.trim())
    };
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    app.opener()
        .open_path(dir.to_string_lossy().into_owned(), None::<&str>)
        .map_err(|e| e.to_string())
}

/// Folder picker (native dialog).
#[tauri::command]
async fn pick_folder(app: AppHandle, start: String) -> Option<String> {
    let mut dialog = app.dialog().file();
    if !start.trim().is_empty() && Path::new(start.trim()).exists() {
        dialog = dialog.set_directory(start.trim());
    }
    dialog
        .blocking_pick_folder()
        .and_then(|p| p.into_path().ok())
        .map(|p| p.to_string_lossy().into_owned())
}

/// Only web links are opened.
#[tauri::command]
fn open_url(app: AppHandle, url: String) -> Result<(), String> {
    if !(url.starts_with("https://") || url.starts_with("http://")) {
        return Err("bad_url".to_string());
    }
    app.opener().open_url(url, None::<&str>).map_err(|e| e.to_string())
}

#[tauri::command]
fn open_settings_folder(app: AppHandle) -> Result<(), String> {
    let dir = settings::config_dir(&app);
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    app.opener()
        .open_path(dir.to_string_lossy().into_owned(), None::<&str>)
        .map_err(|e| e.to_string())
}

/// Change the global start/stop shortcut. The old one stays if the new one is not valid.
#[tauri::command]
fn set_shortcut(app: AppHandle, shortcut: String, previous: String) -> Result<(), String> {
    let gs = app.global_shortcut();
    let _ = gs.unregister(previous.as_str());
    if let Err(e) = gs.register(shortcut.as_str()) {
        let _ = gs.register(previous.as_str());
        return Err(e.to_string());
    }
    Ok(())
}

/// Move a recording to the Recycle Bin.
#[tauri::command]
fn delete_recording(path: String) -> Result<(), String> {
    let p = PathBuf::from(&path);
    if !is_mp4(&p) {
        return Err("not_a_video".to_string());
    }
    trash::delete(&p).map_err(|e| e.to_string())
}

// ---------------------------------------------------------------------------
// Window size: remember and restore
// ---------------------------------------------------------------------------

struct SizeTracker {
    latest: Mutex<Option<settings::WindowState>>,
    last_write: Mutex<Instant>,
}

fn capture_size(window: &tauri::Window, tracker: &SizeTracker) {
    // A maximized or minimized window has a size we must not remember.
    if window.is_maximized().unwrap_or(false) || window.is_minimized().unwrap_or(false) {
        return;
    }
    let (Ok(size), Ok(scale)) = (window.inner_size(), window.scale_factor()) else {
        return;
    };
    if size.width < 300 || size.height < 300 {
        return;
    }
    if let Ok(mut latest) = tracker.latest.lock() {
        *latest = Some(settings::WindowState {
            width: size.width as f64 / scale,
            height: size.height as f64 / scale,
        });
    }
}

fn flush_size(app: &AppHandle, tracker: &SizeTracker) {
    let state = tracker.latest.lock().ok().and_then(|l| *l);
    if let Some(state) = state {
        settings::write_window_state(app, state);
    }
}

fn restore_window(app: &AppHandle) {
    let Some(window) = app.get_webview_window("main") else {
        return;
    };
    let saved = settings::read_settings(app);

    appearance::apply_saved(&window, &saved);

    if settings::get_bool(&saved, "startMaximized", false) {
        let _ = window.maximize();
    } else if settings::get_bool(&saved, "rememberSize", true) {
        if let Some(state) = settings::read_window_state(app) {
            let _ = window.set_size(tauri::LogicalSize::new(state.width, state.height));
            let _ = window.center();
        }
    }
    // The window is shown later, once the UI has drawn its first frame (see `app_ready`).
}

fn show_main(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        if !window.is_visible().unwrap_or(false) {
            let _ = window.show();
            let _ = window.set_focus();
        }
    }
}

/// The UI calls this after its first paint, so the user never sees an empty window.
#[tauri::command]
fn app_ready(app: AppHandle) {
    show_main(&app);
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(|app, _shortcut, event| {
                    if event.state == ShortcutState::Pressed {
                        let _ = app.emit("toggle-recording", ());
                    }
                })
                .build(),
        )
        .manage(recorder::RecorderState::default())
        .manage(SizeTracker {
            latest: Mutex::new(None),
            last_write: Mutex::new(Instant::now()),
        })
        .setup(|app| {
            restore_window(app.handle());
            let saved = settings::read_settings(app.handle());
            let shortcut = settings::get_str(&saved, "shortcut", settings::DEFAULT_SHORTCUT);
            // A busy shortcut must not stop the app from starting.
            let _ = app.global_shortcut().register(shortcut);
            // Safety net: if the UI never reports ready, show the window anyway.
            let handle = app.handle().clone();
            std::thread::spawn(move || {
                std::thread::sleep(std::time::Duration::from_secs(3));
                show_main(&handle);
            });
            Ok(())
        })
        .on_window_event(|window, event| {
            let app = window.app_handle();
            let Some(tracker) = app.try_state::<SizeTracker>() else {
                return;
            };
            match event {
                WindowEvent::Resized(_) => {
                    capture_size(window, &tracker);
                    // Save at most once per second while the user drags the edge.
                    let due = tracker
                        .last_write
                        .lock()
                        .map(|mut t| {
                            let due = t.elapsed().as_millis() > 1000;
                            if due {
                                *t = Instant::now();
                            }
                            due
                        })
                        .unwrap_or(false);
                    if due {
                        flush_size(app, &tracker);
                    }
                }
                WindowEvent::CloseRequested { api, .. } => {
                    capture_size(window, &tracker);
                    flush_size(app, &tracker);
                    // A recording in progress is finished first, then the app quits.
                    if recorder::finish_before_quit(app) {
                        api.prevent_close();
                        let _ = window.hide();
                    }
                }
                WindowEvent::ThemeChanged(_) => {
                    let saved = settings::read_settings(app);
                    if settings::get_str(&saved, "theme", "system") == "system" {
                        if let Some(w) = app.get_webview_window("main") {
                            appearance::apply_saved(&w, &saved);
                        }
                    }
                }
                _ => {}
            }
        })
        .invoke_handler(tauri::generate_handler![
            settings::load_settings,
            settings::save_settings,
            settings::get_default_output_dir,
            appearance::set_appearance,
            appearance::get_auto_accent,
            sources::list_monitors,
            sources::list_windows,
            audio::list_microphones,
            recorder::start_recording,
            recorder::stop_recording,
            recorder::recording_status,
            list_recordings,
            open_file,
            show_in_folder,
            open_folder,
            delete_recording,
            app_ready,
            pick_folder,
            open_url,
            open_settings_folder,
            set_shortcut,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Fluent Recorder");
}
