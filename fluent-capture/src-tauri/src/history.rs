use serde::Serialize;
use std::path::Path;
use std::time::UNIX_EPOCH;

#[derive(Serialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct HistoryItem {
    pub path: String,
    pub name: String,
    pub kind: String, // image | video
    pub modified: u64,
    pub size: u64,
    pub width: u32,
    pub height: u32,
}

fn scan(dir: &str, out: &mut Vec<HistoryItem>) {
    let Ok(rd) = std::fs::read_dir(Path::new(dir)) else { return };
    for e in rd.flatten() {
        let p = e.path();
        let ext = p.extension().and_then(|x| x.to_str()).unwrap_or("").to_ascii_lowercase();
        let kind = match ext.as_str() {
            "png" | "jpg" | "jpeg" | "bmp" => "image",
            "mp4" | "gif" => "video",
            _ => continue,
        };
        let Ok(md) = e.metadata() else { continue };
        if !md.is_file() {
            continue;
        }
        let (width, height) = if kind == "image" { image::image_dimensions(&p).unwrap_or((0, 0)) } else { (0, 0) };
        out.push(HistoryItem {
            path: p.to_string_lossy().into_owned(),
            name: e.file_name().to_string_lossy().into_owned(),
            kind: kind.into(),
            modified: md.modified().ok().and_then(|t| t.duration_since(UNIX_EPOCH).ok()).map(|d| d.as_millis() as u64).unwrap_or(0),
            size: md.len(),
            width,
            height,
        });
    }
}

/// Lists files in the screenshot and recording folders; nothing is copied or indexed.
pub fn list(save_dir: &str, rec_dir: &str, limit: usize) -> Vec<HistoryItem> {
    let mut out = Vec::new();
    scan(save_dir, &mut out);
    if rec_dir != save_dir {
        scan(rec_dir, &mut out);
    }
    out.sort_by(|a, b| b.modified.cmp(&a.modified));
    out.truncate(limit);
    out
}
