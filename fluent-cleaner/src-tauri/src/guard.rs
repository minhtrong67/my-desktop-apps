//! Safety net for every delete operation. The UI already asks for review, but
//! the backend refuses to touch protected Windows locations regardless.

use crate::common::*;
use std::path::Path;

fn env_key(name: &str) -> Option<String> {
    env_path(name).map(|p| norm_key(&p.to_string_lossy()))
}

const WINDOWS_ALLOWED: &[&str] = &[
    "\\temp",
    "\\softwaredistribution\\download",
    "\\logs",
    "\\minidump",
    "\\memory.dmp",
    "\\livekernelreports",
    "\\windows.old",
];

const PROGRAM_FILES_BLOCKED: &[&str] = &[
    "windowsapps",
    "windows defender",
    "windows defender advanced threat protection",
    "common files",
    "microsoft",
    "windows mail",
    "windows media player",
    "windows nt",
    "windows photo viewer",
    "windows security",
    "windowspowershell",
    "internet explorer",
    "modifiablewindowsapps",
    "reference assemblies",
    "msbuild",
    "dotnet",
    "microsoft.net",
    "windows portable devices",
    "windows sidebar",
];

/// Returns a short reason when the path must never be deleted.
pub fn blocked_reason(path: &Path) -> Option<&'static str> {
    let key = norm_key(&path.to_string_lossy());
    if key.is_empty() {
        return Some("Empty path");
    }
    // Drive roots such as "c:\".
    if key.len() <= 3 && key.contains(':') {
        return Some("Drive root");
    }
    if key.contains("\\$recycle.bin") || key.contains("\\system volume information") {
        return Some("Protected system folder");
    }

    let windir = env_key("SystemRoot").or_else(|| env_key("windir"));
    let pf = env_key("ProgramFiles");
    let pf86 = env_key("ProgramFiles(x86)");
    let pdata = env_key("ProgramData");
    let profile = env_key("USERPROFILE");
    let users = profile
        .as_ref()
        .and_then(|p| p.rfind('\\').map(|i| p[..i].to_string()));
    let appdata = env_key("APPDATA");
    let local = env_key("LOCALAPPDATA");

    let exact: Vec<Option<String>> = vec![
        windir.clone(),
        pf.clone(),
        pf86.clone(),
        pdata,
        profile.clone(),
        users,
        appdata,
        local,
    ];
    if exact.iter().flatten().any(|e| *e == key) {
        return Some("Protected folder");
    }
    if let Some(p) = &profile {
        for sub in ["desktop", "documents", "downloads", "pictures", "music", "videos"] {
            if key == format!("{}\\{}", p, sub) {
                return Some("Personal library folder");
            }
        }
    }

    if let Some(w) = &windir {
        if let Some(rest) = key.strip_prefix(w.as_str()) {
            if rest.starts_with('\\') {
                let ok = WINDOWS_ALLOWED.iter().any(|a| rest == *a || rest.starts_with(&format!("{}\\", a)));
                if !ok {
                    return Some("Windows system files");
                }
            }
        }
    }
    for base in [&pf, &pf86].into_iter().flatten() {
        if let Some(rest) = key.strip_prefix(base.as_str()) {
            if let Some(rest) = rest.strip_prefix('\\') {
                let first = rest.split('\\').next().unwrap_or("");
                if PROGRAM_FILES_BLOCKED.contains(&first) {
                    return Some("Windows component");
                }
            }
        }
    }
    None
}
