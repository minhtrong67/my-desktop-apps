//! Window material (Mica) and theme.
use crate::settings::Settings;
use tauri::{
    utils::config::WindowEffectsConfig,
    window::{Effect, EffectsBuilder},
    AppHandle, Manager, Theme, WebviewWindow,
};

/// Mica needs Windows 11 (build 22000+).
#[cfg(windows)]
pub fn is_win11() -> bool {
    #[repr(C)]
    struct OsVersionInfo {
        size: u32,
        major: u32,
        minor: u32,
        build: u32,
        platform: u32,
        csd: [u16; 128],
    }
    #[link(name = "ntdll")]
    extern "system" {
        fn RtlGetVersion(info: *mut OsVersionInfo) -> i32;
    }
    let mut info = OsVersionInfo {
        size: std::mem::size_of::<OsVersionInfo>() as u32,
        major: 0,
        minor: 0,
        build: 0,
        platform: 0,
        csd: [0; 128],
    };
    unsafe { RtlGetVersion(&mut info) == 0 && info.build >= 22000 }
}

#[cfg(not(windows))]
pub fn is_win11() -> bool {
    false
}

pub fn apply(window: &WebviewWindow, s: &Settings) {
    let theme = match s.theme.as_str() {
        "dark" => Some(Theme::Dark),
        "light" => Some(Theme::Light),
        _ => None,
    };
    let _ = window.set_theme(theme);
    // Mica on Windows 11; older Windows gets a solid color from the page.
    if is_win11() {
        let _ = window.set_effects(None::<WindowEffectsConfig>);
        let _ = window.set_effects(EffectsBuilder::new().effect(Effect::Mica).build());
    }
}

pub fn apply_all(app: &AppHandle, s: &Settings) {
    for (_, w) in app.webview_windows() {
        apply(&w, s);
    }
}

/// Windows accent colour as `#RRGGBB`.
#[cfg(windows)]
pub fn system_accent() -> Option<String> {
    use winreg::{enums::HKEY_CURRENT_USER, RegKey};
    let key = RegKey::predef(HKEY_CURRENT_USER)
        .open_subkey(r"Software\Microsoft\Windows\CurrentVersion\Explorer\Accent")
        .ok()?;
    let v: u32 = key.get_value("AccentColorMenu").ok()?;
    Some(format!("#{:02X}{:02X}{:02X}", v & 0xFF, (v >> 8) & 0xFF, (v >> 16) & 0xFF))
}

#[cfg(not(windows))]
pub fn system_accent() -> Option<String> {
    None
}

/// True when the Windows display language is Vietnamese.
#[cfg(windows)]
pub fn system_is_vietnamese() -> bool {
    #[link(name = "kernel32")]
    extern "system" {
        fn GetUserDefaultUILanguage() -> u16;
    }
    (unsafe { GetUserDefaultUILanguage() } & 0x3ff) == 0x2a
}

#[cfg(not(windows))]
pub fn system_is_vietnamese() -> bool {
    false
}
