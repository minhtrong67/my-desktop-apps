mod battery;
mod db;
mod monitor;
mod pdf;
mod report;

use rusqlite::Connection;
use std::{collections::HashMap, sync::Mutex};
use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Manager, State,
};

pub struct AppState { pub db: Mutex<Connection> }
type Res<T> = Result<T, String>;
fn e<E: ToString>(x: E) -> String { x.to_string() }

#[tauri::command]
async fn get_battery() -> Res<battery::Battery> { tauri::async_runtime::spawn_blocking(|| battery::read(true)).await.map_err(e)? }

#[tauri::command]
fn get_snapshots(st: State<AppState>, since: i64, until: Option<i64>) -> Res<Vec<db::Snapshot>> {
    let mut r = db::snapshots(&st.db.lock().unwrap(), since).map_err(e)?;
    if let Some(u) = until { r.retain(|x| x.timestamp <= u); }
    Ok(r)
}
#[tauri::command]
fn get_sessions(st: State<AppState>, since: i64, limit: i64) -> Res<Vec<db::Session>> { db::sessions(&st.db.lock().unwrap(), since, limit).map_err(e) }

#[tauri::command]
fn get_settings(st: State<AppState>) -> Res<HashMap<String, String>> {
    let c = st.db.lock().unwrap();
    let mut s = c.prepare("SELECT setting_key,setting_value FROM app_settings").map_err(e)?;
    let rows = s.query_map([], |r| Ok((r.get::<_, String>(0)?, r.get::<_, String>(1)?))).map_err(e)?;
    rows.collect::<Result<_, _>>().map_err(e)
}
#[tauri::command]
fn set_setting(st: State<AppState>, key: String, value: String) -> Res<()> {
    st.db.lock().unwrap().execute("INSERT INTO app_settings(setting_key,setting_value) VALUES(?1,?2) ON CONFLICT(setting_key) DO UPDATE SET setting_value=excluded.setting_value", [key, value]).map_err(e)?;
    Ok(())
}
#[tauri::command]
fn clear_history(st: State<AppState>) -> Res<()> {
    st.db.lock().unwrap().execute_batch("DELETE FROM battery_snapshots; DELETE FROM battery_sessions WHERE end_time IS NOT NULL;").map_err(e)
}

#[tauri::command]
fn export_history(st: State<AppState>, path: String, format: String, since: i64, until: Option<i64>) -> Res<usize> {
    let mut rows = db::snapshots(&st.db.lock().unwrap(), since).map_err(e)?;
    if let Some(u) = until { rows.retain(|x| x.timestamp <= u); }
    let out = if format == "json" {
        serde_json::to_string_pretty(&rows).map_err(e)?
    } else {
        let mut s = String::from("timestamp,percent,status,full_charge_capacity_mwh,design_capacity_mwh\n");
        for r in &rows {
            let f = |v: Option<i64>| v.map(|x| x.to_string()).unwrap_or_default();
            s += &format!("{},{},{},{},{}\n", r.timestamp, f(r.percent), r.status, f(r.full_charge_capacity), f(r.design_capacity));
        }
        s
    };
    std::fs::write(path, out).map_err(e)?;
    Ok(rows.len())
}
#[tauri::command]
fn write_text(path: String, content: String) -> Res<()> { std::fs::write(path, content).map_err(e) }

#[tauri::command]
fn export_pdf(path: String, lines: Vec<String>) -> Res<()> { std::fs::write(path, pdf::build(&lines)).map_err(e) }

#[tauri::command]
fn backup_data(st: State<AppState>, path: String) -> Res<()> {
    let _ = std::fs::remove_file(&path);
    st.db.lock().unwrap().execute("VACUUM INTO ?1", [path]).map_err(e)?;
    Ok(())
}

