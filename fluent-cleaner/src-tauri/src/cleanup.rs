//! Smart cleanup: detection of reclaimable data, duplicate / large file /
//! empty folder finders, and guarded deletion (Recycle Bin first).

use crate::common::*;
use crate::error::*;
use crate::guard;
use crate::scan::{FileRec, TopK};
use rayon::prelude::*;
use rusqlite::{params, Connection};
use serde::{Deserialize, Serialize};
use serde_json::json;
use std::{
    collections::{HashMap, HashSet},
    fs,
    io::Read,
    path::{Path, PathBuf},
    sync::{
        atomic::{AtomicU64, Ordering},
        Mutex,
    },
};

// ---------- helpers ----------

pub fn dir_size(path: &Path, cancel: &Cancel) -> (u64, u64) {
    if let Ok(md) = fs::symlink_metadata(path) {
        if md.is_file() {
            return (md.len(), 1);
        }
    }
    let (mut size, mut files) = (0u64, 0u64);
    let mut stack = vec![path.to_path_buf()];
    while let Some(d) = stack.pop() {
        if cancelled(cancel) {
            break;
        }
        let Ok(rd) = fs::read_dir(&d) else { continue };
        for e in rd.flatten() {
            let Ok(ft) = e.file_type() else { continue };
            if ft.is_symlink() {
                continue;
            }
            if ft.is_dir() {
                stack.push(e.path());
            } else if let Ok(m) = e.metadata() {
                size += m.len();
                files += 1;
            }
        }
    }
    (size, files)
}

pub fn default_roots() -> Vec<String> {
    [
        dirs::download_dir(),
        dirs::document_dir(),
        dirs::desktop_dir(),
        dirs::picture_dir(),
        dirs::video_dir(),
        dirs::audio_dir(),
    ]
    .into_iter()
    .flatten()
    .filter(|p| p.is_dir())
    .map(|p| p.to_string_lossy().into_owned())
    .collect()
}

/// Folders the finders never descend into.
struct SkipSet {
    exact: HashSet<String>,
}

impl SkipSet {
    fn new() -> Self {
        let mut exact = HashSet::new();
        for v in ["SystemRoot", "ProgramFiles", "ProgramFiles(x86)", "ProgramData"] {
            if let Some(p) = env_path(v) {
                exact.insert(norm_key(&p.to_string_lossy()));
            }
        }
        Self { exact }
    }
    fn skip(&self, path: &Path, name: &str) -> bool {
        if ignored_name(name) {
            return true;
        }
        let l = name.to_ascii_lowercase();
        if matches!(l.as_str(), "node_modules" | ".git" | ".svn" | ".hg") {
            return true;
        }
        self.exact.contains(&norm_key(&path.to_string_lossy()))
    }
}

// ---------- reclaimable data ----------

#[derive(Serialize, Clone)]
pub struct CleanupItem {
    pub id: String,
    pub path: String,
    pub label: String,
    pub size: u64,
    pub files: u64,
    /// "contents" = empty the folder, keep the folder; "path" = remove the item itself
    pub kind: &'static str,
    pub mtime: i64,
    pub selectable: bool,
    pub note: Option<String>,
}

#[derive(Serialize)]
pub struct CleanupGroup {
    pub key: &'static str,
    pub title: &'static str,
    pub description: &'static str,
    pub risk: &'static str,
    pub items: Vec<CleanupItem>,
    pub total: u64,
}

fn contents_item(label: impl Into<String>, path: &Path, cancel: &Cancel) -> Option<CleanupItem> {
    if !path.is_dir() {
        return None;
    }
    let (size, files) = dir_size(path, cancel);
    if size == 0 {
        return None;
    }
    let p = path.to_string_lossy().into_owned();
    Some(CleanupItem {
        id: p.clone(),
        path: p,
        label: label.into(),
        size,
        files,
        kind: "contents",
        mtime: 0,
        selectable: true,
        note: None,
    })
}

