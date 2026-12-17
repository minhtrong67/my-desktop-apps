use serde::{Deserialize, Serialize};
use std::{fs, path::Path};

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct Settings {
    pub language: String,
    pub theme: String,
    pub accent_auto: bool,
    pub accent: String,
    pub text_size: String,
    pub window_mode: String,
    pub shake_enabled: bool,
    pub shake_sensitivity: String,
    pub shake_only_while_dragging: bool,
    pub shelf_on_top: bool,
    pub remove_after_drag: bool,
    pub keep_closed_shelves: bool,
    pub run_in_background: bool,
}

impl Default for Settings {
    fn default() -> Self {
        Self {
            language: "system".into(),
            theme: "system".into(),
            accent_auto: true,
            accent: "#0078D7".into(),
            text_size: "medium".into(),
            window_mode: "remember".into(),
            shake_enabled: true,
            shake_sensitivity: "medium".into(),
            shake_only_while_dragging: true,
            shelf_on_top: true,
            remove_after_drag: false,
            keep_closed_shelves: true,
            run_in_background: true,
        }
    }
}

pub fn load(path: &Path) -> Settings {
    fs::read_to_string(path)
        .ok()
        .and_then(|t| serde_json::from_str(&t).ok())
        .unwrap_or_default()
}

pub fn save(path: &Path, s: &Settings) -> Result<(), String> {
    if let Some(dir) = path.parent() {
        fs::create_dir_all(dir).map_err(|e| e.to_string())?;
    }
    let text = serde_json::to_string_pretty(s).map_err(|e| e.to_string())?;
    fs::write(path, text).map_err(|e| e.to_string())
}
