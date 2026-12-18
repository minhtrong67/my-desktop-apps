//! Context-menu helpers: the entries other programs add to Explorer's menu, the shells / terminals installed on this PC, and the native
//! Windows context menu (the real Explorer menu, shown on request instead of the app's own).
use crate::regverbs::{expand_command, parse_verbs, split_command, ShellVerb};
use serde::Serialize;
use std::path::{Path, PathBuf};
use std::process::Command;

#[cfg(windows)]
fn quiet(mut c: Command) -> Command {
    use std::os::windows::process::CommandExt;
    c.creation_flags(0x0800_0000); // CREATE_NO_WINDOW
    c
}
#[cfg(not(windows))]
fn quiet(c: Command) -> Command {
    c
}

fn env_var(name: &str) -> Option<String> {
    std::env::var(name).ok()
}

/* ------------------------------------------------------------------ entries of installed programs (registry verbs) */

/// Reads `reg export HKCR\<root>\shell` as text ("" when the key does not exist).
#[cfg(windows)]
fn export_shell_key(root: &str, tag: &str) -> String {
    let tmp = std::env::temp_dir().join(format!("ef-shell-{}-{}.reg", std::process::id(), tag));
    let key = format!("HKCR\\{root}\\shell");
    let ok = quiet(Command::new("reg")).args(["export", &key, &tmp.to_string_lossy(), "/y"]).output().map(|o| o.status.success()).unwrap_or(false);
    if !ok {
        return String::new();
    }
    let bytes = std::fs::read(&tmp).unwrap_or_default();
    let _ = std::fs::remove_file(&tmp);
    if bytes.len() >= 2 && bytes[0] == 0xFF && bytes[1] == 0xFE {
        let units: Vec<u16> = bytes[2..].chunks(2).filter(|c| c.len() == 2).map(|c| u16::from_le_bytes([c[0], c[1]])).collect();
        String::from_utf16_lossy(&units)
    } else {
        String::from_utf8_lossy(&bytes).into_owned()
    }
}

/// The plain "verb" entries programs have added to the context menu of files, folders and folder backgrounds
/// (Open with Code, Git Bash Here, ...). Entries that are Windows' own, or need a shell extension, are left out.
#[tauri::command]
pub async fn shell_verbs() -> Vec<ShellVerb> {
    tauri::async_runtime::spawn_blocking(|| {
        #[allow(unused_mut)]
        let mut all: Vec<ShellVerb> = Vec::new();
        #[cfg(windows)]
        for (root, scope) in [("*", "file"), ("Directory", "folder"), ("Directory\\Background", "bg"), ("AllFileSystemObjects", "any")] {
            let text = export_shell_key(root, scope);
            for v in parse_verbs(&text, root, scope, &env_var) {
                if !all.iter().any(|o| o.scope == v.scope && o.label.eq_ignore_ascii_case(&v.label)) {
                    all.push(v);
                }
            }
        }
        #[cfg(not(windows))]
        let _ = parse_verbs;
        all.sort_by(|a, b| a.label.to_lowercase().cmp(&b.label.to_lowercase()));
        all
    })
    .await
    .unwrap_or_default()
}

/// Runs a verb command for `path` (placeholders %1 %V ... are replaced, environment variables expanded).
#[tauri::command]
pub fn run_verb(command: String, path: String) -> Result<(), String> {
    let full = expand_command(&command, &path, &env_var);
    let (exe, params) = split_command(&full);
    if exe.is_empty() {
        return Err("empty-command".into());
    }
    #[cfg(windows)]
    {
        crate::extras::shell_open(&exe, &params)
    }
    #[cfg(not(windows))]
    {
        let _ = params;
        Command::new(exe).spawn().map(|_| ()).map_err(|e| e.to_string())
    }
}

/* ------------------------------------------------------------------ shells and terminals */

#[derive(Serialize)]
pub struct ShellInfo {
    id: String,
    name: String,
    exe: String,
    /// where Windows can read the icon of this shell from (Windows Terminal's own program lives in a store package)
    icon: String,
    /// windows-powershell, powershell, terminal, cmd, bash or wsl
    kind: String,
    version: String,
}

fn is_file(p: &str) -> bool {
    Path::new(p).is_file()
}

