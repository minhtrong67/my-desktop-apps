//! PDF pages to PNG with the renderer built into Windows (no extra DLL).
use std::path::Path;

/// Calls `page(index, png, width_in, height_in)` for each page, one at a time to keep RAM low.
#[cfg(windows)]
pub fn pages(input: &str, dpi: u32, mut page: impl FnMut(u32, Vec<u8>, f32, f32) -> Result<(), String>) -> Result<(), String> {
    use windows::{core::HSTRING, Data::Pdf::{PdfDocument, PdfPageRenderOptions}, Storage::{StorageFile, Streams::{DataReader, InMemoryRandomAccessStream}}};
    let full = std::path::absolute(Path::new(input)).map_err(|e| e.to_string())?;
    let win = || -> windows::core::Result<PdfDocument> {
        let file = StorageFile::GetFileFromPathAsync(&HSTRING::from(full.as_os_str()))?.get()?;
        PdfDocument::LoadFromFileAsync(&file)?.get()
    };
    let doc = win().map_err(|e| e.message())?;
    for i in 0..doc.PageCount().map_err(|e| e.message())? {
        let render = || -> windows::core::Result<(Vec<u8>, f32, f32)> {
            let p = doc.GetPage(i)?;
            let size = p.Size()?; // in 1/96 inch
            let options = PdfPageRenderOptions::new()?;
            options.SetDestinationWidth((size.Width * dpi as f32 / 96.0) as u32)?;
            let stream = InMemoryRandomAccessStream::new()?;
            p.RenderWithOptionsToStreamAsync(&stream, &options)?.get()?;
            let len = stream.Size()? as u32;
            let reader = DataReader::CreateDataReader(&stream.GetInputStreamAt(0)?)?;
            reader.LoadAsync(len)?.get()?;
            let mut png = vec![0; len as usize];
            reader.ReadBytes(&mut png)?;
            Ok((png, size.Width / 96.0, size.Height / 96.0))
        };
        let (png, w, h) = render().map_err(|e| e.message())?;
        page(i, png, w, h)?;
    }
    Ok(())
}

#[cfg(not(windows))]
pub fn pages(_: &str, _: u32, _: impl FnMut(u32, Vec<u8>, f32, f32) -> Result<(), String>) -> Result<(), String> {
    let _ = Path::new("");
    Err("This output is only available on Windows".into())
}
