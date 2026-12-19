//! Installed applications, their on-disk footprint, leftovers and startup entries.

use crate::cleanup::dir_size;
use crate::common::*;
use crate::error::*;
use serde::Serialize;
use std::{collections::HashSet, fs, path::{Path, PathBuf}};

#[derive(Serialize, Clone)]
pub struct InstalledApp {
    pub id: String,
    pub name: String,
    pub publisher: String,
    pub version: String,
    pub install_location: String,
    pub size: u64,
    pub install_date: String,
    pub scope: &'static str,
    pub can_uninstall: bool,
    pub icon: Option<String>,
    #[serde(skip)]
    pub icon_src: Option<(String, i32)>,
    #[serde(skip)]
    pub uninstall: String,
}

#[derive(Serialize)]
pub struct StartupEntry {
    pub id: String,
    pub name: String,
    pub command: String,
    pub location: String,
    pub scope: &'static str,
    pub enabled: bool,
    pub icon: Option<String>,
}

#[derive(Serialize)]
pub struct FootItem {
    pub path: String,
    pub size: u64,
    pub kind: &'static str,
}

#[derive(Serialize)]
pub struct Leftover {
    pub path: String,
    pub size: u64,
    pub location: String,
    pub confidence: &'static str,
    pub modified: i64,
}

// ---------- name matching ----------

fn alnum(s: &str) -> String {
    s.chars().filter(|c| c.is_alphanumeric()).collect::<String>().to_lowercase()
}

/// Product name without versions or architecture tags, e.g.
/// "Foo Studio 2024 (x64) 1.2.3" -> "foostudio".
fn clean_name(s: &str) -> String {
    let kept: Vec<&str> = s
        .split_whitespace()
        .filter(|t| {
            let t = t.trim_matches(|c| c == '(' || c == ')').to_lowercase();
            let first = t.chars().next();
            !(first.map_or(true, |c| c.is_ascii_digit())
                || matches!(t.as_str(), "x64" | "x86" | "64-bit" | "32-bit" | "arm64")
                || (t.starts_with('v') && t[1..].chars().next().map_or(false, |c| c.is_ascii_digit())))
        })
        .collect();
    alnum(&kept.join(" "))
}

fn basename(p: &str) -> String {
    Path::new(p.trim_end_matches('\\')).file_name().map(|n| n.to_string_lossy().into_owned()).unwrap_or_default()
}

fn clean_location(s: &str) -> String {
    s.trim().trim_matches('"').trim_end_matches('\\').to_string()
}

// ---------- installed apps ----------

#[cfg(windows)]
pub fn installed_apps() -> Vec<InstalledApp> {
    use winreg::{enums::*, RegKey};
    const U: &str = "Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall";
    const U32: &str = "SOFTWARE\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall";
    let sources = [
        (HKEY_LOCAL_MACHINE, U, "machine", "HKLM"),
        (HKEY_LOCAL_MACHINE, U32, "machine", "HKLM32"),
        (HKEY_CURRENT_USER, U, "user", "HKCU"),
    ];
    let mut out: Vec<InstalledApp> = Vec::new();
    let mut seen: HashSet<(String, String)> = HashSet::new();
    for (hive, path, scope, tag) in sources {
        let Ok(root) = RegKey::predef(hive).open_subkey_with_flags(path, KEY_READ) else { continue };
        for sub in root.enum_keys().flatten() {
            let Ok(k) = root.open_subkey_with_flags(&sub, KEY_READ) else { continue };
            let Ok(name) = k.get_value::<String, _>("DisplayName") else { continue };
            let name = name.trim().to_string();
            if name.is_empty() || k.get_value::<u32, _>("SystemComponent").unwrap_or(0) == 1 {
                continue;
            }
            if k.get_value::<String, _>("ParentKeyName").is_ok() {
                continue;
            }
            if let Ok(rt) = k.get_value::<String, _>("ReleaseType") {
                if matches!(rt.as_str(), "Update" | "Hotfix" | "Security Update" | "Update Rollup" | "Service Pack") {
                    continue;
                }
            }
            let version: String = k.get_value("DisplayVersion").unwrap_or_default();
            if !seen.insert((name.to_lowercase(), version.clone())) {
                continue;
            }
            let publisher: String = k.get_value("Publisher").unwrap_or_default();
            let mut location = clean_location(&k.get_value::<String, _>("InstallLocation").unwrap_or_default());
            if location.is_empty() {
                let icon: String = k.get_value("DisplayIcon").unwrap_or_default();
                let icon = icon.split(',').next().unwrap_or("").trim().trim_matches('"').to_string();
                if let Some(parent) = Path::new(&icon).parent() {
                    let s = parent.to_string_lossy().into_owned();
                    let lower = s.to_lowercase();
                    if !s.is_empty() && !lower.ends_with("\\windows") && !lower.ends_with("\\system32") && !lower.contains("\\installer") {
                        location = s;
                    }
                }
            }
            let uninstall: String = k
                .get_value("QuietUninstallString")
                .or_else(|_| k.get_value("UninstallString"))
                .unwrap_or_default();
            let display_icon: String = k.get_value("DisplayIcon").unwrap_or_default();
            let icon_src = crate::icons::resolve_source(&display_icon, &location, &uninstall);
            let size_kb: u32 = k.get_value("EstimatedSize").unwrap_or(0);
            let date: String = k.get_value("InstallDate").unwrap_or_default();
            out.push(InstalledApp {
                id: format!("{}|{}", tag, sub),
                name,
                publisher: publisher.trim().to_string(),
                version,
                install_location: location,
                size: size_kb as u64 * 1024,
                install_date: date,
                scope,
                can_uninstall: !uninstall.is_empty(),
                icon: None,
                icon_src,
                uninstall,
            });
        }
    }
    out.sort_by(|a, b| a.name.to_lowercase().cmp(&b.name.to_lowercase()));
    out
}