/// path of an installed shell by id (wt, pwsh, winps, cmd, gitbash, wsl)
fn shell_exe(id: &str) -> Option<String> {
    let (local, pf, win) = (env_var("LOCALAPPDATA").unwrap_or_default(), env_var("ProgramFiles").unwrap_or_default(), env_var("SystemRoot").unwrap_or_else(|| r"C:\Windows".into()));
    let mut c: Vec<String> = Vec::new();
    match id {
        "wt" => c.push(format!(r"{local}\Microsoft\WindowsApps\wt.exe")),
        "winps" => c.push(format!(r"{win}\System32\WindowsPowerShell\v1.0\powershell.exe")),
        "cmd" => c.push(format!(r"{win}\System32\cmd.exe")),
        "wsl" => c.push(format!(r"{win}\System32\wsl.exe")),
        "gitbash" => {
            c.push(format!(r"{pf}\Git\git-bash.exe"));
            c.push(format!(r"{local}\Programs\Git\git-bash.exe"));
        }
        "pwsh" => {
            for base in [format!(r"{pf}\PowerShell"), format!(r"{local}\Programs\PowerShell")] {
                if let Ok(rd) = std::fs::read_dir(&base) {
                    let mut dirs: Vec<PathBuf> = rd.flatten().map(|e| e.path()).filter(|p| p.is_dir()).collect();
                    dirs.sort();
                    dirs.reverse(); // newest folder name first (7 before 7-preview before 6)
                    for d in dirs {
                        c.push(d.join("pwsh.exe").to_string_lossy().into_owned());
                    }
                }
            }
            c.push(format!(r"{local}\Microsoft\WindowsApps\pwsh.exe"));
        }
        _ => {}
    }
    c.into_iter().find(|p| is_file(p))
}

/// the program file of the Windows Terminal store package (wt.exe itself is only an alias without an icon)
fn wt_package_exe() -> Option<String> {
    let base = r"HKCU\Software\Classes\Local Settings\Software\Microsoft\Windows\CurrentVersion\AppModel\Repository\Packages";
    let out = quiet(Command::new("reg")).args(["query", base, "/f", "Microsoft.WindowsTerminal_", "/k"]).output().ok()?;
    let text = String::from_utf8_lossy(&out.stdout).to_string();
    let mut keys: Vec<String> = text.lines().map(|l| l.trim().to_string()).filter(|l| l.contains("Microsoft.WindowsTerminal_") && !l.contains("Preview") && !l.contains("Canary")).collect();
    keys.sort();
    keys.reverse(); // newest version last in name order, so first after reversing
    for k in keys {
        let o = quiet(Command::new("reg")).args(["query", &k, "/v", "PackageRootFolder"]).output().ok()?;
        let t = String::from_utf8_lossy(&o.stdout).to_string();
        if let Some(line) = t.lines().find(|l| l.contains("PackageRootFolder")) {
            if let Some(v) = line.splitn(2, "REG_SZ").nth(1) {
                for exe in ["WindowsTerminal.exe", "wt.exe"] {
                    let p = Path::new(v.trim()).join(exe);
                    if p.is_file() {
                        return Some(p.to_string_lossy().into_owned());
                    }
                }
            }
        }
    }
    None
}

/// "7.4.6" from the PowerShell 7 program itself ("" when it cannot be asked)
fn pwsh_version(exe: &str) -> String {
    quiet(Command::new(exe))
        .args(["-NoLogo", "-NoProfile", "-NonInteractive", "-Command", "$PSVersionTable.PSVersion.ToString()"])
        .output()
        .ok()
        .filter(|o| o.status.success())
        .map(|o| String::from_utf8_lossy(&o.stdout).trim().to_string())
        .unwrap_or_default()
}

/// The shells and terminals installed on this PC, for the "Open in PowerShell" choice in Settings.
#[tauri::command]
pub async fn list_shells() -> Vec<ShellInfo> {
    tauri::async_runtime::spawn_blocking(|| {
        let mut out = Vec::new();
        if let Some(exe) = shell_exe("wt") {
            let icon = wt_package_exe().unwrap_or_else(|| exe.clone());
            out.push(ShellInfo { id: "wt".into(), name: "Windows Terminal".into(), exe, icon, kind: "terminal".into(), version: String::new() });
        }
        if let Some(exe) = shell_exe("pwsh") {
            let version = pwsh_version(&exe);
            out.push(ShellInfo { id: "pwsh".into(), name: "PowerShell".into(), icon: exe.clone(), exe, kind: "powershell".into(), version });
        }
        if let Some(exe) = shell_exe("winps") {
            out.push(ShellInfo { id: "winps".into(), name: "Windows PowerShell".into(), icon: exe.clone(), exe, kind: "windows-powershell".into(), version: "5.1".into() });
        }
        if let Some(exe) = shell_exe("cmd") {
            out.push(ShellInfo { id: "cmd".into(), name: "Command Prompt".into(), icon: exe.clone(), exe, kind: "cmd".into(), version: String::new() });
        }
        if let Some(exe) = shell_exe("gitbash") {
            out.push(ShellInfo { id: "gitbash".into(), name: "Git Bash".into(), icon: exe.clone(), exe, kind: "bash".into(), version: String::new() });
        }
        if let Some(exe) = shell_exe("wsl") {
            out.push(ShellInfo { id: "wsl".into(), name: "WSL".into(), icon: exe.clone(), exe, kind: "wsl".into(), version: String::new() });
        }
        out
    })
    .await
    .unwrap_or_default()
}

