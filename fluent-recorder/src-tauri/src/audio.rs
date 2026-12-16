//! Microphone and system-sound capture (WASAPI through cpal), mixed into the video encoder.
//!
//! Every source is converted to 48 kHz stereo and queued. A mixer thread pulls from the queues
//! on the wall clock, applies the volume boost and hands 16-bit PCM to the encoder.

use crate::audio_math::{self as am, Resampler, OUT_CHANNELS, OUT_RATE};
use cpal::traits::{DeviceTrait, HostTrait, StreamTrait};
use cpal::{Sample, SampleFormat, SizedSample};
use serde::Serialize;
use std::collections::VecDeque;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{mpsc, Arc, Mutex};
use std::thread::{self, JoinHandle};
use std::time::{Duration, Instant};
use windows_capture::encoder::VideoEncoder;

type Queue = Arc<Mutex<VecDeque<f32>>>;
pub type SharedEncoder = Arc<Mutex<Option<VideoEncoder>>>;

/// How far the mixer runs behind the clock so late device buffers never leave gaps.
const MIX_LATENCY_SECS: f64 = 0.10;
/// Keep at most this much audio waiting in a queue.
const MAX_BACKLOG_FRAMES: usize = OUT_RATE as usize * 2;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MicInfo {
    pub id: String,
    pub name: String,
    pub is_default: bool,
}

#[tauri::command]
pub fn list_microphones() -> Vec<MicInfo> {
    let host = cpal::default_host();
    let default_id = host
        .default_input_device()
        .and_then(|d| d.id().ok())
        .map(|i| i.to_string());
    let Ok(devices) = host.input_devices() else {
        return Vec::new();
    };
    devices
        .filter_map(|d| {
            let id = d.id().ok()?.to_string();
            let name = d.description().ok()?.name().to_string();
            Some(MicInfo { is_default: default_id.as_deref() == Some(id.as_str()), id, name })
        })
        .collect()
}

pub struct AudioPlan {
    /// `Some("")` means the default microphone.
    pub mic: Option<String>,
    pub system: bool,
    /// 1.0 = original volume.
    pub gain: f32,
}

pub struct AudioPipeline {
    stop: Arc<AtomicBool>,
    thread: Option<JoinHandle<()>>,
}

impl AudioPipeline {
    /// Open the devices. Returns the pipeline and a list of sources that could not be opened
    /// ("mic", "system"). Fails only when no source could be opened.
    pub fn start(
        plan: AudioPlan,
        encoder: SharedEncoder,
        first_frame: Arc<AtomicBool>,
    ) -> Result<(Self, Vec<String>), String> {
        let stop = Arc::new(AtomicBool::new(false));
        let stop_thread = stop.clone();
        let (tx, rx) = mpsc::channel::<Result<Vec<String>, String>>();

        let thread = thread::spawn(move || run(plan, encoder, first_frame, stop_thread, tx));

        match rx.recv_timeout(Duration::from_secs(10)) {
            Ok(Ok(warnings)) => Ok((Self { stop, thread: Some(thread) }, warnings)),
            Ok(Err(e)) => {
                let _ = thread.join();
                Err(e)
            }
            Err(_) => {
                stop.store(true, Ordering::Relaxed);
                Err("audio_timeout".to_string())
            }
        }
    }

    /// Flush the remaining audio and stop. Call before finishing the encoder.
    pub fn stop(mut self) {
        self.stop.store(true, Ordering::Relaxed);
        if let Some(t) = self.thread.take() {
            let _ = t.join();
        }
    }
}

/// Converts raw device samples into 48 kHz stereo and pushes them to a queue.
struct Converter {
    channels: usize,
    resampler: Resampler,
    raw: Vec<f32>,
    stereo: Vec<f32>,
    out: Vec<f32>,
    queue: Queue,
}

impl Converter {
    fn new(channels: usize, rate: u32, queue: Queue) -> Self {
        Self {
            channels: channels.max(1),
            resampler: Resampler::new(rate, OUT_RATE),
            raw: Vec::new(),
            stereo: Vec::new(),
            out: Vec::new(),
            queue,
        }
    }

    fn push<T: Sample>(&mut self, data: &[T])
    where
        f32: cpal::FromSample<T>,
    {
        self.raw.clear();
        self.raw.extend(data.iter().map(|s| s.to_sample::<f32>()));
        self.stereo.clear();
        am::to_stereo(&self.raw, self.channels, &mut self.stereo);
        self.out.clear();
        self.resampler.process(&self.stereo, &mut self.out);
        if let Ok(mut q) = self.queue.lock() {
            q.extend(self.out.iter().copied());
            am::trim_backlog(&mut q, MAX_BACKLOG_FRAMES);
        }
    }
}

fn open_stream<T>(
    device: &cpal::Device,
    config: cpal::StreamConfig,
    queue: Queue,
) -> Result<cpal::Stream, String>
where
    T: SizedSample + Send + 'static,
    f32: cpal::FromSample<T>,
{
    let mut conv = Converter::new(config.channels as usize, config.sample_rate, queue);
    device
        .build_input_stream(
            config,
            move |data: &[T], _: &cpal::InputCallbackInfo| conv.push(data),
            |e| eprintln!("audio stream error: {e}"),
            None,
        )
        .map_err(|e| e.to_string())
}

