//! Global shortcuts through a low-level keyboard hook.
//!
//! `RegisterHotKey` cannot claim combinations that Windows reserves (Win+Shift+S,
//! PrintScreen when the Snipping Tool owns it, ...). A WH_KEYBOARD_LL hook sees the key
//! first, so it can both detect and swallow them. Known limits (see README): the hook
//! does not receive input while an *elevated* window has focus (UIPI), and combinations
//! handled by the secure desktop (Ctrl+Alt+Del, Win+L) cannot be intercepted by anyone.

use crate::settings::ShortcutCfg;
use std::sync::atomic::{AtomicBool, AtomicU32, Ordering};
use std::sync::mpsc::Sender;
use std::sync::{OnceLock, RwLock};
use windows::Win32::Foundation::{LPARAM, LRESULT, WPARAM};
use windows::Win32::UI::Input::KeyboardAndMouse::*;
use windows::Win32::UI::WindowsAndMessaging::*;

pub const WIN: u8 = 1;
pub const CTRL: u8 = 2;
pub const ALT: u8 = 4;
pub const SHIFT: u8 = 8;

#[derive(Clone, Debug)]
struct Binding {
    id: String,
    mods: u8,
    vk: u32,
    /// Do not swallow: Windows keeps its own behaviour, we are only notified.
    passthrough: bool,
}

static BINDINGS: RwLock<Vec<Binding>> = RwLock::new(Vec::new());
static SENDER: OnceLock<Sender<String>> = OnceLock::new();
pub static PAUSED: AtomicBool = AtomicBool::new(false);
static SWALLOWED: AtomicU32 = AtomicU32::new(0);

pub fn parse_accel(accel: &str) -> Option<(u8, u32)> {
    let mut mods = 0u8;
    let mut vk = None;
    for part in accel.split('+').map(|p| p.trim()) {
        match part.to_ascii_lowercase().as_str() {
            "win" | "super" | "meta" => mods |= WIN,
            "ctrl" | "control" => mods |= CTRL,
            "alt" => mods |= ALT,
            "shift" => mods |= SHIFT,
            "" => return None,
            key => vk = Some(key_to_vk(key)?),
        }
    }
    vk.map(|v| (mods, v))
}

fn key_to_vk(k: &str) -> Option<u32> {
    let b = k.as_bytes();
    if b.len() == 1 && b[0].is_ascii_alphanumeric() {
        return Some(b[0].to_ascii_uppercase() as u32);
    }
    if let Some(n) = k.strip_prefix('f').and_then(|n| n.parse::<u32>().ok()) {
        if (1..=24).contains(&n) {
            return Some(0x70 + n - 1);
        }
    }
    Some(match k {
        "printscreen" | "prtsc" | "prtscn" => VK_SNAPSHOT.0 as u32,
        "space" => VK_SPACE.0 as u32,
        "insert" => VK_INSERT.0 as u32,
        "delete" => VK_DELETE.0 as u32,
        "home" => VK_HOME.0 as u32,
        "end" => VK_END.0 as u32,
        "pageup" => VK_PRIOR.0 as u32,
        "pagedown" => VK_NEXT.0 as u32,
        "pause" => VK_PAUSE.0 as u32,
        "scrolllock" => VK_SCROLL.0 as u32,
        _ => return None,
    })
}

/// Combinations that no user-mode hook can ever intercept.
pub fn is_unavailable(mods: u8, vk: u32) -> Option<&'static str> {
    if mods == WIN && vk == b'L' as u32 {
        return Some("Win+L is handled by the secure desktop and cannot be intercepted.");
    }
    if mods == CTRL | ALT && vk == VK_DELETE.0 as u32 {
        return Some("Ctrl+Alt+Delete cannot be intercepted by any application.");
    }
    None
}

/// Validate and apply the shortcut list. Returns a human readable conflict message.
pub fn apply(list: &[ShortcutCfg]) -> Result<(), String> {
    let mut parsed: Vec<Binding> = Vec::new();
    for s in list.iter().filter(|s| s.enabled) {
        let (mods, vk) = parse_accel(&s.accel).ok_or_else(|| format!("Invalid shortcut: {}", s.accel))?;
        if let Some(msg) = is_unavailable(mods, vk) {
            return Err(msg.to_string());
        }
        if let Some(other) = parsed.iter().find(|b| b.mods == mods && b.vk == vk) {
            return Err(format!("Conflict: {} is used by both '{}' and '{}'", s.accel, other.id, s.id));
        }
        parsed.push(Binding { id: s.id.clone(), mods, vk, passthrough: s.id == "active_window" });
    }
    *BINDINGS.write().unwrap() = parsed;
    Ok(())
}

