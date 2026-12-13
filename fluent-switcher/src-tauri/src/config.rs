//! Settings model and persistence.

use std::{
    fs,
    path::{Path, PathBuf},
    time::{SystemTime, UNIX_EPOCH},
};

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager};

use crate::imaging;

/// The Windows colour mode a wallpaper belongs to.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Theme {
    Light,
    Dark,
}

impl Theme {
    pub fn as_str(self) -> &'static str {
        match self {
            Theme::Light => "light",
            Theme::Dark => "dark",
        }
    }
}

/// Wallpaper fit, same options as "Choose a fit" in Windows settings.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Fit {
    #[default]
    Fill,
    #[serde(rename = "fit")]
    Contain,
    Stretch,
    Tile,
    Center,
    Span,
}

/// App colour mode: follow Windows or force one.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum AppTheme {
    #[default]
    System,
    Light,
    Dark,
}

/// Accent source: picked from the wallpaper, Windows accent, or a palette colour.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum AccentMode {
    #[default]
    Auto,
    System,
    Custom,
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Language {
    #[default]
    System,
    En,
    Vi,
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum FontSize {
    Small,
    #[default]
    Medium,
    Large,
}

/// The material behind the window.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Backdrop {
    #[default]
    Mica,
    MicaAlt,
    Acrylic,
    Smoke,
}

/// One stored image: the full-size copy, a small preview and what we learned about it.
#[derive(Clone, Debug, Default, Serialize, Deserialize)]
#[serde(default)]
pub struct Slot {
    pub path: String,
    pub thumb: String,
    pub accent: Option<String>,
    pub width: u32,
    pub height: u32,
}

impl Slot {
    /// Delete both files from disk (best effort).
    pub fn remove_files(&self) {
        let _ = fs::remove_file(&self.path);
        let _ = fs::remove_file(&self.thumb);
    }
}

/// A named pair of wallpapers: one for light mode, one for dark mode.
#[derive(Clone, Debug, Default, Serialize, Deserialize)]
#[serde(default)]
pub struct WallpaperSet {
    pub id: String,
    pub name: String,
    pub light: Option<Slot>,
    pub dark: Option<Slot>,
}

impl WallpaperSet {
    pub fn new(name: &str) -> Self {
        Self {
            id: new_id(),
            name: name.to_string(),
            ..Default::default()
        }
    }

    pub fn slot(&self, theme: Theme) -> Option<&Slot> {
        match theme {
            Theme::Light => self.light.as_ref(),
            Theme::Dark => self.dark.as_ref(),
        }
    }

    /// Replace one slot and hand back the previous one.
    pub fn assign(&mut self, theme: Theme, slot: Option<Slot>) -> Option<Slot> {
        match theme {
            Theme::Light => std::mem::replace(&mut self.light, slot),
            Theme::Dark => std::mem::replace(&mut self.dark, slot),
        }
    }

    pub fn display_name<'a>(&'a self, fallback: &'a str) -> &'a str {
        if self.name.is_empty() {
            fallback
        } else {
            &self.name
        }
    }
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(default)]
pub struct Config {
    pub sets: Vec<WallpaperSet>,
    pub active_set: String,
    pub auto_switch: bool,
    pub fit: Fit,

    pub app_theme: AppTheme,
    pub accent_mode: AccentMode,
    pub accent_color: String,
    pub language: Language,
    pub font_size: FontSize,
    pub backdrop: Backdrop,

    pub remember_size: bool,
    pub start_maximized: bool,
    pub window_size: Option<(f64, f64)>,

    // Version 0.1 stored a single light/dark pair; read once, then migrated into a set.
    #[serde(skip_serializing)]
    light: Option<String>,
    #[serde(skip_serializing)]
    dark: Option<String>,
}

pub const DEFAULT_ACCENT: &str = "#0078D4";

impl Default for Config {
    fn default() -> Self {
        Self {
            sets: Vec::new(),
            active_set: String::new(),
            auto_switch: true,
            fit: Fit::default(),
            app_theme: AppTheme::default(),
            accent_mode: AccentMode::default(),
            accent_color: DEFAULT_ACCENT.into(),
            language: Language::default(),
            font_size: FontSize::default(),
            backdrop: Backdrop::default(),
            remember_size: true,
            start_maximized: false,
            window_size: None,
            light: None,
            dark: None,
        }
    }
}

impl Config {
    pub fn active(&self) -> Option<&WallpaperSet> {
        self.sets.iter().find(|s| s.id == self.active_set)
    }

    pub fn active_mut(&mut self) -> Option<&mut WallpaperSet> {
        let id = self.active_set.clone();
        self.sets.iter_mut().find(|s| s.id == id)
    }

    pub fn set_mut(&mut self, id: &str) -> Option<&mut WallpaperSet> {
        self.sets.iter_mut().find(|s| s.id == id)
    }

