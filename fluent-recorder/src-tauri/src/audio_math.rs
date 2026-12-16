//! Audio helpers: down-mix, resample and convert to 16-bit PCM.
//! Pure logic, no platform code. Everything is 48 kHz interleaved stereo f32 after conversion.

use std::collections::VecDeque;

pub const OUT_RATE: u32 = 48_000;
pub const OUT_CHANNELS: usize = 2;

/// Convert interleaved samples with `channels` channels into stereo frames.
pub fn to_stereo(input: &[f32], channels: usize, out: &mut Vec<f32>) {
    if channels == 0 {
        return;
    }
    match channels {
        1 => {
            for &s in input {
                out.push(s);
                out.push(s);
            }
        }
        2 => out.extend_from_slice(input),
        _ => {
            for frame in input.chunks_exact(channels) {
                let mut l = frame[0];
                let mut r = frame[1];
                if channels >= 3 {
                    l += 0.707 * frame[2];
                    r += 0.707 * frame[2];
                }
                if channels >= 6 {
                    l += 0.707 * frame[4];
                    r += 0.707 * frame[5];
                }
                if channels >= 8 {
                    l += 0.707 * frame[6];
                    r += 0.707 * frame[7];
                }
                out.push(l.clamp(-1.0, 1.0));
                out.push(r.clamp(-1.0, 1.0));
            }
        }
    }
}

/// Streaming linear resampler for interleaved stereo.
pub struct Resampler {
    step: f64,
    pos: f64,
    prev: [f32; 2],
    passthrough: bool,
}

impl Resampler {
    pub fn new(in_rate: u32, out_rate: u32) -> Self {
        Self {
            step: in_rate as f64 / out_rate as f64,
            pos: 0.0,
            prev: [0.0, 0.0],
            passthrough: in_rate == out_rate,
        }
    }

    pub fn process(&mut self, input: &[f32], out: &mut Vec<f32>) {
        if self.passthrough {
            out.extend_from_slice(input);
            return;
        }
        let n = input.len() / 2;
        if n == 0 {
            return;
        }
        // Virtual sequence: index 0 = previous frame, 1..=n = new frames.
        let frame = |i: usize, prev: [f32; 2]| -> [f32; 2] {
            if i == 0 {
                prev
            } else {
                [input[(i - 1) * 2], input[(i - 1) * 2 + 1]]
            }
        };
        while self.pos < n as f64 {
            let i = self.pos.floor() as usize;
            let frac = (self.pos - i as f64) as f32;
            let a = frame(i, self.prev);
            let b = frame(i + 1, self.prev);
            out.push(a[0] + (b[0] - a[0]) * frac);
            out.push(a[1] + (b[1] - a[1]) * frac);
            self.pos += self.step;
        }
        self.pos -= n as f64;
        self.prev = [input[(n - 1) * 2], input[(n - 1) * 2 + 1]];
    }
}

/// Add `frames` stereo frames from `queue` into `dst` (zero-padded when short).
pub fn mix_from_queue(queue: &mut VecDeque<f32>, frames: usize, dst: &mut [f32]) {
    let want = (frames * OUT_CHANNELS).min(dst.len());
    for slot in dst.iter_mut().take(want) {
        if let Some(v) = queue.pop_front() {
            *slot += v;
        } else {
            break;
        }
    }
}

/// Drop the oldest samples so the queue never holds more than `max_frames` frames.
pub fn trim_backlog(queue: &mut VecDeque<f32>, max_frames: usize) {
    let max = max_frames * OUT_CHANNELS;
    if queue.len() > max {
        let extra = queue.len() - max;
        queue.drain(..extra);
    }
}

fn soft_limit(x: f32) -> f32 {
    const KNEE: f32 = 0.9;
    let a = x.abs();
    if a <= KNEE {
        x
    } else {
        x.signum() * (KNEE + (1.0 - KNEE) * ((a - KNEE) / (1.0 - KNEE)).tanh())
    }
}

/// Apply gain with a soft limiter and write little-endian 16-bit PCM.
pub fn to_pcm16(mix: &[f32], gain: f32, out: &mut Vec<u8>) {
    for &v in mix {
        let s = (soft_limit(v * gain).clamp(-1.0, 1.0) * 32767.0) as i16;
        out.extend_from_slice(&s.to_le_bytes());
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn mono_to_stereo_duplicates() {
        let mut out = Vec::new();
        to_stereo(&[0.5, -0.5], 1, &mut out);
        assert_eq!(out, vec![0.5, 0.5, -0.5, -0.5]);
    }

    #[test]
    fn surround_downmix_is_bounded() {
        let mut out = Vec::new();
        to_stereo(&[1.0; 6], 6, &mut out);
        assert_eq!(out.len(), 2);
        assert!(out[0] <= 1.0);
    }

    #[test]
    fn resampler_keeps_duration() {
        let mut r = Resampler::new(44_100, 48_000);
        let mut out = Vec::new();
        // One second of 44.1 kHz stereo in 10 ms chunks.
        for _ in 0..100 {
            r.process(&vec![0.25f32; 441 * 2], &mut out);
        }
        let frames = out.len() / 2;
        assert!((frames as i64 - 48_000).abs() <= 2, "got {frames}");
    }

    #[test]
    fn resampler_passthrough() {
        let mut r = Resampler::new(48_000, 48_000);
        let mut out = Vec::new();
        r.process(&[0.1, 0.2, 0.3, 0.4], &mut out);
        assert_eq!(out, vec![0.1, 0.2, 0.3, 0.4]);
    }

    #[test]
    fn mix_pads_with_silence() {
        let mut q: VecDeque<f32> = VecDeque::from(vec![0.5, 0.5]);
        let mut dst = vec![0.0f32; 4];
        mix_from_queue(&mut q, 2, &mut dst);
        assert_eq!(dst, vec![0.5, 0.5, 0.0, 0.0]);
    }

    #[test]
    fn backlog_is_trimmed() {
        let mut q: VecDeque<f32> = (0..20).map(|i| i as f32).collect();
        trim_backlog(&mut q, 4);
        assert_eq!(q.len(), 8);
        assert_eq!(q[0], 12.0);
    }

    #[test]
    fn pcm_never_overflows() {
        let mut out = Vec::new();
        to_pcm16(&[2.0, -2.0, 0.0], 3.0, &mut out);
        assert_eq!(out.len(), 6);
        let a = i16::from_le_bytes([out[0], out[1]]);
        let b = i16::from_le_bytes([out[2], out[3]]);
        assert!(a > 30000 && b < -30000);
    }
}
