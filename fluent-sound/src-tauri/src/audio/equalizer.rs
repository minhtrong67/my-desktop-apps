//! 5-band parametric equalizer relay.
//!
//! Windows does not let a user-mode app insert DSP into another app's stream without an Audio
//! Processing Object (a signed driver component). Fluent Sound therefore runs an *EQ relay*:
//!
//!   apps ──(Fluent Sound per-app routing)──▶ SOURCE endpoint (virtual cable, e.g. VB-Cable)
//!   SOURCE endpoint ──WASAPI loopback capture──▶ 5 × biquad peaking filters ──WASAPI render──▶ TARGET
//!
//! Only audio that is sent to the SOURCE endpoint is equalised, and SOURCE must be an endpoint you
//! do not listen to directly (typically a virtual audio cable), otherwise you hear it twice.
//! Added latency is ~20–40 ms.

use std::f32::consts::PI;
use std::sync::atomic::{AtomicBool, AtomicU32, Ordering};
use std::sync::Arc;
use std::thread::JoinHandle;
use std::time::Duration;

use windows::Win32::Foundation::CloseHandle;
use windows::Win32::Media::Audio::{
    IAudioCaptureClient, IAudioClient, IAudioRenderClient, AUDCLNT_BUFFERFLAGS_SILENT,
    AUDCLNT_SHAREMODE_SHARED, AUDCLNT_STREAMFLAGS_AUTOCONVERTPCM, AUDCLNT_STREAMFLAGS_EVENTCALLBACK,
    AUDCLNT_STREAMFLAGS_LOOPBACK, AUDCLNT_STREAMFLAGS_SRC_DEFAULT_QUALITY,
};
use windows::Win32::System::Com::{CoTaskMemFree, CLSCTX_ALL};
use windows::Win32::System::Threading::{CreateEventW, WaitForSingleObject};

use super::{com, device, AudioError, AudioEvent, AudioResult, SharedSink};

pub const BANDS_HZ: [f32; 5] = [60.0, 230.0, 910.0, 3600.0, 14000.0];
const Q: f32 = 0.9;

/// Live parameters shared with the audio thread.
pub struct EqParams {
    gains: [AtomicU32; 5],
    enabled: AtomicBool,
    version: AtomicU32,
}

impl EqParams {
    fn new(gains: [f32; 5], enabled: bool) -> Self {
        let p = Self {
            gains: std::array::from_fn(|i| AtomicU32::new(gains[i].clamp(-12.0, 12.0).to_bits())),
            enabled: AtomicBool::new(enabled),
            version: AtomicU32::new(1),
        };
        p
    }
    fn gains(&self) -> [f32; 5] {
        std::array::from_fn(|i| f32::from_bits(self.gains[i].load(Ordering::Relaxed)))
    }
}

#[derive(Clone, Copy, Default)]
struct Coeffs {
    b0: f32,
    b1: f32,
    b2: f32,
    a1: f32,
    a2: f32,
}

/// RBJ cookbook peaking filter.
fn peaking(fs: f32, f0: f32, gain_db: f32) -> Coeffs {
    if gain_db.abs() < 0.01 || f0 >= fs * 0.45 {
        return Coeffs { b0: 1.0, ..Default::default() }; // pass-through
    }
    let a = 10f32.powf(gain_db / 40.0);
    let w0 = 2.0 * PI * f0 / fs;
    let alpha = w0.sin() / (2.0 * Q);
    let cos = w0.cos();
    let a0 = 1.0 + alpha / a;
    Coeffs {
        b0: (1.0 + alpha * a) / a0,
        b1: (-2.0 * cos) / a0,
        b2: (1.0 - alpha * a) / a0,
        a1: (-2.0 * cos) / a0,
        a2: (1.0 - alpha / a) / a0,
    }
}

/// Transposed direct form II, one state pair per band per channel.
struct Chain {
    coeffs: [Coeffs; 5],
    z: Vec<[[f32; 2]; 5]>,
}

