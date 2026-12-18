//! Scan history: persistence, comparison, trends and report export.

use crate::error::*;
use crate::scan::*;
use rusqlite::{params, Connection};
use serde::Serialize;
use std::{
    collections::HashMap,
    fs::File,
    io::{BufWriter, Read, Write},
};

const MIN_DIFF_DIR: u64 = 1 << 20; // only compare folders >= 1 MiB

fn encode(s: &ScanData) -> Res<Vec<u8>> {
    let raw = bincode::serialize(s)?;
    let mut enc = flate2::write::GzEncoder::new(Vec::new(), flate2::Compression::fast());
    enc.write_all(&raw)?;
    Ok(enc.finish()?)
}

fn decode(b: &[u8]) -> Res<ScanData> {
    let mut dec = flate2::read::GzDecoder::new(b);
    let mut raw = Vec::new();
    dec.read_to_end(&mut raw)?;
    Ok(bincode::deserialize(&raw)?)
}

pub fn save_scan(conn: &Connection, s: &ScanData) -> Res<i64> {
    let blob = encode(s)?;
    let sum = s.summary(None);
    conn.execute(
        "INSERT INTO scans(root,started,duration_ms,total_size,files,dirs,errors,drive_total,drive_free,complete,data)
         VALUES(?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11)",
        params![
            sum.root,
            sum.started,
            sum.duration_ms as i64,
            sum.total_size as i64,
            sum.files as i64,
            sum.dirs as i64,
            sum.errors as i64,
            sum.drive_total as i64,
            sum.drive_free as i64,
            sum.complete as i32,
            blob
        ],
    )?;
    Ok(conn.last_insert_rowid())
}

pub fn list_scans(conn: &Connection) -> Res<Vec<ScanSummary>> {
    let mut st = conn.prepare(
        "SELECT id,root,started,duration_ms,total_size,files,dirs,errors,drive_total,drive_free,complete
         FROM scans ORDER BY started DESC",
    )?;
    let rows = st.query_map([], |r| {
        Ok(ScanSummary {
            id: Some(r.get(0)?),
            root: r.get(1)?,
            started: r.get(2)?,
            duration_ms: r.get::<_, i64>(3)? as u64,
            total_size: r.get::<_, i64>(4)? as u64,
            files: r.get::<_, i64>(5)? as u64,
            dirs: r.get::<_, i64>(6)? as u64,
            errors: r.get::<_, i64>(7)? as u64,
            drive_total: r.get::<_, i64>(8)? as u64,
            drive_free: r.get::<_, i64>(9)? as u64,
            complete: r.get::<_, i32>(10)? != 0,
        })
    })?;
    Ok(rows.flatten().collect())
}

pub fn load_scan(conn: &Connection, id: i64) -> Res<ScanData> {
    let blob: Vec<u8> = conn
        .query_row("SELECT data FROM scans WHERE id=?1", [id], |r| r.get(0))
        .map_err(|_| AppError("Scan record not found".into()))?;
    decode(&blob)
}

pub fn delete_scan(conn: &Connection, id: i64) -> Res<()> {
    conn.execute("DELETE FROM scans WHERE id=?1", [id])?;
    Ok(())
}

#[derive(Serialize)]
pub struct TrendPoint {
    pub id: i64,
    pub root: String,
    pub started: i64,
    pub total_size: u64,
    pub drive_total: u64,
    pub drive_free: u64,
}

pub fn trends(conn: &Connection) -> Res<Vec<TrendPoint>> {
    let mut st = conn.prepare(
        "SELECT id,root,started,total_size,drive_total,drive_free FROM scans WHERE complete=1 ORDER BY started ASC",
    )?;
    let rows = st.query_map([], |r| {
        Ok(TrendPoint {
            id: r.get(0)?,
            root: r.get(1)?,
            started: r.get(2)?,
            total_size: r.get::<_, i64>(3)? as u64,
            drive_total: r.get::<_, i64>(4)? as u64,
            drive_free: r.get::<_, i64>(5)? as u64,
        })
    })?;
    Ok(rows.flatten().collect())
}

#[derive(Serialize)]
pub struct Diff {
    pub path: String,
    pub before: u64,
    pub after: u64,
    pub status: &'static str,
}

