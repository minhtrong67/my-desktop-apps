//! Fluent Index: a persistent SQLite catalogue of file names and metadata.
//! Searching is a plain indexed query, so no filesystem walk is needed.

use crate::common::*;
use crate::db;
use crate::error::*;
use notify::{RecursiveMode, Watcher};
use rusqlite::{params, params_from_iter, types::Value, Connection};
use serde::{Deserialize, Serialize};
use serde_json::json;
use std::{
    collections::{HashMap, HashSet},
    fs,
    path::{Path, PathBuf},
    sync::{mpsc, Mutex},
    time::{Duration, Instant},
};

#[derive(Serialize)]
pub struct IndexRoot {
    pub id: i64,
    pub path: String,
    pub live: bool,
    pub updated: i64,
    pub state: String,
    pub entries: i64,
}

pub fn list_roots(conn: &Connection) -> Res<Vec<IndexRoot>> {
    let mut st = conn.prepare(
        "SELECT r.id, r.path, r.live, r.updated, r.state,
                (SELECT COUNT(*) FROM entries e WHERE e.root_id = r.id)
         FROM index_roots r ORDER BY r.path",
    )?;
    let rows = st.query_map([], |r| {
        Ok(IndexRoot {
            id: r.get(0)?,
            path: r.get(1)?,
            live: r.get::<_, i32>(2)? != 0,
            updated: r.get(3)?,
            state: r.get(4)?,
            entries: r.get(5)?,
        })
    })?;
    Ok(rows.flatten().collect())
}

fn root_by_id(conn: &Connection, id: i64) -> Res<(String, bool)> {
    conn.query_row("SELECT path, live FROM index_roots WHERE id=?1", [id], |r| {
        Ok((r.get::<_, String>(0)?, r.get::<_, i32>(1)? != 0))
    })
    .map_err(|_| AppError("Index location not found".into()))
}

fn within(a: &str, b: &str) -> bool {
    // true when `a` equals or is inside `b`
    let (a, b) = (norm_key(a), norm_key(b));
    a == b || a.starts_with(&format!("{}\\", b.trim_end_matches('\\')))
}

pub fn add_root(conn: &Connection, path: &str, live: bool) -> Res<i64> {
    let p = Path::new(path);
    if !p.is_dir() {
        return fail("Folder not found");
    }
    for r in list_roots(conn)? {
        if within(path, &r.path) || within(&r.path, path) {
            return fail("This location overlaps an existing index");
        }
    }
    conn.execute("INSERT INTO index_roots(path, live) VALUES(?1, ?2)", params![path, live as i32])?;
    Ok(conn.last_insert_rowid())
}

pub fn remove_root(conn: &Connection, id: i64) -> Res<()> {
    conn.execute("DELETE FROM entries WHERE root_id=?1", [id])?;
    conn.execute("DELETE FROM index_roots WHERE id=?1", [id])?;
    Ok(())
}

const UPSERT: &str = "INSERT INTO entries(root_id,path,name,nlow,ext,size,mtime,is_dir) VALUES(?1,?2,?3,?4,?5,?6,?7,?8)
   ON CONFLICT(root_id,path) DO UPDATE SET name=excluded.name, nlow=excluded.nlow, ext=excluded.ext,
   size=excluded.size, mtime=excluded.mtime, is_dir=excluded.is_dir";

