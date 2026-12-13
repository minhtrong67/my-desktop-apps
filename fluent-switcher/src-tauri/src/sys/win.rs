//! Windows implementation.
//!
//! Packaged (MSIX) apps get their registry writes and AppData redirected, so anything other
//! processes must see goes through a real Windows API instead:
//! - wallpaper: `IDesktopWallpaper` (no registry write)
//! - launch at sign-in: the manifest's `StartupTask` (the Run key is used only when unpackaged)

use std::{iter::once, path::Path, sync::OnceLock};

use windows::{
    core::{HSTRING, PCWSTR},
    Win32::{
        Foundation::APPMODEL_ERROR_NO_PACKAGE,
        Globalization::GetUserDefaultUILanguage,
        Storage::Packaging::Appx::GetCurrentPackageFullName,
        System::Com::{
            CoCreateInstance, CoInitializeEx, CoUninitialize, CLSCTX_ALL, COINIT_APARTMENTTHREADED,
        },
        UI::{
            Shell::{
                DesktopWallpaper, IDesktopWallpaper, DESKTOP_WALLPAPER_POSITION, DWPOS_CENTER,
                DWPOS_FILL, DWPOS_FIT, DWPOS_SPAN, DWPOS_STRETCH, DWPOS_TILE,
            },
            WindowsAndMessaging::{
                SystemParametersInfoW, SPIF_SENDCHANGE, SPIF_UPDATEINIFILE, SPI_SETDESKWALLPAPER,
            },
        },
    },
};
use winreg::{
    enums::{HKEY_CURRENT_USER, HKEY_LOCAL_MACHINE},
    RegKey,
};

use super::winrt;
use crate::config::{Fit, Theme};

const PERSONALIZE: &str = r"Software\Microsoft\Windows\CurrentVersion\Themes\Personalize";
const RUN_KEY: &str = r"Software\Microsoft\Windows\CurrentVersion\Run";
const RUN_VALUE: &str = "FluentSwitcher";

// ───────────────────────── System info ─────────────────────────

/// Windows "Choose your mode" for apps. Reads are never redirected, even when packaged.
pub fn system_theme() -> Theme {
    RegKey::predef(HKEY_CURRENT_USER)
        .open_subkey(PERSONALIZE)
        .and_then(|key| key.get_value::<u32, _>("AppsUseLightTheme"))
        .map(|v| if v == 0 { Theme::Dark } else { Theme::Light })
        .unwrap_or(Theme::Light)
}

/// The Windows accent colour as `#RRGGBB`.
pub fn system_accent() -> Option<String> {
    let dwm = RegKey::predef(HKEY_CURRENT_USER)
        .open_subkey(r"Software\Microsoft\Windows\DWM")
        .ok()?;
    if let Ok(v) = dwm.get_value::<u32, _>("AccentColor") {
        // Stored as 0xAABBGGRR.
        let (r, g, b) = (v & 0xFF, (v >> 8) & 0xFF, (v >> 16) & 0xFF);
        return Some(format!("#{r:02X}{g:02X}{b:02X}"));
    }
    // Stored as 0xAARRGGBB.
    let v = dwm.get_value::<u32, _>("ColorizationColor").ok()?;
    let (r, g, b) = ((v >> 16) & 0xFF, (v >> 8) & 0xFF, v & 0xFF);
    Some(format!("#{r:02X}{g:02X}{b:02X}"))
}

/// Windows build number, e.g. 22631. Decides which window materials exist.
pub fn build_number() -> u32 {
    static BUILD: OnceLock<u32> = OnceLock::new();
    *BUILD.get_or_init(|| {
        RegKey::predef(HKEY_LOCAL_MACHINE)
            .open_subkey(r"SOFTWARE\Microsoft\Windows NT\CurrentVersion")
            .and_then(|key| key.get_value::<String, _>("CurrentBuildNumber"))
            .ok()
            .and_then(|s| s.trim().parse().ok())
            .unwrap_or(0)
    })
}

/// `true` when running from an installed MSIX package.
pub fn is_packaged() -> bool {
    static PACKAGED: OnceLock<bool> = OnceLock::new();
    *PACKAGED.get_or_init(|| {
        let mut len = 0u32;
        // SAFETY: a null buffer with a zero length only asks for the required size.
        let rc = unsafe { GetCurrentPackageFullName(&mut len, None) };
        rc != APPMODEL_ERROR_NO_PACKAGE
    })
}

/// `true` when Windows started us at sign-in, so we should stay in the tray.
pub fn started_at_login() -> bool {
    std::env::args().any(|a| a == "--minimized")
        || (is_packaged() && winrt::launched_by_startup_task())
}

