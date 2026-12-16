//! Native document engine: every input becomes a list of blocks, every output is written from it.
use lopdf::{content::{Content, Operation}, dictionary, Document, Object, Stream, StringFormat};
use std::{collections::BTreeMap, fs, io::{Read, Write}, path::Path};

pub enum Block { Text(u8, String), Table(Vec<Vec<String>>), Image(Vec<u8>, f32, f32), Break }
fn err<E: std::fmt::Display>(e: E) -> String { e.to_string() }

pub fn read(path: &str) -> Result<Vec<Block>, String> {
    let ext = Path::new(path).extension().and_then(|e| e.to_str()).unwrap_or("").to_lowercase();
    let mut out = vec![];
    match ext.as_str() {
        "txt" | "md" => out.extend(String::from_utf8_lossy(&fs::read(path).map_err(err)?).trim_start_matches('\u{feff}').lines().map(|l| Block::Text(0, l.into()))),
        "csv" => {
            let mut reader = csv::ReaderBuilder::new().has_headers(false).flexible(true).from_path(path).map_err(err)?;
            out.push(Block::Table(reader.records().map(|r| r.map(|r| r.iter().map(String::from).collect())).collect::<Result<_, _>>().map_err(err)?));
        }
        "xls" | "xlsx" | "xlsm" | "ods" => {
            use calamine::Reader;
            let mut book = calamine::open_workbook_auto(path).map_err(err)?;
            for name in book.sheet_names() {
                let range = book.worksheet_range(&name).map_err(err)?;
                out.push(Block::Text(1, name));
                out.push(Block::Table(range.rows().map(|r| r.iter().map(|c| c.to_string()).collect()).collect()));
            }
        }
        "png" | "jpg" | "jpeg" | "bmp" => {
            let img = image::open(path).map_err(err)?;
            let mut png = std::io::Cursor::new(vec![]);
            img.write_to(&mut png, image::ImageFormat::Png).map_err(err)?;
            out.push(Block::Image(png.into_inner(), img.width() as f32 / 96.0, img.height() as f32 / 96.0));
        }
        "pdf" => {
            let text = pdf_extract::extract_text(path).map_err(err)?;
            out.extend(text.lines().filter(|l| !l.trim().is_empty()).map(|l| Block::Text(0, l.trim().into())));
            if out.is_empty() { return Err("No text found (scanned PDF needs OCR)".into()); }
        }
        "docx" | "docm" | "odt" | "odp" | "pptx" | "pptm" => {
            let mut zip = zip::ZipArchive::new(fs::File::open(path).map_err(err)?).map_err(err)?;
            let parts: Vec<String> = if ext.starts_with("ppt") {
                let mut slides: Vec<(u32, String)> = zip.file_names().filter_map(|n| Some((n.strip_prefix("ppt/slides/slide")?.strip_suffix(".xml")?.parse().ok()?, n.to_string()))).collect();
                slides.sort();
                slides.into_iter().map(|s| s.1).collect()
            } else if ext.starts_with("od") { vec!["content.xml".into()] } else { vec!["word/document.xml".into()] };
            for (i, part) in parts.iter().enumerate() {
                let mut xml = String::new();
                zip.by_name(part).map_err(err)?.read_to_string(&mut xml).map_err(err)?;
                if i > 0 { out.push(Block::Break); }
                walk(roxmltree::Document::parse(&xml).map_err(err)?.root_element(), ext.starts_with("od"), &mut out);
            }
        }
        _ => return Err(format!("Unsupported input: {ext}")),
    }
    Ok(out)
}

/// Shared by Word, PowerPoint and OpenDocument XML.
fn walk(node: roxmltree::Node, odf: bool, out: &mut Vec<Block>) {
    match node.tag_name().name() {
        "tbl" | "table" => out.push(Block::Table(node.descendants().filter(|n| matches!(n.tag_name().name(), "tr" | "table-row"))
            .map(|r| r.children().filter(|n| matches!(n.tag_name().name(), "tc" | "table-cell")).map(|c| {
                c.descendants().filter(|n| matches!(n.tag_name().name(), "p" | "h")).map(|p| paragraph(p, odf)).collect::<Vec<_>>().join(" ")
            }).collect()).collect())),
        name @ ("p" | "h") => {
            let style = node.descendants().find(|n| n.tag_name().name() == "pStyle").and_then(|n| n.attributes().find(|a| a.name() == "val")).map(|a| a.value());
            let heading = name == "h" || style.is_some_and(|s| s.starts_with("Heading") || s == "Title");
            out.push(Block::Text(heading as u8, paragraph(node, odf)));
        }
        // Skip the duplicate copy Word keeps for old readers.
        "Fallback" | "annotation" => {}
        _ => for child in node.children() { walk(child, odf, out) },
    }
}

