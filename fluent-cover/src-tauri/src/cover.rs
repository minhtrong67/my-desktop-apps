//! Window-specific covers: pick a window, then follow it around.
use crate::{hooks, overlay, state::*, sys};
use std::time::Duration;
use tauri::{AppHandle, Manager};

/// Walks the z-order above `target`. Returns `Some(insert_after)` (0 = top) when
/// the cover is not directly above the target yet.
fn needed_z(target: isize, cover: isize, covers: &[isize]) -> Option<isize> {
    let mut p = sys::prev(target);
    loop {
        if p == 0 {
            return Some(0);
        }
        if p == cover {
            return None;
        }
        if covers.contains(&p) {
            p = sys::prev(p);
            continue;
        }
        return Some(p);
    }
}

fn show_hint(app: &AppHandle) {
    let init = r#"window.__FC__={"kind":"hint","label":"hint","primary":false};"#;
    let Ok(w) = overlay::base_window(app, "hint", init, false) else { return };
    let sf = w.scale_factor().unwrap_or(1.0);
    if let Some(h) = overlay::hwnd_of(&w) {
        sys::tune_style(h, true);
        let _ = w.set_ignore_cursor_events(true);
        let (ww, hh) = ((460.0 * sf) as i32, (56.0 * sf) as i32);
        let (mx, my, mw) = app
            .primary_monitor()
            .ok()
            .flatten()
            .map(|m| (m.position().x, m.position().y, m.size().width as i32))
            .unwrap_or((0, 0, 1920));
        sys::place(h, (mx + (mw - ww) / 2, my + (28.0 * sf) as i32, ww, hh), sys::Z::Topmost, true);
    }
}

/// Blocks until the user clicked a window, pressed Esc or 20 s passed.
pub fn begin_pick(app: &AppHandle) {
    {
        let st = app.state::<AppState>();
        let mut i = st.inner.lock().unwrap();
        if i.picking || i.veiled {
            return;
        }
        i.picking = true;
    }
    overlay::emit_state(app);
    show_hint(app);
    let rx = hooks::begin_pick();
    let res = rx.recv_timeout(Duration::from_secs(20));
    hooks::end_pick();
    if let Some(w) = app.get_webview_window("hint") {
        let _ = w.destroy();
    }
    app.state::<AppState>().inner.lock().unwrap().picking = false;
    overlay::emit_state(app);
    if let Ok(hooks::PickEvt::Click(x, y)) = res {
        let t = sys::root_window_at(x, y);
        if t != 0 && !sys::is_ours(t) && !sys::is_shell(t) {
            add(app, t);
        }
    }
}

fn add(app: &AppHandle, target: isize) {
    let (label, exists) = {
        let st = app.state::<AppState>();
        let mut i = st.inner.lock().unwrap();
        let exists = i.wins.iter().any(|w| w.target == target);
        i.seq += 1;
        (format!("win-{}", i.seq), exists)
    };
    if exists {
        return;
    }
    let s = overlay::settings(app);
    let init = format!(r#"window.__FC__={{"kind":"window","label":"{label}","primary":false}};"#);
    let Ok(w) = overlay::base_window(app, &label, &init, false) else { return };
    let Some(h) = overlay::hwnd_of(&w) else { return };
    sys::tune_style(h, true);
    let _ = w.set_ignore_cursor_events(true);
    overlay::apply_look(&w, &s);
    let b = sys::bounds(target).unwrap_or((0, 0, 400, 300));
    let z = if sys::is_topmost(target) { sys::Z::Topmost } else { sys::Z::Top };
    sys::place(h, b, z, true);
    app.state::<AppState>().inner.lock().unwrap().wins.push(WinCover { label, target, cover: h, shown: true, last: b });
    overlay::emit_state(app);
}

pub fn remove(app: &AppHandle, label: &str) {
    if let Some(w) = app.get_webview_window(label) {
        let _ = w.destroy();
    }
    app.state::<AppState>().inner.lock().unwrap().wins.retain(|w| w.label != label);
    overlay::emit_state(app);
}

pub fn start_tracker(app: AppHandle) {
    std::thread::spawn(move || loop {
        let list: Vec<(String, isize, isize, bool, sys::Rc)> = {
            let st = app.state::<AppState>();
            let i = st.inner.lock().unwrap();
            i.wins.iter().map(|w| (w.label.clone(), w.target, w.cover, w.shown, w.last)).collect()
        };
        if list.is_empty() {
            std::thread::sleep(Duration::from_millis(300));
            continue;
        }
        let covers: Vec<isize> = list.iter().map(|x| x.2).collect();
        let mut dead = Vec::new();
        for (label, target, cover, shown, last) in list {
            if !sys::is_window(target) {
                dead.push(label);
                continue;
            }
            let set = |shown: bool, last: sys::Rc| {
                let st = app.state::<AppState>();
                let mut i = st.inner.lock().unwrap();
                if let Some(w) = i.wins.iter_mut().find(|w| w.label == label) {
                    w.shown = shown;
                    w.last = last;
                }
            };
            if sys::is_minimized(target) || !sys::is_visible(target) {
                if shown {
                    sys::hide(cover);
                    set(false, last);
                }
                continue;
            }
            let Some(b) = sys::bounds(target) else { continue };
            let ord = needed_z(target, cover, &covers);
            if b != last || !shown || ord.is_some() {
                let z = match ord {
                    Some(0) if sys::is_topmost(target) => sys::Z::Topmost,
                    Some(0) => sys::Z::Top,
                    Some(q) => sys::Z::After(q),
                    None => sys::Z::Keep,
                };
                sys::place(cover, b, z, true);
                set(true, b);
            }
        }
        for l in dead {
            remove(&app, &l);
        }
        let eco = app.state::<AppState>().settings.lock().unwrap().tracking == "eco";
        std::thread::sleep(Duration::from_millis(if eco { 70 } else { 20 }));
    });
}
