use super::{ext_of, Job, Reporter};
use crate::error::{cv, AppError, Result};
use crate::models::{Category, Options};
use serde::Serialize;
use std::ffi::OsString;
use std::path::{Path, PathBuf};
use std::process::Stdio;
use tokio::io::{AsyncBufReadExt, BufReader};
use tokio::process::Command;

pub const VIDEO_IN: &[&str] = &["mp4", "mkv", "mov", "avi", "webm", "wmv", "flv", "mpg", "mpeg", "3gp", "m4v", "ts", "gif"];
pub const VIDEO_OUT: &[&str] = &["mp4", "mkv", "mov", "avi", "webm", "wmv", "flv", "mpeg", "3gp", "gif"];
pub const AUDIO_IN: &[&str] = &["mp3", "wav", "flac", "aac", "m4a", "ogg", "oga", "opus", "wma", "aiff", "aif"];
pub const AUDIO_OUT: &[&str] = &["mp3", "wav", "flac", "aac", "m4a", "ogg", "opus", "wma", "aiff"];

#[derive(Serialize, Clone, Debug, Default)]
#[serde(rename_all = "camelCase")]
pub struct FfStatus {
    pub found: bool,
    pub path: Option<String>,
    pub version: Option<String>,
    pub encoders: Vec<String>,
}

fn command(p: &Path) -> Command {
    let mut c = Command::new(p);
    c.stdin(Stdio::null()).kill_on_drop(true);
    #[cfg(windows)]
    c.creation_flags(0x0800_0000); // CREATE_NO_WINDOW
    c
}

