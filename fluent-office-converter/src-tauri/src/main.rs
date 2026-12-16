#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
mod engine;
mod pdf;
mod render;
use std::{fs, path::{Path, PathBuf}};

#[tauri::command]
fn accent_color() -> String {
    #[cfg(windows)]
    {
        use winreg::{enums::HKEY_CURRENT_USER, RegKey};
        if let Ok(v) = RegKey::predef(HKEY_CURRENT_USER).open_subkey(r"Software\Microsoft\Windows\DWM").and_then(|k| k.get_value::<u32, _>("AccentColor")) {
            return format!("#{:02x}{:02x}{:02x}", v & 255, (v >> 8) & 255, (v >> 16) & 255); // stored as ABGR
        }
    }
    "#0078d4".into()
}

fn lower_ext(p: &Path) -> String { p.extension().and_then(|e| e.to_str()).unwrap_or("").to_lowercase() }
fn stem_of(p: &Path) -> Result<String, String> { Ok(p.file_stem().ok_or("Invalid file name")?.to_string_lossy().into_owned()) }
fn text(p: PathBuf) -> String { p.to_string_lossy().into_owned() }
fn dest_of(src: &Path, out_dir: &str) -> Result<PathBuf, String> {
    Ok(if out_dir.is_empty() { src.parent().ok_or("No parent folder")?.to_path_buf() } else { out_dir.into() })
}

fn run(input: &str, to: &str, out_dir: &str, dpi: u32) -> Result<String, String> {
    let src = Path::new(input);
    let ext = lower_ext(src);
    let stem = stem_of(src)?;
    let dest = dest_of(src, out_dir)?;
    if ext == "pdf" && to == "png" {
        let folder = pdf::unique(&dest, &stem, "");
        fs::create_dir_all(&folder).map_err(|e| e.to_string())?;
        render::pages(input, dpi, |i, png, _, _| fs::write(folder.join(format!("page-{:03}.png", i + 1)), png).map_err(|e| e.to_string()))?;
        return Ok(text(folder));
    }
    let out = pdf::unique(&dest, &stem, to.trim_end_matches("-layout"));
    if ext == "pdf" && to == "xlsx" {
        pdf::to_xlsx(input, &out)?;
    } else if to == "docx-layout" {
        let mut pages = vec![];
        render::pages(input, dpi, |_, png, w, h| { pages.push(engine::Block::Image(png, w, h)); Ok(()) })?;
        engine::write(&pages, "docx", &out)?;
    } else {
        engine::write(&engine::read(input)?, to, &out)?;
    }
    Ok(text(out))
}

/// Runs blocking work off the UI thread; a panic in a PDF parser becomes an error message.
async fn blocking(f: impl FnOnce() -> Result<String, String> + Send + 'static) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(f).await.map_err(|_| "This file could not be processed".to_string())?
}

#[tauri::command]
async fn merge(inputs: Vec<String>, out_dir: String) -> Result<String, String> {
    blocking(move || {
        let first = Path::new(inputs.first().ok_or("No files")?);
        let out = pdf::unique(&dest_of(first, &out_dir)?, "merged", "pdf");
        pdf::merge(&inputs, &out)?;
        Ok(text(out))
    }).await
}

#[tauri::command]
async fn split(input: String, ranges: String, out_dir: String) -> Result<String, String> {
    blocking(move || {
        let src = Path::new(&input);
        pdf::split(&input, &ranges, &dest_of(src, &out_dir)?, &stem_of(src)?).map(text)
    }).await
}

#[tauri::command]
async fn convert(input: String, to: String, out_dir: String, dpi: u32) -> Result<String, String> {
    blocking(move || run(&input, &to, &out_dir, dpi)).await
}

/// Opens an output folder, or reveals an output file inside its folder.
#[tauri::command]
fn show(path: String) -> Result<(), String> {
    let result = if Path::new(&path).is_dir() { tauri_plugin_opener::open_path(&path, None::<&str>) } else { tauri_plugin_opener::reveal_item_in_dir(&path) };
    result.map_err(|e| e.to_string())
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![accent_color, convert, merge, split, show])
        .run(tauri::generate_context!())
        .expect("error while running app");
}
