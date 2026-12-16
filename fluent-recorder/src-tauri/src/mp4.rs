//! Read the duration of an MP4 file from its `mvhd` box. Pure std, no platform code.

use std::fs::File;
use std::io::{Read, Seek, SeekFrom};
use std::path::Path;

fn read_u32(b: &[u8]) -> u32 {
    u32::from_be_bytes([b[0], b[1], b[2], b[3]])
}

fn read_u64(b: &[u8]) -> u64 {
    u64::from_be_bytes([b[0], b[1], b[2], b[3], b[4], b[5], b[6], b[7]])
}

/// Parse an `mvhd` payload (after the box header) into seconds.
fn parse_mvhd(p: &[u8]) -> Option<f64> {
    let version = *p.first()?;
    if version == 1 {
        if p.len() < 32 {
            return None;
        }
        let timescale = read_u32(&p[20..24]);
        let duration = read_u64(&p[24..32]);
        (timescale > 0).then(|| duration as f64 / timescale as f64)
    } else {
        if p.len() < 20 {
            return None;
        }
        let timescale = read_u32(&p[12..16]);
        let duration = read_u32(&p[16..20]);
        (timescale > 0).then(|| duration as f64 / timescale as f64)
    }
}

/// Walk boxes inside an in-memory buffer looking for `mvhd`.
fn find_mvhd(buf: &[u8]) -> Option<f64> {
    let mut i = 0usize;
    while i + 8 <= buf.len() {
        let size = read_u32(&buf[i..i + 4]) as usize;
        let kind = &buf[i + 4..i + 8];
        if size < 8 || i + size > buf.len() {
            return None;
        }
        if kind == b"mvhd" {
            return parse_mvhd(&buf[i + 8..i + size]);
        }
        i += size;
    }
    None
}

pub fn duration_secs(path: &Path) -> Option<f64> {
    let mut file = File::open(path).ok()?;
    let len = file.metadata().ok()?.len();
    let mut pos = 0u64;
    let mut header = [0u8; 16];

    while pos + 8 <= len {
        file.seek(SeekFrom::Start(pos)).ok()?;
        file.read_exact(&mut header[..8]).ok()?;
        let mut size = read_u32(&header[0..4]) as u64;
        let kind = [header[4], header[5], header[6], header[7]];
        let mut head_len = 8u64;
        if size == 1 {
            file.read_exact(&mut header[8..16]).ok()?;
            size = read_u64(&header[8..16]);
            head_len = 16;
        } else if size == 0 {
            size = len - pos;
        }
        if size < head_len {
            return None;
        }
        if &kind == b"moov" {
            let payload = size - head_len;
            if payload > 64 * 1024 * 1024 {
                return None;
            }
            let mut buf = vec![0u8; payload as usize];
            file.read_exact(&mut buf).ok()?;
            return find_mvhd(&buf);
        }
        pos += size;
    }
    None
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Write;

    fn boxed(kind: &[u8; 4], payload: &[u8]) -> Vec<u8> {
        let mut v = ((payload.len() + 8) as u32).to_be_bytes().to_vec();
        v.extend_from_slice(kind);
        v.extend_from_slice(payload);
        v
    }

    #[test]
    fn reads_duration_with_moov_at_end() {
        let mut mvhd = vec![0u8; 100];
        mvhd[12..16].copy_from_slice(&1000u32.to_be_bytes());
        mvhd[16..20].copy_from_slice(&90_000u32.to_be_bytes());
        let moov = boxed(b"moov", &boxed(b"mvhd", &mvhd));
        let mut file = boxed(b"ftyp", b"isom0000");
        file.extend(boxed(b"mdat", &[1, 2, 3, 4, 5]));
        file.extend(moov);

        let path = std::env::temp_dir().join("fr_mp4_test.mp4");
        std::fs::File::create(&path).unwrap().write_all(&file).unwrap();
        let d = duration_secs(&path).unwrap();
        std::fs::remove_file(&path).ok();
        assert!((d - 90.0).abs() < 0.001);
    }

    #[test]
    fn garbage_returns_none() {
        let path = std::env::temp_dir().join("fr_mp4_bad.mp4");
        std::fs::write(&path, b"not an mp4 at all").unwrap();
        let d = duration_secs(&path);
        std::fs::remove_file(&path).ok();
        assert!(d.is_none());
    }
}