/// The user's Windows display language is Vietnamese.
pub fn ui_language_is_vietnamese() -> bool {
    const LANG_VIETNAMESE: u16 = 0x2A;
    // SAFETY: no arguments, returns a plain LANGID.
    let id = unsafe { GetUserDefaultUILanguage() };
    id & 0x3FF == LANG_VIETNAMESE
}

// ───────────────────────── Wallpaper ─────────────────────────

/// Calls `CoUninitialize` on drop, but only if this guard's `CoInitializeEx` succeeded.
struct ComGuard(bool);

impl ComGuard {
    fn new() -> Self {
        // SAFETY: balanced by `CoUninitialize` in `Drop` when initialisation succeeded.
        let hr = unsafe { CoInitializeEx(None, COINIT_APARTMENTTHREADED) };
        ComGuard(hr.is_ok())
    }
}

impl Drop for ComGuard {
    fn drop(&mut self) {
        if self.0 {
            // SAFETY: pairs with the successful `CoInitializeEx` above.
            unsafe { CoUninitialize() };
        }
    }
}

fn position(fit: Fit) -> DESKTOP_WALLPAPER_POSITION {
    match fit {
        Fit::Fill => DWPOS_FILL,
        Fit::Contain => DWPOS_FIT,
        Fit::Stretch => DWPOS_STRETCH,
        Fit::Tile => DWPOS_TILE,
        Fit::Center => DWPOS_CENTER,
        Fit::Span => DWPOS_SPAN,
    }
}

fn set_with_com(path: &Path, fit: Fit) -> windows::core::Result<()> {
    let _com = ComGuard::new(); // declared first, so it is released last
                                // SAFETY: standard COM activation; the interface is released when `wallpaper` drops.
    let wallpaper: IDesktopWallpaper =
        unsafe { CoCreateInstance(&DesktopWallpaper, None, CLSCTX_ALL)? };
    let text = path.to_string_lossy();
    let file = HSTRING::from(&*text);
    // SAFETY: valid interface; a null monitor id applies the image to every monitor.
    unsafe {
        wallpaper.SetPosition(position(fit))?;
        wallpaper.SetWallpaper(PCWSTR::null(), &file)?;
    }
    Ok(())
}

/// Older and simpler call, used only if COM is unavailable. It cannot change the fit.
fn set_with_spi(path: &Path) -> Result<(), String> {
    let mut wide: Vec<u16> = path
        .to_string_lossy()
        .encode_utf16()
        .chain(once(0))
        .collect();
    // SAFETY: `wide` is a NUL-terminated UTF-16 string that outlives the call.
    unsafe {
        SystemParametersInfoW(
            SPI_SETDESKWALLPAPER,
            0,
            Some(wide.as_mut_ptr().cast()),
            SPIF_UPDATEINIFILE | SPIF_SENDCHANGE,
        )
    }
    .map_err(|_| "E_WALLPAPER_FAILED".to_string())
}

/// Set the desktop wallpaper on every monitor.
pub fn set_wallpaper(path: &Path, fit: Fit) -> Result<(), String> {
    if !path.is_file() {
        return Err("E_WALLPAPER_MISSING".into());
    }
    match set_with_com(path, fit) {
        Ok(()) => Ok(()),
        Err(_) => set_with_spi(path),
    }
}

// ───────────────────────── Launch at sign-in ─────────────────────────

pub fn autostart_enabled() -> Result<bool, String> {
    if is_packaged() {
        return winrt::startup_enabled();
    }
    Ok(RegKey::predef(HKEY_CURRENT_USER)
        .open_subkey(RUN_KEY)
        .and_then(|key| key.get_value::<String, _>(RUN_VALUE))
        .is_ok())
}

pub fn set_autostart(enabled: bool) -> Result<(), String> {
    if is_packaged() {
        return winrt::set_startup(enabled);
    }

    let (key, _) = RegKey::predef(HKEY_CURRENT_USER)
        .create_subkey(RUN_KEY)
        .map_err(|_| "E_STARTUP_FAILED".to_string())?;
    if enabled {
        let exe = std::env::current_exe().map_err(|_| "E_STARTUP_FAILED".to_string())?;
        key.set_value(RUN_VALUE, &format!("\"{}\" --minimized", exe.display()))
            .map_err(|_| "E_STARTUP_FAILED".to_string())
    } else {
        match key.delete_value(RUN_VALUE) {
            Ok(()) => Ok(()),
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(()),
            Err(_) => Err("E_STARTUP_FAILED".into()),
        }
    }
}
