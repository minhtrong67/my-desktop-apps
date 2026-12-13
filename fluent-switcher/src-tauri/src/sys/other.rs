//! Stand-ins for non-Windows hosts. They exist so the project can be built and checked anywhere.

use std::path::Path;

use crate::config::{Fit, Theme};

pub fn system_theme() -> Theme {
    Theme::Light
}

pub fn system_accent() -> Option<String> {
    None
}

/// Windows build number; `0` means "not Windows".
pub fn build_number() -> u32 {
    0
}

pub fn is_packaged() -> bool {
    false
}

pub fn started_at_login() -> bool {
    std::env::args().any(|a| a == "--minimized")
}

pub fn ui_language_is_vietnamese() -> bool {
    false
}

pub fn set_wallpaper(_path: &Path, _fit: Fit) -> Result<(), String> {
    Err("E_UNSUPPORTED_OS".into())
}

pub fn autostart_enabled() -> Result<bool, String> {
    Ok(false)
}

pub fn set_autostart(_enabled: bool) -> Result<(), String> {
    Err("E_UNSUPPORTED_OS".into())
}
