//! File inspection and file utilities (metadata, hashes, folder size, duplicates).
use crate::convert::{data, ext_of, image, media, office};
use crate::error::{cv, AppError, Result};
use crate::models::*;
use serde::Serialize;
use sha1::Sha1;
use sha2::{Digest, Sha256, Sha512};
use std::collections::HashMap;
use std::io::Read;
use std::path::{Path, PathBuf};

const MAX_EXPANDED: usize = 5000;

fn supported(category: Category, p: &Path) -> (bool, Option<String>) {
    let ext = ext_of(p);
    let ok = match category {
        Category::Image => image::INPUTS.contains(&ext.as_str()),
        Category::Data => data::INPUTS.contains(&ext.as_str()),
        Category::Video => media::VIDEO_IN.contains(&ext.as_str()),
        Category::Audio => media::AUDIO_IN.contains(&ext.as_str()) || media::VIDEO_IN.contains(&ext.as_str()),
        Category::Document => office::INPUTS.contains(&ext.as_str()),
    };
    if ok {
        (true, None)
    } else if ext.is_empty() {
        (false, Some("Unknown file type".into()))
    } else {
        (false, Some(format!("Unsupported format .{ext}")))
    }
}

fn expand(p: &Path, out: &mut Vec<PathBuf>) {
    if out.len() >= MAX_EXPANDED {
        return;
    }
    match std::fs::symlink_metadata(p) {
        Ok(m) if m.file_type().is_symlink() => {}
        Ok(m) if m.is_dir() => {
            if let Ok(rd) = std::fs::read_dir(p) {
                let mut entries: Vec<_> = rd.flatten().map(|e| e.path()).collect();
                entries.sort();
                for e in entries {
                    expand(&e, out);
                }
            }
        }
        Ok(_) => out.push(p.to_path_buf()),
        Err(_) => {}
    }
}

pub fn inspect(paths: Vec<String>, category: Category) -> Vec<FileInfo> {
    let mut files: Vec<PathBuf> = vec![];
    for p in paths {
        let p = PathBuf::from(p);
        if p.is_dir() {
            expand(&p, &mut files);
        } else if p.exists() {
            files.push(p);
        }
    }
    files
        .into_iter()
        .filter_map(|p| {
            let meta = std::fs::metadata(&p).ok()?;
            let is_dir = meta.is_dir();
            let (ok, reason) = if is_dir { (true, None) } else { supported(category, &p) };
            let mut detail = None;
            if ok && category == Category::Image && meta.len() < 300_000_000 {
                detail = ::image::ImageReader::open(&p)
                    .ok()
                    .and_then(|r| r.with_guessed_format().ok())
                    .and_then(|r| r.into_dimensions().ok())
                    .map(|(w, h)| format!("{w}×{h}"));
            }
            Some(FileInfo {
                path: p.to_string_lossy().to_string(),
                name: p.file_name().map(|s| s.to_string_lossy().to_string()).unwrap_or_default(),
                ext: ext_of(&p),
                size: if is_dir { 0 } else { meta.len() },
                is_dir,
                supported: ok,
                reason,
                detail,
            })
        })
        .collect()
}

fn item(k: &str, v: impl Into<String>) -> MetaItem {
    MetaItem { key: k.into(), value: v.into() }
}

