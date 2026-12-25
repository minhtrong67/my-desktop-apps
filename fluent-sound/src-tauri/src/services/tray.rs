use tauri::menu::{Menu, MenuItem, PredefinedMenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Manager};

use super::window;
use crate::state::AppState;

pub fn build(app: &AppHandle) -> tauri::Result<()> {
    let status = MenuItem::with_id(app, "status", "Audio: starting…", false, None::<&str>)?;
    let show = MenuItem::with_id(app, "show", "Show Fluent Sound", true, None::<&str>)?;
    let hide = MenuItem::with_id(app, "hide", "Hide Fluent Sound", true, None::<&str>)?;
    let routing = MenuItem::with_id(app, "routing", "Open Routing Dashboard", true, None::<&str>)?;
    let settings = MenuItem::with_id(app, "settings", "Settings", true, None::<&str>)?;
    let quit = MenuItem::with_id(app, "quit", "Quit Fluent Sound", true, None::<&str>)?;
    let sep1 = PredefinedMenuItem::separator(app)?;
    let sep2 = PredefinedMenuItem::separator(app)?;
    let menu = Menu::with_items(app, &[&status, &sep1, &show, &hide, &routing, &settings, &sep2, &quit])?;

    if let Some(state) = app.try_state::<AppState>() {
        *state.tray_status.lock().unwrap() = Some(status);
    }

    let mut builder = TrayIconBuilder::with_id("main")
        .tooltip("Fluent Sound")
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(|app, event| match event.id.as_ref() {
            "show" => window::show_main(app),
            "hide" => window::hide_main(app),
            "routing" => window::navigate(app, "routing"),
            "settings" => window::navigate(app, "settings"),
            "quit" => window::request_quit(app),
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click { button: MouseButton::Left, button_state: MouseButtonState::Up, .. } = event {
                window::show_main(tray.app_handle());
            }
        });
    if let Some(icon) = app.default_window_icon() {
        builder = builder.icon(icon.clone());
    }
    builder.build(app)?;
    Ok(())
}

pub fn set_status(app: &AppHandle, text: &str) {
    if let Some(state) = app.try_state::<AppState>() {
        if let Some(item) = state.tray_status.lock().unwrap().as_ref() {
            let _ = item.set_text(text);
        }
    }
    if let Some(tray) = app.tray_by_id("main") {
        let _ = tray.set_tooltip(Some(format!("Fluent Sound — {text}")));
    }
}
