use crate::error::Result;
use serde::{Deserialize, Serialize};
use std::path::{Path, PathBuf};

#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase", default)]
pub struct Settings {
    // appearance
    pub language: String,   // system | en | vi
    pub theme: String,      // system | light | dark
    pub accent: String,     // hex color
    pub accent_auto: bool,  // follow Windows accent colour
    pub text_size: String,  // small | medium | large
    pub compact: bool,
    pub animations: bool,
    pub sidebar_collapsed: bool,
    pub start_maximized: bool,
    // general
    pub default_out_dir: Option<String>,
    pub same_folder: bool,
    pub existing_files: String, // rename | overwrite | skip
    pub auto_open_folder: bool,
    // conversion
    pub max_concurrent: u32,
    pub naming: String,
    pub image_quality: u8,
    pub video_crf: u8,
    pub audio_bitrate: u32,
    pub compression_level: u32,
    // storage
    pub history_retention_days: u32,
    // advanced
    pub ffmpeg_path: Option<String>,
    pub libreoffice_path: Option<String>,
    pub components_banner_dismissed: bool,
}

impl Default for Settings {
    fn default() -> Self {
        Settings {
            language: "system".into(),
            theme: "system".into(),
            accent: "#0F6CBD".into(),
            accent_auto: true,
            text_size: "medium".into(),
            compact: false,
            animations: true,
            sidebar_collapsed: false,
            start_maximized: false,
            default_out_dir: None,
            same_folder: true,
            existing_files: "rename".into(),
            auto_open_folder: false,
            max_concurrent: 2,
            naming: "{name}".into(),
            image_quality: 85,
            video_crf: 23,
            audio_bitrate: 192,
            compression_level: 6,
            history_retention_days: 0,
            ffmpeg_path: None,
            libreoffice_path: None,
            components_banner_dismissed: false,
        }
    }
}

impl Settings {
    pub fn load(path: &Path) -> Settings {
        std::fs::read_to_string(path)
            .ok()
            .and_then(|s| serde_json::from_str::<Settings>(&s).ok())
            .map(|mut s| {
                s.sanitize();
                s
            })
            .unwrap_or_default()
    }

    pub fn save(&self, path: &Path) -> Result<()> {
        if let Some(dir) = path.parent() {
            std::fs::create_dir_all(dir)?;
        }
        let tmp = path.with_extension("json.tmp");
        std::fs::write(&tmp, serde_json::to_vec_pretty(self).map_err(crate::error::cv)?)?;
        std::fs::rename(&tmp, path)?;
        Ok(())
    }

    pub fn sanitize(&mut self) {
        self.max_concurrent = self.max_concurrent.clamp(1, 8);
        self.image_quality = self.image_quality.clamp(1, 100);
        self.video_crf = self.video_crf.clamp(0, 51);
        self.compression_level = self.compression_level.clamp(0, 9);
        if !["rename", "overwrite", "skip"].contains(&self.existing_files.as_str()) {
            self.existing_files = "rename".into();
        }
        if !self.naming.contains("{name}") {
            self.naming = "{name}".into();
        }
    }

    pub fn out_dir_override(&self) -> Option<PathBuf> {
        if self.same_folder {
            None
        } else {
            self.default_out_dir.as_ref().map(PathBuf::from)
        }
    }
}
