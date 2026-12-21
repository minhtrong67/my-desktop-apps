#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod capture;
mod commands;
mod error;
mod history;
mod ocr;
mod settings;
mod shortcuts;
mod state;
mod sys;
mod tray;
mod wnd;

use state::AppState;
use std::sync::mpsc;
use tauri::http::Response;
use tauri::{Manager, RunEvent, WindowEvent};

fn respond(status: u16, mime: &str, body: Vec<u8>) -> Response<Vec<u8>> {
    Response::builder()
        .status(status)
        .header("Content-Type", mime)
        .header("Cache-Control", "no-store")
        .header("Access-Control-Allow-Origin", "*")
        .body(body)
        .unwrap()
}

fn sniff(bytes: &[u8]) -> &'static str {
    if bytes.starts_with(&[0xFF, 0xD8]) {
        "image/jpeg"
    } else {
        "image/png"
    }
}

/// capture://localhost/shot/<monitor> | /doc/<id> | /thumb?p=<path>
fn serve(app: &tauri::AppHandle, path: &str, query: Option<&str>) -> Response<Vec<u8>> {
    let state = app.state::<AppState>();
    let mut parts = path.trim_start_matches('/').split('/');
    match (parts.next(), parts.next()) {
        (Some("shot"), Some(i)) => {
            let frozen = state.frozen.lock().unwrap().clone();
            match (frozen, i.parse::<usize>().ok()) {
                (Some(f), Some(i)) if i < f.shots.len() => respond(200, "image/bmp", f.shots[i].bmp.clone()),
                _ => respond(404, "text/plain", vec![]),
            }
        }
        (Some("raw"), Some(i)) => {
            // RGBA straight from memory: the overlay paints it with putImageData, which skips
            // the (slow) browser image decoder entirely.
            let frozen = state.frozen.lock().unwrap().clone();
            match (frozen, i.parse::<usize>().ok()) {
                (Some(f), Some(i)) if i < f.shots.len() => {
                    let mut px = f.shots[i].pixels().to_vec();
                    for p in px.chunks_exact_mut(4) {
                        p.swap(0, 2);
                    }
                    respond(200, "application/octet-stream", px)
                }
                _ => respond(404, "text/plain", vec![]),
            }
        }
        (Some("doc"), Some(id)) => {
            let doc = id.parse::<u64>().ok().and_then(|id| state.docs.lock().unwrap().get(&id).cloned());
            match doc {
                Some(d) => respond(200, sniff(&d), d.as_ref().clone()),
                None => respond(404, "text/plain", vec![]),
            }
        }
        (Some("thumb"), _) => {
            let p = query
                .and_then(|q| q.split('&').find_map(|kv| kv.strip_prefix("p=")))
                .map(commands::pct_decode)
                .unwrap_or_default();
            let Some(cache) = commands::thumb_path(app, &p) else { return respond(404, "text/plain", vec![]) };
            if let Ok(b) = std::fs::read(&cache) {
                return respond(200, "image/jpeg", b);
            }
            let Ok(img) = image::open(&p) else { return respond(404, "text/plain", vec![]) };
            let rgb = img.thumbnail(360, 260).to_rgb8();
            let mut buf = Vec::new();
            let enc = image::codecs::jpeg::JpegEncoder::new_with_quality(&mut buf, 78);
            if rgb.write_with_encoder(enc).is_err() {
                return respond(500, "text/plain", vec![]);
            }
            if let Some(d) = cache.parent() {
                let _ = std::fs::create_dir_all(d);
            }
            let _ = std::fs::write(&cache, &buf);
            respond(200, "image/jpeg", buf)
        }
        _ => respond(404, "text/plain", vec![]),
    }
}

fn main() {
    let start_hidden = std::env::args().any(|a| a == "--minimized");

    let app = tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| wnd::show_main(app, None)))
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_autostart::init(tauri_plugin_autostart::MacosLauncher::LaunchAgent, Some(vec!["--minimized"])))
        .register_asynchronous_uri_scheme_protocol("capture", |ctx, request, responder| {
            let app = ctx.app_handle().clone();
            let path = request.uri().path().to_string();
            let query = request.uri().query().map(|q| q.to_string());
            tauri::async_runtime::spawn_blocking(move || {
                responder.respond(serve(&app, &path, query.as_deref()));
            });
        })
        .invoke_handler(tauri::generate_handler![
            commands::get_settings,
            commands::update_settings,
            commands::reset_settings,
            commands::set_shortcuts_paused,
            commands::get_accent_color,
            commands::get_monitors,
            commands::trigger_capture,
            commands::overlay_loaded,
            commands::overlay_ready,
            commands::overlay_close,
            commands::finish_capture,
            commands::editor_output,
            commands::ocr_region,
            commands::get_ocr_languages,
            commands::copy_text,
            commands::open_image_file,
            commands::open_editor_window,
            commands::open_doc_in_editor,
            commands::open_with_default,
            commands::show_main_window,
            commands::get_history,
            commands::delete_capture,
            commands::reveal_in_folder,
            commands::open_folder,
            commands::copy_file_image,
            commands::save_copy_of,
            commands::get_cache_info,
            commands::clear_cache,
            commands::clear_history,
            commands::quit_app,
        ])
        .setup(move |app| {
            let handle = app.handle().clone();
            let s = settings::load(&handle);
            let _ = settings::save(&handle, &s);
            app.manage(AppState::new(s.clone()));
            let _ = commands::apply_settings(&handle, None, &s);
            if shortcuts::apply(&s.shortcuts).is_err() {
                let _ = shortcuts::apply(&settings::default_shortcuts());
            }

            // global shortcut hook -> dispatcher thread
            let (tx, rx) = mpsc::channel::<String>();
            shortcuts::start(tx);
            let h2 = handle.clone();
            std::thread::spawn(move || {
                for id in rx {
                    commands::run_shortcut(&h2, &id);
                }
            });

            tray::init(&handle)?;

            // pre-create the hidden capture overlays so the first capture is instant
            let h3 = handle.clone();
            std::thread::spawn(move || wnd::ensure_overlays(&h3, &capture::enum_monitors()));

            if !start_hidden || !s.show_tray {
                wnd::show_main(&handle, None);
            }
            Ok(())
        })
        .on_window_event(|window, event| {
            let app = window.app_handle();
            match event {
                WindowEvent::CloseRequested { api, .. } if window.label() == "main" => {
                    let s = app.state::<AppState>().settings();
                    if s.close_to_tray && s.show_tray {
                        // destroy (not hide) the Home window: its WebView memory is released
                        api.prevent_close();
                        let _ = window.destroy();
                    } else {
                        app.exit(0);
                    }
                }
                WindowEvent::Destroyed => {
                    let a = app.clone();
                    std::thread::spawn(move || { std::thread::sleep(std::time::Duration::from_millis(150)); wnd::refresh_idle(&a) });
                    if let Some(id) = window.label().strip_prefix("pin-").and_then(|i| i.parse::<u64>().ok()) {
                        app.state::<AppState>().docs.lock().unwrap().remove(&id);
                    }
                }
                _ => {}
            }
        })
        .build(tauri::generate_context!())
        .expect("failed to build Fluent Capture");

    app.run(|_app, event| {
        if let RunEvent::ExitRequested { api, code, .. } = event {
            if code.is_none() {
                api.prevent_exit(); // keep running in the tray when the last window closes
            }
        }
    });
}
