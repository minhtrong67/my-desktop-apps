//! Full-screen veil, scene switching and area covers.
use crate::{hooks, settings::Settings, state::*, sys};
use std::sync::atomic::{AtomicBool, Ordering::Relaxed};
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter, Manager, WebviewUrl, WebviewWindow, WebviewWindowBuilder};

/// False when the OS refused to apply the acrylic blur (UI then uses an opaque tint).
pub static BLUR_OK: AtomicBool = AtomicBool::new(true);

pub fn hwnd_of(w: &WebviewWindow) -> Option<isize> {
    w.hwnd().ok().map(|h| h.0 as isize)
}

pub fn settings(app: &AppHandle) -> Settings {
    app.state::<AppState>().settings.lock().unwrap().clone()
}

pub fn snapshot(app: &AppHandle) -> StateDto {
    let st = app.state::<AppState>();
    let i = st.inner.lock().unwrap();
    StateDto {
        veiled: i.veiled,
        auto_veiled: i.auto_veiled,
        picking: i.picking,
        areas: i.areas.iter().map(|a| AreaDto { label: a.label.clone(), locked: a.locked }).collect(),
        windows: i
            .wins
            .iter()
            .map(|w| WinDto { label: w.label.clone(), title: sys::title(w.target) })
            .collect(),
    }
}

pub fn emit_state(app: &AppHandle) {
    let _ = app.emit("state://changed", snapshot(app));
}

fn rgb(hex: &str) -> (u8, u8, u8) {
    let h = hex.trim_start_matches('#');
    if h.len() == 6 {
        if let Ok(v) = u32::from_str_radix(h, 16) {
            return ((v >> 16) as u8, (v >> 8) as u8, v as u8);
        }
    }
    (24, 24, 32)
}

pub fn effective_scene(s: &Settings) -> &'static str {
    match s.scene.as_str() {
        "wallpaper" if s.wallpaper.is_some() => "wallpaper",
        "solid" => "solid",
        _ => "frost",
    }
}

pub fn apply_look(win: &WebviewWindow, s: &Settings) {
    use window_vibrancy::{apply_acrylic, clear_acrylic};
    if effective_scene(s) == "frost" {
        let (r, g, b) = rgb(&s.tint);
        let a = ((s.blur_opacity.min(100) as f32 / 100.0) * 0.65 * 255.0) as u8;
        BLUR_OK.store(apply_acrylic(win, Some((r, g, b, a.max(8)))).is_ok(), Relaxed);
    } else {
        let _ = clear_acrylic(win);
    }
}

pub fn refresh_look(app: &AppHandle) {
    let s = settings(app);
    for (label, w) in app.webview_windows() {
        if label.starts_with("full-") || label.starts_with("area-") || label.starts_with("win-") {
            apply_look(&w, &s);
        }
    }
}

/// Builds a hidden transparent, frameless, always-on-top window for an overlay.
pub fn base_window(
    app: &AppHandle,
    label: &str,
    init: &str,
    resizable: bool,
) -> tauri::Result<WebviewWindow> {
    WebviewWindowBuilder::new(app, label, WebviewUrl::App("overlay.html".into()))
        .title("Fluent Cover")
        .decorations(false)
        .transparent(true)
        .always_on_top(true)
        .skip_taskbar(true)
        .resizable(resizable)
        .shadow(false)
        .visible(false)
        .focused(false)
        .inner_size(320.0, 200.0)
        .initialization_script(init)
        .build()
}

fn monitor_rects(app: &AppHandle, only_primary: bool) -> Vec<(sys::Rc, bool)> {
    let primary = app.primary_monitor().ok().flatten().map(|m| (m.position().x, m.position().y));
    let mut v: Vec<(sys::Rc, bool)> = Vec::new();
    if let Ok(ms) = app.available_monitors() {
        for m in ms {
            let (p, s) = (m.position(), m.size());
            v.push(((p.x, p.y, s.width as i32, s.height as i32), primary == Some((p.x, p.y))));
        }
    }
    if v.is_empty() {
        return v;
    }
    if !v.iter().any(|x| x.1) {
        v[0].1 = true;
    }
    if only_primary {
        v.retain(|x| x.1);
    }
    v.sort_by_key(|x| !x.1);
    v
}

