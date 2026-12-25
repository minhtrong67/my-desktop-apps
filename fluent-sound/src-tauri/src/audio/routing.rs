//! Per-application output routing.
//!
//! Windows has no *documented* API for sending one app's stream to a specific endpoint. The
//! Settings app (System > Sound > Volume mixer > "Output device") uses the internal
//! `Windows.Media.Internal.AudioPolicyConfig` WinRT class; its
//! `SetPersistedDefaultAudioEndpoint(pid, flow, role, deviceInterfacePath)` method is what we call
//! (the same approach used by EarTrumpet). Properties of this approach:
//!
//! * No driver / virtual device needed; the assignment is persisted by Windows per executable.
//! * The interface is undocumented and its IID changed in Windows 11 21H2, so both IIDs are tried.
//! * Success is only reported after reading the assignment back (`GetPersisted...`).
//! * Windows moves running streams for most apps immediately; some apps only pick the new
//!   endpoint when they next open a stream (pause/resume or restart the app).

use std::cell::RefCell;
use std::collections::HashMap;
use std::sync::Mutex;
use std::time::{Duration, Instant};
use std::ffi::c_void;
use std::mem::transmute_copy;

use windows::core::{Interface, GUID, HRESULT, HSTRING};
use windows::Win32::System::WinRT::RoGetActivationFactory;

use super::com;
use super::{AudioError, AudioResult};
use crate::models::device::DeviceFlow;

const IID_21H2: GUID = GUID::from_u128(0xab3d4648_e242_459f_b02f_541c70306324);
const IID_DOWNLEVEL: GUID = GUID::from_u128(0x2a59116d_6c4f_45e0_a74f_707e3fef9258);

const RENDER_SUFFIX: &str = "#{e6327cad-dcec-4949-ae8a-991e976a79d2}";
const CAPTURE_SUFFIX: &str = "#{2eef81be-33fa-4800-9670-1cd474972c3f}";
const PATH_PREFIX: &str = "\\\\?\\SWD#MMDEVAPI#";

const ROLE_CONSOLE: i32 = 0;
const ROLE_MULTIMEDIA: i32 = 1;

type SetFn = unsafe extern "system" fn(*mut c_void, u32, i32, i32, *mut c_void) -> HRESULT;
type GetFn = unsafe extern "system" fn(*mut c_void, u32, i32, i32, *mut HSTRING) -> HRESULT;
type ReleaseFn = unsafe extern "system" fn(*mut c_void) -> u32;
type ClearFn = unsafe extern "system" fn(*mut c_void) -> HRESULT;

#[repr(C)]
struct Vtbl {
    _query_interface: usize,
    _add_ref: usize,
    release: ReleaseFn,
    _inspectable: [usize; 3],
    /// add/remove events, volume-group and chat-application methods we do not use.
    _unused: [usize; 19],
    set_persisted: SetFn,
    get_persisted: GetFn,
    clear_all: ClearFn,
}

struct Factory(*mut c_void);

impl Factory {
    fn vtbl(&self) -> &Vtbl {
        unsafe { &**(self.0 as *mut *const Vtbl) }
    }
}

impl Drop for Factory {
    fn drop(&mut self) {
        unsafe { (self.vtbl().release)(self.0) };
    }
}

fn acquire() -> AudioResult<Factory> {
    com::ensure();
    let class = HSTRING::from("Windows.Media.Internal.AudioPolicyConfig");
    let base: windows::core::IInspectable = unsafe { RoGetActivationFactory(&class) }.map_err(|e| {
        let _ = e;
        AudioError::new("ROUTING_UNSUPPORTED", "Per-app routing isn't available on this Windows build.")
    })?;
    for iid in [IID_21H2, IID_DOWNLEVEL] {
        let mut raw: *mut c_void = std::ptr::null_mut();
        let hr = unsafe { base.query(&iid, &mut raw) };
        if hr.is_ok() && !raw.is_null() {
            return Ok(Factory(raw));
        }
    }
    Err(AudioError::new(
        "ROUTING_UNSUPPORTED",
        "This Windows build changed its audio policy; routing is unavailable.",
    ))
}

thread_local! {
    static FACTORY: RefCell<Option<Factory>> = const { RefCell::new(None) };
}

fn with_factory<T>(f: impl FnOnce(&Factory) -> AudioResult<T>) -> AudioResult<T> {
    FACTORY.with(|cell| {
        if cell.borrow().is_none() {
            *cell.borrow_mut() = Some(acquire()?);
        }
        let guard = cell.borrow();
        f(guard.as_ref().expect("factory just initialised"))
    })
}

static ROUTED: Mutex<Option<HashMap<u32, (Instant, bool)>>> = Mutex::new(None);

fn invalidate_cache() {
    if let Ok(mut g) = ROUTED.lock() {
        *g = None;
    }
}

/// Does Windows hold an explicit output assignment for `pid`? Cached for 3 s so the session
/// monitor does not make one COM call per process on every tick.
pub fn is_routed(pid: u32) -> bool {
    if let Ok(g) = ROUTED.lock() {
        if let Some((at, v)) = g.as_ref().and_then(|m| m.get(&pid)) {
            if at.elapsed() < Duration::from_secs(3) {
                return *v;
            }
        }
    }
    let v = matches!(get_endpoint(pid), Ok(Some(_)));
    if let Ok(mut g) = ROUTED.lock() {
        g.get_or_insert_with(HashMap::new).insert(pid, (Instant::now(), v));
    }
    v
}

pub fn is_supported() -> Result<(), AudioError> {
    with_factory(|_| Ok(()))
}

fn device_path(device_id: &str, flow: DeviceFlow) -> String {
    if device_id.is_empty() {
        return String::new();
    }
    let suffix = if flow == DeviceFlow::Render { RENDER_SUFFIX } else { CAPTURE_SUFFIX };
    format!("{PATH_PREFIX}{device_id}{suffix}")
}

fn device_id_from_path(path: &str) -> String {
    let p = path.strip_prefix(PATH_PREFIX).unwrap_or(path);
    match p.rfind("#{") {
        Some(i) => p[..i].to_string(),
        None => p.to_string(),
    }
}

/// Assign `pid`'s output to `device_id` (empty = follow the Windows default).
pub fn set_endpoint(pid: u32, device_id: &str) -> AudioResult<()> {
    invalidate_cache();
    let path = HSTRING::from(device_path(device_id, DeviceFlow::Render));
    with_factory(|f| {
        for role in [ROLE_CONSOLE, ROLE_MULTIMEDIA] {
            let hr = unsafe {
                (f.vtbl().set_persisted)(f.0, pid, DeviceFlow::Render as i32, role, transmute_copy::<HSTRING, *mut c_void>(&path))
            };
            hr.ok()?;
        }
        Ok(())
    })
}

/// Endpoint explicitly assigned to `pid` (None = follows the default).
pub fn get_endpoint(pid: u32) -> AudioResult<Option<String>> {
    with_factory(|f| {
        let mut out = HSTRING::new();
        unsafe { (f.vtbl().get_persisted)(f.0, pid, DeviceFlow::Render as i32, ROLE_CONSOLE, &mut out) }.ok()?;
        let s = out.to_string_lossy();
        Ok(if s.is_empty() { None } else { Some(device_id_from_path(&s)) })
    })
}

/// Remove every per-app assignment made through Windows (Settings > Volume mixer "Reset").
pub fn clear_all() -> AudioResult<()> {
    invalidate_cache();
    with_factory(|f| {
        unsafe { (f.vtbl().clear_all)(f.0) }.ok()?;
        Ok(())
    })
}
