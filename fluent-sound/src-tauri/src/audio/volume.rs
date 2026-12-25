//! Endpoint (master) volume, mute and peak meter.

use windows::Win32::Media::Audio::Endpoints::{IAudioEndpointVolume, IAudioMeterInformation};
use windows::Win32::Media::Audio::IMMDevice;
use windows::Win32::System::Com::CLSCTX_ALL;

use super::{device, AudioResult};

fn endpoint_volume(d: &IMMDevice) -> Option<IAudioEndpointVolume> {
    unsafe { d.Activate::<IAudioEndpointVolume>(CLSCTX_ALL, None) }.ok()
}

pub fn get_volume(d: &IMMDevice) -> Option<f32> {
    unsafe { endpoint_volume(d)?.GetMasterVolumeLevelScalar() }.ok()
}

pub fn get_mute(d: &IMMDevice) -> Option<bool> {
    unsafe { endpoint_volume(d)?.GetMute() }.ok().map(|b| b.as_bool())
}

pub fn peak_meter(d: &IMMDevice) -> Option<IAudioMeterInformation> {
    unsafe { d.Activate::<IAudioMeterInformation>(CLSCTX_ALL, None) }.ok()
}

pub fn get_peak(d: &IMMDevice) -> Option<f32> {
    unsafe { peak_meter(d)?.GetPeakValue() }.ok()
}

pub fn set_master_volume(device_id: &str, scalar: f32) -> AudioResult<()> {
    let d = device::get_device(device_id)?;
    let ev = unsafe { d.Activate::<IAudioEndpointVolume>(CLSCTX_ALL, None)? };
    unsafe { ev.SetMasterVolumeLevelScalar(scalar.clamp(0.0, 1.0), std::ptr::null())? };
    Ok(())
}

pub fn set_master_mute(device_id: &str, muted: bool) -> AudioResult<()> {
    let d = device::get_device(device_id)?;
    let ev = unsafe { d.Activate::<IAudioEndpointVolume>(CLSCTX_ALL, None)? };
    unsafe { ev.SetMute(muted, std::ptr::null())? };
    Ok(())
}
