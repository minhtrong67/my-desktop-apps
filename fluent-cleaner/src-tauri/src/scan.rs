//! Disk scanner. Only *directories* are kept in memory (one compact node each);
//! files are folded into per-folder totals, per-extension stats and a few
//! "largest files" lists. Folder contents are listed from disk on demand, which
//! keeps RAM low even for drives with millions of files.

use crate::common::*;
use crate::error::*;
use serde::{Deserialize, Serialize};
use serde_json::json;
use std::{
    cmp::{Ordering, Reverse},
    collections::{BinaryHeap, HashMap},
    fs,
    path::{Path, PathBuf},
    time::Instant,
};

pub const LARGE_CAP: usize = 2000;
const EXT_TOP: usize = 25;
const ISSUE_CAP: usize = 1000;

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct DirNode {
    pub name: String,
    pub parent: u32,
    pub own: u64,
    pub size: u64,
    pub files: u64,
    pub dirs: u32,
    pub mtime: i64,
    pub children: Vec<u32>,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct FileRec {
    pub path: String,
    pub size: u64,
    pub mtime: i64,
    pub ext: String,
}

impl Ord for FileRec {
    fn cmp(&self, o: &Self) -> Ordering {
        self.size.cmp(&o.size).then_with(|| self.path.cmp(&o.path))
    }
}
impl PartialOrd for FileRec {
    fn partial_cmp(&self, o: &Self) -> Option<Ordering> {
        Some(self.cmp(o))
    }
}

/// Bounded "largest N" collection.
pub struct TopK {
    cap: usize,
    heap: BinaryHeap<Reverse<FileRec>>,
}

impl TopK {
    pub fn new(cap: usize) -> Self {
        Self { cap, heap: BinaryHeap::new() }
    }
    pub fn would_accept(&self, size: u64) -> bool {
        self.cap > 0 && (self.heap.len() < self.cap || self.heap.peek().map_or(true, |r| size > r.0.size))
    }
    pub fn push(&mut self, r: FileRec) {
        self.heap.push(Reverse(r));
        if self.heap.len() > self.cap {
            self.heap.pop();
        }
    }
    pub fn into_sorted(self) -> Vec<FileRec> {
        let mut v: Vec<FileRec> = self.heap.into_iter().map(|r| r.0).collect();
        v.sort_by(|a, b| b.cmp(a));
        v
    }
}

struct ExtAcc {
    count: u64,
    size: u64,
    top: TopK,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct ExtStat {
    pub ext: String,
    pub count: u64,
    pub size: u64,
    pub top: Vec<FileRec>,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct ScanIssue {
    pub path: String,
    pub kind: String,
    pub message: String,
}

#[derive(Serialize, Deserialize, Clone)]
pub struct ScanData {
    pub root: String,
    pub started: i64,
    pub duration_ms: u64,
    pub complete: bool,
    pub nodes: Vec<DirNode>,
    pub exts: Vec<ExtStat>,
    pub large: Vec<FileRec>,
    pub issues: Vec<ScanIssue>,
    pub denied: u64,
    pub errors: u64,
    pub skipped_links: u64,
    pub drive_total: u64,
    pub drive_free: u64,
}

#[derive(Serialize, Clone)]
pub struct ScanSummary {
    pub id: Option<i64>,
    pub root: String,
    pub started: i64,
    pub duration_ms: u64,
    pub total_size: u64,
    pub files: u64,
    pub dirs: u64,
    pub errors: u64,
    pub drive_total: u64,
    pub drive_free: u64,
    pub complete: bool,
}

#[derive(Serialize)]
pub struct DirRow {
    pub id: u32,
    pub name: String,
    pub size: u64,
    pub files: u64,
    pub dirs: u32,
    pub mtime: i64,
}

#[derive(Serialize)]
pub struct Crumb {
    pub id: u32,
    pub name: String,
}

#[derive(Serialize)]
pub struct Viz {
    pub id: u32,
    pub name: String,
    pub size: u64,
    /// 0 = folder, 1 = files in folder, 2 = smaller folders
    pub kind: u8,
    pub children: Vec<Viz>,
}

#[derive(Serialize)]
pub struct Row {
    pub name: String,
    pub path: String,
    pub is_dir: bool,
    pub size: u64,
    pub mtime: i64,
    pub files: u64,
    pub id: Option<u32>,
    pub ext: String,
}

#[derive(Serialize)]
pub struct ExtRow {
    pub ext: String,
    pub category: &'static str,
    pub count: u64,
    pub size: u64,
}

#[derive(Serialize)]
pub struct Coverage {
    pub complete: bool,
    pub denied: u64,
    pub errors: u64,
    pub skipped_links: u64,
    pub issues: Vec<ScanIssue>,
}

struct Cov {
    issues: Vec<ScanIssue>,
    denied: u64,
    errors: u64,
}

impl Cov {
    fn add(&mut self, path: &Path, e: &std::io::Error) {
        let denied = e.kind() == std::io::ErrorKind::PermissionDenied;
        if denied {
            self.denied += 1;
        } else {
            self.errors += 1;
        }
        if self.issues.len() < ISSUE_CAP {
            self.issues.push(ScanIssue {
                path: path.to_string_lossy().into_owned(),
                kind: if denied { "denied".into() } else { "error".into() },
                message: e.to_string(),
            });
        }
    }
}

pub fn run_scan(root: &str, drive: (u64, u64), cancel: &Cancel, emit: &Emit) -> Res<ScanData> {
    let root_path = PathBuf::from(root);
    if !root_path.is_dir() {
        return fail("Folder not found");
    }
    let started = now();
    let t0 = Instant::now();

    let mut nodes = vec![DirNode {
        name: root.to_string(),
        parent: u32::MAX,
        own: 0,
        size: 0,
        files: 0,
        dirs: 0,
        mtime: 0,
        children: Vec::new(),
    }];
    let mut exts: HashMap<String, ExtAcc> = HashMap::new();
    let mut large = TopK::new(LARGE_CAP);
    let mut cov = Cov { issues: Vec::new(), denied: 0, errors: 0 };
    let mut skipped = 0u64;
    let mut complete = true;

    let mut stack: Vec<(u32, PathBuf)> = vec![(0, root_path)];
    let (mut files_seen, mut bytes_seen, mut dirs_seen) = (0u64, 0u64, 1u64);
    let mut thr = Throttle::new(120);
    let mut buf = String::new();

    while let Some((id, dir)) = stack.pop() {
        if cancelled(cancel) {
            complete = false;
            break;
        }
        let rd = match fs::read_dir(&dir) {
            Ok(r) => r,
            Err(e) => {
                cov.add(&dir, &e);
                continue;
            }
        };
        for entry in rd {
            let entry = match entry {
                Ok(e) => e,
                Err(e) => {
                    cov.add(&dir, &e);
                    continue;
                }
            };
            let ft = match entry.file_type() {
                Ok(f) => f,
                Err(e) => {
                    cov.add(&entry.path(), &e);
                    continue;
                }
            };
            if ft.is_symlink() {
                skipped += 1;
                continue;
            }
            let name = entry.file_name();
            if ft.is_dir() {
                let m = entry.metadata().map(|m| mtime(&m)).unwrap_or(0);
                let nid = nodes.len() as u32;
                nodes.push(DirNode {
                    name: name.to_string_lossy().into_owned(),
                    parent: id,
                    own: 0,
                    size: 0,
                    files: 0,
                    dirs: 0,
                    mtime: m,
                    children: Vec::new(),
                });
                nodes[id as usize].children.push(nid);
                stack.push((nid, dir.join(&name)));
                dirs_seen += 1;
            } else {
                let md = match entry.metadata() {
                    Ok(m) => m,
                    Err(e) => {
                        cov.add(&entry.path(), &e);
                        continue;
                    }
                };
                let size = md.len();
                let n = &mut nodes[id as usize];
                n.own += size;
                n.size += size;
                n.files += 1;
                files_seen += 1;
                bytes_seen += size;

                let name_s = name.to_string_lossy();
                ext_into(&name_s, &mut buf);
                if !exts.contains_key(buf.as_str()) {
                    exts.insert(
                        buf.clone(),
                        ExtAcc { count: 0, size: 0, top: TopK::new(EXT_TOP) },
                    );
                }
                let acc = exts.get_mut(buf.as_str()).unwrap();
                acc.count += 1;
                acc.size += size;
                let for_large = large.would_accept(size);
                let for_ext = acc.top.would_accept(size);
                if for_large || for_ext {
                    let rec = FileRec {
                        path: dir.join(&name).to_string_lossy().into_owned(),
                        size,
                        mtime: mtime(&md),
                        ext: buf.clone(),
                    };
                    if for_large {
                        large.push(rec.clone());
                    }
                    if for_ext {
                        acc.top.push(rec);
                    }
                }
            }
        }
        if thr.ready() {
            emit(json!({
                "task": "scan", "files": files_seen, "dirs": dirs_seen,
                "bytes": bytes_seen, "path": dir.to_string_lossy()
            }));
        }
    }

    // Parents always have a smaller id than their children, so one reverse pass
    // folds sizes up the tree.
    for i in (1..nodes.len()).rev() {
        let p = nodes[i].parent as usize;
        let (s, f, d) = (nodes[i].size, nodes[i].files, nodes[i].dirs);
        nodes[p].size += s;
        nodes[p].files += f;
        nodes[p].dirs += d + 1;
    }
    nodes.shrink_to_fit();
    for n in nodes.iter_mut() {
        n.children.shrink_to_fit();
    }

    let mut ext_stats: Vec<ExtStat> = exts
        .into_iter()
        .map(|(ext, a)| ExtStat { ext, count: a.count, size: a.size, top: a.top.into_sorted() })
        .collect();
    ext_stats.sort_by(|a, b| b.size.cmp(&a.size));

    Ok(ScanData {
        root: root.to_string(),
        started,
        duration_ms: t0.elapsed().as_millis() as u64,
        complete,
        nodes,
        exts: ext_stats,
        large: large.into_sorted(),
        issues: cov.issues,
        denied: cov.denied,
        errors: cov.errors,
        skipped_links: skipped,
        drive_total: drive.0,
        drive_free: drive.1,
    })
}

fn join_path(parent: &str, name: &str) -> String {
    if parent.ends_with('\\') || parent.ends_with('/') {
        format!("{}{}", parent, name)
    } else {
        format!("{}{}{}", parent, std::path::MAIN_SEPARATOR, name)
    }
}

impl ScanData {
    pub fn total(&self) -> u64 {
        self.nodes.first().map_or(0, |n| n.size)
    }

    pub fn summary(&self, id: Option<i64>) -> ScanSummary {
        let root = &self.nodes[0];
        ScanSummary {
            id,
            root: self.root.clone(),
            started: self.started,
            duration_ms: self.duration_ms,
            total_size: root.size,
            files: root.files,
            dirs: root.dirs as u64,
            errors: self.denied + self.errors,
            drive_total: self.drive_total,
            drive_free: self.drive_free,
            complete: self.complete,
        }
    }

    pub fn path_of(&self, id: u32) -> PathBuf {
        let mut parts: Vec<&str> = Vec::new();
        let mut cur = id;
        while cur != 0 && (cur as usize) < self.nodes.len() {
            let n = &self.nodes[cur as usize];
            parts.push(&n.name);
            cur = n.parent;
        }
        let mut p = PathBuf::from(&self.root);
        for n in parts.iter().rev() {
            p.push(n);
        }
        p
    }

    /// Full path for every folder, indexed by node id.
    pub fn all_paths(&self) -> Vec<String> {
        let mut out: Vec<String> = Vec::with_capacity(self.nodes.len());
        out.push(self.root.clone());
        for i in 1..self.nodes.len() {
            let n = &self.nodes[i];
            let s = join_path(&out[n.parent as usize], &n.name);
            out.push(s);
        }
        out
    }

    pub fn crumbs(&self, id: u32) -> Vec<Crumb> {
        let mut out = Vec::new();
        let mut cur = id;
        while (cur as usize) < self.nodes.len() {
            let n = &self.nodes[cur as usize];
            out.push(Crumb { id: cur, name: n.name.clone() });
            if cur == 0 {
                break;
            }
            cur = n.parent;
        }
        out.reverse();
        out
    }

    pub fn child_dirs(&self, id: u32) -> Vec<DirRow> {
        let Some(n) = self.nodes.get(id as usize) else { return vec![] };
        let mut v: Vec<DirRow> = n
            .children
            .iter()
            .map(|&c| {
                let k = &self.nodes[c as usize];
                DirRow { id: c, name: k.name.clone(), size: k.size, files: k.files, dirs: k.dirs, mtime: k.mtime }
            })
            .collect();
        v.sort_by(|a, b| b.size.cmp(&a.size));
        v
    }

    pub fn viz(&self, id: u32, depth: u32, per: usize) -> Viz {
        let n = &self.nodes[id as usize];
        let mut v = Viz {
            id,
            name: n.name.clone(),
            size: n.size,
            kind: 0,
            children: Vec::new(),
        };
        if depth == 0 || n.size == 0 {
            return v;
        }
        let mut kids: Vec<u32> = n.children.clone();
        kids.sort_by(|a, b| self.nodes[*b as usize].size.cmp(&self.nodes[*a as usize].size));
        let (mut rest, mut rest_n) = (0u64, 0u32);
        for (i, k) in kids.iter().enumerate() {
            let kn = &self.nodes[*k as usize];
            if kn.size == 0 {
                continue;
            }
            // Keep the picture readable: skip slivers below 0.25 % of the parent.
            if i < per && kn.size.saturating_mul(400) >= n.size {
                v.children.push(self.viz(*k, depth - 1, per));
            } else {
                rest += kn.size;
                rest_n += 1;
            }
        }
        if n.own > 0 {
            v.children.push(Viz { id: u32::MAX, name: "Files".into(), size: n.own, kind: 1, children: vec![] });
        }
        if rest > 0 {
            v.children.push(Viz {
                id: u32::MAX,
                name: format!("{} smaller folders", rest_n),
                size: rest,
                kind: 2,
                children: vec![],
            });
        }
        v
    }

    pub fn list_dir(&self, id: u32, sort: &str, desc: bool, filter: &str, limit: usize) -> (Vec<Row>, usize) {
        let Some(node) = self.nodes.get(id as usize) else { return (vec![], 0) };
        let base = self.path_of(id);
        let f = filter.to_lowercase();
        let mut rows: Vec<Row> = Vec::new();
        for &c in &node.children {
            let n = &self.nodes[c as usize];
            if !f.is_empty() && !n.name.to_lowercase().contains(&f) {
                continue;
            }
            rows.push(Row {
                name: n.name.clone(),
                path: base.join(&n.name).to_string_lossy().into_owned(),
                is_dir: true,
                size: n.size,
                mtime: n.mtime,
                files: n.files,
                id: Some(c),
                ext: String::new(),
            });
        }
        if let Ok(rd) = fs::read_dir(&base) {
            let mut buf = String::new();
            for e in rd.flatten() {
                let Ok(ft) = e.file_type() else { continue };
                if ft.is_dir() || ft.is_symlink() {
                    continue;
                }
                let name = e.file_name().to_string_lossy().into_owned();
                if !f.is_empty() && !name.to_lowercase().contains(&f) {
                    continue;
                }
                let Ok(md) = e.metadata() else { continue };
                ext_into(&name, &mut buf);
                rows.push(Row {
                    path: base.join(&name).to_string_lossy().into_owned(),
                    name,
                    is_dir: false,
                    size: md.len(),
                    mtime: mtime(&md),
                    files: 0,
                    id: None,
                    ext: buf.clone(),
                });
            }
        }
        match sort {
            "name" => rows.sort_by(|a, b| {
                (!a.is_dir, a.name.to_lowercase()).cmp(&(!b.is_dir, b.name.to_lowercase()))
            }),
            "mtime" => rows.sort_by(|a, b| a.mtime.cmp(&b.mtime)),
            "files" => rows.sort_by(|a, b| a.files.cmp(&b.files)),
            "ext" => rows.sort_by(|a, b| a.ext.cmp(&b.ext)),
            _ => rows.sort_by(|a, b| a.size.cmp(&b.size)),
        }
        // "name" is naturally ascending; everything else is shown biggest first
        // when `desc` is set.
        if desc {
            rows.reverse();
        }
        let total = rows.len();
        rows.truncate(limit);
        (rows, total)
    }

    pub fn ext_rows(&self) -> Vec<ExtRow> {
        self.exts
            .iter()
            .map(|e| ExtRow { ext: e.ext.clone(), category: category(&e.ext), count: e.count, size: e.size })
            .collect()
    }

    pub fn ext_files(&self, ext: &str) -> Vec<FileRec> {
        self.exts.iter().find(|e| e.ext == ext).map(|e| e.top.clone()).unwrap_or_default()
    }

    pub fn coverage(&self) -> Coverage {
        Coverage {
            complete: self.complete,
            denied: self.denied,
            errors: self.errors,
            skipped_links: self.skipped_links,
            issues: self.issues.clone(),
        }
    }
}
