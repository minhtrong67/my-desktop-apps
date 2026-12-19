mod commands;
mod cover;
mod hooks;
mod mainwin;
mod overlay;
mod settings;
mod shortcuts;
mod state;
mod sys;
mod tray;
mod watcher;

use tauri::Manager;
use tauri_plugin_autostart::MacosLauncher;

pub fn run() {
    let app = tauri::Builder::default()
        // Must be the first plugin: a second launch just opens the settings window.
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| mainwin::show(app)))
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_autostart::init(MacosLauncher::LaunchAgent, Some(vec!["--hidden"])))
        .plugin(shortcuts::plugin())
        .manage(state::AppState::new())
        .invoke_handler(tauri::generate_handler![
            commands::get_settings,
            commands::get_state,
            commands::get_issues,
            commands::get_env,
            commands::save_settings,
            commands::toggle_veil,
            commands::panic_veil,
            commands::switch_scene,
            commands::add_area,
            commands::pick_window,
            commands::remove_cover,
            commands::remove_all_covers,
            commands::area_lock,
            commands::set_pin,
            commands::clear_pin,
            commands::unlock,
            commands::pick_wallpaper,
            commands::clear_wallpaper,
            commands::set_autostart,
            commands::main_ready,
            commands::set_backdrop,
            commands::quit_app,
        ])
        .setup(|app| {
            let handle = app.handle().clone();
            let (s, existed) = settings::load(&handle);
            {
                let st = app.state::<state::AppState>();
                *st.settings.lock().unwrap() = s.clone();
                st.inner.lock().unwrap().pin = settings::load_pin(&handle);
            }
            hooks::init();
            tray::build(&handle, &s)?;
            shortcuts::register_all(&handle, &s.shortcuts);
            watcher::start(handle.clone());
            cover::start_tracker(handle.clone());
            if s.fast_activation {
                mainwin::set_warm(&handle, true);
            }
            let hidden = std::env::args().any(|a| a == "--hidden");
            if !existed || !hidden {
                mainwin::show(&handle);
            }
            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("error while building Fluent Cover");

    app.run(|_app, event| {
        // Keep running in the tray when the last window is closed.
        if let tauri::RunEvent::ExitRequested { api, code, .. } = event {
            if code.is_none() {
                api.prevent_exit();
            }
        }
    });
}
