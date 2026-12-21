//! Optional components (FFmpeg, LibreOffice): detection, user-initiated installation and removal.
//! Nothing is downloaded unless the user clicks "Install".
use crate::convert::{media, office};
use crate::error::{cv, AppError, Result};
use crate::state::{lock, AppState};
use serde::Serialize;
use sha2::{Digest, Sha256};
use std::io::{Read, Write};
use std::path::{Path, PathBuf};
use std::sync::Arc;
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter};
use tokio::sync::watch;

pub const FFMPEG_URL: &str = "https://www.gyan.dev/ffmpeg/builds/ffmpeg-release-essentials.zip";
pub const FFMPEG_SHA_URL: &str = "https://www.gyan.dev/ffmpeg/builds/ffmpeg-release-essentials.zip.sha256";
pub const LIBREOFFICE_PAGE: &str = "https://www.libreoffice.org/download/download-libreoffice/";
pub const FFMPEG_PAGE: &str = "https://www.gyan.dev/ffmpeg/builds/";
pub const GITHUB_PROFILE: &str = "https://github.com/minhtrong67";
const WINGET_ID: &str = "TheDocumentFoundation.LibreOffice";

#[derive(Serialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct ComponentInfo {
    pub id: String,
    pub installed: bool,
    pub path: Option<String>,
    pub version: Option<String>,
    /// managed (installed by this app) | custom (path from Settings) | bundled | system
    pub source: Option<String>,
    pub installable: bool,
    pub removable: bool,
    pub installing: bool,
}

#[derive(Serialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct InstallEvent {
    pub id: String,
    pub stage: String,
    /// 0..=100, or -1 when unknown
    pub progress: f32,
    pub done: bool,
    pub error: Option<String>,
}

pub fn ffmpeg_dir(state: &AppState) -> PathBuf {
    state.tools_dir.join("ffmpeg")
}

fn classify(path: &Path, state: &AppState, custom: &Option<String>) -> &'static str {
    if path.starts_with(&state.tools_dir) {
        "managed"
    } else if custom.as_deref().map(|c| !c.trim().is_empty()).unwrap_or(false) {
        "custom"
    } else if state.resource_dir.as_ref().map(|r| path.starts_with(r)).unwrap_or(false) {
        "bundled"
    } else {
        "system"
    }
}

pub async fn status(state: &AppState) -> Vec<ComponentInfo> {
    let s = lock(&state.settings).clone();
    let installing: Vec<String> = lock(&state.installs).keys().cloned().collect();
    let mut out = vec![];

    let ff = media::find_ffmpeg(s.ffmpeg_path.as_deref(), state.resource_dir.as_deref(), Some(&ffmpeg_dir(state)));
    let (ff_ver, ff_src) = match &ff {
        Some(p) => (media::status(Some(p.clone())).await.version, Some(classify(p, state, &s.ffmpeg_path).to_string())),
        None => (None, None),
    };
    out.push(ComponentInfo {
        id: "ffmpeg".into(),
        installed: ff.is_some() && ff_ver.is_some(),
        path: ff.map(|p| p.to_string_lossy().to_string()),
        version: ff_ver,
        source: ff_src,
        installable: cfg!(windows),
        removable: ffmpeg_dir(state).exists(),
        installing: installing.iter().any(|i| i == "ffmpeg"),
    });

    let lo = office::find_soffice(s.libreoffice_path.as_deref());
    let lo_ver = match &lo {
        Some(p) => office::version(p).await,
        None => None,
    };
    let lo_src = lo.as_ref().map(|p| if s.libreoffice_path.as_deref().map(|c| !c.trim().is_empty()).unwrap_or(false) { "custom" } else if p.starts_with(&state.tools_dir) { "managed" } else { "system" }.to_string());
    out.push(ComponentInfo {
        id: "libreoffice".into(),
        installed: lo.is_some(),
        path: lo.map(|p| p.to_string_lossy().to_string()),
        version: lo_ver,
        source: lo_src,
        installable: cfg!(windows),
        removable: false,
        installing: installing.iter().any(|i| i == "libreoffice"),
    });
    out
}

fn emit(app: &AppHandle, id: &str, stage: &str, progress: f32, done: bool, error: Option<String>) {
    let _ = app.emit("component-progress", InstallEvent { id: id.into(), stage: stage.into(), progress, done, error });
}

