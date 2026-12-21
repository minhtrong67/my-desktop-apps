use super::{ext_of, Job, Reporter};
use crate::error::{cv, AppError, Result};
use quick_xml::events::{BytesStart, BytesText, Event};
use quick_xml::{Reader, Writer};
use serde_json::{Map, Number, Value};
use std::path::Path;

pub const INPUTS: &[&str] = &["json", "yaml", "yml", "toml", "csv", "tsv", "xml", "xlsx", "xls", "ods"];
pub const OUTPUTS: &[&str] = &["json", "yaml", "toml", "csv", "tsv", "xml", "xlsx"];

pub fn convert(job: &Job, rep: &Reporter) -> Result<()> {
    let src = norm(&ext_of(&job.source));
    if !INPUTS.contains(&src.as_str()) {
        return Err(AppError::Unsupported(format!("Reading .{src} is not supported")));
    }
    let target = job.target.as_str();
    if !OUTPUTS.contains(&target) {
        return Err(AppError::Unsupported(format!("Writing .{target} is not supported")));
    }
    let o = &job.options;
    rep.report(10.0, "Reading");
    let value = if matches!(src.as_str(), "xlsx" | "xls" | "ods") {
        read_sheet(&job.source)?
    } else {
        let text = read_text(&job.source)?;
        rep.check()?;
        rep.report(30.0, "Parsing");
        parse(&src, &text, o.delimiter.as_deref(), o.infer_types.unwrap_or(true))?
    };
    rep.check()?;
    rep.report(60.0, "Converting");
    if target == "xlsx" {
        write_xlsx(&value, &job.out)?;
    } else {
        let mut text = serialize(target, &value, o.delimiter.as_deref(), o.pretty.unwrap_or(true), o.xml_root.as_deref())?;
        if o.bom {
            text.insert(0, '\u{feff}');
        }
        rep.report(90.0, "Writing");
        std::fs::write(&job.out, text)?;
    }
    rep.report(100.0, "Done");
    Ok(())
}

pub fn verify(path: &Path, target: &str) -> Result<()> {
    if target == "xlsx" {
        read_sheet(path).map(|_| ())
    } else {
        let text = read_text(path)?;
        let t = if target == "tsv" { "tsv" } else { target };
        parse(t, &text, None, false).map(|_| ())
    }
}

fn norm(ext: &str) -> String {
    if ext == "yml" { "yaml".into() } else { ext.to_string() }
}

pub fn read_text(path: &Path) -> Result<String> {
    let bytes = std::fs::read(path)?;
    decode(&bytes)
}

fn decode(bytes: &[u8]) -> Result<String> {
    if bytes.starts_with(&[0xFF, 0xFE]) || bytes.starts_with(&[0xFE, 0xFF]) {
        let le = bytes[0] == 0xFF;
        let units: Vec<u16> = bytes[2..]
            .chunks_exact(2)
            .map(|c| if le { u16::from_le_bytes([c[0], c[1]]) } else { u16::from_be_bytes([c[0], c[1]]) })
            .collect();
        return String::from_utf16(&units).map_err(|_| AppError::Convert("Invalid UTF-16 text".into()));
    }
    let b = bytes.strip_prefix(&[0xEF, 0xBB, 0xBF]).unwrap_or(bytes);
    String::from_utf8(b.to_vec())
        .map_err(|_| AppError::Convert("The file is not valid UTF-8 (or UTF-16) text".into()))
}

fn delim(opt: Option<&str>, fmt: &str) -> u8 {
    match opt {
        Some("\\t") | Some("tab") | Some("\t") => b'\t',
        Some(s) if s.len() == 1 => s.as_bytes()[0],
        _ => if fmt == "tsv" { b'\t' } else { b',' },
    }
}

fn infer(s: &str) -> Value {
    match s {
        "true" => return Value::Bool(true),
        "false" => return Value::Bool(false),
        _ => {}
    }
    let leading_zero = s.len() > 1 && s.starts_with('0') && !s.starts_with("0.");
    if s.is_empty() || leading_zero || s.starts_with('+') || s.ends_with('.') {
        return Value::String(s.to_string());
    }
    if let Ok(i) = s.parse::<i64>() {
        return Value::Number(i.into());
    }
    if let Ok(f) = s.parse::<f64>() {
        if let Some(n) = Number::from_f64(f) {
            return Value::Number(n);
        }
    }
    Value::String(s.to_string())
}

