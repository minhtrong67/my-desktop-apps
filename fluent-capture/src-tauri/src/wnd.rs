//! Window lifecycle: Home, per-monitor capture overlays, pins and the editor.

use crate::capture::{self, Frozen, MonitorInfo};
use crate::state::AppState;
use serde::Serialize;
use std::sync::atomic::Ordering;
use std::sync::Arc;
use std::time::{Duration, Instant};
use tauri::window::{Effect, EffectsBuilder};
use tauri::window::Color;
use tauri::{AppHandle, Emitter, Manager, PhysicalPosition, PhysicalSize, WebviewUrl, WebviewWindow, WebviewWindowBuilder};

/// Windows fades every shown window in (the "dim layer slowly appears" effect). Capture
/// overlays must appear instantly, so DWM transitions are switched off for them.
fn disable_transitions(w: &WebviewWindow) {
    use windows::Win32::Foundation::HWND;
    use windows::Win32::Graphics::Dwm::{DwmSetWindowAttribute, DWMWA_TRANSITIONS_FORCEDISABLED};
    if let Ok(h) = w.hwnd() {
        let on: i32 = 1;
        unsafe {
            let _ = DwmSetWindowAttribute(
                HWND(h.0 as *mut std::ffi::c_void),
                DWMWA_TRANSITIONS_FORCEDISABLED,
                &on as *const i32 as *const std::ffi::c_void,
                4,
            );
        }
    }
}

/// Ask WebView2 to keep a hidden page's memory low (and back to normal before it is shown).
fn set_memory_level(w: &WebviewWindow, low: bool) {
    use webview2_com::Microsoft::Web::WebView2::Win32::{
        ICoreWebView2_19, COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_LOW, COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_NORMAL,
    };
    use windows::core::Interface;
    let _ = w.with_webview(move |wv| unsafe {
        if let Ok(core) = wv.controller().CoreWebView2() {
            if let Ok(c) = core.cast::<ICoreWebView2_19>() {
                let level = if low { COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_LOW } else { COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_NORMAL };
                let _ = c.SetMemoryUsageTargetLevel(level);
            }
        }
    });
}

/// Idle policy. When no capture is running: overlays keep their memory low. When additionally
/// no window of ours is open (tray only), the process also enters efficiency mode.
pub fn refresh_idle(app: &AppHandle) {
    let st = app.state::<AppState>();
    let saver = st.settings().idle_saver;
    let capturing = st.overlay_active.load(Ordering::SeqCst);
    let windows = app.webview_windows();
    let ui_open = windows.keys().any(|l| !l.starts_with("overlay-"));
    crate::sys::set_efficiency(saver && !capturing && !ui_open);
    for (label, w) in windows {
        if label.starts_with("overlay-") {
            set_memory_level(&w, saver && !capturing);
        }
    }
}

fn theme_of(s: &str) -> Option<tauri::Theme> {
    match s {
        "dark" => Some(tauri::Theme::Dark),
        "light" => Some(tauri::Theme::Light),
        _ => None,
    }
}

/// Home window. It is destroyed when closed to the tray so its WebView frees its memory.
pub fn show_main(app: &AppHandle, page: Option<&str>) {
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.unminimize();
        let _ = w.show();
        let _ = w.set_focus();
        if let Some(p) = page {
            let _ = w.emit("navigate", p);
        }
        return;
    }
    let theme = app.state::<AppState>().settings().theme;
    let url = match page {
        Some(p) => format!("index.html#page={p}"),
        None => "index.html".to_string(),
    };
    let _ = WebviewWindowBuilder::new(app, "main", WebviewUrl::App(url.into()))
        .title("Fluent Capture")
        .inner_size(1040.0, 700.0)
        .min_inner_size(820.0, 560.0)
        .center()
        .transparent(true)
        .theme(theme_of(&theme))
        .effects(EffectsBuilder::new().effect(Effect::Mica).build())
        .build();
    refresh_idle(app);
}

fn overlay_label(i: usize) -> String {
    format!("overlay-{i}")
}

/// Create (or re-create when the display layout changed) one hidden overlay per monitor.
pub fn ensure_overlays(app: &AppHandle, monitors: &[MonitorInfo]) {
    let state = app.state::<AppState>();
    let sig = capture::display_signature(monitors);
    {
        let mut cur = state.display_sig.lock().unwrap();
        if *cur != sig {
            for (label, w) in app.webview_windows() {
                if label.starts_with("overlay-") {
                    let _ = w.destroy();
                }
            }
            state.loaded.lock().unwrap().clear();
            *cur = sig;
        }
    }
    for m in monitors {
        let label = overlay_label(m.index);
        if app.get_webview_window(&label).is_some() {
            continue;
        }
        let built = WebviewWindowBuilder::new(app, &label, WebviewUrl::App("index.html".into()))
            .title("Fluent Capture overlay")
            .visible(false)
            .decorations(false)
            .resizable(false)
            .shadow(false)
            .skip_taskbar(true)
            .always_on_top(true)
            .focused(false)
            .background_color(Color(0, 0, 0, 255))
            .build();
        if let Ok(w) = built {
            disable_transitions(&w);
            let _ = w.set_position(PhysicalPosition::new(m.x, m.y));
            let _ = w.set_size(PhysicalSize::new(m.w as u32, m.h as u32));
        }
    }
    refresh_idle(app);
}

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
struct ReadyPayload {
    seq: u64,
    kind: String,
    monitor: MonitorInfo,
    settings: crate::settings::Settings,
    focus: bool,
    monitor_count: usize,
}

