use crate::error::{AppError, R};
use windows::core::PCWSTR;
use windows::Win32::UI::Shell::*;
use windows::UI::ViewManagement::{UIColorType, UISettings};

/// Move a file to the Windows Recycle Bin (never a permanent delete).
pub fn recycle(path: &str) -> R<()> {
    let mut wide: Vec<u16> = path.encode_utf16().collect();
    wide.extend_from_slice(&[0, 0]); // double-null terminated list
    let mut op = SHFILEOPSTRUCTW {
        wFunc: FO_DELETE,
        pFrom: PCWSTR(wide.as_ptr()),
        fFlags: (FOF_ALLOWUNDO.0 | FOF_NOCONFIRMATION.0 | FOF_SILENT.0 | FOF_NOERRORUI.0) as u16,
        ..Default::default()
    };
    let rc = unsafe { SHFileOperationW(&mut op) };
    if rc != 0 || op.fAnyOperationsAborted.as_bool() {
        return Err(AppError::new("recycle", format!("Could not move the file to the Recycle Bin (code {rc})")));
    }
    Ok(())
}

/// Windows accent colour as `#rrggbb`.
pub fn accent_color() -> Option<String> {
    let ui = UISettings::new().ok()?;
    let c = ui.GetColorValue(UIColorType::Accent).ok()?;
    Some(format!("#{:02x}{:02x}{:02x}", c.R, c.G, c.B))
}

pub fn user_locale_is_vietnamese() -> bool {
    use windows::Win32::Globalization::GetUserDefaultLocaleName;
    let mut buf = [0u16; 85];
    let n = unsafe { GetUserDefaultLocaleName(&mut buf) };
    n > 0 && String::from_utf16_lossy(&buf[..n as usize - 1]).to_ascii_lowercase().starts_with("vi")
}

pub fn reveal_in_folder(path: &str) {
    let _ = std::process::Command::new("explorer").arg(format!("/select,{}", path.replace('/', "\\"))).spawn();
}

pub fn open_folder(path: &str) {
    let _ = std::process::Command::new("explorer").arg(path.replace('/', "\\")).spawn();
}
