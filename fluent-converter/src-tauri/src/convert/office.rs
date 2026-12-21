//! Office document conversion through LibreOffice (headless). LibreOffice is an external,
//! user-installed tool: it is detected at runtime and never faked.
use super::{ext_of, Job, Reporter};
use crate::error::{AppError, Result};
use std::path::{Path, PathBuf};
use std::process::Stdio;
use tokio::process::Command;

pub const INPUTS: &[&str] = &["doc", "docx", "odt", "rtf", "txt", "html", "htm", "xls", "xlsx", "ods", "ppt", "pptx", "odp"];
pub const OUTPUTS: &[&str] = &["pdf", "docx", "odt", "rtf", "txt", "html", "xlsx", "ods", "csv", "pptx", "odp"];

fn norm(ext: &str) -> &str {
    if ext == "htm" { "html" } else { ext }
}

/// Target formats LibreOffice can really produce for a given input extension.
pub fn outputs_for(ext: &str) -> Vec<&'static str> {
    let ext = norm(ext);
    let list: &[&str] = match ext {
        "doc" | "docx" | "odt" | "rtf" | "txt" | "html" => &["pdf", "docx", "odt", "rtf", "txt", "html"],
        "xls" | "xlsx" | "ods" => &["pdf", "xlsx", "ods", "csv", "html"],
        "ppt" | "pptx" | "odp" => &["pdf", "pptx", "odp"],
        _ => &[],
    };
    list.iter().copied().filter(|t| *t != ext).collect()
}

fn command(p: &Path) -> Command {
    let mut c = Command::new(p);
    c.stdin(Stdio::null()).kill_on_drop(true);
    #[cfg(windows)]
    c.creation_flags(0x0800_0000); // CREATE_NO_WINDOW
    c
}

pub fn find_soffice(custom: Option<&str>) -> Option<PathBuf> {
    let exe = if cfg!(windows) { "soffice.exe" } else { "soffice" };
    if let Some(c) = custom.filter(|c| !c.trim().is_empty()) {
        let p = PathBuf::from(c);
        let p = if p.is_dir() {
            let direct = p.join(exe);
            if direct.is_file() { direct } else { p.join("program").join(exe) }
        } else {
            p
        };
        return p.is_file().then_some(p);
    }
    let mut candidates: Vec<PathBuf> = vec![];
    for var in ["ProgramFiles", "ProgramFiles(x86)", "ProgramW6432"] {
        if let Some(base) = std::env::var_os(var) {
            candidates.push(PathBuf::from(base).join("LibreOffice").join("program").join(exe));
        }
    }
    if let Some(found) = candidates.into_iter().find(|p| p.is_file()) {
        return Some(found);
    }
    if let Some(path) = std::env::var_os("PATH") {
        for dir in std::env::split_paths(&path) {
            let p = dir.join(exe);
            if p.is_file() {
                return Some(p);
            }
        }
    }
    None
}

pub async fn version(soffice: &Path) -> Option<String> {
    let out = command(soffice).arg("--version").output().await.ok()?;
    let s = String::from_utf8_lossy(&out.stdout).trim().to_string();
    (!s.is_empty()).then_some(s)
}

fn filter_for(src: &str, target: &str) -> String {
    match target {
        "pdf" if src == "html" => "pdf:writer_web_pdf_Export".into(),
        "pdf" => "pdf".into(),
        "txt" => "txt:Text (encoded):UTF8".into(),
        "csv" => "csv:Text - txt - csv (StarCalc):44,34,76,1".into(),
        other => other.into(),
    }
}

fn file_url(p: &Path) -> String {
    let raw = p.to_string_lossy().replace('\\', "/");
    let mut enc = String::new();
    for b in raw.bytes() {
        if b.is_ascii_alphanumeric() || b"-._~/:".contains(&b) {
            enc.push(b as char);
        } else {
            enc.push_str(&format!("%{b:02X}"));
        }
    }
    if enc.starts_with('/') { format!("file://{enc}") } else { format!("file:///{enc}") }
}

async fn kill_tree(child: &mut tokio::process::Child) {
    #[cfg(windows)]
    if let Some(pid) = child.id() {
        // soffice.exe starts soffice.bin; kill the whole tree
        let _ = command(Path::new("taskkill")).args(["/PID", &pid.to_string(), "/T", "/F"]).output().await;
    }
    let _ = child.kill().await;
}

