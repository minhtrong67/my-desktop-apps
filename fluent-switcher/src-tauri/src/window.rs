//! The main window: created on demand, destroyed when closed.
//!
//! Closing the window really destroys it, so the WebView process is released and the app idles at
//! a few MB in the tray. Opening it again builds a fresh one.

use std::{sync::atomic::Ordering, thread, time::Duration};

use tauri::{
    utils::config::WindowEffectsConfig,
    window::{Color, Effect, EffectsBuilder},
    AppHandle, Manager, PhysicalSize, WebviewUrl, WebviewWindow, WebviewWindowBuilder, Window,
    WindowEvent,
};

use crate::{
    config::{AppTheme, Config, Theme},
    state::{effective_backdrop, lock, save_if_dirty, AppState},
    sys,
};

pub const LABEL: &str = "main";
const MIN_W: f64 = 780.0;
const MIN_H: f64 = 560.0;
const DEFAULT_W: f64 = 1040.0;
const DEFAULT_H: f64 = 720.0;

/// Bring the window to the front, creating it first if it does not exist.
///
/// Safe to call from any thread, including tray and menu callbacks: on Windows a window must not be
/// created from inside those callbacks, so creation always happens on a worker thread.
pub fn show_main(app: &AppHandle) {
    if let Some(win) = app.get_webview_window(LABEL) {
        // A hidden window is still loading and shows itself when the page is ready.
        if win.is_visible().unwrap_or(false) {
            let _ = win.unminimize();
            let _ = win.set_focus();
        }
        return;
    }

    if app
        .state::<AppState>()
        .creating_window
        .swap(true, Ordering::SeqCst)
    {
        return;
    }
    let app = app.clone();
    thread::spawn(move || {
        // The previous window can still be shutting down for a moment: retry briefly.
        for _ in 0..6 {
            match create_main_window(&app) {
                Ok(_) => break,
                Err(err) => {
                    eprintln!("[fluent-switcher] cannot open window: {err}");
                    thread::sleep(Duration::from_millis(250));
                }
            }
        }
        app.state::<AppState>()
            .creating_window
            .store(false, Ordering::SeqCst);
    });
}

/// Build the main window. It starts hidden and is shown by the `ui_ready` command once the first
/// frame is drawn, so there is no white flash.
pub fn create_main_window(app: &AppHandle) -> tauri::Result<WebviewWindow> {
    let cfg = lock(&app.state::<AppState>().config).clone();
    let (width, height) = initial_size(app, &cfg);

    let win = WebviewWindowBuilder::new(app, LABEL, WebviewUrl::App("index.html".into()))
        .title("Fluent Switcher")
        .inner_size(width, height)
        .min_inner_size(MIN_W, MIN_H)
        .decorations(false) // the app draws its own title bar
        .transparent(true) // lets Mica / Acrylic show through
        .shadow(true) // rounded corners and border on Windows 11
        .visible(false)
        .center()
        .zoom_hotkeys_enabled(false)
        .build()?;

    apply_backdrop(&win, &cfg);
    if cfg.start_maximized {
        // Applied before the window is shown, so it never flashes at the wrong size.
        let _ = win.maximize();
    }

    // Safety net: never leave the user without a window if the page fails to report ready.
    let guard = win.clone();
    thread::spawn(move || {
        thread::sleep(Duration::from_secs(5));
        if !guard.is_visible().unwrap_or(true) {
            let _ = guard.show();
            let _ = guard.set_focus();
        }
    });
    Ok(win)
}

/// Saved size if enabled, never larger than the screen.
fn initial_size(app: &AppHandle, cfg: &Config) -> (f64, f64) {
    let (mut w, mut h) = match cfg.window_size {
        Some(size) if cfg.remember_size => size,
        _ => (DEFAULT_W, DEFAULT_H),
    };
    if let Ok(Some(monitor)) = app.primary_monitor() {
        let scale = monitor.scale_factor().max(0.5);
        w = w.min(monitor.size().width as f64 / scale * 0.95);
        h = h.min(monitor.size().height as f64 / scale * 0.95);
    }
    (w.max(MIN_W), h.max(MIN_H))
}

