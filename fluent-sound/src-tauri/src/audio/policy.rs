#![allow(non_snake_case)]
//! Default endpoint selection through the (undocumented but long-stable) `IPolicyConfig`
//! interface, the same one used by the Windows Sound control panel, SoundSwitch and
//! AudioDeviceCmdlets. There is no documented API for changing the default device.

use std::ffi::c_void;

use windows::core::{interface, IUnknown, GUID, HRESULT, PCWSTR};
use windows::Win32::Media::Audio::{eCommunications, eConsole, eMultimedia, ERole};
use windows::Win32::System::Com::{CoCreateInstance, CLSCTX_ALL};

use super::com::{self, wide};
use super::{AudioError, AudioResult};
use crate::models::device::DeviceFlow;

const CLSID_POLICY_CONFIG_CLIENT: GUID = GUID::from_u128(0x870af99c_171d_4f9e_af0d_e63df40c2bc9);

#[interface("f8679f50-850a-41cf-9c72-430f290290c8")]
unsafe trait IPolicyConfig: IUnknown {
    fn GetMixFormat(&self, name: PCWSTR, format: *mut *mut c_void) -> HRESULT;
    fn GetDeviceFormat(&self, name: PCWSTR, default: i32, format: *mut *mut c_void) -> HRESULT;
    fn ResetDeviceFormat(&self, name: PCWSTR) -> HRESULT;
    fn SetDeviceFormat(&self, name: PCWSTR, endpoint: *mut c_void, mix: *mut c_void) -> HRESULT;
    fn GetProcessingPeriod(&self, name: PCWSTR, default: i32, default_period: *mut i64, min_period: *mut i64) -> HRESULT;
    fn SetProcessingPeriod(&self, name: PCWSTR, period: *mut i64) -> HRESULT;
    fn GetShareMode(&self, name: PCWSTR, mode: *mut c_void) -> HRESULT;
    fn SetShareMode(&self, name: PCWSTR, mode: *mut c_void) -> HRESULT;
    fn GetPropertyValue(&self, name: PCWSTR, fx: i32, key: *const c_void, value: *mut c_void) -> HRESULT;
    fn SetPropertyValue(&self, name: PCWSTR, fx: i32, key: *const c_void, value: *mut c_void) -> HRESULT;
    fn SetDefaultEndpoint(&self, name: PCWSTR, role: ERole) -> HRESULT;
    fn SetEndpointVisibility(&self, name: PCWSTR, visible: i32) -> HRESULT;
}

/// Make `device_id` the default device. `communications = true` sets only the
/// "Default communication device" role; otherwise Console + Multimedia (what Windows does).
pub fn set_default_device(device_id: &str, _flow: DeviceFlow, communications: bool) -> AudioResult<()> {
    com::ensure();
    let policy: IPolicyConfig = unsafe { CoCreateInstance(&CLSID_POLICY_CONFIG_CLIENT, None, CLSCTX_ALL) }
        .map_err(|_| AudioError::new("POLICY_UNAVAILABLE", "Windows blocked access to audio policy."))?;
    let id = wide(device_id);
    let roles: &[ERole] = if communications { &[eCommunications] } else { &[eConsole, eMultimedia] };
    for role in roles {
        unsafe { policy.SetDefaultEndpoint(PCWSTR(id.as_ptr()), *role) }.ok()?;
    }
    Ok(())
}
