use crate::{
    cover, mainwin, overlay,
    settings::{self, PinRecord, Settings},
    shortcuts,
    state::{AppState, ShortcutIssue, StateDto},
};
use serde::Serialize;
use std::sync::atomic::{AtomicBool, Ordering::Relaxed};
use tauri::{AppHandle, Emitter, Manager};

static MICA: AtomicBool = AtomicBool::new(false);

type Res<T> = Result<T, String>;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Env {
    blur_supported: bool,
    mica: bool,
    has_pin: bool,
    autostart: bool,
    version: String,
}

#[tauri::command]
pub async fn get_settings(app: AppHandle) -> Res<Settings> {
    Ok(overlay::settings(&app))
}

#[tauri::command]
pub async fn get_state(app: AppHandle) -> Res<StateDto> {
    Ok(overlay::snapshot(&app))
}

#[tauri::command]
pub async fn get_issues(app: AppHandle) -> Res<Vec<ShortcutIssue>> {
    Ok(app.state::<AppState>().inner.lock().unwrap().issues.clone())
}

#[tauri::command]
pub async fn get_env(app: AppHandle) -> Res<Env> {
    use tauri_plugin_autostart::ManagerExt;
    Ok(Env {
        blur_supported: overlay::BLUR_OK.load(Relaxed),
        mica: MICA.load(Relaxed),
        has_pin: app.state::<AppState>().inner.lock().unwrap().pin.is_some(),
        autostart: app.autolaunch().is_enabled().unwrap_or(false),
        version: app.package_info().version.to_string(),
    })
}

#[tauri::command]
pub async fn save_settings(app: AppHandle, settings: Settings) -> Res<Vec<ShortcutIssue>> {
    let mut new = settings;
    new.sanitize();
    let (old, first) = {
        let st = app.state::<AppState>();
        let mut g = st.settings.lock().unwrap();
        let old = g.clone();
        // These are owned by the backend.
        new.wallpaper = old.wallpaper.clone();
        new.window = old.window.clone();
        new.onboarded = true;
        *g = new.clone();
        let first = !old.onboarded;
        (old, first)
    };
    settings::save(&app, &new);

    let mut issues = app.state::<AppState>().inner.lock().unwrap().issues.clone();
    if first || old.shortcuts != new.shortcuts {
        issues = shortcuts::register_all(&app, &new.shortcuts);
    }
    if old.language != new.language {
        crate::tray::refresh(&app, &new.language);
    }
    if old.fast_activation != new.fast_activation {
        mainwin::set_warm(&app, new.fast_activation);
    }
    if old.block_switching != new.block_switching && app.state::<AppState>().inner.lock().unwrap().veiled {
        crate::hooks::set_protect(new.block_switching);
    }
    if old.scene != new.scene || old.tint != new.tint || old.blur_opacity != new.blur_opacity {
        overlay::refresh_look(&app);
    }
    let _ = app.emit("settings://changed", &new);
    Ok(issues)
}

#[tauri::command]
pub async fn toggle_veil(app: AppHandle) -> Res<()> {
    overlay::toggle_veil(&app);
    Ok(())
}

#[tauri::command]
pub async fn panic_veil(app: AppHandle) -> Res<()> {
    overlay::panic(&app);
    Ok(())
}

#[tauri::command]
pub async fn switch_scene(app: AppHandle) -> Res<()> {
    overlay::switch_scene(&app);
    Ok(())
}

#[tauri::command]
pub async fn add_area(app: AppHandle) -> Res<()> {
    overlay::area_add(&app);
    Ok(())
}

#[tauri::command]
pub async fn pick_window(app: AppHandle) -> Res<()> {
    cover::begin_pick(&app);
    Ok(())
}

#[tauri::command]
pub async fn remove_cover(app: AppHandle, label: String) -> Res<()> {
    if label.starts_with("win-") {
        cover::remove(&app, &label);
    } else {
        overlay::area_remove(&app, &label);
    }
    Ok(())
}

#[tauri::command]
pub async fn remove_all_covers(app: AppHandle) -> Res<()> {
    overlay::remove_all(&app);
    Ok(())
}

#[tauri::command]
pub async fn area_lock(app: AppHandle, label: String, locked: bool) -> Res<()> {
    overlay::area_lock(&app, &label, locked);
    Ok(())
}

// ---------- privacy lock ----------

#[tauri::command]
pub async fn set_pin(app: AppHandle, pin: String) -> Res<()> {
    if pin.len() < 4 || pin.len() > 12 || !pin.chars().all(|c| c.is_ascii_digit()) {
        return Err("PIN must be 4-12 digits".into());
    }
    let salt = settings::new_salt();
    let rec = PinRecord { hash: settings::hash_pin(&salt, &pin), salt };
    settings::save_pin(&app, Some(&rec));
    app.state::<AppState>().inner.lock().unwrap().pin = Some(rec);
    Ok(())
}

