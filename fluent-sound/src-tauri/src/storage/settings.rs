use std::path::PathBuf;
use std::sync::Mutex;

use super::write_json_atomic;
use crate::models::settings::AppSettings;

pub struct SettingsStore {
    path: PathBuf,
    inner: Mutex<AppSettings>,
}

impl SettingsStore {
    pub fn load(dir: PathBuf) -> Self {
        let path = dir.join("settings.json");
        let inner = std::fs::read(&path)
            .ok()
            .and_then(|b| serde_json::from_slice::<AppSettings>(&b).ok())
            .unwrap_or_default();
        Self { path, inner: Mutex::new(inner) }
    }

    pub fn get(&self) -> AppSettings {
        self.inner.lock().unwrap().clone()
    }

    pub fn replace(&self, new: AppSettings) -> Result<AppSettings, String> {
        let mut g = self.inner.lock().unwrap();
        *g = new;
        write_json_atomic(&self.path, &*g)?;
        Ok(g.clone())
    }

    pub fn update(&self, f: impl FnOnce(&mut AppSettings)) -> Result<AppSettings, String> {
        let mut g = self.inner.lock().unwrap();
        f(&mut g);
        write_json_atomic(&self.path, &*g)?;
        Ok(g.clone())
    }
}
