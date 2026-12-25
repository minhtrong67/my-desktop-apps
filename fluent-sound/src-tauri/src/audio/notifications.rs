//! Native device notifications (IMMNotificationClient): endpoint added / removed / state change /
//! default change. Runs on a dedicated COM thread that owns the registration.

use std::sync::mpsc::{self, Sender};
use std::thread::JoinHandle;

use windows::core::{implement, Result as WinResult, PCWSTR};
use windows::Win32::Foundation::PROPERTYKEY;
use windows::Win32::Media::Audio::{
    EDataFlow, ERole, IMMNotificationClient, IMMNotificationClient_Impl, DEVICE_STATE,
};

use super::{com, device, AudioError, AudioEvent, AudioResult, SharedSink};

#[implement(IMMNotificationClient)]
struct Client {
    sink: SharedSink,
}

impl Client {
    fn fire(&self, reason: &'static str, id: &PCWSTR) {
        let device_id = if id.is_null() { String::new() } else { unsafe { id.to_string().unwrap_or_default() } };
        self.sink.emit(AudioEvent::DevicesChanged { reason, device_id });
    }
}

impl IMMNotificationClient_Impl for Client_Impl {
    fn OnDeviceStateChanged(&self, id: &PCWSTR, _state: DEVICE_STATE) -> WinResult<()> {
        self.fire("state", id);
        Ok(())
    }
    fn OnDeviceAdded(&self, id: &PCWSTR) -> WinResult<()> {
        self.fire("added", id);
        Ok(())
    }
    fn OnDeviceRemoved(&self, id: &PCWSTR) -> WinResult<()> {
        self.fire("removed", id);
        Ok(())
    }
    fn OnDefaultDeviceChanged(&self, _flow: EDataFlow, _role: ERole, id: &PCWSTR) -> WinResult<()> {
        self.fire("default", id);
        Ok(())
    }
    fn OnPropertyValueChanged(&self, _id: &PCWSTR, _key: &PROPERTYKEY) -> WinResult<()> {
        Ok(()) // very chatty (fires for volume/format tweaks); not needed
    }
}

pub struct DeviceWatcher {
    stop: Sender<()>,
    handle: Option<JoinHandle<()>>,
}

impl DeviceWatcher {
    pub fn start(sink: SharedSink) -> AudioResult<Self> {
        let (stop_tx, stop_rx) = mpsc::channel::<()>();
        let (ready_tx, ready_rx) = mpsc::channel::<AudioResult<()>>();
        let handle = std::thread::Builder::new()
            .name("fluent-sound-device-watcher".into())
            .spawn(move || {
                com::ensure();
                let setup = (|| -> AudioResult<_> {
                    let enumerator = device::enumerator()?;
                    let client: IMMNotificationClient = Client { sink }.into();
                    unsafe { enumerator.RegisterEndpointNotificationCallback(&client)? };
                    Ok((enumerator, client))
                })();
                match setup {
                    Ok((enumerator, client)) => {
                        let _ = ready_tx.send(Ok(()));
                        let _ = stop_rx.recv(); // parks until stop (or the sender is dropped)
                        unsafe {
                            let _ = enumerator.UnregisterEndpointNotificationCallback(&client);
                        }
                    }
                    Err(e) => {
                        let _ = ready_tx.send(Err(e));
                    }
                }
            })
            .map_err(|e| AudioError::new("THREAD", e.to_string()))?;
        ready_rx.recv().map_err(|_| AudioError::new("THREAD", "device watcher died during startup"))??;
        Ok(Self { stop: stop_tx, handle: Some(handle) })
    }
}

impl Drop for DeviceWatcher {
    fn drop(&mut self) {
        let _ = self.stop.send(());
        if let Some(h) = self.handle.take() {
            let _ = h.join();
        }
    }
}