/// The shell a new terminal window opens with on this PC: Windows Terminal when it is installed and is (or may be) the default terminal app,
/// otherwise the console host with Command Prompt. Returns an id from `list_shells`.
#[tauri::command]
pub fn default_shell() -> String {
    #[cfg(windows)]
    {
        let query = |key: &str, value: &str| -> String {
            quiet(Command::new("reg")).args(["query", key, "/v", value]).output().map(|o| String::from_utf8_lossy(&o.stdout).to_string()).unwrap_or_default()
        };
        // Settings > Privacy & security > For developers > Terminal: the console host has this fixed id, "Let Windows decide" is all zeros or missing
        let term = query(r"HKCU\Console\%%Startup", "DelegationTerminal").to_ascii_uppercase();
        let console_host = term.contains("B23D10C0-E52E-411E-9D5B-C09FDF709C7D");
        let explicit = term.contains("{") && !term.contains("{00000000-0000-0000-0000-000000000000}".to_ascii_uppercase().as_str()) && !console_host;
        let build: u32 = query(r"HKLM\SOFTWARE\Microsoft\Windows NT\CurrentVersion", "CurrentBuildNumber")
            .split_whitespace()
            .last()
            .and_then(|b| b.parse().ok())
            .unwrap_or(0);
        let wt = shell_exe("wt").is_some();
        if wt && !console_host && (explicit || build >= 22621) {
            return "wt".into();
        }
    }
    "cmd".into()
}

/// Opens a shell / terminal in the folder of `path` (or in `path` itself when it is a folder). `shell` is an id from `list_shells`.
#[tauri::command]
pub fn open_shell(shell: String, path: String) -> Result<(), String> {
    let p = PathBuf::from(&path);
    let dir = if p.is_dir() { p.clone() } else { p.parent().map(|x| x.to_path_buf()).unwrap_or_else(|| p.clone()) };
    let dir_s = dir.to_string_lossy().into_owned();
    let exe = shell_exe(&shell).ok_or_else(|| "not-installed".to_string())?;
    match shell.as_str() {
        "wt" => quiet(Command::new(&exe)).args(["-d", &dir_s]).spawn().map(|_| ()).map_err(|e| e.to_string()),
        "gitbash" => Command::new(&exe).arg(format!("--cd={dir_s}")).spawn().map(|_| ()).map_err(|e| e.to_string()),
        _ => quiet(Command::new("cmd")).args(["/C", "start", "", "/D", &dir_s, &exe]).spawn().map(|_| ()).map_err(|e| e.to_string()),
    }
}

/* ------------------------------------------------------------------ the native Windows context menu */

/// Shows the real Explorer context menu for these items at a point of the window (client coordinates, CSS pixels).
/// Used instead of the app's own menu when the user turns that on in Settings. Items must share one folder.
#[tauri::command]
pub fn show_native_menu(window: tauri::WebviewWindow, paths: Vec<String>, x: f64, y: f64) -> Result<(), String> {
    if paths.is_empty() {
        return Err("no-items".into());
    }
    #[cfg(windows)]
    {
        let scale = window.scale_factor().map_err(|e| e.to_string())?;
        let pos = window.inner_position().map_err(|e| e.to_string())?;
        let (sx, sy) = (pos.x + (x * scale).round() as i32, pos.y + (y * scale).round() as i32);
        window.run_on_main_thread(move || {
            let _ = native::show(&paths, sx, sy);
        })
        .map_err(|e| e.to_string())
    }
    #[cfg(not(windows))]
    {
        let _ = (window, x, y);
        Err("unsupported".into())
    }
}

#[cfg(windows)]
mod native {
    use std::cell::RefCell;
    use windows::{
        core::{w, Interface, HSTRING, PCSTR},
        Win32::{
            Foundation::{HWND, LPARAM, LRESULT, WPARAM},
            System::{Com::CoTaskMemFree, LibraryLoader::GetModuleHandleW},
            UI::{
                Shell::{
                    ILFindLastID, IContextMenu, IContextMenu2, IContextMenu3, IShellFolder, SHBindToParent, SHParseDisplayName, CMF_CANRENAME, CMF_EXTENDEDVERBS, CMF_NORMAL,
                    CMINVOKECOMMANDINFO,
                },
                Shell::Common::ITEMIDLIST,
                WindowsAndMessaging::{
                    CreatePopupMenu, CreateWindowExW, DefWindowProcW, DestroyMenu, DestroyWindow, RegisterClassW, SetForegroundWindow, TrackPopupMenu, HMENU, SW_SHOWNORMAL,
                    TPM_RETURNCMD, TPM_RIGHTBUTTON, WINDOW_EX_STYLE, WINDOW_STYLE, WM_DRAWITEM, WM_INITMENUPOPUP, WM_MEASUREITEM, WM_MENUCHAR, WNDCLASSW,
                },
            },
        },
    };

