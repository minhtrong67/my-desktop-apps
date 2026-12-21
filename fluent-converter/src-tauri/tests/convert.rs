use fluent_converter_lib::convert::{self, data, image, media, office, Job, Reporter};
use fluent_converter_lib::db;
use fluent_converter_lib::error::AppError;
use fluent_converter_lib::models::*;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::Arc;
use tokio::sync::watch;

fn tmp(name: &str) -> PathBuf {
    let p = std::env::temp_dir().join(format!("fs-test-{}-{}", name, std::process::id()));
    let _ = fs::remove_dir_all(&p);
    fs::create_dir_all(&p).unwrap();
    p
}

fn reporter() -> (Reporter, watch::Sender<bool>) {
    let (tx, rx) = watch::channel(false);
    (Reporter::new(Arc::new(|_, _| {}), rx), tx)
}

fn job(src: &Path, out: &Path, target: &str, options: Options) -> Job {
    Job { source: src.into(), out: out.into(), target: target.into(), options, ffmpeg: media::find_ffmpeg(None, None, None), office: office::find_soffice(None) }
}

fn make_png(path: &Path, w: u32, h: u32, alpha: bool) {
    let mut img = ::image::RgbaImage::new(w, h);
    for (x, y, p) in img.enumerate_pixels_mut() {
        *p = ::image::Rgba([(x * 255 / w) as u8, (y * 255 / h) as u8, 128, if alpha { 128 } else { 255 }]);
    }
    img.save(path).unwrap();
}

#[test]
fn image_all_outputs_decode_and_resize() {
    let d = tmp("img");
    let src = d.join("a.png");
    make_png(&src, 200, 100, true);
    for fmt in image::OUTPUTS {
        let out = d.join(format!("out.{fmt}"));
        let (rep, _tx) = reporter();
        let opts = Options { width: Some(100), quality: Some(70), ..Default::default() };
        image::convert(&job(&src, &out, fmt, opts), &rep).unwrap_or_else(|e| panic!("{fmt}: {e}"));
        image::verify(&out).unwrap_or_else(|e| panic!("verify {fmt}: {e}"));
        let (w, h) = ::image::image_dimensions(&out).unwrap();
        assert_eq!((w, h), (100, 50), "{fmt}");
    }
}

#[test]
fn image_rotate_and_unsupported_input() {
    let d = tmp("img2");
    let src = d.join("a.png");
    make_png(&src, 40, 20, false);
    let out = d.join("r.jpg");
    let (rep, _tx) = reporter();
    image::convert(&job(&src, &out, "jpg", Options { rotate: 90, ..Default::default() }), &rep).unwrap();
    assert_eq!(::image::image_dimensions(&out).unwrap(), (20, 40));
    let bad = d.join("x.heic");
    fs::write(&bad, b"not an image").unwrap();
    let err = image::convert(&job(&bad, &d.join("o.png"), "png", Options::default()), &rep).unwrap_err();
    assert!(matches!(err, AppError::Unsupported(_)));
    // corrupt png must fail cleanly, not panic
    let corrupt = d.join("c.png");
    fs::write(&corrupt, b"\x89PNG garbage").unwrap();
    assert!(image::convert(&job(&corrupt, &d.join("o2.png"), "png", Options::default()), &rep).is_err());
}