pub async fn metadata(path: &Path, ffmpeg: Option<PathBuf>) -> Result<Vec<MetaItem>> {
    let meta = std::fs::metadata(path)?;
    let mut out = vec![
        item("Name", path.file_name().map(|s| s.to_string_lossy().to_string()).unwrap_or_default()),
        item("Location", path.parent().map(|p| p.to_string_lossy().to_string()).unwrap_or_default()),
        item("Size", format!("{} bytes", meta.len())),
    ];
    if let Ok(t) = meta.modified() {
        if let Ok(d) = t.duration_since(std::time::UNIX_EPOCH) {
            out.push(item("Modified (unix seconds)", d.as_secs().to_string()));
        }
    }
    let ext = ext_of(path);
    out.push(item("Extension", if ext.is_empty() { "(none)".into() } else { ext.clone() }));
    if let Some(kind) = sniff(path) {
        out.push(item("Detected type", kind));
    }
    if image::INPUTS.contains(&ext.as_str()) {
        let p = path.to_path_buf();
        let extra = tokio::task::spawn_blocking(move || -> Vec<MetaItem> {
            let mut v = vec![];
            if let Ok((w, h)) = ::image::ImageReader::open(&p)
                .and_then(|r| r.with_guessed_format())
                .map_err(cv)
                .and_then(|r| r.into_dimensions().map_err(cv))
            {
                v.push(item("Dimensions", format!("{w} × {h} px")));
            }
            if let Ok(f) = std::fs::File::open(&p) {
                if let Ok(ex) = exif::Reader::new().read_from_container(&mut std::io::BufReader::new(f)) {
                    for field in ex.fields().take(60) {
                        v.push(item(&format!("EXIF · {}", field.tag), field.display_value().with_unit(&ex).to_string()));
                    }
                }
            }
            v
        })
        .await
        .map_err(cv)?;
        out.extend(extra);
    } else if media::VIDEO_IN.contains(&ext.as_str()) || media::AUDIO_IN.contains(&ext.as_str()) {
        if let Some(ff) = ffmpeg {
            if let Ok(v) = media::probe(&ff, path).await {
                if let Some(d) = v.pointer("/format/duration").and_then(|d| d.as_str()) {
                    out.push(item("Duration", format!("{d} s")));
                }
                if let Some(b) = v.pointer("/format/bit_rate").and_then(|d| d.as_str()) {
                    out.push(item("Bit rate", format!("{b} bit/s")));
                }
                if let Some(n) = v.pointer("/format/format_long_name").and_then(|d| d.as_str()) {
                    out.push(item("Container", n));
                }
                for (i, s) in v.get("streams").and_then(|s| s.as_array()).into_iter().flatten().enumerate() {
                    let g = |k: &str| s.get(k).map(|x| x.as_str().map(|s| s.to_string()).unwrap_or_else(|| x.to_string())).unwrap_or_default();
                    let kind = g("codec_type");
                    let desc = if kind == "video" {
                        format!("{} {}×{} {}", g("codec_name"), g("width"), g("height"), g("avg_frame_rate"))
                    } else {
                        format!("{} {} Hz, {} ch", g("codec_name"), g("sample_rate"), g("channels"))
                    };
                    out.push(item(&format!("Stream {i} ({kind})"), desc.trim().to_string()));
                }
            }
        }
    }
    Ok(out)
}

fn sniff(path: &Path) -> Option<String> {
    let mut f = std::fs::File::open(path).ok()?;
    let mut b = [0u8; 16];
    let n = f.read(&mut b).ok()?;
    let b = &b[..n];
    let t = if b.starts_with(&[0x89, b'P', b'N', b'G']) { "PNG image" }
        else if b.starts_with(&[0xFF, 0xD8, 0xFF]) { "JPEG image" }
        else if b.starts_with(b"GIF8") { "GIF image" }
        else if b.starts_with(b"BM") { "BMP image" }
        else if b.len() >= 12 && &b[0..4] == b"RIFF" && &b[8..12] == b"WEBP" { "WebP image" }
        else if b.len() >= 12 && &b[0..4] == b"RIFF" && &b[8..12] == b"WAVE" { "WAV audio" }
        else if b.starts_with(b"%PDF") { "PDF document" }
        else if b.starts_with(b"PK\x03\x04") { "ZIP container (zip, docx, xlsx, jar...)" }
        else if b.starts_with(&[0x1F, 0x8B]) { "GZIP data" }
        else if b.starts_with(b"7z\xBC\xAF") { "7-Zip archive" }
        else if b.starts_with(b"Rar!") { "RAR archive" }
        else if b.len() >= 8 && &b[4..8] == b"ftyp" { "ISO base media (mp4, m4a, mov, heic...)" }
        else if b.starts_with(&[0x1A, 0x45, 0xDF, 0xA3]) { "Matroska / WebM" }
        else if b.starts_with(b"ID3") { "MP3 audio (ID3)" }
        else if b.starts_with(b"fLaC") { "FLAC audio" }
        else if b.starts_with(b"OggS") { "Ogg container" }
        else if b.starts_with(&[0x00, 0x01, 0x00, 0x00]) || b.starts_with(b"OTTO") { "OpenType / TrueType font" }
        else if b.starts_with(b"wOFF") || b.starts_with(b"wOF2") { "WOFF font" }
        else { return None };
    Some(t.into())
}

