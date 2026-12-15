#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
use image::{DynamicImage, ImageDecoder, ImageReader};
use std::{fs, os::windows::process::CommandExt, path::{Path, PathBuf}, process::Command};

type Res<T = ()> = Result<T, String>;

fn s<E: std::fmt::Display>(e: E) -> String { e.to_string() }

fn hidden(name: &str) -> Command {
    let mut c = Command::new(name);
    c.creation_flags(0x08000000); // no console window
    c
}

/// Windows accent colour, stored as 0xAABBGGRR
#[tauri::command(async)]
fn accent() -> Option<String> {
    let mut c = hidden("reg");
    c.args(["query", r"HKCU\Software\Microsoft\Windows\DWM", "/v", "AccentColor"]);
    let out = String::from_utf8(c.output().ok()?.stdout).ok()?;
    let v = u32::from_str_radix(out.split_whitespace().last()?.strip_prefix("0x")?, 16).ok()?;
    Some(format!("#{:02x}{:02x}{:02x}", v & 255, (v >> 8) & 255, (v >> 16) & 255))
}

/// Windows blocks drag and drop into an elevated process
#[tauri::command(async)]
fn elevated() -> bool {
    hidden("fltmc").output().is_ok_and(|o| o.status.success())
}

#[tauri::command]
fn reveal(path: String) {
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        let _ = Command::new("explorer").raw_arg(format!("/select,\"{}\"", path.replace('/', "\\"))).spawn();
    }
    #[cfg(not(windows))]
    let _ = path;
}

/// Never overwrite an existing file.
fn unique(dir: &Path, stem: &str, ext: &str) -> PathBuf {
    let dot = if ext.is_empty() { String::new() } else { format!(".{ext}") };
    let mut p = dir.join(format!("{stem}{dot}"));
    let mut i = 1;
    while p.exists() {
        p = dir.join(format!("{stem} ({i}){dot}"));
        i += 1;
    }
    p
}

fn jpeg(rgb: &image::RgbImage, quality: u8) -> Res<Vec<u8>> {
    let mut data = Vec::new();
    rgb.write_with_encoder(image::codecs::jpeg::JpegEncoder::new_with_quality(&mut data, quality)).map_err(s)?;
    Ok(data)
}

/// One-page PDF holding the picture as JPEG
fn image_pdf(rgb: &image::RgbImage, out: &Path, quality: u8) -> Res {
    let (w, h) = rgb.dimensions();
    let jpg = jpeg(rgb, quality)?;
    let draw = format!("q {w} 0 0 {h} 0 0 cm /I Do Q");
    let mut image = format!("<</Type/XObject/Subtype/Image/Width {w}/Height {h}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length {}>>stream\n", jpg.len()).into_bytes();
    image.extend(jpg);
    image.extend(b"\nendstream");
    let objects = [
        b"<</Type/Catalog/Pages 2 0 R>>".to_vec(),
        b"<</Type/Pages/Kids[3 0 R]/Count 1>>".to_vec(),
        format!("<</Type/Page/Parent 2 0 R/MediaBox[0 0 {w} {h}]/Resources<</XObject<</I 4 0 R>>>>/Contents 5 0 R>>").into_bytes(),
        image,
        format!("<</Length {}>>stream\n{draw}\nendstream", draw.len()).into_bytes(),
    ];
    let mut pdf = b"%PDF-1.4\n".to_vec();
    let mut xref = String::from("xref\n0 6\n0000000000 65535 f \n");
    for (i, body) in objects.iter().enumerate() {
        xref += &format!("{:010} 00000 n \n", pdf.len());
        pdf.extend(format!("{} 0 obj\n", i + 1).bytes());
        pdf.extend(body);
        pdf.extend(b"\nendobj\n");
    }
    let start = pdf.len();
    pdf.extend(format!("{xref}trailer\n<</Size 6/Root 1 0 R>>\nstartxref\n{start}\n%%EOF").bytes());
    fs::write(out, pdf).map_err(s)
}