fn path_item(label: impl Into<String>, path: &Path, size: u64, mtime: i64) -> CleanupItem {
    let p = path.to_string_lossy().into_owned();
    CleanupItem {
        id: p.clone(),
        path: p,
        label: label.into(),
        size,
        files: 1,
        kind: "path",
        mtime,
        selectable: true,
        note: None,
    }
}

fn dedupe(paths: Vec<(String, PathBuf)>) -> Vec<(String, PathBuf)> {
    let mut seen = HashSet::new();
    paths
        .into_iter()
        .filter(|(_, p)| seen.insert(norm_key(&p.to_string_lossy())))
        .collect()
}

fn local() -> Option<PathBuf> {
    env_path("LOCALAPPDATA")
}
fn roaming() -> Option<PathBuf> {
    env_path("APPDATA")
}
fn windir() -> Option<PathBuf> {
    env_path("SystemRoot").or_else(|| env_path("windir"))
}

fn temp_items(cancel: &Cancel) -> Vec<CleanupItem> {
    let mut c: Vec<(String, PathBuf)> = vec![("User temp folder".into(), std::env::temp_dir())];
    if let Some(l) = local() {
        c.push(("User temp folder".into(), l.join("Temp")));
    }
    if let Some(w) = windir() {
        c.push(("Windows temp folder".into(), w.join("Temp")));
    }
    dedupe(c).par_iter().filter_map(|(l, p)| contents_item(l.clone(), p, cancel)).collect()
}

fn system_items(cancel: &Cancel) -> Vec<CleanupItem> {
    let mut c: Vec<(String, PathBuf)> = Vec::new();
    if let Some(w) = windir() {
        c.push(("Windows Update downloads".into(), w.join("SoftwareDistribution").join("Download")));
        c.push(("Windows servicing logs".into(), w.join("Logs").join("CBS")));
        c.push(("Crash minidumps".into(), w.join("Minidump")));
        c.push((
            "Delivery Optimization cache".into(),
            w.join("ServiceProfiles")
                .join("NetworkService")
                .join("AppData")
                .join("Local")
                .join("Microsoft")
                .join("Windows")
                .join("DeliveryOptimization")
                .join("Cache"),
        ));
    }
    if let Some(l) = local() {
        c.push(("App crash dumps".into(), l.join("CrashDumps")));
        c.push(("Error reports (user)".into(), l.join("Microsoft").join("Windows").join("WER")));
    }
    if let Some(p) = env_path("ProgramData") {
        c.push(("Error reports (system)".into(), p.join("Microsoft").join("Windows").join("WER")));
    }
    let mut items: Vec<CleanupItem> =
        dedupe(c).par_iter().filter_map(|(l, p)| contents_item(l.clone(), p, cancel)).collect();

    if let Some(w) = windir() {
        let dmp = w.join("MEMORY.DMP");
        if let Ok(md) = fs::metadata(&dmp) {
            items.push(path_item("Windows memory dump", &dmp, md.len(), mtime(&md)));
        }
    }
    if let Some(drive) = env_path("SystemDrive") {
        let old = PathBuf::from(format!("{}\\Windows.old", drive.to_string_lossy().trim_end_matches('\\')));
        if old.is_dir() {
            let (size, files) = dir_size(&old, cancel);
            let mut it = path_item("Previous Windows installation", &old, size, 0);
            it.files = files;
            it.selectable = false;
            it.note = Some("Remove it with Windows Disk Cleanup".into());
            items.push(it);
        }
    }
    items
}

const CACHE_NAMES: &[&str] = &[
    "cache",
    "code cache",
    "gpucache",
    "grshadercache",
    "shadercache",
    "dawncache",
    "dawngraphitecache",
    "dawnwebgpucache",
    "cacheddata",
    "cachedextensionvsixs",
];

const DISCOVER_SKIP: &[&str] = &[
    "microsoft",
    "packages",
    "temp",
    "google",
    "bravesoftware",
    "mozilla",
    "opera software",
    "vivaldi",
    "programs",
    "comms",
    "connecteddevicesplatform",
    "publishers",
    "history",
    "virtualstore",
];

