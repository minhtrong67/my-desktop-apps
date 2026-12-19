use crate::state::AppState;
use crate::{commands, sys, wnd};
use tauri::menu::{CheckMenuItem, Menu, MenuItem, PredefinedMenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Manager};

fn is_vi(app: &AppHandle) -> bool {
    match app.state::<AppState>().settings().language.as_str() {
        "vi" => true,
        "en" => false,
        _ => sys::user_locale_is_vietnamese(),
    }
}

fn label(vi: bool, en: &'static str, vn: &'static str) -> &'static str {
    if vi {
        vn
    } else {
        en
    }
}

fn build_menu(app: &AppHandle) -> tauri::Result<Menu<tauri::Wry>> {
    let vi = is_vi(app);
    let paused = app.state::<AppState>().settings().shortcuts_paused;
    let menu = Menu::new(app)?;
    menu.append(&MenuItem::with_id(app, "open", label(vi, "Open Fluent Capture", "Mở Fluent Capture"), true, None::<&str>)?)?;
    menu.append(&PredefinedMenuItem::separator(app)?)?;
    menu.append(&MenuItem::with_id(app, "capture", label(vi, "Capture screenshot", "Chụp màn hình"), true, None::<&str>)?)?;
    menu.append(&MenuItem::with_id(app, "record", label(vi, "Record screen (coming soon)", "Quay màn hình (sắp có)"), false, None::<&str>)?)?;
    menu.append(&MenuItem::with_id(app, "ocr", label(vi, "Text extractor", "Trích xuất văn bản"), true, None::<&str>)?)?;
    menu.append(&MenuItem::with_id(app, "color", label(vi, "Color picker", "Chọn màu"), true, None::<&str>)?)?;
    menu.append(&PredefinedMenuItem::separator(app)?)?;
    menu.append(&MenuItem::with_id(app, "settings", label(vi, "Settings", "Cài đặt"), true, None::<&str>)?)?;
    menu.append(&CheckMenuItem::with_id(app, "pause", label(vi, "Pause shortcuts", "Tạm dừng phím tắt"), true, paused, None::<&str>)?)?;
    menu.append(&PredefinedMenuItem::separator(app)?)?;
    menu.append(&MenuItem::with_id(app, "quit", label(vi, "Quit", "Thoát"), true, None::<&str>)?)?;
    Ok(menu)
}

pub fn init(app: &AppHandle) -> tauri::Result<()> {
    let menu = build_menu(app)?;
    let mut b = TrayIconBuilder::with_id("main")
        .tooltip("Fluent Capture")
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(|app, ev| {
            let a = app.clone();
            match ev.id().as_ref() {
                "open" => wnd::show_main(app, None),
                "settings" => wnd::show_main(app, Some("settings")),
                "capture" => commands::run_shortcut(app, "screenshot"),
                "ocr" => commands::run_shortcut(app, "ocr"),
                "color" => commands::run_shortcut(app, "color"),
                "pause" => {
                    let st = app.state::<AppState>();
                    let paused = !st.settings().shortcuts_paused;
                    let _ = commands::set_shortcuts_paused(a.clone(), st, paused);
                }
                "quit" => app.exit(0),
                _ => {}
            }
        })
        .on_tray_icon_event(|tray, ev| {
            if let TrayIconEvent::Click { button: MouseButton::Left, button_state: MouseButtonState::Up, .. } = ev {
                wnd::show_main(tray.app_handle(), None);
            }
        });
    if let Some(icon) = app.default_window_icon() {
        b = b.icon(icon.clone());
    }
    let tray = b.build(app)?;
    tray.set_visible(app.state::<AppState>().settings().show_tray)?;
    Ok(())
}

pub fn set_visible(app: &AppHandle, v: bool) {
    if let Some(t) = app.tray_by_id("main") {
        let _ = t.set_visible(v);
    }
}

/// Rebuild the menu so the language and the pause check state follow the settings.
pub fn rebuild_labels(app: &AppHandle) {
    if let (Some(t), Ok(m)) = (app.tray_by_id("main"), build_menu(app)) {
        let _ = t.set_menu(Some(m));
    }
}

pub fn sync_pause(app: &AppHandle, _paused: bool) {
    rebuild_labels(app);
}
