//! Entries that installed programs add to Explorer's context menu as plain registry "verbs" (HKCR\*\shell\<verb>\command ...),
//! read from a `reg export` text. Pure string handling, so it is unit-tested without Windows.
use serde::Serialize;
use std::collections::HashMap;

#[derive(Serialize, Clone, Debug, PartialEq)]
pub struct ShellVerb {
    /// "<scope>:<verb key>", stable across runs
    pub id: String,
    /// file, folder, bg (inside a folder) or any
    pub scope: String,
    pub label: String,
    /// the command line with %1 / %V placeholders
    pub command: String,
    /// the program of the command (for its icon)
    pub exe: String,
}

/// verbs that belong to Windows itself (or are plain "open" actions Explorer already offers)
const SYSTEM_VERBS: &[&str] = &[
    "open", "edit", "print", "printto", "runas", "runasuser", "play", "enqueue", "explore", "find", "opennewwindow", "opennewprocess", "opennewtab",
    "opencontaining", "opencontainingfolder", "pintohome", "pintostartscreen", "cmd", "properties", "delete", "rename", "copy", "cut", "paste",
    "preview", "setdesktopwallpaper", "playwithwindowsmediaplayer", "addtowindowsmediaplayerlist",
];

/// Splits a command line into the program and its arguments ("C:\a b\x.exe" "%1"  ->  (C:\a b\x.exe, "%1")).
pub fn split_command(cmd: &str) -> (String, String) {
    let c = cmd.trim();
    if let Some(rest) = c.strip_prefix('"') {
        return match rest.find('"') {
            Some(i) => (rest[..i].to_string(), rest[i + 1..].trim().to_string()),
            None => (rest.to_string(), String::new()),
        };
    }
    let lower = c.to_ascii_lowercase();
    for ext in [".exe", ".com", ".bat", ".cmd"] {
        if let Some(i) = lower.find(ext) {
            let end = i + ext.len();
            if lower[end..].is_empty() || lower[end..].starts_with(' ') {
                return (c[..end].to_string(), c[end..].trim().to_string());
            }
        }
    }
    match c.split_once(' ') {
        Some((a, b)) => (a.to_string(), b.trim().to_string()),
        None => (c.to_string(), String::new()),
    }
}

/// Replaces the Explorer placeholders (%1 %L %V %D %W ...) with `path`, drops %* and %2..%9, and expands %ENV% variables.
pub fn expand_command(cmd: &str, path: &str, env: &dyn Fn(&str) -> Option<String>) -> String {
    let cs: Vec<char> = cmd.chars().collect();
    let mut out = String::with_capacity(cmd.len() + path.len());
    let mut i = 0;
    while i < cs.len() {
        if cs[i] != '%' {
            out.push(cs[i]);
            i += 1;
            continue;
        }
        match cs.get(i + 1) {
            Some('1') | Some('L') | Some('l') | Some('V') | Some('v') | Some('D') | Some('d') | Some('W') | Some('w') => {
                out.push_str(path);
                i += 2;
            }
            Some('*') | Some('2'..='9') => i += 2,
            Some('%') => {
                out.push('%');
                i += 2;
            }
            Some(_) => {
                // %NAME%
                if let Some(j) = cs[i + 1..].iter().position(|c| *c == '%') {
                    let name: String = cs[i + 1..i + 1 + j].iter().collect();
                    if let Some(v) = env(&name) {
                        out.push_str(&v);
                        i += j + 2;
                        continue;
                    }
                }
                out.push('%');
                i += 1;
            }
            None => {
                out.push('%');
                i += 1;
            }
        }
    }
    out
}

/// the text of a .reg value: "..." (with \\ and \" escapes) or hex(2):/hex(1): UTF-16 bytes
fn reg_value(raw: &str) -> Option<String> {
    let raw = raw.trim();
    if let Some(s) = raw.strip_prefix('"') {
        let s = s.strip_suffix('"').unwrap_or(s);
        let mut out = String::with_capacity(s.len());
        let mut it = s.chars();
        while let Some(c) = it.next() {
            if c == '\\' {
                match it.next() {
                    Some(n) => out.push(n),
                    None => out.push('\\'),
                }
            } else {
                out.push(c);
            }
        }
        return Some(out);
    }
    let hex = raw.strip_prefix("hex(2):").or_else(|| raw.strip_prefix("hex(1):"))?;
    let bytes: Vec<u8> = hex.split(',').filter_map(|h| u8::from_str_radix(h.trim(), 16).ok()).collect();
    let units: Vec<u16> = bytes.chunks(2).filter(|c| c.len() == 2).map(|c| u16::from_le_bytes([c[0], c[1]])).collect();
    let s = String::from_utf16_lossy(&units);
    Some(s.trim_end_matches('\0').to_string())
}

#[derive(Default)]
struct Acc {
    name: String,
    default: Option<String>,
    mui: Option<String>,
    command: Option<String>,
    disabled: bool,
}

