//! Port and process inspection built on the Windows IP Helper API.
//!
//! Everything here is read straight from the OS (GetExtendedTcpTable / GetExtendedUdpTable,
//! a ToolHelp process snapshot and OpenProcess). There are no background threads and no
//! caches that grow: a scan costs a few milliseconds and the frontend polls on demand.

use serde::Serialize;
use std::collections::hash_map::DefaultHasher;
use std::hash::{Hash, Hasher};

#[derive(Serialize, Clone, Hash)]
#[serde(rename_all = "camelCase")]
pub struct Endpoint {
    pub protocol: &'static str,
    pub local_addr: String,
    pub local_port: u16,
    pub remote_addr: String,
    pub remote_port: u16,
    pub state: &'static str,
    pub pid: u32,
    pub process: String,
    pub path: String,
    /// "localhost" | "all" | "interface"
    pub scope: &'static str,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ScanResult {
    /// Hash as a string (u64 does not fit a JS number).
    pub hash: String,
    /// When true the list is omitted because it is identical to the one the UI already has.
    pub unchanged: bool,
    pub endpoints: Vec<Endpoint>,
}

pub fn scan(include_connections: bool, known_hash: Option<String>) -> ScanResult {
    let mut endpoints = platform::collect(include_connections);
    endpoints.sort_by(|a, b| {
        a.local_port
            .cmp(&b.local_port)
            .then(a.protocol.cmp(b.protocol))
            .then_with(|| a.local_addr.cmp(&b.local_addr))
            .then(a.remote_port.cmp(&b.remote_port))
            .then_with(|| a.remote_addr.cmp(&b.remote_addr))
    });

    let mut hasher = DefaultHasher::new();
    endpoints.hash(&mut hasher);
    let hash = hasher.finish().to_string();

    if known_hash.as_deref() == Some(hash.as_str()) {
        return ScanResult { hash, unchanged: true, endpoints: Vec::new() };
    }
    ScanResult { hash, unchanged: false, endpoints }
}

pub fn kill(pid: u32) -> Result<(), String> {
    platform::kill(pid)
}

pub fn is_elevated() -> bool {
    platform::is_elevated()
}

pub fn relaunch_elevated() -> Result<(), String> {
    platform::relaunch_elevated()
}

pub fn reveal(path: &str) -> Result<(), String> {
    platform::reveal(path)
}

// ---------------------------------------------------------------------------------------
#[cfg(windows)]
mod platform {
    use super::Endpoint;
    use core::ffi::c_void;
    use core::ptr::{null, null_mut};
    use std::collections::{HashMap, HashSet};
    use std::net::{Ipv4Addr, Ipv6Addr};
    use std::os::windows::ffi::OsStrExt;
    use std::os::windows::process::CommandExt;
    use std::sync::{Mutex, OnceLock};

    use windows_sys::Win32::Foundation::{CloseHandle, GetLastError, INVALID_HANDLE_VALUE};
    use windows_sys::Win32::NetworkManagement::IpHelper::{GetExtendedTcpTable, GetExtendedUdpTable};
    use windows_sys::Win32::Security::{GetTokenInformation, TokenElevation, TOKEN_ELEVATION, TOKEN_QUERY};
    use windows_sys::Win32::System::Diagnostics::ToolHelp::{
        CreateToolhelp32Snapshot, Process32FirstW, Process32NextW, PROCESSENTRY32W, TH32CS_SNAPPROCESS,
    };
    use windows_sys::Win32::System::Threading::{
        GetCurrentProcess, OpenProcess, OpenProcessToken, QueryFullProcessImageNameW, TerminateProcess,
        PROCESS_QUERY_LIMITED_INFORMATION, PROCESS_TERMINATE,
    };
    use windows_sys::Win32::UI::Shell::ShellExecuteW;
    use windows_sys::Win32::UI::WindowsAndMessaging::SW_SHOWNORMAL;

