use std::time::{Duration, Instant};

use serde::Serialize;
use tauri::State;

use crate::audio::equalizer::EqEngine;
use crate::audio::microphone::MicMonitor;
use crate::audio::{device, routing, session, volume, AudioError, AudioResult};
use crate::models::audio_session::{AppAudio, SessionSnapshot};
use crate::models::device::DeviceState;
use crate::models::routing::{RouteRequest, RouteResult, RoutingCapability, SavedRoute};
use crate::state::AppState;

type CmdResult<T> = Result<T, AudioError>;

async fn blocking<T: Send + 'static>(f: impl FnOnce() -> AudioResult<T> + Send + 'static) -> CmdResult<T> {
    tauri::async_runtime::spawn_blocking(f)
        .await
        .map_err(|e| AudioError::new("THREAD", e.to_string()))?
}

#[tauri::command]
pub async fn get_active_audio_sessions() -> CmdResult<SessionSnapshot> {
    blocking(|| Ok(session::snapshot(true)?.sessions)).await
}

#[tauri::command]
pub async fn get_audio_session_details(app_id: String) -> CmdResult<AppAudio> {
    blocking(move || {
        let snap = session::snapshot(true)?.sessions;
        snap.render
            .into_iter()
            .chain(snap.capture)
            .find(|a| a.id == app_id)
            .ok_or_else(|| AudioError::not_found("The application's audio session"))
    })
    .await
}

/// Sets the volume of every session of an app and returns the value read back from Windows.
#[tauri::command]
pub async fn set_audio_session_volume(
    state: State<'_, AppState>,
    session_ids: Vec<String>,
    exe_key: Option<String>,
    volume: f32,
) -> CmdResult<f32> {
    let ids = session_ids.clone();
    let confirmed = blocking(move || {
        session::set_volume(&ids, volume)?;
        let back = session::read_back(&ids)?;
        Ok(back.iter().map(|s| s.volume).fold(0.0_f32, f32::max))
    })
    .await?;
    if let Some(key) = exe_key {
        if state.settings.get().remember_volumes {
            let _ = state.prefs.update(|p| {
                let e = p.volumes.entry(key).or_insert(crate::models::settings::SavedVolume { volume: confirmed, muted: false });
                e.volume = confirmed;
            });
        }
    }
    Ok(confirmed)
}

#[tauri::command]
pub async fn set_audio_session_mute(
    state: State<'_, AppState>,
    session_ids: Vec<String>,
    exe_key: Option<String>,
    muted: bool,
) -> CmdResult<bool> {
    let ids = session_ids.clone();
    let confirmed = blocking(move || {
        session::set_mute(&ids, muted)?;
        let back = session::read_back(&ids)?;
        Ok(back.iter().all(|s| s.muted))
    })
    .await?;
    if let Some(key) = exe_key {
        if state.settings.get().remember_volumes {
            let _ = state.prefs.update(|p| {
                let e = p.volumes.entry(key).or_insert(crate::models::settings::SavedVolume { volume: 1.0, muted: confirmed });
                e.muted = confirmed;
            });
        }
    }
    Ok(confirmed)
}

#[tauri::command]
pub async fn get_routing_capability() -> CmdResult<RoutingCapability> {
    blocking(|| {
        Ok(match routing::is_supported() {
            Ok(()) => RoutingCapability {
                supported: true,
                detail: "Per-app output routing is available (Windows audio policy).".into(),
            },
            Err(e) => RoutingCapability { supported: false, detail: e.message },
        })
    })
    .await
}

fn route_blocking(
    req: RouteRequest,
    remember: bool,
    store: &crate::storage::preferences::PrefsStore,
) -> AudioResult<RouteResult> {
    routing::is_supported()?;
    if req.pids.is_empty() {
        return Err(AudioError::new("NO_SESSION", "No running audio process to route."));
    }
    let target = req.device_id.clone();
    let target_name = if target.is_empty() {
        String::new()
    } else {
        let d = device::get_device(&target)?;
        if device::device_state(&d) != DeviceState::Active {
            return Err(AudioError::new("DEVICE_OFFLINE", "That device is offline."));
        }
        device::friendly_name(&d)
    };

    for pid in &req.pids {
        routing::set_endpoint(*pid, &target)?;
    }
    // Confirm: read the assignment back from Windows before reporting success.
    for pid in &req.pids {
        let got = routing::get_endpoint(*pid)?;
        let ok = match (&got, target.is_empty()) {
            (None, true) => true,
            (Some(g), false) => g.eq_ignore_ascii_case(&target),
            _ => false,
        };
        if !ok {
            return Err(AudioError::new(
                "ROUTE_NOT_CONFIRMED",
                "Windows didn't accept the change.",
            ));
        }
    }

    if remember {
        let _ = if target.is_empty() {
            store.remove_route(&req.exe_key)
        } else {
            store.set_route(SavedRoute {
                exe_key: req.exe_key.clone(),
                app_name: req.app_name.clone(),
                device_id: target.clone(),
                device_name: target_name,
            })
        };
    }

    // Did the live stream follow? Windows usually moves it within a moment.
    let want = if target.is_empty() { device::default_device_id(crate::models::device::DeviceFlow::Render, false) } else { Some(target.clone()) };
    let deadline = Instant::now() + Duration::from_millis(2500);
    let mut moved = false;
    while Instant::now() < deadline {
        if let (Ok(snap), Some(want)) = (session::snapshot(false), want.as_ref()) {
            moved = snap
                .sessions
                .render
                .iter()
                .filter(|a| a.exe_key == req.exe_key)
                .all(|a| a.device_id.eq_ignore_ascii_case(want))
                && snap.sessions.render.iter().any(|a| a.exe_key == req.exe_key);
            if moved {
                break;
            }
        }
        std::thread::sleep(Duration::from_millis(150));
    }
    let message = if moved {
        "Now playing on the new device.".to_string()
    } else {
        "Saved. Pause and resume playback to apply.".to_string()
    };
    Ok(RouteResult { confirmed: true, moved, message })
}