pub fn display_signature(app: &AppHandle) -> String {
    let s = settings(app);
    monitor_rects(app, s.monitors == "primary")
        .iter()
        .map(|(r, p)| format!("{},{},{},{},{}", r.0, r.1, r.2, r.3, p))
        .collect::<Vec<_>>()
        .join("|")
}

fn create_full(app: &AppHandle, label: &str, r: sys::Rc, primary: bool, s: &Settings, focus: bool) {
    let init = format!(r#"window.__FC__={{"kind":"full","label":"{label}","primary":{primary}}};"#);
    let Ok(w) = base_window(app, label, &init, false) else { return };
    if let Some(h) = hwnd_of(&w) {
        sys::tune_style(h, !focus);
        sys::place(h, r, sys::Z::Topmost, false);
        apply_look(&w, s);
        sys::place(h, r, sys::Z::Topmost, true);
    }
    if focus {
        let _ = w.set_focus();
    }
}

/// Make the set of full-screen windows match the connected monitors.
pub fn sync_full(app: &AppHandle) {
    let s = settings(app);
    let rects = monitor_rects(app, s.monitors == "primary");
    let sig = display_signature(app);
    let locked = {
        let st = app.state::<AppState>();
        let mut i = st.inner.lock().unwrap();
        i.display_sig = sig;
        i.primary_label = Some("full-0".into());
        s.lock_enabled && i.pin.is_some()
    };
    for (idx, (r, primary)) in rects.iter().enumerate() {
        let label = format!("full-{idx}");
        match app.get_webview_window(&label) {
            Some(w) => {
                if let Some(h) = hwnd_of(&w) {
                    sys::place(h, *r, sys::Z::Topmost, true);
                }
            }
            None => create_full(app, &label, *r, *primary, &s, locked && *primary),
        }
    }
    for (label, w) in app.webview_windows() {
        if let Some(n) = label.strip_prefix("full-") {
            if n.parse::<usize>().map_or(true, |i| i >= rects.len()) {
                let _ = w.destroy();
            }
        }
    }
}

fn close_full(app: &AppHandle) {
    for (label, w) in app.webview_windows() {
        if label.starts_with("full-") {
            let _ = w.destroy();
        }
    }
}

pub fn veil(app: &AppHandle, auto: bool) {
    {
        let st = app.state::<AppState>();
        let mut i = st.inner.lock().unwrap();
        if i.veiled {
            return;
        }
        i.veiled = true;
        i.auto_veiled = auto;
        i.prompted = false;
        i.veiled_at = Some(Instant::now());
    }
    hooks::set_protect(settings(app).block_switching);
    sync_full(app);
    emit_state(app);
}

pub fn unveil(app: &AppHandle) {
    {
        let st = app.state::<AppState>();
        let mut i = st.inner.lock().unwrap();
        if !i.veiled {
            return;
        }
        i.veiled = false;
        i.auto_veiled = false;
    }
    hooks::set_protect(false);
    let _ = app.emit("overlay://hide", ());
    emit_state(app);
    std::thread::sleep(Duration::from_millis(190));
    let again = app.state::<AppState>().inner.lock().unwrap().veiled;
    if !again {
        close_full(app);
    }
}

pub fn prompt(app: &AppHandle) {
    let label = app.state::<AppState>().inner.lock().unwrap().primary_label.clone();
    if let Some(label) = label {
        if let Some(w) = app.get_webview_window(&label) {
            let _ = w.set_focus();
        }
        let _ = app.emit_to(label, "overlay://prompt", ());
    }
}

/// Dismiss the veil, asking for the PIN first when the privacy lock is on.
pub fn request_unveil(app: &AppHandle) {
    let locked = {
        let st = app.state::<AppState>();
        let s = st.settings.lock().unwrap();
        let i = st.inner.lock().unwrap();
        s.lock_enabled && i.pin.is_some()
    };
    if locked {
        prompt(app);
    } else {
        unveil(app);
    }
}

pub fn toggle_veil(app: &AppHandle) {
    let veiled = app.state::<AppState>().inner.lock().unwrap().veiled;
    if veiled {
        request_unveil(app);
    } else {
        veil(app, false);
    }
}

pub fn panic(app: &AppHandle) {
    veil(app, false);
}

pub fn switch_scene(app: &AppHandle) {
    let s = {
        let st = app.state::<AppState>();
        let mut s = st.settings.lock().unwrap();
        let mut order = vec!["frost"];
        if s.wallpaper.is_some() {
            order.push("wallpaper");
        }
        order.push("solid");
        let cur = order.iter().position(|x| *x == s.scene).unwrap_or(0);
        s.scene = order[(cur + 1) % order.len()].to_string();
        s.clone()
    };
    crate::settings::save(app, &s);
    refresh_look(app);
    let _ = app.emit("settings://changed", &s);
}

// ---------- area covers ----------

pub fn area_add(app: &AppHandle) {
    let s = settings(app);
    let (cx, cy) = sys::cursor_pos();
    let (w, h) = (520, 300);
    let label = {
        let st = app.state::<AppState>();
        let mut i = st.inner.lock().unwrap();
        i.seq += 1;
        format!("area-{}", i.seq)
    };
    let init = format!(r#"window.__FC__={{"kind":"area","label":"{label}","primary":false}};"#);
    let Ok(win) = base_window(app, &label, &init, true) else { return };
    let _ = win.set_min_size(Some(tauri::LogicalSize::new(120.0, 80.0)));
    if let Some(hd) = hwnd_of(&win) {
        sys::tune_style(hd, true);
        apply_look(&win, &s);
        sys::place(hd, (cx - w / 2, cy - h / 2, w, h), sys::Z::Topmost, true);
    }
    app.state::<AppState>().inner.lock().unwrap().areas.push(AreaCover { label, locked: false });
    emit_state(app);
}

pub fn area_remove(app: &AppHandle, label: &str) {
    if let Some(w) = app.get_webview_window(label) {
        let _ = w.destroy();
    }
    app.state::<AppState>().inner.lock().unwrap().areas.retain(|a| a.label != label);
    emit_state(app);
}

pub fn area_toggle(app: &AppHandle) {
    let empty = app.state::<AppState>().inner.lock().unwrap().areas.is_empty();
    if empty {
        area_add(app);
    } else {
        let labels: Vec<String> =
            app.state::<AppState>().inner.lock().unwrap().areas.iter().map(|a| a.label.clone()).collect();
        for l in labels {
            area_remove(app, &l);
        }
    }
}

pub fn area_lock(app: &AppHandle, label: &str, locked: bool) {
    if let Some(w) = app.get_webview_window(label) {
        let _ = w.set_resizable(!locked);
    }
    if let Some(a) = app.state::<AppState>().inner.lock().unwrap().areas.iter_mut().find(|a| a.label == label) {
        a.locked = locked;
    }
    emit_state(app);
}

pub fn remove_all(app: &AppHandle) {
    let (areas, wins): (Vec<String>, Vec<String>) = {
        let st = app.state::<AppState>();
        let i = st.inner.lock().unwrap();
        (i.areas.iter().map(|a| a.label.clone()).collect(), i.wins.iter().map(|w| w.label.clone()).collect())
    };
    for l in areas {
        area_remove(app, &l);
    }
    for l in wins {
        crate::cover::remove(app, &l);
    }
}
