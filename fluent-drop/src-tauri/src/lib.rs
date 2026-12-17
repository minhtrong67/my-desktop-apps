mod commands;
mod look;
mod settings;
mod shake;
mod shelves;
mod state;
mod tray;
mod winstate;

use state::{current, show_main, AppState};
use std::{
    sync::{atomic::AtomicBool, Mutex, RwLock},
    time::Duration,
};
use tauri::{Emitter, Manager, RunEvent, WindowEvent};
use tauri_plugin_autostart::MacosLauncher;
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState};

pub fn run() {
    let start_hidden = std::env::args().any(|a| a == "--hidden");

    let app = tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            show_main(app);
        }))
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_drag::init())
        .plugin(tauri_plugin_autostart::init(
            MacosLauncher::LaunchAgent,
            Some(vec!["--hidden"]),
        ))
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(|app, _shortcut, event| {
                    if event.state() == ShortcutState::Pressed {
                        shelves::open_at_cursor_bg(app.app_handle());
                    }
                })
                .build(),
        )
        .setup(move |app| {
            let handle = app.handle().clone();
            let data_dir = handle.path().app_data_dir()?;
            std::fs::create_dir_all(&data_dir)?;

            let loaded = settings::load(&data_dir.join("settings.json"));
            app.manage(AppState {
                settings: RwLock::new(loaded.clone()),
                data_dir,
                start_hidden: AtomicBool::new(start_hidden),
                win_tx: Mutex::new(None),
                shelf_pos: Mutex::new(std::collections::HashMap::new()),
            });

            shelves::prune_empty(&handle);
            let _ = std::fs::remove_dir_all(handle.state::<AppState>().data_dir.join("exports"));

            // Library window: material + saved size, then the page shows it.
            if let Some(main) = handle.get_webview_window("main") {
                look::apply(&main, &loaded);
                winstate::restore(&handle, &main, &loaded.window_mode);
                if !start_hidden {
                    let m = main.clone();
                    std::thread::spawn(move || {
                        std::thread::sleep(Duration::from_secs(4));
                        if !m.is_visible().unwrap_or(true) {
                            let _ = m.show();
                        }
                    });
                }
            }
            let tx = winstate::spawn_saver(handle.clone());
            if let Ok(mut slot) = handle.state::<AppState>().win_tx.lock() {
                *slot = Some(tx);
            }

            tray::setup(&handle)?;
            let _ = handle
                .global_shortcut()
                .register(Shortcut::new(Some(Modifiers::CONTROL | Modifiers::ALT), Code::KeyD));
            shake::start(handle.clone());

            // Follow the Windows accent colour.
            let h = handle.clone();
            std::thread::spawn(move || {
                let mut last: Option<String> = None;
                loop {
                    let now = look::system_accent();
                    if now != last {
                        if let Some(c) = &now {
                            let _ = h.emit("accent-changed", c.clone());
                        }
                        last = now;
                    }
                    std::thread::sleep(Duration::from_secs(2));
                }
            });
            Ok(())
        })
        .on_window_event(|window, event| {
            let label = window.label().to_string();
            let app = window.app_handle();
            match event {
                WindowEvent::CloseRequested { api, .. } if label == "main" => {
                    winstate::save_now(app);
                    if current(app).run_in_background {
                        api.prevent_close();
                        let _ = window.hide();
                    } else {
                        app.exit(0);
                    }
                }
                WindowEvent::Moved(_) | WindowEvent::Resized(_) if label == "main" => {
                    if let Ok(slot) = app.state::<AppState>().win_tx.lock() {
                        if let Some(tx) = slot.as_ref() {
                            let _ = tx.send(());
                        }
                    }
                }
                WindowEvent::Moved(p) if label.starts_with("shelf-") => {
                    if window.is_visible().unwrap_or(false) {
                        shelves::record_pos(app, &label["shelf-".len()..], p.x, p.y);
                    }
                }
                WindowEvent::Destroyed => {
                    if let Some(id) = label.strip_prefix("shelf-") {
                        shelves::finish_shelf(app, id);
                    }
                }
                _ => {}
            }
        })
        .invoke_handler(tauri::generate_handler![
            commands::get_settings,
            commands::set_settings,
            commands::get_platform_info,
            commands::get_accent,
            commands::window_ready,
            commands::set_tray_language,
            commands::open_library,
            commands::quit_app,
            commands::stat_paths,
            commands::open_path,
            commands::reveal_path,
            commands::open_url,
            commands::drag_icon,
            commands::save_clip_image,
            commands::delete_managed,
            commands::export_item,
            shelves::list_shelves,
            shelves::load_shelf,
            shelves::save_shelf,
            shelves::open_shelf,
            shelves::delete_shelf,
            shelves::close_shelf,
        ])
        .build(tauri::generate_context!())
        .expect("error while building Fluent Drop");

    app.run(|app, event| {
        if let RunEvent::ExitRequested { api, code, .. } = event {
            // Closing the last window must not quit while running in background.
            if code.is_none() && current(app).run_in_background {
                api.prevent_exit();
            }
        }
    });
}
