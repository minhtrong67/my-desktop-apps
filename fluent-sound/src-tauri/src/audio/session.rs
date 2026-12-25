//! Audio session enumeration and control (IAudioSessionManager2 / IAudioSessionControl2 /
//! ISimpleAudioVolume / IAudioMeterInformation), across every active endpoint.

use std::collections::BTreeMap;

use windows::core::Interface;
use windows::Win32::Media::Audio::Endpoints::IAudioMeterInformation;
use windows::Win32::Media::Audio::{
    AudioSessionStateActive, AudioSessionStateExpired, IAudioSessionControl, IAudioSessionControl2,
    IAudioSessionManager2, ISimpleAudioVolume,
};
use windows::Win32::System::Com::CLSCTX_ALL;

use super::{device, icon, process, routing, volume, AudioError, AudioResult};
use crate::models::audio_session::{AppAudio, PeakUpdate, SessionInfo, SessionSnapshot, SessionState};
use crate::models::device::DeviceFlow;

/// Result of one enumeration pass.
pub struct Snapshot {
    pub sessions: SessionSnapshot,
    /// Cached meters for cheap high-rate level sampling between full snapshots.
    pub sampler: PeakSampler,
}

/// Holds the COM meters of the last snapshot so levels can be read ~20×/s without re-enumerating.
/// Lives on the monitor thread only (COM objects are not `Send`).
#[derive(Default)]
pub struct PeakSampler {
    apps: Vec<(String, Vec<IAudioMeterInformation>)>,
    devices: Vec<(String, IAudioMeterInformation)>,
}

impl PeakSampler {
    pub fn sample(&self) -> PeakUpdate {
        let read = |m: &IAudioMeterInformation| unsafe { m.GetPeakValue() }.unwrap_or(0.0);
        PeakUpdate {
            apps: self.apps.iter().map(|(id, ms)| (id.clone(), ms.iter().map(read).fold(0.0_f32, f32::max))).collect(),
            devices: self.devices.iter().map(|(id, m)| (id.clone(), read(m))).collect(),
        }
    }
}

struct Raw {
    info: SessionInfo,
    display_name: String,
    control: IAudioSessionControl,
    meter: Option<IAudioMeterInformation>,
}

fn read_session(endpoint_id: &str, ctl: IAudioSessionControl) -> Option<Raw> {
    let ctl2: IAudioSessionControl2 = ctl.cast().ok()?;
    let state = match unsafe { ctl.GetState() }.ok()? {
        s if s == AudioSessionStateActive => SessionState::Active,
        s if s == AudioSessionStateExpired => SessionState::Expired,
        _ => SessionState::Inactive,
    };
    if state == SessionState::Expired {
        return None;
    }
    let is_system = unsafe { ctl2.IsSystemSoundsSession() }.0 == 0;
    let pid = unsafe { ctl2.GetProcessId() }.unwrap_or(0);
    if pid == 0 && !is_system {
        return None;
    }
    let instance = device::take_pwstr(unsafe { ctl2.GetSessionInstanceIdentifier() }.ok()?);
    let display_name = unsafe { ctl.GetDisplayName() }.map(device::take_pwstr).unwrap_or_default();
    let simple: Option<ISimpleAudioVolume> = ctl.cast().ok();
    let (vol, muted) = match &simple {
        Some(s) => (
            unsafe { s.GetMasterVolume() }.unwrap_or(1.0),
            unsafe { s.GetMute() }.map(|b| b.as_bool()).unwrap_or(false),
        ),
        None => (1.0, false),
    };
    let meter = ctl.cast::<IAudioMeterInformation>().ok();
    let peak = meter.as_ref().and_then(|m| unsafe { m.GetPeakValue() }.ok()).unwrap_or(0.0);
    Some(Raw {
        info: SessionInfo { id: format!("{endpoint_id}|{instance}"), pid, state, volume: vol, muted, peak, is_system },
        display_name,
        control: ctl,
        meter,
    })
}

fn sessions_of(endpoint_id: &str, dev: &windows::Win32::Media::Audio::IMMDevice) -> Vec<Raw> {
    let mut out = Vec::new();
    let Ok(mgr) = (unsafe { dev.Activate::<IAudioSessionManager2>(CLSCTX_ALL, None) }) else {
        return out;
    };
    let Ok(en) = (unsafe { mgr.GetSessionEnumerator() }) else { return out };
    let count = unsafe { en.GetCount() }.unwrap_or(0);
    for i in 0..count {
        if let Ok(ctl) = unsafe { en.GetSession(i) } {
            if let Some(raw) = read_session(endpoint_id, ctl) {
                out.push(raw);
            }
        }
    }
    out
}

