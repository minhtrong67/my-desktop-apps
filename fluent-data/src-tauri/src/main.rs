#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
use std::{fs, path::Path, sync::Mutex};
use tauri::{window::Color, Theme, menu::{Menu, MenuItem}, tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent}, AppHandle, Emitter, Manager, RunEvent, WebviewWindowBuilder};
const MAX: u64 = 30 * 1024 * 1024;
#[derive(Default)]
struct Pending(Mutex<Vec<String>>);

#[tauri::command]
async fn read_text(path: String) -> Result<String, String> {
    let size = fs::metadata(&path).map_err(|e| e.to_string())?.len();
    if size > MAX { return Err("File lớn hơn 30 MB".into()); }
    fs::read_to_string(&path).map_err(|_| "Không đọc được file (cần UTF-8)".to_string())
}

#[tauri::command]
async fn write_text(path: String, content: String) -> Result<(), String> {
    // Ghi qua file tạm để không hỏng file gốc khi lỗi giữa chừng
    let tmp = format!("{path}.fdtmp");
    fs::write(&tmp, content).map_err(|e| e.to_string())?;
    fs::rename(&tmp, Path::new(&path)).map_err(|e| e.to_string())
}

#[tauri::command]
fn take_files(state: tauri::State<Pending>) -> Vec<String> {
    std::mem::take(&mut *state.0.lock().unwrap())
}

#[tauri::command]
fn ready(window: tauri::WebviewWindow) {
    let _ = window.show();
    let _ = window.set_focus();
}

#[tauri::command]
fn quit(app: AppHandle) { app.exit(0) }

fn prefs_file(app: &AppHandle) -> Option<std::path::PathBuf> {
    app.path().app_config_dir().ok().map(|d| d.join("window.json"))
}

#[tauri::command]
fn save_window(app: AppHandle, prefs: String) -> Result<(), String> {
    let file = prefs_file(&app).ok_or("no config dir")?;
    fs::create_dir_all(file.parent().ok_or("no parent")?).map_err(|e| e.to_string())?;
    fs::write(file, prefs).map_err(|e| e.to_string())
}

fn menu(app: &AppHandle, open: &str, exit: &str) -> tauri::Result<Menu<tauri::Wry>> {
    Menu::with_items(app, &[&MenuItem::with_id(app, "open", open, true, None::<&str>)?, &MenuItem::with_id(app, "quit", exit, true, None::<&str>)?])
}

#[tauri::command]
fn set_tray(app: AppHandle, visible: bool, open: String, exit: String) -> Result<(), String> {
    let tray = app.tray_by_id("main").ok_or("no tray")?;
    tray.set_menu(Some(menu(&app, &open, &exit).map_err(|e| e.to_string())?)).map_err(|e| e.to_string())?;
    tray.set_visible(visible).map_err(|e| e.to_string())
}

fn create(app: &AppHandle) -> tauri::Result<()> {
    if let Some(w) = app.get_webview_window("main") {
        w.show()?;
        w.unminimize()?;
        return w.set_focus();
    }
    // Đặt kích thước và vị trí trước khi cửa sổ hiện ra để không bị giật
    let mut config = app.config().app.windows[0].clone();
    let prefs: serde_json::Value = prefs_file(app).and_then(|f| fs::read_to_string(f).ok()).and_then(|s| serde_json::from_str(&s).ok()).unwrap_or_default();
    config.center = prefs["center"].as_bool().unwrap_or(true);
    if prefs["remember"].as_bool().unwrap_or(true) {
        if let (Some(w), Some(h)) = (prefs["w"].as_f64(), prefs["h"].as_f64()) {
            config.width = w;
            config.height = h;
        }
        config.maximized = prefs["max"].as_bool().unwrap_or(false);
    }
    // Ẩn cửa sổ tới khi giao diện vẽ xong để không chớp sáng
    config.visible = false;
    config.theme = match prefs["theme"].as_str() {
        Some("dark") => Some(Theme::Dark),
        Some("light") => Some(Theme::Light),
        _ => None,
    };
    let window = WebviewWindowBuilder::from_config(app, &config)?.build()?;
    let bg = if window.theme()? == Theme::Dark { Color(32, 32, 32, 255) } else { Color(243, 243, 243, 255) };
    window.set_background_color(Some(bg))?;
    // Dự phòng: vẫn hiện cửa sổ nếu giao diện không gửi tín hiệu
    std::thread::spawn(move || {
        std::thread::sleep(std::time::Duration::from_secs(2));
        if !window.is_visible().unwrap_or(true) { let _ = window.show(); }
    });
    Ok(())
}

// Tạo cửa sổ ở luồng riêng để tránh treo trên Windows
fn show(app: &AppHandle) {
    let app = app.clone();
    std::thread::spawn(move || { let _ = create(&app); });
}

fn files(args: &[String], cwd: &str) -> Vec<String> {
    args.iter().skip(1).map(|a| Path::new(cwd).join(a)).filter(|p| p.is_file()).map(|p| p.to_string_lossy().into_owned()).collect()
}

fn main() {
    tauri::Builder::default()
        .manage(Pending::default())
        // Phải đăng ký đầu tiên: mở file khi app đang chạy sẽ dùng lại tiến trình cũ
        .plugin(tauri_plugin_single_instance::init(|app, args, cwd| {
            app.state::<Pending>().0.lock().unwrap().extend(files(&args, &cwd));
            let _ = app.emit("wake", ());
            show(app);
        }))
        .plugin(tauri_plugin_autostart::init(tauri_plugin_autostart::MacosLauncher::LaunchAgent, Some(vec!["--hidden"])))
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![read_text, write_text, take_files, quit, set_tray, save_window, ready])
        .setup(|app| {
            let handle = app.handle();
            let args: Vec<String> = std::env::args().collect();
            let hidden = args.iter().any(|a| a == "--hidden");
            app.state::<Pending>().0.lock().unwrap().extend(files(&args, "."));
            let tray = TrayIconBuilder::with_id("main")
                .icon(app.default_window_icon().cloned().expect("icon"))
                .tooltip("Fluent Data")
                .menu(&menu(handle, "Open", "Quit")?)
                .show_menu_on_left_click(false)
                .on_menu_event(|app, e| {
                    if e.id.as_ref() == "open" { show(app) }
                    // Còn cửa sổ thì để giao diện hỏi về thay đổi chưa lưu
                    else if app.get_webview_window("main").is_some() { show(app); let _ = app.emit("quit-request", ()); }
                    else { app.exit(0) }
                })
                .on_tray_icon_event(|tray, e| {
                    if let TrayIconEvent::Click { button: MouseButton::Left, button_state: MouseButtonState::Up, .. } = e { show(tray.app_handle()) }
                })
                .build(app)?;
            tray.set_visible(hidden)?;
            if !hidden { create(handle)?; }
            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("error while building app")
        .run(|_, e| if let RunEvent::ExitRequested { code: None, api, .. } = e { api.prevent_exit() });
}