pub async fn convert(job: &Job, rep: &Reporter) -> Result<()> {
    let src_ext = ext_of(&job.source);
    if !INPUTS.contains(&src_ext.as_str()) {
        return Err(AppError::Unsupported(format!("Reading .{src_ext} documents is not supported")));
    }
    if !outputs_for(&src_ext).contains(&job.target.as_str()) {
        return Err(AppError::Unsupported(format!("Converting .{src_ext} to .{} is not supported", job.target)));
    }
    let soffice = job.office.clone().ok_or_else(|| {
        AppError::MissingTool("LibreOffice was not found. Install it (free) or set its location in Settings → Advanced.".into())
    })?;
    let stamp = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_nanos()).unwrap_or(0);
    let work = std::env::temp_dir().join(format!("fluent-converter-lo-{}-{stamp}", std::process::id()));
    let out_dir = work.join("out");
    std::fs::create_dir_all(&out_dir)?;
    let input = work.join(format!("input.{}", norm(&src_ext)));
    let result = run(&soffice, job, rep, &src_ext, &work, &input, &out_dir).await;
    let _ = std::fs::remove_dir_all(&work);
    result
}

async fn run(soffice: &Path, job: &Job, rep: &Reporter, src_ext: &str, work: &Path, input: &Path, out_dir: &Path) -> Result<()> {
    rep.report(3.0, "Preparing");
    std::fs::copy(&job.source, input)?;
    rep.check()?;
    rep.report(-1.0, "Converting with LibreOffice");
    let mut cmd = command(soffice);
    cmd.args(["--headless", "--invisible", "--norestore", "--nolockcheck", "--nodefault", "--nologo"])
        .arg(format!("-env:UserInstallation={}", file_url(&work.join("profile"))))
        .arg("--convert-to")
        .arg(filter_for(norm(src_ext), &job.target))
        .arg("--outdir")
        .arg(out_dir)
        .arg(input)
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());
    let mut child = cmd.spawn()?;
    let mut so = child.stdout.take();
    let mut se = child.stderr.take();
    let reader = tokio::spawn(async move {
        use tokio::io::AsyncReadExt;
        let (mut a, mut b) = (String::new(), String::new());
        if let Some(s) = so.as_mut() { let _ = s.read_to_string(&mut a).await; }
        if let Some(s) = se.as_mut() { let _ = s.read_to_string(&mut b).await; }
        format!("{a}\n{b}")
    });
    let status = tokio::select! {
        _ = rep.cancelled() => {
            kill_tree(&mut child).await;
            return Err(AppError::Cancelled);
        }
        s = child.wait() => s?,
    };
    let log = reader.await.unwrap_or_default();
    let produced = out_dir.join(format!("input.{}", job.target));
    if !status.success() || !produced.is_file() {
        let msg = log.trim();
        return Err(AppError::Convert(if msg.is_empty() { "LibreOffice could not convert this file (is it password-protected or corrupt?)".into() } else { msg.to_string() }));
    }
    rep.report(95.0, "Saving");
    if std::fs::rename(&produced, &job.out).is_err() {
        std::fs::copy(&produced, &job.out)?;
    }
    rep.report(100.0, "Done");
    Ok(())
}

/// Check that the produced file is a real document of the requested type.
pub fn verify(path: &Path, target: &str) -> Result<()> {
    use std::io::Read;
    let bad = |m: &str| AppError::Convert(format!("Output verification failed: {m}"));
    let mut head = [0u8; 8];
    let n = std::fs::File::open(path)?.read(&mut head)?;
    match target {
        "pdf" => {
            if !head[..n].starts_with(b"%PDF") {
                return Err(bad("not a PDF file"));
            }
        }
        "rtf" => {
            if !head[..n].starts_with(b"{\\rtf") {
                return Err(bad("not an RTF file"));
            }
        }
        "docx" | "xlsx" | "pptx" | "odt" | "ods" | "odp" => {
            let marker = match target {
                "docx" => "word/document.xml",
                "xlsx" => "xl/workbook.xml",
                "pptx" => "ppt/presentation.xml",
                _ => "mimetype",
            };
            let mut z = zip::ZipArchive::new(std::io::BufReader::new(std::fs::File::open(path)?)).map_err(|e| bad(&e.to_string()))?;
            z.by_name(marker).map_err(|_| bad(&format!("missing {marker}")))?;
        }
        _ => {}
    }
    Ok(())
}