fn appcache_items(cancel: &Cancel) -> Vec<CleanupItem> {
    let mut c: Vec<(String, PathBuf)> = Vec::new();
    if let Some(l) = local() {
        c.push(("npm cache".into(), l.join("npm-cache")));
        c.push(("pip cache".into(), l.join("pip").join("Cache")));
        c.push(("NuGet cache".into(), l.join("NuGet").join("v3-cache")));
        c.push(("Yarn cache".into(), l.join("Yarn").join("Cache")));
        c.push(("pnpm cache".into(), l.join("pnpm-cache")));
        c.push(("DirectX shader cache".into(), l.join("D3DSCache")));
        c.push(("NVIDIA shader cache".into(), l.join("NVIDIA").join("DXCache")));
        c.push(("NVIDIA GL cache".into(), l.join("NVIDIA").join("GLCache")));
        c.push(("AMD shader cache".into(), l.join("AMD").join("DxCache")));
        c.push(("Internet cache".into(), l.join("Microsoft").join("Windows").join("INetCache")));
        c.push((
            "Microsoft Teams cache".into(),
            l.join("Packages").join("MSTeams_8wekyb3d8bbwe").join("LocalCache"),
        ));
        c.push(("Spotify cache".into(), l.join("Spotify").join("Storage")));
    }
    if let Some(r) = roaming() {
        c.push(("Teams (classic) cache".into(), r.join("Microsoft").join("Teams").join("Cache")));
    }
    let fixed = dedupe(c);
    let fixed_keys: HashSet<String> = fixed.iter().map(|(_, p)| norm_key(&p.to_string_lossy())).collect();
    let mut items: Vec<CleanupItem> =
        fixed.par_iter().filter_map(|(l, p)| contents_item(l.clone(), p, cancel)).collect();

    // Generic discovery: <base>/<App>/<Cache> and <base>/<Vendor>/<App>/<Cache>
    let mut found: Vec<(String, PathBuf)> = Vec::new();
    for base in [roaming(), local()].into_iter().flatten() {
        let Ok(rd) = fs::read_dir(&base) else { continue };
        for app in rd.flatten() {
            let Ok(ft) = app.file_type() else { continue };
            if !ft.is_dir() || ft.is_symlink() {
                continue;
            }
            let app_name = app.file_name().to_string_lossy().into_owned();
            if DISCOVER_SKIP.contains(&app_name.to_lowercase().as_str()) {
                continue;
            }
            let app_path = app.path();
            let mut level: Vec<(String, PathBuf)> = vec![(app_name.clone(), app_path.clone())];
            if let Ok(rd2) = fs::read_dir(&app_path) {
                for sub in rd2.flatten() {
                    let Ok(f2) = sub.file_type() else { continue };
                    if f2.is_dir() && !f2.is_symlink() {
                        let sn = sub.file_name().to_string_lossy().into_owned();
                        if sn.eq_ignore_ascii_case("user data") || CACHE_NAMES.contains(&sn.to_lowercase().as_str()) {
                            continue;
                        }
                        level.push((format!("{} › {}", app_name, sn), sub.path()));
                    }
                }
            }
            for (label, dir) in level {
                let Ok(rd3) = fs::read_dir(&dir) else { continue };
                for ch in rd3.flatten() {
                    let n = ch.file_name().to_string_lossy().to_lowercase();
                    if CACHE_NAMES.contains(&n.as_str()) && ch.file_type().map(|t| t.is_dir()).unwrap_or(false) {
                        let p = ch.path();
                        if !fixed_keys.contains(&norm_key(&p.to_string_lossy())) {
                            found.push((format!("{} › {}", label, ch.file_name().to_string_lossy()), p));
                        }
                    }
                }
            }
        }
    }
    items.extend(dedupe(found).par_iter().filter_map(|(l, p)| contents_item(l.clone(), p, cancel)).collect::<Vec<_>>());
    items
}