impl Chain {
    fn new(channels: usize) -> Self {
        Self { coeffs: [Coeffs { b0: 1.0, ..Default::default() }; 5], z: vec![[[0.0; 2]; 5]; channels] }
    }
    fn set(&mut self, fs: f32, gains: [f32; 5]) {
        for i in 0..5 {
            self.coeffs[i] = peaking(fs, BANDS_HZ[i], gains[i]);
        }
    }
    fn process(&mut self, buf: &mut [f32], channels: usize) {
        for frame in buf.chunks_exact_mut(channels) {
            for (ch, sample) in frame.iter_mut().enumerate() {
                let mut x = *sample;
                for b in 0..5 {
                    let c = self.coeffs[b];
                    let z = &mut self.z[ch][b];
                    let y = c.b0 * x + z[0];
                    z[0] = c.b1 * x - c.a1 * y + z[1];
                    z[1] = c.b2 * x - c.a2 * y;
                    x = y;
                }
                *sample = x.clamp(-1.0, 1.0);
            }
        }
    }
}

pub struct EqEngine {
    params: Arc<EqParams>,
    stop: Arc<AtomicBool>,
    handle: Option<JoinHandle<()>>,
    pub source_id: String,
    pub target_id: String,
}

impl EqEngine {
    pub fn start(source_id: String, target_id: String, gains: [f32; 5], enabled: bool, sink: SharedSink) -> AudioResult<Self> {
        if source_id.is_empty() || target_id.is_empty() {
            return Err(AudioError::new("EQ_CONFIG", "Choose a source and a target device."));
        }
        if source_id == target_id {
            return Err(AudioError::new("EQ_CONFIG", "Source and target must be different."));
        }
        let params = Arc::new(EqParams::new(gains, enabled));
        let stop = Arc::new(AtomicBool::new(false));
        let (ready_tx, ready_rx) = std::sync::mpsc::channel::<AudioResult<()>>();
        let (p, s, src, dst) = (params.clone(), stop.clone(), source_id.clone(), target_id.clone());
        let handle = std::thread::Builder::new()
            .name("fluent-sound-eq".into())
            .spawn(move || {
                com::ensure();
                if let Err(e) = run(&src, &dst, &p, &s, &ready_tx) {
                    let _ = ready_tx.send(Err(e.clone()));
                    sink.emit(AudioEvent::EqStopped { reason: e.to_string() });
                }
            })
            .map_err(|e| AudioError::new("THREAD", e.to_string()))?;
        match ready_rx.recv_timeout(Duration::from_secs(5)) {
            Ok(Ok(())) => Ok(Self { params, stop, handle: Some(handle), source_id, target_id }),
            Ok(Err(e)) => Err(e),
            Err(_) => Err(AudioError::new("TIMEOUT", "The equalizer didn't start in time.")),
        }
    }

    pub fn set_gains(&self, gains: [f32; 5]) {
        for (i, g) in gains.iter().enumerate() {
            self.params.gains[i].store(g.clamp(-12.0, 12.0).to_bits(), Ordering::Relaxed);
        }
        self.params.version.fetch_add(1, Ordering::SeqCst);
    }

    pub fn set_enabled(&self, on: bool) {
        self.params.enabled.store(on, Ordering::Relaxed);
    }
}

impl Drop for EqEngine {
    fn drop(&mut self) {
        self.stop.store(true, Ordering::SeqCst);
        if let Some(h) = self.handle.take() {
            let _ = h.join();
        }
    }
}

