//! Live microphone level meter: a real shared-mode WASAPI capture stream; the peak is measured on
//! the captured samples (dBFS). The stream only exists while monitoring is started.

use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use std::thread::JoinHandle;
use std::time::{Duration, Instant};

use windows::Win32::Media::Audio::{
    eCapture, eConsole, IAudioCaptureClient, IAudioClient, AUDCLNT_BUFFERFLAGS_SILENT,
    AUDCLNT_SHAREMODE_SHARED, AUDCLNT_STREAMFLAGS_AUTOCONVERTPCM, AUDCLNT_STREAMFLAGS_EVENTCALLBACK,
    AUDCLNT_STREAMFLAGS_SRC_DEFAULT_QUALITY, WAVEFORMATEX,
};
use windows::Win32::System::Com::{CoTaskMemFree, CLSCTX_ALL};
use windows::Win32::System::Threading::{CreateEventW, WaitForSingleObject};
use windows::Win32::Foundation::CloseHandle;

use super::{com, device, AudioError, AudioEvent, AudioResult, SharedSink};

const WAVE_FORMAT_IEEE_FLOAT: u16 = 3;

pub fn to_db(peak: f32) -> f32 {
    if peak <= 0.000_031_6 { -90.0 } else { (20.0 * peak.log10()).max(-90.0) }
}

pub struct MicMonitor {
    stop: Arc<AtomicBool>,
    handle: Option<JoinHandle<()>>,
}

impl MicMonitor {
    /// `device_id = None` monitors the default recording device.
    pub fn start(device_id: Option<String>, fps: u32, sink: SharedSink) -> AudioResult<Self> {
        let stop = Arc::new(AtomicBool::new(false));
        let (ready_tx, ready_rx) = std::sync::mpsc::channel::<AudioResult<()>>();
        let stop_t = stop.clone();
        let handle = std::thread::Builder::new()
            .name("fluent-sound-mic-meter".into())
            .spawn(move || {
                com::ensure();
                match run(device_id, fps.clamp(5, 60), &stop_t, &sink, &ready_tx) {
                    Ok(()) => {}
                    Err(e) => {
                        let _ = ready_tx.send(Err(e.clone()));
                        sink.emit(AudioEvent::MicStopped { reason: e.to_string() });
                    }
                }
            })
            .map_err(|e| AudioError::new("THREAD", e.to_string()))?;
        match ready_rx.recv_timeout(Duration::from_secs(5)) {
            Ok(Ok(())) => Ok(Self { stop, handle: Some(handle) }),
            Ok(Err(e)) => Err(e),
            Err(_) => Err(AudioError::new("TIMEOUT", "The microphone didn't start in time.")),
        }
    }
}

impl Drop for MicMonitor {
    fn drop(&mut self) {
        self.stop.store(true, Ordering::SeqCst);
        if let Some(h) = self.handle.take() {
            let _ = h.join();
        }
    }
}

fn run(
    device_id: Option<String>,
    fps: u32,
    stop: &AtomicBool,
    sink: &SharedSink,
    ready: &std::sync::mpsc::Sender<AudioResult<()>>,
) -> AudioResult<()> {
    let dev = match device_id.filter(|s| !s.is_empty()) {
        Some(id) => device::get_device(&id)?,
        None => unsafe { device::enumerator()?.GetDefaultAudioEndpoint(eCapture, eConsole) }
            .map_err(|_| AudioError::new("NO_MIC", "No recording device available."))?,
    };
    let client: IAudioClient = unsafe { dev.Activate(CLSCTX_ALL, None)? };
    let mix = unsafe { client.GetMixFormat()? };
    // Ask for 32-bit float at the device rate/channels; Windows converts if the mix format differs.
    let (rate, channels) = unsafe { ((*mix).nSamplesPerSec, (*mix).nChannels) };
    unsafe { CoTaskMemFree(Some(mix as *const _)) };
    let fmt = WAVEFORMATEX {
        wFormatTag: WAVE_FORMAT_IEEE_FLOAT,
        nChannels: channels,
        nSamplesPerSec: rate,
        nAvgBytesPerSec: rate * channels as u32 * 4,
        nBlockAlign: channels * 4,
        wBitsPerSample: 32,
        cbSize: 0,
    };
    let event = unsafe { CreateEventW(None, false, false, None)? };
    let result = (|| -> AudioResult<()> {
        unsafe {
            client.Initialize(
                AUDCLNT_SHAREMODE_SHARED,
                AUDCLNT_STREAMFLAGS_EVENTCALLBACK
                    | AUDCLNT_STREAMFLAGS_AUTOCONVERTPCM
                    | AUDCLNT_STREAMFLAGS_SRC_DEFAULT_QUALITY,
                1_000_000,
                0,
                &fmt,
                None,
            )?;
            client.SetEventHandle(event)?;
        }
        let capture: IAudioCaptureClient = unsafe { client.GetService()? };
        unsafe { client.Start()? };
        let _ = ready.send(Ok(()));

        let interval = Duration::from_millis(1000 / fps as u64);
        let mut last_emit = Instant::now();
        let mut peak = 0.0_f32;
        let ch = channels as usize;
        while !stop.load(Ordering::SeqCst) {
            unsafe { WaitForSingleObject(event, 40) };
            loop {
                let n = unsafe { capture.GetNextPacketSize()? };
                if n == 0 {
                    break;
                }
                let mut data: *mut u8 = std::ptr::null_mut();
                let mut frames = 0u32;
                let mut flags = 0u32;
                unsafe { capture.GetBuffer(&mut data, &mut frames, &mut flags, None, None)? };
                if flags & (AUDCLNT_BUFFERFLAGS_SILENT.0 as u32) == 0 && !data.is_null() {
                    let samples = unsafe { std::slice::from_raw_parts(data as *const f32, frames as usize * ch) };
                    for s in samples {
                        peak = peak.max(s.abs());
                    }
                }
                unsafe { capture.ReleaseBuffer(frames)? };
            }
            if last_emit.elapsed() >= interval {
                last_emit = Instant::now();
                sink.emit(AudioEvent::MicLevel { peak: peak.min(1.0), db: to_db(peak), clipped: peak >= 0.999 });
                peak = 0.0;
            }
        }
        unsafe { client.Stop()? };
        Ok(())
    })();
    unsafe {
        let _ = CloseHandle(event);
    }
    result
}