    const AF_INET: u32 = 2;
    const AF_INET6: u32 = 23;
    const ERROR_INSUFFICIENT_BUFFER: u32 = 122;
    const ERROR_ACCESS_DENIED: u32 = 5;
    const TCP_TABLE_OWNER_PID_ALL: i32 = 5;
    const UDP_TABLE_OWNER_PID: i32 = 1;
    const CREATE_NO_WINDOW: u32 = 0x0800_0000;

    #[repr(C)]
    #[derive(Clone, Copy)]
    struct Tcp4 { state: u32, laddr: u32, lport: u32, raddr: u32, rport: u32, pid: u32 }
    #[repr(C)]
    #[derive(Clone, Copy)]
    struct Tcp6 { laddr: [u8; 16], lscope: u32, lport: u32, raddr: [u8; 16], rscope: u32, rport: u32, state: u32, pid: u32 }
    #[repr(C)]
    #[derive(Clone, Copy)]
    struct Udp4 { addr: u32, port: u32, pid: u32 }
    #[repr(C)]
    #[derive(Clone, Copy)]
    struct Udp6 { addr: [u8; 16], scope: u32, port: u32, pid: u32 }

    /// Calls GetExtended{Tcp,Udp}Table with the grow-and-retry buffer pattern.
    /// The buffer is u32-backed so the row structs are correctly aligned.
    fn fetch(udp: bool, af: u32) -> Vec<u32> {
        let mut buf: Vec<u32> = Vec::new();
        let mut size: u32 = 0;
        for _ in 0..5 {
            let ptr = if buf.is_empty() { null_mut() } else { buf.as_mut_ptr() as *mut c_void };
            let ret = unsafe {
                if udp {
                    GetExtendedUdpTable(ptr, &mut size, 0, af, UDP_TABLE_OWNER_PID, 0)
                } else {
                    GetExtendedTcpTable(ptr, &mut size, 0, af, TCP_TABLE_OWNER_PID_ALL, 0)
                }
            };
            match ret {
                0 => return buf,
                ERROR_INSUFFICIENT_BUFFER => {
                    // Leave headroom: the table can grow between the two calls.
                    buf = vec![0u32; (size as usize + 3) / 4 + 64];
                    size = (buf.len() * 4) as u32;
                }
                _ => return Vec::new(),
            }
        }
        Vec::new()
    }

    fn rows<T>(buf: &[u32]) -> &[T] {
        if buf.is_empty() {
            return &[];
        }
        let declared = buf[0] as usize;
        let capacity = (buf.len() - 1) * 4 / core::mem::size_of::<T>();
        // SAFETY: rows start right after the u32 count, the buffer is 4-byte aligned and
        // every row struct only contains u32 / u8 fields.
        unsafe { core::slice::from_raw_parts(buf.as_ptr().add(1) as *const T, declared.min(capacity)) }
    }