/// Start capturing from `device` using `supported` as the format.
fn open_source(
    device: &cpal::Device,
    supported: cpal::SupportedStreamConfig,
    queue: Queue,
) -> Result<cpal::Stream, String> {
    let format = supported.sample_format();
    let config = supported.config();
    let stream = match format {
        SampleFormat::F32 => open_stream::<f32>(device, config, queue),
        SampleFormat::I16 => open_stream::<i16>(device, config, queue),
        SampleFormat::U16 => open_stream::<u16>(device, config, queue),
        SampleFormat::I32 => open_stream::<i32>(device, config, queue),
        SampleFormat::F64 => open_stream::<f64>(device, config, queue),
        other => Err(format!("unsupported sample format {other:?}")),
    }?;
    stream.play().map_err(|e| e.to_string())?;
    Ok(stream)
}

fn find_mic(host: &cpal::Host, id: &str) -> Option<cpal::Device> {
    if !id.is_empty() {
        if let Ok(devices) = host.input_devices() {
            for d in devices {
                if d.id().ok().map(|i| i.to_string()).as_deref() == Some(id) {
                    return Some(d);
                }
            }
        }
    }
    host.default_input_device()
}

fn run(
    plan: AudioPlan,
    encoder: SharedEncoder,
    first_frame: Arc<AtomicBool>,
    stop: Arc<AtomicBool>,
    ready: mpsc::Sender<Result<Vec<String>, String>>,
) {
    let host = cpal::default_host();
    let mic_queue: Queue = Arc::new(Mutex::new(VecDeque::new()));
    let sys_queue: Queue = Arc::new(Mutex::new(VecDeque::new()));
    // Streams must stay alive (and on this thread) while recording.
    let mut streams: Vec<cpal::Stream> = Vec::new();
    let mut warnings: Vec<String> = Vec::new();

    if let Some(id) = &plan.mic {
        let opened = find_mic(&host, id).and_then(|dev| {
            let cfg = dev.default_input_config().ok()?;
            open_source(&dev, cfg, mic_queue.clone()).ok()
        });
        match opened {
            Some(s) => streams.push(s),
            None => warnings.push("mic".to_string()),
        }
    }

    if plan.system {
        // Capturing from an output device records what it plays (loopback).
        let opened = host.default_output_device().and_then(|dev| {
            let cfg = dev.default_output_config().ok()?;
            open_source(&dev, cfg, sys_queue.clone()).ok()
        });
        match opened {
            Some(s) => streams.push(s),
            None => warnings.push("system".to_string()),
        }
    }

    if streams.is_empty() {
        let _ = ready.send(Err("audio_unavailable".to_string()));
        return;
    }
    let _ = ready.send(Ok(warnings));

    // Wait for the first video frame so audio and video start together.
    while !first_frame.load(Ordering::Acquire) {
        if stop.load(Ordering::Relaxed) {
            return;
        }
        for q in [&mic_queue, &sys_queue] {
            if let Ok(mut g) = q.lock() {
                g.clear();
            }
        }
        thread::sleep(Duration::from_millis(5));
    }

    let started = Instant::now();
    let mut sent: u64 = 0;
    let mut mix: Vec<f32> = Vec::new();
    let mut pcm: Vec<u8> = Vec::new();

    let mut send_up_to = |target: u64, sent: &mut u64| {
        if target <= *sent {
            return;
        }
        let frames = (target - *sent) as usize;
        mix.clear();
        mix.resize(frames * OUT_CHANNELS, 0.0);
        for q in [&mic_queue, &sys_queue] {
            if let Ok(mut g) = q.lock() {
                am::trim_backlog(&mut g, frames + MAX_BACKLOG_FRAMES / 4);
                am::mix_from_queue(&mut g, frames, &mut mix);
            }
        }
        pcm.clear();
        am::to_pcm16(&mix, plan.gain, &mut pcm);
        if let Ok(mut guard) = encoder.lock() {
            if let Some(enc) = guard.as_mut() {
                let _ = enc.send_audio_buffer(&pcm, 0);
            }
        }
        *sent = target;
    };

    while !stop.load(Ordering::Relaxed) {
        thread::sleep(Duration::from_millis(10));
        let elapsed = (started.elapsed().as_secs_f64() - MIX_LATENCY_SECS).max(0.0);
        let expected = (elapsed * OUT_RATE as f64) as u64;
        // Send in chunks of at least 10 ms.
        if expected >= sent + (OUT_RATE as u64 / 100) {
            send_up_to(expected, &mut sent);
        }
    }

    // Flush everything up to the stop time.
    let total = (started.elapsed().as_secs_f64() * OUT_RATE as f64) as u64;
    send_up_to(total, &mut sent);
    drop(streams);
}
