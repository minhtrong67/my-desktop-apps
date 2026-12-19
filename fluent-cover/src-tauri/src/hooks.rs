//! Low-level keyboard / mouse hooks, installed only while they are needed:
//!  * keyboard: block Alt+Tab, Win+Tab, Alt+Esc while the screen is covered
//!    (Win+L and Fluent Cover's own hotkeys keep working);
//!  * keyboard + mouse: "pick a window" mode.
use std::sync::{
    atomic::{AtomicBool, AtomicIsize, AtomicU32, Ordering::Relaxed},
    mpsc::{channel, Sender},
    Mutex,
};
use windows_sys::Win32::Foundation::{LPARAM, LRESULT, WPARAM};
use windows_sys::Win32::System::LibraryLoader::GetModuleHandleW;
use windows_sys::Win32::System::Threading::GetCurrentThreadId;
use windows_sys::Win32::UI::Input::KeyboardAndMouse::{
    GetAsyncKeyState, VK_ESCAPE, VK_LWIN, VK_RWIN, VK_TAB,
};
use windows_sys::Win32::UI::WindowsAndMessaging::*;

pub enum PickEvt {
    Click(i32, i32),
    Cancel,
}

static PROTECT: AtomicBool = AtomicBool::new(false);
static PICKING: AtomicBool = AtomicBool::new(false);
static SWALLOW_UP: AtomicBool = AtomicBool::new(false);
static KBD: AtomicIsize = AtomicIsize::new(0);
static MOUSE: AtomicIsize = AtomicIsize::new(0);
static THREAD: AtomicU32 = AtomicU32::new(0);
static PICK_TX: Mutex<Option<Sender<PickEvt>>> = Mutex::new(None);

const M_KBD_ON: u32 = WM_APP + 1;
const M_KBD_OFF: u32 = WM_APP + 2;
const M_MOUSE_ON: u32 = WM_APP + 3;
const M_MOUSE_OFF: u32 = WM_APP + 4;

fn send(evt: PickEvt) {
    if let Ok(g) = PICK_TX.lock() {
        if let Some(tx) = g.as_ref() {
            let _ = tx.send(evt);
        }
    }
}

fn key_down(vk: u16) -> bool {
    unsafe { (GetAsyncKeyState(vk as i32) as u16 & 0x8000) != 0 }
}

unsafe extern "system" fn kbd_proc(code: i32, wparam: WPARAM, lparam: LPARAM) -> LRESULT {
    if code == HC_ACTION as i32 {
        let k = &*(lparam as *const KBDLLHOOKSTRUCT);
        let msg = wparam as u32;
        let down = msg == WM_KEYDOWN || msg == WM_SYSKEYDOWN;
        let vk = k.vkCode;

        if PICKING.load(Relaxed) && vk == VK_ESCAPE as u32 {
            if down {
                send(PickEvt::Cancel);
            }
            return 1;
        }

        if PROTECT.load(Relaxed) && down {
            let alt = (k.flags & LLKHF_ALTDOWN) != 0;
            let win = key_down(VK_LWIN) || key_down(VK_RWIN);
            let blocked = (vk == VK_TAB as u32 && (alt || win)) || (vk == VK_ESCAPE as u32 && alt);
            if blocked {
                return 1;
            }
        }
    }
    CallNextHookEx(0 as _, code, wparam, lparam)
}

unsafe extern "system" fn mouse_proc(code: i32, wparam: WPARAM, lparam: LPARAM) -> LRESULT {
    if code == HC_ACTION as i32 && PICKING.load(Relaxed) {
        let m = &*(lparam as *const MSLLHOOKSTRUCT);
        match wparam as u32 {
            WM_LBUTTONDOWN => {
                PICKING.store(false, Relaxed);
                SWALLOW_UP.store(true, Relaxed);
                send(PickEvt::Click(m.pt.x, m.pt.y));
                return 1;
            }
            WM_RBUTTONDOWN | WM_RBUTTONUP | WM_MBUTTONDOWN | WM_MBUTTONUP => return 1,
            _ => {}
        }
    }
    if code == HC_ACTION as i32 && wparam as u32 == WM_LBUTTONUP && SWALLOW_UP.swap(false, Relaxed) {
        return 1;
    }
    CallNextHookEx(0 as _, code, wparam, lparam)
}

/// Starts the dedicated hook thread (idle until a hook is requested).
pub fn init() {
    let (tx, rx) = channel();
    std::thread::spawn(move || unsafe {
        let mut msg: MSG = std::mem::zeroed();
        // Force creation of this thread's message queue before announcing it.
        PeekMessageW(&mut msg, 0 as _, 0, 0, PM_NOREMOVE);
        let _ = tx.send(GetCurrentThreadId());
        let module = GetModuleHandleW(std::ptr::null());
        while GetMessageW(&mut msg, 0 as _, 0, 0) > 0 {
            match msg.message {
                M_KBD_ON => {
                    if KBD.load(Relaxed) == 0 {
                        let h = SetWindowsHookExW(WH_KEYBOARD_LL, Some(kbd_proc), module, 0);
                        KBD.store(h as isize, Relaxed);
                    }
                }
                M_KBD_OFF => {
                    let h = KBD.swap(0, Relaxed);
                    if h != 0 {
                        UnhookWindowsHookEx(h as _);
                    }
                }
                M_MOUSE_ON => {
                    if MOUSE.load(Relaxed) == 0 {
                        let h = SetWindowsHookExW(WH_MOUSE_LL, Some(mouse_proc), module, 0);
                        MOUSE.store(h as isize, Relaxed);
                    }
                }
                M_MOUSE_OFF => {
                    let h = MOUSE.swap(0, Relaxed);
                    if h != 0 {
                        UnhookWindowsHookEx(h as _);
                    }
                }
                _ => {}
            }
        }
    });
    if let Ok(t) = rx.recv() {
        THREAD.store(t, Relaxed);
    }
}

fn post(m: u32) {
    let t = THREAD.load(Relaxed);
    if t != 0 {
        unsafe {
            PostThreadMessageW(t, m, 0, 0);
        }
    }
}

fn sync() {
    let kbd = PROTECT.load(Relaxed) || PICKING.load(Relaxed);
    post(if kbd { M_KBD_ON } else { M_KBD_OFF });
    post(if PICKING.load(Relaxed) { M_MOUSE_ON } else { M_MOUSE_OFF });
}

/// Enable / disable Alt+Tab & Win+Tab blocking.
pub fn set_protect(on: bool) {
    PROTECT.store(on, Relaxed);
    sync();
}

/// Starts pick mode and returns the receiver for the result.
pub fn begin_pick() -> std::sync::mpsc::Receiver<PickEvt> {
    let (tx, rx) = channel();
    if let Ok(mut g) = PICK_TX.lock() {
        *g = Some(tx);
    }
    PICKING.store(true, Relaxed);
    sync();
    rx
}

pub fn end_pick() {
    PICKING.store(false, Relaxed);
    if let Ok(mut g) = PICK_TX.lock() {
        *g = None;
    }
    sync();
}