fn group(
    flow: DeviceFlow,
    endpoint_id: &str,
    endpoint_name: &str,
    raws: Vec<Raw>,
    with_routing: bool,
    sampler: &mut PeakSampler,
) -> Vec<AppAudio> {
    let mut groups: BTreeMap<String, (Vec<Raw>, Option<String>)> = BTreeMap::new();
    for raw in raws {
        let path = if raw.info.is_system { None } else { process::exe_path(raw.info.pid) };
        let key = if raw.info.is_system {
            "system".to_string()
        } else {
            path.clone().map(|p| p.to_lowercase()).unwrap_or_else(|| format!("pid:{}", raw.info.pid))
        };
        groups.entry(key).or_insert_with(|| (Vec::new(), path)).0.push(raw);
    }

    let mut apps = Vec::new();
    for (key, (raws, path)) in groups {
        let is_system = key == "system";
        let process_name = match (&path, is_system) {
            (_, true) => "System sounds".to_string(),
            (Some(p), _) => process::file_name(p),
            (None, _) => format!("pid {}", raws[0].info.pid),
        };
        let session_title = raws
            .iter()
            .map(|r| r.display_name.trim())
            .find(|n| !n.is_empty() && !n.starts_with('@'))
            .map(str::to_string);
        let name = if is_system {
            "System sounds".to_string()
        } else {
            path.as_deref()
                .and_then(process::file_description)
                .or(session_title)
                .or_else(|| path.as_deref().map(process::file_stem))
                .unwrap_or_else(|| process_name.clone())
        };
        let mut pids: Vec<u32> = raws.iter().map(|r| r.info.pid).filter(|p| *p != 0).collect();
        pids.sort_unstable();
        pids.dedup();
        let muted = raws.iter().all(|r| r.info.muted);
        let any_active = raws.iter().any(|r| r.info.state == SessionState::Active);
        let volume = raws.iter().map(|r| r.info.volume).fold(0.0_f32, f32::max);
        let peak = raws.iter().map(|r| r.info.peak).fold(0.0_f32, f32::max);
        let routed = with_routing && pids.iter().any(|pid| routing::is_routed(*pid));
        let state = if muted { "muted" } else if any_active { "active" } else { "inactive" };
        let id = format!("{}:{}@{}", if flow == DeviceFlow::Render { "r" } else { "c" }, key, endpoint_id);
        sampler.apps.push((id.clone(), raws.iter().filter_map(|r| r.meter.clone()).collect()));
        apps.push(AppAudio {
            id,
            exe_key: key,
            name,
            process_name,
            pids,
            flow,
            device_id: endpoint_id.to_string(),
            device_name: endpoint_name.to_string(),
            state: state.into(),
            volume,
            muted,
            peak,
            routed,
            icon: path.as_deref().and_then(icon::icon_data_url),
            sessions: raws.into_iter().map(|r| r.info).collect(),
        });
    }
    apps
}

/// Enumerate every session on every active endpoint of both flows.
pub fn snapshot(with_capture: bool) -> AudioResult<Snapshot> {
    let mut render = Vec::new();
    let mut sampler = PeakSampler::default();
    for (id, name, dev) in device::active_endpoints(DeviceFlow::Render)? {
        if let Some(m) = volume::peak_meter(&dev) {
            sampler.devices.push((id.clone(), m));
        }
        render.extend(group(DeviceFlow::Render, &id, &name, sessions_of(&id, &dev), true, &mut sampler));
    }
    let mut capture = Vec::new();
    if with_capture {
        for (id, name, dev) in device::active_endpoints(DeviceFlow::Capture)? {
            capture.extend(group(DeviceFlow::Capture, &id, &name, sessions_of(&id, &dev), false, &mut sampler));
        }
    }
    sort_apps(&mut render);
    sort_apps(&mut capture);
    Ok(Snapshot { sessions: SessionSnapshot { render, capture }, sampler })
}

fn sort_apps(apps: &mut [AppAudio]) {
    apps.sort_by(|a, b| a.name.to_lowercase().cmp(&b.name.to_lowercase()).then_with(|| a.id.cmp(&b.id)));
}

/// Run `f` for every live session whose id is in `ids` (ids are `<endpointId>|<instanceId>`).
fn with_sessions(ids: &[String], mut f: impl FnMut(&Raw) -> AudioResult<()>) -> AudioResult<usize> {
    let mut hits = 0;
    let mut endpoints: Vec<&str> = ids.iter().filter_map(|i| i.split_once('|').map(|(e, _)| e)).collect();
    endpoints.sort_unstable();
    endpoints.dedup();
    for endpoint_id in endpoints {
        let dev = device::get_device(endpoint_id)?;
        for raw in sessions_of(endpoint_id, &dev) {
            if ids.iter().any(|i| *i == raw.info.id) {
                f(&raw)?;
                hits += 1;
            }
        }
    }
    if hits == 0 {
        return Err(AudioError::new("SESSION_GONE", "That app stopped playing audio."));
    }
    Ok(hits)
}

pub fn set_volume(ids: &[String], scalar: f32) -> AudioResult<()> {
    with_sessions(ids, |raw| {
        let s: ISimpleAudioVolume = raw.control.cast()?;
        unsafe { s.SetMasterVolume(scalar.clamp(0.0, 1.0), std::ptr::null())? };
        Ok(())
    })
    .map(|_| ())
}

pub fn set_mute(ids: &[String], muted: bool) -> AudioResult<()> {
    with_sessions(ids, |raw| {
        let s: ISimpleAudioVolume = raw.control.cast()?;
        unsafe { s.SetMute(muted, std::ptr::null())? };
        Ok(())
    })
    .map(|_| ())
}

/// Read back the state of the given sessions (used to confirm writes).
pub fn read_back(ids: &[String]) -> AudioResult<Vec<SessionInfo>> {
    let mut out = Vec::new();
    with_sessions(ids, |raw| {
        out.push(raw.info.clone());
        Ok(())
    })?;
    Ok(out)
}