    fn port(raw: u32) -> u16 {
        u16::from_be((raw & 0xFFFF) as u16)
    }
    fn v4(raw: u32) -> Ipv4Addr {
        Ipv4Addr::from(raw.to_ne_bytes())
    }
    fn scope4(a: Ipv4Addr) -> &'static str {
        if a.is_unspecified() { "all" } else if a.is_loopback() { "localhost" } else { "interface" }
    }
    fn scope6(a: Ipv6Addr) -> &'static str {
        if a.is_unspecified() { "all" } else if a.is_loopback() { "localhost" } else { "interface" }
    }

    fn tcp_state(s: u32) -> &'static str {
        match s {
            1 => "CLOSED",
            2 => "LISTEN",
            3 => "SYN_SENT",
            4 => "SYN_RCVD",
            5 => "ESTABLISHED",
            6 => "FIN_WAIT1",
            7 => "FIN_WAIT2",
            8 => "CLOSE_WAIT",
            9 => "CLOSING",
            10 => "LAST_ACK",
            11 => "TIME_WAIT",
            12 => "DELETE_TCB",
            _ => "UNKNOWN",
        }
    }

    /// pid -> executable name for every running process (one cheap snapshot per scan).
    fn process_names() -> HashMap<u32, String> {
        let mut map = HashMap::new();
        unsafe {
            let snap = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0);
            if snap == INVALID_HANDLE_VALUE || snap.is_null() {
                return map;
            }
            let mut e: PROCESSENTRY32W = core::mem::zeroed();
            e.dwSize = core::mem::size_of::<PROCESSENTRY32W>() as u32;
            let mut ok = Process32FirstW(snap, &mut e);
            while ok != 0 {
                let len = e.szExeFile.iter().position(|&c| c == 0).unwrap_or(e.szExeFile.len());
                map.insert(e.th32ProcessID, String::from_utf16_lossy(&e.szExeFile[..len]));
                ok = Process32NextW(snap, &mut e);
            }
            CloseHandle(snap);
        }
        map
    }

    static PATHS: OnceLock<Mutex<HashMap<u32, (String, String)>>> = OnceLock::new();

    fn query_path(pid: u32) -> String {
        unsafe {
            let h = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, 0, pid);
            if h.is_null() {
                return String::new();
            }
            let mut buf = [0u16; 1024];
            let mut len = buf.len() as u32;
            let ok = QueryFullProcessImageNameW(h, 0, buf.as_mut_ptr(), &mut len);
            CloseHandle(h);
            if ok == 0 { String::new() } else { String::from_utf16_lossy(&buf[..len as usize]) }
        }
    }

    /// Executable path, cached per (pid, name) so PID reuse never shows a stale path.
    fn path_for(cache: &mut HashMap<u32, (String, String)>, pid: u32, name: &str) -> String {
        if pid <= 4 {
            return String::new();
        }
        if let Some((n, p)) = cache.get(&pid) {
            if n == name {
                return p.clone();
            }
        }
        let p = query_path(pid);
        cache.insert(pid, (name.to_string(), p.clone()));
        p
    }

    pub fn collect(include_connections: bool) -> Vec<Endpoint> {
        let names = process_names();
        let cache_lock = PATHS.get_or_init(|| Mutex::new(HashMap::new()));
        let mut cache = cache_lock.lock().unwrap_or_else(|e| e.into_inner());
        let mut seen: HashSet<u32> = HashSet::new();
        let mut out: Vec<Endpoint> = Vec::new();

        let mut push = |cache: &mut HashMap<u32, (String, String)>,
                        protocol: &'static str, la: String, lp: u16, ra: String, rp: u16,
                        state: &'static str, pid: u32, scope: &'static str| {
            seen.insert(pid);
            let process = match pid {
                0 => String::new(),
                4 => "System".to_string(),
                _ => names.get(&pid).cloned().unwrap_or_default(),
            };
            let path = path_for(cache, pid, &process);
            out.push(Endpoint {
                protocol, local_addr: la, local_port: lp, remote_addr: ra, remote_port: rp, state, pid, process, path, scope,
            });
        };

        let buf = fetch(false, AF_INET);
        for r in rows::<Tcp4>(&buf) {
            if r.state != 2 && !include_connections {
                continue;
            }
            let la = v4(r.laddr);
            let (ra, rp) = if r.state == 2 { (String::new(), 0) } else { (v4(r.raddr).to_string(), port(r.rport)) };
            push(&mut *cache, "TCP", la.to_string(), port(r.lport), ra, rp, tcp_state(r.state), r.pid, scope4(la));
        }

        let buf = fetch(false, AF_INET6);
        for r in rows::<Tcp6>(&buf) {
            if r.state != 2 && !include_connections {
                continue;
            }
            let la = Ipv6Addr::from(r.laddr);
            let (ra, rp) = if r.state == 2 { (String::new(), 0) } else { (Ipv6Addr::from(r.raddr).to_string(), port(r.rport)) };
            push(&mut *cache, "TCP", la.to_string(), port(r.lport), ra, rp, tcp_state(r.state), r.pid, scope6(la));
        }

        let buf = fetch(true, AF_INET);
        for r in rows::<Udp4>(&buf) {
            let la = v4(r.addr);
            push(&mut *cache, "UDP", la.to_string(), port(r.port), String::new(), 0, "—", r.pid, scope4(la));
        }

        let buf = fetch(true, AF_INET6);
        for r in rows::<Udp6>(&buf) {
            let la = Ipv6Addr::from(r.addr);
            push(&mut *cache, "UDP", la.to_string(), port(r.port), String::new(), 0, "—", r.pid, scope6(la));
        }

        // Keep the path cache bounded: forget processes that no longer own an endpoint.
        cache.retain(|pid, _| seen.contains(pid));
        out
    }

    pub fn kill(pid: u32) -> Result<(), String> {
        if pid <= 4 {
            return Err("protected".into());
        }
        if pid == std::process::id() {
            return Err("self".into());
        }
        unsafe {
            let h = OpenProcess(PROCESS_TERMINATE, 0, pid);
            if h.is_null() {
                let e = GetLastError();
                return Err(if e == ERROR_ACCESS_DENIED { "access_denied".to_string() } else { format!("open_failed:{e}") });
            }
            let ok = TerminateProcess(h, 1);
            let e = GetLastError();
            CloseHandle(h);
            if ok == 0 {
                return Err(if e == ERROR_ACCESS_DENIED { "access_denied".to_string() } else { format!("terminate_failed:{e}") });
            }
        }
        Ok(())
    }

    pub fn is_elevated() -> bool {
        static CACHE: OnceLock<bool> = OnceLock::new();
        *CACHE.get_or_init(|| unsafe {
            let mut token = null_mut();
            if OpenProcessToken(GetCurrentProcess(), TOKEN_QUERY, &mut token) == 0 {
                return false;
            }
            let mut elevation = TOKEN_ELEVATION { TokenIsElevated: 0 };
            let mut returned = 0u32;
            let ok = GetTokenInformation(
                token,
                TokenElevation,
                &mut elevation as *mut _ as *mut c_void,
                core::mem::size_of::<TOKEN_ELEVATION>() as u32,
                &mut returned,
            );
            CloseHandle(token);
            ok != 0 && elevation.TokenIsElevated != 0
        })
    }

    pub fn relaunch_elevated() -> Result<(), String> {
        let exe = std::env::current_exe().map_err(|e| e.to_string())?;
        let file: Vec<u16> = exe.as_os_str().encode_wide().chain(std::iter::once(0)).collect();
        let verb: Vec<u16> = "runas\0".encode_utf16().collect();
        let result = unsafe { ShellExecuteW(null_mut(), verb.as_ptr(), file.as_ptr(), null(), null(), SW_SHOWNORMAL) };
        // ShellExecute returns a value greater than 32 on success (the UAC prompt was accepted).
        if (result as isize) > 32 { Ok(()) } else { Err("cancelled".into()) }
    }

    pub fn reveal(path: &str) -> Result<(), String> {
        std::process::Command::new("explorer.exe")
            .raw_arg(format!("/select,\"{path}\""))
            .creation_flags(CREATE_NO_WINDOW)
            .spawn()
            .map(|_| ())
            .map_err(|e| e.to_string())
    }
}

// Non-Windows stubs keep the crate compiling on other hosts (the app itself is Windows-only).
#[cfg(not(windows))]
mod platform {
    use super::Endpoint;
    pub fn collect(_include_connections: bool) -> Vec<Endpoint> { Vec::new() }
    pub fn kill(_pid: u32) -> Result<(), String> { Err("unsupported".into()) }
    pub fn is_elevated() -> bool { false }
    pub fn relaunch_elevated() -> Result<(), String> { Err("unsupported".into()) }
    pub fn reveal(_path: &str) -> Result<(), String> { Err("unsupported".into()) }
}
