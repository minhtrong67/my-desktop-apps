use lopdf::{dictionary, Document, Object};
use pdf_extract::{MediaBox, OutputDev, OutputError, Transform};
use std::{fs, path::{Path, PathBuf}};

fn err<E: std::fmt::Display>(e: E) -> String { e.to_string() }

/// A path that never overwrites an existing file or folder. Empty `ext` means a folder.
pub fn unique(dir: &Path, stem: &str, ext: &str) -> PathBuf {
    let name = |s: String| dir.join(if ext.is_empty() { s } else { format!("{s}.{ext}") });
    let mut path = name(stem.to_string());
    let mut n = 1;
    while path.exists() { path = name(format!("{stem} ({n})")); n += 1; }
    path
}

pub fn merge(inputs: &[String], out: &Path) -> Result<(), String> {
    let mut all = Document::with_version("1.7");
    let root = all.new_object_id();
    let mut next = root.0 + 1;
    let mut kids: Vec<Object> = vec![];
    for file in inputs {
        let mut doc = Document::load(file).map_err(err)?;
        doc.renumber_objects_with(next);
        next = doc.max_id + 1;
        for id in doc.get_pages().into_values() {
            let mut page = doc.get_dictionary(id).map_err(err)?.clone();
            // Copy attributes inherited from the old page tree.
            for key in [b"MediaBox".as_slice(), b"CropBox", b"Resources", b"Rotate"] {
                let mut parent = page.get(b"Parent").and_then(Object::as_reference).ok();
                while !page.has(key) {
                    let Some(Ok(node)) = parent.map(|p| doc.get_dictionary(p)) else { break };
                    if let Ok(v) = node.get(key) { page.set(key, v.clone()); }
                    parent = node.get(b"Parent").and_then(Object::as_reference).ok();
                }
            }
            page.set("Parent", root);
            doc.objects.insert(id, page.into());
            kids.push(id.into());
        }
        all.objects.extend(doc.objects);
    }
    all.objects.insert(root, dictionary! { "Type" => "Pages", "Count" => kids.len() as i64, "Kids" => kids }.into());
    all.max_id = next;
    let catalog = all.add_object(dictionary! { "Type" => "Catalog", "Pages" => root });
    all.trailer.set("Root", catalog);
    all.prune_objects();
    all.compress();
    all.save(out).map_err(err)?;
    Ok(())
}

/// "1-3,5" becomes one file with those pages; an empty string makes one file per page.
pub fn split(input: &str, ranges: &str, dir: &Path, stem: &str) -> Result<PathBuf, String> {
    let doc = Document::load(input).map_err(err)?;
    let total = doc.get_pages().len() as u32;
    let save = |keep: &[u32], path: &Path| -> Result<(), String> {
        let mut part = doc.clone();
        let drop: Vec<u32> = (1..=total).filter(|p| !keep.contains(p)).collect();
        part.delete_pages(&drop);
        part.prune_objects();
        part.save(path).map_err(err)?;
        Ok(())
    };
    if ranges.trim().is_empty() {
        let folder = unique(dir, stem, "");
        fs::create_dir_all(&folder).map_err(err)?;
        for p in 1..=total { save(&[p], &folder.join(format!("page-{p:03}.pdf")))?; }
        return Ok(folder);
    }
    let mut keep = vec![];
    for part in ranges.split(',') {
        let (a, b) = part.split_once('-').unwrap_or((part, part));
        let a: u32 = a.trim().parse().map_err(|_| "Invalid page range")?;
        let b: u32 = b.trim().parse().map_err(|_| "Invalid page range")?;
        if a == 0 || a > b || b > total { return Err(format!("Pages must be between 1 and {total}")); }
        keep.extend(a..=b);
    }
    let path = unique(dir, &format!("{stem}-pages"), "pdf");
    save(&keep, &path)?;
    Ok(path)
}

struct Glyph { x: f64, y: f64, w: f64, size: f64, text: String }
#[derive(Default)]
struct Grid { pages: Vec<Vec<Glyph>> }

impl OutputDev for Grid {
    fn begin_page(&mut self, _: u32, _: &MediaBox, _: Option<(f64, f64, f64, f64)>) -> Result<(), OutputError> { self.pages.push(vec![]); Ok(()) }
    fn end_page(&mut self) -> Result<(), OutputError> { Ok(()) }
    fn output_character(&mut self, t: &Transform, width: f64, _: f64, font: f64, c: &str) -> Result<(), OutputError> {
        let size = font * t.m11.hypot(t.m12);
        if let Some(page) = self.pages.last_mut() {
            if !c.trim().is_empty() { page.push(Glyph { x: t.m31, y: t.m32, w: width * size, size, text: c.into() }); }
        }
        Ok(())
    }
    fn begin_word(&mut self) -> Result<(), OutputError> { Ok(()) }
    fn end_word(&mut self) -> Result<(), OutputError> { Ok(()) }
    fn end_line(&mut self) -> Result<(), OutputError> { Ok(()) }
}

/// Rebuilds rows and columns from character positions; one sheet per page.
pub fn to_xlsx(input: &str, out: &Path) -> Result<(), String> {
    let mut grid = Grid::default();
    let doc = pdf_extract::Document::load(input).map_err(err)?;
    pdf_extract::output_doc(&doc, &mut grid).map_err(err)?;
    if grid.pages.iter().all(Vec::is_empty) { return Err("No text found (scanned PDF needs OCR)".into()); }
    let mut book = rust_xlsxwriter::Workbook::new();
    for mut glyphs in grid.pages {
        glyphs.sort_by(|a, b| b.y.total_cmp(&a.y));
        let mut rows: Vec<Vec<Glyph>> = vec![];
        for g in glyphs {
            match rows.last_mut() {
                Some(r) if (r[0].y - g.y).abs() < g.size * 0.5 => r.push(g),
                _ => rows.push(vec![g]),
            }
        }
        // (start x, text) per cell: a wide gap starts a new cell.
        let rows: Vec<Vec<(f64, String)>> = rows.into_iter().map(|mut r| {
            r.sort_by(|a, b| a.x.total_cmp(&b.x));
            let mut cells: Vec<(f64, String)> = vec![];
            let mut end = f64::MIN;
            for g in r {
                let gap = g.x - end;
                match cells.last_mut() {
                    Some(c) if gap < g.size * 0.9 => { if gap > g.size * 0.2 { c.1.push(' '); } c.1.push_str(&g.text); }
                    _ => cells.push((g.x, g.text.clone())),
                }
                end = g.x + g.w;
            }
            cells
        }).collect();
        let mut xs: Vec<f64> = rows.iter().flatten().map(|c| c.0).collect();
        xs.sort_by(f64::total_cmp);
        xs.dedup_by(|a, b| *a - *b < 12.0);
        let sheet = book.add_worksheet();
        for (r, cells) in rows.iter().enumerate() {
            let mut free = 0;
            for (x, text) in cells {
                let col = xs.partition_point(|v| *v <= *x + 0.1).saturating_sub(1).max(free);
                free = col + 1;
                // Keep codes such as 00123 as text.
                let code = text.len() > 1 && text.starts_with('0') && !text.starts_with("0.");
                match text.parse::<f64>() {
                    Ok(n) if !code && n.is_finite() && text.len() < 16 => sheet.write_number(r as u32, col as u16, n),
                    _ => sheet.write_string(r as u32, col as u16, text),
                }.map_err(err)?;
            }
        }
        sheet.autofit();
    }
    book.save(out).map_err(err)
}