fn paragraph(node: roxmltree::Node, odf: bool) -> String {
    let mut s = String::new();
    for n in node.descendants() {
        match n.tag_name().name() {
            "tab" if odf || n.parent().is_some_and(|p| p.tag_name().name() == "r") => s.push('\t'),
            "br" | "line-break" => s.push('\n'),
            "s" if odf => s.push(' '),
            "t" if !odf => s.push_str(n.text().unwrap_or("")),
            _ if odf && n.is_text() => s.push_str(n.text().unwrap_or("")),
            _ => {}
        }
    }
    s
}

pub fn write(blocks: &[Block], to: &str, path: &Path) -> Result<(), String> {
    match to {
        "txt" | "html" => {
            let esc = |s: &str| s.replace('&', "&amp;").replace('<', "&lt;").replace('>', "&gt;");
            let html = to == "html";
            let mut s = String::from(if html { "<!doctype html><meta charset=\"utf-8\"><style>body{font:15px system-ui;max-width:48em;margin:2em auto}td{border:1px solid #999;padding:4px 8px}table{border-collapse:collapse}p{white-space:pre-wrap}</style>\n" } else { "" });
            for b in blocks {
                match b {
                    Block::Text(h, t) if html => { let tag = if *h > 0 { "h2" } else { "p" }; s += &format!("<{tag}>{}</{tag}>\n", esc(t)); }
                    Block::Text(_, t) => { s += t; s.push('\n'); }
                    Block::Table(rows) if html => { s += "<table>"; for r in rows { s += "<tr>"; for c in r { s += &format!("<td>{}</td>", esc(c)); } s += "</tr>"; } s += "</table>\n"; }
                    Block::Table(rows) => for r in rows { s += &r.join("\t"); s.push('\n'); },
                    _ => s.push('\n'),
                }
            }
            fs::write(path, s).map_err(err)
        }
        "csv" => {
            let mut w = csv::WriterBuilder::new().flexible(true).from_writer(b"\xef\xbb\xbf".to_vec());
            for b in blocks { if let Block::Table(rows) = b { for r in rows { w.write_record(r).map_err(err)?; } } }
            fs::write(path, w.into_inner().map_err(err)?).map_err(err)
        }
        "xlsx" => {
            let mut book = rust_xlsxwriter::Workbook::new();
            let mut name = String::new();
            for b in blocks {
                match b {
                    Block::Text(1, t) => name = t.clone(),
                    Block::Table(rows) => {
                        let sheet = book.add_worksheet();
                        let _ = sheet.set_name(&name); // keeps the default name if invalid
                        for (r, row) in rows.iter().enumerate() {
                            for (c, v) in row.iter().enumerate() {
                                match v.parse::<f64>() {
                                    Ok(n) if n.is_finite() && v.len() < 16 && !(v.len() > 1 && v.starts_with('0') && !v.starts_with("0.")) => sheet.write_number(r as u32, c as u16, n),
                                    _ => sheet.write_string(r as u32, c as u16, v),
                                }.map_err(err)?;
                            }
                        }
                        sheet.autofit();
                    }
                    _ => {}
                }
            }
            book.save(path).map_err(err)
        }
        "docx" => docx(blocks, path),
        "pdf" => pdf(blocks, path),
        _ => Err(format!("Unsupported output: {to}")),
    }
}