pub fn set_paused(p: bool) {
    PAUSED.store(p, Ordering::SeqCst);
}

fn is_modifier(vk: u32) -> bool {
    matches!(vk, 0x10 | 0x11 | 0x12 | 0xA0..=0xA5 | 0x5B | 0x5C)
}

fn down(vk: VIRTUAL_KEY) -> bool {
    unsafe { (GetAsyncKeyState(vk.0 as i32) as u16) & 0x8000 != 0 }
}

fn current_mods() -> u8 {
    let mut m = 0;
    if down(VK_LWIN) || down(VK_RWIN) {
        m |= WIN;
    }
    if down(VK_CONTROL) {
        m |= CTRL;
    }
    if down(VK_MENU) {
        m |= ALT;
    }
    if down(VK_SHIFT) {
        m |= SHIFT;
    }
    m
}

/// Tap an unassigned key so Windows does not open the Start menu when Win is released.
fn inject_dummy_key() {
    let mk = |flags: KEYBD_EVENT_FLAGS| INPUT {
        r#type: INPUT_KEYBOARD,
        Anonymous: INPUT_0 {
            ki: KEYBDINPUT { wVk: VIRTUAL_KEY(0xE8), wScan: 0, dwFlags: flags, time: 0, dwExtraInfo: 0 },
        },
    };
    let inputs = [mk(KEYBD_EVENT_FLAGS(0)), mk(KEYEVENTF_KEYUP)];
    unsafe {
        SendInput(&inputs, std::mem::size_of::<INPUT>() as i32);
    }
}

unsafe extern "system" fn hook_proc(code: i32, wparam: WPARAM, lparam: LPARAM) -> LRESULT {
    if code < 0 {
        return CallNextHookEx(None, code, wparam, lparam);
    }
    let kb = &*(lparam.0 as *const KBDLLHOOKSTRUCT);
    if kb.flags.0 & 0x10 != 0 || PAUSED.load(Ordering::Relaxed) {
        // injected by us/other tools, or shortcuts paused
        return CallNextHookEx(None, code, wparam, lparam);
    }
    let vk = kb.vkCode;
    let msg = wparam.0 as u32;
    let is_down = msg == WM_KEYDOWN || msg == WM_SYSKEYDOWN;
    let is_up = msg == WM_KEYUP || msg == WM_SYSKEYUP;

    if is_modifier(vk) {
        return CallNextHookEx(None, code, wparam, lparam);
    }
    if SWALLOWED.load(Ordering::Relaxed) == vk {
        if is_up {
            SWALLOWED.store(0, Ordering::Relaxed);
        }
        return LRESULT(1); // swallow auto-repeat and key-up of a handled shortcut
    }
    if is_down {
        let mods = current_mods();
        let hit = BINDINGS
            .read()
            .ok()
            .and_then(|b| b.iter().find(|b| b.vk == vk && b.mods == mods).cloned());
        if let Some(b) = hit {
            if let Some(tx) = SENDER.get() {
                let _ = tx.send(b.id.clone());
            }
            if b.passthrough {
                return CallNextHookEx(None, code, wparam, lparam);
            }
            SWALLOWED.store(vk, Ordering::Relaxed);
            if mods & WIN != 0 {
                inject_dummy_key();
            }
            return LRESULT(1);
        }
    }
    CallNextHookEx(None, code, wparam, lparam)
}

/// Start the hook thread. Triggered shortcut ids are sent through `tx`.
pub fn start(tx: Sender<String>) {
    let _ = SENDER.set(tx);
    std::thread::Builder::new()
        .name("shortcut-hook".into())
        .spawn(|| unsafe {
            let hook = SetWindowsHookExW(WH_KEYBOARD_LL, Some(hook_proc), None, 0);
            if hook.is_err() {
                return;
            }
            let mut msg = MSG::default();
            while GetMessageW(&mut msg, None, 0, 0).as_bool() {
                let _ = TranslateMessage(&msg);
                DispatchMessageW(&msg);
            }
        })
        .ok();
}
