use base64::{engine::general_purpose::STANDARD, Engine};
use std::{ffi::c_void, mem::size_of};
use windows::{core::HSTRING, Win32::{Foundation::{HWND, LPARAM, SIZE}, Graphics::Gdi::*, System::Com::*, UI::Shell::*}};

const N: i32 = 32;

/// Icon mà Explorer hiển thị cho đường dẫn, dạng data URL PNG.
#[tauri::command(async)]
pub fn icon(app: tauri::AppHandle, path: String) -> Option<String> {
    use tauri::Manager;
    // Icon mặc định của Windows cho "một file bất kỳ" và "một thư mục bất kỳ"
    let path = match path.as_str() {
        "@file" | "@folder" => {
            let dir = app.path().app_data_dir().ok()?;
            let _ = std::fs::create_dir_all(&dir);
            if path == "@folder" { dir.to_string_lossy().into_owned() } else {
                let f = dir.join("generic.fluentfile");
                if !f.exists() { std::fs::File::create(&f).ok()?; }
                f.to_string_lossy().into_owned()
            }
        }
        _ => path,
    };
    let mut px = vec![0u8; (N * N * 4) as usize];
    unsafe {
        let _ = CoInitializeEx(None, COINIT_APARTMENTTHREADED);
        let item: IShellItemImageFactory = SHCreateItemFromParsingName(&HSTRING::from(path.replace('/', "\\")), None).ok()?;
        let bmp = item.GetImage(SIZE { cx: N, cy: N }, SIIGBF_ICONONLY).or_else(|_| item.GetImage(SIZE { cx: N, cy: N }, SIIGBF_BIGGERSIZEOK)).ok()?;
        let mut info = BITMAPINFO::default();
        info.bmiHeader = BITMAPINFOHEADER { biSize: size_of::<BITMAPINFOHEADER>() as u32, biWidth: N, biHeight: -N, biPlanes: 1, biBitCount: 32, ..Default::default() };
        let dc = GetDC(HWND::default());
        let lines = GetDIBits(dc, bmp, 0, N as u32, Some(px.as_mut_ptr() as *mut c_void), &mut info, DIB_RGB_COLORS);
        ReleaseDC(HWND::default(), dc);
        let _ = DeleteObject(bmp);
        if lines == 0 { return None; }
    }
    // BGRA (đã nhân alpha) -> RGBA
    for p in px.chunks_exact_mut(4) {
        p.swap(0, 2);
        let a = p[3] as u32;
        if a > 0 { for c in &mut p[..3] { *c = (*c as u32 * 255 / a).min(255) as u8; } }
    }
    let mut out = Vec::new();
    let mut enc = png::Encoder::new(&mut out, N as u32, N as u32);
    enc.set_color(png::ColorType::Rgba);
    enc.set_depth(png::BitDepth::Eight);
    enc.write_header().ok()?.write_image_data(&px).ok()?;
    Some(format!("data:image/png;base64,{}", STANDARD.encode(out)))
}

unsafe extern "system" fn font_cb(lf: *const LOGFONTW, _: *const TEXTMETRICW, _: u32, l: LPARAM) -> i32 {
    let set = &mut *(l.0 as *mut std::collections::BTreeSet<String>);
    let n = &(*lf).lfFaceName;
    let s = String::from_utf16_lossy(&n[..n.iter().position(|&c| c == 0).unwrap_or(n.len())]);
    if !s.starts_with('@') { set.insert(s); }
    1
}

/// Danh sách font đã cài trên máy.
#[tauri::command]
pub fn fonts() -> Vec<String> {
    let mut set = std::collections::BTreeSet::<String>::new();
    unsafe {
        let dc = GetDC(HWND::default());
        let lf = LOGFONTW { lfCharSet: DEFAULT_CHARSET, ..Default::default() };
        EnumFontFamiliesExW(dc, &lf, Some(font_cb), LPARAM(&mut set as *mut _ as isize), 0);
        ReleaseDC(HWND::default(), dc);
    }
    set.into_iter().collect()
}
