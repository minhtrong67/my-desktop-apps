//! System tray icon and menu.
//!
//! The tray is the app's permanent home: it works with no window open, and the menu text is
//! resolved here (not in the page) for the same reason.

use std::thread;

use tauri::{
    menu::{CheckMenuItem, IsMenuItem, Menu, MenuEvent, MenuItem, PredefinedMenuItem, Submenu},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Emitter, Manager, Wry,
};

use crate::{
    config::{Config, Language},
    state::{activate_set, apply_wallpaper, lock, save_if_dirty, AppState},
    sys, window,
};

const TRAY_ID: &str = "main";

struct Texts {
    open: &'static str,
    sets: &'static str,
    apply: &'static str,
    quit: &'static str,
    default_set: &'static str,
}

fn texts(vietnamese: bool) -> Texts {
    if vietnamese {
        Texts {
            open: "Mở Fluent Switcher",
            sets: "Bộ wallpaper",
            apply: "Áp dụng wallpaper ngay",
            quit: "Thoát",
            default_set: "Bộ mặc định",
        }
    } else {
        Texts {
            open: "Open Fluent Switcher",
            sets: "Wallpaper sets",
            apply: "Apply wallpaper now",
            quit: "Quit",
            default_set: "Default set",
        }
    }
}

fn is_vietnamese(cfg: &Config) -> bool {
    match cfg.language {
        Language::Vi => true,
        Language::En => false,
        Language::System => sys::ui_language_is_vietnamese(),
    }
}

fn build_menu(app: &AppHandle) -> tauri::Result<Menu<Wry>> {
    let cfg = lock(&app.state::<AppState>().config).clone();
    let tx = texts(is_vietnamese(&cfg));

    let set_items = cfg
        .sets
        .iter()
        .map(|s| {
            CheckMenuItem::with_id(
                app,
                format!("set:{}", s.id),
                s.display_name(tx.default_set),
                true,
                s.id == cfg.active_set,
                None::<&str>,
            )
        })
        .collect::<tauri::Result<Vec<_>>>()?;
    let set_refs: Vec<&dyn IsMenuItem<Wry>> = set_items
        .iter()
        .map(|i| i as &dyn IsMenuItem<Wry>)
        .collect();

    let open = MenuItem::with_id(app, "open", tx.open, true, None::<&str>)?;
    let sets = Submenu::with_items(app, tx.sets, true, &set_refs)?;
    let apply = MenuItem::with_id(app, "apply", tx.apply, true, None::<&str>)?;
    let quit = MenuItem::with_id(app, "quit", tx.quit, true, None::<&str>)?;
    let sep_a = PredefinedMenuItem::separator(app)?;
    let sep_b = PredefinedMenuItem::separator(app)?;

    let items: [&dyn IsMenuItem<Wry>; 6] = [&open, &sep_a, &sets, &apply, &sep_b, &quit];
    Menu::with_items(app, &items)
}

pub fn setup(app: &AppHandle) -> tauri::Result<()> {
    let menu = build_menu(app)?;
    let mut builder = TrayIconBuilder::with_id(TRAY_ID)
        .tooltip("Fluent Switcher")
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(on_menu)
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                window::show_main(tray.app_handle());
            }
        });
    if let Some(icon) = app.default_window_icon() {
        builder = builder.icon(icon.clone());
    }
    builder.build(app)?;
    Ok(())
}

/// Rebuild the menu after sets or the language changed.
pub fn refresh(app: &AppHandle) {
    if let (Some(tray), Ok(menu)) = (app.tray_by_id(TRAY_ID), build_menu(app)) {
        let _ = tray.set_menu(Some(menu));
    }
}

fn on_menu(app: &AppHandle, event: MenuEvent) {
    let id = event.id().as_ref();
    match id {
        "open" => window::show_main(app),
        "apply" => {
            // Menu callbacks run on the UI thread; wallpaper calls can take a moment.
            let app = app.clone();
            thread::spawn(move || {
                if let Err(err) = apply_wallpaper(&app, sys::system_theme()) {
                    eprintln!("[fluent-switcher] {err}");
                }
            });
        }
        "quit" => {
            save_if_dirty(app);
            app.exit(0);
        }
        other => {
            if let Some(set_id) = other.strip_prefix("set:") {
                let (app, set_id) = (app.clone(), set_id.to_string());
                thread::spawn(move || {
                    if let Err(err) = activate_set(&app, &set_id) {
                        eprintln!("[fluent-switcher] {err}");
                    }
                    refresh(&app);
                    // Tell an open window to redraw.
                    let _ = app.emit("state-changed", ());
                });
            }
        }
    }
}
