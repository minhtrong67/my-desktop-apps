use serde::Serialize;
use serde_json::Value;
use std::{process::Command, sync::Mutex};

#[derive(Serialize, Clone, Default)]
#[serde(rename_all = "camelCase")]
pub struct Battery {
    pub present: bool,
    pub percent: Option<u32>,
    pub status: String,
    pub ac_online: Option<bool>,
    pub remaining_minutes: Option<u32>,
    pub full_minutes: Option<u32>,
    pub design_capacity: Option<u32>,
    pub full_charge_capacity: Option<u32>,
    pub remaining_capacity: Option<u32>,
    pub voltage: Option<u32>,
    pub rate: Option<i32>,
    pub cycle_count: Option<u32>,
    pub manufacturer: Option<String>,
    pub name: Option<String>,
    pub serial: Option<String>,
    pub chemistry: Option<String>,
    pub read_at: i64,
    pub errors: Vec<String>,
}

pub fn now() -> i64 {
    std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_secs() as i64).unwrap_or(0)
}

/// Runs a PowerShell script without showing a console window.
pub fn powershell(script: &str) -> Result<String, String> {
    let mut cmd = Command::new("powershell.exe");
    cmd.args(["-NoProfile", "-NonInteractive", "-Command", script]);
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(0x0800_0000);
    }
    let out = cmd.output().map_err(|e| e.to_string())?;
    Ok(String::from_utf8_lossy(&out.stdout).trim().to_string())
}

fn u32_of(v: &Value, k: &str) -> Option<u32> {
    v.get(k).and_then(|x| x.as_u64()).filter(|n| *n > 0 && *n < 0x7FFF_FFFF).map(|n| n as u32)
}
fn str_of(v: &Value, k: &str) -> Option<String> {
    v.get(k).and_then(|x| x.as_str()).map(|s| s.trim().to_string()).filter(|s| !s.is_empty())
}

const STATIC_SCRIPT: &str = r#"$ErrorActionPreference='SilentlyContinue'
$s=Get-CimInstance -Namespace root/wmi -ClassName BatteryStaticData|Select-Object -First 1
$f=Get-CimInstance -Namespace root/wmi -ClassName BatteryFullChargedCapacity|Select-Object -First 1
$c=Get-CimInstance -Namespace root/wmi -ClassName BatteryCycleCount|Select-Object -First 1
$w=Get-CimInstance Win32_Battery|Select-Object -First 1
[pscustomobject]@{design=$s.DesignedCapacity;maker=$s.ManufactureName;name=$s.DeviceName;serial=$s.SerialNumber;full=$f.FullChargedCapacity;cycles=$c.CycleCount;chem=$w.Chemistry}|ConvertTo-Json -Compress"#;

const DYN_SCRIPT: &str = r#"$ErrorActionPreference='SilentlyContinue'
$t=Get-CimInstance -Namespace root/wmi -ClassName BatteryStatus|Select-Object -First 1
[pscustomobject]@{remaining=$t.RemainingCapacity;voltage=$t.Voltage;charge=$t.ChargeRate;discharge=$t.DischargeRate}|ConvertTo-Json -Compress"#;

static STATIC: Mutex<Option<(i64, Value)>> = Mutex::new(None);
static DYN: Mutex<Option<(i64, Value)>> = Mutex::new(None);

/// Runs a PowerShell script and caches its JSON result, so the costly process start is not repeated on every poll.
fn cached_script(cache: &Mutex<Option<(i64, Value)>>, script: &str, max_age: i64, force: bool) -> Result<Value, String> {
    let t = now();
    if let Ok(g) = cache.lock() {
        if let Some((at, v)) = g.as_ref() { if !force && t - *at < max_age { return Ok(v.clone()); } }
    }
    let v = powershell(script).and_then(|s| serde_json::from_str::<Value>(&s).map_err(|e| e.to_string()))?;
    if let Ok(mut g) = cache.lock() { *g = Some((t, v.clone())); }
    Ok(v)
}

