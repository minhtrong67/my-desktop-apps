//! Minimal text-only PDF writer (Helvetica, A4). Non-ASCII characters are replaced with '?'.
fn esc(s: &str) -> String {
    s.chars().map(|c| match c {
        '(' | ')' | '\\' => format!("\\{c}"),
        c if c.is_ascii() && !c.is_control() => c.to_string(),
        _ => "?".to_string(),
    }).collect()
}

fn wrap(line: &str) -> Vec<String> {
    let chars: Vec<char> = line.chars().collect();
    if chars.len() <= 92 { return vec![line.to_string()]; }
    chars.chunks(92).map(|c| c.iter().collect()).collect()
}

fn add(out: &mut Vec<u8>, offs: &mut Vec<usize>, body: String) {
    offs.push(out.len());
    let id = offs.len();
    out.extend(format!("{id} 0 obj\n{body}\nendobj\n").bytes());
}

pub fn build(lines: &[String]) -> Vec<u8> {
    let flat: Vec<String> = lines.iter().flat_map(|l| if l.starts_with("# ") { vec![l.clone()] } else { wrap(l) }).collect();
    let mut pages: Vec<&[String]> = flat.chunks(50).collect();
    if pages.is_empty() { pages.push(&[]); }
    let mut out = b"%PDF-1.4\n".to_vec();
    let mut offs: Vec<usize> = vec![];
    let kids: String = (0..pages.len()).map(|i| format!("{} 0 R", 5 + 2 * i)).collect::<Vec<_>>().join(" ");
    add(&mut out, &mut offs, "<< /Type /Catalog /Pages 2 0 R >>".into());
    add(&mut out, &mut offs, format!("<< /Type /Pages /Kids [{kids}] /Count {} >>", pages.len()));
    add(&mut out, &mut offs, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>".into());
    add(&mut out, &mut offs, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>".into());
    for (i, page) in pages.iter().enumerate() {
        let mut c = String::from("BT /F1 11 Tf 14 TL 50 800 Td\n");
        for l in page.iter() {
            match l.strip_prefix("# ") {
                Some(h) => c += &format!("/F2 15 Tf ({}) Tj /F1 11 Tf T*\n", esc(h)),
                None => c += &format!("({}) Tj T*\n", esc(l)),
            }
        }
        c += "ET";
        add(&mut out, &mut offs, format!("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents {} 0 R >>", 6 + 2 * i));
        add(&mut out, &mut offs, format!("<< /Length {} >>\nstream\n{}\nendstream", c.len(), c));
    }
    let xref = out.len();
    let mut x = format!("xref\n0 {}\n0000000000 65535 f \n", offs.len() + 1);
    for o in &offs { x += &format!("{o:010} 00000 n \n"); }
    x += &format!("trailer\n<< /Size {} /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF", offs.len() + 1);
    out.extend(x.bytes());
    out
}
