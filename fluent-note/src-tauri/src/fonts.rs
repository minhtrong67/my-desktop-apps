//! Installed font families, read through GDI (no extra crate).
#[cfg(windows)]
pub fn list() -> Vec<String> {
    use std::{collections::BTreeSet, ffi::c_void};

    #[repr(C)]
    struct LogFontW {
        metrics: [i32; 5],
        flags: [u8; 8], // flags[3] is lfCharSet
        face: [u16; 32],
    }
    type Callback = unsafe extern "system" fn(*const LogFontW, *const c_void, u32, isize) -> i32;

    #[link(name = "user32")]
    extern "system" {
        fn GetDC(window: isize) -> isize;
        fn ReleaseDC(window: isize, dc: isize) -> i32;
    }
    #[link(name = "gdi32")]
    extern "system" {
        fn EnumFontFamiliesExW(dc: isize, font: *const LogFontW, cb: Callback, param: isize, flags: u32) -> i32;
    }
    unsafe extern "system" fn add(font: *const LogFontW, _: *const c_void, kind: u32, param: isize) -> i32 {
        let face = &(*font).face;
        let len = face.iter().position(|&c| c == 0).unwrap_or(face.len());
        let name = String::from_utf16_lossy(&face[..len]);
        // names starting with "@" are the vertical variants
        // 1 = RASTER_FONTTYPE: old bitmap fonts that the webview cannot draw
        if kind & 1 == 0 && !name.starts_with('@') {
            (*(param as *mut BTreeSet<String>)).insert(name);
        }
        1
    }

    let mut set = BTreeSet::new();
    let query = LogFontW { metrics: [0; 5], flags: [0, 0, 0, 1, 0, 0, 0, 0], face: [0; 32] };
    // SAFETY: `query` and `set` outlive the synchronous enumeration; the DC is released afterwards.
    unsafe {
        let dc = GetDC(0);
        EnumFontFamiliesExW(dc, &query, add, &mut set as *mut _ as isize, 0);
        ReleaseDC(0, dc);
    }
    set.into_iter().collect()
}

#[cfg(not(windows))]
pub fn list() -> Vec<String> {
    Vec::new()
}
