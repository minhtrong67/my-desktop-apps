//! Window theme, backdrop effects (Mica, Mica Alt, Acrylic, Smoke) and automatic accent color.

use crate::color;
use serde_json::Value;
use tauri::{Theme, WebviewWindow};
use windows::Win32::Foundation::HWND;
use windows::Win32::Graphics::Dwm::{DwmSetWindowAttribute, DWMWINDOWATTRIBUTE};
use winreg::{enums::*, RegKey};

const DWMWA_USE_IMMERSIVE_DARK_MODE: i32 = 20;
const DWMWA_SYSTEMBACKDROP_TYPE: i32 = 38;
const DWMSBT_NONE: i32 = 1;
const DWMSBT_TRANSIENTWINDOW: i32 = 3; // official Acrylic

/// Windows 11 22H2 (build 22621) added the official backdrop API.
const BUILD_BACKDROP_API: u32 = 22621;

fn windows_build() -> u32 {
    RegKey::predef(HKEY_LOCAL_MACHINE)
        .open_subkey(r"SOFTWARE\Microsoft\Windows NT\CurrentVersion")
        .ok()
        .and_then(|k| k.get_value::<String, _>("CurrentBuildNumber").ok())
        .and_then(|s| s.trim().parse().ok())
        .unwrap_or(0)
}

fn set_dwm_attr(window: &WebviewWindow, attr: i32, value: i32) -> bool {
    let Ok(hwnd) = window.hwnd() else {
        return false;
    };
    let hwnd = HWND(hwnd.0 as _);
    unsafe {
        DwmSetWindowAttribute(
            hwnd,
            DWMWINDOWATTRIBUTE(attr),
            &value as *const i32 as *const _,
            std::mem::size_of::<i32>() as u32,
        )
        .is_ok()
    }
}

fn clear_all(window: &WebviewWindow, build: u32) {
    let _ = window_vibrancy::clear_mica(window);
    let _ = window_vibrancy::clear_tabbed(window);
    let _ = window_vibrancy::clear_acrylic(window);
    let _ = window_vibrancy::clear_blur(window);
    if build >= BUILD_BACKDROP_API {
        set_dwm_attr(window, DWMWA_SYSTEMBACKDROP_TYPE, DWMSBT_NONE);
    }
}

fn apply_effect(window: &WebviewWindow, effect: &str, dark: bool, build: u32) -> bool {
    let tint = if dark { (24, 24, 24, 120) } else { (245, 245, 245, 120) };
    match effect {
        "mica" => {
            if window_vibrancy::apply_mica(window, Some(dark)).is_ok() {
                return true;
            }
        }
        "mica-alt" => {
            if window_vibrancy::apply_tabbed(window, Some(dark)).is_ok() {
                return true;
            }
            // Windows 11 21H2 has no Mica Alt: use Mica instead.
            if window_vibrancy::apply_mica(window, Some(dark)).is_ok() {
                return true;
            }
        }
        // Smoke is Acrylic plus a dark haze drawn by the UI.
        "acrylic" | "smoke" => {
            if build >= BUILD_BACKDROP_API {
                set_dwm_attr(window, DWMWA_USE_IMMERSIVE_DARK_MODE, dark as i32);
                if set_dwm_attr(window, DWMWA_SYSTEMBACKDROP_TYPE, DWMSBT_TRANSIENTWINDOW) {
                    return true;
                }
            }
        }
        _ => return false,
    }
    // Older Windows: classic acrylic blur.
    window_vibrancy::apply_acrylic(window, Some(tint)).is_ok()
}

/// Apply theme and backdrop. Returns false when no effect is available (UI then uses solid colors).
pub fn apply(window: &WebviewWindow, theme: &str, effect: &str) -> bool {
    let _ = match theme {
        "light" => window.set_theme(Some(Theme::Light)),
        "dark" => window.set_theme(Some(Theme::Dark)),
        _ => window.set_theme(None),
    };
    let dark = match theme {
        "dark" => true,
        "light" => false,
        _ => window.theme().map(|t| t == Theme::Dark).unwrap_or(false),
    };
    let build = windows_build();
    clear_all(window, build);
    apply_effect(window, effect, dark, build)
}

pub fn apply_saved(window: &WebviewWindow, settings: &Value) {
    let theme = crate::settings::get_str(settings, "theme", "system");
    let effect = crate::settings::get_str(settings, "backdrop", "mica");
    apply(window, theme, effect);
}

#[tauri::command]
pub fn set_appearance(window: WebviewWindow, theme: String, effect: String) -> bool {
    apply(&window, &theme, &effect)
}

// ---------------------------------------------------------------------------
// Automatic accent color (from the wallpaper)
// ---------------------------------------------------------------------------

fn wallpaper_path() -> Option<std::path::PathBuf> {
    // Windows keeps the current wallpaper here, even for slideshows.
    if let Ok(appdata) = std::env::var("APPDATA") {
        let p = std::path::Path::new(&appdata).join(r"Microsoft\Windows\Themes\TranscodedWallpaper");
        if p.exists() {
            return Some(p);
        }
    }
    let key = RegKey::predef(HKEY_CURRENT_USER).open_subkey(r"Control Panel\Desktop").ok()?;
    let path: String = key.get_value("WallPaper").ok()?;
    let p = std::path::PathBuf::from(path);
    p.exists().then_some(p)
}

/// Last result, so the big wallpaper is only decoded again when the file changes.
static ACCENT_CACHE: std::sync::Mutex<Option<(std::path::PathBuf, std::time::SystemTime, Option<[u8; 3]>)>> =
    std::sync::Mutex::new(None);

fn wallpaper_accent() -> Option<[u8; 3]> {
    let path = wallpaper_path()?;
    let modified = std::fs::metadata(&path).and_then(|m| m.modified()).ok();
    if let (Some(modified), Ok(cache)) = (modified, ACCENT_CACHE.lock()) {
        if let Some((p, m, color)) = cache.as_ref() {
            if *p == path && *m == modified {
                return *color;
            }
        }
    }
    let color = decode_accent(&path);
    if let (Some(modified), Ok(mut cache)) = (modified, ACCENT_CACHE.lock()) {
        *cache = Some((path, modified, color));
    }
    color
}

fn decode_accent(path: &std::path::Path) -> Option<[u8; 3]> {
    let img = image::ImageReader::open(path)
        .ok()?
        .with_guessed_format()
        .ok()?
        .decode()
        .ok()?;
    let small = img.thumbnail(96, 96).to_rgb8();
    let pixels: Vec<[u8; 3]> = small.pixels().map(|p| p.0).collect();
    color::dominant_color(&pixels).map(color::normalize_accent)
}

fn system_accent() -> Option<[u8; 3]> {
    let key = RegKey::predef(HKEY_CURRENT_USER)
        .open_subkey(r"Software\Microsoft\Windows\DWM")
        .ok()?;
    let v: u32 = key.get_value("AccentColor").ok()?; // 0xAABBGGRR
    Some([(v & 0xFF) as u8, ((v >> 8) & 0xFF) as u8, ((v >> 16) & 0xFF) as u8])
}

/// "#RRGGBB" picked from the wallpaper, then the Windows accent, then Windows blue.
#[tauri::command]
pub async fn get_auto_accent() -> String {
    tauri::async_runtime::spawn_blocking(|| {
        let rgb = wallpaper_accent()
            .or_else(system_accent)
            .unwrap_or([0x00, 0x78, 0xD4]);
        color::to_hex(rgb)
    })
    .await
    .unwrap_or_else(|_| "#0078D4".to_string())
}
