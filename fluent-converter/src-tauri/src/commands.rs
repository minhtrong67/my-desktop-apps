use crate::convert::{media, office};
use crate::db;
use crate::error::{cv, AppError, Result};
use crate::files;
use crate::models::*;
use crate::queue;
use crate::settings::Settings;
use crate::state::{lock, AppState};
use serde::Serialize;
use std::path::PathBuf;
use std::sync::Arc;
use tauri::{AppHandle, Manager, State};

type S<'a> = State<'a, Arc<AppState>>;

#[tauri::command]
pub async fn get_settings(state: S<'_>) -> Result<Settings> {
    Ok(lock(&state.settings).clone())
}

#[tauri::command]
pub async fn save_settings(app: AppHandle, state: S<'_>, mut settings: Settings) -> Result<Settings> {
    settings.sanitize();
    if let Some(d) = settings.default_out_dir.as_deref() {
        if d.is_empty() {
            settings.default_out_dir = None;
        } else if !PathBuf::from(d).is_absolute() {
            return Err(AppError::Invalid("The default output folder must be an absolute path".into()));
        }
    }
    settings.save(&state.settings_path)?;
    queue::set_concurrency(&state, settings.max_concurrent);
    crate::apply_window(&app, &settings);
    {
        let c = lock(&state.db);
        let _ = db::prune_history(&c, settings.history_retention_days);
    }
    *lock(&state.settings) = settings.clone();
    Ok(settings)
}

#[tauri::command]
pub async fn get_capabilities() -> Result<serde_json::Value> {
    Ok(crate::formats::capabilities())
}

