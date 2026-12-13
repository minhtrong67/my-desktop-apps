//! Background loop: follows Windows light/dark mode and flushes pending settings.

use std::{thread, time::Duration};

use tauri::{AppHandle, Emitter, Manager};

use crate::{
    config::Theme,
    state::{apply_wallpaper, lock, save_if_dirty, AppState},
    sys,
};

pub fn spawn(app: AppHandle) {
    thread::spawn(move || {
        let mut last: Option<Theme> = None;
        loop {
            let now = sys::system_theme();
            if last != Some(now) {
                last = Some(now);
                let auto = lock(&app.state::<AppState>().config).auto_switch;
                if auto {
                    if let Err(err) = apply_wallpaper(&app, now) {
                        eprintln!("[fluent-switcher] {err}");
                    }
                }
                let _ = app.emit("theme-changed", now.as_str());
            }
            save_if_dirty(&app);
            thread::sleep(Duration::from_secs(1));
        }
    });
}
