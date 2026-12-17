use serde::Serialize;
use std::io::{BufRead, BufReader, BufWriter, Write};
use tauri::{AppHandle, Manager};
use std::{env, fs, path::{Path, PathBuf}, time::{Duration, Instant}};

#[derive(Serialize)]
pub struct Item { title: String, sub: String, kind: &'static str, target: String }

fn var(k: &str) -> PathBuf { env::var_os(k).map(PathBuf::from).unwrap_or_default() }
fn name(p: &Path) -> String { p.file_stem().unwrap_or_default().to_string_lossy().into_owned() }

fn walk(dir: &Path, depth: u8, f: &mut dyn FnMut(&Path, bool) -> bool) -> bool {
    let Ok(entries) = fs::read_dir(dir) else { return true };
    for e in entries.flatten() {
        let Ok(t) = e.file_type() else { continue };
        let p = e.path();
        let n = e.file_name().to_string_lossy().into_owned();
        if t.is_symlink() || n.starts_with('.') || n.starts_with('$') || ["node_modules","target","Windows","AppData","System Volume Information"].contains(&n.as_str()) { continue; }
        if !f(&p, t.is_dir()) { return false; }
        if t.is_dir() && depth > 0 && !walk(&p, depth - 1, f) { return false; }
    }
    true
}

fn marks(v: &serde_json::Value, out: &mut Vec<Item>) {
    if let (Some("url"), Some(n), Some(u)) = (v["type"].as_str(), v["name"].as_str(), v["url"].as_str()) {
        if u.starts_with("http") { out.push(Item { title: n.into(), sub: u.into(), kind: "bm", target: u.into() }); }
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
                out.push(Item { title: name(p), sub: "Ứng dụng".into(), kind: "open", target: p.to_string_lossy().into_owned() });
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
                for c in 'C'..='Z' {
                    walk(Path::new(&format!("{c}:\\")), 32, &mut |p, dir| {
                        let _ = writeln!(w, "{}{}", p.display(), if dir { "\\" } else { "" });
                        true
                    });
                }
                if w.flush().is_ok() { drop(w); let _ = fs::rename(&tmp, &path); }
            }
        }
        std::thread::sleep(Duration::from_secs(1800));
    });
}

#[tauri::command(async)]
pub fn files(app: AppHandle, q: String, content: bool, only: String) -> Vec<Item> {
    const TEXT: [&str; 14] = ["txt","md","json","csv","log","js","ts","tsx","rs","py","html","css","toml","xml"];
    let norm = |s: &str| s.to_lowercase().replace(['-', '_', '.'], " ");
    let (query, raw, start) = (norm(&q), q.to_lowercase(), Instant::now());
    let words: Vec<&str> = query.split_whitespace().collect();
    let Some(path) = index_file(&app) else { return vec![] };
    let Ok(f) = fs::File::open(&path).or_else(|_| fs::File::open(path.with_extension("tmp"))) else { return vec![] };
    let mut hits: Vec<(u8, usize, String)> = Vec::new();
    for line in BufReader::new(f).lines().map_while(Result::ok) {
        let dir = line.ends_with('\\');
        let p = line.trim_end_matches('\\');
        if (only == "file" && dir) || (only == "folder" && !dir) { continue; }
        let n = p.rsplit('\\').next().unwrap_or(p);
        let score = if content {
            if start.elapsed() > Duration::from_secs(6) || hits.len() >= 40 { break; }
            let ok = !dir && n.rsplit('.').next().is_some_and(|x| TEXT.contains(&x))
                && fs::metadata(p).is_ok_and(|m| m.len() < 1_000_000)
                && fs::read_to_string(p).is_ok_and(|s| s.to_lowercase().contains(&raw));
            if !ok { continue; }
            0
        } else {
            let name = norm(n);
            if !words.iter().all(|w| name.contains(w)) { continue; }
            4 * (name == query) as u8 + 2 * name.starts_with(&query) as u8 + dir as u8
        };
        hits.push((score, p.len(), p.to_string()));
        if hits.len() > 1000 { hits.sort_by(|a, b| b.0.cmp(&a.0).then(a.1.cmp(&b.1))); hits.truncate(60); }
    }
    hits.sort_by(|a, b| b.0.cmp(&a.0).then(a.1.cmp(&b.1)));
    hits.into_iter().take(60).map(|(_, _, p)| Item { title: p.rsplit('\\').next().unwrap_or(&p).into(), sub: p.clone(), kind: "open", target: p }).collect()
}
