use serde::{Deserialize, Serialize};
use std::collections::HashMap;

use super::device::KnownDevice;
use super::routing::SavedRoute;

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase", default)]
pub struct NotificationSettings {
    pub enabled: bool,
    pub device_connected: bool,
    pub device_disconnected: bool,
    pub routing_success: bool,
    pub routing_failure: bool,
}

impl Default for NotificationSettings {
    fn default() -> Self {
        Self {
            enabled: true,
            device_connected: true,
            device_disconnected: true,
            routing_success: true,
            routing_failure: true,
        }
    }
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase", default)]
pub struct EqSettings {
    pub enabled: bool,
    pub gains: [f32; 5],
    pub source_device_id: String,
    pub target_device_id: String,
    pub preset: String,
}

impl Default for EqSettings {
    fn default() -> Self {
        Self {
            enabled: false,
            gains: [0.0; 5],
            source_device_id: String::new(),
            target_device_id: String::new(),
            preset: "Flat".into(),
        }
    }
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase", default)]
pub struct AppSettings {
    // Appearance
    pub theme: String,   // light | dark | system
    pub accent: String,  // "system" or #RRGGBB
    pub density: String, // comfortable | compact
    pub sidebar_collapsed: bool,
    pub last_page: String,
    pub routing_view: String, // matrix | graph
    // General
    pub launch_on_startup: bool,
    pub start_minimized: bool,
    pub minimize_to_tray: bool,
    pub close_to_tray: bool,
    pub confirm_quit: bool,
    pub restore_layout: bool,
    /// Destroy the WebView while hidden in the tray (saves ~100 MB), recreate on show.
    pub free_memory_when_hidden: bool,
    // Audio
    pub auto_refresh_devices: bool,
    pub session_monitoring: bool,
    pub remember_routing: bool,
    pub auto_restore_routing: bool,
    pub remember_volumes: bool,
    pub active_only: bool,
    // Monitoring
    pub session_interval_ms: u32,
    pub background_interval_ms: u32,
    pub mic_meter_fps: u32,
    // Notifications
    pub notifications: NotificationSettings,
    // Updates
    pub auto_check_updates: bool,
    pub update_repo: String, // "owner/repo"
    // EQ
    pub eq: EqSettings,
}

impl Default for AppSettings {
    fn default() -> Self {
        Self {
            theme: "system".into(),
            accent: "system".into(),
            density: "comfortable".into(),
            sidebar_collapsed: false,
            last_page: "routing".into(),
            routing_view: "matrix".into(),
            launch_on_startup: false,
            start_minimized: false,
            minimize_to_tray: true,
            close_to_tray: true,
            confirm_quit: false,
            restore_layout: true,
            free_memory_when_hidden: true,
            auto_refresh_devices: true,
            session_monitoring: true,
            remember_routing: true,
            auto_restore_routing: true,
            remember_volumes: false,
            active_only: false,
            session_interval_ms: 500,
            background_interval_ms: 2000,
            mic_meter_fps: 30,
            notifications: NotificationSettings::default(),
            auto_check_updates: true,
            update_repo: String::new(),
            eq: EqSettings::default(),
        }
    }
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct EqPreset {
    pub name: String,
    pub gains: [f32; 5],
}

#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct SavedVolume {
    pub volume: f32,
    pub muted: bool,
}

/// Data the user would not call "settings": routes, remembered volumes, devices, presets.
#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct Preferences {
    pub routes: Vec<SavedRoute>,
    pub volumes: HashMap<String, SavedVolume>,
    pub known_devices: Vec<KnownDevice>,
    pub eq_presets: Vec<EqPreset>,
}
