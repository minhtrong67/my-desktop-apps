//! Windows Core Audio engine. Nothing in this module depends on Tauri: events leave through
//! [`EventSink`], which keeps the engine testable and the COM code isolated.

pub mod com;
pub mod device;
pub mod equalizer;
pub mod icon;
pub mod microphone;
pub mod notifications;
pub mod playback;
pub mod policy;
pub mod process;
pub mod recording;
pub mod routing;
pub mod session;
pub mod volume;

use serde::Serialize;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AudioError {
    pub code: String,
    pub message: String,
}

impl AudioError {
    pub fn new(code: &str, message: impl Into<String>) -> Self {
        Self { code: code.into(), message: message.into() }
    }
    pub fn not_found(what: &str) -> Self {
        Self::new("NOT_FOUND", format!("{what} wasn't found."))
    }
}

impl From<windows::core::Error> for AudioError {
    fn from(e: windows::core::Error) -> Self {
        Self { code: format!("0x{:08X}", e.code().0 as u32), message: e.message().trim().to_string() }
    }
}

impl std::fmt::Display for AudioError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(f, "{} ({})", self.message, self.code)
    }
}

pub type AudioResult<T> = Result<T, AudioError>;

/// Events produced by background audio threads.
#[allow(dead_code)]
#[derive(Debug, Clone)]
pub enum AudioEvent {
    /// Endpoint added/removed/state change/default change.
    DevicesChanged { reason: &'static str, device_id: String },
    /// Latest microphone peak (0..=1 linear) and dBFS.
    MicLevel { peak: f32, db: f32, clipped: bool },
    /// Microphone monitoring ended unexpectedly.
    MicStopped { reason: String },
    /// Equalizer engine stopped unexpectedly.
    EqStopped { reason: String },
}

pub trait EventSink: Send + Sync + 'static {
    fn emit(&self, event: AudioEvent);
}

pub type SharedSink = std::sync::Arc<dyn EventSink>;

impl From<String> for AudioError {
    fn from(message: String) -> Self {
        Self { code: "ERROR".into(), message }
    }
}
