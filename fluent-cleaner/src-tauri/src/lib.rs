mod apps;
mod cleanup;
mod common;
mod db;
mod error;
mod guard;
mod history;
mod icons;
mod index;
mod platform;
mod scan;
mod system;

use common::{Cancel, Emit};
use error::*;
use serde::Serialize;
use std::{
    collections::HashMap,
    path::PathBuf,
    sync::{atomic::AtomicBool, Arc, Mutex},
};
use tauri::{async_runtime::spawn_blocking, AppHandle, Emitter, Manager, State};

/// Scan results kept in memory. Only the most recent few are retained.
const KEEP_SCANS: usize = 3;

struct AppState {
    db: PathBuf,
    scans: Mutex<Vec<(u64, Arc<scan::ScanData>)>>,
    next_handle: Mutex<u64>,
    tasks: Mutex<HashMap<String, Cancel>>,
    live: index::Live,
}

impl AppState {
    fn conn(&self) -> Res<rusqlite::Connection> {
        db::open(&self.db)
    }

    fn begin(&self, name: &str) -> Res<Cancel> {
        let mut t = self.tasks.lock().map_err(|_| AppError("State error".into()))?;
        if let Some(c) = t.get(name) {
            if Arc::strong_count(c) > 1 {
                return fail("Already running");
            }
        }
        let c: Cancel = Arc::new(AtomicBool::new(false));
        t.insert(name.to_string(), c.clone());
        Ok(c)
    }

    fn put_scan(&self, data: scan::ScanData) -> u64 {
        let mut h = self.next_handle.lock().unwrap();
        *h += 1;
        let id = *h;
        let mut v = self.scans.lock().unwrap();
        v.push((id, Arc::new(data)));
        while v.len() > KEEP_SCANS {
            v.remove(0);
        }
        id
    }

    fn scan(&self, handle: u64) -> Res<Arc<scan::ScanData>> {
        self.scans
            .lock()
            .unwrap()
            .iter()
            .find(|(h, _)| *h == handle)
            .map(|(_, s)| s.clone())
            .ok_or_else(|| AppError("Scan is no longer in memory. Open it again from History.".into()))
    }
}

fn emitter(app: &AppHandle) -> Emit {
    let app = app.clone();
    Arc::new(move |v| {
        let _ = app.emit("progress", v);
    })
}

#[derive(Serialize)]
struct Opened {
    handle: u64,
    summary: scan::ScanSummary,
}

async fn blocking<T, F>(f: F) -> Res<T>
where
    T: Send + 'static,
    F: FnOnce() -> Res<T> + Send + 'static,
{
    spawn_blocking(f).await.map_err(|e| AppError(e.to_string()))?
}

// ---------- system ----------

#[tauri::command]
fn list_drives() -> Vec<platform::DriveInfo> {
    platform::drives()
}

#[tauri::command]
async fn system_info() -> Res<system::SystemInfo> {
    blocking(|| Ok(system::info())).await
}

#[tauri::command]
fn accent_color() -> Option<String> {
    platform::accent_color()
}

#[tauri::command]
fn reveal(path: String) -> Res<()> {
    let p = platform::exists(&path)?;
    platform::reveal(&p)
}

#[tauri::command]
fn open_path(path: String) -> Res<()> {
    let p = platform::exists(&path)?;
    platform::open_path(&p)
}

#[tauri::command]
fn system_tool(name: String) -> Res<()> {
    system::run_tool(&name)
}

#[tauri::command]
async fn empty_recycle_bin() -> Res<()> {
    blocking(platform::empty_recycle_bin).await
}

#[tauri::command]
fn cancel_task(state: State<'_, AppState>, name: String) {
    if let Some(c) = state.tasks.lock().unwrap().get(&name) {
        c.store(true, std::sync::atomic::Ordering::Relaxed);
    }
}

#[tauri::command]
fn default_roots() -> Vec<String> {
    cleanup::default_roots()
}

// ---------- scanning ----------

#[tauri::command]
async fn scan_start(app: AppHandle, state: State<'_, AppState>, root: String) -> Res<Opened> {
    let cancel = state.begin("scan")?;
    let emit = emitter(&app);
    let drive = platform::drive_usage(&root);
    let workers = platform::scan_threads(&root);
    let data = {
        let (root, cancel, emit) = (root.clone(), cancel.clone(), emit.clone());
        blocking(move || scan::run_scan(&root, drive, workers, &cancel, &emit)).await?
    };
    let mut summary = data.summary(None);
    if data.complete {
        let conn = state.conn()?;
        summary.id = Some(history::save_scan(&conn, &data)?);
    }
    let handle = state.put_scan(data);
    Ok(Opened { handle, summary })
}