#[cfg(windows)]
fn power_status() -> Result<(Option<u32>, Option<bool>, Option<u32>, bool, bool), String> {
    use windows::Win32::System::Power::{GetSystemPowerStatus, SYSTEM_POWER_STATUS};
    let mut s = SYSTEM_POWER_STATUS::default();
    unsafe { GetSystemPowerStatus(&mut s).map_err(|e| e.to_string())? };
    let pct = if s.BatteryLifePercent <= 100 { Some(s.BatteryLifePercent as u32) } else { None };
    let ac = match s.ACLineStatus { 0 => Some(false), 1 => Some(true), _ => None };
    let mins = if s.BatteryLifeTime != u32::MAX { Some(s.BatteryLifeTime / 60) } else { None };
    Ok((pct, ac, mins, s.BatteryFlag & 8 != 0, s.BatteryFlag & 128 != 0))
}
#[cfg(not(windows))]
fn power_status() -> Result<(Option<u32>, Option<bool>, Option<u32>, bool, bool), String> {
    Err("Battery monitoring is only implemented for Windows".into())
}

/// `force` re-reads live values (voltage, rate, charge); otherwise cached values up to 5 minutes old are reused.
pub fn read(force: bool) -> Result<Battery, String> {
    let (pct, ac, mins, charging, no_battery) = power_status()?;
    let mut b = Battery { read_at: now(), ac_online: ac, percent: pct, remaining_minutes: mins, status: "unknown".into(), ..Default::default() };
    b.present = !no_battery;
    if !b.present { return Ok(b); }
    b.status = if charging { "charging" } else if ac == Some(true) && pct == Some(100) { "full" }
        else if ac == Some(true) { "notCharging" } else if ac == Some(false) { "discharging" } else { "unknown" }.into();
    let st = cached_script(&STATIC, STATIC_SCRIPT, 3600, false);
    let dy = cached_script(&DYN, DYN_SCRIPT, 300, force);
    if let Ok(v) = &st {
        b.design_capacity = u32_of(v, "design");
        b.full_charge_capacity = u32_of(v, "full");
        b.cycle_count = u32_of(v, "cycles");
        b.manufacturer = str_of(v, "maker");
        b.name = str_of(v, "name");
        b.serial = str_of(v, "serial");
        b.chemistry = u32_of(v, "chem").and_then(|c| match c {
            3 => Some("Lead Acid"), 4 => Some("Nickel Cadmium"), 5 => Some("Nickel Metal Hydride"),
            6 => Some("Lithium-ion"), 7 => Some("Zinc Air"), 8 => Some("Lithium Polymer"), _ => None }).map(String::from);
    }
    if let Ok(v) = &dy {
        b.remaining_capacity = u32_of(v, "remaining");
        b.voltage = u32_of(v, "voltage");
        b.rate = match (u32_of(v, "charge"), u32_of(v, "discharge")) { (Some(c), _) => Some(c as i32), (_, Some(d)) => Some(-(d as i32)), _ => None };
    }
    if let (Err(e), Err(_)) = (&st, &dy) { b.errors.push(format!("Detailed battery data unavailable: {e}")); }
    if let Some(i) = crate::report::cached_info() {
        b.design_capacity = b.design_capacity.or(i.design);
        b.full_charge_capacity = b.full_charge_capacity.or(i.full);
        b.cycle_count = b.cycle_count.or(i.cycles);
        b.manufacturer = b.manufacturer.take().or(i.manufacturer);
        b.name = b.name.take().or(i.name);
        b.serial = b.serial.take().or(i.serial);
        b.chemistry = b.chemistry.take().or(i.chemistry);
    }
    if let (Some(rem), Some(rate)) = (b.remaining_capacity, b.rate) {
        if rate < 0 { b.remaining_minutes = Some((rem as f64 / (-rate) as f64 * 60.0) as u32); }
        else if rate > 0 { if let Some(f) = b.full_charge_capacity { b.full_minutes = Some((f.saturating_sub(rem) as f64 / rate as f64 * 60.0) as u32); } }
    }
    Ok(b)
}