    /// Image path and fit to use for `theme` in the active set.
    pub fn target(&self, theme: Theme) -> Option<(String, Fit)> {
        let slot = self.active()?.slot(theme)?;
        Some((slot.path.clone(), self.fit))
    }

    /// Accent colour of the wallpaper in use (falls back to the other mode's image).
    pub fn wallpaper_accent(&self, theme: Theme) -> Option<String> {
        let set = self.active()?;
        let of = |t| set.slot(t).and_then(|s| s.accent.clone());
        of(theme).or_else(|| {
            of(match theme {
                Theme::Light => Theme::Dark,
                Theme::Dark => Theme::Light,
            })
        })
    }

    /// Keep the file valid no matter what was read from disk.
    pub fn normalize(&mut self) {
        if self.sets.is_empty() {
            self.sets.push(WallpaperSet::new(""));
        }
        if self.active().is_none() {
            self.active_set = self.sets[0].id.clone();
        }
        if !is_hex_color(&self.accent_color) {
            self.accent_color = DEFAULT_ACCENT.into();
        }
        if let Some((w, h)) = self.window_size {
            if !(w.is_finite() && h.is_finite() && w >= 300.0 && h >= 300.0) {
                self.window_size = None;
            }
        }
    }
}

pub fn is_hex_color(s: &str) -> bool {
    s.len() == 7 && s.starts_with('#') && s[1..].chars().all(|c| c.is_ascii_hexdigit())
}

pub fn new_id() -> String {
    let nanos = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_nanos())
        .unwrap_or(0);
    format!("{nanos:x}")
}

// ───────────────────────── Paths ─────────────────────────

/// Where wallpaper copies live.
///
/// This is the Pictures folder on purpose: a packaged (MSIX) app has its AppData redirected to a
/// private location that Windows itself cannot read, so a wallpaper stored there would never show.
pub fn wallpapers_dir(app: &AppHandle) -> Result<PathBuf, String> {
    let base = app
        .path()
        .picture_dir()
        .or_else(|_| app.path().app_data_dir())
        .map_err(|e| format!("E_COPY: {e}"))?;
    let dir = base.join("Fluent Switcher");
    fs::create_dir_all(&dir).map_err(|e| format!("E_COPY: {e}"))?;
    Ok(dir)
}

/// Small previews shown in the UI. Cache only, can be rebuilt any time.
pub fn thumbs_dir(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_cache_dir()
        .map_err(|e| format!("E_COPY: {e}"))?
        .join("thumbs");
    fs::create_dir_all(&dir).map_err(|e| format!("E_COPY: {e}"))?;
    Ok(dir)
}

fn config_path(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app.path().app_config_dir().map_err(|e| e.to_string())?;
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    Ok(dir.join("config.json"))
}

// ───────────────────────── Load / save ─────────────────────────

pub fn load(app: &AppHandle) -> Config {
    let mut cfg = Config::default();
    if let Ok(path) = config_path(app) {
        if let Ok(text) = fs::read_to_string(&path) {
            match serde_json::from_str::<Config>(&text) {
                Ok(parsed) => cfg = parsed,
                // Keep the unreadable file so nothing is lost, then start clean.
                Err(_) => {
                    let _ = fs::copy(&path, path.with_extension("json.bak"));
                }
            }
        }
    }
    cfg.normalize();
    if upgrade_v01(app, &mut cfg) {
        let _ = save(app, &cfg);
    }
    cfg
}

/// Version 0.1 kept one light/dark pair at the top level. Move it into the first set.
fn upgrade_v01(app: &AppHandle, cfg: &mut Config) -> bool {
    let (light, dark) = (cfg.light.take(), cfg.dark.take());
    if light.is_none() && dark.is_none() {
        return false;
    }
    let Ok(thumbs) = thumbs_dir(app) else {
        return false;
    };
    let mut changed = false;
    for (theme, path) in [(Theme::Light, light), (Theme::Dark, dark)] {
        let Some(path) = path.filter(|p| Path::new(p).is_file()) else {
            continue;
        };
        let thumb = thumbs.join(format!("{}.jpg", new_id()));
        if let Ok(info) = imaging::make_thumb(Path::new(&path), &thumb) {
            let slot = Slot {
                path,
                thumb: thumb.to_string_lossy().into_owned(),
                accent: info.accent,
                width: info.width,
                height: info.height,
            };
            if let Some(set) = cfg.sets.first_mut() {
                set.assign(theme, Some(slot));
                changed = true;
            }
        }
    }
    changed
}

/// Write atomically so a crash never leaves a half-written file.
pub fn save(app: &AppHandle, cfg: &Config) -> Result<(), String> {
    let path = config_path(app)?;
    let json = serde_json::to_string_pretty(cfg).map_err(|e| e.to_string())?;
    let tmp = path.with_extension("json.tmp");
    fs::write(&tmp, json).map_err(|e| e.to_string())?;
    fs::rename(&tmp, &path).map_err(|e| e.to_string())
}
