//! Endpoint enumeration and property helpers (IMMDeviceEnumerator / IMMDevice).

use std::ffi::c_void;

use windows::core::{GUID, PCWSTR, PWSTR};
use windows::Win32::Devices::FunctionDiscovery::PKEY_Device_FriendlyName;
use windows::Win32::Foundation::PROPERTYKEY;
use windows::Win32::Media::Audio::{
    eCapture, eCommunications, eConsole, eRender, EDataFlow, IMMDevice, IMMDeviceEnumerator,
    MMDeviceEnumerator, DEVICE_STATE, DEVICE_STATEMASK_ALL, DEVICE_STATE_ACTIVE,
    DEVICE_STATE_DISABLED, DEVICE_STATE_NOTPRESENT, DEVICE_STATE_UNPLUGGED,
};
use windows::Win32::System::Com::StructuredStorage::PropVariantToStringAlloc;
use windows::Win32::System::Com::{CoCreateInstance, CoTaskMemFree, CLSCTX_ALL, STGM_READ};
use windows::Win32::UI::Shell::PropertiesSystem::IPropertyStore;

use super::com::{self, wide};
use super::{volume, AudioError, AudioResult};
use crate::models::device::{AudioDevice, DeviceFlow, DeviceKind, DeviceState};

const PKEY_FORM_FACTOR: PROPERTYKEY = PROPERTYKEY {
    fmtid: GUID::from_u128(0x1da5d803_d492_4edd_8c23_e0c0ffee7f0e),
    pid: 0,
};
const PKEY_ENUMERATOR_NAME: PROPERTYKEY = PROPERTYKEY {
    fmtid: GUID::from_u128(0xa45c254e_df1c_4efd_8020_67d146a850e0),
    pid: 24,
};

pub fn flow_to_win(flow: DeviceFlow) -> EDataFlow {
    match flow {
        DeviceFlow::Render => eRender,
        DeviceFlow::Capture => eCapture,
    }
}

pub fn enumerator() -> AudioResult<IMMDeviceEnumerator> {
    com::ensure();
    Ok(unsafe { CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL)? })
}

/// Read and free a COM-allocated wide string.
pub fn take_pwstr(p: PWSTR) -> String {
    if p.is_null() {
        return String::new();
    }
    let s = unsafe { p.to_string().unwrap_or_default() };
    unsafe { CoTaskMemFree(Some(p.0 as *const c_void)) };
    s
}

pub fn device_id(device: &IMMDevice) -> AudioResult<String> {
    Ok(take_pwstr(unsafe { device.GetId()? }))
}

pub fn get_device(id: &str) -> AudioResult<IMMDevice> {
    let e = enumerator()?;
    let w = wide(id);
    unsafe { e.GetDevice(PCWSTR(w.as_ptr())) }.map_err(|_| AudioError::not_found("The audio device"))
}

pub fn default_device_id(flow: DeviceFlow, communications: bool) -> Option<String> {
    let e = enumerator().ok()?;
    let role = if communications { eCommunications } else { eConsole };
    let d = unsafe { e.GetDefaultAudioEndpoint(flow_to_win(flow), role) }.ok()?;
    device_id(&d).ok()
}

fn string_prop(store: &IPropertyStore, key: &PROPERTYKEY) -> Option<String> {
    let pv = unsafe { store.GetValue(key) }.ok()?;
    let p = unsafe { PropVariantToStringAlloc(&pv) }.ok()?;
    let s = take_pwstr(p);
    if s.is_empty() { None } else { Some(s) }
}

fn u32_prop(store: &IPropertyStore, key: &PROPERTYKEY) -> Option<u32> {
    let pv = unsafe { store.GetValue(key) }.ok()?;
    u32::try_from(&pv).ok()
}

pub fn friendly_name(device: &IMMDevice) -> String {
    unsafe { device.OpenPropertyStore(STGM_READ) }
        .ok()
        .and_then(|s| string_prop(&s, &PKEY_Device_FriendlyName))
        .unwrap_or_else(|| "Unknown device".into())
}

