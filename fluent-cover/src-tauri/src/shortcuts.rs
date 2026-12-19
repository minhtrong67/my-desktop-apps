use crate::{overlay, settings::Shortcuts, state::*};
use std::{collections::HashMap, str::FromStr};
use tauri::{AppHandle, Manager};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, Shortcut, ShortcutState};

pub fn plugin() -> tauri::plugin::TauriPlugin<tauri::Wry> {
    tauri_plugin_global_shortcut::Builder::new()
        .with_handler(|app, shortcut, event| {
            if event.state() != ShortcutState::Pressed {
                return;
            }
            let action = app.state::<AppState>().inner.lock().unwrap().shortcut_map.get(&shortcut.id()).cloned();
            if let Some(a) = action {
                let app = app.clone();
                std::thread::spawn(move || dispatch(&app, &a));
            }
        })
        .build()
}

pub fn dispatch(app: &AppHandle, action: &str) {
    match action {
        "veil" => overlay::toggle_veil(app),
        "panic" => overlay::panic(app),
        "scene" => overlay::switch_scene(app),
        "area" => overlay::area_toggle(app),
        "window" => crate::cover::begin_pick(app),
        "open" => crate::mainwin::show(app),
        "remove" => overlay::remove_all(app),
        "quit" => {
            crate::hooks::set_protect(false);
            app.exit(0);
        }
        _ => {}
    }
}

/// (Re)registers every global shortcut and reports the ones that failed.
pub fn register_all(app: &AppHandle, sc: &Shortcuts) -> Vec<ShortcutIssue> {
    let gs = app.global_shortcut();
    let _ = gs.unregister_all();
    let mut map: HashMap<u32, String> = HashMap::new();
    let mut issues = Vec::new();
    let list = [
        ("veil", &sc.veil),
        ("panic", &sc.panic),
        ("scene", &sc.scene),
        ("area", &sc.area),
        ("window", &sc.window),
    ];
    for (action, text) in list {
        if text.trim().is_empty() {
            continue;
        }
        let issue = |m: String| ShortcutIssue { action: action.into(), message: m };
        match Shortcut::from_str(text) {
            Err(e) => issues.push(issue(e.to_string())),
            Ok(s) => {
                let id = s.id();
                if map.contains_key(&id) {
                    issues.push(issue("duplicate".into()));
                } else {
                    match gs.register(s) {
                        Ok(_) => {
                            map.insert(id, action.to_string());
                        }
                        Err(e) => issues.push(issue(e.to_string())),
                    }
                }
            }
        }
    }
    let st = app.state::<AppState>();
    let mut i = st.inner.lock().unwrap();
    i.shortcut_map = map;
    i.issues = issues.clone();
    issues
}
