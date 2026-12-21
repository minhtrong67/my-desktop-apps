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

/// Windows "efficiency mode" (EcoQoS): lets Windows run this process on efficient cores at
/// low power. Used while the app only sits in the tray; switched off before every capture.
pub fn set_efficiency(on: bool) {
    use std::ffi::c_void;
    use windows::Win32::System::Threading::*;
    let state = PROCESS_POWER_THROTTLING_STATE {
        Version: PROCESS_POWER_THROTTLING_CURRENT_VERSION,
        ControlMask: PROCESS_POWER_THROTTLING_EXECUTION_SPEED,
        StateMask: if on { PROCESS_POWER_THROTTLING_EXECUTION_SPEED } else { 0 },
    };
    unsafe {
        let _ = SetProcessInformation(
            GetCurrentProcess(),
            ProcessPowerThrottling,
            &state as *const _ as *const c_void,
            std::mem::size_of::<PROCESS_POWER_THROTTLING_STATE>() as u32,
        );
    }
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

/// Open a file with the program the user chose as default in Windows (e.g. Photos).
pub fn open_default(path: &str) -> R<()> {
    use windows::core::{w, HSTRING};
    use windows::Win32::UI::WindowsAndMessaging::SW_SHOWNORMAL;
    let r = unsafe { ShellExecuteW(None, w!("open"), &HSTRING::from(path), None, None, SW_SHOWNORMAL) };
    if (r.0 as isize) <= 32 {
        return Err(AppError::new("open", "Windows could not open this file"));
    }
    Ok(())
}

pub fn reveal_in_folder(path: &str) {
    let _ = std::process::Command::new("explorer").arg(format!("/select,{}", path.replace('/', "\\"))).spawn();
}

pub fn open_folder(path: &str) {
    let _ = std::process::Command::new("explorer").arg(path.replace('/', "\\")).spawn();
}