#[tauri::command]
pub async fn ffmpeg_status(state: S<'_>) -> Result<media::FfStatus> {
    let custom = lock(&state.settings).ffmpeg_path.clone();
    Ok(media::status(media::find_ffmpeg(custom.as_deref(), state.resource_dir.as_deref(), Some(&crate::components::ffmpeg_dir(&state)))).await)
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OfficeStatus {
    pub found: bool,
    pub path: Option<String>,
    pub version: Option<String>,
}

#[tauri::command]
pub async fn office_status(state: S<'_>) -> Result<OfficeStatus> {
    let custom = lock(&state.settings).libreoffice_path.clone();
    match office::find_soffice(custom.as_deref()) {
        Some(p) => {
            let version = office::version(&p).await;
            Ok(OfficeStatus { found: true, path: Some(p.to_string_lossy().to_string()), version })
        }
        None => Ok(OfficeStatus { found: false, path: None, version: None }),
    }
}

#[tauri::command]
pub async fn inspect_files(paths: Vec<String>, category: Category) -> Result<Vec<FileInfo>> {
    tokio::task::spawn_blocking(move || files::inspect(paths, category)).await.map_err(cv)
}

#[tauri::command]
pub async fn file_metadata(state: S<'_>, path: String) -> Result<Vec<MetaItem>> {
    let custom = lock(&state.settings).ffmpeg_path.clone();
    let ff = media::find_ffmpeg(custom.as_deref(), state.resource_dir.as_deref(), Some(&crate::components::ffmpeg_dir(&state)));
    files::metadata(&PathBuf::from(path), ff).await
}

#[tauri::command]
pub async fn hash_file(path: String, algo: String) -> Result<String> {
    tokio::task::spawn_blocking(move || files::hash_file(&PathBuf::from(path), &algo)).await.map_err(cv)?
}

#[tauri::command]
pub async fn dir_size(path: String) -> Result<files::DirSize> {
    tokio::task::spawn_blocking(move || files::dir_size(&PathBuf::from(path))).await.map_err(cv)?
}

#[tauri::command]
pub async fn find_duplicates(path: String) -> Result<Vec<files::DupGroup>> {
    tokio::task::spawn_blocking(move || files::find_duplicates(&PathBuf::from(path))).await.map_err(cv)?
}

// ---- queue ----

#[tauri::command]
pub async fn enqueue(app: AppHandle, state: S<'_>, request: EnqueueRequest) -> Result<Vec<Task>> {
    queue::enqueue(&app, &state, request)
}

#[tauri::command]
pub async fn list_tasks(state: S<'_>) -> Result<Vec<Task>> {
    Ok(queue::list(&state))
}

#[tauri::command]
pub async fn cancel_task(state: S<'_>, id: String) -> Result<()> {
    queue::cancel(&state, &id);
    Ok(())
}

#[tauri::command]
pub async fn cancel_all(state: S<'_>) -> Result<()> {
    queue::cancel_all(&state);
    Ok(())
}

#[tauri::command]
pub async fn retry_tasks(app: AppHandle, state: S<'_>, ids: Vec<String>) -> Result<Vec<Task>> {
    Ok(queue::retry(&app, &state, ids))
}

#[tauri::command]
pub async fn remove_finished(state: S<'_>) -> Result<Vec<Task>> {
    Ok(queue::remove_finished(&state))
}

#[tauri::command]
pub async fn clear_queue(state: S<'_>) -> Result<Vec<Task>> {
    Ok(queue::clear(&state))
}

// ---- history ----

#[tauri::command]
pub async fn history_list(state: S<'_>, query: HistoryQuery) -> Result<Vec<HistoryRecord>> {
    db::list_history(&lock(&state.db), &query)
}

#[tauri::command]
pub async fn history_delete(state: S<'_>, ids: Vec<i64>) -> Result<()> {
    db::delete_history(&lock(&state.db), &ids)
}

#[tauri::command]
pub async fn history_clear(state: S<'_>) -> Result<()> {
    db::clear_history(&lock(&state.db))
}

#[tauri::command]
pub async fn history_retry(app: AppHandle, state: S<'_>, id: i64) -> Result<Vec<Task>> {
    let rec = db::get_history(&lock(&state.db), id)?.ok_or_else(|| AppError::Invalid("History record not found".into()))?;
    let category = Category::parse(&rec.category).ok_or_else(|| AppError::Invalid("Unknown category".into()))?;
    if !PathBuf::from(&rec.source_path).exists() {
        return Err(AppError::Invalid("The source file no longer exists".into()));
    }
    queue::enqueue(&app, &state, EnqueueRequest { category, files: vec![rec.source_path], target: rec.target_format, options: rec.options, out_dir: None })
}

#[tauri::command]
pub async fn get_stats(state: S<'_>) -> Result<Stats> {
    db::stats(&lock(&state.db))
}

// ---- presets ----

#[tauri::command]
pub async fn presets_list(state: S<'_>) -> Result<Vec<Preset>> {
    db::list_presets(&lock(&state.db))
}

#[tauri::command]
pub async fn preset_save(state: S<'_>, preset: Preset) -> Result<Vec<Preset>> {
    if preset.name.trim().is_empty() {
        return Err(AppError::Invalid("A preset needs a name".into()));
    }
    if Category::parse(&preset.category).is_none() || !queue::allowed_target(Category::parse(&preset.category).unwrap(), &preset.target) {
        return Err(AppError::Invalid("Invalid preset category or target format".into()));
    }
    let c = lock(&state.db);
    db::save_preset(&c, &preset)?;
    db::list_presets(&c)
}

#[tauri::command]
pub async fn preset_delete(state: S<'_>, id: i64) -> Result<Vec<Preset>> {
    let c = lock(&state.db);
    db::delete_preset(&c, id)?;
    db::list_presets(&c)
}

#[tauri::command]
pub async fn presets_export(state: S<'_>, path: String) -> Result<usize> {
    let list = db::list_presets(&lock(&state.db))?;
    let items: Vec<Preset> = list.into_iter().map(|mut p| { p.id = None; p }).collect();
    std::fs::write(&path, serde_json::to_vec_pretty(&items).map_err(cv)?)?;
    Ok(items.len())
}

#[tauri::command]
pub async fn presets_import(state: S<'_>, path: String) -> Result<Vec<Preset>> {
    let text = std::fs::read_to_string(&path)?;
    let items: Vec<Preset> = serde_json::from_str(&text).map_err(|e| AppError::Invalid(format!("Not a valid preset file: {e}")))?;
    let c = lock(&state.db);
    for mut p in items {
        let Some(cat) = Category::parse(&p.category) else { continue };
        if p.name.trim().is_empty() || !queue::allowed_target(cat, &p.target) {
            continue;
        }
        p.id = None;
        p.is_default = false;
        db::save_preset(&c, &p)?;
    }
    db::list_presets(&c)
}

// ---- storage / misc ----

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct StorageInfo {
    pub db_path: String,
    pub db_bytes: u64,
    pub history_count: i64,
    pub settings_path: String,
    pub version: String,
}

#[tauri::command]
pub async fn storage_info(state: S<'_>) -> Result<StorageInfo> {
    let db_bytes = ["", "-wal", "-shm"]
        .iter()
        .map(|s| std::fs::metadata(format!("{}{}", state.db_path.display(), s)).map(|m| m.len()).unwrap_or(0))
        .sum();
    Ok(StorageInfo {
        db_path: state.db_path.to_string_lossy().to_string(),
        db_bytes,
        history_count: db::history_count(&lock(&state.db))?,
        settings_path: state.settings_path.to_string_lossy().to_string(),
        version: env!("CARGO_PKG_VERSION").to_string(),
    })
}

#[tauri::command]
pub async fn reset_settings(app: AppHandle, state: S<'_>) -> Result<Settings> {
    let s = Settings::default();
    s.save(&state.settings_path)?;
    queue::set_concurrency(&state, s.max_concurrent);
    crate::apply_window(&app, &s);
    *lock(&state.settings) = s.clone();
    Ok(s)
}

/// Open a file/folder with the default app, or reveal it in Explorer.
#[tauri::command]
pub async fn open_path(path: String, reveal: bool) -> Result<()> {
    let p = PathBuf::from(&path);
    if !p.is_absolute() || !p.exists() {
        return Err(AppError::Invalid("That file or folder no longer exists".into()));
    }
    if reveal {
        tauri_plugin_opener::reveal_item_in_dir(&p).map_err(cv)
    } else {
        tauri_plugin_opener::open_path(path, None::<&str>).map_err(cv)
    }
}

#[tauri::command]
pub async fn app_dir(app: AppHandle) -> Result<String> {
    Ok(app.path().app_data_dir().map_err(cv)?.to_string_lossy().to_string())
}

// ---- optional components ----

#[tauri::command]
pub async fn components_status(state: S<'_>) -> Result<Vec<crate::components::ComponentInfo>> {
    Ok(crate::components::status(&state).await)
}

#[tauri::command]
pub async fn install_component(app: AppHandle, state: S<'_>, id: String) -> Result<()> {
    crate::components::start_install(app, state.inner().clone(), id)
}

#[tauri::command]
pub async fn cancel_install(state: S<'_>, id: String) -> Result<()> {
    crate::components::cancel_install(&state, &id);
    Ok(())
}

#[tauri::command]
pub async fn remove_ffmpeg(state: S<'_>) -> Result<()> {
    crate::components::remove_ffmpeg(&state)
}

/// Open a fixed, allow-listed web page (component download pages, author profile) in the browser.
#[tauri::command]
pub async fn open_component_page(id: String) -> Result<()> {
    let url = match id.as_str() {
        "ffmpeg" => crate::components::FFMPEG_PAGE,
        "libreoffice" => crate::components::LIBREOFFICE_PAGE,
        "github" => crate::components::GITHUB_PROFILE,
        _ => return Err(AppError::Invalid("Unknown component".into())),
    };
    tauri_plugin_opener::open_url(url, None::<&str>).map_err(cv)
}