pub fn hash_file(path: &Path, algo: &str) -> Result<String> {
    enum H { S1(Sha1), S256(Sha256), S512(Sha512) }
    let mut h = match algo {
        "sha1" => H::S1(Sha1::new()),
        "sha256" => H::S256(Sha256::new()),
        "sha512" => H::S512(Sha512::new()),
        other => return Err(AppError::Unsupported(format!("Unknown hash algorithm {other}"))),
    };
    let mut f = std::fs::File::open(path)?;
    let mut buf = vec![0u8; 1 << 20];
    loop {
        let n = f.read(&mut buf)?;
        if n == 0 {
            break;
        }
        match &mut h {
            H::S1(x) => x.update(&buf[..n]),
            H::S256(x) => x.update(&buf[..n]),
            H::S512(x) => x.update(&buf[..n]),
        }
    }
    let bytes = match h {
        H::S1(x) => x.finalize().to_vec(),
        H::S256(x) => x.finalize().to_vec(),
        H::S512(x) => x.finalize().to_vec(),
    };
    Ok(bytes.iter().map(|b| format!("{b:02x}")).collect())
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DirSize {
    pub files: u64,
    pub folders: u64,
    pub bytes: u64,
}

pub fn dir_size(path: &Path) -> Result<DirSize> {
    let mut r = DirSize { files: 0, folders: 0, bytes: 0 };
    fn walk(p: &Path, r: &mut DirSize) {
        let Ok(rd) = std::fs::read_dir(p) else { return };
        for e in rd.flatten() {
            let Ok(m) = std::fs::symlink_metadata(e.path()) else { continue };
            if m.file_type().is_symlink() {
                continue;
            }
            if m.is_dir() {
                r.folders += 1;
                walk(&e.path(), r);
            } else {
                r.files += 1;
                r.bytes += m.len();
            }
        }
    }
    let m = std::fs::metadata(path)?;
    if m.is_dir() {
        walk(path, &mut r);
    } else {
        r.files = 1;
        r.bytes = m.len();
    }
    Ok(r)
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DupGroup {
    pub size: u64,
    pub hash: String,
    pub files: Vec<String>,
}

pub fn find_duplicates(root: &Path) -> Result<Vec<DupGroup>> {
    let mut all = vec![];
    expand(root, &mut all);
    let mut by_size: HashMap<u64, Vec<PathBuf>> = HashMap::new();
    for p in all {
        if let Ok(m) = std::fs::metadata(&p) {
            if m.len() > 0 {
                by_size.entry(m.len()).or_default().push(p);
            }
        }
    }
    let mut groups = vec![];
    for (size, list) in by_size.into_iter().filter(|(_, l)| l.len() > 1) {
        let mut by_hash: HashMap<String, Vec<String>> = HashMap::new();
        for p in list {
            if let Ok(h) = hash_file(&p, "sha256") {
                by_hash.entry(h).or_default().push(p.to_string_lossy().to_string());
            }
        }
        for (hash, files) in by_hash.into_iter().filter(|(_, f)| f.len() > 1) {
            groups.push(DupGroup { size, hash, files });
        }
    }
    groups.sort_by(|a, b| (b.size * b.files.len() as u64).cmp(&(a.size * a.files.len() as u64)));
    Ok(groups)
}
