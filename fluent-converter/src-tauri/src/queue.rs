use crate::convert::{self, data, ext_of, image, media, office, Job, Reporter};
use crate::db::{self, now_ms};
use crate::error::{AppError, Result};
use crate::formats;
use crate::models::*;
use crate::settings::Settings;
use crate::state::{lock, AppState};
use std::path::{Path, PathBuf};
use std::sync::atomic::Ordering;
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter};
use tokio::sync::watch;

pub fn allowed_target(category: Category, target: &str) -> bool {
    let list: &[&str] = match category {
        Category::Image => image::OUTPUTS,
        Category::Video => media::VIDEO_OUT,
        Category::Audio => media::AUDIO_OUT,
        Category::Data => data::OUTPUTS,
        Category::Document => office::OUTPUTS,
    };
    list.contains(&target)
}

fn validate_dir(dir: &str) -> Result<PathBuf> {
    let p = PathBuf::from(dir);
    if !p.is_absolute() || p.components().any(|c| matches!(c, std::path::Component::ParentDir)) {
        return Err(AppError::Invalid("The output folder must be an absolute path".into()));
    }
    Ok(p)
}

pub fn enqueue(app: &AppHandle, state: &Arc<AppState>, req: EnqueueRequest) -> Result<Vec<Task>> {
    if !allowed_target(req.category, &req.target) {
        return Err(AppError::Unsupported(format!("{} is not a supported output for this converter", req.target)));
    }
    if let Some(d) = &req.out_dir {
        validate_dir(d)?;
    }
    let mut created = vec![];
    for f in &req.files {
        let p = PathBuf::from(f);
        if !p.is_absolute() || !p.exists() {
            return Err(AppError::Invalid(format!("File not found: {f}")));
        }
        if p.is_dir() {
            continue;
        }
        if req.category == Category::Document && !office::outputs_for(&ext_of(&p)).contains(&req.target.as_str()) {
            return Err(AppError::Unsupported(format!("{} cannot be converted to .{}", p.file_name().map(|s| s.to_string_lossy().to_string()).unwrap_or_default(), req.target)));
        }
        let size = std::fs::metadata(&p)?.len();
        let n = state.counter.fetch_add(1, Ordering::Relaxed);
        let task = Task {
            id: format!("t{}-{}", now_ms(), n),
            category: req.category,
            source: f.clone(),
            source_name: p.file_name().map(|s| s.to_string_lossy().to_string()).unwrap_or_default(),
            source_format: ext_of(&p),
            target_format: req.target.clone(),
            output: None,
            size,
            output_size: None,
            progress: 0.0,
            stage: "Waiting".into(),
            status: Status::Pending,
            created_at: now_ms(),
            started_at: None,
            finished_at: None,
            error: None,
            options: req.options.clone(),
            out_dir: req.out_dir.clone(),
        };
        created.push(add_task(app, state, task));
    }
    Ok(created)
}

fn add_task(app: &AppHandle, state: &Arc<AppState>, task: Task) -> Task {
    let (tx, rx) = watch::channel(false);
    lock(&state.cancels).insert(task.id.clone(), tx);
    lock(&state.tasks).push(task.clone());
    let _ = app.emit("task-update", &task);
    let (a, s, id) = (app.clone(), state.clone(), task.id.clone());
    tauri::async_runtime::spawn(async move { run_task(a, s, id, rx).await });
    task
}

fn update(app: &AppHandle, state: &AppState, id: &str, f: impl FnOnce(&mut Task)) {
    let snapshot = {
        let mut tasks = lock(&state.tasks);
        tasks.iter_mut().find(|t| t.id == id).map(|t| {
            f(t);
            t.clone()
        })
    };
    if let Some(t) = snapshot {
        let _ = app.emit("task-update", &t);
    }
}

fn civil_date(ms: i64) -> String {
    let z = ms.div_euclid(86_400_000) + 719_468;
    let era = z.div_euclid(146_097);
    let doe = z.rem_euclid(146_097);
    let yoe = (doe - doe / 1460 + doe / 36524 - doe / 146_096) / 365;
    let y = yoe + era * 400;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let d = doy - (153 * mp + 2) / 5 + 1;
    let m = if mp < 10 { mp + 3 } else { mp - 9 };
    format!("{:04}-{:02}-{:02}", if m <= 2 { y + 1 } else { y }, m, d)
}

fn sanitize_name(s: &str) -> String {
    let cleaned: String = s
        .chars()
        .map(|c| if c.is_control() || "<>:\"/\\|?*".contains(c) { '_' } else { c })
        .collect();
    let t = cleaned.trim().trim_end_matches('.').trim();
    let t: String = t.chars().take(150).collect();
    if t.is_empty() { "output".into() } else { t }
}

struct Resolved {
    final_path: PathBuf,
    work_path: PathBuf,
}

