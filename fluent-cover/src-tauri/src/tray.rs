use crate::{settings::Settings, shortcuts::dispatch};
use tauri::{
    menu::{Menu, MenuBuilder, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Wry,
};

fn label(lang: &str, key: &str) -> &'static str {
    let vi = lang == "vi";
    match (key, vi) {
        ("open", false) => "Open Fluent Cover",
        ("open", true) => "Mở Fluent Cover",
        ("veil", false) => "Cover / uncover screen",
        ("veil", true) => "Che / hiện màn hình",
        ("panic", false) => "Panic veil",
        ("panic", true) => "Che khẩn cấp",
        ("scene", false) => "Switch scene",
        ("scene", true) => "Đổi cảnh nền",
        ("area", false) => "Add / remove area cover",
        ("area", true) => "Thêm / xoá vùng che",
        ("window", false) => "Cover a window…",
        ("window", true) => "Che một cửa sổ…",
        ("remove", false) => "Remove all covers",
        ("remove", true) => "Xoá mọi lớp che",
        (_, false) => "Quit",
        (_, true) => "Thoát",
    }
}

fn menu(app: &AppHandle, lang: &str) -> tauri::Result<Menu<Wry>> {
    let item = |id: &str| MenuItem::with_id(app, id, label(lang, id), true, None::<&str>);
    MenuBuilder::new(app)
        .item(&item("open")?)
        .separator()
        .item(&item("veil")?)
        .item(&item("panic")?)
        .item(&item("scene")?)
        .separator()
        .item(&item("area")?)
        .item(&item("window")?)
        .item(&item("remove")?)
        .separator()
        .item(&item("quit")?)
        .build()
}

pub fn build(app: &AppHandle, s: &Settings) -> tauri::Result<()> {
    let m = menu(app, &s.language)?;
    let mut b = TrayIconBuilder::with_id("main")
        .tooltip("Fluent Cover")
        .menu(&m)
        .show_menu_on_left_click(false)
        .on_menu_event(|app, ev| {
            let (app, id) = (app.clone(), ev.id().as_ref().to_string());
            std::thread::spawn(move || dispatch(&app, &id));
        })
        .on_tray_icon_event(|tray, ev| {
            if let TrayIconEvent::Click { button: MouseButton::Left, button_state: MouseButtonState::Up, .. } = ev {
                let app = tray.app_handle().clone();
                std::thread::spawn(move || dispatch(&app, "open"));
            }
        });
    if let Some(icon) = app.default_window_icon() {
        b = b.icon(icon.clone());
    }
    b.build(app)?;
    Ok(())
}

pub fn refresh(app: &AppHandle, lang: &str) {
    if let (Some(t), Ok(m)) = (app.tray_by_id("main"), menu(app, lang)) {
        let _ = t.set_menu(Some(m));
    }
}
