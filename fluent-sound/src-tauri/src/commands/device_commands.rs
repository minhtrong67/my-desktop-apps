use serde::Serialize;
use tauri::State;

use crate::audio::{device, policy, volume, AudioError, AudioResult};
use crate::models::device::{AudioDevice, DeviceFlow, DeviceSnapshot, KnownDevice};
use crate::services::devices::take_snapshot;
use crate::state::AppState;

type CmdResult<T> = Result<T, AudioError>;

async fn blocking<T: Send + 'static>(f: impl FnOnce() -> AudioResult<T> + Send + 'static) -> CmdResult<T> {
    tauri::async_runtime::spawn_blocking(f)
        .await
        .map_err(|e| AudioError::new("THREAD", e.to_string()))?
}

#[tauri::command]
pub async fn get_audio_devices() -> CmdResult<DeviceSnapshot> {
    blocking(take_snapshot).await
}

#[tauri::command]
pub async fn get_playback_devices() -> CmdResult<Vec<AudioDevice>> {
    blocking(crate::audio::playback::list).await
}

#[tauri::command]
pub async fn get_recording_devices() -> CmdResult<Vec<AudioDevice>> {
    blocking(crate::audio::recording::list).await
}

#[tauri::command]
pub async fn get_audio_device_status(device_id: String) -> CmdResult<AudioDevice> {
    blocking(move || {
        let s = take_snapshot()?;
        s.playback
            .into_iter()
            .chain(s.recording)
            .find(|d| d.id == device_id)
            .ok_or_else(|| AudioError::not_found("The audio device"))
    })
    .await
}

/// Ask the device service to re-enumerate and publish `audio://devices`; also returns the list.
#[tauri::command]
pub async fn refresh_audio_devices(state: State<'_, AppState>) -> CmdResult<DeviceSnapshot> {
    let _ = state.devices_tx.send(true);
    blocking(take_snapshot).await
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct VolumeState {
    pub volume: Option<f32>,
    pub muted: Option<bool>,
}

fn read_state(id: &str) -> AudioResult<VolumeState> {
    let d = device::get_device(id)?;
    Ok(VolumeState { volume: volume::get_volume(&d), muted: volume::get_mute(&d) })
}

#[tauri::command]
pub async fn set_device_master_volume(device_id: String, volume: f32) -> CmdResult<VolumeState> {
    blocking(move || {
        volume::set_master_volume(&device_id, volume)?;
        read_state(&device_id)
    })
    .await
}

#[tauri::command]
pub async fn set_device_mute(device_id: String, muted: bool) -> CmdResult<VolumeState> {
    blocking(move || {
        volume::set_master_mute(&device_id, muted)?;
        read_state(&device_id)
    })
    .await
}

async fn set_default(device_id: String, flow: DeviceFlow, communications: bool) -> CmdResult<DeviceSnapshot> {
    blocking(move || {
        policy::set_default_device(&device_id, flow, communications)?;
        // Confirm from Windows before reporting success.
        let now = device::default_device_id(flow, communications);
        if !now.as_deref().map(|d| d.eq_ignore_ascii_case(&device_id)).unwrap_or(false) {
            return Err(AudioError::new("DEFAULT_NOT_APPLIED", "Windows didn't change the default device."));
        }
        take_snapshot()
    })
    .await
}

#[tauri::command]
pub async fn set_default_playback_device(device_id: String, communications: Option<bool>) -> CmdResult<DeviceSnapshot> {
    set_default(device_id, DeviceFlow::Render, communications.unwrap_or(false)).await
}

#[tauri::command]
pub async fn set_default_recording_device(device_id: String, communications: Option<bool>) -> CmdResult<DeviceSnapshot> {
    set_default(device_id, DeviceFlow::Capture, communications.unwrap_or(false)).await
}

#[tauri::command]
pub fn get_known_devices(state: State<'_, AppState>) -> Vec<KnownDevice> {
    state.prefs.get().known_devices
}

/// Removes only Fluent Sound's saved entry (and saved routes to it). Windows devices are untouched.
#[tauri::command]
pub fn forget_known_device(state: State<'_, AppState>, device_id: String) -> CmdResult<Vec<KnownDevice>> {
    state.prefs.update(|p| {
        p.known_devices.retain(|d| d.id != device_id);
        p.routes.retain(|r| r.device_id != device_id);
        p.known_devices.clone()
    })
    .map_err(Into::into)
}
