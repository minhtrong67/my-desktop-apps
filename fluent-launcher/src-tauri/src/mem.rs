use std::collections::HashMap;
use windows::Win32::{Foundation::CloseHandle, System::{Diagnostics::ToolHelp::*, ProcessStatus::K32EmptyWorkingSet, Threading::*}};

/// Thu nhỏ working set của app và mọi tiến trình WebView2 con khi launcher đang ẩn.
/// Trang bộ nhớ được nạp lại tự động (rất nhanh) khi cần dùng lại.
pub fn trim() {
    unsafe {
        let me = GetCurrentProcessId();
        let mut parent: HashMap<u32, u32> = HashMap::new();
        if let Ok(snap) = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0) {
            let mut e = PROCESSENTRY32W { dwSize: std::mem::size_of::<PROCESSENTRY32W>() as u32, ..Default::default() };
            if Process32FirstW(snap, &mut e).is_ok() {
                loop {
                    parent.insert(e.th32ProcessID, e.th32ParentProcessID);
                    if Process32NextW(snap, &mut e).is_err() { break; }
                }
            }
            let _ = CloseHandle(snap);
        }
        let mut pids = vec![me];
        for &pid in parent.keys() {
            let (mut p, mut hops) = (pid, 0);
            while let Some(&pp) = parent.get(&p) {
                if pp == me { pids.push(pid); break; }
                p = pp;
                hops += 1;
                if hops > 8 { break; }
            }
        }
        for pid in pids {
            let h = if pid == me { Some(GetCurrentProcess()) } else { OpenProcess(PROCESS_SET_QUOTA | PROCESS_QUERY_LIMITED_INFORMATION, false, pid).ok() };
            if let Some(h) = h {
                let _ = K32EmptyWorkingSet(h);
                if pid != me { let _ = CloseHandle(h); }
            }
        }
    }
}
