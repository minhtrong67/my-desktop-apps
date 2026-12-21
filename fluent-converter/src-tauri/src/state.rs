use crate::models::Task;
use crate::settings::Settings;
use rusqlite::Connection;
use std::collections::{HashMap, HashSet};
use std::path::PathBuf;
use std::sync::atomic::{AtomicU64, AtomicUsize};
use std::sync::{Arc, Mutex};
use tokio::sync::{watch, Semaphore};

pub struct AppState {
    pub db: Mutex<Connection>,
    pub settings: Mutex<Settings>,
    pub settings_path: PathBuf,
    pub db_path: PathBuf,
    pub resource_dir: Option<PathBuf>,
    /// Folder for components installed by the app (per-user, not roaming).
    pub tools_dir: PathBuf,
    pub installs: Mutex<HashMap<String, watch::Sender<bool>>>,
    pub tasks: Mutex<Vec<Task>>,
    pub cancels: Mutex<HashMap<String, watch::Sender<bool>>>,
    pub reserved: Mutex<HashSet<PathBuf>>,
    pub sem: Arc<Semaphore>,
    pub limit: AtomicUsize,
    pub counter: AtomicU64,
}

/// Lock helper that survives a poisoned mutex (a panicking worker must not brick the app).
pub fn lock<T>(m: &Mutex<T>) -> std::sync::MutexGuard<'_, T> {
    m.lock().unwrap_or_else(|e| e.into_inner())
}
