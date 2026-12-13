//! Commands the page can call. Errors are short codes (`E_…`) that the page turns into messages.

use std::{fs, path::Path};

use serde::Deserialize;
use tauri::{AppHandle, State, WebviewWindow};

use crate::{
    config::{
        self, AccentMode, AppTheme, Backdrop, Config, Fit, FontSize, Language, Slot, Theme,
        WallpaperSet,
    },
    imaging,
    state::{activate_set as activate, apply_wallpaper, lock, snapshot, AppState, Snapshot},
    sys, tray, window,
};

type Reply = Result<Snapshot, String>;

fn clean_name(name: &str) -> Result<String, String> {
    let name = name.trim();
    if name.is_empty() {
        return Err("E_EMPTY_NAME".into());
    }
    Ok(name.chars().take(40).collect())
}

fn is_supported_image(path: &Path) -> bool {
    path.extension()
        .and_then(|e| e.to_str())
        .map(|e| {
            matches!(
                e.to_ascii_lowercase().as_str(),
                "jpg" | "jpeg" | "png" | "bmp"
            )
        })
        .unwrap_or(false)
}

// ───────────────────────── Window ─────────────────────────

#[tauri::command]
pub fn get_state(state: State<'_, AppState>) -> Snapshot {
    snapshot(&state)
}

/// The page calls this after its first frame; only then is the window shown.
#[tauri::command]
pub fn ui_ready(window: WebviewWindow) {
    let _ = window.show();
    let _ = window.set_focus();
}

// ───────────────────────── Images ─────────────────────────

#[tauri::command(async)]
pub fn set_wallpaper(
    app: AppHandle,
    state: State<'_, AppState>,
    theme: Theme,
    source: String,
) -> Reply {
    let src = Path::new(&source);
    if !is_supported_image(src) {
        return Err("E_BAD_IMAGE".into());
    }

    let id = config::new_id();
    let ext = src
        .extension()
        .and_then(|e| e.to_str())
        .unwrap_or("jpg")
        .to_ascii_lowercase();
    let dest = config::wallpapers_dir(&app)?.join(format!("{}-{id}.{ext}", theme.as_str()));
    let thumb = config::thumbs_dir(&app)?.join(format!("{id}.jpg"));

    let info = imaging::import(src, &dest, &thumb)?;
    let slot = Slot {
        path: dest.to_string_lossy().into_owned(),
        thumb: thumb.to_string_lossy().into_owned(),
        accent: info.accent,
        width: info.width,
        height: info.height,
    };

    let previous = {
        let mut cfg = lock(&state.config);
        let previous = cfg
            .active_mut()
            .ok_or("E_NO_SET")?
            .assign(theme, Some(slot));
        config::save(&app, &cfg)?;
        previous
    };
    if let Some(old) = previous {
        old.remove_files();
    }

    if sys::system_theme() == theme {
        apply_wallpaper(&app, theme)?;
    }
    Ok(snapshot(&state))
}

#[tauri::command(async)]
pub fn clear_wallpaper(app: AppHandle, state: State<'_, AppState>, theme: Theme) -> Reply {
    let previous = {
        let mut cfg = lock(&state.config);
        let previous = cfg.active_mut().ok_or("E_NO_SET")?.assign(theme, None);
        config::save(&app, &cfg)?;
        previous
    };
    if let Some(old) = previous {
        old.remove_files();
    }
    Ok(snapshot(&state))
}

// ───────────────────────── Sets ─────────────────────────

#[tauri::command(async)]
pub fn create_set(app: AppHandle, state: State<'_, AppState>, name: String) -> Reply {
    let name = clean_name(&name)?;
    {
        let mut cfg = lock(&state.config);
        let set = WallpaperSet::new(&name);
        cfg.active_set = set.id.clone();
        cfg.sets.push(set);
        config::save(&app, &cfg)?;
    }
    tray::refresh(&app);
    Ok(snapshot(&state))
}

#[tauri::command(async)]
pub fn rename_set(app: AppHandle, state: State<'_, AppState>, id: String, name: String) -> Reply {
    let name = clean_name(&name)?;
    {
        let mut cfg = lock(&state.config);
        cfg.set_mut(&id).ok_or("E_NO_SET")?.name = name;
        config::save(&app, &cfg)?;
    }
    tray::refresh(&app);
    Ok(snapshot(&state))
}

/// Copy a set, including its image files, so deleting one never breaks the other.
#[tauri::command(async)]
pub fn duplicate_set(
    app: AppHandle,
    state: State<'_, AppState>,
    id: String,
    name: String,
) -> Reply {
    let name = clean_name(&name)?;
    let source = lock(&state.config)
        .sets
        .iter()
        .find(|s| s.id == id)
        .cloned()
        .ok_or("E_NO_SET")?;

    let mut copy = WallpaperSet::new(&name);
    for theme in [Theme::Light, Theme::Dark] {
        let Some(slot) = source.slot(theme) else {
            continue;
        };
        let new_id = config::new_id();
        let ext = Path::new(&slot.path)
            .extension()
            .and_then(|e| e.to_str())
            .unwrap_or("jpg");
        let path = config::wallpapers_dir(&app)?.join(format!("{}-{new_id}.{ext}", theme.as_str()));
        let thumb = config::thumbs_dir(&app)?.join(format!("{new_id}.jpg"));
        fs::copy(&slot.path, &path).map_err(|e| format!("E_COPY: {e}"))?;
        fs::copy(&slot.thumb, &thumb).map_err(|e| format!("E_COPY: {e}"))?;
        copy.assign(
            theme,
            Some(Slot {
                path: path.to_string_lossy().into_owned(),
                thumb: thumb.to_string_lossy().into_owned(),
                ..slot.clone()
            }),
        );
    }

    {
        let mut cfg = lock(&state.config);
        let at = cfg
            .sets
            .iter()
            .position(|s| s.id == id)
            .map_or(cfg.sets.len(), |i| i + 1);
        cfg.sets.insert(at, copy);
        config::save(&app, &cfg)?;
    }
    tray::refresh(&app);
    Ok(snapshot(&state))
}

