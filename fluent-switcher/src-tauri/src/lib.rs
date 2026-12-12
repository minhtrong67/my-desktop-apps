mod config;
mod theme;
mod wallpaper;

use std::{
    fs,
    path::PathBuf,
    sync::Mutex,
    thread,
    time::{Duration, SystemTime, UNIX_EPOCH},
};

use serde::Serialize;
use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Emitter, Manager, State, WindowEvent,
};
use tauri_plugin_autostart::MacosLauncher;

use config::{Config, Fit};
use theme::Theme;

struct AppState {
    config: Mutex<Config>,
    /// `true` nếu cửa sổ đang dùng được hiệu ứng Mica (Windows 11).
    mica: Mutex<bool>,
}

#[derive(Serialize)]
struct Snapshot {
    theme: Theme,
    config: Config,
    mica: bool,
}

fn snapshot(state: &AppState) -> Snapshot {
    Snapshot {
        theme: theme::current(),
        config: lock(&state.config).clone(),
        mica: *lock(&state.mica),
    }
}

fn lock<T>(m: &Mutex<T>) -> std::sync::MutexGuard<'_, T> {
    m.lock().unwrap_or_else(|e| e.into_inner())
}

/// Áp dụng wallpaper của `theme` (nếu người dùng đã chọn ảnh cho giao diện đó).
fn apply(cfg: &Config, theme: Theme) -> Result<(), String> {
    match cfg.wallpaper(theme) {
        Some(path) => wallpaper::set(&PathBuf::from(path), cfg.fit),
        None => Ok(()),
    }
}

fn show_main(app: &AppHandle) {
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.show();
        let _ = w.unminimize();
        let _ = w.set_focus();
    }
}

// ───────────────────────── Commands ─────────────────────────

#[tauri::command]
fn get_state(state: State<'_, AppState>) -> Snapshot {
    snapshot(&state)
}

#[tauri::command]
fn set_wallpaper(
    app: AppHandle,
    state: State<'_, AppState>,
    theme: Theme,
    source: String,
) -> Result<Snapshot, String> {
    let src = PathBuf::from(&source);
    let ext = src
        .extension()
        .and_then(|e| e.to_str())
        .map(str::to_lowercase)
        .unwrap_or_default();
    if !matches!(ext.as_str(), "jpg" | "jpeg" | "png" | "bmp") {
        return Err("Chỉ hỗ trợ ảnh JPG, PNG hoặc BMP.".into());
    }

    // Tên file duy nhất để Windows luôn nạp lại ảnh mới.
    let stamp = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis())
        .unwrap_or(0);
    let dest = config::wallpapers_dir(&app)?.join(format!("{}-{}.{}", theme.as_str(), stamp, ext));
    fs::copy(&src, &dest).map_err(|e| format!("Không sao chép được ảnh: {e}"))?;

    let cfg = {
        let mut cfg = lock(&state.config);
        if let Some(old) = cfg.slot_mut(theme).replace(dest.to_string_lossy().into_owned()) {
            let _ = fs::remove_file(old);
        }
        config::save(&app, &cfg)?;
        cfg.clone()
    };

    if theme::current() == theme {
        apply(&cfg, theme)?;
    }
    Ok(snapshot(&state))
}

#[tauri::command]
fn clear_wallpaper(
    app: AppHandle,
    state: State<'_, AppState>,
    theme: Theme,
) -> Result<Snapshot, String> {
    {
        let mut cfg = lock(&state.config);
        if let Some(old) = cfg.slot_mut(theme).take() {
            let _ = fs::remove_file(old);
        }
        config::save(&app, &cfg)?;
    }
    Ok(snapshot(&state))
}

#[tauri::command]
fn set_auto_switch(
    app: AppHandle,
    state: State<'_, AppState>,
    enabled: bool,
) -> Result<Snapshot, String> {
    let cfg = {
        let mut cfg = lock(&state.config);
        cfg.auto_switch = enabled;
        config::save(&app, &cfg)?;
        cfg.clone()
    };
    if enabled {
        apply(&cfg, theme::current())?;
    }
    Ok(snapshot(&state))
}

