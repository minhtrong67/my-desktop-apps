use crate::capture::Frozen;
use crate::settings::Settings;
use std::collections::{HashMap, HashSet};
use std::sync::atomic::{AtomicBool, AtomicU64};
use std::sync::{Arc, Mutex, RwLock};

pub struct AppState {
    pub settings: RwLock<Settings>,
    /// Frozen screen images; only alive while a capture overlay is open (keeps idle RAM low).
    pub frozen: Mutex<Option<Arc<Frozen>>>,
    /// Encoded images shared with pin/editor windows through the `capture://` protocol.
    pub docs: Mutex<HashMap<u64, Arc<Vec<u8>>>>,
    pub next_id: AtomicU64,
    pub overlay_active: AtomicBool,
    pub display_sig: Mutex<String>,
    pub loaded: Mutex<HashSet<String>>,
}

impl AppState {
    pub fn new(settings: Settings) -> Self {
        Self {
            settings: RwLock::new(settings),
            frozen: Mutex::new(None),
            docs: Mutex::new(HashMap::new()),
            next_id: AtomicU64::new(1),
            overlay_active: AtomicBool::new(false),
            display_sig: Mutex::new(String::new()),
            loaded: Mutex::new(HashSet::new()),
        }
    }
    pub fn settings(&self) -> Settings {
        self.settings.read().unwrap().clone()
    }
}
