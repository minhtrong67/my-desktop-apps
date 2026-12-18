use serde::Serialize;
use std::io::{BufWriter, Write};
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::RwLock;
use tauri::{AppHandle, Manager};
use std::{env, fs, path::{Path, PathBuf}, time::{Duration, Instant}};

#[derive(Serialize)]
pub struct Item { title: String, sub: String, kind: &'static str, target: String, #[serde(skip_serializing_if = "String::is_empty")] meta: String }

fn var(k: &str) -> PathBuf { env::var_os(k).map(PathBuf::from).unwrap_or_default() }
fn name(p: &Path) -> String { p.file_stem().unwrap_or_default().to_string_lossy().into_owned() }

fn walk(dir: &Path, depth: u8, f: &mut dyn FnMut(&Path, bool) -> bool) -> bool {
    let Ok(entries) = fs::read_dir(dir) else { return true };
    for e in entries.flatten() {
        let Ok(t) = e.file_type() else { continue };
        let p = e.path();
        let n = e.file_name().to_string_lossy().into_owned();
        if t.is_symlink() || n.starts_with('.') || skip(&n) { continue; }
        if !f(&p, t.is_dir()) { return false; }
        if t.is_dir() && depth > 0 && !walk(&p, depth - 1, f) { return false; }
    }
    true
}

fn marks(v: &serde_json::Value, out: &mut Vec<Item>) {
    if let (Some("url"), Some(n), Some(u)) = (v["type"].as_str(), v["name"].as_str(), v["url"].as_str()) {
        if u.starts_with("http") { out.push(Item { title: n.into(), sub: u.into(), kind: "bm", target: u.into(), meta: String::new() }); }
    }
    if let Some(o) = v.as_object() { o.values().for_each(|c| marks(c, out)); }
    if let Some(a) = v.as_array() { a.iter().for_each(|c| marks(c, out)); }
}

#[tauri::command(async)]
pub fn scan() -> Vec<Item> {
    let mut out = Vec::new();
    for root in [var("ProgramData"), var("APPDATA")] {
        walk(&root.join("Microsoft/Windows/Start Menu/Programs"), 4, &mut |p, dir| {
            if !dir && p.extension().is_some_and(|x| x == "lnk" || x == "url") {
                out.push(Item { title: name(p), sub: "Ứng dụng".into(), kind: "open", target: p.to_string_lossy().into_owned(), meta: String::new() });
            }
            true
        });
    }
    for b in ["Google/Chrome", "Microsoft/Edge", "BraveSoftware/Brave-Browser", "CocCoc/Browser"] {
        let file = var("LOCALAPPDATA").join(b).join("User Data/Default/Bookmarks");
        if let Some(v) = fs::read(file).ok().and_then(|d| serde_json::from_slice::<serde_json::Value>(&d).ok()) {
            marks(&v["roots"], &mut out);
        }
    }
    out
}

fn index_file(app: &AppHandle) -> Option<PathBuf> { app.path().app_data_dir().ok().map(|d| d.join("files.idx")) }

/// Lập chỉ mục mọi ổ đĩa ra file (không giữ trong RAM), làm mới mỗi 30 phút.
pub fn start_indexer(app: AppHandle) {
    std::thread::spawn(move || loop {
        if let Some(path) = index_file(&app) {
            let _ = path.parent().map(fs::create_dir_all);
            let tmp = path.with_extension("tmp");
            if let Ok(f) = fs::File::create(&tmp) {
                let mut w = BufWriter::new(f);
                let custom = ROOTS.read().unwrap().clone();
                let roots: Vec<String> = if custom.is_empty() { ('C'..='Z').map(|c| format!("{c}:\\")).collect() } else { custom };
                for r in roots {
                    walk(Path::new(&r), 32, &mut |p, dir| {
                        let _ = writeln!(w, "{}{}", p.display(), if dir { "\\" } else { "" });
                        true
                    });
                }
                if w.flush().is_ok() { drop(w); let _ = fs::rename(&tmp, &path); }
            }
        }
        for _ in 0..1800 { if REINDEX.swap(false, Ordering::Relaxed) { break; } std::thread::sleep(Duration::from_secs(2)); }
    });
}

static GEN: AtomicU64 = AtomicU64::new(0);
const TEXT: [&str; 14] = ["txt","md","json","csv","log","js","ts","tsx","rs","py","html","css","toml","xml"];
fn nb(b: u8) -> u8 { if matches!(b, b'-' | b'_' | b'.') { b' ' } else { b.to_ascii_lowercase() } }
fn starts(h: &[u8], w: &[u8]) -> bool { h.len() >= w.len() && h.iter().zip(w).all(|(a, b)| nb(*a) == *b) }
type Hit<'a> = (u8, &'a str);
fn rank(h: &mut Vec<Hit>) { h.sort_by(|a, b| b.0.cmp(&a.0).then(a.1.len().cmp(&b.1.len()))); h.truncate(60); }