#[tauri::command]
fn set_fit(app: AppHandle, state: State<'_, AppState>, fit: Fit) -> Result<Snapshot, String> {
    let cfg = {
        let mut cfg = lock(&state.config);
        cfg.fit = fit;
        config::save(&app, &cfg)?;
        cfg.clone()
    };
    apply(&cfg, theme::current())?;
    Ok(snapshot(&state))
}

#[tauri::command]
fn apply_now(state: State<'_, AppState>) -> Result<(), String> {
    let cfg = lock(&state.config).clone();
    apply(&cfg, theme::current())
}

// ───────────────────────── Background watcher ─────────────────────────

/// Theo dõi giao diện Sáng/Tối của Windows và đổi wallpaper khi nó thay đổi.
fn spawn_theme_watcher(app: AppHandle) {
    thread::spawn(move || {
        let mut last: Option<Theme> = None;
        loop {
            let now = theme::current();
            if last != Some(now) {
                last = Some(now);
                let cfg = lock(&app.state::<AppState>().config).clone();
                if cfg.auto_switch {
                    if let Err(err) = apply(&cfg, now) {
                        eprintln!("[fluent-switcher] {err}");
                    }
                }
                let _ = app.emit("theme-changed", now);
            }
            thread::sleep(Duration::from_millis(1500));
        }
    });
}

// ───────────────────────── Tray ─────────────────────────

fn build_tray(app: &AppHandle) -> tauri::Result<()> {
    let show = MenuItem::with_id(app, "show", "Mở Fluent Switcher", true, None::<&str>)?;
    let apply_item = MenuItem::with_id(app, "apply", "Áp dụng wallpaper ngay", true, None::<&str>)?;
    let quit = MenuItem::with_id(app, "quit", "Thoát", true, None::<&str>)?;
    let menu = Menu::with_items(app, &[&show, &apply_item, &quit])?;

    let mut builder = TrayIconBuilder::new()
        .tooltip("Fluent Switcher")
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(|app, event| match event.id.as_ref() {
            "show" => show_main(app),
            "apply" => {
                let state = app.state::<AppState>();
                let cfg = lock(&state.config).clone();
                if let Err(err) = apply(&cfg, theme::current()) {
                    eprintln!("[fluent-switcher] {err}");
                }
            }
            "quit" => app.exit(0),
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

// ───────────────────────── Entry point ─────────────────────────

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            show_main(app);
        }))
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_autostart::init(
            MacosLauncher::LaunchAgent,
            Some(vec!["--minimized"]),
        ))
        .setup(|app| {
            let handle = app.handle().clone();

            #[allow(unused_mut)]
            let mut mica = false;
            #[cfg(windows)]
            if let Some(window) = app.get_webview_window("main") {
                use tauri::window::{Effect, EffectsBuilder};
                mica = window
                    .set_effects(EffectsBuilder::new().effect(Effect::Mica).build())
                    .is_ok();
            }

            app.manage(AppState {
                config: Mutex::new(config::load(&handle)),
                mica: Mutex::new(mica),
            });

            build_tray(&handle)?;

            if !std::env::args().any(|a| a == "--minimized") {
                show_main(&handle);
            }
            spawn_theme_watcher(handle);
            Ok(())
        })
        // Nút đóng chỉ ẩn cửa sổ để app tiếp tục chạy nền ở khay hệ thống.
        .on_window_event(|window, event| {
            if let WindowEvent::CloseRequested { api, .. } = event {
                api.prevent_close();
                let _ = window.hide();
            }
        })
        .invoke_handler(tauri::generate_handler![
            get_state,
            set_wallpaper,
            clear_wallpaper,
            set_auto_switch,
            set_fit,
            apply_now
        ])
        .run(tauri::generate_context!())
        .expect("lỗi khi chạy Fluent Switcher");
}