#[derive(Serialize)]
pub struct CompareResult {
    pub a: ScanSummary,
    pub b: ScanSummary,
    pub folders: Vec<Diff>,
    pub files: Vec<Diff>,
    pub added_folders: usize,
    pub removed_folders: usize,
    pub changed_folders: usize,
}

fn dir_sizes(s: &ScanData) -> HashMap<String, u64> {
    s.all_paths()
        .into_iter()
        .zip(s.nodes.iter())
        .filter(|(_, n)| n.size >= MIN_DIFF_DIR)
        .map(|(p, n)| (p.to_lowercase(), n.size))
        .collect()
}

fn dir_display(s: &ScanData) -> HashMap<String, String> {
    s.all_paths()
        .into_iter()
        .zip(s.nodes.iter())
        .filter(|(_, n)| n.size >= MIN_DIFF_DIR)
        .map(|(p, _)| (p.to_lowercase(), p))
        .collect()
}

pub fn compare(conn: &Connection, a: i64, b: i64) -> Res<CompareResult> {
    let sa = load_scan(conn, a)?;
    let sb = load_scan(conn, b)?;
    if sa.root.to_lowercase() != sb.root.to_lowercase() {
        return fail("Both scans must cover the same location");
    }
    let (da, db_) = (dir_sizes(&sa), dir_sizes(&sb));
    let mut names = dir_display(&sb);
    names.extend(dir_display(&sa));

    let mut folders: Vec<Diff> = Vec::new();
    let (mut added, mut removed, mut changed) = (0, 0, 0);
    for (k, &after) in &db_ {
        let before = da.get(k).copied().unwrap_or(0);
        if before == after {
            continue;
        }
        let status = if before == 0 {
            added += 1;
            "added"
        } else {
            changed += 1;
            if after > before { "grown" } else { "shrunk" }
        };
        folders.push(Diff { path: names.get(k).cloned().unwrap_or_else(|| k.clone()), before, after, status });
    }
    for (k, &before) in &da {
        if !db_.contains_key(k) {
            removed += 1;
            folders.push(Diff { path: names.get(k).cloned().unwrap_or_else(|| k.clone()), before, after: 0, status: "removed" });
        }
    }
    folders.sort_by_key(|d| std::cmp::Reverse(d.after.abs_diff(d.before)));
    folders.truncate(300);

    // Largest-file lists only: a file missing from the older list may simply
    // have been smaller than the cut-off at the time.
    let fa: HashMap<&str, &FileRec> = sa.large.iter().map(|f| (f.path.as_str(), f)).collect();
    let fb: HashMap<&str, &FileRec> = sb.large.iter().map(|f| (f.path.as_str(), f)).collect();
    let mut files: Vec<Diff> = Vec::new();
    for (p, f) in &fb {
        match fa.get(p) {
            None => files.push(Diff { path: (*p).to_string(), before: 0, after: f.size, status: "added" }),
            Some(o) if o.size != f.size || o.mtime != f.mtime => {
                files.push(Diff { path: (*p).to_string(), before: o.size, after: f.size, status: "modified" })
            }
            _ => {}
        }
    }
    for (p, f) in &fa {
        if !fb.contains_key(p) {
            files.push(Diff { path: (*p).to_string(), before: f.size, after: 0, status: "removed" });
        }
    }
    files.sort_by_key(|d| std::cmp::Reverse(d.after.abs_diff(d.before)));
    files.truncate(300);

    Ok(CompareResult {
        a: sa.summary(Some(a)),
        b: sb.summary(Some(b)),
        folders,
        files,
        added_folders: added,
        removed_folders: removed,
        changed_folders: changed,
    })
}

// ---------- export ----------

fn csv_cell(s: &str) -> String {
    if s.contains([',', '"', '\n']) {
        format!("\"{}\"", s.replace('"', "\"\""))
    } else {
        s.to_string()
    }
}

fn top_folders(s: &ScanData, limit: usize) -> Vec<(String, u64, u64)> {
    let paths = s.all_paths();
    let mut v: Vec<(String, u64, u64)> = paths
        .into_iter()
        .zip(s.nodes.iter())
        .skip(1)
        .map(|(p, n)| (p, n.size, n.files))
        .collect();
    v.sort_by(|a, b| b.1.cmp(&a.1));
    v.truncate(limit);
    v
}

