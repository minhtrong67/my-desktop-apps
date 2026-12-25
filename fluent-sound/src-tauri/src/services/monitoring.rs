//! Session monitor: diffs Windows audio sessions on a configurable interval, publishes
//! structural changes as `audio://sessions` and peak levels as `audio://peaks`, and re-applies
//! saved routing / volumes to applications that (re)appear.
//!
//! Core Audio has no change-notification for peak meters, so a (slow when hidden) poll is
//! unavoidable; structure is diffed so the UI only re-renders when something actually changed.

use std::collections::HashSet;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use std::thread::{JoinHandle, Thread};
use std::time::{Duration, Instant};

use tauri::{AppHandle, Emitter, Manager};

use crate::audio::{com, device, routing, session};
use crate::models::audio_session::SessionSnapshot;
use crate::models::device::DeviceState;
use crate::state::AppState;

pub struct Monitor {
    stop: Arc<AtomicBool>,
    handle: Option<JoinHandle<()>>,
    thread: Thread,
}

impl Monitor {
    pub fn start(app: AppHandle) -> Self {
        let stop = Arc::new(AtomicBool::new(false));
        let s = stop.clone();
        let handle = std::thread::Builder::new()
            .name("fluent-sound-sessions".into())
            .spawn(move || run(app, s))
            .expect("spawn session monitor");
        let thread = handle.thread().clone();
        Self { stop, handle: Some(handle), thread }
    }

    /// Re-evaluate the interval / visibility immediately.
    pub fn wake(&self) {
        self.thread.unpark();
    }
}

impl Drop for Monitor {
    fn drop(&mut self) {
        self.stop.store(true, Ordering::SeqCst);
        self.thread.unpark();
        if let Some(h) = self.handle.take() {
            let _ = h.join();
        }
    }
}

fn strip_peaks(mut s: SessionSnapshot) -> SessionSnapshot {
    for a in s.render.iter_mut().chain(s.capture.iter_mut()) {
        a.peak = 0.0;
        for x in a.sessions.iter_mut() {
            x.peak = 0.0;
        }
    }
    s
}

/// Peak levels are sampled from cached COM meters at ~20 Hz while the window is visible.
const PEAK_STEP: Duration = Duration::from_millis(50);

fn run(app: AppHandle, stop: Arc<AtomicBool>) {
    com::ensure();
    let mut prev: Option<SessionSnapshot> = None;
    let mut seen: HashSet<String> = HashSet::new();
    let mut sent_nonzero = false;

    while !stop.load(Ordering::SeqCst) {
        let Some(state) = app.try_state::<AppState>() else {
            std::thread::park_timeout(Duration::from_millis(250));
            continue;
        };
        let settings = state.settings.get();
        let visible = crate::state::is_visible(&state);
        let active = settings.session_monitoring || visible;
        let mut sampler = None;

        if active {
            if let Ok(snap) = session::snapshot(visible) {
                let stripped = strip_peaks(snap.sessions.clone());
                if prev.as_ref() != Some(&stripped) {
                    let _ = app.emit("audio://sessions", &snap.sessions);
                    prev = Some(stripped);
                }

                // Re-apply saved routing / volume to applications that just (re)appeared.
                let current: HashSet<String> = snap.sessions.render.iter().map(|a| a.id.clone()).collect();
                for app_audio in snap.sessions.render.iter().filter(|a| !seen.contains(&a.id)) {
                    if settings.remember_routing && settings.auto_restore_routing {
                        if let Some(route) = state.prefs.route_for(&app_audio.exe_key) {
                            let target_ok = !route.device_id.is_empty()
                                && route.device_id != app_audio.device_id
                                && device::get_device(&route.device_id)
                                    .map(|d| device::device_state(&d) == DeviceState::Active)
                                    .unwrap_or(false);
                            if target_ok {
                                for pid in &app_audio.pids {
                                    let _ = routing::set_endpoint(*pid, &route.device_id);
                                }
                            }
                        }
                    }
                    if settings.remember_volumes {
                        if let Some(v) = state.prefs.volume_for(&app_audio.exe_key) {
                            let ids: Vec<String> = app_audio.sessions.iter().map(|s| s.id.clone()).collect();
                            let _ = session::set_volume(&ids, v.volume);
                            let _ = session::set_mute(&ids, v.muted);
                        }
                    }
                }
                seen = current;
                sampler = Some(snap.sampler);
            }
        }

        let interval = if visible {
            Duration::from_millis(settings.session_interval_ms.clamp(100, 5000) as u64)
        } else if settings.session_monitoring {
            Duration::from_millis(settings.background_interval_ms.clamp(500, 10_000) as u64)
        } else {
            Duration::from_secs(5)
        };

        // Sleep until the next full snapshot; while visible, publish levels every PEAK_STEP.
        let deadline = Instant::now() + interval;
        while !stop.load(Ordering::SeqCst) {
            let now = Instant::now();
            if now >= deadline {
                break;
            }
            let hidden = !crate::state::is_visible(&state);
            if hidden || sampler.is_none() {
                std::thread::park_timeout(deadline - now);
                if hidden != !crate::state::is_visible(&state) {
                    break; // visibility changed: take a fresh snapshot right away
                }
                continue;
            }
            std::thread::park_timeout(PEAK_STEP.min(deadline - now));
            if let Some(s) = &sampler {
                let p = s.sample();
                let any = p.apps.iter().chain(p.devices.iter()).any(|(_, v)| *v > 0.001);
                if any || sent_nonzero {
                    let _ = app.emit("audio://peaks", p);
                    sent_nonzero = any;
                }
            }
        }
    }
}