/// Parses the `reg export` of `HKCR\<root>\shell` (root: "*", "Directory", "Directory\Background" ...) into verbs of the given scope.
pub fn parse_verbs(text: &str, root: &str, scope: &str, env: &dyn Fn(&str) -> Option<String>) -> Vec<ShellVerb> {
    let prefix = format!("hkey_classes_root\\{}\\shell\\", root.to_ascii_lowercase());
    // join lines continued with a trailing backslash (long hex values)
    let mut lines: Vec<String> = Vec::new();
    let mut carry = String::new();
    for l in text.lines() {
        let l = l.trim_end_matches('\r');
        if !carry.is_empty() {
            carry.push_str(l.trim());
        } else {
            carry = l.to_string();
        }
        if carry.ends_with('\\') && carry.contains("hex") {
            carry.pop();
            continue;
        }
        lines.push(std::mem::take(&mut carry));
    }
    let mut order: Vec<String> = Vec::new();
    let mut verbs: HashMap<String, Acc> = HashMap::new();
    let mut cur: Option<(String, bool)> = None; // (verb key lowercase, is the command sub-key)
    for l in &lines {
        let l = l.trim();
        if let Some(k) = l.strip_prefix('[').and_then(|k| k.strip_suffix(']')) {
            cur = None;
            let kl = k.to_ascii_lowercase();
            if let Some(rest) = kl.strip_prefix(&prefix) {
                let orig_rest = &k[prefix.len()..];
                let parts: Vec<&str> = rest.split('\\').collect();
                let oparts: Vec<&str> = orig_rest.split('\\').collect();
                if parts.len() == 1 {
                    let acc = verbs.entry(parts[0].to_string()).or_insert_with(|| {
                        order.push(parts[0].to_string());
                        Acc { name: oparts[0].to_string(), ..Default::default() }
                    });
                    let _ = acc;
                    cur = Some((parts[0].to_string(), false));
                } else if parts.len() == 2 && parts[1] == "command" && verbs.contains_key(parts[0]) {
                    cur = Some((parts[0].to_string(), true));
                }
            }
            continue;
        }
        let Some((key, is_cmd)) = &cur else { continue };
        let Some((name, value)) = l.split_once('=') else { continue };
        let name = name.trim();
        let Some(acc) = verbs.get_mut(key) else { continue };
        let name = if name == "@" { "@".to_string() } else { name.trim_matches('"').to_ascii_lowercase() };
        let val = reg_value(value);
        if *is_cmd {
            if name == "@" {
                acc.command = val;
            }
        } else {
            match name.as_str() {
                "@" => acc.default = val,
                "muiverb" => acc.mui = val,
                "legacydisable" | "programmaticaccessonly" => acc.disabled = true,
                _ => {}
            }
        }
    }
    let mut out = Vec::new();
    for key in order {
        let a = &verbs[&key];
        if a.disabled || SYSTEM_VERBS.contains(&key.as_str()) {
            continue;
        }
        let Some(cmd) = a.command.as_ref().filter(|c| !c.trim().is_empty()) else { continue };
        let (exe, _) = split_command(&expand_command(cmd, "", env));
        let exe_l = exe.to_ascii_lowercase();
        if exe_l.ends_with("rundll32.exe") || exe_l.ends_with("dllhost.exe") || exe_l.ends_with("explorer.exe") || exe.is_empty() {
            continue;
        }
        let label = [a.mui.as_ref(), a.default.as_ref()]
            .into_iter()
            .flatten()
            .map(|s| s.replace('&', ""))
            .find(|s| !s.trim().is_empty() && !s.starts_with('@'))
            .unwrap_or_else(|| a.name.clone());
        out.push(ShellVerb { id: format!("{scope}:{}", a.name), scope: scope.to_string(), label: label.trim().to_string(), command: cmd.clone(), exe });
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;
    fn noenv(_: &str) -> Option<String> { None }

    #[test]
    fn splits() {
        assert_eq!(split_command(r#""C:\Program Files\X\x.exe" "%1""#), (r"C:\Program Files\X\x.exe".into(), r#""%1""#.into()));
        assert_eq!(split_command(r"C:\Tools\y.exe --open %V"), (r"C:\Tools\y.exe".into(), "--open %V".into()));
        assert_eq!(split_command("notepad"), ("notepad".into(), String::new()));
    }
    #[test]
    fn expands() {
        let e = |n: &str| if n == "SystemRoot" { Some(r"C:\Windows".to_string()) } else { None };
        assert_eq!(expand_command(r#""%SystemRoot%\a.exe" "%1" %*"#, r"D:\f g\h.txt", &e), r#""C:\Windows\a.exe" "D:\f g\h.txt" "#);
        assert_eq!(expand_command("100%% sure", "p", &noenv), "100% sure");
    }
    #[test]
    fn parses() {
        let reg = "Windows Registry Editor Version 5.00\r\n\r\n[HKEY_CLASSES_ROOT\\*\\shell\\VSCode]\r\n@=\"Open with &Code\"\r\n\"Icon\"=\"C:\\\\x\\\\Code.exe\"\r\n\r\n[HKEY_CLASSES_ROOT\\*\\shell\\VSCode\\command]\r\n@=\"\\\"C:\\\\x\\\\Code.exe\\\" \\\"%1\\\"\"\r\n\r\n[HKEY_CLASSES_ROOT\\*\\shell\\open]\r\n@=\"Open\"\r\n[HKEY_CLASSES_ROOT\\*\\shell\\open\\command]\r\n@=\"x.exe %1\"\r\n[HKEY_CLASSES_ROOT\\*\\shell\\Nocmd]\r\n@=\"No command\"\r\n";
        let v = parse_verbs(reg, "*", "file", &noenv);
        assert_eq!(v.len(), 1);
        assert_eq!(v[0].label, "Open with Code");
        assert_eq!(v[0].exe, r"C:\x\Code.exe");
        assert_eq!(v[0].id, "file:VSCode");
    }
    #[test]
    fn hex_value() {
        let s = reg_value("hex(2):25,00,41,00,25,00,00,00").unwrap();
        assert_eq!(s, "%A%");
    }
}