fn iso(ts: i64) -> String {
    // Minimal UTC formatter (no extra dependency).
    let days = ts.div_euclid(86400);
    let secs = ts.rem_euclid(86400);
    let z = days + 719468;
    let era = z.div_euclid(146097);
    let doe = z.rem_euclid(146097);
    let yoe = (doe - doe / 1460 + doe / 36524 - doe / 146096) / 365;
    let y = yoe + era * 400;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let d = doy - (153 * mp + 2) / 5 + 1;
    let m = if mp < 10 { mp + 3 } else { mp - 9 };
    let y = if m <= 2 { y + 1 } else { y };
    format!("{:04}-{:02}-{:02} {:02}:{:02}:{:02}", y, m, d, secs / 3600, (secs % 3600) / 60, secs % 60)
}

fn human(n: u64) -> String {
    let units = ["B", "KB", "MB", "GB", "TB"];
    let mut v = n as f64;
    let mut i = 0;
    while v >= 1024.0 && i < units.len() - 1 {
        v /= 1024.0;
        i += 1;
    }
    if i == 0 { format!("{} B", n) } else { format!("{:.2} {}", v, units[i]) }
}

pub fn export(s: &ScanData, format: &str, path: &str) -> Res<()> {
    let mut w = BufWriter::new(File::create(path)?);
    let sum = s.summary(None);
    match format {
        "csv" => {
            writeln!(w, "kind,path,size_bytes,files,modified")?;
            for (p, size, files) in top_folders(s, 5000) {
                writeln!(w, "folder,{},{},{},", csv_cell(&p), size, files)?;
            }
            for f in &s.large {
                writeln!(w, "file,{},{},1,{}", csv_cell(&f.path), f.size, iso(f.mtime))?;
            }
            for e in &s.exts {
                let name = if e.ext.is_empty() { "(none)" } else { &e.ext };
                writeln!(w, "extension,{},{},{},", csv_cell(name), e.size, e.count)?;
            }
        }
        "json" => {
            #[derive(Serialize)]
            struct Out<'a> {
                summary: ScanSummary,
                folders: Vec<(String, u64, u64)>,
                largest_files: &'a [FileRec],
                extensions: Vec<ExtRow>,
                coverage: Coverage,
            }
            let out = Out {
                summary: sum,
                folders: top_folders(s, 5000),
                largest_files: &s.large,
                extensions: s.ext_rows(),
                coverage: s.coverage(),
            };
            serde_json::to_writer_pretty(&mut w, &out)?;
        }
        _ => {
            writeln!(w, "# Disk report: {}\n", s.root)?;
            writeln!(w, "- Scanned: {} UTC", iso(sum.started))?;
            writeln!(w, "- Total size: {}", human(sum.total_size))?;
            writeln!(w, "- Files: {} · Folders: {}", sum.files, sum.dirs)?;
            writeln!(w, "- Duration: {:.1} s", sum.duration_ms as f64 / 1000.0)?;
            writeln!(w, "- Skipped or unreadable items: {}\n", sum.errors)?;
            writeln!(w, "## Largest folders\n\n| Folder | Size | Files |\n|---|---:|---:|")?;
            for (p, size, files) in top_folders(s, 50) {
                writeln!(w, "| {} | {} | {} |", p.replace('|', "\\|"), human(size), files)?;
            }
            writeln!(w, "\n## Largest files\n\n| File | Size | Modified |\n|---|---:|---|")?;
            for f in s.large.iter().take(50) {
                writeln!(w, "| {} | {} | {} |", f.path.replace('|', "\\|"), human(f.size), iso(f.mtime))?;
            }
            writeln!(w, "\n## File types\n\n| Extension | Files | Size |\n|---|---:|---:|")?;
            for e in s.exts.iter().take(30) {
                let name = if e.ext.is_empty() { "(none)".to_string() } else { format!(".{}", e.ext) };
                writeln!(w, "| {} | {} | {} |", name, e.count, human(e.size))?;
            }
        }
    }
    w.flush()?;
    Ok(())
}
