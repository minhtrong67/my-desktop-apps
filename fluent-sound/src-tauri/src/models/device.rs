use serde::{Deserialize, Serialize};

#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum DeviceFlow {
    Render,
    Capture,
}

#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub enum DeviceState {
    Active,
    Disabled,
    NotPresent,
    Unplugged,
}

#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub enum DeviceKind {
    Speakers,
    Headphones,
    Headset,
    Hdmi,
    Usb,
    Bluetooth,
    Microphone,
    LineIn,
    Spdif,
    Other,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct AudioDevice {
    pub id: String,
    pub name: String,
    pub flow: DeviceFlow,
    pub state: DeviceState,
    pub kind: DeviceKind,
    pub is_default: bool,
    pub is_default_communications: bool,
    /// Master volume scalar 0.0..=1.0 (None when unavailable, e.g. disconnected).
    pub volume: Option<f32>,
    pub muted: Option<bool>,
    /// Peak level 0.0..=1.0 (render devices only, active devices only).
    pub peak: Option<f32>,
}

/// A device remembered by Fluent Sound (kept even while disconnected).
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct KnownDevice {
    pub id: String,
    pub name: String,
    pub flow: DeviceFlow,
    pub kind: DeviceKind,
    pub last_seen: u64,
}

/// Snapshot of both device lists, sent to the UI.
#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[serde(rename_all = "camelCase")]
pub struct DeviceSnapshot {
    pub playback: Vec<AudioDevice>,
    pub recording: Vec<AudioDevice>,
}