#[tauri::command]
fn scan_summary(state: State<'_, AppState>, handle: u64) -> Res<scan::ScanSummary> {
    Ok(state.scan(handle)?.summary(None))
}

#[tauri::command]
fn scan_crumbs(state: State<'_, AppState>, handle: u64, id: u32) -> Res<Vec<scan::Crumb>> {
    Ok(state.scan(handle)?.crumbs(id))
}

#[tauri::command]
fn scan_dirs(state: State<'_, AppState>, handle: u64, id: u32) -> Res<Vec<scan::DirRow>> {
    Ok(state.scan(handle)?.child_dirs(id))
}

#[tauri::command]
fn scan_viz(state: State<'_, AppState>, handle: u64, id: u32, depth: u32) -> Res<scan::Viz> {
    let s = state.scan(handle)?;
    if id as usize >= s.nodes.len() {
        return fail("Folder not found");
    }
    Ok(s.viz(id, depth.clamp(1, 6), 14))
}

#[derive(Serialize)]
struct ListOut {
    rows: Vec<scan::Row>,
    total: usize,
}

#[tauri::command]
async fn scan_list(
    state: State<'_, AppState>,
    handle: u64,
    id: u32,
    sort: String,
    desc: bool,
    filter: String,
    limit: usize,
) -> Res<ListOut> {
    let s = state.scan(handle)?;
    blocking(move || {
        let (rows, total) = s.list_dir(id, &sort, desc, &filter, limit.clamp(1, 5000));
        Ok(ListOut { rows, total })
    })
    .await
}

#[tauri::command]
fn scan_exts(state: State<'_, AppState>, handle: u64) -> Res<Vec<scan::ExtRow>> {
    Ok(state.scan(handle)?.ext_rows())
}

#[tauri::command]
fn scan_ext_files(state: State<'_, AppState>, handle: u64, ext: String) -> Res<Vec<scan::FileRec>> {
    Ok(state.scan(handle)?.ext_files(&ext))
}

#[tauri::command]
fn scan_large(state: State<'_, AppState>, handle: u64, limit: usize) -> Res<Vec<scan::FileRec>> {
    let s = state.scan(handle)?;
    Ok(s.large.iter().take(limit.clamp(1, scan::LARGE_CAP)).cloned().collect())
}

#[tauri::command]
fn scan_coverage(state: State<'_, AppState>, handle: u64) -> Res<scan::Coverage> {
    Ok(state.scan(handle)?.coverage())
}

#[tauri::command]
fn scan_release(state: State<'_, AppState>, handle: u64) {
    state.scans.lock().unwrap().retain(|(h, _)| *h != handle);
}

// ---------- history ----------

#[tauri::command]
fn history_list(state: State<'_, AppState>) -> Res<Vec<scan::ScanSummary>> {
    history::list_scans(&state.conn()?)
}

#[tauri::command]
async fn history_open(state: State<'_, AppState>, id: i64) -> Res<Opened> {
    let db = state.db.clone();
    let data = blocking(move || history::load_scan(&db::open(&db)?, id)).await?;
    let summary = data.summary(Some(id));
    let handle = state.put_scan(data);
    Ok(Opened { handle, summary })
}

#[tauri::command]
fn history_delete(state: State<'_, AppState>, ids: Vec<i64>) -> Res<()> {
    let conn = state.conn()?;
    for id in ids {
        history::delete_scan(&conn, id)?;
    }
    conn.execute_batch("PRAGMA wal_checkpoint(TRUNCATE);")?;
    Ok(())
}

#[tauri::command]
fn history_trends(state: State<'_, AppState>) -> Res<Vec<history::TrendPoint>> {
    history::trends(&state.conn()?)
}

#[tauri::command]
async fn history_compare(state: State<'_, AppState>, a: i64, b: i64) -> Res<history::CompareResult> {
    let db = state.db.clone();
    blocking(move || history::compare(&db::open(&db)?, a, b)).await
}

#[tauri::command]
async fn export_report(state: State<'_, AppState>, handle: u64, format: String, path: String) -> Res<()> {
    let s = state.scan(handle)?;
    blocking(move || history::export(&s, &format, &path)).await
}

// ---------- index ----------