#[tauri::command(async)]
pub fn delete_set(app: AppHandle, state: State<'_, AppState>, id: String) -> Reply {
    let was_active = {
        let mut cfg = lock(&state.config);
        if cfg.sets.len() <= 1 {
            return Err("E_LAST_SET".into());
        }
        let at = cfg.sets.iter().position(|s| s.id == id).ok_or("E_NO_SET")?;
        let removed = cfg.sets.remove(at);
        for slot in [&removed.light, &removed.dark].into_iter().flatten() {
            slot.remove_files();
        }
        let was_active = cfg.active_set == id;
        cfg.normalize();
        config::save(&app, &cfg)?;
        was_active
    };
    tray::refresh(&app);
    if was_active {
        apply_wallpaper(&app, sys::system_theme())?;
    }
    Ok(snapshot(&state))
}

#[tauri::command(async)]
pub fn activate_set(app: AppHandle, state: State<'_, AppState>, id: String) -> Reply {
    activate(&app, &id)?;
    tray::refresh(&app);
    Ok(snapshot(&state))
}

// ───────────────────────── Settings ─────────────────────────

/// Only the fields that changed are sent.
#[derive(Deserialize, Default)]
#[serde(default)]
pub struct SettingsPatch {
    auto_switch: Option<bool>,
    fit: Option<Fit>,
    app_theme: Option<AppTheme>,
    accent_mode: Option<AccentMode>,
    accent_color: Option<String>,
    language: Option<Language>,
    font_size: Option<FontSize>,
    backdrop: Option<Backdrop>,
    remember_size: Option<bool>,
    start_maximized: Option<bool>,
}

#[tauri::command(async)]
pub fn update_settings(app: AppHandle, state: State<'_, AppState>, patch: SettingsPatch) -> Reply {
    if patch
        .accent_color
        .as_deref()
        .is_some_and(|c| !config::is_hex_color(c))
    {
        return Err("E_BAD_VALUE".into());
    }

    let (mut reapply, mut restyle, mut retray) = (false, false, false);
    {
        let mut cfg = lock(&state.config);
        if let Some(v) = patch.auto_switch {
            cfg.auto_switch = v;
            reapply |= v;
        }
        if let Some(v) = patch.fit {
            cfg.fit = v;
            reapply = true;
        }
        if let Some(v) = patch.app_theme {
            cfg.app_theme = v;
            restyle = true;
        }
        if let Some(v) = patch.backdrop {
            cfg.backdrop = v;
            restyle = true;
        }
        if let Some(v) = patch.accent_mode {
            cfg.accent_mode = v;
        }
        if let Some(v) = patch.accent_color {
            cfg.accent_color = v.to_ascii_uppercase();
        }
        if let Some(v) = patch.language {
            cfg.language = v;
            retray = true;
        }
        if let Some(v) = patch.font_size {
            cfg.font_size = v;
        }
        if let Some(v) = patch.remember_size {
            cfg.remember_size = v;
            cfg.window_size = if v { window::current_size(&app) } else { None };
        }
        if let Some(v) = patch.start_maximized {
            cfg.start_maximized = v;
        }
        config::save(&app, &cfg)?;
    }

    if restyle {
        window::sync_backdrop(&app);
    }
    if retray {
        tray::refresh(&app);
    }
    if reapply {
        apply_wallpaper(&app, sys::system_theme())?;
    }
    Ok(snapshot(&state))
}

/// Back to defaults. Wallpaper sets are kept.
#[tauri::command(async)]
pub fn reset_settings(app: AppHandle, state: State<'_, AppState>) -> Reply {
    {
        let mut cfg = lock(&state.config);
        let mut fresh = Config::default();
        fresh.sets = std::mem::take(&mut cfg.sets);
        fresh.active_set = std::mem::take(&mut cfg.active_set);
        fresh.window_size = cfg.window_size;
        *cfg = fresh;
        cfg.normalize();
        config::save(&app, &cfg)?;
    }
    window::sync_backdrop(&app);
    tray::refresh(&app);
    apply_wallpaper(&app, sys::system_theme())?;
    Ok(snapshot(&state))
}

#[tauri::command(async)]
pub fn apply_now(app: AppHandle) -> Result<(), String> {
    apply_wallpaper(&app, sys::system_theme())
}

// ───────────────────────── Launch at sign-in ─────────────────────────

#[tauri::command(async)]
pub fn get_autostart() -> Result<bool, String> {
    sys::autostart_enabled()
}

#[tauri::command(async)]
pub fn set_autostart(enabled: bool) -> Result<bool, String> {
    sys::set_autostart(enabled)?;
    sys::autostart_enabled()
}
