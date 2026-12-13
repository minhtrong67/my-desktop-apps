#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
use std::{env, fs, io::{BufRead, BufReader}, path::{Path, PathBuf}, process::{Command, Stdio}};
use std::sync::atomic::{AtomicBool, Ordering};
use tauri::Emitter;

static CANCEL: AtomicBool = AtomicBool::new(false);

fn find(name: &str) -> Option<PathBuf> {
    let file = if cfg!(windows) { format!("{name}.exe") } else { name.to_string() };
    let mut dirs: Vec<PathBuf> = env::var_os("PATH").map(|p| env::split_paths(&p).collect()).unwrap_or_default();
    if name == "soffice" {
        dirs.push("C:\\Program Files\\LibreOffice\\program".into());
        dirs.push("/Applications/LibreOffice.app/Contents/MacOS".into());
    }
    if let Some(local) = env::var_os("LOCALAPPDATA") {
        dirs.push(PathBuf::from(local).join("Microsoft/WinGet/Links"));
    }
    dirs.into_iter().map(|d| d.join(&file)).find(|p| p.is_file())
}

fn tool(name: &str) -> Result<Command, String> {
    #[allow(unused_mut)]
    let mut c = Command::new(find(name).ok_or(format!("MISSING:{name}"))?);
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        c.creation_flags(0x08000000); // no console window
    }
    Ok(c)
}

fn run(mut c: Command) -> Result<(), String> {
    let o = c.output().map_err(|e| e.to_string())?;
    if o.status.success() { return Ok(()); }
    let err = String::from_utf8_lossy(&o.stderr);
    let mut tail: Vec<&str> = err.lines().rev().take(3).collect();
    tail.reverse();
    Err(tail.join("\n"))
}

fn seconds(t: &str) -> f64 {
    t.split(':').fold(0.0, |a, v| a * 60.0 + v.trim().parse::<f64>().unwrap_or(0.0))
}

fn ffmpeg(app: &tauri::AppHandle, src: &Path, args: &[&str], out: &Path) -> Result<(), String> {
    let mut c = tool("ffmpeg")?;
    c.args(["-nostdin", "-y", "-nostats", "-progress", "pipe:2", "-i"]).arg(src).args(args).arg(out);
    let mut child = c.stdout(Stdio::null()).stderr(Stdio::piped()).spawn().map_err(|e| e.to_string())?;
    let (mut total, mut tail) = (0.0, String::new());
    for chunk in BufReader::new(child.stderr.take().ok_or("no output")?).split(b'\n') {
        if CANCEL.load(Ordering::SeqCst) {
            let _ = child.kill();
            break;
        }
        let Ok(chunk) = chunk else { break };
        let line = String::from_utf8_lossy(&chunk);
        if let Some(d) = line.trim().strip_prefix("Duration: ") {
            total = seconds(d.split(',').next().unwrap_or(""));
        } else if let Some(us) = line.strip_prefix("out_time_us=") {
            if let (Ok(us), true) = (us.trim().parse::<f64>(), total > 0.0) {
                let _ = app.emit("progress", (us / 1e4 / total).clamp(0.0, 99.0) as u8);
            }
        } else if line.contains("rror") {
            tail = line.trim().to_string();
        }
    }
    let status = child.wait().map_err(|e| e.to_string())?;
    if CANCEL.load(Ordering::SeqCst) { return Err("CANCELLED".into()); }
    if status.success() { Ok(()) } else { Err(tail) }
}

