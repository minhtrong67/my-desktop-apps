// Hide the console window in release builds on Windows.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod scan;

use std::time::Duration;
use tauri::{AppHandle, Manager, Theme, WebviewWindow};

type CmdResult<T> = Result<T, String>;

#[tauri::command]
async fn scan_ports(include_connections: bool, known_hash: Option<String>) -> CmdResult<scan::ScanResult> {
    tauri::async_runtime::spawn_blocking(move || scan::scan(include_connections, known_hash))
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
async fn kill_process(pid: u32) -> CmdResult<()> {
    tauri::async_runtime::spawn_blocking(move || scan::kill(pid))
        .await
        .map_err(|e| e.to_string())?
}

#[tauri::command]
fn is_elevated() -> bool {
    scan::is_elevated()
}

#[tauri::command]
fn relaunch_as_admin(app: AppHandle) -> CmdResult<()> {
    scan::relaunch_elevated()?;
    app.exit(0);
    Ok(())
}

#[tauri::command]
fn reveal_in_explorer(path: String) -> CmdResult<()> {
    scan::reveal(&path)
}

#[tauri::command]
fn show_window(window: WebviewWindow) {
    if !window.is_visible().unwrap_or(false) {
        let _ = window.show();
        let _ = window.set_focus();
    }
}

/// Applies the native window theme and the Mica / Acrylic / Mica Alt backdrop.
/// Returns `true` when the backdrop was applied (false on unsupported Windows versions).
#[tauri::command]
fn apply_appearance(window: WebviewWindow, theme: String, effect: String, dark: bool) -> bool {
    let _ = window.set_theme(match theme.as_str() {
        "light" => Some(Theme::Light),
        "dark" => Some(Theme::Dark),
        _ => None,
    });
    set_effect(&window, &effect, dark)
}

#[cfg(windows)]
fn set_effect(window: &WebviewWindow, effect: &str, dark: bool) -> bool {
    use window_vibrancy::{apply_acrylic, apply_mica, apply_tabbed, clear_acrylic, clear_mica, clear_tabbed};
    let _ = clear_mica(window);
    let _ = clear_acrylic(window);
    let _ = clear_tabbed(window);
    match effect {
        "mica" => apply_mica(window, Some(dark)).is_ok(),
        "mica-alt" => apply_tabbed(window, Some(dark)).is_ok(),
        "acrylic" => {
            let tint = if dark { (32, 32, 32, 150) } else { (243, 243, 243, 150) };
            apply_acrylic(window, Some(tint)).is_ok()
        }
        _ => false,
    }
}

#[cfg(not(windows))]
fn set_effect(_window: &WebviewWindow, _effect: &str, _dark: bool) -> bool {
    false
}

fn main() {
    tauri::Builder::default()
        .setup(|app| {
            // The window starts hidden and is shown once the UI has painted (no white flash).
            // This is a safety net in case the frontend fails to load.
            if let Some(w) = app.get_webview_window("main") {
                std::thread::spawn(move || {
                    std::thread::sleep(Duration::from_millis(3000));
                    if !w.is_visible().unwrap_or(true) {
                        let _ = w.show();
                    }
                });
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            scan_ports,
            kill_process,
            is_elevated,
            relaunch_as_admin,
            reveal_in_explorer,
            show_window,
            apply_appearance
        ])
        .run(tauri::generate_context!())
        .expect("error while running Fluent Port");
}
