use crate::convert::{data, image, media, office};
use serde_json::{json, Value};

fn outs(list: &[&str], lossy: &[&str], notes: &[(&str, &str)]) -> Value {
    Value::Array(
        list.iter()
            .map(|f| {
                let note = notes.iter().find(|(k, _)| k == f).map(|(_, n)| *n);
                json!({ "format": f, "lossy": lossy.contains(f), "note": note })
            })
            .collect(),
    )
}

/// Capability matrix: the single source of truth for which formats are really supported.
pub fn capabilities() -> Value {
    let audio_in: Vec<&str> = media::AUDIO_IN.iter().chain(media::VIDEO_IN.iter()).copied().collect();
    json!([
        {
            "category": "image",
            "available": true,
            "inputs": image::INPUTS,
            "outputs": outs(image::OUTPUTS, &["jpg"], &[
                ("webp", "Lossless WebP only"),
                ("gif", "Static image (first frame)"),
                ("ico", "Resized to fit 256×256")
            ]),
            "requires": null,
            "limitations": [
                "AVIF, HEIC/HEIF, SVG and camera RAW files are not supported yet.",
                "Re-encoding always removes EXIF metadata.",
                "Animated GIF/WebP: only the first frame is converted."
            ]
        },
        {
            "category": "video",
            "available": true,
            "inputs": media::VIDEO_IN,
            "outputs": outs(media::VIDEO_OUT, &["mp4","mkv","mov","avi","webm","wmv","flv","mpeg","3gp","gif"], &[("gif", "Palette-optimised, no audio")]),
            "requires": "FFmpeg",
            "limitations": [
                "Needs FFmpeg (bundled in release builds, or set in Settings → Advanced).",
                "Available codecs depend on the FFmpeg build you use (H.265, VP9 and AV1 need their encoders).",
                "Video merging and splitting are not available yet."
            ]
        },
        {
            "category": "audio",
            "available": true,
            "inputs": audio_in,
            "outputs": outs(media::AUDIO_OUT, &["mp3","aac","m4a","ogg","opus","wma"], &[]),
            "requires": "FFmpeg",
            "limitations": [
                "Needs FFmpeg. Video files can be used as input to extract their audio.",
                "Audio merging and splitting are not available yet."
            ]
        },
        {
            "category": "data",
            "available": true,
            "inputs": data::INPUTS,
            "outputs": outs(data::OUTPUTS, &[], &[
                ("toml", "Needs an object at the top level; null is not allowed"),
                ("xlsx", "First sheet only; array of objects or rows"),
                ("csv", "Nested values are written as JSON text")
            ]),
            "requires": null,
            "limitations": [
                "Spreadsheet dates are exported as Excel serial numbers.",
                "XML comments and processing instructions are dropped; attributes are stored as @name keys.",
                "Only the first worksheet of a workbook is read."
            ]
        },
        {
            "category": "document",
            "available": true,
            "inputs": office::INPUTS,
            "outputs": outs(office::OUTPUTS, &[], &[
                ("txt", "Plain text, formatting is lost"),
                ("csv", "First sheet only"),
                ("html", "Simple HTML, layout may differ")
            ]),
            "matrix": office::INPUTS.iter().map(|e| (e.to_string(), office::outputs_for(e))).collect::<std::collections::BTreeMap<_, _>>(),
            "requires": "LibreOffice",
            "limitations": [
                "Needs LibreOffice (free) installed, or its path set in Settings → Advanced.",
                "Layout is preserved as far as LibreOffice can; complex fonts, macros and some effects may change.",
                "PDF is an output only: PDF to Word/Excel and PDF editing are not supported.",
                "Password-protected files cannot be converted.",
                "Each conversion starts LibreOffice in the background, so it takes a few seconds per file."
            ]
        }
    ])
}