/// Current logical size of the open window, unless it is maximized or minimized.
pub fn current_size(app: &AppHandle) -> Option<(f64, f64)> {
    let win = app.get_webview_window(LABEL)?;
    if win.is_maximized().unwrap_or(false) || win.is_minimized().unwrap_or(false) {
        return None;
    }
    let size = win.inner_size().ok()?;
    let l = size.to_logical::<f64>(win.scale_factor().unwrap_or(1.0));
    (l.width >= MIN_W - 1.0 && l.height >= MIN_H - 1.0).then_some((l.width, l.height))
}

// ───────────────────────── Window material ─────────────────────────

/// Apply the colour mode and background material from `cfg` to `win`.
pub fn apply_backdrop(win: &WebviewWindow, cfg: &Config) {
    let dark = match cfg.app_theme {
        AppTheme::Dark => true,
        AppTheme::Light => false,
        AppTheme::System => sys::system_theme() == Theme::Dark,
    };
    let _ = win.set_theme(match cfg.app_theme {
        AppTheme::System => None,
        AppTheme::Light => Some(tauri::Theme::Light),
        AppTheme::Dark => Some(tauri::Theme::Dark),
    });

    // Effects stack on top of each other, so always clear before applying a new one.
    let _ = win.set_effects(None::<WindowEffectsConfig>);

    let pick = |system, light, dark_variant| match cfg.app_theme {
        AppTheme::System => system,
        AppTheme::Light => light,
        AppTheme::Dark => dark_variant,
    };
    let effect = match effective_backdrop(cfg.backdrop) {
        "mica" => Some(EffectsBuilder::new().effect(pick(
            Effect::Mica,
            Effect::MicaLight,
            Effect::MicaDark,
        ))),
        "mica_alt" => Some(EffectsBuilder::new().effect(pick(
            Effect::Tabbed,
            Effect::TabbedLight,
            Effect::TabbedDark,
        ))),
        "acrylic" => Some(
            EffectsBuilder::new()
                .effect(Effect::Acrylic)
                .color(if dark {
                    Color(30, 30, 30, 150)
                } else {
                    Color(243, 243, 243, 150)
                }),
        ),
        // Smoke is drawn by the page itself; solid needs no material.
        _ => None,
    };
    if let Some(builder) = effect {
        let _ = win.set_effects(builder.build());
    }
}

/// Re-apply theme and material to the open window after a setting changed.
pub fn sync_backdrop(app: &AppHandle) {
    if let Some(win) = app.get_webview_window(LABEL) {
        let cfg = lock(&app.state::<AppState>().config).clone();
        apply_backdrop(&win, &cfg);
    }
}

// ───────────────────────── Window events ─────────────────────────

pub fn on_event(window: &Window, event: &WindowEvent) {
    if window.label() != LABEL {
        return;
    }
    match event {
        WindowEvent::Resized(size) => remember_size(window, *size),
        WindowEvent::CloseRequested { .. } => save_if_dirty(window.app_handle()),
        _ => {}
    }
}

/// Remember the size the user dragged the window to (not maximized, not minimized).
fn remember_size(window: &Window, size: PhysicalSize<u32>) {
    if window.is_maximized().unwrap_or(false)
        || window.is_minimized().unwrap_or(false)
        || window.is_fullscreen().unwrap_or(false)
    {
        return;
    }
    let l = size.to_logical::<f64>(window.scale_factor().unwrap_or(1.0));
    if l.width < MIN_W - 1.0 || l.height < MIN_H - 1.0 {
        return;
    }
    let Some(state) = window.try_state::<AppState>() else {
        return;
    };
    let mut cfg = lock(&state.config);
    if !cfg.remember_size {
        return;
    }
    let changed = cfg
        .window_size
        .is_none_or(|(w, h)| (w - l.width).abs() > 0.5 || (h - l.height).abs() > 0.5);
    if changed {
        cfg.window_size = Some((l.width, l.height));
        state.dirty.store(true, Ordering::SeqCst);
    }
}
