//! COM apartment handling. Every thread that touches Core Audio calls `ensure()` first.

use windows::Win32::System::Com::{CoInitializeEx, CoUninitialize, COINIT_MULTITHREADED};

struct ComGuard(bool);

impl ComGuard {
    fn new() -> Self {
        // S_OK / S_FALSE => we own one init reference. RPC_E_CHANGED_MODE (thread is already an
        // STA, e.g. the UI thread) is fine: COM is usable, we just must not uninitialize it.
        let hr = unsafe { CoInitializeEx(None, COINIT_MULTITHREADED) };
        Self(hr.is_ok())
    }
}

impl Drop for ComGuard {
    fn drop(&mut self) {
        if self.0 {
            unsafe { CoUninitialize() };
        }
    }
}

thread_local! {
    static COM: ComGuard = ComGuard::new();
}

/// Initialise COM on the current thread (idempotent, released when the thread exits).
pub fn ensure() {
    COM.with(|_| {});
}

/// UTF-16, NUL-terminated.
pub fn wide(s: &str) -> Vec<u16> {
    s.encode_utf16().chain(std::iter::once(0)).collect()
}