pub fn parse(fmt: &str, text: &str, delimiter: Option<&str>, infer_types: bool) -> Result<Value> {
    match fmt {
        "json" => serde_json::from_str(text).map_err(|e| AppError::Convert(format!("Invalid JSON: {e}"))),
        "yaml" => serde_yaml_ng::from_str(text).map_err(|e| AppError::Convert(format!("Invalid YAML: {e}"))),
        "toml" => toml::from_str(text).map_err(|e| AppError::Convert(format!("Invalid TOML: {e}"))),
        "xml" => xml_to_value(text),
        "csv" | "tsv" => {
            let mut rd = csv::ReaderBuilder::new()
                .delimiter(delim(delimiter, fmt))
                .flexible(true)
                .from_reader(text.as_bytes());
            let headers: Vec<String> = rd.headers().map_err(cv)?.iter().map(|s| s.to_string()).collect();
            let mut rows = Vec::new();
            for rec in rd.records() {
                let rec = rec.map_err(|e| AppError::Convert(format!("Invalid CSV: {e}")))?;
                let mut m = Map::new();
                for (i, h) in headers.iter().enumerate() {
                    let cell = rec.get(i).unwrap_or("");
                    m.insert(h.clone(), if infer_types { infer(cell) } else { Value::String(cell.to_string()) });
                }
                rows.push(Value::Object(m));
            }
            Ok(Value::Array(rows))
        }
        other => Err(AppError::Unsupported(format!("Unknown format {other}"))),
    }
}

pub fn serialize(fmt: &str, v: &Value, delimiter: Option<&str>, pretty: bool, root: Option<&str>) -> Result<String> {
    match fmt {
        "json" => if pretty { serde_json::to_string_pretty(v) } else { serde_json::to_string(v) }.map_err(cv),
        "yaml" => serde_yaml_ng::to_string(v).map_err(cv),
        "toml" => {
            if !v.is_object() {
                return Err(AppError::Convert("TOML needs an object at the top level (arrays are not allowed)".into()));
            }
            toml::to_string_pretty(v).map_err(|e| AppError::Convert(format!("Cannot express this data as TOML (null values are not supported): {e}")))
        }
        "csv" | "tsv" => {
            let (headers, rows) = table(v)?;
            let mut w = csv::WriterBuilder::new().delimiter(delim(delimiter, fmt)).from_writer(vec![]);
            if !headers.is_empty() {
                w.write_record(&headers).map_err(cv)?;
            }
            for r in rows {
                w.write_record(r.iter().map(cell_text)).map_err(cv)?;
            }
            String::from_utf8(w.into_inner().map_err(cv)?).map_err(cv)
        }
        "xml" => value_to_xml(v, root.unwrap_or("root"), pretty),
        other => Err(AppError::Unsupported(format!("Unknown format {other}"))),
    }
}

fn cell_text(v: &Value) -> String {
    match v {
        Value::Null => String::new(),
        Value::String(s) => s.clone(),
        Value::Bool(_) | Value::Number(_) => v.to_string(),
        _ => v.to_string(),
    }
}

/// Turn a JSON value into (headers, rows). Accepts an array of objects, an array of arrays, or one object.
fn table(v: &Value) -> Result<(Vec<String>, Vec<Vec<Value>>)> {
    let items: Vec<Value> = match v {
        Value::Array(a) => a.clone(),
        Value::Object(_) => vec![v.clone()],
        _ => return Err(AppError::Convert("Tabular output needs an array or object".into())),
    };
    if items.iter().all(|i| i.is_array()) && !items.is_empty() {
        let rows = items.iter().map(|i| i.as_array().cloned().unwrap_or_default()).collect();
        return Ok((vec![], rows));
    }
    let mut headers: Vec<String> = vec![];
    for it in &items {
        match it {
            Value::Object(m) => {
                for k in m.keys() {
                    if !headers.contains(k) {
                        headers.push(k.clone());
                    }
                }
            }
            _ => return Err(AppError::Convert("Tabular output needs every item to be an object".into())),
        }
    }
    let rows = items
        .iter()
        .map(|it| headers.iter().map(|h| it.get(h).cloned().unwrap_or(Value::Null)).collect())
        .collect();
    Ok((headers, rows))
}

