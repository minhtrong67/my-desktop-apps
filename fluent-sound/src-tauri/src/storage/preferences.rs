use std::path::PathBuf;
use std::sync::Mutex;

use super::write_json_atomic;
use crate::models::device::KnownDevice;
use crate::models::routing::SavedRoute;
use crate::models::settings::{EqPreset, Preferences, SavedVolume};

pub struct PrefsStore {
    path: PathBuf,
    inner: Mutex<Preferences>,
}

impl PrefsStore {
    pub fn load(dir: PathBuf) -> Self {
        let path = dir.join("preferences.json");
        let inner = std::fs::read(&path)
            .ok()
            .and_then(|b| serde_json::from_slice::<Preferences>(&b).ok())
            .unwrap_or_default();
        Self { path, inner: Mutex::new(inner) }
    }

    pub fn get(&self) -> Preferences {
        self.inner.lock().unwrap().clone()
    }

    pub fn update<R>(&self, f: impl FnOnce(&mut Preferences) -> R) -> Result<R, String> {
        let mut g = self.inner.lock().unwrap();
        let r = f(&mut g);
        write_json_atomic(&self.path, &*g)?;
        Ok(r)
    }

    pub fn route_for(&self, exe_key: &str) -> Option<SavedRoute> {
        self.inner.lock().unwrap().routes.iter().find(|r| r.exe_key == exe_key).cloned()
    }

    pub fn volume_for(&self, exe_key: &str) -> Option<SavedVolume> {
        self.inner.lock().unwrap().volumes.get(exe_key).copied()
    }

    pub fn set_route(&self, route: SavedRoute) -> Result<(), String> {
        self.update(|p| {
            p.routes.retain(|r| r.exe_key != route.exe_key);
            p.routes.push(route);
        })
    }

    pub fn remove_route(&self, exe_key: &str) -> Result<(), String> {
        self.update(|p| p.routes.retain(|r| r.exe_key != exe_key))
    }

    /// Insert or refresh devices that are currently present. Offline ones are never dropped here.
    pub fn upsert_known(&self, seen: &[KnownDevice]) -> Result<(), String> {
        self.update(|p| {
            for d in seen {
                match p.known_devices.iter_mut().find(|k| k.id == d.id) {
                    Some(k) => *k = d.clone(),
                    None => p.known_devices.push(d.clone()),
                }
            }
        })
    }

    pub fn save_preset(&self, preset: EqPreset) -> Result<(), String> {
        self.update(|p| {
            p.eq_presets.retain(|x| x.name != preset.name);
            p.eq_presets.push(preset);
        })
    }
}
