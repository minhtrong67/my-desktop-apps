//! Local OCR with the built-in Windows.Media.Ocr engine (no network, no models shipped)
//! and local QR decoding with `rqrr`.

use crate::error::{AppError, R};
use serde::Serialize;
use windows::core::HSTRING;
use windows::Globalization::Language;
use windows::Graphics::Imaging::{BitmapPixelFormat, SoftwareBitmap};
use windows::Media::Ocr::OcrEngine;
use windows::Storage::Streams::DataWriter;
use windows::Win32::System::WinRT::{RoInitialize, RO_INIT_MULTITHREADED};

#[derive(Serialize, Clone, Debug)]
pub struct OcrWord {
    pub text: String,
    pub x: f32,
    pub y: f32,
    pub w: f32,
    pub h: f32,
}

#[derive(Serialize, Clone, Debug)]
pub struct OcrLine {
    pub text: String,
    pub words: Vec<OcrWord>,
}

#[derive(Serialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct OcrOutput {
    pub lines: Vec<OcrLine>,
    pub qr: Vec<String>,
    pub language: String,
    pub ocr_error: Option<String>,
}

#[derive(Serialize, Clone, Debug)]
pub struct OcrLanguage {
    pub tag: String,
    pub name: String,
}

fn init_winrt() {
    unsafe {
        let _ = RoInitialize(RO_INIT_MULTITHREADED);
    }
}

pub fn languages() -> R<Vec<OcrLanguage>> {
    init_winrt();
    let list = OcrEngine::AvailableRecognizerLanguages()?;
    let mut out = Vec::new();
    for l in list {
        out.push(OcrLanguage { tag: l.LanguageTag()?.to_string(), name: l.DisplayName()?.to_string() });
    }
    Ok(out)
}

fn engine(lang: &str) -> R<OcrEngine> {
    let e = if lang == "auto" || lang.is_empty() {
        OcrEngine::TryCreateFromUserProfileLanguages()
    } else {
        OcrEngine::TryCreateFromLanguage(&Language::CreateLanguage(&HSTRING::from(lang))?)
    };
    e.map_err(|_| {
        AppError::new(
            "ocr_unavailable",
            "No Windows OCR language pack is installed. Add one in Settings > Time & language > Language & region.",
        )
    })
}

/// `bgra` is a tightly packed BGRA buffer of `w` x `h` pixels.
pub fn recognize(bgra: &[u8], w: u32, h: u32, lang: &str) -> R<OcrOutput> {
    init_winrt();
    let engine = engine(lang)?;
    let max = OcrEngine::MaxImageDimension()?;
    // Downscale if the region exceeds the engine limit, and scale boxes back afterwards.
    let (data, rw, rh, factor) = if w > max || h > max {
        let f = (max as f32 / w.max(h) as f32).min(1.0);
        let (nw, nh) = (((w as f32 * f) as u32).max(1), ((h as f32 * f) as u32).max(1));
        let mut rgba = bgra.to_vec();
        for p in rgba.chunks_exact_mut(4) {
            p.swap(0, 2);
        }
        let img = image::RgbaImage::from_raw(w, h, rgba).ok_or_else(|| AppError::new("image", "bad buffer"))?;
        let small = image::imageops::resize(&img, nw, nh, image::imageops::FilterType::Triangle);
        let mut b = small.into_raw();
        for p in b.chunks_exact_mut(4) {
            p.swap(0, 2);
        }
        (b, nw, nh, f)
    } else {
        (bgra.to_vec(), w, h, 1.0)
    };

    let writer = DataWriter::new()?;
    writer.WriteBytes(&data)?;
    let buffer = writer.DetachBuffer()?;
    let bitmap = SoftwareBitmap::CreateCopyFromBuffer(&buffer, BitmapPixelFormat::Bgra8, rw as i32, rh as i32)?;
    let result = engine.RecognizeAsync(&bitmap)?.join()?;

    let mut lines = Vec::new();
    for line in result.Lines()? {
        let mut words = Vec::new();
        for word in line.Words()? {
            let r = word.BoundingRect()?;
            words.push(OcrWord {
                text: word.Text()?.to_string(),
                x: r.X / factor,
                y: r.Y / factor,
                w: r.Width / factor,
                h: r.Height / factor,
            });
        }
        lines.push(OcrLine { text: line.Text()?.to_string(), words });
    }
    let language = engine.RecognizerLanguage().and_then(|l| l.LanguageTag()).map(|t| t.to_string()).unwrap_or_default();
    Ok(OcrOutput { lines, qr: Vec::new(), language, ocr_error: None })
}

pub fn decode_qr(bgra: &[u8], w: u32, h: u32) -> Vec<String> {
    let (w, h) = (w as usize, h as usize);
    let mut img = rqrr::PreparedImage::prepare_from_greyscale(w, h, |x, y| {
        let i = (y * w + x) * 4;
        // BGRA -> luma
        ((bgra[i + 2] as u32 * 299 + bgra[i + 1] as u32 * 587 + bgra[i] as u32 * 114) / 1000) as u8
    });
    img.detect_grids()
        .into_iter()
        .filter_map(|g| g.decode().ok().map(|(_, content)| content))
        .collect()
}
