//! Screen grabbing with GDI. BitBlt with CAPTUREBLT is used because it returns the
//! composed desktop at the instant of the call, including layered windows, menus,
//! tooltips, the Start menu and notification toasts.
//!
//! Limitations (documented in the README): windows that opt out of capture
//! (WDA_EXCLUDEFROMCAPTURE / DRM content) appear black, and HDR monitors are
//! captured as the SDR tone-mapped desktop that GDI exposes.

use serde::Serialize;
use std::ffi::c_void;
use std::mem::size_of;
use windows::core::BOOL;
use windows::Win32::Foundation::{HWND, LPARAM, POINT, RECT};
use windows::Win32::Graphics::Dwm::{DwmGetWindowAttribute, DWMWA_CLOAKED, DWMWA_EXTENDED_FRAME_BOUNDS};
use windows::Win32::Graphics::Gdi::*;
use windows::Win32::UI::HiDpi::{GetDpiForMonitor, MDT_EFFECTIVE_DPI};
use windows::Win32::UI::WindowsAndMessaging::*;

#[derive(Serialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct MonitorInfo {
    pub index: usize,
    pub x: i32,
    pub y: i32,
    pub w: i32,
    pub h: i32,
    pub scale: f64,
    pub primary: bool,
    pub name: String,
}

#[derive(Serialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct WinInfo {
    pub title: String,
    pub x: i32,
    pub y: i32,
    pub w: i32,
    pub h: i32,
}

/// A frozen monitor image: a ready-to-serve top-down 32-bit BMP (54 byte header + BGRA).
pub struct Shot {
    pub info: MonitorInfo,
    pub bmp: Vec<u8>,
}

pub const BMP_HEADER: usize = 54;

impl Shot {
    pub fn pixels(&self) -> &[u8] {
        &self.bmp[BMP_HEADER..]
    }
}

pub struct Frozen {
    #[allow(dead_code)]
    pub seq: u64,
    pub shots: Vec<Shot>,
}

pub fn display_signature(m: &[MonitorInfo]) -> String {
    m.iter()
        .map(|m| format!("{}:{},{},{}x{}@{:.2}", m.index, m.x, m.y, m.w, m.h, m.scale))
        .collect::<Vec<_>>()
        .join("|")
}

unsafe extern "system" fn monitor_cb(hmon: HMONITOR, _dc: HDC, _r: *mut RECT, lparam: LPARAM) -> BOOL {
    let list = &mut *(lparam.0 as *mut Vec<MonitorInfo>);
    let mut mi = MONITORINFOEXW::default();
    mi.monitorInfo.cbSize = size_of::<MONITORINFOEXW>() as u32;
    if GetMonitorInfoW(hmon, &mut mi as *mut MONITORINFOEXW as *mut MONITORINFO).as_bool() {
        let r = mi.monitorInfo.rcMonitor;
        let (mut dx, mut dy) = (96u32, 96u32);
        let _ = GetDpiForMonitor(hmon, MDT_EFFECTIVE_DPI, &mut dx, &mut dy);
        let len = mi.szDevice.iter().position(|c| *c == 0).unwrap_or(mi.szDevice.len());
        list.push(MonitorInfo {
            index: 0,
            x: r.left,
            y: r.top,
            w: r.right - r.left,
            h: r.bottom - r.top,
            scale: dx as f64 / 96.0,
            primary: mi.monitorInfo.dwFlags & 1 != 0,
            name: String::from_utf16_lossy(&mi.szDevice[..len]),
        });
    }
    BOOL(1)
}

/// Monitors sorted left-to-right, then top-to-bottom, with stable indices.
pub fn enum_monitors() -> Vec<MonitorInfo> {
    let mut list: Vec<MonitorInfo> = Vec::new();
    unsafe {
        let _ = EnumDisplayMonitors(None, None, Some(monitor_cb), LPARAM(&mut list as *mut _ as isize));
    }
    list.sort_by_key(|m| (m.x, m.y));
    for (i, m) in list.iter_mut().enumerate() {
        m.index = i;
    }
    list
}

pub fn cursor_pos() -> (i32, i32) {
    let mut p = POINT::default();
    unsafe {
        let _ = GetCursorPos(&mut p);
    }
    (p.x, p.y)
}

pub fn monitor_at(monitors: &[MonitorInfo], x: i32, y: i32) -> usize {
    monitors
        .iter()
        .find(|m| x >= m.x && x < m.x + m.w && y >= m.y && y < m.y + m.h)
        .map(|m| m.index)
        .unwrap_or(0)
}

fn bmp_header(w: i32, h: i32) -> Vec<u8> {
    let data = (w * h * 4) as u32;
    let mut v = Vec::with_capacity(BMP_HEADER + data as usize);
    v.extend_from_slice(b"BM");
    v.extend_from_slice(&(BMP_HEADER as u32 + data).to_le_bytes());
    v.extend_from_slice(&0u32.to_le_bytes());
    v.extend_from_slice(&(BMP_HEADER as u32).to_le_bytes());
    v.extend_from_slice(&40u32.to_le_bytes());
    v.extend_from_slice(&w.to_le_bytes());
    v.extend_from_slice(&(-h).to_le_bytes()); // negative = top-down
    v.extend_from_slice(&1u16.to_le_bytes());
    v.extend_from_slice(&32u16.to_le_bytes());
    v.extend_from_slice(&0u32.to_le_bytes()); // BI_RGB
    v.extend_from_slice(&data.to_le_bytes());
    v.extend_from_slice(&2835i32.to_le_bytes());
    v.extend_from_slice(&2835i32.to_le_bytes());
    v.extend_from_slice(&0u32.to_le_bytes());
    v.extend_from_slice(&0u32.to_le_bytes());
    v
}

