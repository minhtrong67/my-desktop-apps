#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
mod icons;
mod index;
mod mem;
use std::{fs, path::PathBuf, process::Command, sync::{atomic::{AtomicBool, Ordering}, Mutex}, thread, time::Duration};
use tauri::{menu::{Menu, MenuItem}, tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent}, AppHandle, Emitter, LogicalSize, Manager, State, WindowEvent};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, ShortcutState};

#[derive(Default)]
struct Layout { center: bool, max_h: f64, w: f64, bar: f64 }
#[derive(Default)]
struct App { clips: Mutex<Vec<String>>, pinned: AtomicBool, pos: Mutex<Option<(i32, i32)>>, layout: Mutex<Layout>, hotkey: Mutex<String>, desired: Mutex<String>, open_item: Mutex<Option<MenuItem<tauri::Wry>>> }

fn data_file(app: &AppHandle, n: &str) -> Option<PathBuf> { app.path().app_data_dir().ok().map(|d| d.join(n)) }
fn write(app: &AppHandle, n: &str, bytes: Vec<u8>) {
    if let Some(p) = data_file(app, n) { let _ = p.parent().map(fs::create_dir_all); let _ = fs::write(p, bytes); }
}

#[tauri::command]
fn clips(s: State<App>) -> Vec<String> { s.clips.lock().unwrap().clone() }
#[tauri::command]
fn clear_clips(app: AppHandle, s: State<App>) { s.clips.lock().unwrap().clear(); write(&app, "clipboard.json", b"[]".to_vec()); }
#[tauri::command]
fn pin(on: bool, s: State<App>) { s.pinned.store(on, Ordering::Relaxed); }
#[tauri::command]
fn set_layout(on: bool, height: f64, width: f64, bar: f64, s: State<App>) { *s.layout.lock().unwrap() = Layout { center: on, max_h: height, w: width, bar }; }

/// Đặt cửa sổ: cài đặt luôn ở giữa màn hình; launcher theo chế độ "luôn giữa", vị trí đã kéo, hoặc mặc định.
fn place(app: &AppHandle, w: f64, h: f64, settings: bool) {
    let Some(win) = app.get_webview_window("main") else { return };
    let Ok(Some(m)) = win.current_monitor() else { return };
    let (mp, ms, sc) = (m.position(), m.size(), m.scale_factor());
    let st = app.state::<App>();
    let (center, max_h) = { let l = st.layout.lock().unwrap(); (l.center, l.max_h) };
    let cx = mp.x + (ms.width as i32 - (w * sc) as i32) / 2;
    let cy = mp.y + (ms.height as i32 - (h * sc) as i32) / 2;
    let saved = *st.pos.lock().unwrap();
    let (x, y) = if settings { (cx, cy) }
        else if center { (cx, mp.y + ((ms.height as f64 - max_h * sc) / 2.0).max(0.0) as i32) }
        else if let Some(p) = saved { p }
        else { (cx, mp.y + ms.height as i32 / 5) };
    let _ = win.set_position(tauri::PhysicalPosition::new(x, y));
}
#[tauri::command]
fn place_cmd(app: AppHandle, w: f64, h: f64, settings: bool) {
    if settings { if let Some(win) = app.get_webview_window("main") { let _ = win.set_size(LogicalSize::new(w, h)); } }
    place(&app, w, h, settings);
}
/// Màu nhấn của Windows (#rrggbb).
#[tauri::command(async)]
fn accent() -> Option<String> {
    use std::os::windows::process::CommandExt;
    let o = Command::new("reg").args(["query", r"HKCU\Software\Microsoft\Windows\DWM", "/v", "AccentColor"]).creation_flags(0x0800_0000).output().ok()?;
    let v = u32::from_str_radix(String::from_utf8_lossy(&o.stdout).split("0x").nth(1)?.split_whitespace().next()?, 16).ok()?;
    Some(format!("#{:02x}{:02x}{:02x}", v & 255, (v >> 8) & 255, (v >> 16) & 255))
}
#[tauri::command]
fn save_pos(app: AppHandle, s: State<App>) {
    if let Some(Ok(p)) = app.get_webview_window("main").map(|w| w.outer_position()) {
        *s.pos.lock().unwrap() = Some((p.x, p.y));
        write(&app, "pos.json", serde_json::to_vec(&(p.x, p.y)).unwrap_or_default());
    }
}
#[tauri::command]
fn reset_pos(app: AppHandle, s: State<App>) {
    *s.pos.lock().unwrap() = None;
    if let Some(p) = data_file(&app, "pos.json") { let _ = fs::remove_file(p); }
}