#[tauri::command]
pub async fn clear_pin(app: AppHandle) -> Res<()> {
    settings::save_pin(&app, None);
    let s = {
        let st = app.state::<AppState>();
        st.inner.lock().unwrap().pin = None;
        let mut s = st.settings.lock().unwrap();
        s.lock_enabled = false;
        s.clone()
    };
    settings::save(&app, &s);
    let _ = app.emit("settings://changed", &s);
    Ok(())
}

#[tauri::command]
pub async fn unlock(app: AppHandle, pin: String) -> Res<bool> {
    let rec = app.state::<AppState>().inner.lock().unwrap().pin.clone();
    let ok = rec.map_or(true, |r| settings::hash_pin(&r.salt, &pin) == r.hash);
    if ok {
        overlay::unveil(&app);
    } else {
        std::thread::sleep(std::time::Duration::from_millis(600));
    }
    Ok(ok)
}

// ---------- misc ----------

#[tauri::command]
pub async fn pick_wallpaper(app: AppHandle) -> Res<Option<String>> {
    use tauri_plugin_dialog::DialogExt;
    let Some(fp) = app
        .dialog()
        .file()
        .add_filter("Images", &["png", "jpg", "jpeg", "webp", "bmp", "gif"])
        .blocking_pick_file()
    else {
        return Ok(None);
    };
    let src = fp.into_path().map_err(|e| e.to_string())?;
    let dir = app.path().app_data_dir().map_err(|e| e.to_string())?.join("wallpapers");
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    if let Ok(rd) = std::fs::read_dir(&dir) {
        for e in rd.flatten() {
            let _ = std::fs::remove_file(e.path());
        }
    }
    let ext = src.extension().and_then(|e| e.to_str()).unwrap_or("png").to_lowercase();
    let stamp = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_millis())
        .unwrap_or(0);
    let dest = dir.join(format!("wallpaper-{stamp}.{ext}"));
    std::fs::copy(&src, &dest).map_err(|e| e.to_string())?;
    let path = dest.to_string_lossy().to_string();
    set_wallpaper(&app, Some(path.clone()), true);
    Ok(Some(path))
}

#[tauri::command]
pub async fn clear_wallpaper(app: AppHandle) -> Res<()> {
    if let Ok(dir) = app.path().app_data_dir() {
        let _ = std::fs::remove_dir_all(dir.join("wallpapers"));
    }
    set_wallpaper(&app, None, false);
    Ok(())
}

fn set_wallpaper(app: &AppHandle, path: Option<String>, select: bool) {
    let s = {
        let st = app.state::<AppState>();
        let mut s = st.settings.lock().unwrap();
        s.wallpaper = path;
        if select {
            s.scene = "wallpaper".into();
        } else if s.scene == "wallpaper" {
            s.scene = "frost".into();
        }
        s.clone()
    };
    settings::save(app, &s);
    overlay::refresh_look(app);
    let _ = app.emit("settings://changed", &s);
}

#[tauri::command]
pub async fn set_autostart(app: AppHandle, enabled: bool) -> Res<bool> {
    use tauri_plugin_autostart::ManagerExt;
    let m = app.autolaunch();
    let r = if enabled { m.enable() } else { m.disable() };
    r.map_err(|e| e.to_string())?;
    Ok(m.is_enabled().unwrap_or(enabled))
}

/// Called by the settings window after its first paint: applies Mica and shows it.
#[tauri::command]
pub async fn main_ready(app: AppHandle, dark: bool, system: bool) -> Res<bool> {
    let Some(w) = app.get_webview_window("main") else { return Ok(false) };
    apply_theme(&w, dark, system);
    let ok = window_vibrancy::apply_mica(&w, Some(dark)).is_ok();
    MICA.store(ok, Relaxed);
    let _ = w.show();
    let _ = w.set_focus();
    Ok(ok)
}

#[tauri::command]
pub async fn set_backdrop(app: AppHandle, dark: bool, system: bool) -> Res<()> {
    if let Some(w) = app.get_webview_window("main") {
        apply_theme(&w, dark, system);
        if MICA.load(Relaxed) {
            let _ = window_vibrancy::apply_mica(&w, Some(dark));
        }
    }
    Ok(())
}

/// Keeps the native window theme (and so the Mica tone) in sync with the UI.
/// In "system" mode the window follows Windows, otherwise it is forced.
fn apply_theme(w: &tauri::WebviewWindow, dark: bool, system: bool) {
    let theme = if system {
        None
    } else if dark {
        Some(tauri::Theme::Dark)
    } else {
        Some(tauri::Theme::Light)
    };
    let _ = w.set_theme(theme);
}

#[tauri::command]
pub async fn quit_app(app: AppHandle) -> Res<()> {
    shortcuts::dispatch(&app, "quit");
    Ok(())
}
