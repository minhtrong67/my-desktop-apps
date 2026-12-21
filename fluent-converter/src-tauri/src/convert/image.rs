use super::{ext_of, Job, Reporter};
use crate::error::{cv, AppError, Result};
use ::image::{
    codecs::{jpeg::JpegEncoder, png::{CompressionType, FilterType, PngEncoder}, webp::WebPEncoder},
    imageops::FilterType as Resample,
    DynamicImage, ImageFormat, ImageReader, RgbImage,
};
use std::fs::File;
use std::io::{BufWriter, Write};

pub const INPUTS: &[&str] = &["jpg", "jpeg", "png", "webp", "gif", "bmp", "tif", "tiff", "ico"];
pub const OUTPUTS: &[&str] = &["jpg", "png", "webp", "gif", "bmp", "tiff", "ico"];

fn flatten_on_white(img: &DynamicImage) -> RgbImage {
    let rgba = img.to_rgba8();
    let mut out = RgbImage::new(rgba.width(), rgba.height());
    for (x, y, p) in rgba.enumerate_pixels() {
        let a = p[3] as u32;
        let blend = |c: u8| ((c as u32 * a + 255 * (255 - a)) / 255) as u8;
        out.put_pixel(x, y, ::image::Rgb([blend(p[0]), blend(p[1]), blend(p[2])]));
    }
    out
}

pub fn convert(job: &Job, rep: &Reporter) -> Result<()> {
    let src_ext = ext_of(&job.source);
    if !INPUTS.contains(&src_ext.as_str()) {
        return Err(AppError::Unsupported(format!("Reading .{src_ext} images is not supported")));
    }
    if !OUTPUTS.contains(&job.target.as_str()) {
        return Err(AppError::Unsupported(format!("Writing .{} images is not supported", job.target)));
    }
    let o = &job.options;
    rep.report(5.0, "Reading image");
    let mut img = ImageReader::open(&job.source)?
        .with_guessed_format()?
        .decode()
        .map_err(cv)?;
    rep.check()?;

    rep.report(35.0, "Processing");
    match o.rotate % 360 {
        90 => img = img.rotate90(),
        180 => img = img.rotate180(),
        270 => img = img.rotate270(),
        _ => {}
    }
    if o.flip_h {
        img = img.fliph();
    }
    if o.flip_v {
        img = img.flipv();
    }
    let (w, h) = (img.width(), img.height());
    let target_size = match (o.width.filter(|v| *v > 0), o.height.filter(|v| *v > 0)) {
        (Some(tw), Some(th)) => Some((tw, th)),
        (Some(tw), None) => Some((tw, ((h as f64) * tw as f64 / w as f64).round().max(1.0) as u32)),
        (None, Some(th)) => Some((((w as f64) * th as f64 / h as f64).round().max(1.0) as u32, th)),
        _ => None,
    };
    if let Some((tw, th)) = target_size {
        if tw > 16384 || th > 16384 {
            return Err(AppError::Invalid("Target dimensions are too large (max 16384 px)".into()));
        }
        img = img.resize(tw, th, Resample::Lanczos3);
    }
    if job.target == "ico" && (img.width() > 256 || img.height() > 256) {
        img = img.resize(256, 256, Resample::Lanczos3);
    }
    rep.check()?;

    rep.report(65.0, "Encoding");
    let file = File::create(&job.out)?;
    let mut w = BufWriter::new(file);
    match job.target.as_str() {
        "jpg" => {
            let q = o.quality.unwrap_or(85).clamp(1, 100);
            let rgb = DynamicImage::ImageRgb8(flatten_on_white(&img));
            let enc = JpegEncoder::new_with_quality(&mut w, q);
            rgb.write_with_encoder(enc).map_err(cv)?;
        }
        "png" => {
            let comp = match o.level.unwrap_or(6) {
                0..=3 => CompressionType::Fast,
                4..=6 => CompressionType::Default,
                _ => CompressionType::Best,
            };
            let enc = PngEncoder::new_with_quality(&mut w, comp, FilterType::Adaptive);
            img.write_with_encoder(enc).map_err(cv)?;
        }
        "webp" => {
            let enc = WebPEncoder::new_lossless(&mut w);
            // the encoder accepts 8-bit RGB(A) only
            let rgba = DynamicImage::ImageRgba8(img.to_rgba8());
            rgba.write_with_encoder(enc).map_err(cv)?;
        }
        "gif" => img.write_to(&mut w, ImageFormat::Gif).map_err(cv)?,
        "bmp" => img.write_to(&mut w, ImageFormat::Bmp).map_err(cv)?,
        "tiff" => img.write_to(&mut w, ImageFormat::Tiff).map_err(cv)?,
        "ico" => img.write_to(&mut w, ImageFormat::Ico).map_err(cv)?,
        other => return Err(AppError::Unsupported(format!("Unsupported output .{other}"))),
    }
    w.flush()?;
    drop(w);
    rep.report(100.0, "Done");
    Ok(())
}

/// Re-open the produced file and make sure it decodes as an image.
pub fn verify(path: &std::path::Path) -> Result<()> {
    ::image::image_dimensions(path).map_err(|e| AppError::Convert(format!("Output verification failed: {e}")))?;
    Ok(())
}
