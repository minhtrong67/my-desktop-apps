use crate::settings::{PinRecord, Settings};
use serde::Serialize;
use std::{collections::HashMap, sync::Mutex, time::Instant};

pub struct AreaCover {
    pub label: String,
    pub locked: bool,
}

pub struct WinCover {
    pub label: String,
    pub target: isize,
    pub cover: isize,
    pub shown: bool,
    pub last: (i32, i32, i32, i32),
}

#[derive(Default)]
pub struct Inner {
    pub veiled: bool,
    pub auto_veiled: bool,
    pub prompted: bool,
    pub veiled_at: Option<Instant>,
    pub primary_label: Option<String>,
    pub display_sig: String,
    pub areas: Vec<AreaCover>,
    pub wins: Vec<WinCover>,
    pub seq: u32,
    pub shortcut_map: HashMap<u32, String>,
    pub issues: Vec<ShortcutIssue>,
    pub pin: Option<PinRecord>,
    pub picking: bool,
}

pub struct AppState {
    pub settings: Mutex<Settings>,
    pub inner: Mutex<Inner>,
}

impl AppState {
    pub fn new() -> Self {
        Self { settings: Mutex::new(Settings::default()), inner: Mutex::new(Inner::default()) }
    }
}

#[derive(Serialize, Clone, Debug)]
pub struct ShortcutIssue {
    pub action: String,
    pub message: String,
}

#[derive(Serialize, Clone)]
pub struct AreaDto {
    pub label: String,
    pub locked: bool,
}

#[derive(Serialize, Clone)]
pub struct WinDto {
    pub label: String,
    pub title: String,
}

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct StateDto {
    pub veiled: bool,
    pub auto_veiled: bool,
    pub picking: bool,
    pub areas: Vec<AreaDto>,
    pub windows: Vec<WinDto>,
}