pub fn device_state(device: &IMMDevice) -> DeviceState {
    let s: DEVICE_STATE = unsafe { device.GetState() }.unwrap_or(DEVICE_STATE_NOTPRESENT);
    if s == DEVICE_STATE_ACTIVE {
        DeviceState::Active
    } else if s == DEVICE_STATE_DISABLED {
        DeviceState::Disabled
    } else if s == DEVICE_STATE_UNPLUGGED {
        DeviceState::Unplugged
    } else {
        DeviceState::NotPresent
    }
}

fn classify(device: &IMMDevice, flow: DeviceFlow) -> DeviceKind {
    let Ok(store) = (unsafe { device.OpenPropertyStore(STGM_READ) }) else {
        return DeviceKind::Other;
    };
    let enumerator = string_prop(&store, &PKEY_ENUMERATOR_NAME).unwrap_or_default().to_uppercase();
    if enumerator.starts_with("BTH") {
        return DeviceKind::Bluetooth;
    }
    let form = u32_prop(&store, &PKEY_FORM_FACTOR);
    match form {
        Some(1) => DeviceKind::Speakers,
        Some(2) => DeviceKind::LineIn,
        Some(3) => DeviceKind::Headphones,
        Some(4) => DeviceKind::Microphone,
        Some(5) | Some(6) => DeviceKind::Headset,
        Some(8) => DeviceKind::Spdif,
        Some(9) => DeviceKind::Hdmi,
        _ => {
            if enumerator == "USB" {
                DeviceKind::Usb
            } else if flow == DeviceFlow::Capture {
                DeviceKind::Microphone
            } else {
                DeviceKind::Other
            }
        }
    }
}

fn describe(
    device: &IMMDevice,
    flow: DeviceFlow,
    default_id: &Option<String>,
    comms_id: &Option<String>,
) -> Option<AudioDevice> {
    let id = device_id(device).ok()?;
    let state = device_state(device);
    let active = state == DeviceState::Active;
    let (volume, muted) = if active {
        (volume::get_volume(device), volume::get_mute(device))
    } else {
        (None, None)
    };
    let peak = if active && flow == DeviceFlow::Render { volume::get_peak(device) } else { None };
    let kind = classify(device, flow);
    Some(AudioDevice {
        is_default: default_id.as_deref() == Some(id.as_str()),
        is_default_communications: comms_id.as_deref() == Some(id.as_str()),
        name: friendly_name(device),
        flow,
        state,
        kind,
        volume,
        muted,
        peak,
        id,
    })
}

/// Enumerate every endpoint of a flow, including disabled / unplugged ones.
pub fn list_devices(flow: DeviceFlow) -> AudioResult<Vec<AudioDevice>> {
    let e = enumerator()?;
    let coll = unsafe { e.EnumAudioEndpoints(flow_to_win(flow), DEVICE_STATE(DEVICE_STATEMASK_ALL))? };
    let count = unsafe { coll.GetCount()? };
    let default_id = default_device_id(flow, false);
    let comms_id = default_device_id(flow, true);
    let mut out = Vec::with_capacity(count as usize);
    for i in 0..count {
        if let Ok(d) = unsafe { coll.Item(i) } {
            if let Some(info) = describe(&d, flow, &default_id, &comms_id) {
                out.push(info);
            }
        }
    }
    out.sort_by(|a, b| {
        let rank = |d: &AudioDevice| (d.state != DeviceState::Active, !d.is_default);
        rank(a).cmp(&rank(b)).then_with(|| a.name.to_lowercase().cmp(&b.name.to_lowercase()))
    });
    Ok(out)
}

/// Active endpoints only, as raw COM objects (used by session enumeration).
pub fn active_endpoints(flow: DeviceFlow) -> AudioResult<Vec<(String, String, IMMDevice)>> {
    let e = enumerator()?;
    let coll = unsafe { e.EnumAudioEndpoints(flow_to_win(flow), DEVICE_STATE_ACTIVE)? };
    let count = unsafe { coll.GetCount()? };
    let mut out = Vec::new();
    for i in 0..count {
        if let Ok(d) = unsafe { coll.Item(i) } {
            if let Ok(id) = device_id(&d) {
                let name = friendly_name(&d);
                out.push((id, name, d));
            }
        }
    }
    Ok(out)
}
