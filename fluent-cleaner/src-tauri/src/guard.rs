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

    if let Some(r) = generic_block(&key) {
        return Some(r);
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

const TOP_LEVEL_BLOCKED: &[&str] = &[
    "windows", "users", "program files", "program files (x86)", "programdata", "recovery", "boot", "efi",
    "$windows.~bt", "$windows.~ws", "$winreagent", "system volume information", "$recycle.bin", "documents and settings",
];
const WHOLE_TREE_BLOCKED: &[&str] = &["recovery", "boot", "efi", "$windows.~bt", "$winreagent"];
const SYSTEM_FILES: &[&str] = &["pagefile.sys", "hiberfil.sys", "swapfile.sys", "bootmgr", "bootnxt", "ntuser.dat", "usrclass.dat", "desktop.ini"];
const CREDENTIAL_DIRS: &[&str] = &["\\microsoft\\credentials", "\\microsoft\\protect", "\\microsoft\\crypto", "\\microsoft\\systemcertificates", "\\microsoft\\vault"];

/// Checks that depend only on the path text, not on environment variables.
pub fn generic_block(key: &str) -> Option<&'static str> {
    let comps: Vec<&str> = key.split('\\').collect();
    if comps.iter().any(|c| matches!(*c, "system32" | "syswow64" | "winsxs")) {
        return Some("Windows system files");
    }
    let name = comps.last().copied().unwrap_or("");
    if SYSTEM_FILES.contains(&name) || name.starts_with("ntuser.dat") || name.starts_with("usrclass.dat") {
        return Some("Windows system file");
    }
    if CREDENTIAL_DIRS.iter().any(|d| key.contains(d)) {
        return Some("Windows credentials");
    }
    // "<drive>:\\<top>\\..." on any drive.
    let b = key.as_bytes();
    if b.len() > 3 && b[1] == b':' && b[2] == b'\\' {
        let rest = &key[3..];
        let top = rest.split('\\').next().unwrap_or("");
        let depth = rest.split('\\').count();
        if depth == 1 && TOP_LEVEL_BLOCKED.contains(&top) {
            return Some("Protected system folder");
        }
        if WHOLE_TREE_BLOCKED.contains(&top) {
            return Some("Protected system folder");
        }
        if top == "windows" && depth > 1 {
            let sub = &rest["windows".len()..];
            let ok = WINDOWS_ALLOWED.iter().any(|a| sub == *a || sub.starts_with(&format!("{}\\", a)));
            if !ok {
                return Some("Windows system files");
            }
        }
        // A user profile folder itself, e.g. "c:\\users\\name", "c:\\users\\public".
        if top == "users" && depth == 2 {
            return Some("User profile");
        }
        // "c:\\users\\name\\appdata" and its Microsoft folders.
        if top == "users" {
            let parts: Vec<&str> = rest.split('\\').collect();
            if parts.len() == 3 && parts[2] == "appdata" {
                return Some("Protected folder");
            }
            if parts.len() >= 4 && parts[2] == "appdata" && parts.len() == 5 && parts[4] == "microsoft" {
                return Some("Protected folder");
            }
        }
        if top == "programdata" && depth == 2 && rest.ends_with("microsoft") {
            return Some("Protected folder");
        }
    }
    None
}

#[cfg(test)]
mod tests {
    use super::generic_block as g;
    #[test]
    fn blocks_system_locations() {
        for p in [
            "c:\\windows", "c:\\windows\\system32\\kernel32.dll", "d:\\windows\\fonts", "c:\\users", "c:\\users\\bob",
            "c:\\users\\bob\\appdata", "c:\\users\\bob\\appdata\\roaming\\microsoft", "c:\\users\\bob\\ntuser.dat",
            "c:\\pagefile.sys", "c:\\program files", "c:\\programdata\\microsoft", "c:\\recovery\\x", "e:\\boot",
            "c:\\users\\bob\\appdata\\roaming\\microsoft\\protect\\s-1",
        ] {
            assert!(g(p).is_some(), "{p} should be blocked");
        }
    }
    #[test]
    fn allows_normal_locations() {
        for p in [
            "c:\\windows\\temp", "c:\\windows\\temp\\a.tmp", "c:\\users\\bob\\appdata\\local\\temp", "c:\\users\\bob\\downloads\\a.zip",
            "d:\\games\\x", "c:\\users\\bob\\appdata\\local\\google\\chrome\\user data\\default\\cache", "c:\\program files\\myapp",
            "c:\\windows\\softwaredistribution\\download",
        ] {
            assert!(g(p).is_none(), "{p} should be allowed");
        }
    }
}
