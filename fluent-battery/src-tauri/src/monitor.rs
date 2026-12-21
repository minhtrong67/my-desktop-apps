use crate::{battery, db, AppState};
use std::{collections::HashSet, thread, time::Duration};
use tauri::{AppHandle, Emitter, Manager};
use tauri_plugin_notification::NotificationExt;

struct Cfg { interval: u64, notify: bool, low: u32, crit: u32, full: bool, retention: i64, health_on: bool, health: f64, charge_on: bool, charge: u32 }

fn load(c: &rusqlite::Connection) -> Cfg {
    let n = |k: &str, d: &str| db::setting(c, k, d);
    Cfg {
        interval: n("interval", "30").parse::<u64>().unwrap_or(30).clamp(10, 3600), notify: n("notify", "true") == "true",
        low: n("low", "20").parse().unwrap_or(20), crit: n("critical", "10").parse().unwrap_or(10), full: n("notifyFull", "true") == "true",
        retention: n("retention", "0").parse().unwrap_or(0), health_on: n("notifyHealth", "true") == "true", health: n("healthWarn", "70").parse().unwrap_or(70.0),
        charge_on: n("notifyCharge", "false") == "true", charge: n("chargeLimit", "80").parse().unwrap_or(80),
    }
}

pub fn spawn(app: AppHandle) {
    thread::spawn(move || {
        let mut last: Option<(Option<u32>, String)> = None;
        let mut last_write = 0i64;
        let mut last_prune = 0i64;
        let mut session: Option<(i64, String)> = None;
        let mut fired: HashSet<&'static str> = HashSet::new();
        loop {
            let st = app.state::<AppState>();
            let cfg = load(&st.db.lock().unwrap());
            let window_open = app.get_webview_window("main").is_some();
            if let Ok(b) = battery::read(window_open) {
                if b.present {
                    {
                        let c = st.db.lock().unwrap();
                        let key = (b.percent, b.status.clone());
                        if last.as_ref() != Some(&key) || b.read_at - last_write >= 300 {
                            let _ = db::insert_snapshot(&c, &b);
                            last_write = b.read_at;
                        }
                        last = Some(key);
                        let kind = match b.status.as_str() { "charging" => Some("charging"), "discharging" => Some("discharging"), _ => None };
                        if session.as_ref().map(|s| s.1.as_str()) != kind {
                            if let Some((id, _)) = session.take() { let _ = db::close_session(&c, id, &b); }
                            if let Some(k) = kind { if let Ok(id) = db::open_session(&c, k, &b) { session = Some((id, k.to_string())); } }
                        }
                        if cfg.retention > 0 && b.read_at - last_prune > 3600 {
                            let _ = c.execute("DELETE FROM battery_snapshots WHERE timestamp<?1", [b.read_at - cfg.retention * 86400]);
                            last_prune = b.read_at;
                        }
                    }
                    if let (Some(p), Some(tray)) = (b.percent, app.tray_by_id("main")) {
                        let _ = tray.set_tooltip(Some(format!("Fluent Battery - {p}% ({})", b.status)));
                    }
                    if cfg.notify {
                        let send = |t: &str, m: &str| { let _ = app.notification().builder().title(t).body(m).show(); };
                        let p = b.percent.unwrap_or(100);
                        if b.status == "discharging" {
                            fired.remove("full"); fired.remove("charge");
                            if p <= cfg.crit && fired.insert("crit") { send("Critical battery", &format!("{p}% remaining. Plug in now.")); }
                            else if p <= cfg.low && p > cfg.crit && fired.insert("low") { send("Low battery", &format!("{p}% remaining.")); }
                        } else {
                            if p > cfg.low { fired.remove("low"); }
                            if p > cfg.crit { fired.remove("crit"); }
                            if cfg.full && b.status == "full" && fired.insert("full") { send("Battery fully charged", "You can unplug the charger."); }
                            if cfg.charge_on && b.status == "charging" && p >= cfg.charge && fired.insert("charge") {
                                send("Charge threshold reached", &format!("Battery is at {p}%. Consider unplugging."));
                            }
                        }
                        if cfg.health_on {
                            if let (Some(d), Some(f)) = (b.design_capacity, b.full_charge_capacity) {
                                let h = (f as f64 / d as f64 * 100.0).min(100.0);
                                if h < cfg.health { if fired.insert("health") { send("Battery health warning", &format!("Battery health is {h:.1}%, below your {:.0}% threshold.", cfg.health)); } }
                                else { fired.remove("health"); }
                            }
                        }
                    }
                    let _ = app.emit("battery-updated", &b);
                }
            }
            thread::sleep(Duration::from_secs(cfg.interval));
        }
    });
}
