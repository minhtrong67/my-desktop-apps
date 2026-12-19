//! Thin Windows-specific layer. Everything outside this file is portable Rust,
//! which keeps the Windows-only surface small.

use crate::error::*;
use serde::Serialize;
use std::path::Path;

#[derive(Serialize, Clone)]
pub struct DriveInfo {
    pub path: String,
    pub label: String,
    pub fs: String,
    pub kind: String,
    pub total: u64,
    pub free: u64,
    pub removable: bool,
}

pub fn drives() -> Vec<DriveInfo> {
    let disks = sysinfo::Disks::new_with_refreshed_list();
    let mut out: Vec<DriveInfo> = disks
        .list()
        .iter()
        .filter(|d| d.total_space() > 0)
        .map(|d| DriveInfo {
            path: d.mount_point().to_string_lossy().into_owned(),
            label: d.name().to_string_lossy().into_owned(),
            fs: d.file_system().to_string_lossy().into_owned(),
            kind: match d.kind() {
                sysinfo::DiskKind::SSD => "SSD".into(),
                sysinfo::DiskKind::HDD => "HDD".into(),
                _ => "Disk".into(),
            },
            total: d.total_space(),
            free: d.available_space(),
            removable: d.is_removable(),
        })
        .collect();
    out.sort_by(|a, b| a.path.cmp(&b.path));
    out
}

pub fn drive_usage(root: &str) -> (u64, u64) {
    let key = crate::common::norm_key(root);
    drives()
        .into_iter()
        .find(|d| crate::common::norm_key(&d.path) == key)
        .map(|d| (d.total, d.free))
        .unwrap_or((0, 0))
}

/// Worker threads for scanning: few on spinning disks (seeks hurt), many on SSDs.
pub fn scan_threads(root: &str) -> usize {
    let key = crate::common::norm_key(root);
    let hdd = drives().iter().any(|d| {
        d.kind == "HDD" && (key == crate::common::norm_key(&d.path) || key.starts_with(&crate::common::norm_key(&d.path)))
    });
    let cores = std::thread::available_parallelism().map(|n| n.get()).unwrap_or(4);
    if hdd {
        2
    } else {
        (cores * 2).clamp(4, 12)
    }
}

#[cfg(windows)]
mod imp {
    use super::*;
    use std::os::windows::process::CommandExt;
    use std::process::Command;
    use winreg::{enums::*, RegKey};

    const NO_WINDOW: u32 = 0x0800_0000;

    pub fn open_path(path: &Path) -> Res<()> {
        Command::new("explorer.exe").arg(path).spawn()?;
        Ok(())
    }

    pub fn reveal(path: &Path) -> Res<()> {
        Command::new("explorer.exe")
            .raw_arg(format!("/select,\"{}\"", path.display()))
            .spawn()?;
        Ok(())
    }

    pub fn open_uri(uri: &str) -> Res<()> {
        Command::new("explorer.exe").arg(uri).spawn()?;
        Ok(())
    }

    pub fn spawn_tool(name: &str) -> Res<()> {
        Command::new(name).spawn()?;
        Ok(())
    }

    /// Runs a registry uninstall string. The uninstaller shows its own UI.
    pub fn run_uninstall(cmdline: &str) -> Res<()> {
        Command::new("cmd.exe")
            .raw_arg(format!("/C \"{}\"", cmdline))
            .creation_flags(NO_WINDOW)
            .spawn()?;
        Ok(())
    }

    pub fn recycle_bin() -> (u64, u64) {
        use windows_sys::Win32::UI::Shell::{SHQueryRecycleBinW, SHQUERYRBINFO};
        let mut info = SHQUERYRBINFO {
            cbSize: std::mem::size_of::<SHQUERYRBINFO>() as u32,
            i64Size: 0,
            i64NumItems: 0,
        };
        let hr = unsafe { SHQueryRecycleBinW(std::ptr::null(), &mut info) };
        if hr == 0 {
            (info.i64Size.max(0) as u64, info.i64NumItems.max(0) as u64)
        } else {
            (0, 0)
        }
    }

    pub fn empty_recycle_bin() -> Res<()> {
        use windows_sys::Win32::UI::Shell::{SHEmptyRecycleBinW, SHERB_NOCONFIRMATION, SHERB_NOPROGRESSUI, SHERB_NOSOUND};
        let hr = unsafe {
            SHEmptyRecycleBinW(
                std::ptr::null_mut(),
                std::ptr::null(),
                SHERB_NOCONFIRMATION | SHERB_NOPROGRESSUI | SHERB_NOSOUND,
            )
        };
        // S_OK, or S_FALSE when the bin is already empty.
        if hr == 0 || hr == 1 {
            Ok(())
        } else {
            fail("Could not empty the Recycle Bin")
        }
    }

    pub fn accent_color() -> Option<String> {
        let key = RegKey::predef(HKEY_CURRENT_USER)
            .open_subkey_with_flags("Software\\Microsoft\\Windows\\DWM", KEY_READ)
            .ok()?;
        let v: u32 = key.get_value("AccentColor").ok()?;
        // ABGR
        let (r, g, b) = (v & 0xff, (v >> 8) & 0xff, (v >> 16) & 0xff);
        Some(format!("#{:02x}{:02x}{:02x}", r, g, b))
    }

    pub fn os_info() -> (String, String, String) {
        let key = RegKey::predef(HKEY_LOCAL_MACHINE)
            .open_subkey_with_flags("SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion", KEY_READ);
        let Ok(key) = key else { return ("Windows".into(), String::new(), String::new()) };
        let mut name: String = key.get_value("ProductName").unwrap_or_else(|_| "Windows".into());
        let build: String = key.get_value("CurrentBuildNumber").unwrap_or_default();
        let ubr: u32 = key.get_value("UBR").unwrap_or(0);
        let disp: String = key
            .get_value("DisplayVersion")
            .or_else(|_| key.get_value("ReleaseId"))
            .unwrap_or_default();
        if build.parse::<u32>().unwrap_or(0) >= 22000 {
            name = name.replace("Windows 10", "Windows 11");
        }
        (name, disp, if build.is_empty() { build } else { format!("{}.{}", build, ubr) })
    }

    pub fn cpu_name() -> String {
        RegKey::predef(HKEY_LOCAL_MACHINE)
            .open_subkey_with_flags("HARDWARE\\DESCRIPTION\\System\\CentralProcessor\\0", KEY_READ)
            .and_then(|k| k.get_value::<String, _>("ProcessorNameString"))
            .map(|s| s.trim().to_string())
            .unwrap_or_default()
    }
}

#[cfg(not(windows))]
mod imp {
    use super::*;
    pub fn open_path(_: &Path) -> Res<()> { fail("Windows only") }
    pub fn reveal(_: &Path) -> Res<()> { fail("Windows only") }
    pub fn open_uri(_: &str) -> Res<()> { fail("Windows only") }
    pub fn spawn_tool(_: &str) -> Res<()> { fail("Windows only") }
    pub fn run_uninstall(_: &str) -> Res<()> { fail("Windows only") }
    pub fn recycle_bin() -> (u64, u64) { (0, 0) }
    pub fn empty_recycle_bin() -> Res<()> { fail("Windows only") }
    pub fn accent_color() -> Option<String> { None }
    pub fn os_info() -> (String, String, String) { ("Windows".into(), String::new(), String::new()) }
    pub fn cpu_name() -> String { String::new() }
}

pub use imp::*;

pub fn exists(path: &str) -> Res<std::path::PathBuf> {
    let p = Path::new(path);
    if !p.exists() {
        return fail("Path no longer exists");
    }
    Ok(p.to_path_buf())
}
