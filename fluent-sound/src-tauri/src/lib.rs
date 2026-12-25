//! Fluent Sound — per-application audio routing for Windows.
//!
//! Layout: `audio` (Core Audio engine, no Tauri), `models` (serde types shared with the UI),
//! `storage` (JSON persistence), `services` (background threads, tray, updater),
//! `commands` (typed Tauri commands), `state` (shared state + event bridge).

mod audio;
mod commands;
mod models;
mod services;
mod state;
mod storage;

use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::mpsc;
use std::sync::{Arc, Mutex};

use tauri::{Emitter, Manager, RunEvent, WindowEvent};
use tauri_plugin_autostart::MacosLauncher;

use audio::notifications::DeviceWatcher;
use commands::{audio_commands as ac, device_commands as dc, settings_commands as sc};
use services::{devices, monitoring::Monitor, tray, window};
use state::{AppState, TauriSink};
use storage::{preferences::PrefsStore, settings::SettingsStore};

pub fn run() {
    let app = tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| window::show_main(app)))
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_autostart::init(MacosLauncher::LaunchAgent, Some(vec!["--minimized"])))
        .setup(|app| {
            let handle = app.handle().clone();
            let dir = app.path().app_data_dir()?;
            let settings = SettingsStore::load(dir.clone());
            let prefs = Arc::new(PrefsStore::load(dir));

            let (devices_tx, devices_rx) = mpsc::channel::<bool>();
            let sink: audio::SharedSink = Arc::new(TauriSink { app: handle.clone(), devices_tx: devices_tx.clone() });

            let initial = settings.get();
            app.manage(AppState {
                settings,
                prefs,
                mic: Mutex::new(None),
                eq: Mutex::new(None),
                watcher: Mutex::new(None),
                monitor: Mutex::new(None),
                visible: Arc::new(AtomicBool::new(false)),
                window_effect: AtomicBool::new(false),
                quitting: AtomicBool::new(false),
                show_on_ready: AtomicBool::new(false),
                hide_gen: std::sync::atomic::AtomicU64::new(0),
                pending_nav: Mutex::new(None),
                pending_update: Mutex::new(None),
                tray_status: Mutex::new(None),
                devices_tx,
                sink: sink.clone(),
            });

            tray::build(&handle)?;

            // Background services.
            devices::spawn(handle.clone(), devices_rx);
            let state = app.state::<AppState>();
            match DeviceWatcher::start(sink.clone()) {
                Ok(w) => *state.watcher.lock().unwrap() = Some(w),
                Err(e) => eprintln!("device notifications unavailable: {e}"),
            }
            *state.monitor.lock().unwrap() = Some(Monitor::start(handle.clone()));

            // Restore the equalizer relay if it was running.
            if initial.eq.enabled && !initial.eq.source_device_id.is_empty() && !initial.eq.target_device_id.is_empty() {
                let _ = ac::start_eq_from_settings(&state, initial.eq.source_device_id.clone(), initial.eq.target_device_id.clone());
            }

            // Main window: created on demand. When starting minimized it is not created at all
            // (no WebView process, fastest start, lowest RAM) until the user opens it from the tray.
            let minimized = initial.start_minimized || std::env::args().any(|a| a == "--minimized");
            if !minimized {
                window::ensure_main(&handle, true)?;
                state.visible.store(true, Ordering::Relaxed);
            }
            Ok(())
        })
        .on_window_event(|win, event| {
            if win.label() != window::MAIN {
                return;
            }
            let app = win.app_handle();
            let state = app.state::<AppState>();
            match event {
                WindowEvent::CloseRequested { api, .. } => {
                    if state.quitting.load(Ordering::SeqCst) {
                        return;
                    }
                    api.prevent_close();
                    let s = state.settings.get();
                    if s.close_to_tray {
                        window::hide_main(app);
                    } else if s.confirm_quit {
                        let _ = app.emit("request-quit", ());
                    } else {
                        sc::quit(app);
                    }
                }
                WindowEvent::Resized(_) => {
                    if win.is_minimized().unwrap_or(false) && state.settings.get().minimize_to_tray {
                        window::hide_main(app);
                    }
                }
                _ => {}
            }
        })
        .invoke_handler(tauri::generate_handler![
            ac::get_active_audio_sessions,
            ac::get_audio_session_details,
            ac::set_audio_session_volume,
            ac::set_audio_session_mute,
            ac::get_routing_capability,
            ac::route_application,
            ac::reset_all_routing,
            ac::get_audio_meter,
            ac::start_microphone_monitoring,
            ac::stop_microphone_monitoring,
            ac::get_equalizer_status,
            ac::start_equalizer,
            ac::stop_equalizer,
            ac::set_equalizer,
            dc::get_audio_devices,
            dc::get_playback_devices,
            dc::get_recording_devices,
            dc::get_audio_device_status,
            dc::refresh_audio_devices,
            dc::set_device_master_volume,
            dc::set_device_mute,
            dc::set_default_playback_device,
            dc::set_default_recording_device,
            dc::get_known_devices,
            dc::forget_known_device,
            sc::get_app_settings,
            sc::update_app_settings,
            sc::reset_app_settings,
            sc::get_preferences,
            sc::save_routing_preferences,
            sc::clear_saved_routes,
            sc::clear_device_preferences,
            sc::save_eq_preset,
            sc::delete_eq_preset,
            sc::export_settings,
            sc::import_settings,
            sc::get_app_info,
            sc::get_system_accent,
            sc::apply_window_theme,
            sc::check_for_updates,
            sc::install_update,
            sc::show_main_window,
            sc::hide_main_window,
            sc::quit_app,
            sc::app_ready,
        ])
        .build(tauri::generate_context!())
        .expect("error while building Fluent Sound");

    app.run(|app, event| match event {
        // The WebView window is destroyed while hidden; keep running in the tray.
        RunEvent::ExitRequested { api, code, .. } => {
            if code.is_none() && !app.state::<AppState>().quitting.load(Ordering::SeqCst) {
                api.prevent_exit();
            }
        }
        RunEvent::Exit => sc::shutdown(app),
        _ => {}
    });
}