/// (Re)builds one location. Runs inside a single transaction so searches keep
/// seeing the old data until the new snapshot is complete; cancelling rolls back.
pub fn build(db_path: &Path, root_id: i64, cancel: &Cancel, emit: &Emit) -> Res<i64> {
    let mut conn = db::open(db_path)?;
    let (root, _) = root_by_id(&conn, root_id)?;
    let root_path = PathBuf::from(&root);
    if !root_path.is_dir() {
        return fail("Folder not found");
    }
    conn.execute("UPDATE index_roots SET state='building' WHERE id=?1", [root_id])?;

    let result = (|| -> Res<i64> {
        let tx = conn.transaction()?;
        tx.execute("DELETE FROM entries WHERE root_id=?1", [root_id])?;
        let mut count = 0i64;
        {
            let mut stmt = tx.prepare_cached(UPSERT)?;
            let mut stack = vec![root_path];
            let mut thr = Throttle::new(150);
            let mut buf = String::new();
            while let Some(dir) = stack.pop() {
                if cancelled(cancel) {
                    return fail("Cancelled");
                }
                let Ok(rd) = fs::read_dir(&dir) else { continue };
                for e in rd.flatten() {
                    let Ok(ft) = e.file_type() else { continue };
                    if ft.is_symlink() {
                        continue;
                    }
                    let name = e.file_name().to_string_lossy().into_owned();
                    if ft.is_dir() && ignored_name(&name) {
                        continue;
                    }
                    let Ok(md) = e.metadata() else { continue };
                    let path = dir.join(&name);
                    let is_dir = ft.is_dir();
                    ext_into(&name, &mut buf);
                    stmt.execute(params![
                        root_id,
                        path.to_string_lossy(),
                        name,
                        name.to_lowercase(),
                        if is_dir { "" } else { buf.as_str() },
                        if is_dir { 0i64 } else { md.len() as i64 },
                        mtime(&md),
                        is_dir as i32
                    ])?;
                    count += 1;
                    if is_dir {
                        stack.push(path);
                    }
                }
                if thr.ready() {
                    emit(json!({"task":"index","root_id":root_id,"count":count,"path":dir.to_string_lossy()}));
                }
            }
        }
        tx.execute(
            "UPDATE index_roots SET state='ready', updated=?2 WHERE id=?1",
            params![root_id, now()],
        )?;
        tx.commit()?;
        Ok(count)
    })();

    if result.is_err() {
        let state = if conn.query_row("SELECT COUNT(*) FROM entries WHERE root_id=?1", [root_id], |r| r.get::<_, i64>(0))
            .unwrap_or(0) > 0 { "ready" } else { "empty" };
        let _ = conn.execute("UPDATE index_roots SET state=?2 WHERE id=?1", params![root_id, state]);
    }
    result
}

// ---------- search ----------

#[derive(Deserialize, Default)]
#[serde(default)]
pub struct SearchQuery {
    pub text: String,
    pub ext: Vec<String>,
    pub min_size: Option<u64>,
    pub max_size: Option<u64>,
    pub location: Option<String>,
    pub after: Option<i64>,
    pub before: Option<i64>,
    pub kind: String,
    pub sort: String,
    pub desc: bool,
    pub limit: u32,
    pub offset: u32,
}

#[derive(Serialize)]
pub struct Hit {
    pub path: String,
    pub name: String,
    pub ext: String,
    pub size: u64,
    pub mtime: i64,
    pub is_dir: bool,
}

#[derive(Serialize)]
pub struct SearchResult {
    pub hits: Vec<Hit>,
    pub total: u64,
    pub capped: bool,
}

fn like_escape(s: &str) -> String {
    s.replace('\\', "\\\\").replace('%', "\\%").replace('_', "\\_")
}

