//! Shared application state and the bridge from audio-engine events to the Tauri event bus.

use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::mpsc::Sender;
use std::sync::{Arc, Mutex};

use serde::Serialize;
use tauri::menu::MenuItem;
use tauri::{AppHandle, Emitter, Wry};

use crate::audio::equalizer::EqEngine;
use crate::audio::microphone::MicMonitor;
use crate::audio::notifications::DeviceWatcher;
use crate::audio::{AudioEvent, EventSink, SharedSink};
use crate::services::monitoring::Monitor;
use crate::storage::preferences::PrefsStore;
use crate::storage::settings::SettingsStore;

pub struct AppState {
    pub settings: SettingsStore,
    pub prefs: Arc<PrefsStore>,
    pub mic: Mutex<Option<MicMonitor>>,
    pub eq: Mutex<Option<EqEngine>>,
    pub watcher: Mutex<Option<DeviceWatcher>>,
    pub monitor: Mutex<Option<Monitor>>,
    /// Is the main window currently shown? Drives monitoring cost (hidden = slow polling).
    pub visible: Arc<AtomicBool>,
    pub window_effect: AtomicBool,
    pub quitting: AtomicBool,
    /// Show the (hidden) window once the UI reports it has rendered.
    pub show_on_ready: AtomicBool,
    /// Bumped on every show/hide so a stale "destroy after hiding" timer does nothing.
    pub hide_gen: std::sync::atomic::AtomicU64,
    /// Page requested (tray) while the window did not exist yet.
    pub pending_nav: Mutex<Option<String>>,
    pub pending_update: Mutex<Option<tauri_plugin_updater::Update>>,
    pub tray_status: Mutex<Option<MenuItem<Wry>>>,
    /// Poke the device service. `true` = force (manual refresh), `false` = from a notification.
    pub devices_tx: Sender<bool>,
    pub sink: SharedSink,
}

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct MicLevelPayload {
    pub peak: f32,
    pub db: f32,
    pub clipped: bool,
}

pub struct TauriSink {
    pub app: AppHandle,
    pub devices_tx: Sender<bool>,
}

impl EventSink for TauriSink {
    fn emit(&self, event: AudioEvent) {
        match event {
            AudioEvent::DevicesChanged { .. } => {
                let _ = self.devices_tx.send(false);
            }
            AudioEvent::MicLevel { peak, db, clipped } => {
                let _ = self.app.emit("mic://level", MicLevelPayload { peak, db, clipped });
            }
            AudioEvent::MicStopped { reason } => {
                let _ = self.app.emit("mic://stopped", reason);
            }
            AudioEvent::EqStopped { reason } => {
                let _ = self.app.emit("eq://stopped", reason);
            }
        }
    }
}

pub fn is_visible(state: &AppState) -> bool {
    state.visible.load(Ordering::Relaxed)
}