fn browser_items(cancel: &Cancel) -> Vec<CleanupItem> {
    const PROFILE_CACHES: &[&str] = &[
        "Cache",
        "Code Cache",
        "GPUCache",
        "DawnGraphiteCache",
        "DawnWebGPUCache",
        "Service Worker\\CacheStorage",
        "Service Worker\\ScriptCache",
    ];
    let mut c: Vec<(String, PathBuf)> = Vec::new();
    if let Some(l) = local() {
        let chromium: [(&str, PathBuf, bool); 5] = [
            ("Chrome", l.join("Google").join("Chrome").join("User Data"), true),
            ("Edge", l.join("Microsoft").join("Edge").join("User Data"), true),
            ("Brave", l.join("BraveSoftware").join("Brave-Browser").join("User Data"), true),
            ("Vivaldi", l.join("Vivaldi").join("User Data"), true),
            ("Opera", l.join("Opera Software").join("Opera Stable"), false),
        ];
        for (name, base, has_profiles) in chromium {
            if !base.is_dir() {
                continue;
            }
            let mut profiles: Vec<(String, PathBuf)> = Vec::new();
            if has_profiles {
                if let Ok(rd) = fs::read_dir(&base) {
                    for e in rd.flatten() {
                        let n = e.file_name().to_string_lossy().into_owned();
                        if (n == "Default" || n.starts_with("Profile ")) && e.path().is_dir() {
                            profiles.push((n, e.path()));
                        }
                    }
                }
                c.push((format!("{} shader cache", name), base.join("ShaderCache")));
                c.push((format!("{} shader cache (GPU)", name), base.join("GrShaderCache")));
            } else {
                profiles.push(("Default".into(), base.clone()));
            }
            for (pname, ppath) in profiles {
                for cache in PROFILE_CACHES {
                    let mut p = ppath.clone();
                    for part in cache.split('\\') {
                        p.push(part);
                    }
                    c.push((format!("{} ({}) › {}", name, pname, cache.replace('\\', " › ")), p));
                }
            }
        }
        let ff = l.join("Mozilla").join("Firefox").join("Profiles");
        if let Ok(rd) = fs::read_dir(&ff) {
            for e in rd.flatten() {
                let pname = e.file_name().to_string_lossy().into_owned();
                c.push((format!("Firefox ({}) › cache", pname), e.path().join("cache2")));
                c.push((format!("Firefox ({}) › startup cache", pname), e.path().join("startupCache")));
            }
        }
    }
    dedupe(c).par_iter().filter_map(|(l, p)| contents_item(l.clone(), p, cancel)).collect()
}

fn download_items(days: u64) -> Vec<CleanupItem> {
    const INSTALLERS: &[&str] = &["exe", "msi", "msix", "msixbundle", "appx", "appxbundle", "iso", "img", "msp"];
    const ARCHIVES: &[&str] = &["zip", "rar", "7z", "tar", "gz", "tgz", "bz2", "xz"];
    const PARTIAL: &[&str] = &["crdownload", "part", "tmp", "download", "opdownload"];
    let Some(dir) = dirs::download_dir() else { return vec![] };
    let Ok(rd) = fs::read_dir(&dir) else { return vec![] };
    let cutoff = now() - (days as i64) * 86_400;
    let mut buf = String::new();
    let mut items = Vec::new();
    for e in rd.flatten() {
        let Ok(ft) = e.file_type() else { continue };
        if !ft.is_file() {
            continue;
        }
        let Ok(md) = e.metadata() else { continue };
        let name = e.file_name().to_string_lossy().into_owned();
        ext_into(&name, &mut buf);
        let ext = buf.as_str();
        let m = mtime(&md);
        let kind = if PARTIAL.contains(&ext) {
            "Incomplete download"
        } else if m < cutoff && INSTALLERS.contains(&ext) {
            "Old installer"
        } else if m < cutoff && ARCHIVES.contains(&ext) {
            "Old archive"
        } else {
            continue;
        };
        let mut it = path_item(name, &e.path(), md.len(), m);
        it.note = Some(kind.into());
        items.push(it);
    }
    items.sort_by(|a, b| b.size.cmp(&a.size));
    items.truncate(500);
    items
}

