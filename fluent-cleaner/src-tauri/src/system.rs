//! System information, Windows shortcuts and the change log used for
//! restore-aware modifications.

use crate::apps;
use crate::common::*;
use crate::error::*;
use crate::platform::{self, DriveInfo};
use rusqlite::{params, Connection};
use serde::Serialize;

#[derive(Serialize)]
pub struct SystemInfo {
    pub os: String,
    pub version: String,
    pub build: String,
    pub arch: &'static str,
    pub cpu: String,
    pub cores: usize,
    pub ram_total: u64,
    pub ram_used: u64,
    pub computer: String,
    pub drives: Vec<DriveInfo>,
    pub recycle_size: u64,
    pub recycle_items: u64,
}

pub fn info() -> SystemInfo {
    let mut sys = sysinfo::System::new();
    sys.refresh_memory();
    let (os, version, build) = platform::os_info();
    let (rs, ri) = platform::recycle_bin();
    SystemInfo {
        os,
        version,
        build,
        arch: match std::env::consts::ARCH {
            "x86_64" => "x64",
            "aarch64" => "ARM64",
            "x86" => "x86",
            other => other,
        },
        cpu: platform::cpu_name(),
        cores: std::thread::available_parallelism().map(|n| n.get()).unwrap_or(1),
        ram_total: sys.total_memory(),
        ram_used: sys.used_memory(),
        computer: std::env::var("COMPUTERNAME").unwrap_or_default(),
        drives: platform::drives(),
        recycle_size: rs,
        recycle_items: ri,
    }
}

pub fn run_tool(name: &str) -> Res<()> {
    match name {
        "storage" => platform::open_uri("ms-settings:storagesense"),
        "storage_sense" => platform::open_uri("ms-settings:storagepolicies"),
        "startup_apps" => platform::open_uri("ms-settings:startupapps"),
        "apps" => platform::open_uri("ms-settings:appsfeatures"),
        "recycle" => platform::open_uri("shell:RecycleBinFolder"),
        "cleanmgr" => platform::spawn_tool("cleanmgr.exe"),
        "defrag" => platform::spawn_tool("dfrgui.exe"),
        "taskmgr" => platform::spawn_tool("taskmgr.exe"),
        _ => fail("Unknown tool"),
    }
}

// ---------- change log ----------

#[derive(Serialize)]
pub struct ChangeRow {
    pub id: i64,
    pub ts: i64,
    pub kind: String,
    pub target: String,
    pub label: String,
    pub before: String,
    pub after: String,
    pub reverted: bool,
}

pub fn log_change(conn: &Connection, kind: &str, target: &str, label: &str, before: &str, after: &str) -> Res<()> {
    conn.execute(
        "INSERT INTO change_log(ts,kind,target,label,before,after) VALUES(?1,?2,?3,?4,?5,?6)",
        params![now(), kind, target, label, before, after],
    )?;
    Ok(())
}

pub fn list_changes(conn: &Connection) -> Res<Vec<ChangeRow>> {
    let mut st = conn.prepare("SELECT id,ts,kind,target,label,before,after,reverted FROM change_log ORDER BY id DESC LIMIT 200")?;
    let rows = st.query_map([], |r| {
        Ok(ChangeRow {
            id: r.get(0)?,
            ts: r.get(1)?,
            kind: r.get(2)?,
            target: r.get(3)?,
            label: r.get(4)?,
            before: r.get(5)?,
            after: r.get(6)?,
            reverted: r.get::<_, i32>(7)? != 0,
        })
    })?;
    Ok(rows.flatten().collect())
}

pub fn revert_change(conn: &Connection, id: i64) -> Res<()> {
    let (kind, target, before, reverted): (String, String, String, i32) = conn
        .query_row("SELECT kind,target,before,reverted FROM change_log WHERE id=?1", [id], |r| {
            Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?))
        })
        .map_err(|_| AppError("Change not found".into()))?;
    if reverted != 0 {
        return fail("Already restored");
    }
    if kind == "startup" {
        apps::set_startup_enabled(&target, before == "enabled")?;
    }
    conn.execute("UPDATE change_log SET reverted=1 WHERE id=?1", [id])?;
    Ok(())
}