#[tauri::command]
pub async fn route_application(state: State<'_, AppState>, request: RouteRequest) -> CmdResult<RouteResult> {
    let remember = state.settings.get().remember_routing;
    let prefs = state.prefs.clone();
    blocking(move || route_blocking(request, remember, &prefs)).await
}

#[tauri::command]
pub async fn reset_all_routing(state: State<'_, AppState>) -> CmdResult<()> {
    routing::clear_all()?;
    state.prefs.update(|p| p.routes.clear())?;
    Ok(())
}

#[tauri::command]
pub async fn get_audio_meter(device_id: String) -> CmdResult<f32> {
    blocking(move || {
        let d = device::get_device(&device_id)?;
        Ok(volume::get_peak(&d).unwrap_or(0.0))
    })
    .await
}

#[tauri::command]
pub async fn start_microphone_monitoring(state: State<'_, AppState>, device_id: Option<String>) -> CmdResult<()> {
    let fps = state.settings.get().mic_meter_fps;
    let sink = state.sink.clone();
    // Stop any previous monitor first (joins its thread).
    let old = state.mic.lock().unwrap().take();
    let monitor = blocking(move || {
        drop(old);
        MicMonitor::start(device_id, fps, sink)
    })
    .await?;
    *state.mic.lock().unwrap() = Some(monitor);
    Ok(())
}

#[tauri::command]
pub async fn stop_microphone_monitoring(state: State<'_, AppState>) -> CmdResult<()> {
    let old = state.mic.lock().unwrap().take();
    blocking(move || {
        drop(old);
        Ok(())
    })
    .await
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct EqStatus {
    pub running: bool,
    pub source_id: String,
    pub target_id: String,
}

#[tauri::command]
pub fn get_equalizer_status(state: State<'_, AppState>) -> EqStatus {
    match state.eq.lock().unwrap().as_ref() {
        Some(e) => EqStatus { running: true, source_id: e.source_id.clone(), target_id: e.target_id.clone() },
        None => EqStatus { running: false, source_id: String::new(), target_id: String::new() },
    }
}

pub fn start_eq_from_settings(state: &AppState, source: String, target: String) -> AudioResult<()> {
    let eq = state.settings.get().eq;
    let sink = state.sink.clone();
    let old = state.eq.lock().unwrap().take();
    drop(old);
    let engine = EqEngine::start(source, target, eq.gains, eq.enabled, sink)?;
    *state.eq.lock().unwrap() = Some(engine);
    Ok(())
}

#[tauri::command]
pub async fn start_equalizer(state: State<'_, AppState>, source_id: String, target_id: String) -> CmdResult<EqStatus> {
    let (s, t) = (source_id.clone(), target_id.clone());
    state.settings.update(|st| {
        st.eq.source_device_id = s;
        st.eq.target_device_id = t;
    })?;
    start_eq_from_settings(&state, source_id.clone(), target_id.clone())?;
    Ok(EqStatus { running: true, source_id, target_id })
}

#[tauri::command]
pub async fn stop_equalizer(state: State<'_, AppState>) -> CmdResult<()> {
    let old = state.eq.lock().unwrap().take();
    blocking(move || {
        drop(old);
        Ok(())
    })
    .await
}

#[tauri::command]
pub fn set_equalizer(state: State<'_, AppState>, gains: [f32; 5], enabled: bool, preset: String) -> CmdResult<()> {
    let g = gains.map(|v| v.clamp(-12.0, 12.0));
    state.settings.update(|s| {
        s.eq.gains = g;
        s.eq.enabled = enabled;
        s.eq.preset = preset;
    })?;
    if let Some(e) = state.eq.lock().unwrap().as_ref() {
        e.set_gains(g);
        e.set_enabled(enabled);
    }
    Ok(())
}
