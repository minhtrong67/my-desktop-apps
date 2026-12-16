//! List the screens and windows that can be recorded.

use serde::Serialize;
use std::ffi::c_void;
use windows::Win32::Foundation::HWND;
use windows::Win32::Graphics::Dwm::{DwmGetWindowAttribute, DWMWINDOWATTRIBUTE};
use windows_capture::{monitor::Monitor, window::Window};

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MonitorInfo {
    /// One-based position, used to pick the screen again when recording.
    pub index: usize,
    pub name: String,
    pub width: u32,
    pub height: u32,
    pub primary: bool,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WindowInfo {
    pub handle: i64,
    pub title: String,
    pub process: String,
    pub width: i32,
    pub height: i32,
}

#[tauri::command]
pub fn list_monitors() -> Vec<MonitorInfo> {
    let primary = Monitor::primary().ok();
    let Ok(monitors) = Monitor::enumerate() else {
        return Vec::new();
    };
    monitors
        .iter()
        .enumerate()
        .map(|(i, m)| {
            let name = m
                .name()
                .or_else(|_| m.device_name())
                .unwrap_or_else(|_| format!("Display {}", i + 1));
            MonitorInfo {
                index: i + 1,
                name,
                width: m.width().unwrap_or(0),
                height: m.height().unwrap_or(0),
                primary: primary.as_ref() == Some(m),
            }
        })
        .collect()
}

fn is_cloaked(hwnd: *mut c_void) -> bool {
    const DWMWA_CLOAKED: i32 = 14;
    let mut cloaked: u32 = 0;
    unsafe {
        DwmGetWindowAttribute(
            HWND(hwnd),
            DWMWINDOWATTRIBUTE(DWMWA_CLOAKED),
            &mut cloaked as *mut u32 as *mut c_void,
            std::mem::size_of::<u32>() as u32,
        )
        .map(|_| cloaked != 0)
        .unwrap_or(false)
    }
}

#[tauri::command]
pub fn list_windows() -> Vec<WindowInfo> {
    let Ok(windows) = Window::enumerate() else {
        return Vec::new();
    };
    let own_pid = std::process::id();
    let mut out: Vec<WindowInfo> = windows
        .iter()
        .filter_map(|w| {
            let title = w.title().ok()?.trim().to_string();
            if title.is_empty() || title == "Program Manager" {
                return None;
            }
            if w.process_id().ok()? == own_pid || is_cloaked(w.as_raw_hwnd()) {
                return None;
            }
            // Minimized windows sit far off screen.
            if w.rect().map(|r| r.left <= -30_000).unwrap_or(true) {
                return None;
            }
            let (width, height) = (w.width().ok()?, w.height().ok()?);
            if width < 64 || height < 48 {
                return None;
            }
            Some(WindowInfo {
                handle: w.as_raw_hwnd() as i64,
                title,
                process: w.process_name().unwrap_or_default(),
                width,
                height,
            })
        })
        .collect();
    out.sort_by_key(|w| w.title.to_lowercase());
    out
}
