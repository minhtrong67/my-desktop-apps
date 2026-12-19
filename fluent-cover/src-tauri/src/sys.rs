//! Thin Win32 helpers. Handles are passed around as `isize` so the code does
//! not depend on how a given crate version represents `HWND`.
use std::ffi::c_void;
use windows_sys::Win32::Foundation::{HWND, POINT, RECT};
use windows_sys::Win32::Graphics::Dwm::{DwmGetWindowAttribute, DWMWA_EXTENDED_FRAME_BOUNDS};
use windows_sys::Win32::System::SystemInformation::GetTickCount;
use windows_sys::Win32::System::Threading::GetCurrentProcessId;
use windows_sys::Win32::UI::Input::KeyboardAndMouse::{GetLastInputInfo, LASTINPUTINFO};
use windows_sys::Win32::UI::WindowsAndMessaging::*;

pub type Rc = (i32, i32, i32, i32); // x, y, width, height

#[inline]
fn hw(h: isize) -> HWND {
    h as _
}

#[inline]
fn id(h: HWND) -> isize {
    h as isize
}

pub enum Z {
    Topmost,
    Top,
    After(isize),
    Keep,
}

/// Hide from Alt+Tab / taskbar; optionally never take focus.
pub fn tune_style(h: isize, no_activate: bool) {
    unsafe {
        let w = hw(h);
        let mut ex = GetWindowLongPtrW(w, GWL_EXSTYLE) as u32;
        ex |= WS_EX_TOOLWINDOW;
        ex &= !WS_EX_APPWINDOW;
        if no_activate {
            ex |= WS_EX_NOACTIVATE;
        }
        SetWindowLongPtrW(w, GWL_EXSTYLE, ex as isize);
    }
}

/// Position in physical pixels without activating the window.
pub fn place(h: isize, r: Rc, z: Z, show: bool) {
    unsafe {
        let (after, mut flags) = match z {
            Z::Topmost => (HWND_TOPMOST, SWP_NOACTIVATE),
            Z::Top => (HWND_TOP, SWP_NOACTIVATE),
            Z::After(a) => (hw(a), SWP_NOACTIVATE),
            Z::Keep => (hw(0), SWP_NOACTIVATE | SWP_NOZORDER),
        };
        if show {
            flags |= SWP_SHOWWINDOW;
        }
        SetWindowPos(hw(h), after, r.0, r.1, r.2, r.3, flags);
    }
}

pub fn hide(h: isize) {
    unsafe {
        ShowWindow(hw(h), SW_HIDE);
    }
}

pub fn is_window(h: isize) -> bool {
    unsafe { IsWindow(hw(h)) != 0 }
}

pub fn is_minimized(h: isize) -> bool {
    unsafe { IsIconic(hw(h)) != 0 }
}

pub fn is_visible(h: isize) -> bool {
    unsafe { IsWindowVisible(hw(h)) != 0 }
}

/// Visible bounds of a window (without the invisible resize borders).
pub fn bounds(h: isize) -> Option<Rc> {
    unsafe {
        let mut r: RECT = std::mem::zeroed();
        let hr = DwmGetWindowAttribute(
            hw(h),
            DWMWA_EXTENDED_FRAME_BOUNDS as _,
            &mut r as *mut RECT as *mut c_void,
            std::mem::size_of::<RECT>() as u32,
        );
        if hr != 0 && GetWindowRect(hw(h), &mut r) == 0 {
            return None;
        }
        Some((r.left, r.top, r.right - r.left, r.bottom - r.top))
    }
}

pub fn prev(h: isize) -> isize {
    unsafe { id(GetWindow(hw(h), GW_HWNDPREV)) }
}

pub fn title(h: isize) -> String {
    unsafe {
        let n = GetWindowTextLengthW(hw(h));
        if n <= 0 {
            return String::new();
        }
        let mut buf = vec![0u16; n as usize + 1];
        let got = GetWindowTextW(hw(h), buf.as_mut_ptr(), buf.len() as i32);
        String::from_utf16_lossy(&buf[..got.max(0) as usize])
    }
}

fn class_name(h: isize) -> String {
    unsafe {
        let mut buf = [0u16; 96];
        let n = GetClassNameW(hw(h), buf.as_mut_ptr(), buf.len() as i32);
        String::from_utf16_lossy(&buf[..n.max(0) as usize])
    }
}

pub fn is_ours(h: isize) -> bool {
    unsafe {
        let mut pid = 0u32;
        GetWindowThreadProcessId(hw(h), &mut pid);
        pid == GetCurrentProcessId()
    }
}

pub fn is_shell(h: isize) -> bool {
    matches!(
        class_name(h).as_str(),
        "Shell_TrayWnd" | "Shell_SecondaryTrayWnd" | "Progman" | "WorkerW"
    )
}

pub fn root_window_at(x: i32, y: i32) -> isize {
    unsafe {
        let h = WindowFromPoint(POINT { x, y });
        if id(h) == 0 {
            return 0;
        }
        id(GetAncestor(h, GA_ROOT))
    }
}

pub fn cursor_pos() -> (i32, i32) {
    unsafe {
        let mut p = POINT { x: 0, y: 0 };
        GetCursorPos(&mut p);
        (p.x, p.y)
    }
}

/// Milliseconds since the last keyboard or mouse input.
pub fn idle_ms() -> u32 {
    unsafe {
        let mut lii = LASTINPUTINFO { cbSize: std::mem::size_of::<LASTINPUTINFO>() as u32, dwTime: 0 };
        if GetLastInputInfo(&mut lii) == 0 {
            return 0;
        }
        GetTickCount().wrapping_sub(lii.dwTime)
    }
}

pub fn is_topmost(h: isize) -> bool {
    unsafe { (GetWindowLongPtrW(hw(h), GWL_EXSTYLE) as u32 & WS_EX_TOPMOST) != 0 }
}
