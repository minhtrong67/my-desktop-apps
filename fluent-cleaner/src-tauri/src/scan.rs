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
    collections::{BinaryHeap, HashMap, VecDeque},
    fs,
    path::{Path, PathBuf},
    sync::{
        atomic::{AtomicU64, Ordering as AtomicOrdering},
        mpsc, Condvar, Mutex,
    },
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
    /// Smallest size that can still enter the collection (0 while it has room).
    pub fn floor(&self) -> u64 {
        if self.cap == 0 || self.heap.len() < self.cap {
            0
        } else {
            self.heap.peek().map_or(0, |r| r.0.size)
        }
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

struct Job {
    id: u32,
    path: PathBuf,
}

struct ExtEntry {
    ext: String,
    count: u64,
    size: u64,
    best_size: u64,
    best_name: String,
    best_mtime: i64,
}

/// Everything one worker learned about a single folder.
struct DirOut {
    id: u32,
    path: PathBuf,
    own: u64,
    files: u64,
    subdirs: Vec<(String, i64)>,
    exts: Vec<ExtEntry>,
    cands: Vec<FileRec>,
    errors: Vec<(PathBuf, std::io::Error)>,
    skipped: u64,
}

fn read_one(job: Job, floor: &AtomicU64) -> DirOut {
    let mut out = DirOut {
        id: job.id,
        path: job.path,
        own: 0,
        files: 0,
        subdirs: Vec::new(),
        exts: Vec::new(),
        cands: Vec::new(),
        errors: Vec::new(),
        skipped: 0,
    };
    let rd = match fs::read_dir(&out.path) {
        Ok(r) => r,
        Err(e) => {
            out.errors.push((out.path.clone(), e));
            return out;
        }
    };
    let min_size = floor.load(AtomicOrdering::Relaxed);
    let mut buf = String::new();
    for entry in rd {
        let entry = match entry {
            Ok(e) => e,
            Err(e) => {
                out.errors.push((out.path.clone(), e));
                continue;
            }
        };
        let ft = match entry.file_type() {
            Ok(f) => f,
            Err(e) => {
                out.errors.push((entry.path(), e));
                continue;
            }
        };
        if ft.is_symlink() {
            out.skipped += 1;
            continue;
        }
        let name = entry.file_name();
        if ft.is_dir() {
            let m = entry.metadata().map(|m| mtime(&m)).unwrap_or(0);
            out.subdirs.push((name.to_string_lossy().into_owned(), m));
            continue;
        }
        let md = match entry.metadata() {
            Ok(m) => m,
            Err(e) => {
                out.errors.push((entry.path(), e));
                continue;
            }
        };
        let size = md.len();
        out.own += size;
        out.files += 1;
        let name_s = name.to_string_lossy();
        ext_into(&name_s, &mut buf);
        match out.exts.iter_mut().find(|e| e.ext == buf) {
            Some(e) => {
                e.count += 1;
                e.size += size;
                if size > e.best_size {
                    e.best_size = size;
                    e.best_name.clear();
                    e.best_name.push_str(&name_s);
                    e.best_mtime = mtime(&md);
                }
            }
            None => out.exts.push(ExtEntry {
                ext: buf.clone(),
                count: 1,
                size,
                best_size: size,
                best_name: name_s.to_string(),
                best_mtime: mtime(&md),
            }),
        }
        if size >= min_size && size > 0 {
            out.cands.push(FileRec {
                path: out.path.join(&name).to_string_lossy().into_owned(),
                size,
                mtime: mtime(&md),
                ext: buf.clone(),
            });
        }
    }
    out
}

/// Multi-threaded scan: workers list folders, this thread builds the tree.
pub fn run_scan(root: &str, drive: (u64, u64), workers: usize, cancel: &Cancel, emit: &Emit) -> Res<ScanData> {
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

    let floor = AtomicU64::new(0);
    let queue: Mutex<(VecDeque<Job>, bool)> = Mutex::new((VecDeque::new(), false));
    let cv = Condvar::new();
    let (tx, rx) = mpsc::channel::<DirOut>();

    let (mut files_seen, mut bytes_seen, mut dirs_seen) = (0u64, 0u64, 1u64);
    let mut thr = Throttle::new(120);
    let mut was_cancelled = false;

    std::thread::scope(|scope| {
        for _ in 0..workers.clamp(1, 32) {
            let tx = tx.clone();
            let (queue, cv, floor) = (&queue, &cv, &floor);
            scope.spawn(move || loop {
                let job = {
                    let mut g = queue.lock().unwrap();
                    loop {
                        if let Some(j) = g.0.pop_front() {
                            break Some(j);
                        }
                        if g.1 {
                            break None;
                        }
                        g = cv.wait(g).unwrap();
                    }
                };
                let Some(job) = job else { break };
                let out = if cancelled(cancel) {
                    DirOut {
                        id: job.id,
                        path: job.path,
                        own: 0,
                        files: 0,
                        subdirs: Vec::new(),
                        exts: Vec::new(),
                        cands: Vec::new(),
                        errors: Vec::new(),
                        skipped: 0,
                    }
                } else {
                    read_one(job, floor)
                };
                if tx.send(out).is_err() {
                    break;
                }
            });
        }
        drop(tx);

        let mut pending = 1usize;
        {
            let mut g = queue.lock().unwrap();
            g.0.push_back(Job { id: 0, path: root_path.clone() });
        }
        cv.notify_one();

        while pending > 0 {
            let Ok(out) = rx.recv() else { break };
            pending -= 1;
            let id = out.id as usize;
            {
                let n = &mut nodes[id];
                n.own = out.own;
                n.size = out.own;
                n.files = out.files;
            }
            files_seen += out.files;
            bytes_seen += out.own;
            skipped += out.skipped;
            for (p, e) in &out.errors {
                cov.add(p, e);
            }
            for e in out.exts {
                let acc = exts
                    .entry(e.ext.clone())
                    .or_insert_with(|| ExtAcc { count: 0, size: 0, top: TopK::new(EXT_TOP) });
                acc.count += e.count;
                acc.size += e.size;
                if acc.top.would_accept(e.best_size) {
                    acc.top.push(FileRec {
                        path: out.path.join(&e.best_name).to_string_lossy().into_owned(),
                        size: e.best_size,
                        mtime: e.best_mtime,
                        ext: e.ext,
                    });
                }
            }
            for c in out.cands {
                if large.would_accept(c.size) {
                    large.push(c);
                }
            }
            floor.store(large.floor(), AtomicOrdering::Relaxed);

            if cancelled(cancel) {
                was_cancelled = true;
            } else if !out.subdirs.is_empty() {
                let mut fresh: Vec<Job> = Vec::with_capacity(out.subdirs.len());
                for (name, m) in out.subdirs {
                    let nid = nodes.len() as u32;
                    fresh.push(Job { id: nid, path: out.path.join(&name) });
                    nodes.push(DirNode {
                        name,
                        parent: id as u32,
                        own: 0,
                        size: 0,
                        files: 0,
                        dirs: 0,
                        mtime: m,
                        children: Vec::new(),
                    });
                    nodes[id].children.push(nid);
                    dirs_seen += 1;
                }
                pending += fresh.len();
                let mut g = queue.lock().unwrap();
                g.0.extend(fresh);
                drop(g);
                cv.notify_all();
            }
            if thr.ready() {
                emit(json!({
                    "task": "scan", "files": files_seen, "dirs": dirs_seen,
                    "bytes": bytes_seen, "path": out.path.to_string_lossy()
                }));
            }
        }
        // Release the workers.
        queue.lock().unwrap().1 = true;
        cv.notify_all();
    });
    let complete = !was_cancelled && !cancelled(cancel);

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