fn finish(
    key: &'static str,
    title: &'static str,
    description: &'static str,
    risk: &'static str,
    mut items: Vec<CleanupItem>,
    emit: &Emit,
) -> CleanupGroup {
    items.sort_by(|a, b| b.size.cmp(&a.size));
    let total = items.iter().filter(|i| i.selectable).map(|i| i.size).sum();
    emit(json!({"task":"cleanup","key":key,"done":true,"total":total,"steps":5}));
    CleanupGroup { key, title, description, risk, items, total }
}

pub fn scan_all(download_days: u64, cancel: &Cancel, emit: &Emit) -> Vec<CleanupGroup> {
    std::thread::scope(|s| {
        let h1 = s.spawn(|| {
            finish("temp", "Temporary files", "Temp folders used by Windows and apps. Rebuilt automatically.", "safe", temp_items(cancel), emit)
        });
        let h2 = s.spawn(|| {
            finish("system", "Windows leftovers", "Update downloads, crash dumps, error reports and logs.", "safe", system_items(cancel), emit)
        });
        let h3 = s.spawn(|| {
            finish("appcache", "App caches", "Caches of apps and developer tools. Apps recreate them when needed.", "safe", appcache_items(cancel), emit)
        });
        let h4 = s.spawn(|| {
            finish("browser", "Browser caches", "Cached web files only. Passwords, history and cookies stay.", "safe", browser_items(cancel), emit)
        });
        let h5 = s.spawn(|| {
            finish("downloads", "Downloads", "Old installers, archives and unfinished downloads. Review first.", "review", download_items(download_days), emit)
        });
        let mut out = Vec::new();
        for h in [h1, h2, h3, h4, h5] {
            if let Ok(g) = h.join() {
                out.push(g);
            }
        }
        out
    })
}

// ---------- duplicates ----------

#[derive(Serialize)]
pub struct DupFile {
    pub path: String,
    pub mtime: i64,
}

#[derive(Serialize)]
pub struct DupGroup {
    pub size: u64,
    pub wasted: u64,
    pub files: Vec<DupFile>,
}

fn hash_file(path: &str, limit: u64, cancel: &Cancel) -> Option<[u8; 32]> {
    let mut f = fs::File::open(path).ok()?;
    let mut h = blake3::Hasher::new();
    let mut buf = vec![0u8; 256 * 1024];
    let mut left = limit;
    while left > 0 {
        if cancelled(cancel) {
            return None;
        }
        let want = buf.len().min(left.min(usize::MAX as u64) as usize);
        let n = f.read(&mut buf[..want]).ok()?;
        if n == 0 {
            break;
        }
        h.update(&buf[..n]);
        left -= n as u64;
    }
    Some(*h.finalize().as_bytes())
}

