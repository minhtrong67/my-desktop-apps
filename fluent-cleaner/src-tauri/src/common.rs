use std::{
    fs,
    path::PathBuf,
    sync::{
        atomic::{AtomicBool, Ordering},
        Arc,
    },
    time::{Duration, Instant, SystemTime, UNIX_EPOCH},
};

/// Progress sink. Modules stay independent from Tauri; the command layer
/// turns every value into a `progress` event.
pub type Emit = Arc<dyn Fn(serde_json::Value) + Send + Sync>;
pub type Cancel = Arc<AtomicBool>;

pub fn cancelled(c: &Cancel) -> bool {
    c.load(Ordering::Relaxed)
}

pub fn now() -> i64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs() as i64)
        .unwrap_or(0)
}

pub fn mtime(md: &fs::Metadata) -> i64 {
    md.modified()
        .ok()
        .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
        .map(|d| d.as_secs() as i64)
        .unwrap_or(0)
}

/// Rate limiter for progress events.
pub struct Throttle {
    last: Instant,
    every: Duration,
}

impl Throttle {
    pub fn new(ms: u64) -> Self {
        Self { last: Instant::now(), every: Duration::from_millis(ms) }
    }
    pub fn ready(&mut self) -> bool {
        if self.last.elapsed() >= self.every {
            self.last = Instant::now();
            true
        } else {
            false
        }
    }
}

pub fn env_path(name: &str) -> Option<PathBuf> {
    std::env::var_os(name)
        .map(PathBuf::from)
        .filter(|p| !p.as_os_str().is_empty())
}

/// Lower-cased, backslash-normalised key used to compare Windows paths.
pub fn norm_key(p: &str) -> String {
    let s = p.replace('/', "\\");
    let t = s.trim_end_matches('\\');
    if t.len() == 2 && t.ends_with(':') {
        format!("{}\\", t.to_lowercase())
    } else {
        t.to_lowercase()
    }
}

/// Writes the lower-cased extension of `name` (without dot) into `buf`.
/// Leaves `buf` empty when the file has no sensible extension.
pub fn ext_into(name: &str, buf: &mut String) {
    buf.clear();
    if let Some(i) = name.rfind('.') {
        if i > 0 && i + 1 < name.len() && name.len() - i - 1 <= 12 {
            for c in name[i + 1..].chars() {
                for l in c.to_lowercase() {
                    buf.push(l);
                }
            }
        }
    }
}

pub fn ignored_name(name: &str) -> bool {
    let l = name.to_ascii_lowercase();
    matches!(l.as_str(), "$recycle.bin" | "system volume information" | "$windows.~bt" | "$windows.~ws")
}

pub fn category(ext: &str) -> &'static str {
    match ext {
        "" => "No extension",
        "mp4" | "mkv" | "avi" | "mov" | "wmv" | "flv" | "webm" | "m4v" | "mpg" | "mpeg" => "Video",
        "mp3" | "flac" | "wav" | "aac" | "ogg" | "m4a" | "wma" | "opus" | "mid" => "Audio",
        "jpg" | "jpeg" | "png" | "gif" | "bmp" | "webp" | "heic" | "tif" | "tiff" | "svg" | "ico" | "raw"
        | "cr2" | "nef" | "psd" | "avif" => "Images",
        "pdf" | "doc" | "docx" | "xls" | "xlsx" | "ppt" | "pptx" | "txt" | "md" | "rtf" | "odt" | "csv"
        | "epub" | "ods" | "odp" => "Documents",
        "zip" | "rar" | "7z" | "tar" | "gz" | "bz2" | "xz" | "iso" | "cab" | "tgz" | "zst" => "Archives",
        "vhd" | "vhdx" | "vmdk" | "vdi" | "img" | "wim" | "esd" | "qcow2" => "Disk images",
        "exe" | "dll" | "msi" | "sys" | "msix" | "appx" | "mui" | "lib" | "so" | "bat" | "cmd" | "msp"
        | "mum" | "cat" => "Apps & system",
        "js" | "jsx" | "ts" | "tsx" | "rs" | "py" | "java" | "c" | "cpp" | "h" | "cs" | "go" | "json"
        | "html" | "css" | "php" | "rb" | "swift" | "kt" | "sql" | "xml" | "yml" | "yaml" | "toml"
        | "map" | "o" | "obj" | "pdb" | "rlib" | "rmeta" | "d" | "node" | "wasm" => "Code & build",
        "db" | "sqlite" | "mdb" | "log" | "tmp" | "bak" | "dmp" | "etl" | "dat" | "bin" | "cache" => {
            "Data & logs"
        }
        _ => "Other",
    }
}