/// Đọc chỉ mục một lần rồi quét song song, không cấp phát theo từng dòng; dừng khi có truy vấn mới.
#[tauri::command(async)]
pub fn files(app: AppHandle, q: String, content: bool, only: String) -> Vec<Item> {
    let mine = GEN.fetch_add(1, Ordering::SeqCst) + 1;
    let Some(path) = index_file(&app) else { return vec![] };
    let Ok(bytes) = fs::read(&path).or_else(|_| fs::read(path.with_extension("tmp"))) else { return vec![] };
    let data = String::from_utf8_lossy(&bytes);
    let (mut exts, mut rest) = (Vec::<String>::new(), Vec::<&str>::new());
    for w in q.split_whitespace() { match w.strip_prefix('.') { Some(e) if !e.is_empty() => exts.push(format!(".{}", e.to_lowercase())), _ => rest.push(w) } }
    let query: Vec<u8> = rest.join(" ").to_lowercase().bytes().map(nb).collect();
    let words: Vec<&[u8]> = query.split(|&b| b == b' ').filter(|w| !w.is_empty()).collect();
    let (raw, start, only) = (q.to_lowercase(), Instant::now(), only.as_str());
    let threads = if content { 1 } else { std::thread::available_parallelism().map_or(2, |n| n.get().min(8)) };
    let mut chunks = Vec::new();
    let mut rest: &str = &data;
    for left in (1..=threads).rev() {
        let mut at = rest.len() / left;
        while at < rest.len() && rest.as_bytes()[at] != b'\n' { at += 1; }
        let (a, b) = rest.split_at(at);
        chunks.push(a);
        rest = b;
    }
    let (words, query, raw, exts) = (&words, &query, &raw, &exts);
    let mut hits: Vec<Hit> = std::thread::scope(|s| {
        let jobs: Vec<_> = chunks.into_iter().map(|chunk| s.spawn(move || {
            let mut out: Vec<Hit> = Vec::new();
            for (i, line) in chunk.lines().enumerate() {
                if i % 2048 == 0 && GEN.load(Ordering::Relaxed) != mine { break; }
                let dir = line.ends_with('\\');
                let p = line.trim_end_matches('\\');
                if p.is_empty() || (only == "file" && dir) || (only == "folder" && !dir) { continue; }
                let n = p.rsplit('\\').next().unwrap_or(p);
                if content {
                    if start.elapsed() > Duration::from_secs(6) || out.len() >= 40 { break; }
                    if !dir && n.rsplit('.').next().is_some_and(|x| TEXT.contains(&x))
                        && fs::metadata(p).is_ok_and(|m| m.len() < 1_000_000)
                        && fs::read_to_string(p).is_ok_and(|t| t.to_lowercase().contains(raw.as_str())) { out.push((0, p)); }
                    continue;
                }
                let lower;
                let name = if n.is_ascii() { n.as_bytes() } else { lower = n.to_lowercase(); lower.as_bytes() };
                if !words.iter().all(|w| name.windows(w.len()).any(|x| starts(x, w))) { continue; }
                if !exts.is_empty() && !exts.iter().any(|x| n.to_lowercase().ends_with(x.as_str())) { continue; }
                let pre = starts(name, query);
                out.push((4 * (pre && name.len() == query.len()) as u8 + 2 * pre as u8 + dir as u8, p));
                if out.len() > 1000 { rank(&mut out); }
            }
            out
        })).collect();
        jobs.into_iter().flat_map(|j| j.join().unwrap_or_default()).collect()
    });
    rank(&mut hits);
    hits.into_iter().map(|(_, p)| Item { title: p.rsplit('\\').next().unwrap_or(p).into(), sub: p.into(), kind: "open", target: p.into(), meta: fs::metadata(p).map(|m| fmt_meta(&m)).unwrap_or_default() }).collect()
}