pub fn find_duplicates(roots: &[String], min_size: u64, cancel: &Cancel, emit: &Emit) -> Res<Vec<DupGroup>> {
    let skip = SkipSet::new();
    let mut by_size: HashMap<u64, Vec<(String, i64)>> = HashMap::new();
    let (mut seen, mut thr) = (0u64, Throttle::new(150));

    'walk: for root in roots {
        let mut stack = vec![PathBuf::from(root)];
        while let Some(dir) = stack.pop() {
            if cancelled(cancel) {
                break 'walk;
            }
            let Ok(rd) = fs::read_dir(&dir) else { continue };
            for e in rd.flatten() {
                let Ok(ft) = e.file_type() else { continue };
                if ft.is_symlink() {
                    continue;
                }
                let name = e.file_name().to_string_lossy().into_owned();
                if ft.is_dir() {
                    let p = e.path();
                    if !skip.skip(&p, &name) {
                        stack.push(p);
                    }
                } else if let Ok(md) = e.metadata() {
                    seen += 1;
                    if md.len() >= min_size.max(1) {
                        by_size
                            .entry(md.len())
                            .or_default()
                            .push((e.path().to_string_lossy().into_owned(), mtime(&md)));
                    }
                }
            }
            if thr.ready() {
                emit(json!({"task":"dups","phase":"walk","seen":seen,"path":dir.to_string_lossy()}));
            }
        }
    }
    if cancelled(cancel) {
        return fail("Cancelled");
    }

    let cands: Vec<(u64, Vec<(String, i64)>)> = by_size.into_iter().filter(|(_, v)| v.len() > 1).collect();
    let total: u64 = cands.iter().map(|(_, v)| v.len() as u64).sum();
    let done = AtomicU64::new(0);
    let tick_thr = Mutex::new(Throttle::new(150));

    let make = |size: u64, group: Vec<&(String, i64)>| DupGroup {
        size,
        wasted: size * (group.len() as u64 - 1),
        files: group.iter().map(|f| DupFile { path: f.0.clone(), mtime: f.1 }).collect(),
    };

    let mut groups: Vec<DupGroup> = cands
        .par_iter()
        .flat_map(|(size, files)| {
            if cancelled(cancel) {
                return Vec::new();
            }
            let mut partial: HashMap<[u8; 32], Vec<&(String, i64)>> = HashMap::new();
            for f in files {
                if let Some(h) = hash_file(&f.0, 64 * 1024, cancel) {
                    partial.entry(h).or_default().push(f);
                }
                let d = done.fetch_add(1, Ordering::Relaxed) + 1;
                if let Ok(mut t) = tick_thr.lock() {
                    if t.ready() {
                        emit(json!({"task":"dups","phase":"hash","done":d,"total":total,"path":f.0}));
                    }
                }
            }
            let mut out = Vec::new();
            for (_, grp) in partial {
                if grp.len() < 2 {
                    continue;
                }
                if *size <= 64 * 1024 {
                    out.push(make(*size, grp));
                    continue;
                }
                let mut full: HashMap<[u8; 32], Vec<&(String, i64)>> = HashMap::new();
                for f in grp {
                    if let Some(h) = hash_file(&f.0, u64::MAX, cancel) {
                        full.entry(h).or_default().push(f);
                    }
                }
                for (_, g) in full {
                    if g.len() >= 2 {
                        out.push(make(*size, g));
                    }
                }
            }
            out
        })
        .collect();

    if cancelled(cancel) {
        return fail("Cancelled");
    }
    groups.sort_by(|a, b| b.wasted.cmp(&a.wasted));
    groups.truncate(1000);
    Ok(groups)
}

// ---------- large files ----------

pub fn find_large(roots: &[String], min_size: u64, limit: usize, cancel: &Cancel, emit: &Emit) -> Res<Vec<FileRec>> {
    let skip = SkipSet::new();
    let mut top = TopK::new(limit.clamp(1, 2000));
    let (mut seen, mut thr) = (0u64, Throttle::new(150));
    let mut buf = String::new();
    'walk: for root in roots {
        let mut stack = vec![PathBuf::from(root)];
        while let Some(dir) = stack.pop() {
            if cancelled(cancel) {
                break 'walk;
            }
            let Ok(rd) = fs::read_dir(&dir) else { continue };
            for e in rd.flatten() {
                let Ok(ft) = e.file_type() else { continue };
                if ft.is_symlink() {
                    continue;
                }
                let name = e.file_name().to_string_lossy().into_owned();
                if ft.is_dir() {
                    let p = e.path();
                    if !skip.skip(&p, &name) {
                        stack.push(p);
                    }
                } else if let Ok(md) = e.metadata() {
                    seen += 1;
                    let size = md.len();
                    if size >= min_size && top.would_accept(size) {
                        ext_into(&name, &mut buf);
                        top.push(FileRec {
                            path: e.path().to_string_lossy().into_owned(),
                            size,
                            mtime: mtime(&md),
                            ext: buf.clone(),
                        });
                    }
                }
            }
            if thr.ready() {
                emit(json!({"task":"large","seen":seen,"path":dir.to_string_lossy()}));
            }
        }
    }
    if cancelled(cancel) {
        return fail("Cancelled");
    }
    Ok(top.into_sorted())
}

// ---------- empty folders ----------

#[derive(Serialize)]
pub struct EmptyDir {
    pub path: String,
    pub mtime: i64,
}