/// Start an installation in the background. Progress arrives through `component-progress` events.
pub fn start_install(app: AppHandle, state: Arc<AppState>, id: String) -> Result<()> {
    if id != "ffmpeg" && id != "libreoffice" {
        return Err(AppError::Invalid("Unknown component".into()));
    }
    if !cfg!(windows) {
        return Err(AppError::Unsupported("One-click installation is available on Windows only. Install it with your package manager or set its path in Settings.".into()));
    }
    let (tx, rx) = watch::channel(false);
    {
        let mut g = lock(&state.installs);
        if g.contains_key(&id) {
            return Err(AppError::Invalid("This component is already being installed".into()));
        }
        g.insert(id.clone(), tx);
    }
    tauri::async_runtime::spawn(async move {
        emit(&app, &id, "Starting", -1.0, false, None);
        let result = if id == "ffmpeg" { install_ffmpeg(&app, &state, rx).await } else { install_libreoffice(&app, &state, rx).await };
        lock(&state.installs).remove(&id);
        match result {
            Ok(()) => emit(&app, &id, "Installed", 100.0, true, None),
            Err(AppError::Cancelled) => emit(&app, &id, "Cancelled", 0.0, true, Some("Cancelled".into())),
            Err(e) => emit(&app, &id, "Failed", 0.0, true, Some(e.to_string())),
        }
    });
    Ok(())
}

pub fn cancel_install(state: &AppState, id: &str) {
    if let Some(tx) = lock(&state.installs).get(id) {
        let _ = tx.send(true);
    }
}

pub fn remove_ffmpeg(state: &AppState) -> Result<()> {
    let dir = ffmpeg_dir(state);
    if dir.exists() {
        // only ever delete the folder this app created
        if !dir.starts_with(&state.tools_dir) {
            return Err(AppError::Invalid("Refusing to delete a folder outside the app's tools directory".into()));
        }
        std::fs::remove_dir_all(dir)?;
    }
    Ok(())
}

// ---------------- FFmpeg ----------------

async fn install_ffmpeg(app: &AppHandle, state: &Arc<AppState>, cancel: watch::Receiver<bool>) -> Result<()> {
    let dir = ffmpeg_dir(state);
    let app2 = app.clone();
    tokio::task::spawn_blocking(move || {
        let emit_p = |p: f32, stage: &str| emit(&app2, "ffmpeg", stage, p, false, None);
        download_and_extract(&dir, FFMPEG_URL, FFMPEG_SHA_URL, &emit_p, &cancel)
    })
    .await
    .map_err(cv)??;
    emit(app, "ffmpeg", "Verifying", -1.0, false, None);
    let found = media::find_ffmpeg(None, None, Some(&ffmpeg_dir(state)));
    let st = media::status(found).await;
    if !st.found {
        let _ = std::fs::remove_dir_all(ffmpeg_dir(state));
        return Err(AppError::Convert("FFmpeg was downloaded but could not be started on this PC".into()));
    }
    Ok(())
}

fn agent() -> ureq::Agent {
    ureq::AgentBuilder::new()
        .timeout_connect(Duration::from_secs(15))
        .timeout_read(Duration::from_secs(30))
        .user_agent("fluent-converter")
        .try_proxy_from_env(true)
        .build()
}

fn net_err(e: ureq::Error) -> AppError {
    AppError::Convert(format!("Download failed: {e}. Check your internet connection, or install FFmpeg manually and set its path in Settings."))
}

fn fetch_sha(agent: &ureq::Agent, url: &str) -> Result<String> {
    let body = agent.get(url).call().map_err(net_err)?.into_string().map_err(|e| AppError::Convert(format!("Download failed: {e}")))?;
    let h = body.split_whitespace().next().unwrap_or("").to_lowercase();
    if h.len() == 64 && h.chars().all(|c| c.is_ascii_hexdigit()) {
        Ok(h)
    } else {
        Err(AppError::Convert("Could not read the checksum published for FFmpeg".into()))
    }
}

fn download_and_extract(dir: &Path, url: &str, sha_url: &str, emit_p: &dyn Fn(f32, &str), cancel: &watch::Receiver<bool>) -> Result<()> {
    if !url.starts_with("https://") || !sha_url.starts_with("https://") {
        return Err(AppError::Invalid("Only HTTPS downloads are allowed".into()));
    }
    std::fs::create_dir_all(dir)?;
    let agent = agent();
    emit_p(-1.0, "Reading checksum");
    let expected = fetch_sha(&agent, sha_url)?;
    let zip_path = dir.join("download.zip.part");
    let result = (|| -> Result<()> {
        let resp = agent.get(url).call().map_err(net_err)?;
        let total: Option<u64> = resp.header("Content-Length").and_then(|v| v.parse().ok());
        let mut reader = resp.into_reader();
        let mut file = std::io::BufWriter::new(std::fs::File::create(&zip_path)?);
        let mut hasher = Sha256::new();
        let mut buf = vec![0u8; 128 * 1024];
        let (mut done, mut last) = (0u64, Instant::now() - Duration::from_secs(1));
        loop {
            if *cancel.borrow() {
                return Err(AppError::Cancelled);
            }
            let n = reader.read(&mut buf).map_err(|e| AppError::Convert(format!("Download interrupted: {e}")))?;
            if n == 0 {
                break;
            }
            file.write_all(&buf[..n])?;
            hasher.update(&buf[..n]);
            done += n as u64;
            if last.elapsed() >= Duration::from_millis(150) {
                last = Instant::now();
                match total {
                    Some(t) if t > 0 => emit_p((done as f64 / t as f64 * 90.0) as f32, &format!("Downloading {} / {} MB", done / 1_048_576, t / 1_048_576)),
                    _ => emit_p(-1.0, &format!("Downloading {} MB", done / 1_048_576)),
                }
            }
        }
        file.flush()?;
        drop(file);
        emit_p(92.0, "Checking integrity");
        let actual: String = hasher.finalize().iter().map(|b| format!("{b:02x}")).collect();
        if actual != expected {
            return Err(AppError::Convert("The downloaded file failed the integrity check (SHA-256 mismatch) and was discarded".into()));
        }
        emit_p(95.0, "Extracting");
        extract_binaries(&zip_path, dir)?;
        Ok(())
    })();
    let _ = std::fs::remove_file(&zip_path);
    result
}