fn resolve_output(task: &Task, s: &Settings, state: &AppState) -> Result<Resolved> {
    let src = PathBuf::from(&task.source);
    let dir = match &task.out_dir {
        Some(d) => validate_dir(d)?,
        None => s
            .out_dir_override()
            .or_else(|| src.parent().map(|p| p.to_path_buf()))
            .ok_or_else(|| AppError::Invalid("Cannot determine the output folder".into()))?,
    };
    std::fs::create_dir_all(&dir)?;
    let base = src.file_stem().map(|s| s.to_string_lossy().to_string()).unwrap_or_else(|| "file".into());
    let stem = sanitize_name(
        &s.naming
            .replace("{name}", &base)
            .replace("{format}", &task.target_format)
            .replace("{date}", &civil_date(now_ms())),
    );
    let ext = format!(".{}", task.target_format);

    let mut reserved = lock(&state.reserved);
    let taken = |p: &PathBuf, reserved: &std::collections::HashSet<PathBuf>| p.exists() || reserved.contains(p);
    let mut candidate = dir.join(format!("{stem}{ext}"));
    if candidate == src {
        candidate = dir.join(format!("{stem} (1){ext}"));
    }
    if taken(&candidate, &reserved) {
        match s.existing_files.as_str() {
            "skip" => return Err(AppError::Invalid("Skipped: the output file already exists".into())),
            "overwrite" if candidate != src && !reserved.contains(&candidate) => {}
            _ => {
                let mut n = 1;
                loop {
                    let c = dir.join(format!("{stem} ({n}){ext}"));
                    if c != src && !taken(&c, &reserved) {
                        candidate = c;
                        break;
                    }
                    n += 1;
                }
            }
        }
    }
    reserved.insert(candidate.clone());
    // keep the real extension last so FFmpeg can infer the container
    let name = candidate.file_stem().map(|s| s.to_string_lossy().to_string()).unwrap_or_default();
    let work_path = dir.join(format!(".{name}.fs-part.{}", task.target_format));
    Ok(Resolved { final_path: candidate, work_path })
}

async fn run_task(app: AppHandle, state: Arc<AppState>, id: String, rx: watch::Receiver<bool>) {
    let idle = Reporter::new(Arc::new(|_, _| {}), rx.clone());
    let permit = tokio::select! {
        p = state.sem.clone().acquire_owned() => p.ok(),
        _ = idle.cancelled() => None,
    };
    let Some(_permit) = permit else {
        finish(&app, &state, &id, Status::Cancelled, None);
        return;
    };
    if *rx.borrow() {
        finish(&app, &state, &id, Status::Cancelled, None);
        return;
    }
    update(&app, &state, &id, |t| {
        t.status = Status::Validating;
        t.stage = "Validating".into();
    });
    let Some(task) = lock(&state.tasks).iter().find(|t| t.id == id).cloned() else { return };
    let settings = lock(&state.settings).clone();

    let resolved = match resolve_output(&task, &settings, &state) {
        Ok(r) => r,
        Err(AppError::Invalid(m)) if m.starts_with("Skipped") => {
            finish(&app, &state, &id, Status::Cancelled, Some(m));
            return;
        }
        Err(e) => {
            finish(&app, &state, &id, Status::Failed, Some(e.to_string()));
            return;
        }
    };
    let out_str = resolved.final_path.to_string_lossy().to_string();
    update(&app, &state, &id, |t| {
        t.status = Status::Processing;
        t.started_at = Some(now_ms());
        t.output = Some(out_str.clone());
        t.stage = "Starting".into();
    });

    let throttle: Arc<Mutex<(Instant, f32)>> = Arc::new(Mutex::new((Instant::now() - Duration::from_secs(1), -2.0)));
    let (a2, s2, id2) = (app.clone(), state.clone(), id.clone());
    let on_progress: Arc<dyn Fn(f32, &str) + Send + Sync> = Arc::new(move |pct, stage| {
        {
            let mut g = lock(&throttle);
            let due = g.0.elapsed() >= Duration::from_millis(120) && (pct - g.1).abs() >= 0.4;
            if !(due || pct >= 100.0 || g.1 < -1.5) {
                return;
            }
            *g = (Instant::now(), pct);
        }
        update(&a2, &s2, &id2, |t| {
            t.progress = pct;
            t.stage = stage.to_string();
        });
    });
    let ffmpeg = media::find_ffmpeg(settings.ffmpeg_path.as_deref(), state.resource_dir.as_deref(), Some(&crate::components::ffmpeg_dir(&state)));
    let job = Job {
        source: PathBuf::from(&task.source),
        out: resolved.work_path.clone(),
        target: task.target_format.clone(),
        options: task.options.clone(),
        ffmpeg: ffmpeg.clone(),
        office: office::find_soffice(settings.libreoffice_path.as_deref()),
    };
    let rep = Reporter::new(on_progress, rx.clone());

    let result = async {
        convert::run(task.category, job, rep).await?;
        update(&app, &state, &id, |t| t.stage = "Verifying output".into());
        verify(&task, &resolved, ffmpeg.as_deref()).await?;
        if resolved.final_path.exists() {
            std::fs::remove_file(&resolved.final_path)?;
        }
        std::fs::rename(&resolved.work_path, &resolved.final_path)?;
        Ok::<(), AppError>(())
    }
    .await;

    lock(&state.reserved).remove(&resolved.final_path);
    match result {
        Ok(()) => {
            let size = std::fs::metadata(&resolved.final_path).map(|m| m.len()).unwrap_or(0);
            update(&app, &state, &id, |t| t.output_size = Some(size));
            finish(&app, &state, &id, Status::Completed, None);
            if settings.auto_open_folder {
                let folder = resolved.final_path.parent().map(|p| p.to_path_buf()).unwrap_or_default();
                let _ = tauri_plugin_opener::open_path(folder.to_string_lossy().to_string(), None::<&str>);
            }
        }
        Err(e) => {
            cleanup(&resolved);
            let status = if matches!(e, AppError::Cancelled) { Status::Cancelled } else { Status::Failed };
            finish(&app, &state, &id, status, if status == Status::Failed { Some(e.to_string()) } else { None });
        }
    }
}