/// Freeze the screen and bring up the overlays. Runs on a worker thread.
pub fn start_capture(app: &AppHandle, kind: &str, from_ui: bool, delay_override: Option<u32>) {
    let state = app.state::<AppState>();
    if state.overlay_active.swap(true, Ordering::SeqCst) {
        return; // a capture is already in progress
    }
    refresh_idle(app); // leave efficiency mode and restore overlay memory before capturing
    let settings = state.settings();
    if from_ui {
        if let Some(m) = app.get_webview_window("main") {
            let _ = m.hide();
        }
        std::thread::sleep(Duration::from_millis(150));
    }
    let delay = delay_override.unwrap_or(if kind == "screenshot" { settings.delay } else { 0 });
    if delay > 0 {
        std::thread::sleep(Duration::from_secs(delay as u64));
    }

    // 1) freeze first: the image must show the screen at the moment of the trigger
    let monitors = capture::enum_monitors();
    let shots = match capture::grab_all(&monitors) {
        Ok(s) => s,
        Err(e) => {
            state.overlay_active.store(false, Ordering::SeqCst);
            crate::commands::toast(app, "error", &e);
            return;
        }
    };
    let seq = state.next_id.fetch_add(1, Ordering::SeqCst);
    *state.frozen.lock().unwrap() = Some(Arc::new(Frozen { seq, shots }));

    // 2) make sure overlays exist and have loaded their frontend
    ensure_overlays(app, &monitors);
    let wait_until = Instant::now() + Duration::from_secs(4);
    loop {
        let all = monitors.iter().all(|m| state.loaded.lock().unwrap().contains(&overlay_label(m.index)));
        if all || Instant::now() > wait_until {
            break;
        }
        std::thread::sleep(Duration::from_millis(15));
    }

    let (cx, cy) = capture::cursor_pos();
    let cur = capture::monitor_at(&monitors, cx, cy);
    for m in &monitors {
        let payload = ReadyPayload {
            seq,
            kind: kind.to_string(),
            monitor: m.clone(),
            settings: settings.clone(),
            focus: m.index == cur,
            monitor_count: monitors.len(),
        };
        let _ = app.emit_to(overlay_label(m.index), "capture-ready", payload);
    }
    // The window list (needed for window mode and edge snapping) is not on the critical
    // path: enumerate it after the overlays have been told to show.
    let windows = capture::list_windows();
    for m in &monitors {
        let _ = app.emit_to(overlay_label(m.index), "capture-windows", &windows);
    }
}

/// Called by an overlay once its frozen image is decoded: show without flicker.
pub fn overlay_ready(app: &AppHandle, label: &str, focus: bool) {
    if let Some(w) = app.get_webview_window(label) {
        let _ = w.show();
        if focus {
            let _ = w.set_focus();
        }
    }
}

pub fn hide_overlays(app: &AppHandle) {
    let state = app.state::<AppState>();
    for (label, w) in app.webview_windows() {
        if label.starts_with("overlay-") {
            let _ = w.hide();
            let _ = w.emit("capture-reset", ());
        }
    }
    *state.frozen.lock().unwrap() = None; // free the frozen screen images
    state.overlay_active.store(false, Ordering::SeqCst);
    refresh_idle(app);
}

pub fn store_doc(app: &AppHandle, bytes: Vec<u8>) -> u64 {
    let state = app.state::<AppState>();
    let id = state.next_id.fetch_add(1, Ordering::SeqCst);
    state.docs.lock().unwrap().insert(id, Arc::new(bytes));
    id
}

pub fn open_editor(app: &AppHandle, id: u64) {
    if let Some(w) = app.get_webview_window("editor") {
        let _ = w.emit("editor-load", id);
        let _ = w.unminimize();
        let _ = w.show();
        let _ = w.set_focus();
        return;
    }
    let theme = app.state::<AppState>().settings().theme;
    let url = if id == 0 { "index.html".to_string() } else { format!("index.html#doc={id}") };
    let _ = WebviewWindowBuilder::new(app, "editor", WebviewUrl::App(url.into()))
        .title("Fluent Capture - Editor")
        .inner_size(1180.0, 780.0)
        .min_inner_size(760.0, 520.0)
        .center()
        .transparent(true)
        .theme(theme_of(&theme))
        .effects(EffectsBuilder::new().effect(Effect::Mica).build())
        .build();
    refresh_idle(app);
}

/// Floating always-on-top image. `at` is a physical screen position; `size` physical pixels.
pub fn open_pin(app: &AppHandle, id: u64, size: (u32, u32), at: Option<(i32, i32)>) {
    let monitors = capture::enum_monitors();
    let (cx, cy) = at.unwrap_or_else(capture::cursor_pos);
    let mon = monitors.get(capture::monitor_at(&monitors, cx, cy)).cloned();
    let scale = mon.as_ref().map(|m| m.scale).unwrap_or(1.0);
    let (mut w, mut h) = (size.0.max(48) as f64, size.1.max(48) as f64);
    if let Some(m) = &mon {
        let f = (m.w as f64 * 0.8 / w).min(m.h as f64 * 0.8 / h).min(1.0);
        w *= f;
        h *= f;
    }
    let label = format!("pin-{id}");
    let built = WebviewWindowBuilder::new(app, &label, WebviewUrl::App(format!("index.html#pin={id}").into()))
        .title("Pinned image")
        .decorations(false)
        .transparent(true)
        .always_on_top(true)
        .skip_taskbar(true)
        .resizable(true)
        .shadow(true)
        .visible(false)
        .build();
    if let Ok(win) = built {
        let _ = win.set_size(PhysicalSize::new(w as u32, h as u32));
        let _ = win.set_position(PhysicalPosition::new(
            at.map(|a| a.0).unwrap_or((cx as f64 - w / 2.0) as i32),
            at.map(|a| a.1).unwrap_or((cy as f64 - h / 2.0) as i32),
        ));
        let _ = win.show();
        let _ = scale;
    }
    refresh_idle(app);
}
