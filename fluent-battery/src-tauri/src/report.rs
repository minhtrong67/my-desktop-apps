//! Windows battery report (`powercfg /batteryreport`): generation, parsing and cached static battery info.
use serde::Serialize;
use std::{path::PathBuf, process::Command, sync::{Mutex, OnceLock}};

pub static DIR: OnceLock<PathBuf> = OnceLock::new();
static GEN: Mutex<()> = Mutex::new(());
static CACHE: Mutex<Option<Report>> = Mutex::new(None);

#[derive(Serialize, Clone, Default)]
#[serde(rename_all = "camelCase")]
pub struct StaticInfo {
    pub design: Option<u32>, pub full: Option<u32>, pub cycles: Option<u32>,
    pub chemistry: Option<String>, pub manufacturer: Option<String>, pub serial: Option<String>, pub name: Option<String>,
}
#[derive(Serialize, Clone, Default)]
#[serde(rename_all = "camelCase")]
pub struct CapRow { pub period: String, pub full: Option<u32>, pub design: Option<u32> }
#[derive(Serialize, Clone, Default)]
#[serde(rename_all = "camelCase")]
pub struct Report {
    pub generated_at: i64, pub html_path: String,
    pub system: Vec<[String; 2]>, pub batteries: Vec<[String; 2]>,
    pub capacity_history: Vec<CapRow>, pub recent_usage: Vec<Vec<String>>, pub info: StaticInfo,
}

pub fn cached() -> Option<Report> { CACHE.lock().ok().and_then(|g| g.clone()) }
pub fn cached_info() -> Option<StaticInfo> { cached().map(|r| r.info) }

pub fn html_path() -> Option<PathBuf> { DIR.get().map(|d| d.join("battery-report.html")) }

pub fn generate() -> Result<Report, String> {
    let _guard = GEN.lock().map_err(|e| e.to_string())?;
    let path = html_path().ok_or("Data directory is not initialised")?;
    let mut c = Command::new("powercfg");
    c.arg("/batteryreport").arg("/output").arg(&path).args(["/duration", "14"]);
    #[cfg(windows)]
    { use std::os::windows::process::CommandExt; c.creation_flags(0x0800_0000); }
    let o = c.output().map_err(|e| format!("powercfg could not be started: {e}"))?;
    if !o.status.success() {
        return Err(format!("{}{}", String::from_utf8_lossy(&o.stdout).trim(), String::from_utf8_lossy(&o.stderr).trim()));
    }
    let html = String::from_utf8_lossy(&std::fs::read(&path).map_err(|e| e.to_string())?).to_string();
    let mut r = parse(&html);
    r.html_path = path.to_string_lossy().into();
    r.generated_at = crate::battery::now();
    if let Ok(mut g) = CACHE.lock() { *g = Some(r.clone()); }
    Ok(r)
}

fn decode(s: &str) -> String {
    s.replace("&nbsp;", " ").replace("&amp;", "&").replace("&lt;", "<").replace("&gt;", ">").replace("&quot;", "\"").replace("&#39;", "'")
}
fn strip(s: &str) -> String {
    let (mut out, mut tag) = (String::new(), false);
    for c in s.chars() { match c { '<' => tag = true, '>' => tag = false, _ if !tag => out.push(c), _ => {} } }
    decode(&out).split_whitespace().collect::<Vec<_>>().join(" ")
}
fn num(s: &str) -> Option<u32> {
    let d: String = s.chars().filter(|c| c.is_ascii_digit()).collect();
    d.parse().ok().filter(|n| *n > 0)
}
fn non_empty(s: &str) -> Option<String> {
    let t = s.trim();
    if t.is_empty() || t == "-" || t.eq_ignore_ascii_case("unknown") { None } else { Some(t.to_string()) }
}

/// Splits the report into `<h2>` sections and each section into table rows of text cells.
fn sections(html: &str) -> Vec<Vec<Vec<String>>> {
    html.split("<h2").skip(1).map(|sec| {
        sec.split("<tr").skip(1).map(|tr| {
            let end = tr.find("</tr>").unwrap_or(tr.len());
            let body = format!("<tr{}", &tr[..end]).replace("</th>", "</td>");
            let mut cells: Vec<String> = body.split("</td>").map(strip).collect();
            if cells.last().map(|c| c.is_empty()).unwrap_or(false) { cells.pop(); }
            cells
        }).filter(|r| !r.is_empty()).collect()
    }).collect()
}

pub fn parse(html: &str) -> Report {
    let secs = sections(html);
    let mut r = Report::default();
    let two = |rows: &Vec<Vec<String>>| -> Vec<[String; 2]> {
        rows.iter().filter(|c| c.len() == 2).map(|c| [c[0].clone(), c[1].clone()]).collect()
    };
    // Installed batteries: the 2-column section that lists mWh values.
    let bat_idx = secs.iter().position(|s| s.iter().any(|c| c.len() == 2 && c[1].to_lowercase().contains("mwh")));
    if let Some(i) = bat_idx { r.batteries = two(&secs[i]); }
    if let Some(i) = secs.iter().position(|s| s.iter().filter(|c| c.len() == 2).count() > 2) {
        if Some(i) != bat_idx { r.system = two(&secs[i]); }
    }
    for s in &secs {
        for c in s {
            let n = c.len();
            if n >= 3 && c[n - 1].to_lowercase().contains("mwh") && c[n - 2].to_lowercase().contains("mwh") {
                r.capacity_history.push(CapRow { period: c[0].clone(), full: num(&c[n - 2]), design: num(&c[n - 1]) });
            }
            if n >= 4 && c.iter().any(|x| x.ends_with('%')) && c.iter().any(|x| x.to_lowercase().ends_with("mwh")) && r.recent_usage.len() < 60 {
                r.recent_usage.push(c.clone());
            }
        }
    }
    let mut i = StaticInfo::default();
    let mut mwh = vec![];
    for [k, v] in &r.batteries {
        let k = k.to_uppercase();
        if k.contains("DESIGN CAPACITY") { i.design = num(v); }
        else if k.contains("FULL CHARGE CAPACITY") { i.full = num(v); }
        else if k.contains("CYCLE COUNT") { i.cycles = num(v); }
        else if k.contains("CHEMISTRY") { i.chemistry = non_empty(v); }
        else if k.contains("MANUFACTURER") { i.manufacturer = non_empty(v); }
        else if k.contains("SERIAL") { i.serial = non_empty(v); }
        else if k == "NAME" { i.name = non_empty(v); }
        if v.to_lowercase().contains("mwh") { mwh.push(num(v)); }
    }
    // Localised reports: fall back to column order (design capacity first, then full charge capacity).
    if i.design.is_none() && mwh.len() >= 2 { i.design = mwh[0]; }
    if i.full.is_none() && mwh.len() >= 2 { i.full = mwh[1]; }
    r.info = i;
    r
}
