//! Fluent Switcher: changes the Windows wallpaper to match light and dark mode.

mod commands;
mod config;
mod imaging;
mod state;
mod sys;
mod tray;
mod watcher;
mod window;

use tauri::{Manager, RunEvent};

pub fn run() {
    let app = tauri::Builder::default()
        // A second launch just brings the running app forward.
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            window::show_main(app);
        }))
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            let handle = app.handle().clone();
            app.manage(state::AppState::new(config::load(&handle)));

            tray::setup(&handle)?;
            watcher::spawn(handle.clone());

            // Started by Windows at sign-in: stay in the tray, no window and no WebView at all.
            if !sys::started_at_login() {
                if let Err(err) = window::create_main_window(&handle) {
                    eprintln!("[fluent-switcher] cannot open window: {err}");
                }
            }
            Ok(())
        })
        .on_window_event(window::on_event)
        .invoke_handler(tauri::generate_handler![
            commands::get_state,
            commands::ui_ready,
            commands::set_wallpaper,
            commands::clear_wallpaper,
            commands::create_set,
            commands::rename_set,
            commands::duplicate_set,
            commands::delete_set,
            commands::activate_set,
            commands::update_settings,
            commands::reset_settings,
            commands::apply_now,
            commands::get_autostart,
            commands::set_autostart,
        ])
        .build(tauri::generate_context!())
        .expect("failed to build Fluent Switcher");

    app.run(|handle, event| {
        if let RunEvent::ExitRequested { api, code, .. } = event {
            if code.is_none() {
                // The last window was closed: keep running in the tray.
                api.prevent_exit();
            } else {
                state::save_if_dirty(handle);
            }
        }
    });
}