#[tauri::command]
fn index_roots(state: State<'_, AppState>) -> Res<Vec<index::IndexRoot>> {
    index::list_roots(&state.conn()?)
}

#[tauri::command]
fn index_add(state: State<'_, AppState>, path: String, live: bool) -> Res<i64> {
    index::add_root(&state.conn()?, &path, live)
}

#[tauri::command]
fn index_remove(state: State<'_, AppState>, id: i64) -> Res<()> {
    state.live.stop(id);
    let conn = state.conn()?;
    index::remove_root(&conn, id)?;
    conn.execute_batch("PRAGMA wal_checkpoint(TRUNCATE);")?;
    Ok(())
}

#[tauri::command]
async fn index_build(app: AppHandle, state: State<'_, AppState>, id: i64) -> Res<i64> {
    let name = format!("index-{}", id);
    let cancel = state.begin(&name)?;
    let (db, emit) = (state.db.clone(), emitter(&app));
    let n = blocking(move || index::build(&db, id, &cancel, &emit)).await?;
    // Resume live updates now that a fresh snapshot exists.
    let conn = state.conn()?;
    if let Ok(roots) = index::list_roots(&conn) {
        if let Some(r) = roots.into_iter().find(|r| r.id == id && r.live) {
            let _ = state.live.start(&state.db, id, &r.path);
        }
    }
    Ok(n)
}

#[tauri::command]
fn index_set_live(state: State<'_, AppState>, id: i64, on: bool) -> Res<()> {
    index::set_live(&state.conn()?, &state.live, &state.db, id, on)
}

#[tauri::command]
async fn index_search(state: State<'_, AppState>, query: index::SearchQuery) -> Res<index::SearchResult> {
    let db = state.db.clone();
    blocking(move || index::search(&db::open(&db)?, &query)).await
}

// ---------- cleanup ----------

#[derive(serde::Serialize)]
struct Blocked {
    path: String,
    reason: String,
}

/// Lists the paths that must never be deleted, so the UI can refuse before asking.
#[tauri::command]
fn guard_check(paths: Vec<String>) -> Vec<Blocked> {
    paths
        .into_iter()
        .filter_map(|p| guard::blocked_reason(std::path::Path::new(&p)).map(|r| Blocked { path: p, reason: r.to_string() }))
        .collect()
}

#[tauri::command]
async fn cleanup_scan(app: AppHandle, state: State<'_, AppState>, download_days: u64) -> Res<Vec<cleanup::CleanupGroup>> {
    let cancel = state.begin("cleanup")?;
    let emit = emitter(&app);
    blocking(move || Ok(cleanup::scan_all(download_days.clamp(1, 3650), &cancel, &emit))).await
}

#[tauri::command]
async fn cleanup_dups(app: AppHandle, state: State<'_, AppState>, roots: Vec<String>, min_size: u64) -> Res<Vec<cleanup::DupGroup>> {
    let cancel = state.begin("dups")?;
    let emit = emitter(&app);
    blocking(move || cleanup::find_duplicates(&roots, min_size, &cancel, &emit)).await
}

#[tauri::command]
async fn cleanup_large(app: AppHandle, state: State<'_, AppState>, roots: Vec<String>, min_size: u64) -> Res<Vec<scan::FileRec>> {
    let cancel = state.begin("large")?;
    let emit = emitter(&app);
    blocking(move || cleanup::find_large(&roots, min_size, 500, &cancel, &emit)).await
}

#[tauri::command]
async fn cleanup_empty(app: AppHandle, state: State<'_, AppState>, roots: Vec<String>) -> Res<Vec<cleanup::EmptyDir>> {
    let cancel = state.begin("empty")?;
    let emit = emitter(&app);
    blocking(move || cleanup::find_empty(&roots, &cancel, &emit)).await
}

#[tauri::command]
async fn cleanup_exec(app: AppHandle, state: State<'_, AppState>, items: Vec<cleanup::ExecItem>, mode: String) -> Res<cleanup::ExecResult> {
    let cancel = state.begin("exec")?;
    let emit = emitter(&app);
    let db = state.db.clone();
    blocking(move || cleanup::execute(&db::open(&db)?, items, &mode, &cancel, &emit)).await
}

#[tauri::command]
fn cleanup_journal(state: State<'_, AppState>) -> Res<Vec<cleanup::JournalRow>> {
    cleanup::journal(&state.conn()?, 100)
}