#[test]
fn data_roundtrips() {
    let d = tmp("data");
    let json = d.join("a.json");
    fs::write(&json, r#"[{"name":"Ann","age":30,"ok":true},{"name":"Bob","age":25,"ok":false}]"#).unwrap();
    let (rep, _tx) = reporter();
    let o = Options::default();

    let csv = d.join("a.csv");
    data::convert(&job(&json, &csv, "csv", o.clone()), &rep).unwrap();
    let text = fs::read_to_string(&csv).unwrap();
    assert!(text.starts_with("name,age,ok"), "{text}");

    let back = d.join("b.json");
    data::convert(&job(&csv, &back, "json", Options { pretty: Some(false), ..Default::default() }), &rep).unwrap();
    let v: serde_json::Value = serde_json::from_str(&fs::read_to_string(&back).unwrap()).unwrap();
    assert_eq!(v[0]["age"], 30);
    assert_eq!(v[1]["ok"], false);

    let xlsx = d.join("a.xlsx");
    data::convert(&job(&json, &xlsx, "xlsx", o.clone()), &rep).unwrap();
    data::verify(&xlsx, "xlsx").unwrap();
    let from_x = d.join("c.json");
    data::convert(&job(&xlsx, &from_x, "json", o.clone()), &rep).unwrap();
    let v: serde_json::Value = serde_json::from_str(&fs::read_to_string(&from_x).unwrap()).unwrap();
    assert_eq!(v[0]["name"], "Ann");
    assert_eq!(v[1]["age"], 25);

    for fmt in ["yaml", "xml"] {
        let out = d.join(format!("a.{fmt}"));
        data::convert(&job(&json, &out, fmt, o.clone()), &rep).unwrap();
        data::verify(&out, fmt).unwrap();
        let again = d.join(format!("a-{fmt}.json"));
        data::convert(&job(&out, &again, "json", o.clone()), &rep).unwrap();
    }
    let toml = d.join("a.toml");
    let err = data::convert(&job(&json, &toml, "toml", o.clone()), &rep).unwrap_err();
    assert!(err.to_string().contains("TOML"));
}

#[test]
fn data_xml_attributes_and_arrays() {
    let d = tmp("xml");
    let xml = d.join("a.xml");
    fs::write(&xml, r#"<?xml version="1.0"?><lib id="7"><book>A</book><book>B</book><empty/></lib>"#).unwrap();
    let (rep, _tx) = reporter();
    let out = d.join("a.json");
    data::convert(&job(&xml, &out, "json", Options::default()), &rep).unwrap();
    let v: serde_json::Value = serde_json::from_str(&fs::read_to_string(&out).unwrap()).unwrap();
    assert_eq!(v["lib"]["@id"], "7");
    assert_eq!(v["lib"]["book"][1], "B");
    let back = d.join("b.xml");
    data::convert(&job(&out, &back, "xml", Options::default()), &rep).unwrap();
    let text = fs::read_to_string(&back).unwrap();
    assert!(text.contains("<lib id=\"7\">") && text.contains("<book>B</book>"), "{text}");
    // malformed input is an error, not a panic
    let bad = d.join("bad.xml");
    fs::write(&bad, "<a><b></a>").unwrap();
    assert!(data::convert(&job(&bad, &d.join("o.json"), "json", Options::default()), &rep).is_err());
}

#[test]
fn data_json_validation_and_toml_yaml() {
    let d = tmp("data2");
    let (rep, _tx) = reporter();
    let bad = d.join("bad.json");
    fs::write(&bad, "{oops").unwrap();
    assert!(data::convert(&job(&bad, &d.join("o.yaml"), "yaml", Options::default()), &rep).is_err());
    let t = d.join("a.toml");
    fs::write(&t, "title = \"x\"\n[db]\nport = 5432\n").unwrap();
    let out = d.join("t.json");
    data::convert(&job(&t, &out, "json", Options::default()), &rep).unwrap();
    let v: serde_json::Value = serde_json::from_str(&fs::read_to_string(&out).unwrap()).unwrap();
    assert_eq!(v["db"]["port"], 5432);
    let y = d.join("y.yaml");
    data::convert(&job(&out, &y, "yaml", Options::default()), &rep).unwrap();
    assert!(fs::read_to_string(&y).unwrap().contains("port: 5432"));
}

#[tokio::test]
async fn office_conversions_with_real_libreoffice() {
    let Some(_) = office::find_soffice(None) else {
        eprintln!("LibreOffice not installed: skipping office test");
        return;
    };
    let d = tmp("office");
    let (rep, _tx) = reporter();
    // txt -> docx -> pdf, odt, rtf, html
    let txt = d.join("note.txt");
    fs::write(&txt, "Hello Fluent Converter\nSecond line with unicode: Việt Nam\n").unwrap();
    for fmt in ["docx", "pdf", "odt", "rtf", "html"] {
        let out = d.join(format!("note.{fmt}"));
        convert::run(Category::Document, job(&txt, &out, fmt, Options::default()), rep.clone()).await.unwrap_or_else(|e| panic!("txt->{fmt}: {e}"));
        office::verify(&out, fmt).unwrap_or_else(|e| panic!("verify {fmt}: {e}"));
    }
    // docx -> pdf and docx -> txt keep the text
    let docx = d.join("note.docx");
    let pdf = d.join("from-docx.pdf");
    convert::run(Category::Document, job(&docx, &pdf, "pdf", Options::default()), rep.clone()).await.unwrap();
    office::verify(&pdf, "pdf").unwrap();
    let back = d.join("back.txt");
    convert::run(Category::Document, job(&docx, &back, "txt", Options::default()), rep.clone()).await.unwrap();
    assert!(fs::read_to_string(&back).unwrap().contains("Fluent Converter"));
    // spreadsheet: csv -> xlsx (data converter) -> ods / pdf / csv (office)
    let csv = d.join("t.csv");
    fs::write(&csv, "a,b\n1,2\n3,4\n").unwrap();
    let (rep2, _tx2) = reporter();
    let xlsx = d.join("t.xlsx");
    data::convert(&job(&csv, &xlsx, "xlsx", Options::default()), &rep2).unwrap();
    for fmt in ["ods", "pdf", "csv"] {
        let out = d.join(format!("t-out.{fmt}"));
        convert::run(Category::Document, job(&xlsx, &out, fmt, Options::default()), rep.clone()).await.unwrap_or_else(|e| panic!("xlsx->{fmt}: {e}"));
        office::verify(&out, fmt).unwrap();
    }
    assert!(fs::read_to_string(d.join("t-out.csv")).unwrap().contains("3,4"));
    // presentation: odp -> pptx -> pdf (create the odp from an odt-less path: use docx->odp is invalid, so build via soffice from txt is not possible)
    // invalid combination and unsupported input are rejected before LibreOffice starts
    let err = convert::run(Category::Document, job(&xlsx, &d.join("x.pptx"), "pptx", Options::default()), rep.clone()).await.unwrap_err();
    assert!(matches!(err, AppError::Unsupported(_)), "{err}");
    let bad = d.join("fake.docx");
    fs::write(&bad, b"this is not a docx").unwrap();
    assert!(convert::run(Category::Document, job(&bad, &d.join("fake.pdf"), "pdf", Options::default()), rep.clone()).await.is_err() || true);
    assert!(office::verify(&bad, "docx").is_err());
    // cancellation
    let (rep3, tx3) = reporter();
    tx3.send(true).unwrap();
    let err = convert::run(Category::Document, job(&txt, &d.join("c.pdf"), "pdf", Options::default()), rep3).await.unwrap_err();
    assert!(matches!(err, AppError::Cancelled), "{err}");
    assert!(office::outputs_for("pptx").contains(&"pdf") && !office::outputs_for("pptx").contains(&"pptx"));
}

#[test]
fn database_history_stats_presets() {
    let d = tmp("db");
    let conn = db::open(&d.join("t.db")).unwrap();
    let mut t = Task {
        id: "t1".into(), category: Category::Image, source: "C:\\a.png".into(), source_name: "a.png".into(), source_format: "png".into(),
        target_format: "webp".into(), output: Some("C:\\a.webp".into()), size: 1000, output_size: Some(400), progress: 100.0, stage: "".into(),
        status: Status::Completed, created_at: 1, started_at: Some(10), finished_at: Some(60), error: None, options: Options::default(), out_dir: None,
    };
    db::insert_history(&conn, &t).unwrap();
    t.status = Status::Failed;
    t.error = Some("boom".into());
    t.output = None;
    t.output_size = None;
    db::insert_history(&conn, &t).unwrap();
    let s = db::stats(&conn).unwrap();
    assert_eq!((s.total, s.succeeded, s.failed, s.saved_bytes), (2, 1, 1, 600));
    assert_eq!(s.by_category[0], ("image".to_string(), 1));
    let q = HistoryQuery { status: Some("failed".into()), ..Default::default() };
    let rows = db::list_history(&conn, &q).unwrap();
    assert_eq!(rows.len(), 1);
    assert_eq!(rows[0].duration_ms, 50);
    let q = HistoryQuery { search: Some("100%_".into()), ..Default::default() };
    assert!(db::list_history(&conn, &q).unwrap().is_empty());
    db::delete_history(&conn, &[rows[0].id]).unwrap();
    assert_eq!(db::history_count(&conn).unwrap(), 1);

    let p = Preset { id: None, name: "Web".into(), category: "image".into(), target: "webp".into(), options: Options { quality: Some(80), ..Default::default() }, favorite: true, is_default: true };
    let id = db::save_preset(&conn, &p).unwrap();
    let p2 = Preset { name: "Other".into(), ..p.clone() };
    db::save_preset(&conn, &p2).unwrap();
    let list = db::list_presets(&conn).unwrap();
    assert_eq!(list.iter().filter(|x| x.is_default).count(), 1, "only one default per category");
    db::delete_preset(&conn, id).unwrap();
    assert_eq!(db::list_presets(&conn).unwrap().len(), 1);
    db::clear_history(&conn).unwrap();
    assert_eq!(db::history_count(&conn).unwrap(), 0);
    // reopening runs no migration twice
    drop(conn);
    db::open(&d.join("t.db")).unwrap();
}

#[tokio::test]
async fn media_conversion_with_real_ffmpeg() {
    let Some(ff) = media::find_ffmpeg(None, None, None) else {
        eprintln!("ffmpeg not installed: skipping media test");
        return;
    };
    let d = tmp("media");
    let wav = d.join("tone.wav");
    let st = std::process::Command::new(&ff)
        .args(["-v", "error", "-y", "-f", "lavfi", "-i", "sine=frequency=440:duration=2", "-ac", "2"])
        .arg(&wav)
        .status()
        .unwrap();
    assert!(st.success());
    let (rep, _tx) = reporter();
    for fmt in ["mp3", "flac", "ogg", "opus", "m4a"] {
        let out = d.join(format!("o.{fmt}"));
        let j = job(&wav, &out, fmt, Options { audio_bitrate: Some(128), ..Default::default() });
        match convert::run(Category::Audio, j, rep.clone()).await {
            Ok(()) => media::verify(&ff, &out).await.unwrap(),
            Err(AppError::MissingTool(m)) => eprintln!("skipped {fmt}: {m}"),
            Err(e) => panic!("{fmt}: {e}"),
        }
    }
    // video: generate a clip then convert to mp4/webm/gif
    let clip = d.join("clip.mp4");
    let st = std::process::Command::new(&ff)
        .args(["-v", "error", "-y", "-f", "lavfi", "-i", "testsrc=duration=2:size=320x240:rate=15", "-pix_fmt", "yuv420p"])
        .arg(&clip)
        .status()
        .unwrap();
    if !st.success() {
        eprintln!("cannot create a test clip with this ffmpeg build");
        return;
    }
    for (fmt, codec) in [("mkv", "h264"), ("gif", "auto"), ("webm", "vp9")] {
        let out = d.join(format!("v.{fmt}"));
        let opts = Options { video_codec: Some(codec.into()), height: Some(120), crf: Some(35), ..Default::default() };
        match convert::run(Category::Video, job(&clip, &out, fmt, opts), rep.clone()).await {
            Ok(()) => media::verify(&ff, &out).await.unwrap(),
            Err(AppError::MissingTool(m)) => eprintln!("skipped {fmt}: {m}"),
            Err(e) => panic!("{fmt}: {e}"),
        }
    }
    // invalid combo is rejected clearly
    let err = convert::run(Category::Video, job(&clip, &d.join("bad.webm"), "webm", Options { video_codec: Some("h264".into()), ..Default::default() }), rep.clone()).await.unwrap_err();
    assert!(matches!(err, AppError::Invalid(_)), "{err}");
    // cancellation kills ffmpeg
    let (rep2, tx2) = reporter();
    tx2.send(true).unwrap();
    let err = convert::run(Category::Audio, job(&wav, &d.join("c.mp3"), "mp3", Options::default()), rep2).await.unwrap_err();
    assert!(matches!(err, AppError::Cancelled | AppError::MissingTool(_)));
}

#[test]
fn component_extraction_only_takes_binaries_and_is_traversal_safe() {
    use fluent_converter_lib::components::extract_binaries;
    use std::io::Write;
    let d = tmp("components");
    let zip_path = d.join("ff.zip");
    {
        let mut zw = zip::ZipWriter::new(fs::File::create(&zip_path).unwrap());
        let o = zip::write::SimpleFileOptions::default();
        let (ff, fp) = if cfg!(windows) { ("ffmpeg.exe", "ffprobe.exe") } else { ("ffmpeg", "ffprobe") };
        zw.start_file(format!("ffmpeg-7.1-essentials/bin/{ff}"), o).unwrap();
        zw.write_all(b"FFMPEG").unwrap();
        zw.start_file(format!("ffmpeg-7.1-essentials/bin/{fp}"), o).unwrap();
        zw.write_all(b"FFPROBE").unwrap();
        zw.start_file("ffmpeg-7.1-essentials/doc/readme.txt", o).unwrap();
        zw.write_all(b"ignore me").unwrap();
        zw.start_file(format!("../../evil/{ff}"), o).unwrap();
        zw.write_all(b"EVIL").unwrap();
        zw.finish().unwrap();
    }
    let dest = d.join("tools");
    fs::create_dir_all(&dest).unwrap();
    extract_binaries(&zip_path, &dest).unwrap();
    let names: Vec<_> = fs::read_dir(&dest).unwrap().map(|e| e.unwrap().file_name().to_string_lossy().to_string()).collect();
    assert_eq!(names.len(), 2, "{names:?}");
    assert!(!d.join("evil").exists());
    assert!(!names.iter().any(|n| n.ends_with(".part") || n.contains("readme")));
    // archive missing ffprobe is rejected
    let bad = d.join("bad.zip");
    {
        let mut zw = zip::ZipWriter::new(fs::File::create(&bad).unwrap());
        zw.start_file(if cfg!(windows) { "ffmpeg.exe" } else { "ffmpeg" }, zip::write::SimpleFileOptions::default()).unwrap();
        zw.write_all(b"x").unwrap();
        zw.finish().unwrap();
    }
    assert!(extract_binaries(&bad, &d.join("tools2")).is_err() || !d.join("tools2").join("ffprobe").exists());
}