pub fn search(conn: &Connection, q: &SearchQuery) -> Res<SearchResult> {
    let mut w = String::from("1=1");
    let mut args: Vec<Value> = Vec::new();

    for term in q.text.split_whitespace() {
        let t = term.to_lowercase();
        if t.contains('\\') || t.contains('/') {
            w.push_str(" AND path LIKE ? ESCAPE '\\'");
            args.push(Value::Text(format!("%{}%", like_escape(&t.replace('/', "\\")))));
        } else {
            w.push_str(" AND nlow LIKE ? ESCAPE '\\'");
            args.push(Value::Text(format!("%{}%", like_escape(&t))));
        }
    }
    let exts: Vec<String> = q
        .ext
        .iter()
        .map(|e| e.trim().trim_start_matches('.').to_lowercase())
        .filter(|e| !e.is_empty())
        .collect();
    if !exts.is_empty() {
        w.push_str(&format!(" AND ext IN ({})", vec!["?"; exts.len()].join(",")));
        args.extend(exts.into_iter().map(Value::Text));
    }
    match q.kind.as_str() {
        "file" => w.push_str(" AND is_dir=0"),
        "dir" => w.push_str(" AND is_dir=1"),
        _ => {}
    }
    if let Some(v) = q.min_size {
        w.push_str(" AND size>=?");
        args.push(Value::Integer(v as i64));
    }
    if let Some(v) = q.max_size {
        w.push_str(" AND size<=?");
        args.push(Value::Integer(v as i64));
    }
    if let Some(v) = q.after {
        w.push_str(" AND mtime>=?");
        args.push(Value::Integer(v));
    }
    if let Some(v) = q.before {
        w.push_str(" AND mtime<=?");
        args.push(Value::Integer(v));
    }
    if let Some(loc) = q.location.as_ref().filter(|l| !l.trim().is_empty()) {
        w.push_str(" AND path LIKE ? ESCAPE '\\'");
        args.push(Value::Text(format!("{}\\%", like_escape(loc.trim().trim_end_matches('\\')))));
    }

    let order = match q.sort.as_str() {
        "size" => "size",
        "mtime" => "mtime",
        "path" => "path",
        _ => "nlow",
    };
    let dir = if q.desc { "DESC" } else { "ASC" };
    let limit = if q.limit == 0 { 200 } else { q.limit.min(1000) };

    let sql = format!(
        "SELECT path,name,ext,size,mtime,is_dir FROM entries WHERE {w} ORDER BY {order} {dir} LIMIT {limit} OFFSET {}",
        q.offset
    );
    let mut st = conn.prepare_cached(&sql)?;
    let hits: Vec<Hit> = st
        .query_map(params_from_iter(args.iter()), |r| {
            Ok(Hit {
                path: r.get(0)?,
                name: r.get(1)?,
                ext: r.get(2)?,
                size: r.get::<_, i64>(3)? as u64,
                mtime: r.get(4)?,
                is_dir: r.get::<_, i32>(5)? != 0,
            })
        })?
        .flatten()
        .collect();

    let count_sql = format!("SELECT COUNT(*) FROM (SELECT 1 FROM entries WHERE {w} LIMIT 100001)");
    let total: i64 = conn.query_row(&count_sql, params_from_iter(args.iter()), |r| r.get(0))?;
    Ok(SearchResult { hits, total: total.min(100_000) as u64, capped: total > 100_000 })
}

// ---------- live updates ----------

#[derive(Default)]
pub struct Live {
    watchers: Mutex<HashMap<i64, notify::RecommendedWatcher>>,
}

impl Live {
    pub fn stop(&self, root_id: i64) {
        if let Ok(mut m) = self.watchers.lock() {
            m.remove(&root_id);
        }
    }

    pub fn start(&self, db_path: &Path, root_id: i64, root: &str) -> Res<()> {
        self.stop(root_id);
        let (tx, rx) = mpsc::channel::<PathBuf>();
        let mut watcher = notify::recommended_watcher(move |res: notify::Result<notify::Event>| {
            if let Ok(ev) = res {
                for p in ev.paths {
                    let _ = tx.send(p);
                }
            }
        })?;
        watcher.watch(Path::new(root), RecursiveMode::Recursive)?;

        let db_path = db_path.to_path_buf();
        let ignore = db_path.parent().map(|p| norm_key(&p.to_string_lossy())).unwrap_or_default();
        std::thread::spawn(move || {
            let Ok(mut conn) = db::open(&db_path) else { return };
            // The loop ends when the watcher (and with it the sender) is dropped.
            while let Ok(first) = rx.recv() {
                let mut set: HashSet<PathBuf> = HashSet::new();
                set.insert(first);
                let deadline = Instant::now() + Duration::from_millis(600);
                while let Ok(p) = rx.recv_timeout(deadline.saturating_duration_since(Instant::now())) {
                    set.insert(p);
                    if set.len() > 4000 {
                        break;
                    }
                }
                let batch: Vec<PathBuf> = set
                    .into_iter()
                    .filter(|p| {
                        let k = norm_key(&p.to_string_lossy());
                        (ignore.is_empty() || !k.starts_with(&ignore)) && !k.contains("\\$recycle.bin")
                    })
                    .collect();
                let _ = apply(&mut conn, root_id, &batch);
            }
        });

        if let Ok(mut m) = self.watchers.lock() {
            m.insert(root_id, watcher);
        }
        Ok(())
    }
}