#[tauri::command]
fn journal_clear(state: State<'_, AppState>) -> Res<()> {
    state.conn()?.execute("DELETE FROM cleanup_journal", [])?;
    Ok(())
}

// ---------- applications ----------

#[tauri::command]
async fn apps_list() -> Res<Vec<apps::InstalledApp>> {
    blocking(|| Ok(apps::installed_apps_with_icons())).await
}

#[tauri::command]
async fn apps_footprint(state: State<'_, AppState>, name: String, publisher: String, install: String) -> Res<Vec<apps::FootItem>> {
    let cancel = state.begin("footprint")?;
    blocking(move || Ok(apps::footprint(&name, &publisher, &install, &cancel))).await
}

#[tauri::command]
fn apps_uninstall(id: String) -> Res<()> {
    apps::uninstall(&id)
}

#[tauri::command]
async fn apps_leftovers(state: State<'_, AppState>) -> Res<Vec<apps::Leftover>> {
    let cancel = state.begin("leftovers")?;
    blocking(move || Ok(apps::leftovers(&apps::installed_apps(), &cancel))).await
}

#[tauri::command]
async fn startup_list() -> Res<Vec<apps::StartupEntry>> {
    blocking(|| Ok(apps::startup_list())).await
}

#[tauri::command]
fn startup_set(state: State<'_, AppState>, id: String, name: String, enabled: bool) -> Res<()> {
    apps::set_startup_enabled(&id, enabled)?;
    system::log_change(
        &state.conn()?,
        "startup",
        &id,
        &name,
        if enabled { "disabled" } else { "enabled" },
        if enabled { "enabled" } else { "disabled" },
    )
}

#[tauri::command]
fn changes_list(state: State<'_, AppState>) -> Res<Vec<system::ChangeRow>> {
    system::list_changes(&state.conn()?)
}

#[tauri::command]
fn changes_revert(state: State<'_, AppState>, id: i64) -> Res<()> {
    system::revert_change(&state.conn()?, id)
}

#[tauri::command]
fn data_dir(state: State<'_, AppState>) -> String {
    state.db.parent().map(|p| p.to_string_lossy().into_owned()).unwrap_or_default()
}

#[tauri::command]
fn clear_all_data(state: State<'_, AppState>) -> Res<()> {
    let conn = state.conn()?;
    conn.execute_batch(
        "DELETE FROM scans; DELETE FROM cleanup_journal; DELETE FROM change_log; PRAGMA wal_checkpoint(TRUNCATE);",
    )?;
    state.scans.lock().unwrap().clear();
    Ok(())
}

pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            let dir = app.path().app_local_data_dir()?;
            std::fs::create_dir_all(&dir)?;
            let db_path = dir.join("fluent-cleaner.db");
            db::init(&db_path).map_err(|e| e.0)?;
            let state = AppState {
                db: db_path.clone(),
                scans: Mutex::new(Vec::new()),
                next_handle: Mutex::new(0),
                tasks: Mutex::new(HashMap::new()),
                live: index::Live::default(),
            };
            app.manage(state);
            // Safety net: the window starts hidden and the UI shows it once styled.
            if let Some(win) = app.get_webview_window("main") {
                std::thread::spawn(move || {
                    std::thread::sleep(std::time::Duration::from_secs(4));
                    let _ = win.show();
                });
            }
            // Resume live index watchers off the UI thread so start-up stays fast.
            let handle = app.handle().clone();
            std::thread::spawn(move || {
                let st = handle.state::<AppState>();
                index::restore_live(&st.live, &db_path);
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            guard_check,
            list_drives,
            system_info,
            accent_color,
            reveal,
            open_path,
            system_tool,
            empty_recycle_bin,
            cancel_task,
            default_roots,
            scan_start,
            scan_summary,
            scan_crumbs,
            scan_dirs,
            scan_viz,
            scan_list,
            scan_exts,
            scan_ext_files,
            scan_large,
            scan_coverage,
            scan_release,
            history_list,
            history_open,
            history_delete,
            history_trends,
            history_compare,
            export_report,
            index_roots,
            index_add,
            index_remove,
            index_build,
            index_set_live,
            index_search,
            cleanup_scan,
            cleanup_dups,
            cleanup_large,
            cleanup_empty,
            cleanup_exec,
            cleanup_journal,
            journal_clear,
            apps_list,
            apps_footprint,
            apps_uninstall,
            apps_leftovers,
            startup_list,
            startup_set,
            changes_list,
            changes_revert,
            data_dir,
            clear_all_data,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Fluent Cleaner");
}