    thread_local! {
        /// the open menu, so the owner window can pass the messages of its sub-menus (Send to, Open with ...) on to it
        static MENU: RefCell<Option<IContextMenu>> = const { RefCell::new(None) };
    }

    unsafe extern "system" fn proc(hwnd: HWND, msg: u32, wp: WPARAM, lp: LPARAM) -> LRESULT {
        if msg == WM_INITMENUPOPUP || msg == WM_DRAWITEM || msg == WM_MEASUREITEM || msg == WM_MENUCHAR {
            let handled = MENU.with(|m| {
                let guard = m.borrow();
                let menu = guard.as_ref()?;
                let mut res = LRESULT(0);
                if let Ok(c3) = menu.cast::<IContextMenu3>() {
                    if c3.HandleMenuMsg2(msg, wp, lp, Some(&mut res)).is_ok() {
                        return Some(res);
                    }
                }
                if let Ok(c2) = menu.cast::<IContextMenu2>() {
                    if c2.HandleMenuMsg(msg, wp, lp).is_ok() {
                        return Some(LRESULT(0));
                    }
                }
                None
            });
            if let Some(r) = handled {
                return r;
            }
        }
        DefWindowProcW(hwnd, msg, wp, lp)
    }

    pub fn show(paths: &[String], x: i32, y: i32) -> windows::core::Result<()> {
        unsafe {
            // an invisible owner window: the menu needs one that belongs to this thread, and it receives the sub-menu messages
            let hinst = GetModuleHandleW(None)?;
            let class = w!("ExpressiveFileMenuHost");
            let wc = WNDCLASSW { lpfnWndProc: Some(proc), hInstance: hinst.into(), lpszClassName: class, ..Default::default() };
            RegisterClassW(&wc); // fails harmlessly when it is already registered
            let host = CreateWindowExW(WINDOW_EX_STYLE(0), class, w!(""), WINDOW_STYLE(0), 0, 0, 0, 0, None, None, Some(hinst.into()), None)?;

            let mut pidls: Vec<*mut ITEMIDLIST> = Vec::new();
            for p in paths {
                let mut pidl: *mut ITEMIDLIST = std::ptr::null_mut();
                if SHParseDisplayName(&HSTRING::from(p.as_str()), None, &mut pidl, 0, None).is_ok() && !pidl.is_null() {
                    pidls.push(pidl);
                }
            }
            let result = (|| -> windows::core::Result<()> {
                if pidls.is_empty() {
                    return Err(windows::core::Error::from_hresult(windows::core::HRESULT(-2147467259))); // E_FAIL
                }
                let folder: IShellFolder = SHBindToParent(pidls[0], None)?;
                let children: Vec<*const ITEMIDLIST> = pidls.iter().map(|p| ILFindLastID(*p) as *const ITEMIDLIST).collect();
                let menu: IContextMenu = folder.GetUIObjectOf(host, &children, None)?;
                MENU.with(|m| *m.borrow_mut() = Some(menu.clone()));
                let hmenu: HMENU = CreatePopupMenu()?;
                let flags = CMF_NORMAL | CMF_CANRENAME | CMF_EXTENDEDVERBS;
                menu.QueryContextMenu(hmenu, 0, 1, 0x7FFF, flags).ok()?;
                let _ = SetForegroundWindow(host);
                let cmd = TrackPopupMenu(hmenu, TPM_RETURNCMD | TPM_RIGHTBUTTON, x, y, Some(0), host, None);
                if cmd.0 > 0 {
                    let info = CMINVOKECOMMANDINFO {
                        cbSize: std::mem::size_of::<CMINVOKECOMMANDINFO>() as u32,
                        hwnd: host,
                        lpVerb: PCSTR((cmd.0 - 1) as usize as *const u8),
                        nShow: SW_SHOWNORMAL.0,
                        ..Default::default()
                    };
                    menu.InvokeCommand(&info)?;
                }
                let _ = DestroyMenu(hmenu);
                Ok(())
            })();
            MENU.with(|m| *m.borrow_mut() = None);
            for p in pidls {
                CoTaskMemFree(Some(p as *const std::ffi::c_void));
            }
            let _ = DestroyWindow(host);
            result
        }
    }
}