fn apply(conn: &mut Connection, root_id: i64, paths: &[PathBuf]) -> Res<()> {
    let tx = conn.transaction()?;
    {
        let mut up = tx.prepare_cached(UPSERT)?;
        let mut buf = String::new();
        for p in paths {
            let ps = p.to_string_lossy().into_owned();
            match fs::symlink_metadata(p) {
                Ok(md) if !md.file_type().is_symlink() => {
                    let name = p.file_name().map(|n| n.to_string_lossy().into_owned()).unwrap_or_default();
                    if name.is_empty() {
                        continue;
                    }
                    let is_dir = md.is_dir();
                    ext_into(&name, &mut buf);
                    up.execute(params![
                        root_id,
                        ps,
                        name,
                        name.to_lowercase(),
                        if is_dir { "" } else { buf.as_str() },
                        if is_dir { 0i64 } else { md.len() as i64 },
                        mtime(&md),
                        is_dir as i32
                    ])?;
                    if is_dir {
                        // A folder appeared (created or moved in): add what it holds.
                        let mut stack = vec![p.clone()];
                        let mut n = 0;
                        while let Some(d) = stack.pop() {
                            let Ok(rd) = fs::read_dir(&d) else { continue };
                            for e in rd.flatten() {
                                let Ok(ft) = e.file_type() else { continue };
                                if ft.is_symlink() {
                                    continue;
                                }
                                let Ok(m) = e.metadata() else { continue };
                                let nm = e.file_name().to_string_lossy().into_owned();
                                ext_into(&nm, &mut buf);
                                let dd = ft.is_dir();
                                up.execute(params![
                                    root_id,
                                    d.join(&nm).to_string_lossy(),
                                    nm,
                                    nm.to_lowercase(),
                                    if dd { "" } else { buf.as_str() },
                                    if dd { 0i64 } else { m.len() as i64 },
                                    mtime(&m),
                                    dd as i32
                                ])?;
                                n += 1;
                                if dd {
                                    stack.push(d.join(&nm));
                                }
                                if n > 20_000 {
                                    break;
                                }
                            }
                        }
                    }
                }
                _ => {
                    tx.execute(
                        "DELETE FROM entries WHERE root_id=?1 AND (path=?2 OR path LIKE ?3 ESCAPE '\\')",
                        params![root_id, ps, format!("{}\\%", like_escape(&ps))],
                    )?;
                }
            }
        }
    }
    tx.commit()?;
    Ok(())
}

/// Called once after start-up to resume watchers for locations marked live.
pub fn restore_live(live: &Live, db_path: &Path) {
    let Ok(conn) = db::open(db_path) else { return };
    let Ok(roots) = list_roots(&conn) else { return };
    for r in roots.into_iter().filter(|r| r.live && r.state == "ready") {
        let _ = live.start(db_path, r.id, &r.path);
    }
}

pub fn set_live(conn: &Connection, live: &Live, db_path: &Path, id: i64, on: bool) -> Res<()> {
    let (path, _) = root_by_id(conn, id)?;
    conn.execute("UPDATE index_roots SET live=?2 WHERE id=?1", params![id, on as i32])?;
    if on {
        live.start(db_path, id, &path)
    } else {
        live.stop(id);
        Ok(())
    }
}