fn cleanup(r: &Resolved) {
    let _ = std::fs::remove_file(&r.work_path);
}

async fn verify(task: &Task, r: &Resolved, ffmpeg: Option<&Path>) -> Result<()> {
    let meta = std::fs::metadata(&r.work_path).map_err(|_| AppError::Convert("The converter produced no output file".into()))?;
    if meta.len() == 0 {
        return Err(AppError::Convert("The converter produced an empty file".into()));
    }
    let (p, t) = (r.work_path.clone(), task.target_format.clone());
    match task.category {
        Category::Image => tokio::task::spawn_blocking(move || image::verify(&p)).await.map_err(crate::error::cv)?,
        Category::Data => tokio::task::spawn_blocking(move || data::verify(&p, &t)).await.map_err(crate::error::cv)?,
        Category::Document => tokio::task::spawn_blocking(move || office::verify(&p, &t)).await.map_err(crate::error::cv)?,
        Category::Video | Category::Audio => match ffmpeg {
            Some(f) => media::verify(f, &p).await,
            None => Ok(()),
        },
    }
}

fn finish(app: &AppHandle, state: &Arc<AppState>, id: &str, status: Status, error: Option<String>) {
    lock(&state.cancels).remove(id);
    update(app, state, id, |t| {
        t.status = status;
        t.error = error;
        t.finished_at = Some(now_ms());
        t.stage = match status {
            Status::Completed => "Completed",
            Status::Failed => "Failed",
            _ => "Cancelled",
        }
        .into();
        if status == Status::Completed {
            t.progress = 100.0;
        }
    });
    if let Some(t) = lock(&state.tasks).iter().find(|t| t.id == id).cloned() {
        if status != Status::Cancelled || t.started_at.is_some() {
            let _ = db::insert_history(&lock(&state.db), &t);
        }
    }
}

pub fn list(state: &AppState) -> Vec<Task> {
    lock(&state.tasks).clone()
}

pub fn cancel(state: &AppState, id: &str) {
    if let Some(tx) = lock(&state.cancels).get(id) {
        let _ = tx.send(true);
    }
}

pub fn cancel_all(state: &AppState) {
    for tx in lock(&state.cancels).values() {
        let _ = tx.send(true);
    }
}

pub fn remove_finished(state: &AppState) -> Vec<Task> {
    let mut t = lock(&state.tasks);
    t.retain(|x| !x.status.is_finished());
    t.clone()
}

pub fn clear(state: &AppState) -> Vec<Task> {
    cancel_all(state);
    let mut t = lock(&state.tasks);
    t.retain(|x| !x.status.is_finished() && lock(&state.cancels).contains_key(&x.id));
    t.clone()
}

pub fn retry(app: &AppHandle, state: &Arc<AppState>, ids: Vec<String>) -> Vec<Task> {
    let mut old: Vec<Task> = vec![];
    {
        let mut tasks = lock(&state.tasks);
        for id in &ids {
            if let Some(i) = tasks.iter().position(|t| &t.id == id && matches!(t.status, Status::Failed | Status::Cancelled)) {
                old.push(tasks.remove(i));
            }
        }
    }
    for mut t in old {
        let n = state.counter.fetch_add(1, Ordering::Relaxed);
        t.id = format!("t{}-{}", now_ms(), n);
        t.status = Status::Pending;
        t.progress = 0.0;
        t.stage = "Waiting".into();
        t.error = None;
        t.output = None;
        t.output_size = None;
        t.started_at = None;
        t.finished_at = None;
        t.created_at = now_ms();
        add_task(app, state, t);
    }
    list(state)
}

pub fn set_concurrency(state: &AppState, n: u32) {
    let n = n.clamp(1, 8) as usize;
    let old = state.limit.swap(n, Ordering::SeqCst);
    if n > old {
        state.sem.add_permits(n - old);
    } else if n < old {
        state.sem.forget_permits(old - n);
    }
}

#[allow(dead_code)]
pub fn caps() -> serde_json::Value {
    formats::capabilities()
}