/// Fastest option first: copy streams, then GPU encoders, then CPU.
fn media(app: &tauri::AppHandle, src: &Path, ext: &str, t: &str, out: &Path) -> Result<(), String> {
    let mut plans: Vec<Vec<&str>> = Vec::new();
    match t {
        "mp4" | "mkv" | "mov" => {
            if ["mp4", "mkv", "mov"].contains(&ext) { plans.push(vec!["-c", "copy"]); }
            for v in [
                &["h264_nvenc", "-cq", "23", "-b:v", "0"][..],
                &["h264_qsv", "-global_quality", "23"],
                &["h264_amf", "-rc", "cqp", "-qp_i", "23", "-qp_p", "23"],
                &["libx264", "-preset", "veryfast", "-crf", "23"],
            ] {
                let mut p = vec!["-pix_fmt", "yuv420p", "-c:a", "aac", "-c:v"];
                p.extend_from_slice(v);
                plans.push(p);
            }
        }
        "webm" => plans.push(vec!["-c:v", "libvpx-vp9", "-deadline", "realtime", "-cpu-used", "8", "-row-mt", "1", "-crf", "32", "-b:v", "0", "-c:a", "libopus"]),
        "gif" => plans.push(vec!["-vf", "fps=12,scale=480:-1"]),
        "avi" => plans.push(vec![]),
        _ => plans.push(vec!["-vn"]),
    }
    let mut last = String::new();
    for p in plans {
        match ffmpeg(app, src, &p, out) {
            Ok(()) => return Ok(()),
            Err(e) => {
                let _ = fs::remove_file(out);
                if e == "CANCELLED" || e.starts_with("MISSING:") { return Err(e); }
                last = e;
            }
        }
    }
    Err(last)
}

#[tauri::command]
fn reset() {
    CANCEL.store(false, Ordering::SeqCst);
}

#[tauri::command]
fn cancel() {
    CANCEL.store(true, Ordering::SeqCst);
}

#[tauri::command(async)]
fn install(name: String) -> Result<(), String> {
    let id = match name.as_str() {
        "ffmpeg" => "Gyan.FFmpeg",
        "soffice" => "TheDocumentFoundation.LibreOffice",
        "pdftoppm" | "pdftotext" => "oschwartz10612.Poppler",
        _ => return Err("Unknown tool".into()),
    };
    let mut c = Command::new("winget"); // app alias: resolved by Windows, not find()
    c.args(["install", "-e", "--id", id, "--accept-package-agreements", "--accept-source-agreements"]);
    run(c)
}

#[tauri::command]
fn reveal(path: String) {
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        let _ = Command::new("explorer").raw_arg(format!("/select,\"{}\"", path.replace('/', "\\"))).spawn();
    }
    #[cfg(not(windows))]
    let _ = path;
}

/// Never overwrite an existing file.
fn unique(dir: &Path, stem: &str, ext: &str) -> PathBuf {
    let dot = if ext.is_empty() { String::new() } else { format!(".{ext}") };
    let mut p = dir.join(format!("{stem}{dot}"));
    let mut i = 1;
    while p.exists() {
        p = dir.join(format!("{stem} ({i}){dot}"));
        i += 1;
    }
    p
}

fn office(input: &Path, target: &str, out: &Path, from_pdf: bool) -> Result<(), String> {
    // Private temp dir + profile, so an open LibreOffice window does not block the job
    let tmp = env::temp_dir().join(format!("fluent-converter-{}", std::process::id()));
    fs::create_dir_all(&tmp).map_err(|e| e.to_string())?;
    let profile = tmp.join("profile").to_string_lossy().replace('\\', "/").replace(' ', "%20");
    let mut c = tool("soffice")?;
    c.arg(format!("-env:UserInstallation=file:///{}", profile.trim_start_matches('/'))).arg("--headless");
    if from_pdf { c.arg("--infilter=writer_pdf_import"); }
    if input.extension().is_some_and(|e| e.eq_ignore_ascii_case("csv")) { c.arg("--infilter=CSV:44,34,76"); } // UTF-8
    c.args(["--convert-to", target, "--outdir"]).arg(&tmp).arg(input);
    run(c)?;
    let mut name = input.file_stem().unwrap_or_default().to_os_string();
    name.push(format!(".{target}"));
    let made = tmp.join(name);
    fs::copy(&made, out).map_err(|_| "LibreOffice could not convert this file".to_string())?;
    let _ = fs::remove_file(made);
    Ok(())
}