#[cfg(not(windows))]
pub fn installed_apps() -> Vec<InstalledApp> {
    Vec::new()
}

/// Installed apps with their icons. Icons are read in parallel.
pub fn installed_apps_with_icons() -> Vec<InstalledApp> {
    use rayon::prelude::*;
    let mut apps = installed_apps();
    apps.par_iter_mut().for_each(|a| {
        if let Some((p, i)) = &a.icon_src {
            a.icon = crate::icons::data_url(p, *i);
        }
    });
    apps
}

pub fn uninstall(id: &str) -> Res<()> {
    let app = installed_apps().into_iter().find(|a| a.id == id);
    match app {
        Some(a) if !a.uninstall.is_empty() => crate::platform::run_uninstall(&a.uninstall),
        Some(_) => fail("This app has no uninstaller"),
        None => fail("App not found"),
    }
}

fn bases() -> Vec<(&'static str, PathBuf)> {
    let mut v = Vec::new();
    if let Some(p) = env_path("LOCALAPPDATA") {
        v.push(("Local AppData", p.clone()));
        v.push(("Local Programs", p.join("Programs")));
    }
    if let Some(p) = env_path("APPDATA") {
        v.push(("Roaming AppData", p));
    }
    if let Some(p) = env_path("ProgramData") {
        v.push(("ProgramData", p));
    }
    v
}