pub static EX: RwLock<Vec<String>> = RwLock::new(Vec::new());
pub static REINDEX: AtomicBool = AtomicBool::new(false);
const DEFAULT_EX: &str = "windows\nwindows.old\nsystem volume information\nrecovery\nperflogs\nprogramdata\nprogram files\nprogram files (x86)\nappdata\nconfig.msi\nmsocache\nwinsxs\ndrivers\ndocuments and settings\nintel\namd\nnvidia\nnode_modules\nbower_components\n.next\n.nuxt\n.svelte-kit\n.turbo\n.parcel-cache\n.angular\n.yarn\n.pnpm-store\n.npm\n.vite\ndist\nbuild\ncoverage\ntarget\n.cargo\n.rustup\n__pycache__\n.venv\nvenv\n.tox\n.mypy_cache\n.pytest_cache\nsite-packages\n.git\n.svn\n.hg\n.idea\n.vscode\n.vs\npods\n.gradle\n.android\nderiveddata\n.dart_tool\n.expo\n.flutter\n.pub-cache\n.m2\n.nuget\nobj\nvendor\n.terraform\ntemp\ntmp\n*.tmp\n*.dll\n*.sys\n*.pyc\n*.class\n*.obj\n*.map";
fn defaults() -> Vec<String> { DEFAULT_EX.lines().map(str::to_string).collect() }
fn ex_file(app: &AppHandle) -> Option<PathBuf> { app.path().app_data_dir().ok().map(|d| d.join("exclude.json")) }
pub fn load_exclude(app: &AppHandle) {
    let v = ex_file(app).and_then(|p| fs::read(p).ok()).and_then(|d| serde_json::from_slice(&d).ok()).unwrap_or_else(defaults);
    *EX.write().unwrap() = v;
}
fn skip(n: &str) -> bool {
    if n.starts_with('$') { return true; }
    let l = n.to_lowercase();
    EX.read().unwrap().iter().any(|e| match e.strip_prefix("*.") { Some(x) => l.rsplit_once('.').is_some_and(|(_, ext)| ext == x), None => *e == l })
}
#[tauri::command]
pub fn get_exclude(reset: bool) -> Vec<String> { if reset { defaults() } else { EX.read().unwrap().clone() } }
#[tauri::command]
pub fn set_exclude(app: AppHandle, list: Vec<String>) {
    let v: Vec<String> = list.iter().map(|s| s.trim().to_lowercase()).filter(|s| !s.is_empty()).collect();
    if let Some(p) = ex_file(&app) { let _ = p.parent().map(fs::create_dir_all); let _ = fs::write(p, serde_json::to_vec(&v).unwrap_or_default()); }
    *EX.write().unwrap() = v;
    REINDEX.store(true, Ordering::Relaxed);
}
#[tauri::command]
pub fn reindex() { REINDEX.store(true, Ordering::Relaxed); }

fn fmt_meta(m: &fs::Metadata) -> String {
    let date = m.modified().ok().and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok()).map(|d| {
        let z = (d.as_secs() / 86400) as i64 + 719468;
        let era = z / 146097;
        let doe = z - era * 146097;
        let yoe = (doe - doe / 1460 + doe / 36524 - doe / 146096) / 365;
        let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
        let mp = (5 * doy + 2) / 153;
        let day = doy - (153 * mp + 2) / 5 + 1;
        let mo = if mp < 10 { mp + 3 } else { mp - 9 };
        format!("{:02}/{:02}/{}", day, mo, yoe + era * 400 + (mo <= 2) as i64)
    }).unwrap_or_default();
    if m.is_dir() { return date; }
    let s = m.len() as f64;
    let size = if s < 1024.0 { format!("{} B", s as u64) } else if s < 1_048_576.0 { format!("{:.0} KB", s / 1024.0) }
        else if s < 1_073_741_824.0 { format!("{:.1} MB", s / 1_048_576.0) } else { format!("{:.2} GB", s / 1_073_741_824.0) };
    format!("{size} · {date}")
}

pub static ROOTS: RwLock<Vec<String>> = RwLock::new(Vec::new());
fn roots_file(app: &AppHandle) -> Option<PathBuf> { app.path().app_data_dir().ok().map(|d| d.join("roots.json")) }
pub fn load_roots(app: &AppHandle) {
    *ROOTS.write().unwrap() = roots_file(app).and_then(|p| fs::read(p).ok()).and_then(|d| serde_json::from_slice(&d).ok()).unwrap_or_default();
}
#[tauri::command]
pub fn get_roots() -> Vec<String> { ROOTS.read().unwrap().clone() }
#[tauri::command]
pub fn set_roots(app: AppHandle, list: Vec<String>) {
    let v: Vec<String> = list.iter().map(|s| s.trim().to_string()).filter(|s| !s.is_empty()).collect();
    if let Some(p) = roots_file(&app) { let _ = p.parent().map(fs::create_dir_all); let _ = fs::write(p, serde_json::to_vec(&v).unwrap_or_default()); }
    *ROOTS.write().unwrap() = v;
    REINDEX.store(true, Ordering::Relaxed);
}
