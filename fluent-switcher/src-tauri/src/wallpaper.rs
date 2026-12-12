use std::path::Path;

use crate::config::Fit;

/// Đặt wallpaper desktop. `path` phải là đường dẫn tuyệt đối tới jpg/png/bmp.
#[cfg(windows)]
pub fn set(path: &Path, fit: Fit) -> Result<(), String> {
    use std::{iter::once, os::windows::ffi::OsStrExt};
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        SystemParametersInfoW, SPIF_SENDCHANGE, SPIF_UPDATEINIFILE, SPI_SETDESKWALLPAPER,
    };
    use winreg::{enums::HKEY_CURRENT_USER, RegKey};

    if !path.is_file() {
        return Err(format!("Không tìm thấy ảnh: {}", path.display()));
    }

    // Kiểu hiển thị được lưu trong registry; phải ghi trước khi gọi SPI.
    let (style, tile) = match fit {
        Fit::Fill => ("10", "0"),
        Fit::Fit => ("6", "0"),
        Fit::Stretch => ("2", "0"),
        Fit::Tile => ("0", "1"),
        Fit::Center => ("0", "0"),
        Fit::Span => ("22", "0"),
    };
    let (desktop, _) = RegKey::predef(HKEY_CURRENT_USER)
        .create_subkey(r"Control Panel\Desktop")
        .map_err(|e| e.to_string())?;
    desktop
        .set_value("WallpaperStyle", &style)
        .map_err(|e| e.to_string())?;
    desktop
        .set_value("TileWallpaper", &tile)
        .map_err(|e| e.to_string())?;

    let mut wide: Vec<u16> = path.as_os_str().encode_wide().chain(once(0)).collect();
    // SAFETY: `wide` là chuỗi UTF-16 kết thúc bằng NUL và còn sống suốt lệnh gọi.
    let ok = unsafe {
        SystemParametersInfoW(
            SPI_SETDESKWALLPAPER,
            0,
            wide.as_mut_ptr().cast(),
            SPIF_UPDATEINIFILE | SPIF_SENDCHANGE,
        )
    };
    if ok == 0 {
        return Err("Windows từ chối đặt wallpaper (SystemParametersInfoW thất bại).".into());
    }
    Ok(())
}

#[cfg(not(windows))]
pub fn set(path: &Path, _fit: Fit) -> Result<(), String> {
    Err(format!(
        "Đổi wallpaper chỉ hỗ trợ Windows (ảnh: {})",
        path.display()
    ))
}