/// Decode and apply the camera rotation stored in EXIF
fn svg(path: &Path) -> Result<DynamicImage, String> {
    use resvg::{tiny_skia, usvg};
    let mut options = usvg::Options { resources_dir: path.parent().map(Into::into), ..Default::default() };
    options.fontdb_mut().load_system_fonts();
    let tree = usvg::Tree::from_data(&fs::read(path).map_err(s)?, &options).map_err(s)?;
    let size = tree.size().to_int_size();
    let mut map = tiny_skia::Pixmap::new(size.width(), size.height()).ok_or("Invalid SVG size")?;
    resvg::render(&tree, tiny_skia::Transform::identity(), &mut map.as_mut());
    let data = map.pixels().iter().flat_map(|p| {
        let c = p.demultiply();
        [c.red(), c.green(), c.blue(), c.alpha()]
    }).collect();
    image::RgbaImage::from_raw(size.width(), size.height(), data).map(DynamicImage::ImageRgba8).ok_or("Invalid SVG".into())
}

fn open(path: &Path) -> Result<DynamicImage, String> {
    if path.extension().is_some_and(|e| e.eq_ignore_ascii_case("svg")) { return svg(path); }
    let mut decoder = ImageReader::open(path).map_err(s)?.with_guessed_format().map_err(s)?.into_decoder().map_err(s)?;
    let orientation = decoder.orientation().map_err(s)?;
    let mut img = DynamicImage::from_decoder(decoder).map_err(s)?;
    img.apply_orientation(orientation);
    Ok(img)
}

fn picture(input: &Path, target: &str, out: &Path, quality: u8) -> Result<(), String> {
    let mut img = open(input)?;
    if target == "jpg" || target == "pdf" {
        // No alpha here: blend onto white
        let mut rgba = img.to_rgba8();
        for p in rgba.pixels_mut() {
            let a = p[3] as u32;
            for i in 0..3 { p[i] = ((p[i] as u32 * a + 255 * (255 - a)) / 255) as u8; }
        }
        let rgb = DynamicImage::ImageRgba8(rgba).to_rgb8();
        return if target == "pdf" {
            image_pdf(&rgb, out, quality)
        } else {
            fs::write(out, jpeg(&rgb, quality)?).map_err(s)
        };
    }
    if target == "ico" && (img.width() > 256 || img.height() > 256) { img = img.thumbnail(256, 256); }
    if target == "avif" {
        let file = std::io::BufWriter::new(fs::File::create(out).map_err(s)?);
        let encoder = image::codecs::avif::AvifEncoder::new_with_speed_quality(file, 8, quality);
        return img.to_rgba8().write_with_encoder(encoder).map_err(s);
    }
    if target == "ppm" { return img.to_rgb8().save_with_format(out, image::ImageFormat::Pnm).map_err(s); }
    let format = image::ImageFormat::from_extension(target).ok_or("Unsupported format")?;
    DynamicImage::ImageRgba8(img.to_rgba8()).save_with_format(out, format).map_err(s)
}

/// Only the author's GitHub pages may be opened
#[tauri::command]
fn open_url(url: String) {
    if url.starts_with("https://github.com/minhtrong67") {
        let _ = Command::new("explorer").arg(url).spawn();
    }
}

#[tauri::command(async)]
fn convert(input: String, target: String, out_dir: Option<String>, quality: u8) -> Result<String, String> {
    let src = PathBuf::from(&input);
    let stem = src.file_stem().and_then(|e| e.to_str()).unwrap_or("image").to_string();
    let dir = out_dir.map(PathBuf::from).unwrap_or_else(|| src.parent().unwrap_or(Path::new(".")).to_path_buf());
    let out = unique(&dir, &stem, &target);
    picture(&src, &target, &out, quality).inspect_err(|_| { let _ = fs::remove_file(&out); })?;
    Ok(out.display().to_string())
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![convert, accent, elevated, reveal, open_url])
        .run(tauri::generate_context!())
        .expect("error while running Fluent Image Converter");
}