/// Pull ffmpeg and ffprobe out of a build archive (any folder depth). Only base names are used, so
/// archive paths can never write outside `dest`.
pub fn extract_binaries(zip_path: &Path, dest: &Path) -> Result<()> {
    let (ff, fp) = if cfg!(windows) { ("ffmpeg.exe", "ffprobe.exe") } else { ("ffmpeg", "ffprobe") };
    let mut ar = zip::ZipArchive::new(std::io::BufReader::new(std::fs::File::open(zip_path)?)).map_err(cv)?;
    let mut found = std::collections::HashSet::new();
    for i in 0..ar.len() {
        let mut entry = ar.by_index(i).map_err(cv)?;
        if entry.is_dir() {
            continue;
        }
        let Some(base) = Path::new(entry.name()).file_name().map(|n| n.to_string_lossy().to_string()) else { continue };
        let lower = base.to_lowercase();
        if lower != ff && lower != fp {
            continue;
        }
        let tmp = dest.join(format!("{lower}.part"));
        let mut out = std::io::BufWriter::new(std::fs::File::create(&tmp)?);
        std::io::copy(&mut entry, &mut out)?;
        out.flush()?;
        drop(out);
        let target = dest.join(&lower);
        let _ = std::fs::remove_file(&target);
        std::fs::rename(&tmp, &target)?;
        #[cfg(unix)]
        {
            use std::os::unix::fs::PermissionsExt;
            let _ = std::fs::set_permissions(&target, std::fs::Permissions::from_mode(0o755));
        }
        found.insert(lower);
    }
    if !found.contains(ff) || !found.contains(fp) {
        return Err(AppError::Convert("The archive did not contain both ffmpeg and ffprobe".into()));
    }
    Ok(())
}

// ---------------- LibreOffice ----------------

fn find_in_path(name: &str) -> Option<PathBuf> {
    let path = std::env::var_os("PATH")?;
    std::env::split_paths(&path).map(|d| d.join(name)).find(|p| p.is_file())
}

async fn install_libreoffice(app: &AppHandle, state: &Arc<AppState>, cancel: watch::Receiver<bool>) -> Result<()> {
    let winget = find_in_path("winget.exe").ok_or_else(|| {
        AppError::MissingTool("Windows Package Manager (winget) was not found. Use “Open download page” to install LibreOffice manually.".into())
    })?;
    emit(app, "libreoffice", "Installing with winget (Windows may ask for permission)…", -1.0, false, None);
    let mut cmd = tokio::process::Command::new(winget);
    cmd.args(["install", "--id", WINGET_ID, "-e", "--silent", "--disable-interactivity", "--accept-package-agreements", "--accept-source-agreements"])
        .stdin(std::process::Stdio::null())
        .stdout(std::process::Stdio::piped())
        .stderr(std::process::Stdio::piped())
        .kill_on_drop(true);
    #[cfg(windows)]
    cmd.creation_flags(0x0800_0000);
    let mut child = cmd.spawn()?;
    let mut out = child.stdout.take();
    let reader = tokio::spawn(async move {
        use tokio::io::AsyncReadExt;
        let mut s = String::new();
        if let Some(o) = out.as_mut() {
            let _ = o.read_to_string(&mut s).await;
        }
        s
    });
    let mut cancel_rx = cancel.clone();
    let status = tokio::select! {
        _ = async { loop { if *cancel_rx.borrow() { break; } if cancel_rx.changed().await.is_err() { std::future::pending::<()>().await; } } } => {
            let _ = child.kill().await;
            return Err(AppError::Cancelled);
        }
        s = child.wait() => s?,
    };
    let log = reader.await.unwrap_or_default();
    let found = office::find_soffice(lock(&state.settings).libreoffice_path.as_deref()).is_some();
    if !found {
        let tail: Vec<&str> = log.lines().filter(|l| l.trim().len() > 3 && !l.contains('█')).rev().take(3).collect();
        return Err(AppError::Convert(format!(
            "winget finished with {status} but LibreOffice was not found. {} You can install it manually from libreoffice.org.",
            tail.into_iter().rev().collect::<Vec<_>>().join(" ")
        )));
    }
    Ok(())
}
