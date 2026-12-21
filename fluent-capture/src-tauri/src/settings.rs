use serde::{Deserialize, Serialize};
use std::path::PathBuf;
use tauri::{AppHandle, Manager};

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct ShortcutCfg {
    pub id: String,
    pub accel: String,
    pub enabled: bool,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase", default)]
pub struct Settings {
    // general
    pub theme: String,    // system | light | dark
    pub language: String, // system | en | vi
    pub show_tray: bool,
    /// Trim memory and lower CPU priority while only the tray icon is active.
    pub idle_saver: bool,
    pub close_to_tray: bool,
    pub start_with_windows: bool,
    // shortcuts
    pub shortcuts: Vec<ShortcutCfg>,
    pub shortcuts_paused: bool,
    // screenshot
    pub default_mode: String, // rectangle | window | screen | freeform
    pub quick_markup: bool,
    pub auto_copy: bool,
    pub auto_save: bool,
    pub save_dir: String,
    pub format: String, // png | jpeg
    pub jpeg_quality: u8,
    pub notifications: bool,
    pub delay: u32,
    pub magnetic: bool,
    // ocr
    pub ocr_language: String, // auto | BCP-47 tag
    pub ocr_auto_copy: bool,
    pub ocr_keep_breaks: bool,
    pub ocr_detect_sensitive: bool,
    // recording (stored for the upcoming recording engine)
    pub recording_dir: String,
}

pub fn default_shortcuts() -> Vec<ShortcutCfg> {
    let s = |id: &str, accel: &str| ShortcutCfg { id: id.into(), accel: accel.into(), enabled: true };
    vec![
        s("screenshot", "Win+Shift+S"),
        s("screenshot_prtsc", "PrintScreen"),
        s("record", "Win+Shift+R"),
        s("ocr", "Win+Shift+T"),
        s("color", "Win+Shift+C"),
        s("active_window", "Alt+PrintScreen"),
    ]
}

impl Default for Settings {
    fn default() -> Self {
        Self {
            theme: "system".into(),
            language: "system".into(),
            show_tray: true,
            idle_saver: true,
            close_to_tray: true,
            start_with_windows: false,
            shortcuts: default_shortcuts(),
            shortcuts_paused: false,
            default_mode: "rectangle".into(),
            quick_markup: true,
            auto_copy: true,
            auto_save: false,
            save_dir: String::new(),
            format: "png".into(),
            jpeg_quality: 90,
            notifications: true,
            delay: 0,
            magnetic: true,
            ocr_language: "auto".into(),
            ocr_auto_copy: true,
            ocr_keep_breaks: true,
            ocr_detect_sensitive: true,
            recording_dir: String::new(),
        }
    }
}

impl Settings {
    /// Fill empty directories with sensible defaults and repair missing shortcuts.
    pub fn normalize(&mut self, app: &AppHandle) {
        if self.save_dir.trim().is_empty() {
            self.save_dir = app
                .path()
                .picture_dir()
                .map(|p| p.join("Screenshots"))
                .unwrap_or_else(|_| PathBuf::from("Screenshots"))
                .to_string_lossy()
                .into_owned();
        }
        if self.recording_dir.trim().is_empty() {
            self.recording_dir = app
                .path()
                .video_dir()
                .map(|p| p.join("Captures"))
                .unwrap_or_else(|_| PathBuf::from("Captures"))
                .to_string_lossy()
                .into_owned();
        }
        for d in default_shortcuts() {
            if !self.shortcuts.iter().any(|s| s.id == d.id) {
                self.shortcuts.push(d);
            }
        }
        self.jpeg_quality = self.jpeg_quality.clamp(10, 100);
        if ![0, 3, 5, 10].contains(&self.delay) {
            self.delay = 0;
        }
    }
}

fn path(app: &AppHandle) -> Option<PathBuf> {
    app.path().app_config_dir().ok().map(|d| d.join("settings.json"))
}

pub fn load(app: &AppHandle) -> Settings {
    let mut s: Settings = path(app)
        .and_then(|p| std::fs::read_to_string(p).ok())
        .and_then(|t| serde_json::from_str(&t).ok())
        .unwrap_or_default();
    s.normalize(app);
    s
}

pub fn save(app: &AppHandle, s: &Settings) -> std::io::Result<()> {
    if let Some(p) = path(app) {
        if let Some(dir) = p.parent() {
            std::fs::create_dir_all(dir)?;
        }
        // write atomically so a crash never leaves a half-written file
        let tmp = p.with_extension("json.tmp");
        std::fs::write(&tmp, serde_json::to_vec_pretty(s).unwrap_or_default())?;
        std::fs::rename(tmp, p)?;
    }
    Ok(())
}
