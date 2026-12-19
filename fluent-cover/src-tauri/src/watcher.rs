//! One cheap 500 ms tick: auto-veil on inactivity, recovery on return and
//! display-change handling while the screen is covered.
use crate::{overlay, state::AppState, sys};
use std::time::Duration;
use tauri::{AppHandle, Manager};

pub fn start(app: AppHandle) {
    std::thread::spawn(move || loop {
        std::thread::sleep(Duration::from_millis(500));
        let (veiled, auto_veiled, prompted, since_ms, sig) = {
            let st = app.state::<AppState>();
            let i = st.inner.lock().unwrap();
            (
                i.veiled,
                i.auto_veiled,
                i.prompted,
                i.veiled_at.map(|t| t.elapsed().as_millis()).unwrap_or(0),
                i.display_sig.clone(),
            )
        };
        let (auto, locked) = {
            let st = app.state::<AppState>();
            let s = st.settings.lock().unwrap();
            let pin = st.inner.lock().unwrap().pin.is_some();
            (s.auto_veil.clone(), s.lock_enabled && pin)
        };
        if !veiled {
            if auto.enabled && sys::idle_ms() as u64 >= auto.minutes as u64 * 60_000 {
                overlay::veil(&app, true);
            }
            continue;
        }
        if overlay::display_signature(&app) != sig {
            overlay::sync_full(&app);
        }
        if auto_veiled && auto.recover == "auto" && since_ms > 1500 && sys::idle_ms() < 1200 {
            if locked {
                if !prompted {
                    app.state::<AppState>().inner.lock().unwrap().prompted = true;
                    overlay::prompt(&app);
                }
            } else {
                overlay::unveil(&app);
            }
        }
    });
}