pub fn find_ffmpeg(custom: Option<&str>, resource_dir: Option<&Path>, managed_dir: Option<&Path>) -> Option<PathBuf> {
    let exe = if cfg!(windows) { "ffmpeg.exe" } else { "ffmpeg" };
    if let Some(c) = custom.filter(|c| !c.trim().is_empty()) {
        let p = PathBuf::from(c);
        let p = if p.is_dir() { p.join(exe) } else { p };
        return p.is_file().then_some(p);
    }
    let mut candidates: Vec<PathBuf> = vec![];
    if let Some(m) = managed_dir {
        candidates.push(m.join(exe));
    }
    if let Some(r) = resource_dir {
        candidates.push(r.join("resources").join("ffmpeg").join(exe));
        candidates.push(r.join("ffmpeg").join(exe));
    }
    if let Ok(me) = std::env::current_exe() {
        if let Some(d) = me.parent() {
            candidates.push(d.join(exe));
            candidates.push(d.join("resources").join("ffmpeg").join(exe));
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

fn ffprobe_path(ffmpeg: &Path) -> PathBuf {
    let name = if cfg!(windows) { "ffprobe.exe" } else { "ffprobe" };
    let sibling = ffmpeg.with_file_name(name);
    if sibling.is_file() {
        return sibling;
    }
    // fall back to ffprobe from PATH
    if let Some(path) = std::env::var_os("PATH") {
        for dir in std::env::split_paths(&path) {
            let p = dir.join(name);
            if p.is_file() {
                return p;
            }
        }
    }
    sibling
}

pub async fn status(ffmpeg: Option<PathBuf>) -> FfStatus {
    let Some(p) = ffmpeg else { return FfStatus::default() };
    let version = command(&p)
        .arg("-version")
        .output()
        .await
        .ok()
        .and_then(|o| String::from_utf8_lossy(&o.stdout).lines().next().map(|s| s.to_string()));
    if version.is_none() {
        return FfStatus::default();
    }
    let encoders = command(&p)
        .args(["-hide_banner", "-encoders"])
        .output()
        .await
        .map(|o| {
            String::from_utf8_lossy(&o.stdout)
                .lines()
                .filter(|l| l.starts_with(' ') && l.trim_start().starts_with(['V', 'A']))
                .filter_map(|l| l.split_whitespace().nth(1).map(|s| s.to_string()))
                .collect()
        })
        .unwrap_or_default();
    FfStatus { found: true, path: Some(p.to_string_lossy().to_string()), version, encoders }
}

pub async fn probe(ffmpeg: &Path, file: &Path) -> Result<serde_json::Value> {
    let probe = ffprobe_path(ffmpeg);
    if !probe.is_file() {
        return Err(AppError::MissingTool("ffprobe was not found next to ffmpeg".into()));
    }
    let out = command(&probe)
        .args(["-v", "error", "-print_format", "json", "-show_format", "-show_streams"])
        .arg(file)
        .output()
        .await?;
    if !out.status.success() {
        return Err(AppError::Convert(String::from_utf8_lossy(&out.stderr).trim().to_string()));
    }
    serde_json::from_slice(&out.stdout).map_err(cv)
}

async fn duration_of(ffmpeg: &Path, file: &Path) -> Option<f64> {
    probe(ffmpeg, file)
        .await
        .ok()?
        .pointer("/format/duration")?
        .as_str()?
        .parse::<f64>()
        .ok()
}

fn has(encoders: &[String], name: &str) -> bool {
    encoders.iter().any(|e| e == name)
}

fn osv<S: Into<OsString>>(v: S) -> OsString {
    v.into()
}

struct Plan {
    args: Vec<OsString>,
}

fn rotate_filter(rot: u16) -> Option<&'static str> {
    match rot % 360 {
        90 => Some("transpose=1"),
        180 => Some("transpose=1,transpose=1"),
        270 => Some("transpose=2"),
        _ => None,
    }
}

fn trim_args(o: &Options, a: &mut Vec<OsString>) {
    if let Some(s) = o.start.filter(|s| *s > 0.0) {
        a.push(osv("-ss"));
        a.push(osv(format!("{s:.3}")));
    }
    if let Some(e) = o.end.filter(|e| *e > 0.0) {
        let len = e - o.start.unwrap_or(0.0);
        if len > 0.0 {
            a.push(osv("-t"));
            a.push(osv(format!("{len:.3}")));
        }
    }
}

fn plan_video(job: &Job, encoders: &[String]) -> Result<Plan> {
    let o = &job.options;
    let t = job.target.as_str();
    let mut a: Vec<OsString> = vec![];
    trim_args(o, &mut a);
    a.push(osv("-i"));
    a.push(job.source.clone().into_os_string());
    let mut vf: Vec<String> = vec![];
    if let Some(r) = rotate_filter(o.rotate) {
        vf.push(r.into());
    }
    if t == "gif" {
        let fps = o.fps.filter(|f| *f > 0.0).unwrap_or(12.0);
        vf.push(format!("fps={fps}"));
        if let Some(h) = o.height.filter(|h| *h > 0) {
            vf.push(format!("scale=-2:{h}:flags=lanczos"));
        }
        let chain = format!("{},split[s0][s1];[s0]palettegen[p];[s1][p]paletteuse", vf.join(","));
        a.extend(["-an", "-filter_complex"].map(osv));
        a.push(osv(chain));
        a.extend(["-loop", "0"].map(osv));
        a.push(job.out.clone().into_os_string());
        return Ok(Plan { args: a });
    }
    if let Some(h) = o.height.filter(|h| *h > 0) {
        vf.push(format!("scale=-2:{h}"));
    }
    if !vf.is_empty() {
        a.push(osv("-vf"));
        a.push(osv(vf.join(",")));
    }
    if let Some(f) = o.fps.filter(|f| *f > 0.0) {
        a.push(osv("-r"));
        a.push(osv(format!("{f}")));
    }
    // stream selection: first video stream + chosen audio track (optional)
    a.extend(["-map", "0:v:0"].map(osv));
    a.push(osv("-map"));
    a.push(osv(format!("0:a:{}?", o.audio_track.unwrap_or(0))));
    let crf = o.crf.unwrap_or(23).min(51);
    let codec = o.video_codec.clone().unwrap_or_default();
    let default_codec = if t == "webm" { "vp9" } else { "h264" };
    let codec = if codec.is_empty() || codec == "auto" { default_codec.to_string() } else { codec };
    let (vcodec, acodec): (&str, &str) = match t {
        "wmv" => ("wmv2", "wmav2"),
        "mpeg" => ("mpeg2video", "mp2"),
        "flv" => ("flv", "mp3"),
        "webm" => match codec.as_str() {
            "vp8" => ("libvpx", "libopus"),
            "av1" => (if has(encoders, "libsvtav1") { "libsvtav1" } else { "libaom-av1" }, "libopus"),
            "vp9" => ("libvpx-vp9", "libopus"),
            other => return Err(AppError::Invalid(format!("WebM does not support the {other} codec"))),
        },
        "mp4" | "mkv" | "mov" | "avi" | "3gp" => match codec.as_str() {
            "h264" => ("libx264", "aac"),
            "h265" => ("libx265", "aac"),
            "vp9" if t == "mkv" || t == "mp4" => ("libvpx-vp9", "aac"),
            "av1" if t == "mkv" || t == "mp4" => (if has(encoders, "libsvtav1") { "libsvtav1" } else { "libaom-av1" }, "aac"),
            other => return Err(AppError::Invalid(format!("{t} does not support the {other} codec in this app"))),
        },
        other => return Err(AppError::Unsupported(format!("Unsupported video output .{other}"))),
    };
    if !has(encoders, vcodec) {
        return Err(AppError::MissingTool(format!("This FFmpeg build has no {vcodec} encoder")));
    }
    a.push(osv("-c:v"));
    a.push(osv(vcodec));
    match vcodec {
        "libx264" | "libx265" => {
            a.extend(["-preset", "medium", "-crf"].map(osv));
            a.push(osv(crf.to_string()));
            a.extend(["-pix_fmt", "yuv420p"].map(osv));
            if vcodec == "libx265" && (t == "mp4" || t == "mov") {
                a.extend(["-tag:v", "hvc1"].map(osv));
            }
        }
        "libvpx-vp9" => {
            a.extend(["-b:v", "0", "-crf"].map(osv));
            a.push(osv(crf.to_string()));
            a.extend(["-row-mt", "1"].map(osv));
        }
        "libvpx" => {
            a.extend(["-b:v", "2M", "-crf"].map(osv));
            a.push(osv(crf.min(63).to_string()));
        }
        "libsvtav1" => {
            a.push(osv("-crf"));
            a.push(osv(crf.to_string()));
        }
        "libaom-av1" => {
            a.extend(["-b:v", "0", "-cpu-used", "6", "-crf"].map(osv));
            a.push(osv(crf.to_string()));
        }
        "wmv2" | "mpeg2video" | "flv" => {
            a.extend(["-q:v", "4"].map(osv));
        }
        _ => {}
    }
    if !has(encoders, acodec) {
        return Err(AppError::MissingTool(format!("This FFmpeg build has no {acodec} encoder")));
    }
    a.push(osv("-c:a"));
    a.push(osv(acodec));
    if let Some(b) = o.audio_bitrate.filter(|b| *b > 0) {
        a.push(osv("-b:a"));
        a.push(osv(format!("{b}k")));
    }
    if t == "mp4" || t == "mov" {
        a.extend(["-movflags", "+faststart"].map(osv));
    }
    a.push(job.out.clone().into_os_string());
    Ok(Plan { args: a })
}

fn plan_audio(job: &Job, encoders: &[String]) -> Result<Plan> {
    let o = &job.options;
    let t = job.target.as_str();
    let mut a: Vec<OsString> = vec![];
    trim_args(o, &mut a);
    a.push(osv("-i"));
    a.push(job.source.clone().into_os_string());
    a.push(osv("-vn"));
    a.push(osv("-map"));
    a.push(osv(format!("0:a:{}", o.audio_track.unwrap_or(0))));
    let (codec, lossy) = match t {
        "mp3" => ("libmp3lame", true),
        "wav" => ("pcm_s16le", false),
        "flac" => ("flac", false),
        "aac" | "m4a" => ("aac", true),
        "ogg" => ("libvorbis", true),
        "opus" => ("libopus", true),
        "wma" => ("wmav2", true),
        "aiff" => ("pcm_s16be", false),
        other => return Err(AppError::Unsupported(format!("Unsupported audio output .{other}"))),
    };
    if !has(encoders, codec) {
        return Err(AppError::MissingTool(format!("This FFmpeg build has no {codec} encoder")));
    }
    a.push(osv("-c:a"));
    a.push(osv(codec));
    if lossy {
        a.push(osv("-b:a"));
        a.push(osv(format!("{}k", o.audio_bitrate.filter(|b| *b > 0).unwrap_or(192))));
    }
    if let Some(sr) = o.sample_rate.filter(|s| *s > 0) {
        a.push(osv("-ar"));
        a.push(osv(sr.to_string()));
    }
    if let Some(ch) = o.channels.filter(|c| *c > 0) {
        a.push(osv("-ac"));
        a.push(osv(ch.to_string()));
    }
    if o.normalize {
        a.push(osv("-af"));
        a.push(osv("loudnorm=I=-16:TP=-1.5:LRA=11"));
    }
    if t == "aac" {
        a.extend(["-f", "adts"].map(osv));
    }
    a.push(job.out.clone().into_os_string());
    Ok(Plan { args: a })
}

pub async fn convert(category: Category, job: &Job, rep: &Reporter) -> Result<()> {
    let src_ext = ext_of(&job.source);
    let (ins, outs) = if category == Category::Video { (VIDEO_IN, VIDEO_OUT) } else { (AUDIO_IN, AUDIO_OUT) };
    let in_ok = ins.contains(&src_ext.as_str()) || (category == Category::Audio && VIDEO_IN.contains(&src_ext.as_str()));
    if !in_ok {
        return Err(AppError::Unsupported(format!("Reading .{src_ext} is not supported")));
    }
    if !outs.contains(&job.target.as_str()) {
        return Err(AppError::Unsupported(format!("Writing .{} is not supported", job.target)));
    }
    let ff = job
        .ffmpeg
        .clone()
        .ok_or_else(|| AppError::MissingTool("FFmpeg was not found. Set its location in Settings → Advanced.".into()))?;
    rep.report(2.0, "Preparing");
    let st = status(Some(ff.clone())).await;
    if !st.found {
        return Err(AppError::MissingTool("FFmpeg could not be started".into()));
    }
    let plan = if category == Category::Video { plan_video(job, &st.encoders)? } else { plan_audio(job, &st.encoders)? };
    rep.check()?;
    let total = duration_of(&ff, &job.source).await.map(|d| {
        let start = job.options.start.unwrap_or(0.0);
        let end = job.options.end.filter(|e| *e > start).unwrap_or(d);
        (end.min(d) - start).max(0.1)
    });

    let mut cmd = command(&ff);
    cmd.args(["-hide_banner", "-nostdin", "-y", "-loglevel", "error", "-nostats", "-progress", "pipe:1"])
        .args(&plan.args)
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());
    let mut child = cmd.spawn()?;
    let stdout = child.stdout.take().ok_or_else(|| AppError::Convert("no ffmpeg output".into()))?;
    let stderr = child.stderr.take();
    let err_task = tokio::spawn(async move {
        let mut tail: Vec<String> = vec![];
        if let Some(e) = stderr {
            let mut lines = BufReader::new(e).lines();
            while let Ok(Some(l)) = lines.next_line().await {
                tail.push(l);
                if tail.len() > 8 {
                    tail.remove(0);
                }
            }
        }
        tail.join("\n")
    });

    if total.is_none() {
        rep.report(-1.0, "Converting");
    }
    let mut lines = BufReader::new(stdout).lines();
    loop {
        tokio::select! {
            _ = rep.cancelled() => {
                let _ = child.kill().await;
                return Err(AppError::Cancelled);
            }
            line = lines.next_line() => {
                match line? {
                    Some(l) => {
                        if let (Some(v), Some(t)) = (l.strip_prefix("out_time_us=").or_else(|| l.strip_prefix("out_time_ms=")), total) {
                            if let Ok(us) = v.trim().parse::<f64>() {
                                rep.report(((us / 1_000_000.0 / t) * 100.0).clamp(0.0, 99.0) as f32, "Converting");
                            }
                        }
                    }
                    None => break,
                }
            }
        }
    }
    let status = child.wait().await?;
    let err = err_task.await.unwrap_or_default();
    if !status.success() {
        return Err(AppError::Convert(if err.trim().is_empty() { format!("FFmpeg exited with {status}") } else { err }));
    }
    rep.report(100.0, "Done");
    Ok(())
}

/// Verify the produced media file with ffprobe (readable container with at least one stream).
pub async fn verify(ffmpeg: &Path, out: &Path) -> Result<()> {
    let v = probe(ffmpeg, out)
        .await
        .map_err(|e| AppError::Convert(format!("Output verification failed: {e}")))?;
    let n = v.get("streams").and_then(|s| s.as_array()).map(|a| a.len()).unwrap_or(0);
    if n == 0 {
        return Err(AppError::Convert("Output verification failed: no streams in the output file".into()));
    }
    Ok(())
}
