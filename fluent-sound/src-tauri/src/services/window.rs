use std::sync::atomic::Ordering;
use std::time::Duration;

use tauri::utils::config::Color;
use tauri::window::{Effect, EffectsBuilder};
use tauri::{AppHandle, Emitter, Manager, Theme, WebviewWindow, WebviewWindowBuilder};

use crate::state::AppState;

pub const MAIN: &str = "main";

/// Hidden windows are destroyed after this delay (when "free memory when hidden" is on).
const DESTROY_AFTER: Duration = Duration::from_secs(20);

fn state(app: &AppHandle) -> Option<tauri::State<'_, AppState>> {
    app.try_state::<AppState>()
}

fn set_visible(app: &AppHandle, v: bool) {
    if let Some(s) = state(app) {
        s.visible.store(v, Ordering::Relaxed);
        if let Some(m) = s.monitor.lock().unwrap().as_ref() {
            m.wake(); // switch between fast (visible) and slow (tray) sampling immediately
        }
    }
}

/// Create the main window from tauri.conf.json if it does not exist (it starts hidden).
/// The UI calls `app_ready` after its first paint; only then is the window shown, so there is no
/// blank/white flash and Mica is already applied.
pub fn ensure_main(app: &AppHandle, show_when_ready: bool) -> tauri::Result<WebviewWindow> {
    if let Some(w) = app.get_webview_window(MAIN) {
        return Ok(w);
    }
    let cfg = app
        .config()
        .app
        .windows
        .iter()
        .find(|w| w.label == MAIN)
        .cloned()
        .ok_or_else(|| tauri::Error::WindowNotFound)?;
    let w = WebviewWindowBuilder::from_config(app, &cfg)?.build()?;
    if let Some(s) = state(app) {
        apply_theme(&w, &s.settings.get().theme);
        let mica = apply_effect(&w);
        s.window_effect.store(mica, Ordering::Relaxed);
        s.show_on_ready.store(show_when_ready, Ordering::SeqCst);
    }
    if show_when_ready {
        // Safety net: never leave the user without a window if the UI fails to report ready.
        let handle = app.clone();
        std::thread::spawn(move || {
            std::thread::sleep(Duration::from_secs(5));
            if let Some(s) = state(&handle) {
                if s.show_on_ready.swap(false, Ordering::SeqCst) {
                    show_main(&handle);
                }
            }
        });
    }
    Ok(w)
}

pub fn show_main(app: &AppHandle) {
    if let Some(s) = state(app) {
        s.hide_gen.fetch_add(1, Ordering::SeqCst);
    }
    match app.get_webview_window(MAIN) {
        Some(w) => {
            let _ = w.unminimize();
            let _ = w.show();
            let _ = w.set_focus();
        }
        None => {
            // Window was freed while hidden: build it again, shown once the UI is ready.
            // Must happen off the event-loop thread: building a WebView inside a tray/event
            // handler deadlocks on Windows (tauri-apps/wry#583).
            let handle = app.clone();
            std::thread::spawn(move || {
                let _ = ensure_main(&handle, true);
            });
            return;
        }
    }
    set_visible(app, true);
    let _ = app.emit("window://visible", true);
}

pub fn hide_main(app: &AppHandle) {
    if let Some(w) = app.get_webview_window(MAIN) {
        let _ = w.hide();
    }
    set_visible(app, false);
    let _ = app.emit("window://visible", false);

    let Some(s) = state(app) else { return };
    if !s.settings.get().free_memory_when_hidden {
        return;
    }
    let gen = s.hide_gen.fetch_add(1, Ordering::SeqCst) + 1;
    let handle = app.clone();
    std::thread::spawn(move || {
        std::thread::sleep(DESTROY_AFTER);
        let Some(s) = state(&handle) else { return };
        if s.hide_gen.load(Ordering::SeqCst) == gen && !s.visible.load(Ordering::Relaxed) {
            // The UI cannot clean up once destroyed, so make sure no capture stream stays open.
            let mic = s.mic.lock().unwrap().take();
            drop(mic);
            if let Some(w) = handle.get_webview_window(MAIN) {
                let _ = w.destroy();
            }
        }
    });
}

/// Called by the UI after its first paint (and reports any page requested while it was closed).
pub fn on_ready(app: &AppHandle) -> Option<String> {
    let s = state(app)?;
    if s.show_on_ready.swap(false, Ordering::SeqCst) {
        show_main(app);
    }
    let page = s.pending_nav.lock().unwrap().take();
    page
}

pub fn navigate(app: &AppHandle, page: &str) {
    if let Some(s) = state(app) {
        *s.pending_nav.lock().unwrap() = Some(page.to_string());
    }
    if app.get_webview_window(MAIN).is_some() {
        show_main(app);
        if let Some(s) = state(app) {
            s.pending_nav.lock().unwrap().take();
        }
        let _ = app.emit("navigate", page);
    } else {
        show_main(app); // creates the window; the page is delivered by `on_ready`
    }
}

/// Quit from the tray, asking first when "Confirm before quitting" is on.
pub fn request_quit(app: &AppHandle) {
    let confirm = state(app).map(|s| s.settings.get().confirm_quit).unwrap_or(false);
    if !confirm {
        crate::commands::settings_commands::quit(app);
    } else if app.get_webview_window(MAIN).is_some() {
        show_main(app);
        let _ = app.emit("request-quit", ());
    } else {
        // The window is being recreated: the UI picks this up in `on_ready`.
        if let Some(s) = state(app) {
            *s.pending_nav.lock().unwrap() = Some("quit".into());
        }
        show_main(app);
    }
}

/// Mica on Windows 11; returns false when the OS cannot do it (Windows 10) so the UI falls back
/// to an opaque Fluent surface.
pub fn apply_effect(window: &WebviewWindow) -> bool {
    window
        .set_effects(EffectsBuilder::new().effect(Effect::Mica).build())
        .map(|_| true)
        .unwrap_or_else(|_| {
            let _ = window.set_background_color(Some(Color(32, 32, 32, 255)));
            false
        })
}

pub fn apply_theme(window: &WebviewWindow, theme: &str) {
    let t = match theme {
        "light" => Some(Theme::Light),
        "dark" => Some(Theme::Dark),
        _ => None,
    };
    let _ = window.set_theme(t);
}
