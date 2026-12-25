use serde::{Deserialize, Serialize};

use super::device::DeviceFlow;

#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub enum SessionState {
    Active,
    Inactive,
    Expired,
}

/// One raw Windows audio session (a single IAudioSessionControl).
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct SessionInfo {
    /// `<endpointId>|<sessionInstanceId>` — stable while the session exists.
    pub id: String,
    pub pid: u32,
    pub state: SessionState,
    pub volume: f32,
    pub muted: bool,
    pub peak: f32,
    pub is_system: bool,
}

/// An application, i.e. every session of one executable on one endpoint.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct AppAudio {
    /// `<flow>:<exeKey>@<endpointId>`
    pub id: String,
    /// Lowercase executable path (or `system` for system sounds). Used to persist routing.
    pub exe_key: String,
    pub name: String,
    pub process_name: String,
    pub pids: Vec<u32>,
    pub flow: DeviceFlow,
    pub device_id: String,
    pub device_name: String,
    /// `active` | `inactive` | `muted` (UI adds `noSession` for saved-only apps).
    pub state: String,
    pub volume: f32,
    pub muted: bool,
    pub peak: f32,
    /// True when Windows holds an explicit per-app output device for this process.
    pub routed: bool,
    pub icon: Option<String>,
    pub sessions: Vec<SessionInfo>,
}

#[derive(Serialize, Deserialize, Clone, Debug, Default, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct SessionSnapshot {
    pub render: Vec<AppAudio>,
    pub capture: Vec<AppAudio>,
}

/// Lightweight high-frequency update (peak meters only).
#[derive(Serialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct PeakUpdate {
    pub apps: Vec<(String, f32)>,
    pub devices: Vec<(String, f32)>,
}
