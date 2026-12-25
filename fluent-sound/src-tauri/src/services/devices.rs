//! Device service: debounces native endpoint notifications, publishes fresh device lists,
//! raises connect/disconnect notices and keeps the "known devices" list current.

use std::collections::HashSet;
use std::sync::mpsc::{Receiver, RecvTimeoutError};
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use serde::Serialize;
use tauri::{AppHandle, Emitter, Manager};
use tauri_plugin_notification::NotificationExt;

use super::tray;
use crate::audio::{com, playback, recording, AudioResult};
use crate::models::device::{AudioDevice, DeviceSnapshot, DeviceState, KnownDevice};
use crate::state::AppState;

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct AppNotice {
    pub kind: String,
    pub title: String,
    pub body: String,
}

pub fn take_snapshot() -> AudioResult<DeviceSnapshot> {
    Ok(DeviceSnapshot { playback: playback::list()?, recording: recording::list()? })
}

fn now() -> u64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_secs()).unwrap_or(0)
}

fn active_ids(s: &DeviceSnapshot) -> HashSet<String> {
    s.playback
        .iter()
        .chain(s.recording.iter())
        .filter(|d| d.state == DeviceState::Active)
        .map(|d| d.id.clone())
        .collect()
}

fn remember(app: &AppHandle, snap: &DeviceSnapshot) {
    if let Some(state) = app.try_state::<AppState>() {
        let t = now();
        let seen: Vec<KnownDevice> = snap
            .playback
            .iter()
            .chain(snap.recording.iter())
            .filter(|d| d.state == DeviceState::Active)
            .map(|d: &AudioDevice| KnownDevice { id: d.id.clone(), name: d.name.clone(), flow: d.flow, kind: d.kind, last_seen: t })
            .collect();
        let _ = state.prefs.upsert_known(&seen);
    }
}

fn update_tray(app: &AppHandle, snap: &DeviceSnapshot) {
    let out = snap.playback.iter().find(|d| d.is_default).map(|d| d.name.as_str()).unwrap_or("none");
    tray::set_status(app, &format!("Output: {out}"));
}

fn notice(app: &AppHandle, kind: &str, title: &str, body: String) {
    let Some(state) = app.try_state::<AppState>() else { return };
    let n = state.settings.get().notifications;
    let allowed = n.enabled && if kind == "deviceConnected" { n.device_connected } else { n.device_disconnected };
    if !allowed {
        return;
    }
    let _ = app.emit("app://notice", AppNotice { kind: kind.into(), title: title.into(), body: body.clone() });
    if !crate::state::is_visible(&state) {
        let _ = app.notification().builder().title(title).body(body).show();
    }
}

pub fn spawn(app: AppHandle, rx: Receiver<bool>) {
    std::thread::Builder::new()
        .name("fluent-sound-devices".into())
        .spawn(move || {
            com::ensure();
            let mut last = take_snapshot().ok();
            if let Some(s) = &last {
                remember(&app, s);
                update_tray(&app, s);
                let _ = app.emit("audio://devices", s);
            }
            while let Ok(force) = rx.recv() {
                let mut force = force;
                // Debounce bursts (a single plug-in raises several notifications).
                loop {
                    match rx.recv_timeout(Duration::from_millis(250)) {
                        Ok(f) => force |= f,
                        Err(RecvTimeoutError::Timeout) => break,
                        Err(RecvTimeoutError::Disconnected) => return,
                    }
                }
                let auto = app
                    .try_state::<AppState>()
                    .map(|s| s.settings.get().auto_refresh_devices)
                    .unwrap_or(true);
                if !force && !auto {
                    continue;
                }
                let Ok(snap) = take_snapshot() else { continue };
                if let Some(prev) = &last {
                    let (before, after) = (active_ids(prev), active_ids(&snap));
                    let all = snap.playback.iter().chain(snap.recording.iter()).chain(prev.playback.iter()).chain(prev.recording.iter());
                    let name_of = |id: &str| all.clone().find(|d| d.id == id).map(|d| d.name.clone()).unwrap_or_else(|| "Audio device".into());
                    for id in after.difference(&before) {
                        notice(&app, "deviceConnected", "Device connected", name_of(id));
                    }
                    for id in before.difference(&after) {
                        notice(&app, "deviceDisconnected", "Device disconnected", name_of(id));
                    }
                }
                remember(&app, &snap);
                update_tray(&app, &snap);
                let _ = app.emit("audio://devices", &snap);
                last = Some(snap);
            }
        })
        .expect("spawn device service");
}
