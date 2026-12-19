use serde::{Deserialize, Serialize};
use std::{fs, path::PathBuf};
use tauri::{AppHandle, Manager};

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase", default)]
pub struct Shortcuts {
    pub veil: String,
    pub panic: String,
    pub scene: String,
    pub area: String,
    pub window: String,
}

impl Default for Shortcuts {
    fn default() -> Self {
        Self {
            veil: "Ctrl+Alt+H".into(),
            panic: "Ctrl+Alt+P".into(),
            scene: "Ctrl+Alt+N".into(),
            area: "Ctrl+Alt+B".into(),
            window: "Ctrl+Alt+W".into(),
        }
    }
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase", default)]
pub struct AutoVeil {
    pub enabled: bool,
    pub minutes: u32,
    /// "manual" keeps the cover until dismissed, "auto" dismisses on activity.
    pub recover: String,
}

impl Default for AutoVeil {
    fn default() -> Self {
        Self { enabled: false, minutes: 5, recover: "manual".into() }
    }
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase", default)]
pub struct WinGeom {
    pub width: f64,
    pub height: f64,
    pub maximized: bool,
}

impl Default for WinGeom {
    fn default() -> Self {
        Self { width: 1040.0, height: 700.0, maximized: false }
    }
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase", default)]
pub struct Settings {
    pub onboarded: bool,
    pub language: String,
    pub theme_mode: String,
    pub theme: String,
    pub accent: String,
    pub scene: String,
    pub blur_opacity: u8,
    pub tint: String,
    pub solid_color: String,
    pub wallpaper: Option<String>,
    pub shortcuts: Shortcuts,
    pub auto_veil: AutoVeil,
    pub lock_enabled: bool,
    pub block_switching: bool,
    pub fast_activation: bool,
    pub window_startup: String,
    pub window: WinGeom,
    /// "all" or "primary"
    pub monitors: String,
    /// "smooth" or "eco"
    pub tracking: String,
}

impl Default for Settings {
    fn default() -> Self {
        Self {
            onboarded: false,
            language: String::new(),
            theme_mode: "system".into(),
            theme: "lavender".into(),
            accent: "#7b61e8".into(),
            scene: "frost".into(),
            blur_opacity: 60,
            tint: "#1d1b26".into(),
            solid_color: "#14131a".into(),
            wallpaper: None,
            shortcuts: Shortcuts::default(),
            auto_veil: AutoVeil::default(),
            lock_enabled: false,
            block_switching: true,
            fast_activation: true,
            window_startup: "remember".into(),
            window: WinGeom::default(),
            monitors: "all".into(),
            tracking: "smooth".into(),
        }
    }
}

impl Settings {
    /// Keep values inside the ranges the UI promises.
    pub fn sanitize(&mut self) {
        self.blur_opacity = self.blur_opacity.min(100);
        self.auto_veil.minutes = self.auto_veil.minutes.clamp(1, 240);
        if !matches!(self.auto_veil.recover.as_str(), "manual" | "auto") {
            self.auto_veil.recover = "manual".into();
        }
        if !matches!(self.scene.as_str(), "frost" | "wallpaper" | "solid") {
            self.scene = "frost".into();
        }
        if !matches!(self.monitors.as_str(), "all" | "primary") {
            self.monitors = "all".into();
        }
        if !matches!(self.tracking.as_str(), "smooth" | "eco") {
            self.tracking = "smooth".into();
        }
        if !matches!(self.window_startup.as_str(), "remember" | "maximized") {
            self.window_startup = "remember".into();
        }
    }
}

fn dir(app: &AppHandle) -> PathBuf {
    app.path().app_config_dir().unwrap_or_else(|_| PathBuf::from("."))
}

fn file(app: &AppHandle) -> PathBuf {
    dir(app).join("settings.json")
}

/// Returns the settings and whether a settings file existed before.
pub fn load(app: &AppHandle) -> (Settings, bool) {
    match fs::read_to_string(file(app)) {
        Ok(text) => {
            let mut s: Settings = serde_json::from_str(&text).unwrap_or_default();
            s.sanitize();
            (s, true)
        }
        Err(_) => (Settings::default(), false),
    }
}

pub fn save(app: &AppHandle, s: &Settings) {
    let d = dir(app);
    let _ = fs::create_dir_all(&d);
    if let Ok(text) = serde_json::to_string_pretty(s) {
        let tmp = d.join("settings.json.tmp");
        if fs::write(&tmp, text).is_ok() {
            let _ = fs::rename(&tmp, file(app));
        }
    }
}

// ---------- PIN (privacy lock) ----------

#[derive(Serialize, Deserialize, Clone)]
pub struct PinRecord {
    pub salt: String,
    pub hash: String,
}

fn pin_file(app: &AppHandle) -> PathBuf {
    dir(app).join("lock.json")
}

pub fn load_pin(app: &AppHandle) -> Option<PinRecord> {
    serde_json::from_str(&fs::read_to_string(pin_file(app)).ok()?).ok()
}

pub fn save_pin(app: &AppHandle, rec: Option<&PinRecord>) {
    let _ = fs::create_dir_all(dir(app));
    match rec {
        Some(r) => {
            if let Ok(text) = serde_json::to_string(r) {
                let _ = fs::write(pin_file(app), text);
            }
        }
        None => {
            let _ = fs::remove_file(pin_file(app));
        }
    }
}

pub fn hash_pin(salt: &str, pin: &str) -> String {
    use sha2::{Digest, Sha256};
    let mut h = Sha256::new();
    h.update(salt.as_bytes());
    h.update(pin.as_bytes());
    h.finalize().iter().map(|b| format!("{b:02x}")).collect()
}

pub fn new_salt() -> String {
    let nanos = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_nanos())
        .unwrap_or(0);
    format!("{:x}{:x}", nanos, std::process::id())
}
