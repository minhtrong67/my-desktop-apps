//! Recording (capture) endpoints.

use super::{device, AudioResult};
use crate::models::device::{AudioDevice, DeviceFlow};

pub fn list() -> AudioResult<Vec<AudioDevice>> {
    device::list_devices(DeviceFlow::Capture)
}