fn picture(input: &Path, target: &str, out: &Path, quality: u8) -> Result<(), String> {
    let mut img = image::open(input).map_err(|e| e.to_string())?;
    let file = fs::File::create(out).map_err(|e| e.to_string())?;
    let mut w = std::io::BufWriter::new(file);
    let res = match target {
        "jpg" => {
            // JPEG has no alpha: blend onto white
            let mut rgba = img.to_rgba8();
            for p in rgba.pixels_mut() {
                let a = p[3] as u32;
                for i in 0..3 { p[i] = ((p[i] as u32 * a + 255 * (255 - a)) / 255) as u8; }
            }
            let rgb = image::DynamicImage::ImageRgba8(rgba).to_rgb8();
            rgb.write_with_encoder(image::codecs::jpeg::JpegEncoder::new_with_quality(&mut w, quality))
        }
        _ => {
            if target == "ico" && (img.width() > 256 || img.height() > 256) { img = img.thumbnail(256, 256); }
            let format = image::ImageFormat::from_extension(target).ok_or("Unsupported format")?;
            image::DynamicImage::ImageRgba8(img.to_rgba8()).write_to(&mut w, format)
        }
    };
    res.map_err(|e| e.to_string())
}

#[tauri::command(async)]
fn convert(app: tauri::AppHandle, input: String, target: String, out_dir: Option<String>, quality: u8) -> Result<String, String> {
    let src = PathBuf::from(&input);
    let ext = src.extension().and_then(|e| e.to_str()).unwrap_or("").to_lowercase();
    let stem = src.file_stem().and_then(|e| e.to_str()).unwrap_or("file").to_string();
    let dir = out_dir.map(PathBuf::from).unwrap_or_else(|| src.parent().unwrap_or(Path::new(".")).to_path_buf());
    let out = unique(&dir, &stem, &target);
    let t = target.as_str();
    let is_image = ["png", "jpg", "jpeg", "webp", "bmp", "gif", "tif", "tiff", "ico"].contains(&ext.as_str());
    let is_media = ["mp4", "mkv", "mov", "avi", "webm", "mp3", "wav", "flac", "m4a", "aac", "ogg"].contains(&ext.as_str());

    if is_image && t != "pdf" {
        picture(&src, t, &out, quality).inspect_err(|_| { let _ = fs::remove_file(&out); })?;
    } else if is_media {
        media(&app, &src, &ext, t, &out)?;
    } else if ext == "pdf" && (t == "png" || t == "jpg") {
        let folder = unique(&dir, &stem, "");
        let mut c = tool("pdftoppm")?;
        c.args(["-r", "150", if t == "png" { "-png" } else { "-jpeg" }]).arg(&src).arg(folder.join("page"));
        fs::create_dir_all(&folder).map_err(|e| e.to_string())?;
        run(c)?;
        return Ok(folder.display().to_string());
    } else if ext == "pdf" && t == "txt" {
        let mut c = tool("pdftotext")?;
        c.args(["-layout", "-enc", "UTF-8"]).arg(&src).arg(&out);
        run(c)?;
    } else {
        office(&src, t, &out, ext == "pdf")?;
    }
    Ok(out.display().to_string())
}

/// Windows accent colour, stored as 0xAABBGGRR
#[tauri::command(async)]
fn accent() -> Option<String> {
    let mut c = tool("reg").ok()?;
    c.args(["query", r"HKCU\Software\Microsoft\Windows\DWM", "/v", "AccentColor"]);
    let out = String::from_utf8(c.output().ok()?.stdout).ok()?;
    let v = u32::from_str_radix(out.split_whitespace().last()?.strip_prefix("0x")?, 16).ok()?;
    Some(format!("#{:02x}{:02x}{:02x}", v & 255, (v >> 8) & 255, (v >> 16) & 255))
}

/// Windows blocks drag and drop from Explorer into an elevated process (fltmc only succeeds when elevated)
#[tauri::command(async)]
fn elevated() -> bool {
    cfg!(windows) && tool("fltmc").and_then(run).is_ok()
}

#[tauri::command(async)]
fn tools() -> Vec<(&'static str, bool)> {
    ["ffmpeg", "soffice", "pdftoppm"].map(|n| (n, find(n).is_some())).to_vec()
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![convert, tools, accent, elevated, cancel, reset, install, reveal])
        .run(tauri::generate_context!())
        .expect("error while running Fluent Converter");
}