/// Grab a rectangle of the virtual desktop (physical pixels) into a BMP buffer.
pub fn grab_bmp(x: i32, y: i32, w: i32, h: i32) -> Result<Vec<u8>, String> {
    if w <= 0 || h <= 0 {
        return Err("invalid capture size".into());
    }
    unsafe {
        let screen = GetDC(None);
        if screen.is_invalid() {
            return Err("GetDC failed".into());
        }
        let mem = CreateCompatibleDC(Some(screen));
        let bmp = CreateCompatibleBitmap(screen, w, h);
        let old = SelectObject(mem, bmp.into());
        let blt = BitBlt(mem, 0, 0, w, h, Some(screen), x, y, SRCCOPY | CAPTUREBLT);

        let mut out = bmp_header(w, h);
        out.resize(BMP_HEADER + (w * h * 4) as usize, 0);
        let mut bi = BITMAPINFO::default();
        bi.bmiHeader = BITMAPINFOHEADER {
            biSize: size_of::<BITMAPINFOHEADER>() as u32,
            biWidth: w,
            biHeight: -h,
            biPlanes: 1,
            biBitCount: 32,
            biCompression: BI_RGB.0,
            ..Default::default()
        };
        let lines = GetDIBits(
            mem,
            bmp,
            0,
            h as u32,
            Some(out.as_mut_ptr().add(BMP_HEADER) as *mut c_void),
            &mut bi,
            DIB_RGB_COLORS,
        );
        SelectObject(mem, old);
        let _ = DeleteObject(bmp.into());
        let _ = DeleteDC(mem);
        ReleaseDC(None, screen);
        if blt.is_err() || lines == 0 {
            return Err("BitBlt/GetDIBits failed".into());
        }
        for px in out[BMP_HEADER..].chunks_exact_mut(4) {
            px[3] = 255;
        }
        Ok(out)
    }
}

pub fn grab_all(monitors: &[MonitorInfo]) -> Result<Vec<Shot>, String> {
    monitors
        .iter()
        .map(|m| Ok(Shot { info: m.clone(), bmp: grab_bmp(m.x, m.y, m.w, m.h)? }))
        .collect()
}

// ----------------------------------------------------------------------------------
// Window enumeration (used by window capture mode and magnetic snapping)
// ----------------------------------------------------------------------------------

unsafe extern "system" fn win_cb(hwnd: HWND, lparam: LPARAM) -> BOOL {
    let list = &mut *(lparam.0 as *mut Vec<WinInfo>);
    if !IsWindowVisible(hwnd).as_bool() || IsIconic(hwnd).as_bool() {
        return BOOL(1);
    }
    let mut cloaked = 0u32;
    let _ = DwmGetWindowAttribute(hwnd, DWMWA_CLOAKED, &mut cloaked as *mut u32 as *mut c_void, 4);
    if cloaked != 0 {
        return BOOL(1);
    }
    let mut class = [0u16; 64];
    let n = GetClassNameW(hwnd, &mut class) as usize;
    let class = String::from_utf16_lossy(&class[..n]);
    if class == "Progman" || class == "WorkerW" {
        return BOOL(1);
    }
    let mut r = RECT::default();
    if DwmGetWindowAttribute(
        hwnd,
        DWMWA_EXTENDED_FRAME_BOUNDS,
        &mut r as *mut RECT as *mut c_void,
        size_of::<RECT>() as u32,
    )
    .is_err()
    {
        if GetWindowRect(hwnd, &mut r).is_err() {
            return BOOL(1);
        }
    }
    let (w, h) = (r.right - r.left, r.bottom - r.top);
    if w < 24 || h < 24 {
        return BOOL(1);
    }
    let len = GetWindowTextLengthW(hwnd);
    let mut title = String::new();
    if len > 0 {
        let mut buf = vec![0u16; len as usize + 1];
        let n = GetWindowTextW(hwnd, &mut buf) as usize;
        title = String::from_utf16_lossy(&buf[..n]);
    }
    let ex = GetWindowLongW(hwnd, GWL_EXSTYLE) as u32;
    if title.is_empty() && ex & WS_EX_TOOLWINDOW.0 != 0 {
        return BOOL(1);
    }
    if title.is_empty() {
        title = class;
    }
    list.push(WinInfo { title, x: r.left, y: r.top, w, h });
    BOOL(1)
}

/// Visible top-level windows in z-order (front to back).
pub fn list_windows() -> Vec<WinInfo> {
    let mut list: Vec<WinInfo> = Vec::new();
    unsafe {
        let _ = EnumWindows(Some(win_cb), LPARAM(&mut list as *mut _ as isize));
    }
    list
}
