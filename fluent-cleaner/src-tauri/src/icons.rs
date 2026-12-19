//! App icons. The icon of an executable / icon file is read with the Windows
//! shell, converted to RGBA and returned as a small PNG data URL.

use std::path::{Path, PathBuf};

// ---------- portable helpers (PNG + base64) ----------

fn chunk(out: &mut Vec<u8>, kind: &[u8; 4], data: &[u8]) {
    out.extend_from_slice(&(data.len() as u32).to_be_bytes());
    out.extend_from_slice(kind);
    out.extend_from_slice(data);
    let mut crc = flate2::Crc::new();
    crc.update(kind);
    crc.update(data);
    out.extend_from_slice(&crc.sum().to_be_bytes());
}

pub fn encode_png(w: u32, h: u32, rgba: &[u8]) -> Option<Vec<u8>> {
    use std::io::Write;
    if rgba.len() != (w as usize) * (h as usize) * 4 {
        return None;
    }
    let mut raw = Vec::with_capacity(rgba.len() + h as usize);
    for row in rgba.chunks((w * 4) as usize) {
        raw.push(0); // filter: none
        raw.extend_from_slice(row);
    }
    let mut z = flate2::write::ZlibEncoder::new(Vec::new(), flate2::Compression::fast());
    z.write_all(&raw).ok()?;
    let idat = z.finish().ok()?;

    let mut out = vec![0x89, b'P', b'N', b'G', 0x0d, 0x0a, 0x1a, 0x0a];
    let mut ihdr = Vec::with_capacity(13);
    ihdr.extend_from_slice(&w.to_be_bytes());
    ihdr.extend_from_slice(&h.to_be_bytes());
    ihdr.extend_from_slice(&[8, 6, 0, 0, 0]); // 8-bit RGBA
    chunk(&mut out, b"IHDR", &ihdr);
    chunk(&mut out, b"IDAT", &idat);
    chunk(&mut out, b"IEND", &[]);
    Some(out)
}

pub fn base64(data: &[u8]) -> String {
    const T: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let mut s = String::with_capacity(data.len().div_ceil(3) * 4);
    for c in data.chunks(3) {
        let n = (c[0] as u32) << 16 | (*c.get(1).unwrap_or(&0) as u32) << 8 | *c.get(2).unwrap_or(&0) as u32;
        s.push(T[(n >> 18) as usize & 63] as char);
        s.push(T[(n >> 12) as usize & 63] as char);
        s.push(if c.len() > 1 { T[(n >> 6) as usize & 63] as char } else { '=' });
        s.push(if c.len() > 2 { T[n as usize & 63] as char } else { '=' });
    }
    s
}

// ---------- where does the icon come from? ----------

fn expand_env(s: &str) -> String {
    let mut out = String::new();
    let mut rest = s;
    while let Some(i) = rest.find('%') {
        out.push_str(&rest[..i]);
        let after = &rest[i + 1..];
        match after.find('%') {
            Some(j) => {
                let name = &after[..j];
                match std::env::var(name) {
                    Ok(v) => out.push_str(&v),
                    Err(_) => {
                        out.push('%');
                        out.push_str(name);
                        out.push('%');
                    }
                }
                rest = &after[j + 1..];
            }
            None => {
                out.push('%');
                rest = after;
                break;
            }
        }
    }
    out.push_str(rest);
    out
}

/// Splits `"C:\x\app.exe",3` into a path and an icon index.
pub fn parse_icon_ref(s: &str) -> Option<(String, i32)> {
    let s = expand_env(s.trim());
    if s.is_empty() {
        return None;
    }
    let (path, rest) = if let Some(stripped) = s.strip_prefix('"') {
        let end = stripped.find('"')?;
        (stripped[..end].to_string(), stripped[end + 1..].trim_start_matches(',').trim().to_string())
    } else if let Some((p, i)) = s.rsplit_once(',') {
        if i.trim().parse::<i32>().is_ok() {
            (p.trim().to_string(), i.trim().to_string())
        } else {
            (s.clone(), String::new())
        }
    } else {
        (s.clone(), String::new())
    };
    let idx = rest.parse::<i32>().unwrap_or(0);
    let path = path.trim().to_string();
    if path.is_empty() {
        None
    } else {
        Some((path, idx))
    }
}