struct EmptyCtx<'a> {
    cancel: &'a Cancel,
    skip: &'a SkipSet,
    visited: u64,
    thr: Throttle,
    emit: &'a Emit,
}

fn walk_empty(dir: &Path, depth: u32, cx: &mut EmptyCtx) -> (bool, Vec<PathBuf>) {
    let Ok(rd) = fs::read_dir(dir) else { return (false, vec![]) };
    let (mut non_empty, mut empties, mut reports) = (false, Vec::new(), Vec::new());
    for e in rd.flatten() {
        let Ok(ft) = e.file_type() else {
            non_empty = true;
            continue;
        };
        if ft.is_symlink() || !ft.is_dir() {
            non_empty = true;
            continue;
        }
        let p = e.path();
        let name = e.file_name().to_string_lossy().into_owned();
        if depth > 40 || cancelled(cx.cancel) || cx.skip.skip(&p, &name) {
            non_empty = true;
            continue;
        }
        cx.visited += 1;
        if cx.thr.ready() {
            (cx.emit)(json!({"task":"empty","seen":cx.visited,"path":p.to_string_lossy()}));
        }
        let (em, rep) = walk_empty(&p, depth + 1, cx);
        if em {
            empties.push(p);
        } else {
            non_empty = true;
            reports.extend(rep);
        }
    }
    if non_empty {
        reports.extend(empties);
        (false, reports)
    } else {
        (true, vec![])
    }
}

pub fn find_empty(roots: &[String], cancel: &Cancel, emit: &Emit) -> Res<Vec<EmptyDir>> {
    let skip = SkipSet::new();
    let mut cx = EmptyCtx { cancel, skip: &skip, visited: 0, thr: Throttle::new(150), emit };
    let mut found: Vec<PathBuf> = Vec::new();
    for root in roots {
        let Ok(rd) = fs::read_dir(root) else { continue };
        for e in rd.flatten() {
            let Ok(ft) = e.file_type() else { continue };
            if !ft.is_dir() || ft.is_symlink() {
                continue;
            }
            let p = e.path();
            let name = e.file_name().to_string_lossy().into_owned();
            if skip.skip(&p, &name) {
                continue;
            }
            let (em, rep) = walk_empty(&p, 1, &mut cx);
            if em {
                found.push(p);
            } else {
                found.extend(rep);
            }
        }
    }
    if cancelled(cancel) {
        return fail("Cancelled");
    }
    let mut out: Vec<EmptyDir> = found
        .into_iter()
        .map(|p| EmptyDir {
            mtime: fs::metadata(&p).map(|m| mtime(&m)).unwrap_or(0),
            path: p.to_string_lossy().into_owned(),
        })
        .collect();
    out.sort_by(|a, b| a.path.cmp(&b.path));
    out.truncate(5000);
    Ok(out)
}

// ---------- execution ----------

#[derive(Deserialize)]
pub struct ExecItem {
    pub path: String,
    pub kind: String,
    pub size: u64,
}

#[derive(Serialize)]
pub struct Failure {
    pub path: String,
    pub error: String,
}

#[derive(Serialize)]
pub struct ExecResult {
    pub ok: u64,
    pub failed: Vec<Failure>,
    pub freed: u64,
    pub mode: String,
}

fn delete_path(p: &Path, permanent: bool) -> Result<(), String> {
    if fs::symlink_metadata(p).is_err() {
        return Ok(()); // already gone
    }
    if !permanent {
        return trash::delete(p).map_err(|e| e.to_string());
    }
    let md = fs::symlink_metadata(p).map_err(|e| e.to_string())?;
    let r = if md.is_dir() { fs::remove_dir_all(p) } else { fs::remove_file(p) };
    r.map_err(|e| e.to_string())
}