fn read_sheet(path: &Path) -> Result<Value> {
    use calamine::{open_workbook_auto, Data, Reader};
    let mut wb = open_workbook_auto(path).map_err(cv)?;
    let name = wb
        .sheet_names()
        .first()
        .cloned()
        .ok_or_else(|| AppError::Convert("The workbook has no sheets".into()))?;
    let range = wb.worksheet_range(&name).map_err(cv)?;
    let conv = |d: &Data| -> Value {
        match d {
            Data::Int(i) => Value::Number((*i).into()),
            Data::Float(f) => {
                if f.fract() == 0.0 && f.abs() < 1e15 {
                    Value::Number((*f as i64).into())
                } else {
                    Number::from_f64(*f).map(Value::Number).unwrap_or(Value::Null)
                }
            }
            Data::String(s) => Value::String(s.clone()),
            Data::Bool(b) => Value::Bool(*b),
            Data::DateTime(dt) => Number::from_f64(dt.as_f64()).map(Value::Number).unwrap_or(Value::Null),
            Data::DateTimeIso(s) | Data::DurationIso(s) => Value::String(s.clone()),
            Data::Error(_) | Data::Empty => Value::Null,
        }
    };
    let mut it = range.rows();
    let Some(head) = it.next() else { return Ok(Value::Array(vec![])) };
    let headers: Vec<String> = head
        .iter()
        .enumerate()
        .map(|(i, d)| match d {
            Data::Empty => format!("column{}", i + 1),
            other => other.to_string(),
        })
        .collect();
    let rows = it
        .map(|r| {
            let mut m = Map::new();
            for (i, h) in headers.iter().enumerate() {
                m.insert(h.clone(), r.get(i).map(&conv).unwrap_or(Value::Null));
            }
            Value::Object(m)
        })
        .collect();
    Ok(Value::Array(rows))
}

fn write_xlsx(v: &Value, out: &Path) -> Result<()> {
    use rust_xlsxwriter::Workbook;
    let (headers, rows) = table(v)?;
    let mut wb = Workbook::new();
    let ws = wb.add_worksheet();
    let mut r0 = 0u32;
    if !headers.is_empty() {
        for (c, h) in headers.iter().enumerate() {
            ws.write_string(0, c as u16, h).map_err(cv)?;
        }
        r0 = 1;
    }
    if rows.len() as u32 + r0 > 1_048_576 {
        return Err(AppError::Convert("Too many rows for an Excel sheet (limit 1,048,576)".into()));
    }
    for (ri, row) in rows.iter().enumerate() {
        for (c, cell) in row.iter().enumerate() {
            let (r, c) = (ri as u32 + r0, c as u16);
            match cell {
                Value::Null => {}
                Value::Number(n) => {
                    ws.write_number(r, c, n.as_f64().unwrap_or(0.0)).map_err(cv)?;
                }
                Value::Bool(b) => {
                    ws.write_boolean(r, c, *b).map_err(cv)?;
                }
                other => {
                    let s = cell_text(other);
                    ws.write_string(r, c, &s).map_err(cv)?;
                }
            }
        }
    }
    wb.save(out).map_err(cv)?;
    Ok(())
}

// ---------- XML ----------

struct Node {
    name: String,
    map: Map<String, Value>,
    text: String,
}

fn node_from(e: &BytesStart) -> Result<Node> {
    let mut map = Map::new();
    for a in e.attributes() {
        let a = a.map_err(cv)?;
        let key = format!("@{}", String::from_utf8_lossy(a.key.as_ref()));
        let val = a.unescape_value().map_err(cv)?.to_string();
        map.insert(key, Value::String(val));
    }
    Ok(Node { name: String::from_utf8_lossy(e.name().as_ref()).to_string(), map, text: String::new() })
}

fn close(n: Node, stack: &mut Vec<Node>, root: &mut Option<Value>) {
    let Node { name, mut map, text } = n;
    let value = if map.is_empty() {
        if text.is_empty() { Value::Null } else { Value::String(text) }
    } else {
        if !text.is_empty() {
            map.insert("#text".into(), Value::String(text));
        }
        Value::Object(map)
    };
    if let Some(parent) = stack.last_mut() {
        match parent.map.get_mut(&name) {
            Some(Value::Array(a)) => a.push(value),
            Some(existing) => {
                let first = existing.take();
                *existing = Value::Array(vec![first, value]);
            }
            None => {
                parent.map.insert(name, value);
            }
        }
    } else {
        let mut m = Map::new();
        m.insert(name, value);
        *root = Some(Value::Object(m));
    }
}

