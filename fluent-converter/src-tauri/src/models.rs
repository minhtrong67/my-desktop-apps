use serde::{Deserialize, Serialize};

#[derive(Serialize, Deserialize, Clone, Copy, PartialEq, Eq, Debug, Hash)]
#[serde(rename_all = "lowercase")]
pub enum Category {
    Image,
    Video,
    Audio,
    Data,
    Document,
}

impl Category {
    pub fn as_str(&self) -> &'static str {
        match self {
            Category::Image => "image",
            Category::Video => "video",
            Category::Audio => "audio",
            Category::Data => "data",
            Category::Document => "document",
        }
    }
    pub fn parse(s: &str) -> Option<Category> {
        Some(match s {
            "image" => Category::Image,
            "video" => Category::Video,
            "audio" => Category::Audio,
            "data" => Category::Data,
            "document" => Category::Document,
            _ => return None,
        })
    }
}

#[derive(Serialize, Deserialize, Clone, Copy, PartialEq, Eq, Debug)]
#[serde(rename_all = "lowercase")]
pub enum Status {
    Pending,
    Validating,
    Processing,
    Completed,
    Failed,
    Cancelled,
}

impl Status {
    pub fn as_str(&self) -> &'static str {
        match self {
            Status::Pending => "pending",
            Status::Validating => "validating",
            Status::Processing => "processing",
            Status::Completed => "completed",
            Status::Failed => "failed",
            Status::Cancelled => "cancelled",
        }
    }
    pub fn is_finished(&self) -> bool {
        matches!(self, Status::Completed | Status::Failed | Status::Cancelled)
    }
}

/// Conversion options. Every field is optional; each converter reads what it needs.
#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct Options {
    // images
    pub quality: Option<u8>,
    pub width: Option<u32>,
    pub height: Option<u32>,
    pub rotate: u16,
    pub flip_h: bool,
    pub flip_v: bool,
    // video / audio
    pub video_codec: Option<String>,
    pub crf: Option<u8>,
    pub fps: Option<f32>,
    pub audio_bitrate: Option<u32>,
    pub sample_rate: Option<u32>,
    pub channels: Option<u8>,
    pub audio_track: Option<u32>,
    pub normalize: bool,
    pub start: Option<f64>,
    pub end: Option<f64>,
    // data
    pub delimiter: Option<String>,
    pub pretty: Option<bool>,
    pub infer_types: Option<bool>,
    pub xml_root: Option<String>,
    pub bom: bool,
    // png compression
    pub level: Option<u32>,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct Task {
    pub id: String,
    pub category: Category,
    pub source: String,
    pub source_name: String,
    pub source_format: String,
    pub target_format: String,
    pub output: Option<String>,
    pub size: u64,
    pub output_size: Option<u64>,
    /// 0..=100, or -1 when the amount of work is unknown.
    pub progress: f32,
    pub stage: String,
    pub status: Status,
    pub created_at: i64,
    pub started_at: Option<i64>,
    pub finished_at: Option<i64>,
    pub error: Option<String>,
    pub options: Options,
    pub out_dir: Option<String>,
}

#[derive(Deserialize, Debug)]
#[serde(rename_all = "camelCase")]
pub struct EnqueueRequest {
    pub category: Category,
    pub files: Vec<String>,
    pub target: String,
    #[serde(default)]
    pub options: Options,
    pub out_dir: Option<String>,
}

#[derive(Serialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct FileInfo {
    pub path: String,
    pub name: String,
    pub ext: String,
    pub size: u64,
    pub is_dir: bool,
    pub supported: bool,
    pub reason: Option<String>,
    pub detail: Option<String>,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct HistoryRecord {
    pub id: i64,
    pub category: String,
    pub source_name: String,
    pub source_path: String,
    pub output_name: String,
    pub output_path: String,
    pub source_format: String,
    pub target_format: String,
    pub input_size: u64,
    pub output_size: u64,
    pub status: String,
    pub duration_ms: i64,
    pub created_at: i64,
    pub error: Option<String>,
    pub options: Options,
}

#[derive(Deserialize, Debug, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct HistoryQuery {
    pub search: Option<String>,
    pub category: Option<String>,
    pub status: Option<String>,
    pub oldest_first: bool,
    pub limit: Option<i64>,
    pub offset: Option<i64>,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct Preset {
    pub id: Option<i64>,
    pub name: String,
    pub category: String,
    pub target: String,
    pub options: Options,
    #[serde(default)]
    pub favorite: bool,
    #[serde(default)]
    pub is_default: bool,
}

#[derive(Serialize, Debug, Default)]
#[serde(rename_all = "camelCase")]
pub struct Stats {
    pub total: i64,
    pub succeeded: i64,
    pub failed: i64,
    pub saved_bytes: i64,
    pub by_category: Vec<(String, i64)>,
    pub recent: Vec<HistoryRecord>,
}

#[derive(Serialize, Debug)]
pub struct MetaItem {
    pub key: String,
    pub value: String,
}