fn run(
    source_id: &str,
    target_id: &str,
    params: &EqParams,
    stop: &AtomicBool,
    ready: &std::sync::mpsc::Sender<AudioResult<()>>,
) -> AudioResult<()> {
    let src_dev = device::get_device(source_id)?;
    let dst_dev = device::get_device(target_id)?;
    let src: IAudioClient = unsafe { src_dev.Activate(CLSCTX_ALL, None)? };
    let dst: IAudioClient = unsafe { dst_dev.Activate(CLSCTX_ALL, None)? };

    let mix = unsafe { src.GetMixFormat()? };
    let (tag, bits, channels, rate, is_float) = unsafe {
        let f = &*mix;
        let tag = f.wFormatTag;
        // WAVE_FORMAT_EXTENSIBLE (0xFFFE): sub-format GUID Data1 == 3 means IEEE float.
        let float = tag == 3
            || (tag == 0xFFFE && f.cbSize >= 22 && {
                let sub = (mix as *const u8).add(24) as *const u32;
                sub.read_unaligned() == 3
            });
        (tag, f.wBitsPerSample, f.nChannels as usize, f.nSamplesPerSec, float)
    };
    if !is_float || bits != 32 {
        unsafe { CoTaskMemFree(Some(mix as *const _)) };
        return Err(AudioError::new(
            "EQ_FORMAT",
            format!("Source format unsupported ({bits}-bit, tag {tag}). Use 32-bit float."),
        ));
    }

    let event = unsafe { CreateEventW(None, false, false, None)? };
    let result = (|| -> AudioResult<()> {
        unsafe {
            src.Initialize(
                AUDCLNT_SHAREMODE_SHARED,
                AUDCLNT_STREAMFLAGS_LOOPBACK | AUDCLNT_STREAMFLAGS_EVENTCALLBACK,
                2_000_000,
                0,
                mix,
                None,
            )?;
            src.SetEventHandle(event)?;
            // Render with the same layout; Windows converts rate/channels to the target's mix format.
            dst.Initialize(
                AUDCLNT_SHAREMODE_SHARED,
                AUDCLNT_STREAMFLAGS_AUTOCONVERTPCM | AUDCLNT_STREAMFLAGS_SRC_DEFAULT_QUALITY,
                2_000_000,
                0,
                mix,
                None,
            )?;
        }
        let capture: IAudioCaptureClient = unsafe { src.GetService()? };
        let render: IAudioRenderClient = unsafe { dst.GetService()? };
        let capacity = unsafe { dst.GetBufferSize()? };

        // Prime the render buffer with ~40 ms of silence to absorb scheduling jitter.
        let prime = (rate / 25).min(capacity);
        unsafe {
            let _ = render.GetBuffer(prime)?;
            render.ReleaseBuffer(prime, AUDCLNT_BUFFERFLAGS_SILENT.0 as u32)?;
            dst.Start()?;
            src.Start()?;
        }
        let _ = ready.send(Ok(()));

        let mut chain = Chain::new(channels);
        let mut seen_version = 0;
        let mut scratch: Vec<f32> = Vec::new();
        while !stop.load(Ordering::SeqCst) {
            unsafe { WaitForSingleObject(event, 20) };
            let v = params.version.load(Ordering::SeqCst);
            if v != seen_version {
                seen_version = v;
                chain.set(rate as f32, params.gains());
            }
            let enabled = params.enabled.load(Ordering::Relaxed);
            loop {
                let n = unsafe { capture.GetNextPacketSize()? };
                if n == 0 {
                    break;
                }
                let mut data: *mut u8 = std::ptr::null_mut();
                let mut frames = 0u32;
                let mut flags = 0u32;
                unsafe { capture.GetBuffer(&mut data, &mut frames, &mut flags, None, None)? };
                let silent = flags & (AUDCLNT_BUFFERFLAGS_SILENT.0 as u32) != 0 || data.is_null();
                let count = frames as usize * channels;
                scratch.clear();
                if silent {
                    scratch.resize(count, 0.0);
                } else {
                    scratch.extend_from_slice(unsafe { std::slice::from_raw_parts(data as *const f32, count) });
                    if enabled {
                        chain.process(&mut scratch, channels);
                    }
                }
                unsafe { capture.ReleaseBuffer(frames)? };

                // Write what fits; if the target is full, drop the excess instead of blocking.
                let padding = unsafe { dst.GetCurrentPadding()? };
                let writable = capacity.saturating_sub(padding).min(frames);
                if writable > 0 {
                    unsafe {
                        let out = render.GetBuffer(writable)?;
                        std::ptr::copy_nonoverlapping(scratch.as_ptr(), out as *mut f32, writable as usize * channels);
                        render.ReleaseBuffer(writable, 0)?;
                    }
                }
            }
        }
        unsafe {
            let _ = src.Stop();
            let _ = dst.Stop();
        }
        Ok(())
    })();
    unsafe {
        let _ = CloseHandle(event);
        CoTaskMemFree(Some(mix as *const _));
    }
    result
}
