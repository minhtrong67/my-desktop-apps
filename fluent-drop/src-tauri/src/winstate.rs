//! Remember / restore the library window (size, position, maximized).
use crate::state::AppState;
use serde::{Deserialize, Serialize};
use std::{
    fs,
    path::PathBuf,
    sync::mpsc::{self, Sender},
    time::Duration,
};
use tauri::{AppHandle, Manager, PhysicalPosition, PhysicalSize, WebviewWindow};

#[derive(Serialize, Deserialize, Clone, Copy)]
struct WinState {
    x: i32,
    y: i32,
    w: u32,
    h: u32,
    maximized: bool,
}

fn path(app: &AppHandle) -> PathBuf {
    app.state::<AppState>().data_dir.join("window-state.json")
}

fn load(app: &AppHandle) -> Option<WinState> {
    serde_json::from_str(&fs::read_to_string(path(app)).ok()?).ok()
}

fn store(app: &AppHandle, st: &WinState) {
    if let Ok(text) = serde_json::to_string(st) {
        let _ = fs::write(path(app), text);
    }
}

/// At least a part of the window must be visible on some monitor.
fn on_screen(window: &WebviewWindow, st: &WinState) -> bool {
    let Ok(monitors) = window.available_monitors() else {
        return true;
    };
    monitors.iter().any(|m| {
        let (mx, my) = (m.position().x as i64, m.position().y as i64);
        let (mw, mh) = (m.size().width as i64, m.size().height as i64);
        let (wx, wy) = (st.x as i64, st.y as i64);
        let ow = (wx + st.w as i64).min(mx + mw) - wx.max(mx);
        let oh = (wy + st.h as i64).min(my + mh) - wy.max(my);
        ow >= 160 && oh >= 80
    })
}

/// Call while the window is still hidden.
pub fn restore(app: &AppHandle, window: &WebviewWindow, mode: &str) {
    if mode == "maximized" {
        let _ = window.maximize();
        return;
    }
    let Some(st) = load(app) else {
        let _ = window.center();
        return;
    };
    if st.w < 300 || st.h < 200 || !on_screen(window, &st) {
        let _ = window.center();
    } else {
        let _ = window.set_position(PhysicalPosition::new(st.x, st.y));
        let _ = window.set_size(PhysicalSize::new(st.w, st.h));
    }
    if st.maximized {
        let _ = window.maximize();
    }
}

pub fn save_now(app: &AppHandle) {
    let Some(w) = app.get_webview_window("main") else {
        return;
    };
    // Hidden or minimized windows report bogus bounds.
    if !w.is_visible().unwrap_or(false) || w.is_minimized().unwrap_or(false) {
        return;
    }
    let maximized = w.is_maximized().unwrap_or(false);
    let prev = load(app);
    if maximized {
        if let Some(mut st) = prev {
            st.maximized = true;
            store(app, &st);
            return;
        }
    }
    if let (Ok(p), Ok(s)) = (w.outer_position(), w.inner_size()) {
        if s.width > 0 && s.height > 0 {
            store(
                app,
                &WinState {
                    x: p.x,
                    y: p.y,
                    w: s.width,
                    h: s.height,
                    maximized,
                },
            );
        }
    }
}

/// Debounced saver: bursts of move/resize events become one write.
pub fn spawn_saver(app: AppHandle) -> Sender<()> {
    let (tx, rx) = mpsc::channel::<()>();
    std::thread::spawn(move || {
        while rx.recv().is_ok() {
            loop {
                match rx.recv_timeout(Duration::from_millis(500)) {
                    Ok(_) => continue,
                    Err(mpsc::RecvTimeoutError::Timeout) => break,
                    Err(_) => return,
                }
            }
            save_now(&app);
        }
    });
    tx
}