pub fn footprint(name: &str, publisher: &str, install: &str, cancel: &Cancel) -> Vec<FootItem> {
    let name_n = clean_name(name);
    let pub_n = alnum(publisher);
    let inst_n = alnum(&basename(install));
    let mut found: Vec<(PathBuf, &'static str)> = Vec::new();
    let install = clean_location(install);
    if !install.is_empty() && Path::new(&install).is_dir() {
        found.push((PathBuf::from(&install), "Install folder"));
    }
    if name_n.len() >= 3 {
        for (label, base) in bases() {
            let Ok(rd) = fs::read_dir(&base) else { continue };
            for e in rd.flatten() {
                if !e.file_type().map(|t| t.is_dir()).unwrap_or(false) {
                    continue;
                }
                let n = alnum(&e.file_name().to_string_lossy());
                if n.is_empty() {
                    continue;
                }
                if n == name_n || (!inst_n.is_empty() && n == inst_n) {
                    found.push((e.path(), label));
                } else if !pub_n.is_empty() && n == pub_n {
                    // Vendor folder: only the sub-folder of this product belongs to the app.
                    if let Ok(rd2) = fs::read_dir(e.path()) {
                        for s in rd2.flatten() {
                            if s.file_type().map(|t| t.is_dir()).unwrap_or(false)
                                && alnum(&s.file_name().to_string_lossy()) == name_n
                            {
                                found.push((s.path(), label));
                            }
                        }
                    }
                }
            }
        }
    }
    let mut seen = HashSet::new();
    let mut out: Vec<FootItem> = found
        .into_iter()
        .filter(|(p, _)| seen.insert(norm_key(&p.to_string_lossy())))
        .map(|(p, kind)| FootItem { size: dir_size(&p, cancel).0, path: p.to_string_lossy().into_owned(), kind })
        .collect();
    out.sort_by(|a, b| b.size.cmp(&a.size));
    out
}

const SYSTEM_NAMES: &[&str] = &[
    "microsoft", "windows", "windowsapps", "modifiablewindowsapps", "packages", "temp", "programs",
    "comms", "connecteddevicesplatform", "publishers", "history", "virtualstore", "d3dscache",
    "crashdumps", "commonfiles", "packagecache", "uninstallinformation", "installshieldinstallationinformation",
    "windowspowershell", "windowsdefender", "windowsmail", "windowsnt", "windowsmediaplayer",
    "internetexplorer", "dotnet", "msbuild", "referenceassemblies", "nvidia", "nvidiacorporation",
    "intel", "amd", "realtek", "dell", "hp", "lenovo", "asus", "ssh", "usoprivate", "usoshared",
    "softwaredistribution", "regid199106commicrosoft", "application data", "applicationdata",
    "desktop", "documents", "microsoftedge", "oem", "drivers",
];

pub fn leftovers(apps: &[InstalledApp], cancel: &Cancel) -> Vec<Leftover> {
    let mut names: Vec<String> = Vec::new();
    let mut tokens: HashSet<String> = HashSet::new();
    for a in apps {
        let c = clean_name(&a.name);
        if !c.is_empty() {
            names.push(c);
        }
        for src in [&a.name, &a.publisher] {
            for t in src.split(|c: char| !c.is_alphanumeric()) {
                let t = t.to_lowercase();
                if t.len() >= 3 {
                    tokens.insert(t);
                }
            }
        }
        let b = alnum(&basename(&a.install_location));
        if !b.is_empty() {
            names.push(b);
        }
        let pb = alnum(&basename(&a.publisher));
        if !pb.is_empty() {
            names.push(pb);
        }
    }
    let is_known = |f: &str| -> bool {
        tokens.contains(f)
            || names.iter().any(|n| n == f || (f.len() >= 4 && n.contains(f)) || (n.len() >= 5 && f.contains(n.as_str())))
    };

    let mut roots: Vec<(String, PathBuf, &'static str)> = bases()
        .into_iter()
        .map(|(l, p)| (l.to_string(), p, "medium"))
        .collect();
    for v in ["ProgramFiles", "ProgramFiles(x86)"] {
        if let Some(p) = env_path(v) {
            roots.push(("Program Files".into(), p, "high"));
        }
    }

    use rayon::prelude::*;
    let cutoff = now() - 60 * 86_400;
    // Cheap pass first (names, dates), then measure the survivors in parallel.
    let mut cands: Vec<(String, PathBuf, &'static str, i64)> = Vec::new();
    for (label, base, confidence) in roots {
        let Ok(rd) = fs::read_dir(&base) else { continue };
        for e in rd.flatten() {
            let Ok(ft) = e.file_type() else { continue };
            if !ft.is_dir() || ft.is_symlink() {
                continue;
            }
            let fname = e.file_name().to_string_lossy().into_owned();
            let n = alnum(&fname);
            if n.is_empty() || SYSTEM_NAMES.contains(&n.as_str()) || is_known(&n) {
                continue;
            }
            let Ok(md) = e.metadata() else { continue };
            let m = mtime(&md);
            if m > cutoff {
                continue; // recently touched: probably still in use
            }
            cands.push((label.clone(), e.path(), confidence, m));
        }
    }
    let mut out: Vec<Leftover> = cands
        .par_iter()
        .filter_map(|(label, p, confidence, m)| {
            if cancelled(cancel) {
                return None;
            }
            let size = dir_size(p, cancel).0;
            (size >= 512 * 1024).then(|| Leftover {
                path: p.to_string_lossy().into_owned(),
                size,
                location: label.clone(),
                confidence,
                modified: *m,
            })
        })
        .collect();
    out.sort_by(|a, b| b.size.cmp(&a.size));
    out.truncate(300);
    out
}

// ---------- startup ----------

#[cfg(windows)]
mod startup_imp {
    use super::*;
    use winreg::{enums::*, RegKey, RegValue};

    const RUN: &str = "Software\\Microsoft\\Windows\\CurrentVersion\\Run";
    const RUN32: &str = "SOFTWARE\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Run";
    const APPROVED: &str = "Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\StartupApproved";

    fn hive(tag: &str) -> RegKey {
        RegKey::predef(if tag == "HKLM" { HKEY_LOCAL_MACHINE } else { HKEY_CURRENT_USER })
    }

    fn is_enabled(hive_tag: &str, approved_sub: &str, name: &str) -> bool {
        let path = format!("{}\\{}", APPROVED, approved_sub);
        hive(hive_tag)
            .open_subkey_with_flags(path, KEY_READ)
            .and_then(|k| k.get_raw_value(name))
            .map(|v| v.bytes.first().map_or(true, |b| b & 1 == 0))
            .unwrap_or(true)
    }

    pub fn list() -> Vec<StartupEntry> {
        let mut out = Vec::new();
        let regs = [("HKCU", RUN, "Run", "user", "Run"), ("HKLM", RUN, "Run", "machine", "Run"), ("HKLM", RUN32, "Run32", "machine", "Run (32-bit)")];
        for (tag, path, approved, scope, loc) in regs {
            let Ok(k) = hive(tag).open_subkey_with_flags(path, KEY_READ) else { continue };
            for (name, _) in k.enum_values().flatten() {
                let command: String = k.get_value(&name).unwrap_or_default();
                out.push(StartupEntry {
                    id: format!("reg|{}|{}|{}", tag, approved, name),
                    enabled: is_enabled(tag, approved, &name),
                    name,
                    icon: None,
                    command,
                    location: format!("Registry · {}", loc),
                    scope,
                });
            }
        }
        let dirs = [
            ("HKCU", "user", env_path("APPDATA").map(|p| p.join("Microsoft\\Windows\\Start Menu\\Programs\\Startup"))),
            ("HKLM", "machine", env_path("ProgramData").map(|p| p.join("Microsoft\\Windows\\Start Menu\\Programs\\StartUp"))),
        ];
        for (tag, scope, dir) in dirs {
            let Some(dir) = dir else { continue };
            let Ok(rd) = fs::read_dir(&dir) else { continue };
            for e in rd.flatten() {
                let name = e.file_name().to_string_lossy().into_owned();
                if name.eq_ignore_ascii_case("desktop.ini") {
                    continue;
                }
                out.push(StartupEntry {
                    id: format!("dir|{}|StartupFolder|{}", tag, name),
                    enabled: is_enabled(tag, "StartupFolder", &name),
                    command: e.path().to_string_lossy().into_owned(),
                    name,
                    icon: None,
                    location: "Startup folder".into(),
                    scope,
                });
            }
        }
        out.sort_by(|a, b| a.name.to_lowercase().cmp(&b.name.to_lowercase()));
        out
    }

    pub fn set_enabled(id: &str, enabled: bool) -> Res<()> {
        let parts: Vec<&str> = id.splitn(4, '|').collect();
        if parts.len() != 4 {
            return fail("Invalid entry");
        }
        let (tag, approved, name) = (parts[1], parts[2], parts[3]);
        let path = format!("{}\\{}", APPROVED, approved);
        let key = hive(tag)
            .create_subkey_with_flags(path, KEY_WRITE)
            .map(|(k, _)| k)
            .map_err(|e| {
                if e.kind() == std::io::ErrorKind::PermissionDenied {
                    AppError("Access denied. Run Fluent Cleaner as administrator to change this entry.".into())
                } else {
                    AppError(e.to_string())
                }
            })?;
        let mut bytes = vec![0u8; 12];
        if enabled {
            bytes[0] = 2;
        } else {
            bytes[0] = 3;
            let ft = (now() as u64 + 11_644_473_600) * 10_000_000;
            bytes[4..12].copy_from_slice(&ft.to_le_bytes());
        }
        key.set_raw_value(name, &RegValue { bytes, vtype: REG_BINARY })?;
        Ok(())
    }
}

#[cfg(not(windows))]
mod startup_imp {
    use super::*;
    pub fn list() -> Vec<StartupEntry> {
        Vec::new()
    }
    pub fn set_enabled(_: &str, _: bool) -> Res<()> {
        fail("Windows only")
    }
}

pub fn startup_list() -> Vec<StartupEntry> {
    use rayon::prelude::*;
    let mut list = startup_imp::list();
    list.par_iter_mut().for_each(|e| {
        let src = if e.command.to_lowercase().ends_with(".lnk") {
            None
        } else {
            crate::icons::exe_from_command(&e.command)
        };
        let path = src.unwrap_or_else(|| e.command.clone());
        if std::path::Path::new(&path).is_file() {
            e.icon = crate::icons::data_url(&path, 0);
        }
    });
    list
}

pub fn set_startup_enabled(id: &str, enabled: bool) -> Res<()> {
    startup_imp::set_enabled(id, enabled)
}