/// The executable named in a command line such as `"C:\a b\app.exe" --flag`.
pub fn exe_from_command(cmd: &str) -> Option<String> {
    let c = expand_env(cmd.trim());
    if let Some(rest) = c.strip_prefix('"') {
        return rest.find('"').map(|i| rest[..i].to_string());
    }
    let lower = c.to_lowercase();
    let end = lower.find(".exe").map(|i| i + 4).unwrap_or(c.len());
    let p = c[..end].trim().to_string();
    if p.is_empty() {
        None
    } else {
        Some(p)
    }
}

fn first_exe(dir: &Path) -> Option<PathBuf> {
    let mut best: Option<(u64, PathBuf)> = None;
    for e in std::fs::read_dir(dir).ok()?.flatten() {
        let p = e.path();
        let name = e.file_name().to_string_lossy().to_lowercase();
        if !name.ends_with(".exe") || name.contains("unins") || name.contains("update") || name.contains("crash") {
            continue;
        }
        let len = e.metadata().map(|m| m.len()).unwrap_or(0);
        if best.as_ref().map_or(true, |(l, _)| len > *l) {
            best = Some((len, p));
        }
    }
    best.map(|(_, p)| p)
}

/// Picks the most promising icon source for a registry entry.
pub fn resolve_source(display_icon: &str, location: &str, uninstall: &str) -> Option<(String, i32)> {
    if let Some((p, i)) = parse_icon_ref(display_icon) {
        if Path::new(&p).is_file() {
            return Some((p, i));
        }
    }
    let loc = location.trim().trim_matches('"');
    if !loc.is_empty() && Path::new(loc).is_dir() {
        if let Some(p) = first_exe(Path::new(loc)) {
            return Some((p.to_string_lossy().into_owned(), 0));
        }
    }
    if let Some(p) = exe_from_command(uninstall) {
        let lower = p.to_lowercase();
        // Installers like Inno Setup keep the app icon in unins000.exe.
        if lower.ends_with(".exe") && !lower.contains("msiexec") && !lower.contains("\\windows\\") && Path::new(&p).is_file() {
            return Some((p, 0));
        }
    }
    None
}

pub fn data_url(file: &str, index: i32) -> Option<String> {
    let (w, h, rgba) = imp::icon_rgba(file, index)?;
    let png = encode_png(w, h, &rgba)?;
    Some(format!("data:image/png;base64,{}", base64(&png)))
}

#[cfg(windows)]
mod imp {
    use std::ffi::c_void;
    use std::os::windows::ffi::OsStrExt;
    use std::ptr::null_mut;
    use windows_sys::Win32::Graphics::Gdi::{
        CreateCompatibleDC, DeleteDC, DeleteObject, GetDIBits, GetObjectW, BITMAP, BITMAPINFO, BITMAPINFOHEADER,
        BI_RGB, DIB_RGB_COLORS, HBITMAP, HDC,
    };
    use windows_sys::Win32::UI::Shell::ExtractIconExW;
    use windows_sys::Win32::UI::WindowsAndMessaging::{DestroyIcon, GetIconInfo, HICON, ICONINFO};

    unsafe fn bits(dc: HDC, bmp: HBITMAP, w: i32, h: i32) -> Option<Vec<u8>> {
        let mut bmi: BITMAPINFO = std::mem::zeroed();
        bmi.bmiHeader = BITMAPINFOHEADER {
            biSize: std::mem::size_of::<BITMAPINFOHEADER>() as u32,
            biWidth: w,
            biHeight: -h, // top-down
            biPlanes: 1,
            biBitCount: 32,
            biCompression: BI_RGB,
            biSizeImage: 0,
            biXPelsPerMeter: 0,
            biYPelsPerMeter: 0,
            biClrUsed: 0,
            biClrImportant: 0,
        };
        let mut buf = vec![0u8; (w as usize) * (h as usize) * 4];
        let lines = GetDIBits(dc, bmp, 0, h as u32, buf.as_mut_ptr() as *mut c_void, &mut bmi, DIB_RGB_COLORS);
        if lines == 0 {
            None
        } else {
            Some(buf)
        }
    }