#[tauri::command]
fn restore_data(st: State<AppState>, path: String) -> Res<()> {
    let c = st.db.lock().unwrap();
    c.execute("ATTACH DATABASE ?1 AS bk", [path]).map_err(e)?;
    let r = c.execute_batch(
        "BEGIN;
         DELETE FROM battery_snapshots; DELETE FROM battery_sessions; DELETE FROM app_settings; DELETE FROM diagnostic_reports;
         INSERT INTO battery_snapshots(timestamp,battery_percentage,charging_status,power_source,design_capacity,full_charge_capacity,voltage,current_rate) SELECT timestamp,battery_percentage,charging_status,power_source,design_capacity,full_charge_capacity,voltage,current_rate FROM bk.battery_snapshots;
         INSERT INTO battery_sessions(session_type,start_time,end_time,start_percentage,end_percentage,duration) SELECT session_type,start_time,end_time,start_percentage,end_percentage,duration FROM bk.battery_sessions;
         INSERT INTO app_settings(setting_key,setting_value) SELECT setting_key,setting_value FROM bk.app_settings;
         INSERT INTO diagnostic_reports(timestamp,health_percentage,condition,report_data) SELECT timestamp,health_percentage,condition,report_data FROM bk.diagnostic_reports;
         COMMIT;");
    if r.is_err() { let _ = c.execute_batch("ROLLBACK;"); }
    let _ = c.execute_batch("DETACH DATABASE bk;");
    r.map_err(e)
}

#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
struct DiagRow { id: i64, timestamp: i64, health: Option<f64>, condition: String }

#[tauri::command]
fn save_diagnostic(st: State<AppState>, health: Option<f64>, condition: String, data: String) -> Res<()> {
    st.db.lock().unwrap().execute("INSERT INTO diagnostic_reports(timestamp,health_percentage,condition,report_data) VALUES(?1,?2,?3,?4)",
        rusqlite::params![battery::now(), health, condition, data]).map_err(e)?;
    Ok(())
}
#[tauri::command]
fn get_diagnostics(st: State<AppState>, limit: i64) -> Res<Vec<DiagRow>> {
    let c = st.db.lock().unwrap();
    let mut s = c.prepare("SELECT id,timestamp,health_percentage,condition FROM diagnostic_reports ORDER BY timestamp DESC LIMIT ?1").map_err(e)?;
    let rows = s.query_map([limit], |r| Ok(DiagRow { id: r.get(0)?, timestamp: r.get(1)?, health: r.get(2)?, condition: r.get(3)? })).map_err(e)?;
    rows.collect::<Result<_, _>>().map_err(e)
}

#[tauri::command]
async fn get_report(refresh: bool) -> Res<report::Report> {
    tauri::async_runtime::spawn_blocking(move || match (refresh, report::cached()) {
        (false, Some(r)) => Ok(r),
        (false, None) => Err("Report is not ready yet".to_string()),
        (true, _) => report::generate(),
    }).await.map_err(e)?
}

#[tauri::command]
fn open_report() -> Res<()> {
    let p = report::html_path().filter(|p| p.exists()).ok_or("No report has been generated yet")?;
    let mut c = std::process::Command::new("cmd");
    c.args(["/C", "start", ""]).arg(p);
    #[cfg(windows)] { use std::os::windows::process::CommandExt; c.creation_flags(0x0800_0000); }
    c.spawn().map_err(e)?;
    Ok(())
}

#[tauri::command]
fn save_report_copy(path: String) -> Res<()> {
    let p = report::html_path().filter(|p| p.exists()).ok_or("No report has been generated yet")?;
    std::fs::copy(p, path).map_err(e)?;
    Ok(())
}

#[derive(serde::Serialize, Default)]
#[serde(rename_all = "camelCase")]
struct SysInfo {
    manufacturer: Option<String>, model: Option<String>, host: Option<String>, os: Option<String>, build: Option<String>, arch: String,
    cpu: Option<String>, cores: Option<u32>, threads: Option<u32>, ram_gb: Option<f64>, bios: Option<String>, uptime_hours: Option<f64>, power_plan: Option<String>,
}

#[tauri::command]
async fn get_system_info() -> Res<SysInfo> {
    tauri::async_runtime::spawn_blocking(|| {
        let script = "$ErrorActionPreference='SilentlyContinue';$c=Get-CimInstance Win32_ComputerSystem;$o=Get-CimInstance Win32_OperatingSystem;$p=Get-CimInstance Win32_Processor|Select-Object -First 1;$b=Get-CimInstance Win32_BIOS;[pscustomobject]@{m=$c.Manufacturer;d=$c.Model;h=$c.Name;o=$o.Caption;b=$o.BuildNumber;cpu=$p.Name;cores=$p.NumberOfCores;threads=$p.NumberOfLogicalProcessors;ram=[math]::Round($c.TotalPhysicalMemory/1GB,1);bios=$b.SMBIOSBIOSVersion;up=[math]::Round(((Get-Date)-$o.LastBootUpTime).TotalHours,1)}|ConvertTo-Json -Compress";
        let v: serde_json::Value = battery::powershell(script).ok().and_then(|s| serde_json::from_str(&s).ok()).unwrap_or_default();
        let g = |k: &str| v.get(k).and_then(|x| x.as_str()).map(|s| s.trim().to_string()).filter(|s| !s.is_empty());
        let plan = {
            let mut c = std::process::Command::new("powercfg"); c.arg("/getactivescheme");
            #[cfg(windows)] { use std::os::windows::process::CommandExt; c.creation_flags(0x0800_0000); }
            c.output().ok().map(|o| String::from_utf8_lossy(&o.stdout).to_string())
                .and_then(|t| { let a = t.find('(')?; let b = t.rfind(')')?; Some(t[a + 1..b].to_string()) })
        };
        SysInfo {
            manufacturer: g("m"), model: g("d"), host: g("h"), os: g("o"), build: g("b"), arch: std::env::consts::ARCH.into(),
            cpu: g("cpu"), cores: v.get("cores").and_then(|x| x.as_u64()).map(|x| x as u32), threads: v.get("threads").and_then(|x| x.as_u64()).map(|x| x as u32),
            ram_gb: v.get("ram").and_then(|x| x.as_f64()), bios: g("bios"), uptime_hours: v.get("up").and_then(|x| x.as_f64()), power_plan: plan,
        }
    }).await.map_err(e)
}

/// Shows the main window, creating it again if it was closed to the tray (the web view is released while hidden to save memory).
fn show_main(app: &AppHandle) {
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.show(); let _ = w.unminimize(); let _ = w.set_focus();
        return;
    }
    if let Some(cfg) = app.config().app.windows.first() {
        if let Ok(b) = tauri::WebviewWindowBuilder::from_config(app, cfg) {
            if let Ok(w) = b.build() { let _ = w.set_focus(); }
        }
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_autostart::init(tauri_plugin_autostart::MacosLauncher::LaunchAgent, None))
        .setup(|app| {
            let dir = app.path().app_data_dir()?;
            std::fs::create_dir_all(&dir)?;
            let _ = report::DIR.set(dir.clone());
            app.manage(AppState { db: Mutex::new(db::open(&dir.join("battery.db"))?) });
            let start_min = db::setting(&app.state::<AppState>().db.lock().unwrap(), "startMinimized", "false") == "true";
            if !start_min { show_main(app.handle()); }
            let show = MenuItem::with_id(app, "show", "Show", true, None::<&str>)?;
            let hide = MenuItem::with_id(app, "hide", "Hide", true, None::<&str>)?;
            let quit = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&show, &hide, &quit])?;
            TrayIconBuilder::with_id("main")
                .icon(app.default_window_icon().unwrap().clone())
                .tooltip("Fluent Battery")
                .menu(&menu)
                .show_menu_on_left_click(false)
                .on_menu_event(|app, ev| match ev.id.as_ref() {
                    "show" => show_main(app),
                    "hide" => { if let Some(w) = app.get_webview_window("main") { let _ = w.close(); } }
                    "quit" => app.exit(0),
                    _ => {}
                })
                .on_tray_icon_event(|tray, ev| {
                    if let TrayIconEvent::Click { button: MouseButton::Left, button_state: MouseButtonState::Up, .. } = ev { show_main(tray.app_handle()); }
                })
                .build(app)?;
            monitor::spawn(app.handle().clone());
            let warm = app.handle().clone();
            std::thread::spawn(move || {
                if report::generate().is_ok() {
                    use tauri::Emitter;
                    if let Ok(b) = battery::read(true) { let _ = warm.emit("battery-updated", &b); }
                }
            });
            Ok(())
        })
        .on_window_event(|w, ev| {
            if let tauri::WindowEvent::CloseRequested { .. } = ev {
                let to_tray = db::setting(&w.state::<AppState>().db.lock().unwrap(), "closeTray", "true") == "true";
                if !to_tray { w.app_handle().exit(0); }
            }
        })
        .invoke_handler(tauri::generate_handler![get_battery, get_snapshots, get_sessions, get_settings, set_setting, clear_history, export_history, write_text, get_report, open_report, save_report_copy, get_system_info, export_pdf, backup_data, restore_data, save_diagnostic, get_diagnostics])
        .build(tauri::generate_context!())
        .expect("error while building Fluent Battery")
        .run(|_app, event| {
            // Closing the last window only releases the web view; monitoring keeps running from the tray.
            if let tauri::RunEvent::ExitRequested { api, code, .. } = event {
                if code.is_none() { api.prevent_exit(); }
            }
        });
}
