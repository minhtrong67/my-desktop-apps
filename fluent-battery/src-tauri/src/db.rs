use crate::battery::Battery;
use rusqlite::{params, Connection, Result};
use serde::Serialize;

pub fn open(path: &std::path::Path) -> Result<Connection> {
    let c = Connection::open(path)?;
    c.execute_batch("PRAGMA journal_mode=WAL;")?;
    let v: i32 = c.query_row("PRAGMA user_version", [], |r| r.get(0))?;
    if v < 1 {
        c.execute_batch(
            "CREATE TABLE battery_snapshots(id INTEGER PRIMARY KEY, timestamp INTEGER NOT NULL, battery_percentage INTEGER, charging_status TEXT, power_source TEXT, design_capacity INTEGER, full_charge_capacity INTEGER, voltage INTEGER, current_rate INTEGER);
             CREATE INDEX idx_snap_ts ON battery_snapshots(timestamp);
             CREATE TABLE battery_sessions(id INTEGER PRIMARY KEY, session_type TEXT NOT NULL, start_time INTEGER NOT NULL, end_time INTEGER, start_percentage INTEGER, end_percentage INTEGER, duration INTEGER);
             CREATE TABLE diagnostic_reports(id INTEGER PRIMARY KEY, timestamp INTEGER, health_percentage REAL, condition TEXT, report_data TEXT);
             CREATE TABLE app_settings(id INTEGER PRIMARY KEY, setting_key TEXT UNIQUE NOT NULL, setting_value TEXT);
             PRAGMA user_version=1;",
        )?;
    }
    // Close sessions left open by a previous run, ending them at the last known snapshot.
    c.execute("UPDATE battery_sessions SET end_time=MAX(start_time,COALESCE((SELECT MAX(timestamp) FROM battery_snapshots),start_time)) WHERE end_time IS NULL", [])?;
    c.execute("UPDATE battery_sessions SET duration=end_time-start_time WHERE duration IS NULL", [])?;
    Ok(c)
}

pub fn setting(c: &Connection, key: &str, default: &str) -> String {
    c.query_row("SELECT setting_value FROM app_settings WHERE setting_key=?1", [key], |r| r.get(0)).unwrap_or_else(|_| default.to_string())
}

pub fn insert_snapshot(c: &Connection, b: &Battery) -> Result<()> {
    c.execute(
        "INSERT INTO battery_snapshots(timestamp,battery_percentage,charging_status,power_source,design_capacity,full_charge_capacity,voltage,current_rate) VALUES(?1,?2,?3,?4,?5,?6,?7,?8)",
        params![b.read_at, b.percent, b.status, b.ac_online.map(|a| if a { "ac" } else { "battery" }), b.design_capacity, b.full_charge_capacity, b.voltage, b.rate],
    )?;
    Ok(())
}

pub fn open_session(c: &Connection, kind: &str, b: &Battery) -> Result<i64> {
    c.execute("INSERT INTO battery_sessions(session_type,start_time,start_percentage) VALUES(?1,?2,?3)", params![kind, b.read_at, b.percent])?;
    Ok(c.last_insert_rowid())
}
pub fn close_session(c: &Connection, id: i64, b: &Battery) -> Result<()> {
    c.execute("UPDATE battery_sessions SET end_time=?1,end_percentage=?2,duration=?1-start_time WHERE id=?3", params![b.read_at, b.percent, id])?;
    Ok(())
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Snapshot { pub timestamp: i64, pub percent: Option<i64>, pub status: String, pub full_charge_capacity: Option<i64>, pub design_capacity: Option<i64> }
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Session { pub id: i64, pub kind: String, pub start: i64, pub end: Option<i64>, pub start_percent: Option<i64>, pub end_percent: Option<i64>, pub duration: Option<i64> }

pub fn snapshots(c: &Connection, since: i64) -> Result<Vec<Snapshot>> {
    let mut st = c.prepare("SELECT timestamp,battery_percentage,COALESCE(charging_status,''),full_charge_capacity,design_capacity FROM battery_snapshots WHERE timestamp>=?1 ORDER BY timestamp")?;
    let rows = st.query_map([since], |r| Ok(Snapshot { timestamp: r.get(0)?, percent: r.get(1)?, status: r.get(2)?, full_charge_capacity: r.get(3)?, design_capacity: r.get(4)? }))?;
    rows.collect()
}
pub fn sessions(c: &Connection, since: i64, limit: i64) -> Result<Vec<Session>> {
    let mut st = c.prepare("SELECT id,session_type,start_time,end_time,start_percentage,end_percentage,duration FROM battery_sessions WHERE start_time>=?1 ORDER BY start_time DESC LIMIT ?2")?;
    let rows = st.query_map(params![since, limit], |r| Ok(Session { id: r.get(0)?, kind: r.get(1)?, start: r.get(2)?, end: r.get(3)?, start_percent: r.get(4)?, end_percent: r.get(5)?, duration: r.get(6)? }))?;
    rows.collect()
}
