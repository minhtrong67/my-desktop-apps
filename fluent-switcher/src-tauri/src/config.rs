use std::{fs, path::PathBuf};

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager};

use crate::theme::Theme;

/// Kiểu hiển thị wallpaper (tương ứng các tuỳ chọn "Choose a fit" của Windows).
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Fit {
    Fill,
    Fit,
    Stretch,
    Tile,
    Center,
    Span,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(default)]
pub struct Config {
    pub light: Option<String>,
    pub dark: Option<String>,
    pub auto_switch: bool,
    pub fit: Fit,
}

impl Default for Config {
    fn default() -> Self {
        Self {
            light: None,
            dark: None,
            auto_switch: true,
            fit: Fit::Fill,
        }
    }
}

impl Config {
    pub fn wallpaper(&self, theme: Theme) -> Option<&str> {
        match theme {
            Theme::Light => self.light.as_deref(),
            Theme::Dark => self.dark.as_deref(),
        }
    }

    pub fn slot_mut(&mut self, theme: Theme) -> &mut Option<String> {
        match theme {
            Theme::Light => &mut self.light,
            Theme::Dark => &mut self.dark,
        }
    }
}

fn config_path(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app.path().app_config_dir().map_err(|e| e.to_string())?;
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    Ok(dir.join("config.json"))
}

/// Thư mục lưu bản sao wallpaper (nằm trong app data để không mất khi ảnh gốc bị di chuyển).
pub fn wallpapers_dir(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|e| e.to_string())?
        .join("wallpapers");
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    Ok(dir)
}

pub fn load(app: &AppHandle) -> Config {
    config_path(app)
        .ok()
        .and_then(|p| fs::read_to_string(p).ok())
        .and_then(|s| serde_json::from_str(&s).ok())
        .unwrap_or_default()
}

pub fn save(app: &AppHandle, cfg: &Config) -> Result<(), String> {
    let path = config_path(app)?;
    let json = serde_json::to_string_pretty(cfg).map_err(|e| e.to_string())?;
    fs::write(path, json).map_err(|e| e.to_string())
}