fn xml_to_value(text: &str) -> Result<Value> {
    let mut reader = Reader::from_str(text);
    reader.config_mut().trim_text(true);
    let mut stack: Vec<Node> = vec![];
    let mut root: Option<Value> = None;
    loop {
        match reader.read_event().map_err(|e| AppError::Convert(format!("Invalid XML: {e}")))? {
            Event::Start(e) => stack.push(node_from(&e)?),
            Event::Empty(e) => {
                let n = node_from(&e)?;
                close(n, &mut stack, &mut root);
            }
            Event::Text(t) => {
                if let Some(n) = stack.last_mut() {
                    n.text.push_str(&t.unescape().map_err(cv)?);
                }
            }
            Event::CData(c) => {
                if let Some(n) = stack.last_mut() {
                    n.text.push_str(&String::from_utf8_lossy(&c.into_inner()));
                }
            }
            Event::End(_) => {
                let n = stack.pop().ok_or_else(|| AppError::Convert("Invalid XML: unbalanced tags".into()))?;
                close(n, &mut stack, &mut root);
            }
            Event::Eof => break,
            _ => {}
        }
    }
    if !stack.is_empty() {
        return Err(AppError::Convert("Invalid XML: unclosed element".into()));
    }
    root.ok_or_else(|| AppError::Convert("The XML document is empty".into()))
}

fn xml_name(s: &str) -> String {
    let mut out: String = s
        .chars()
        .map(|c| if c.is_alphanumeric() || matches!(c, '_' | '-' | '.') { c } else { '_' })
        .collect();
    if out.is_empty() || !out.chars().next().map(|c| c.is_alphabetic() || c == '_').unwrap_or(false) {
        out.insert(0, '_');
    }
    out
}

fn scalar_text(v: &Value) -> String {
    match v {
        Value::Null => String::new(),
        Value::String(s) => s.clone(),
        other => other.to_string(),
    }
}

fn write_elem<W: std::io::Write>(w: &mut Writer<W>, name: &str, v: &Value) -> Result<()> {
    let name = xml_name(name);
    match v {
        Value::Array(items) => {
            for it in items {
                write_elem(w, &name, it)?;
            }
        }
        Value::Object(m) => {
            let mut start = BytesStart::new(name.as_str());
            for (k, val) in m {
                if let Some(attr) = k.strip_prefix('@') {
                    start.push_attribute((xml_name(attr).as_str(), scalar_text(val).as_str()));
                }
            }
            let text = m.get("#text").map(scalar_text);
            let children: Vec<_> = m.iter().filter(|(k, _)| !k.starts_with('@') && *k != "#text").collect();
            if children.is_empty() && text.is_none() {
                w.write_event(Event::Empty(start)).map_err(cv)?;
            } else {
                w.write_event(Event::Start(start)).map_err(cv)?;
                if let Some(t) = text {
                    w.write_event(Event::Text(BytesText::new(&t))).map_err(cv)?;
                }
                for (k, val) in children {
                    write_elem(w, k, val)?;
                }
                w.write_event(Event::End(quick_xml::events::BytesEnd::new(name.as_str()))).map_err(cv)?;
            }
        }
        Value::Null => w.write_event(Event::Empty(BytesStart::new(name.as_str()))).map_err(cv)?,
        other => {
            w.write_event(Event::Start(BytesStart::new(name.as_str()))).map_err(cv)?;
            w.write_event(Event::Text(BytesText::new(&scalar_text(other)))).map_err(cv)?;
            w.write_event(Event::End(quick_xml::events::BytesEnd::new(name.as_str()))).map_err(cv)?;
        }
    }
    Ok(())
}

fn value_to_xml(v: &Value, root: &str, pretty: bool) -> Result<String> {
    let mut buf: Vec<u8> = Vec::new();
    {
        let mut w = if pretty { Writer::new_with_indent(&mut buf, b' ', 2) } else { Writer::new(&mut buf) };
        w.write_event(Event::Decl(quick_xml::events::BytesDecl::new("1.0", Some("UTF-8"), None))).map_err(cv)?;
        match v {
            Value::Object(m) if m.len() == 1 && !m.keys().next().map(|k| k.starts_with('@') || k == "#text").unwrap_or(false) => {
                let (k, val) = m.iter().next().unwrap();
                if val.is_array() {
                    let wrapped = Value::Object(m.clone());
                    write_elem(&mut w, root, &wrapped)?;
                } else {
                    write_elem(&mut w, k, val)?;
                }
            }
            _ => write_elem(&mut w, root, &wrap_arrays(v))?,
        }
    }
    let mut s = String::from_utf8(buf).map_err(cv)?;
    if pretty {
        // the XML declaration is written without a trailing newline
        s = s.replacen("?><", "?>\n<", 1);
    }
    Ok(s)
}

/// An array at the root becomes <root><item>..</item>...</root>.
fn wrap_arrays(v: &Value) -> Value {
    match v {
        Value::Array(_) => {
            let mut m = Map::new();
            m.insert("item".into(), v.clone());
            Value::Object(m)
        }
        other => other.clone(),
    }
}
