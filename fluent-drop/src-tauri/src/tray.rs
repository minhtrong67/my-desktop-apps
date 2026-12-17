use crate::{shelves, state::show_main};
use tauri::{
    menu::{Menu, MenuItem, PredefinedMenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Wry,
};

fn labels(lang: &str) -> (&'static str, &'static str, &'static str) {
    if lang == "vi" {
        ("Kệ mới", "Mở thư viện", "Thoát")
    } else {
        ("New shelf", "Open library", "Quit")
    }
}

pub fn build_menu(app: &AppHandle, lang: &str) -> tauri::Result<Menu<Wry>> {
    let (new, lib, quit) = labels(lang);
    let new = MenuItem::with_id(app, "new_shelf", new, true, None::<&str>)?;
    let lib = MenuItem::with_id(app, "open_library", lib, true, None::<&str>)?;
    let sep = PredefinedMenuItem::separator(app)?;
    let quit = MenuItem::with_id(app, "quit", quit, true, None::<&str>)?;
    Menu::with_items(app, &[&new, &lib, &sep, &quit])
}

pub fn setup(app: &AppHandle) -> tauri::Result<()> {
    let menu = build_menu(app, "en")?;
    let mut builder = TrayIconBuilder::with_id("main")
        .tooltip("Fluent Drop")
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(|app, event| match event.id.as_ref() {
            "new_shelf" => shelves::open_at_cursor_bg(app),
            "open_library" => show_main(app),
            "quit" => {
                crate::winstate::save_now(app);
                app.exit(0);
            }
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                show_main(tray.app_handle());
            }
        });
    if let Some(icon) = app.default_window_icon() {
        builder = builder.icon(icon.clone());
    }
    builder.build(app)?;
    Ok(())
}