fn docx(blocks: &[Block], path: &Path) -> Result<(), String> {
    let esc = |s: &str| s.chars().filter(|c| *c >= ' ' || matches!(c, '\t' | '\n')).collect::<String>().replace('&', "&amp;").replace('<', "&lt;").replace('>', "&gt;");
    let para = |t: &str, heading: bool| {
        let style = if heading { "<w:rPr><w:b/><w:sz w:val=\"32\"/></w:rPr>" } else { "" };
        let text = esc(t).replace('\t', "</w:t><w:tab/><w:t xml:space=\"preserve\">").replace('\n', "</w:t><w:br/><w:t xml:space=\"preserve\">");
        format!("<w:p><w:r>{style}<w:t xml:space=\"preserve\">{text}</w:t></w:r></w:p>")
    };
    let mut zip = zip::ZipWriter::new(fs::File::create(path).map_err(err)?);
    let opt = zip::write::SimpleFileOptions::default();
    let mut put = |name: &str, data: &[u8]| -> Result<(), String> { zip.start_file(name, opt).map_err(err)?; zip.write_all(data).map_err(err) };
    let (mut body, mut rels, mut n) = (String::new(), String::new(), 0);
    for b in blocks {
        match b {
            Block::Text(h, t) => body += &para(t, *h > 0),
            Block::Table(rows) => {
                let cols = rows.iter().map(Vec::len).max().unwrap_or(0);
                if cols == 0 { continue; }
                body += "<w:tbl><w:tblPr><w:tblW w:w=\"5000\" w:type=\"pct\"/><w:tblBorders>";
                for side in ["top", "left", "bottom", "right", "insideH", "insideV"] { body += &format!("<w:{side} w:val=\"single\" w:sz=\"4\"/>"); }
                body += "</w:tblBorders></w:tblPr><w:tblGrid>";
                body += &"<w:gridCol/>".repeat(cols);
                body += "</w:tblGrid>";
                for r in rows {
                    body += "<w:tr>";
                    for c in 0..cols { body += &format!("<w:tc>{}</w:tc>", para(r.get(c).map_or("", |s| s), false)); }
                    body += "</w:tr>";
                }
                body += "</w:tbl><w:p/>";
            }
            Block::Image(png, w, h) => {
                n += 1;
                put(&format!("word/media/{n}.png"), png)?;
                let k = (6.5 / w).min(9.0 / h).min(1.0);
                let (cx, cy) = ((w * k * 914400.0) as i64, (h * k * 914400.0) as i64);
                rels += &format!("<Relationship Id=\"r{n}\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/image\" Target=\"media/{n}.png\"/>");
                body += &format!("<w:p><w:r><w:drawing><wp:inline><wp:extent cx=\"{cx}\" cy=\"{cy}\"/><wp:docPr id=\"{n}\" name=\"p{n}\"/><a:graphic><a:graphicData uri=\"http://schemas.openxmlformats.org/drawingml/2006/picture\"><pic:pic><pic:nvPicPr><pic:cNvPr id=\"{n}\" name=\"p{n}\"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed=\"r{n}\"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:ext cx=\"{cx}\" cy=\"{cy}\"/></a:xfrm><a:prstGeom prst=\"rect\"/></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>");
            }
            Block::Break => body += "<w:p><w:r><w:br w:type=\"page\"/></w:r></w:p>",
        }
    }
    put("[Content_Types].xml", br#"<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>"#)?;
    put("_rels/.rels", br#"<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="r0" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>"#)?;
    put("word/_rels/document.xml.rels", format!("<Relationships xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\">{rels}</Relationships>").as_bytes())?;
    put("word/document.xml", format!("<w:document xmlns:w=\"http://schemas.openxmlformats.org/wordprocessingml/2006/main\" xmlns:r=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships\" xmlns:wp=\"http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing\" xmlns:a=\"http://schemas.openxmlformats.org/drawingml/2006/main\" xmlns:pic=\"http://schemas.openxmlformats.org/drawingml/2006/picture\"><w:body>{body}</w:body></w:document>").as_bytes())?;
    zip.finish().map_err(err)?;
    Ok(())
}

const W: f32 = 595.0;
const H: f32 = 842.0;
const M: f32 = 50.0;

/// A4 layout with an embedded Unicode font, so Vietnamese text renders correctly.
fn pdf(blocks: &[Block], path: &Path) -> Result<(), String> {
    let font = ["C:/Windows/Fonts/arial.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", "/System/Library/Fonts/Supplemental/Arial.ttf"]
        .iter().find_map(|p| fs::read(p).ok()).ok_or("No system font found")?;
    let face = ttf_parser::Face::parse(&font, 0).map_err(err)?;
    let k = 1000.0 / face.units_per_em() as f32;
    let glyph = |c: char| face.glyph_index(c).unwrap_or_default();
    let adv = |c: char| face.glyph_hor_advance(glyph(c)).unwrap_or(500) as f32 * k;
    let wrap = |text: &str, size: f32, width: f32| -> Vec<String> {
        let mut lines = vec![];
        for part in text.replace('\t', "    ").split('\n') {
            let (mut line, mut used) = (String::new(), 0.0);
            for word in part.split_inclusive(' ') {
                let w: f32 = word.chars().map(|c| adv(c) * size / 1000.0).sum();
                if used + w > width && !line.is_empty() { lines.push(std::mem::take(&mut line)); used = 0.0; }
                for c in word.chars() {
                    let cw = adv(c) * size / 1000.0;
                    if used + cw > width && !line.is_empty() && c != ' ' { lines.push(std::mem::take(&mut line)); used = 0.0; }
                    line.push(c);
                    used += cw;
                }
            }
            lines.push(line);
        }
        lines
    };

    let mut doc = Document::with_version("1.7");
    let pages_id = doc.new_object_id();
    let font_id = doc.new_object_id();
    let mut used = BTreeMap::new();
    let mut kids: Vec<Object> = vec![];
    let mut ops: Vec<Operation> = vec![];
    let mut images: Vec<(String, lopdf::ObjectId)> = vec![];
    let mut y = H - M;

    macro_rules! flush { () => {{
        let content = Content { operations: std::mem::take(&mut ops) }.encode().map_err(err)?;
        let content = doc.add_object(Stream::new(dictionary! {}, content));
        let mut x = lopdf::Dictionary::new();
        for (name, id) in images.drain(..) { x.set(name, id); }
        let page = doc.add_object(dictionary! { "Type" => "Page", "Parent" => pages_id, "Contents" => content,
            "MediaBox" => vec![0.into(), 0.into(), Object::Real(W), Object::Real(H)],
            "Resources" => dictionary! { "Font" => dictionary! { "F" => font_id }, "XObject" => x } });
        kids.push(page.into());
        y = H - M;
    }}; }
    macro_rules! line { ($x:expr, $size:expr, $text:expr) => {{
        let mut hex = vec![];
        for c in $text.chars().filter(|c| !c.is_control()) { let g = glyph(c).0; used.insert(g, c); hex.extend(g.to_be_bytes()); }
        ops.extend([Operation::new("BT", vec![]), Operation::new("Tf", vec!["F".into(), Object::Real($size)]),
            Operation::new("Td", vec![Object::Real($x), Object::Real(y)]),
            Operation::new("Tj", vec![Object::String(hex, StringFormat::Hexadecimal)]), Operation::new("ET", vec![])]);
    }}; }

    for block in blocks {
        match block {
            Block::Text(h, t) => {
                let size = if *h > 0 { 16.0 } else { 11.0 };
                for l in wrap(t, size, W - 2.0 * M) {
                    if y - size * 1.4 < M { flush!(); }
                    y -= size * 1.4;
                    line!(M, size, l);
                }
            }
            Block::Table(rows) => {
                let cols = rows.iter().map(Vec::len).max().unwrap_or(0).max(1);
                // Narrow the text for wide sheets so columns stay readable.
                let size: f32 = if cols > 8 { 6.0 } else { 9.0 };
                let cw = (W - 2.0 * M) / cols as f32;
                for row in rows {
                    let cells: Vec<Vec<String>> = (0..cols).map(|c| wrap(row.get(c).map_or("", |s| s), size, (cw - 6.0).max(size))).collect();
                    let n = cells.iter().map(Vec::len).max().unwrap_or(1);
                    for i in 0..n {
                        if y - size * 1.5 < M { flush!(); }
                        y -= size * 1.5;
                        for (c, cell) in cells.iter().enumerate() { if let Some(l) = cell.get(i) { line!(M + c as f32 * cw + 3.0, size, l); } }
                    }
                    ops.extend([Operation::new("w", vec![Object::Real(0.3)]), Operation::new("m", vec![Object::Real(M), Object::Real(y - 3.0)]),
                        Operation::new("l", vec![Object::Real(W - M), Object::Real(y - 3.0)]), Operation::new("S", vec![])]);
                }
                y -= 10.0;
            }
            Block::Image(png, w, h) => {
                let img = image::load_from_memory(png).map_err(err)?.to_rgb8();
                let scale = ((W - 2.0 * M) / (w * 72.0)).min((H - 2.0 * M) / (h * 72.0)).min(1.0) * 72.0;
                let (dw, dh) = (w * scale, h * scale);
                if y - dh < M { flush!(); }
                y -= dh;
                let mut stream = Stream::new(dictionary! { "Type" => "XObject", "Subtype" => "Image", "Width" => img.width() as i64, "Height" => img.height() as i64, "ColorSpace" => "DeviceRGB", "BitsPerComponent" => 8 }, img.into_raw());
                stream.compress().map_err(err)?;
                let name = format!("I{}", images.len());
                images.push((name.clone(), doc.add_object(stream)));
                ops.extend([Operation::new("q", vec![]), Operation::new("cm", [dw, 0.0, 0.0, dh, M, y].into_iter().map(Object::Real).collect()),
                    Operation::new("Do", vec![name.as_str().into()]), Operation::new("Q", vec![])]);
            }
            Block::Break => if !ops.is_empty() { flush!(); },
        }
    }
    if !ops.is_empty() || kids.is_empty() { flush!(); }
    let _ = y;

    let widths: Vec<Object> = used.values().zip(used.keys()).flat_map(|(c, g)| [Object::from(*g as i64), Object::Array(vec![Object::Real(adv(*c))])]).collect();
    let pairs: Vec<String> = used.iter().map(|(g, c)| {
        let mut units = [0u16; 2];
        let hex: String = c.encode_utf16(&mut units).iter().map(|u| format!("{u:04X}")).collect();
        format!("<{g:04X}> <{hex}>")
    }).collect();
    let mut cmap = String::from("/CIDInit /ProcSet findresource begin 12 dict begin begincmap /CMapName /U def 1 begincodespacerange <0000> <FFFF> endcodespacerange\n");
    for chunk in pairs.chunks(100) { cmap += &format!("{} beginbfchar\n{}\nendbfchar\n", chunk.len(), chunk.join("\n")); }
    cmap += "endcmap CMapName currentdict /CMap defineresource pop end end";
    let cmap = doc.add_object(Stream::new(dictionary! {}, cmap.into_bytes()));
    let file = doc.add_object(Stream::new(dictionary! { "Length1" => font.len() as i64 }, font.clone()));
    let desc = doc.add_object(dictionary! { "Type" => "FontDescriptor", "FontName" => "Embedded", "Flags" => 4, "FontBBox" => vec![0.into(), (-200).into(), 1000.into(), 900.into()], "ItalicAngle" => 0, "Ascent" => 900, "Descent" => -200, "CapHeight" => 700, "StemV" => 80, "FontFile2" => file });
    let cid = doc.add_object(dictionary! { "Type" => "Font", "Subtype" => "CIDFontType2", "BaseFont" => "Embedded", "CIDSystemInfo" => dictionary! { "Registry" => Object::string_literal("Adobe"), "Ordering" => Object::string_literal("Identity"), "Supplement" => 0 }, "FontDescriptor" => desc, "W" => widths, "CIDToGIDMap" => "Identity" });
    doc.objects.insert(font_id, dictionary! { "Type" => "Font", "Subtype" => "Type0", "BaseFont" => "Embedded", "Encoding" => "Identity-H", "DescendantFonts" => vec![cid.into()], "ToUnicode" => cmap }.into());
    doc.objects.insert(pages_id, dictionary! { "Type" => "Pages", "Count" => kids.len() as i64, "Kids" => kids }.into());
    let root = doc.add_object(dictionary! { "Type" => "Catalog", "Pages" => pages_id });
    doc.trailer.set("Root", root);
    doc.compress();
    doc.save(path).map_err(err)?;
    Ok(())
}