    unsafe fn convert(icon: HICON) -> Option<(u32, u32, Vec<u8>)> {
        let mut info: ICONINFO = std::mem::zeroed();
        if GetIconInfo(icon, &mut info) == 0 {
            return None;
        }
        let result = (|| {
            if info.hbmColor.is_null() {
                return None;
            }
            let mut bm: BITMAP = std::mem::zeroed();
            let got = GetObjectW(info.hbmColor, std::mem::size_of::<BITMAP>() as i32, &mut bm as *mut BITMAP as *mut c_void);
            if got == 0 || bm.bmWidth <= 0 || bm.bmHeight <= 0 || bm.bmWidth > 256 || bm.bmHeight > 256 {
                return None;
            }
            let (w, h) = (bm.bmWidth, bm.bmHeight);
            let dc = CreateCompatibleDC(null_mut());
            if dc.is_null() {
                return None;
            }
            let color = bits(dc, info.hbmColor, w, h);
            let mask = if info.hbmMask.is_null() { None } else { bits(dc, info.hbmMask, w, h) };
            DeleteDC(dc);
            let mut px = color?;
            let has_alpha = px.chunks_exact(4).any(|p| p[3] != 0);
            for (i, p) in px.chunks_exact_mut(4).enumerate() {
                p.swap(0, 2); // BGRA -> RGBA
                if !has_alpha {
                    // Old-style icon: transparency lives in the mask (black = opaque).
                    p[3] = match &mask {
                        Some(m) if m[i * 4] != 0 => 0,
                        _ => 255,
                    };
                }
            }
            Some((w as u32, h as u32, px))
        })();
        if !info.hbmColor.is_null() {
            DeleteObject(info.hbmColor);
        }
        if !info.hbmMask.is_null() {
            DeleteObject(info.hbmMask);
        }
        result
    }

    pub fn icon_rgba(file: &str, index: i32) -> Option<(u32, u32, Vec<u8>)> {
        let wide: Vec<u16> = std::ffi::OsStr::new(file).encode_wide().chain(std::iter::once(0)).collect();
        let mut large: HICON = null_mut();
        let n = unsafe { ExtractIconExW(wide.as_ptr(), index, &mut large, null_mut(), 1) };
        if n == 0 || large.is_null() {
            return None;
        }
        let out = unsafe { convert(large) };
        unsafe {
            DestroyIcon(large);
        }
        out
    }
}

#[cfg(not(windows))]
mod imp {
    pub fn icon_rgba(_: &str, _: i32) -> Option<(u32, u32, Vec<u8>)> {
        None
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_icon_refs() {
        assert_eq!(parse_icon_ref("\"C:\\a b\\x.exe\",2"), Some(("C:\\a b\\x.exe".into(), 2)));
        assert_eq!(parse_icon_ref("C:\\x.exe,-100"), Some(("C:\\x.exe".into(), -100)));
        assert_eq!(parse_icon_ref("C:\\x.ico"), Some(("C:\\x.ico".into(), 0)));
        assert_eq!(parse_icon_ref(""), None);
    }

    #[test]
    fn finds_exe_in_commands() {
        assert_eq!(exe_from_command("\"C:\\a b\\x.exe\" --silent"), Some("C:\\a b\\x.exe".into()));
        assert_eq!(exe_from_command("C:\\x\\y.exe /S"), Some("C:\\x\\y.exe".into()));
    }

    #[test]
    fn base64_matches() {
        assert_eq!(base64(b"Man"), "TWFu");
        assert_eq!(base64(b"Ma"), "TWE=");
        assert_eq!(base64(b"M"), "TQ==");
    }

    #[test]
    fn png_is_valid() {
        let px: Vec<u8> = (0..4 * 4 * 4).map(|i| i as u8).collect();
        let p = encode_png(4, 4, &px).unwrap();
        assert_eq!(&p[..8], &[0x89, b'P', b'N', b'G', 0x0d, 0x0a, 0x1a, 0x0a]);
        std::fs::write(std::env::temp_dir().join("fc_test.png"), &p).unwrap();
    }
}
