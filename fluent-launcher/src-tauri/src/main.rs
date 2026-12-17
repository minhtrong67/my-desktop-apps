#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
mod icons;
mod index;
use std::{fs, path::PathBuf, process::Command, sync::{atomic::{AtomicBool, Ordering}, Mutex}, thread, time::Duration};
use tauri::{menu::{Menu, MenuItem}, tray::TrayIconBuilder, AppHandle, Emitter, Manager, State, WindowEvent};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, ShortcutState};

#[derive(Default)]
struct App { clips: Mutex<Vec<String>>, pinned: AtomicBool, pos: Mutex<Option<(i32, i32)>> }

fn store(app: &AppHandle) -> Option<PathBuf> { app.path().app_data_dir().ok().map(|d| d.join("clipboard.json")) }
fn save(app: &AppHandle, c: &[String]) {
    if let Some(p) = store(app) {
        let _ = p.parent().map(fs::create_dir_all);
        let _ = fs::write(p, serde_json::to_vec(c).unwrap_or_default());
    }
}

#[tauri::command]
fn clips(s: State<App>) -> Vec<String> { s.clips.lock().unwrap().clone() }
#[tauri::command]
fn clear_clips(app: AppHandle, s: State<App>) { s.clips.lock().unwrap().clear(); save(&app, &[]); }
#[tauri::command]
fn pin(on: bool, s: State<App>) { s.pinned.store(on, Ordering::Relaxed); }

#[tauri::command]
fn reset_pos(app: AppHandle, s: State<App>) {
    *s.pos.lock().unwrap() = None;
    if let Ok(d) = app.path().app_data_dir() { let _ = fs::remove_file(d.join("pos.json")); }
}

#[tauri::command]
fn run(kind: String, target: String) -> Result<(), String> {
    use std::os::windows::process::CommandExt;
    const NEW_CONSOLE: u32 = 0x10;
    let spawn = |c: &mut Command| c.spawn().map(|_| ()).map_err(|e| e.to_string());
    match kind.as_str() {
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
    if let Some(w) = app.get_webview_window("main") {
        let saved = *app.state::<App>().pos.lock().unwrap();
        if let Some((x, y)) = saved {
            let _ = w.set_position(tauri::PhysicalPosition::new(x, y));
        } else if let Ok(Some(m)) = w.current_monitor() {
            let (mp, ms) = (m.position(), m.size());
            let width = w.outer_size().map(|s| s.width).unwrap_or(720);
            let _ = w.set_position(tauri::PhysicalPosition::new(mp.x + (ms.width as i32 - width as i32) / 2, mp.y + ms.height as i32 / 5));
        }
        let _ = w.show();
        let _ = w.set_focus();
        let _ = w.emit("shown", ());
    }
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _, _| show(app)))
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .manage(App::default())
        .invoke_handler(tauri::generate_handler![index::scan, index::files, icons::icon, clips, clear_clips, pin, run, reset_pos, icons::fonts])
        .on_window_event(|w, e| match e {
            WindowEvent::Focused(false) if !w.state::<App>().pinned.load(Ordering::Relaxed) => {
                let w = w.clone();
                thread::spawn(move || {
                    thread::sleep(Duration::from_millis(150)); // kéo cửa sổ có thể làm mất focus thoáng qua
                    if w.is_focused().unwrap_or(false) { return; }
                    let _ = w.hide();
                    let p = *w.state::<App>().pos.lock().unwrap();
                    if let (Some(p), Ok(d)) = (p, w.app_handle().path().app_data_dir()) {
                        let _ = fs::write(d.join("pos.json"), serde_json::to_vec(&p).unwrap_or_default());
                    }
                });
            }
            WindowEvent::Moved(p) if w.is_visible().unwrap_or(false) => { *w.state::<App>().pos.lock().unwrap() = Some((p.x, p.y)); }
            WindowEvent::CloseRequested { api, .. } => { api.prevent_close(); let _ = w.hide(); }
            _ => {}
        })
        .setup(|app| {
            let toggle = |app: &AppHandle| {
                match app.get_webview_window("main") {
                    Some(w) if w.is_visible().unwrap_or(false) => { let _ = w.hide(); }
                    _ => show(app),
                }
            };
            let register = |keys: &str| app.global_shortcut().on_shortcut(keys, move |a, _, e| {
                if e.state == ShortcutState::Pressed { toggle(a) }
            });
            if register("Alt+Space").is_err() { let _ = register("Ctrl+Space"); }

            let open = MenuItem::with_id(app, "open", "Mở Fluent Launcher", true, None::<&str>)?;
            let quit = MenuItem::with_id(app, "quit", "Thoát", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&open, &quit])?;
            let mut tray = TrayIconBuilder::new().menu(&menu).tooltip("Fluent Launcher")
                .on_menu_event(|a, e| if e.id == "quit" { a.exit(0) } else { show(a) });
            if let Some(i) = app.default_window_icon() { tray = tray.icon(i.clone()); }
            tray.build(app)?;

            let handle = app.handle().clone();
            index::start_indexer(handle.clone());
            if let Some(p) = handle.path().app_data_dir().ok().and_then(|d| fs::read(d.join("pos.json")).ok()).and_then(|d| serde_json::from_slice(&d).ok()) {
                *handle.state::<App>().pos.lock().unwrap() = Some(p);
            }
            if let Some(old) = store(&handle).and_then(|p| fs::read(p).ok()).and_then(|d| serde_json::from_slice(&d).ok()) {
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
                            save(&handle, &c);
                        }
                    }
                    thread::sleep(Duration::from_millis(900));
                }
            });
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("không khởi động được Fluent Launcher");
}
