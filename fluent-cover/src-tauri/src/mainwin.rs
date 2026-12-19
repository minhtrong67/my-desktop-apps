//! The settings window is created on demand and destroyed on close, so the app
//! sits in the tray with almost no memory in use.
use crate::overlay;
use tauri::{AppHandle, Manager, WebviewUrl, WebviewWindowBuilder, WindowEvent};

pub fn show(app: &AppHandle) {
    let app = app.clone();
    std::thread::spawn(move || {
        if let Some(w) = app.get_webview_window("main") {
            let _ = w.show();
            let _ = w.unminimize();
            let _ = w.set_focus();
            return;
        }
        let s = overlay::settings(&app);
        let built = WebviewWindowBuilder::new(&app, "main", WebviewUrl::App("index.html".into()))
            .title("Fluent Cover")
            .decorations(false)
            .transparent(true)
            .visible(false)
            .resizable(true)
            .inner_size(s.window.width, s.window.height)
            .min_inner_size(880.0, 600.0)
            .center()
            .build();
        let Ok(win) = built else { return };
        if s.window_startup == "maximized" || (s.window_startup == "remember" && s.window.maximized) {
            let _ = win.maximize();
        }
        let (handle, w2) = (app.clone(), win.clone());
        win.on_window_event(move |ev| {
            if let WindowEvent::CloseRequested { .. } = ev {
                let st = handle.state::<crate::state::AppState>();
                let mut s = st.settings.lock().unwrap();
                if s.window_startup == "remember" {
                    let maxed = w2.is_maximized().unwrap_or(false);
                    s.window.maximized = maxed;
                    if !maxed {
                        if let (Ok(size), Ok(sf)) = (w2.inner_size(), w2.scale_factor()) {
                            s.window.width = size.width as f64 / sf;
                            s.window.height = size.height as f64 / sf;
                        }
                    }
                    crate::settings::save(&handle, &s);
                }
            }
        });
    });
}

/// A hidden, empty webview that keeps the WebView2 runtime warm so covers appear instantly.
pub fn set_warm(app: &AppHandle, on: bool) {
    let app = app.clone();
    std::thread::spawn(move || {
        let existing = app.get_webview_window("warm");
        if on && existing.is_none() {
            let _ = WebviewWindowBuilder::new(&app, "warm", WebviewUrl::App("warm.html".into()))
                .visible(false)
                .skip_taskbar(true)
                .decorations(false)
                .focused(false)
                .inner_size(1.0, 1.0)
                .build();
        } else if !on {
            if let Some(w) = existing {
                let _ = w.destroy();
            }
        }
    });
}