#[tauri::command]
fn run(kind: String, target: String) -> Result<(), String> {
    use std::os::windows::process::CommandExt;
    const NEW_CONSOLE: u32 = 0x10;
    let spawn = |c: &mut Command| c.spawn().map(|_| ()).map_err(|e| e.to_string());
    match kind.as_str() {
        "admin" => spawn(Command::new("powershell").args(["-NoProfile", "-Command", &format!("Start-Process -FilePath '{}' -Verb RunAs", target.replace('\'', "''"))]).creation_flags(0x0800_0000)),
        "reveal" => spawn(Command::new("explorer").raw_arg(format!("/select,\"{target}\""))),
        "open" => open::that_detached(&target).map_err(|e| e.to_string()),
        "copy" => arboard::Clipboard::new().and_then(|mut c| c.set_text(target)).map_err(|e| e.to_string()),
        "cmd" => spawn(Command::new("cmd").raw_arg(format!("/K {target}")).creation_flags(NEW_CONSOLE)),
        "ps" => spawn(Command::new("powershell").args(["-NoExit", "-Command", &target]).creation_flags(NEW_CONSOLE)),
        "sys" => {
            let (exe, args) = match target.as_str() {
                "lock" => ("rundll32", "user32.dll,LockWorkStation"),
                "sleep" => ("rundll32", "powrprof.dll,SetSuspendState 0,1,0"),
                "logoff" => ("shutdown", "/l"),
                "restart" => ("shutdown", "/r /t 0"),
                "shutdown" => ("shutdown", "/s /t 0"),
                _ => return Err("Lệnh không hợp lệ".into()),
            };
            spawn(Command::new(exe).args(args.split(' ')))
        }
        _ => Err("Loại không hợp lệ".into()),
    }
}

fn show(app: &AppHandle) {
    let Some(w) = app.get_webview_window("main") else { return };
    let st = app.state::<App>();
    let (lw, bar) = { let l = st.layout.lock().unwrap(); if l.w > 0.0 { (l.w, l.bar) } else { (640.0, 60.0) } };
    let _ = w.set_size(LogicalSize::new(lw, bar));
    place(app, lw, bar, false);
    let _ = w.show();
    let _ = w.set_focus();
    let _ = w.emit("shown", ());
}

