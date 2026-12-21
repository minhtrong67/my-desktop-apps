#![cfg_attr(not(windows), allow(dead_code))]

//! Mouse-shake detection (Windows). A fast left-right wiggle opens a shelf.
use std::time::{Duration, Instant};
use tauri::AppHandle;

pub struct Detector {
    dir: i32,
    extreme: i32,
    started: bool,
    reversals: Vec<Instant>,
    cooldown_until: Option<Instant>,
}

impl Detector {
    pub fn new() -> Self {
        Self {
            dir: 0,
            extreme: 0,
            started: false,
            reversals: Vec::new(),
            cooldown_until: None,
        }
    }

    pub fn reset(&mut self) {
        self.dir = 0;
        self.started = false;
        self.reversals.clear();
    }

    /// Returns true when a shake is detected.
    pub fn feed(&mut self, x: i32, now: Instant, swing: i32, need: usize, window: Duration) -> bool {
        if let Some(t) = self.cooldown_until {
            if now < t {
                return false;
            }
            self.cooldown_until = None;
        }
        if !self.started {
            self.started = true;
            self.extreme = x;
            return false;
        }
        if self.dir == 0 {
            if (x - self.extreme).abs() >= 6 {
                self.dir = if x > self.extreme { 1 } else { -1 };
                self.extreme = x;
            }
            return false;
        }
        if (x - self.extreme) * self.dir > 0 {
            self.extreme = x; // still going the same way
        } else if (self.extreme - x) * self.dir >= swing {
            self.dir = -self.dir; // turned around
            self.extreme = x;
            self.reversals.push(now);
        }
        self.reversals.retain(|t| now.duration_since(*t) <= window);
        if self.reversals.len() >= need {
            self.reset();
            self.cooldown_until = Some(now + Duration::from_millis(1500));
            return true;
        }
        false
    }
}

fn params(sensitivity: &str) -> (i32, usize) {
    match sensitivity {
        "low" => (80, 5),
        "high" => (36, 3),
        _ => (55, 4),
    }
}

#[cfg(windows)]
pub fn start(app: AppHandle) {
    #[repr(C)]
    struct Pt {
        x: i32,
        y: i32,
    }
    #[link(name = "user32")]
    extern "system" {
        fn GetCursorPos(p: *mut Pt) -> i32;
        fn GetAsyncKeyState(vk: i32) -> i16;
    }
    use tauri::Manager;
    const VK_LBUTTON: i32 = 0x01;

    std::thread::spawn(move || {
        let mut det = Detector::new();
        let mut pause_ms = 12u64;
        loop {
            std::thread::sleep(Duration::from_millis(pause_ms));
            pause_ms = 12;
            // Read the few values we need without cloning the whole settings.
            let (enabled, only_drag, swing, need) = match app.state::<crate::state::AppState>().settings.read() {
                Ok(s) => {
                    let (sw, n) = params(&s.shake_sensitivity);
                    (s.shake_enabled, s.shake_only_while_dragging, sw, n)
                }
                Err(_) => (false, true, 55, 4),
            };
            if !enabled {
                det.reset();
                pause_ms = 400;
                continue;
            }
            let down = unsafe { GetAsyncKeyState(VK_LBUTTON) } as u16 & 0x8000 != 0;
            if only_drag && !down {
                det.reset();
                pause_ms = 30;
                continue;
            }
            let mut p = Pt { x: 0, y: 0 };
            if unsafe { GetCursorPos(&mut p) } == 0 {
                continue;
            }
            if det.feed(p.x, Instant::now(), swing, need, Duration::from_millis(1000)) {
                // Dragging items out of a shelf must never open another shelf.
                if !crate::shelves::cursor_over_shelf(&app, p.x, p.y) {
                    let _ = crate::shelves::open_shelf_at(&app, None, Some((p.x, p.y)), true);
                }
            }
        }
    });
}

#[cfg(not(windows))]
pub fn start(_app: AppHandle) {}
