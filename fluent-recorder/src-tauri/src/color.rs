//! Pick an accent color from a small set of wallpaper pixels.
//! Pure logic, no platform code.

fn rgb_to_hsv(r: u8, g: u8, b: u8) -> (f32, f32, f32) {
    let (r, g, b) = (r as f32 / 255.0, g as f32 / 255.0, b as f32 / 255.0);
    let max = r.max(g).max(b);
    let min = r.min(g).min(b);
    let d = max - min;
    let h = if d == 0.0 {
        0.0
    } else if max == r {
        60.0 * (((g - b) / d).rem_euclid(6.0))
    } else if max == g {
        60.0 * ((b - r) / d + 2.0)
    } else {
        60.0 * ((r - g) / d + 4.0)
    };
    let s = if max == 0.0 { 0.0 } else { d / max };
    (h, s, max)
}

fn rgb_to_hsl(r: u8, g: u8, b: u8) -> (f32, f32, f32) {
    let (rf, gf, bf) = (r as f32 / 255.0, g as f32 / 255.0, b as f32 / 255.0);
    let max = rf.max(gf).max(bf);
    let min = rf.min(gf).min(bf);
    let l = (max + min) / 2.0;
    let d = max - min;
    if d == 0.0 {
        return (0.0, 0.0, l);
    }
    let s = d / (1.0 - (2.0 * l - 1.0).abs());
    let (h, _, _) = rgb_to_hsv(r, g, b);
    (h, s, l)
}

fn hsl_to_rgb(h: f32, s: f32, l: f32) -> [u8; 3] {
    let c = (1.0 - (2.0 * l - 1.0).abs()) * s;
    let hp = (h / 60.0).rem_euclid(6.0);
    let x = c * (1.0 - (hp % 2.0 - 1.0).abs());
    let (r1, g1, b1) = match hp as u32 {
        0 => (c, x, 0.0),
        1 => (x, c, 0.0),
        2 => (0.0, c, x),
        3 => (0.0, x, c),
        4 => (x, 0.0, c),
        _ => (c, 0.0, x),
    };
    let m = l - c / 2.0;
    let to = |v: f32| ((v + m) * 255.0).round().clamp(0.0, 255.0) as u8;
    [to(r1), to(g1), to(b1)]
}

/// Most prominent colorful hue, or `None` when the image is mostly gray.
pub fn dominant_color(pixels: &[[u8; 3]]) -> Option<[u8; 3]> {
    const BUCKETS: usize = 24;
    if pixels.is_empty() {
        return None;
    }
    let mut weight = [0.0f64; BUCKETS];
    let mut sum = [[0.0f64; 3]; BUCKETS];
    let mut total = 0.0f64;

    for p in pixels {
        let (h, s, v) = rgb_to_hsv(p[0], p[1], p[2]);
        if s < 0.18 || v < 0.18 {
            continue;
        }
        let w = (s as f64) * (0.35 + 0.65 * v as f64);
        let idx = ((h / 360.0 * BUCKETS as f32) as usize).min(BUCKETS - 1);
        weight[idx] += w;
        for c in 0..3 {
            sum[idx][c] += w * p[c] as f64;
        }
        total += w;
    }

    if total / (pixels.len() as f64) < 0.02 {
        return None;
    }
    let (best, best_w) = weight
        .iter()
        .enumerate()
        .fold((0usize, 0.0f64), |acc, (i, w)| if *w > acc.1 { (i, *w) } else { acc });
    if best_w <= 0.0 {
        return None;
    }
    Some([
        (sum[best][0] / best_w).round() as u8,
        (sum[best][1] / best_w).round() as u8,
        (sum[best][2] / best_w).round() as u8,
    ])
}

/// Keep the color vivid but readable as a UI accent.
pub fn normalize_accent(rgb: [u8; 3]) -> [u8; 3] {
    let (h, s, l) = rgb_to_hsl(rgb[0], rgb[1], rgb[2]);
    hsl_to_rgb(h, s.clamp(0.45, 0.90), l.clamp(0.38, 0.52))
}

pub fn to_hex(rgb: [u8; 3]) -> String {
    format!("#{:02X}{:02X}{:02X}", rgb[0], rgb[1], rgb[2])
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn picks_the_main_hue() {
        let mut px = vec![[200u8, 30, 30]; 80];
        px.extend(vec![[20u8, 20, 200]; 20]);
        let c = dominant_color(&px).unwrap();
        assert!(c[0] > 150 && c[2] < 80);
    }

    #[test]
    fn gray_has_no_accent() {
        let px = vec![[120u8, 120, 122]; 100];
        assert!(dominant_color(&px).is_none());
    }

    #[test]
    fn normalize_keeps_range() {
        let out = normalize_accent([255, 250, 0]);
        let (_, s, l) = rgb_to_hsl(out[0], out[1], out[2]);
        assert!(s >= 0.40 && l <= 0.55);
        assert_eq!(to_hex([0, 120, 212]), "#0078D4");
    }
}