fn toggle(app: &AppHandle) {
    {
        let s = app.state::<App>();
        if *s.desired.lock().unwrap() != *s.hotkey.lock().unwrap() {
            let a = app.clone();
            thread::spawn(move || { let d = a.state::<App>().desired.lock().unwrap().clone(); let _ = apply_hotkey(&a, d); });
        }
    }
    match app.get_webview_window("main") {
        Some(w) if w.is_visible().unwrap_or(false) => { let _ = w.hide(); }
        _ => show(app),
    }
}
fn register_key(app: &AppHandle, key: &str) -> Result<(), String> {
    app.global_shortcut().on_shortcut(key, |a, _, e| { if e.state == ShortcutState::Pressed { toggle(a) } }).map_err(|e| e.to_string())
}
fn apply_hotkey(app: &AppHandle, key: String) -> Result<(), String> {
    let s = app.state::<App>();
    let old = s.hotkey.lock().unwrap().clone();
    if old == key { return Ok(()); }
    let _ = app.global_shortcut().unregister_all();
    if let Err(e) = register_key(app, &key) { let _ = register_key(app, &old); return Err(e); }
    if let Some(t) = app.tray_by_id("tray") { let _ = t.set_tooltip(Some(format!("Fluent Launcher ({})", key.replace('+', " + ")))); }
    if let Some(i) = s.open_item.lock().unwrap().as_ref() { let _ = i.set_accelerator(Some(key.as_str())); }
    *s.hotkey.lock().unwrap() = key;
    Ok(())
}
#[tauri::command]
fn set_hotkey(app: AppHandle, key: String, s: State<App>) -> Result<(), String> {
    *s.desired.lock().unwrap() = key.clone();
    apply_hotkey(&app, key)
}
/// Chạy cùng Windows (khởi động ẩn).
#[tauri::command(async)]
fn set_autostart(on: bool) -> Result<(), String> {
    use std::os::windows::process::CommandExt;
    const RUN: &str = r"HKCU\Software\Microsoft\Windows\CurrentVersion\Run";
    let exe = std::env::current_exe().map_err(|e| e.to_string())?;
    let mut c = Command::new("reg");
    if on { c.args(["add", RUN, "/v", "FluentLauncher", "/t", "REG_SZ", "/d", &format!("\"{}\" --hidden", exe.display()), "/f"]); }
    else { c.args(["delete", RUN, "/v", "FluentLauncher", "/f"]); }
    c.creation_flags(0x0800_0000).output().map(|_| ()).map_err(|e| e.to_string())
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _, _| show(app)))
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .manage(App::default())
        .invoke_handler(tauri::generate_handler![index::scan, index::files, index::get_exclude, index::set_exclude, index::reindex, accent, icons::icon, icons::fonts, clips, clear_clips, pin, set_layout, place_cmd, set_hotkey, set_autostart, index::get_roots, index::set_roots, save_pos, reset_pos, run])
        .on_window_event(|w, e| match e {
            WindowEvent::Focused(false) => {
                let w = w.clone();
                thread::spawn(move || {
                    thread::sleep(Duration::from_millis(150)); // kéo cửa sổ có thể làm mất focus thoáng qua
                    if w.is_focused().unwrap_or(false) { return; }
                    if !w.state::<App>().pinned.load(Ordering::Relaxed) { let _ = w.hide(); }
                    thread::sleep(Duration::from_secs(3));
                    if !w.is_visible().unwrap_or(true) { mem::trim(); }
                });
            }
            WindowEvent::CloseRequested { api, .. } => { api.prevent_close(); let _ = w.hide(); }
            _ => {}
        })
        .setup(|app| {
            let mut key = "Alt+Space";
            if register_key(app.handle(), key).is_err() { key = "Ctrl+Space"; let _ = register_key(app.handle(), key); }
            *app.state::<App>().hotkey.lock().unwrap() = key.to_string();
            *app.state::<App>().desired.lock().unwrap() = "Alt+Space".to_string();
            let h2 = app.handle().clone();
            thread::spawn(move || {
                for _ in 0..60 {
                    thread::sleep(Duration::from_secs(3));
                    let d = h2.state::<App>().desired.lock().unwrap().clone();
                    if *h2.state::<App>().hotkey.lock().unwrap() == d { break; }
                    let _ = apply_hotkey(&h2, d);
                }
            });

            let open = MenuItem::with_id(app, "open", "Mở Fluent Launcher", true, Some(key))?;
            let quit = MenuItem::with_id(app, "quit", "Thoát", true, None::<&str>)?;
            *app.state::<App>().open_item.lock().unwrap() = Some(open.clone());
            let menu = Menu::with_items(app, &[&open, &quit])?;
            #[allow(deprecated)]
            let mut tray = TrayIconBuilder::with_id("tray").menu(&menu)
                .tooltip(format!("Fluent Launcher ({})", key.replace('+', " + ")))
                .show_menu_on_left_click(false)
                .on_tray_icon_event(|t, e| {
                    if let TrayIconEvent::Click { button: MouseButton::Left, button_state: MouseButtonState::Up, .. } = e { show(t.app_handle()); }
                })
                .on_menu_event(|a, e| if e.id == "quit" { a.exit(0) } else { show(a) });
            if let Some(i) = app.default_window_icon() { tray = tray.icon(i.clone()); }
            tray.build(app)?;
            if !std::env::args().any(|a| a == "--hidden") {
                let h = app.handle().clone();
                thread::spawn(move || { thread::sleep(Duration::from_millis(700)); show(&h); });
            }

            let handle = app.handle().clone();
            index::load_exclude(&handle);
            index::load_roots(&handle);
            thread::spawn(|| { thread::sleep(Duration::from_secs(8)); mem::trim(); });
            index::start_indexer(handle.clone());
            if let Some(p) = data_file(&handle, "pos.json").and_then(|p| fs::read(p).ok()).and_then(|d| serde_json::from_slice(&d).ok()) {
                *handle.state::<App>().pos.lock().unwrap() = Some(p);
            }
            if let Some(old) = data_file(&handle, "clipboard.json").and_then(|p| fs::read(p).ok()).and_then(|d| serde_json::from_slice(&d).ok()) {
                *handle.state::<App>().clips.lock().unwrap() = old;
            }
            thread::spawn(move || {
                let Ok(mut cb) = arboard::Clipboard::new() else { return };
                let mut last = String::new();
                loop {
                    if let Ok(t) = cb.get_text() {
                        if t != last && !t.trim().is_empty() && t.len() < 20_000 {
                            last = t.clone();
                            let state = handle.state::<App>();
                            let mut c = state.clips.lock().unwrap();
                            c.retain(|x| x != &t);
                            c.insert(0, t);
                            c.truncate(50);
                            write(&handle, "clipboard.json", serde_json::to_vec(&*c).unwrap_or_default());
                        }
                    }
                    thread::sleep(Duration::from_millis(1000));
                }
            });
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("không khởi động được Fluent Launcher");
}
