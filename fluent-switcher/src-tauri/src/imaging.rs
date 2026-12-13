//! Image import: validation, preview thumbnails and the automatic accent colour.

use std::{fs, fs::File, io::BufWriter, path::Path};

use image::{codecs::jpeg::JpegEncoder, DynamicImage, ImageError, ImageReader, Limits, RgbImage};

/// What we learned about an imported image.
pub struct Info {
    pub width: u32,
    pub height: u32,
    pub accent: Option<String>,
}

const THUMB_W: u32 = 640;
const THUMB_H: u32 = 400;

/// Validate `src`, copy it to `dest` untouched and write a preview next to the cache.
pub fn import(src: &Path, dest: &Path, thumb: &Path) -> Result<Info, String> {
    let (img, info) = analyse(src)?;
    write_thumb(&img, thumb)?;
    fs::copy(src, dest).map_err(|e| format!("E_COPY: {e}"))?;
    Ok(info)
}

/// Build a preview for an image that is already stored.
pub fn make_thumb(path: &Path, thumb: &Path) -> Result<Info, String> {
    let (img, info) = analyse(path)?;
    write_thumb(&img, thumb)?;
    Ok(info)
}

fn analyse(path: &Path) -> Result<(DynamicImage, Info), String> {
    let mut reader = ImageReader::open(path)
        .and_then(|r| r.with_guessed_format())
        .map_err(|e| format!("E_COPY: {e}"))?;

    // Refuse absurd images instead of exhausting memory.
    let mut limits = Limits::default();
    limits.max_image_width = Some(20_000);
    limits.max_image_height = Some(20_000);
    limits.max_alloc = Some(768 * 1024 * 1024);
    reader.limits(limits);

    let img = reader.decode().map_err(|e| match e {
        ImageError::Limits(_) => "E_TOO_LARGE".to_string(),
        _ => "E_BAD_IMAGE".to_string(),
    })?;

    let small = img.thumbnail(64, 64).to_rgb8();
    let info = Info {
        width: img.width(),
        height: img.height(),
        accent: dominant(&small),
    };
    Ok((img, info))
}

fn write_thumb(img: &DynamicImage, thumb: &Path) -> Result<(), String> {
    if let Some(dir) = thumb.parent() {
        fs::create_dir_all(dir).map_err(|e| format!("E_COPY: {e}"))?;
    }
    let rgb = img.thumbnail(THUMB_W, THUMB_H).to_rgb8();
    let file = File::create(thumb).map_err(|e| format!("E_COPY: {e}"))?;
    JpegEncoder::new_with_quality(BufWriter::new(file), 82)
        .encode_image(&rgb)
        .map_err(|_| "E_BAD_IMAGE".to_string())
}

// ───────────────────────── Accent colour ─────────────────────────

/// The most vivid hue of an image as `#RRGGBB`, or `None` for grey / near-mono pictures.
fn dominant(img: &RgbImage) -> Option<String> {
    const BINS: usize = 24;
    let mut weight = [0f32; BINS];
    let mut sum = [[0f32; 3]; BINS];
    let total = (img.width() * img.height()) as f32;

    for px in img.pixels() {
        let [r, g, b] = px.0;
        let (h, s, v) = rgb_to_hsv(r, g, b);
        if s < 0.25 || v < 0.2 {
            continue; // skip greys and shadows
        }
        let bin = (((h / 360.0) * BINS as f32) as usize).min(BINS - 1);
        let w = s * (0.4 + v);
        weight[bin] += w;
        sum[bin][0] += r as f32 * w;
        sum[bin][1] += g as f32 * w;
        sum[bin][2] += b as f32 * w;
    }

    let (best, &best_w) = weight
        .iter()
        .enumerate()
        .max_by(|a, b| a.1.total_cmp(b.1))?;
    if best_w < total * 0.01 {
        return None;
    }

    let avg = |i: usize| (sum[best][i] / best_w).round().clamp(0.0, 255.0) as u8;
    let (h, s, v) = rgb_to_hsv(avg(0), avg(1), avg(2));
    // Keep it lively but never blinding or muddy.
    let (r, g, b) = hsv_to_rgb(h, s.clamp(0.55, 0.95), v.clamp(0.6, 0.92));
    Some(format!("#{r:02X}{g:02X}{b:02X}"))
}

fn rgb_to_hsv(r: u8, g: u8, b: u8) -> (f32, f32, f32) {
    let (r, g, b) = (r as f32 / 255.0, g as f32 / 255.0, b as f32 / 255.0);
    let max = r.max(g).max(b);
    let min = r.min(g).min(b);
    let d = max - min;
    let h = if d == 0.0 {
        0.0
    } else if max == r {
        60.0 * ((g - b) / d).rem_euclid(6.0)
    } else if max == g {
        60.0 * ((b - r) / d + 2.0)
    } else {
        60.0 * ((r - g) / d + 4.0)
    };
    let s = if max == 0.0 { 0.0 } else { d / max };
    (h, s, max)
}

fn hsv_to_rgb(h: f32, s: f32, v: f32) -> (u8, u8, u8) {
    let c = v * s;
    let x = c * (1.0 - ((h / 60.0).rem_euclid(2.0) - 1.0).abs());
    let m = v - c;
    let (r, g, b) = match (h / 60.0) as u32 % 6 {
        0 => (c, x, 0.0),
        1 => (x, c, 0.0),
        2 => (0.0, c, x),
        3 => (0.0, x, c),
        4 => (x, 0.0, c),
        _ => (c, 0.0, x),
    };
    let to8 = |f: f32| ((f + m) * 255.0).round().clamp(0.0, 255.0) as u8;
    (to8(r), to8(g), to8(b))
}