fn delete_contents(dir: &Path, permanent: bool, cancel: &Cancel, failed: &mut Vec<Failure>) -> u64 {
    let Ok(rd) = fs::read_dir(dir) else {
        failed.push(Failure { path: dir.to_string_lossy().into_owned(), error: "Cannot open folder".into() });
        return 0;
    };
    let children: Vec<PathBuf> = rd.flatten().map(|e| e.path()).collect();
    let mut ok = 0u64;
    if permanent {
        for c in &children {
            if cancelled(cancel) {
                break;
            }
            match delete_path(c, true) {
                Ok(()) => ok += 1,
                Err(e) => failed.push(Failure { path: c.to_string_lossy().into_owned(), error: e }),
            }
        }
    } else {
        for chunk in children.chunks(100) {
            if cancelled(cancel) {
                break;
            }
            if trash::delete_all(chunk).is_ok() {
                ok += chunk.len() as u64;
                continue;
            }
            // Something in the chunk is locked: retry one by one to isolate it.
            for c in chunk {
                match delete_path(c, false) {
                    Ok(()) => ok += 1,
                    Err(e) => failed.push(Failure { path: c.to_string_lossy().into_owned(), error: e }),
                }
            }
        }
    }
    ok
}

pub fn execute(conn: &Connection, items: Vec<ExecItem>, mode: &str, cancel: &Cancel, emit: &Emit) -> Res<ExecResult> {
    let permanent = mode == "permanent";
    let total = items.len() as u64;
    let (mut ok, mut freed) = (0u64, 0u64);
    let mut failed: Vec<Failure> = Vec::new();
    let mut details: Vec<serde_json::Value> = Vec::new();
    let mut thr = Throttle::new(100);

    for (i, it) in items.iter().enumerate() {
        if cancelled(cancel) {
            break;
        }
        let p = Path::new(&it.path);
        if let Some(why) = guard::blocked_reason(p) {
            failed.push(Failure { path: it.path.clone(), error: format!("Blocked: {}", why) });
            continue;
        }
        if thr.ready() {
            emit(json!({"task":"exec","done":i,"total":total,"path":it.path}));
        }
        let before_fail = failed.len();
        if it.kind == "contents" {
            let n = delete_contents(p, permanent, cancel, &mut failed);
            ok += n;
            let gained = if failed.len() == before_fail {
                it.size
            } else {
                it.size.saturating_sub(dir_size(p, cancel).0)
            };
            freed += gained;
            details.push(json!({"path": it.path, "size": gained, "ok": failed.len() == before_fail}));
        } else {
            match delete_path(p, permanent) {
                Ok(()) => {
                    ok += 1;
                    freed += it.size;
                    details.push(json!({"path": it.path, "size": it.size, "ok": true}));
                }
                Err(e) => {
                    failed.push(Failure { path: it.path.clone(), error: e });
                    details.push(json!({"path": it.path, "size": it.size, "ok": false}));
                }
            }
        }
    }

    details.truncate(300);
    conn.execute(
        "INSERT INTO cleanup_journal(ts,mode,items,bytes,failed,details) VALUES(?1,?2,?3,?4,?5,?6)",
        params![
            now(),
            if permanent { "permanent" } else { "trash" },
            total as i64,
            freed as i64,
            failed.len() as i64,
            serde_json::to_string(&details)?
        ],
    )?;
    failed.truncate(200);
    Ok(ExecResult { ok, failed, freed, mode: if permanent { "permanent".into() } else { "trash".into() } })
}

#[derive(Serialize)]
pub struct JournalRow {
    pub id: i64,
    pub ts: i64,
    pub mode: String,
    pub items: i64,
    pub bytes: i64,
    pub failed: i64,
    pub details: String,
}

pub fn journal(conn: &Connection, limit: i64) -> Res<Vec<JournalRow>> {
    let mut st = conn.prepare(
        "SELECT id,ts,mode,items,bytes,failed,details FROM cleanup_journal ORDER BY ts DESC, id DESC LIMIT ?1",
    )?;
    let rows = st.query_map([limit], |r| {
        Ok(JournalRow {
            id: r.get(0)?,
            ts: r.get(1)?,
            mode: r.get(2)?,
            items: r.get(3)?,
            bytes: r.get(4)?,
            failed: r.get(5)?,
            details: r.get(6)?,
        })
    })?;
    Ok(rows.flatten().collect())
}
