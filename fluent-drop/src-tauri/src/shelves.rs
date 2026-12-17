//! Shelf files (one JSON per shelf) and shelf windows.
use crate::{
    look,
    state::{clips_dir, current, AppState},
};
use serde_json::{json, Value};
use std::{
    fs,
    path::{Path, PathBuf},
    time::{Duration, SystemTime, UNIX_EPOCH},
};
use tauri::{
    AppHandle, Emitter, Manager, PhysicalPosition, PhysicalSize, WebviewUrl, WebviewWindow,
    WebviewWindowBuilder,
};

const SHELF_W: f64 = 360.0;
const SHELF_H: f64 = 440.0;

pub fn shelves_dir(app: &AppHandle) -> PathBuf {
    app.state::<AppState>().data_dir.join("shelves")
}

pub fn valid_id(id: &str) -> bool {
    !id.is_empty() && id.len() <= 64 && id.chars().all(|c| c.is_ascii_alphanumeric() || c == '-')
}

fn shelf_path(app: &AppHandle, id: &str) -> PathBuf {
    shelves_dir(app).join(format!("{id}.json"))
}

fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

fn read_shelf(app: &AppHandle, id: &str) -> Option<Value> {
    serde_json::from_str(&fs::read_to_string(shelf_path(app, id)).ok()?).ok()
}

/// An untouched, empty shelf made by a shake: nothing worth keeping.
fn is_disposable(v: &Value) -> bool {
    is_empty(v)
        && v.get("temp").and_then(|t| t.as_bool()) == Some(true)
        && v.get("name").and_then(|n| n.as_str()).map(|n| n.trim().is_empty()).unwrap_or(true)
        && v.get("color").map(|c| c.is_null()).unwrap_or(true)
}

fn is_empty(v: &Value) -> bool {
    v.get("items")
        .and_then(|i| i.as_array())
        .map(|a| a.is_empty())
        .unwrap_or(true)
}

pub fn is_clip(app: &AppHandle, p: &str) -> bool {
    Path::new(p).starts_with(clips_dir(app))
}

fn open_ids(app: &AppHandle) -> Vec<String> {
    app.webview_windows()
        .keys()
        .filter_map(|l| l.strip_prefix("shelf-").map(String::from))
        .collect()
}

fn remove_files(app: &AppHandle, id: &str) {
    if let Some(v) = read_shelf(app, id) {
        if let Some(items) = v.get("items").and_then(|i| i.as_array()) {
            for it in items {
                if it.get("managed").and_then(|m| m.as_bool()) == Some(true) {
                    if let Some(p) = it.get("path").and_then(|p| p.as_str()) {
                        if is_clip(app, p) {
                            let _ = fs::remove_file(p);
                        }
                    }
                }
            }
        }
    }
    let _ = fs::remove_file(shelf_path(app, id));
}

/// Remove shelves that were left empty (e.g. after a crash).
pub fn prune_empty(app: &AppHandle) {
    if let Ok(rd) = fs::read_dir(shelves_dir(app)) {
        for e in rd.flatten() {
            let p = e.path();
            if p.extension().map(|x| x == "json").unwrap_or(false) {
                let junk = fs::read_to_string(&p)
                    .ok()
                    .and_then(|t| serde_json::from_str::<Value>(&t).ok())
                    .map(|v| is_disposable(&v))
                    .unwrap_or(true);
                if junk {
                    let _ = fs::remove_file(&p);
                }
            }
        }
    }
}

/// Called when a shelf window is gone.
pub fn finish_shelf(app: &AppHandle, id: &str) {
    if let Some(v) = read_shelf(app, id) {
        if is_disposable(&v) || !current(app).keep_closed_shelves {
            remove_files(app, id);
        }
    }
    let _ = app.emit("shelves-changed", ());
}

pub fn record_pos(app: &AppHandle, id: &str, x: i32, y: i32) {
    let st = app.state::<AppState>();
    if let Ok(mut m) = st.shelf_pos.lock() {
        m.insert(id.to_string(), (x, y));
    };
}

/// True when the point is inside any open shelf window.
#[cfg_attr(not(windows), allow(dead_code))]
pub fn cursor_over_shelf(app: &AppHandle, x: i32, y: i32) -> bool {
    app.webview_windows().iter().any(|(label, w)| {
        if !label.starts_with("shelf-") || !w.is_visible().unwrap_or(false) {
            return false;
        }
        match (w.outer_position(), w.outer_size()) {
            (Ok(p), Ok(s)) => {
                x >= p.x && x < p.x + s.width as i32 && y >= p.y && y < p.y + s.height as i32
            }
            _ => false,
        }
    })
}

/// Where a shelf goes when it is not opened at the cursor: where you left it this
/// session, else the bottom-right corner (out of the way).
fn place_default(app: &AppHandle, w: &WebviewWindow, id: &str) {
    let saved = app
        .state::<AppState>()
        .shelf_pos
        .lock()
        .ok()
        .and_then(|m| m.get(id).copied());
    let size = w.outer_size().unwrap_or(PhysicalSize::new(380, 460));
    let target = saved.or_else(|| {
        let m = w.primary_monitor().ok().flatten()?;
        let a = m.work_area();
        let sf = m.scale_factor();
        let margin = (24.0 * sf) as i32;
        // Shelves already open step up-left so they never hide each other.
        let others = app
            .webview_windows()
            .keys()
            .filter(|l| l.starts_with("shelf-") && **l != format!("shelf-{id}"))
            .count() as i32
            % 6;
        let step = (30.0 * sf) as i32 * others;
        Some((
            a.position.x + a.size.width as i32 - size.width as i32 - margin - step,
            a.position.y + a.size.height as i32 - size.height as i32 - margin - step,
        ))
    });
    if let Some((x, y)) = target {
        clamp_set(w, x, y, size);
    }
}

fn clamp_set(w: &WebviewWindow, x: i32, y: i32, size: PhysicalSize<u32>) {
    let (mut px, mut py) = (x, y);
    if let Ok(mons) = w.available_monitors() {
        let hit = mons.iter().find(|m| {
            let (p, s) = (m.position(), m.size());
            x + 40 >= p.x && x + 40 < p.x + s.width as i32 && y + 20 >= p.y && y + 20 < p.y + s.height as i32
        });
        if let Some(m) = hit.or(mons.first()) {
            let a = m.work_area();
            let (ax, ay) = (a.position.x, a.position.y);
            let (aw, ah) = (a.size.width as i32, a.size.height as i32);
            px = px.clamp(ax, (ax + aw - size.width as i32).max(ax));
            py = py.clamp(ay, (ay + ah - size.height as i32).max(ay));
        }
    }
    let _ = w.set_position(PhysicalPosition::new(px, py));
}

fn place(w: &WebviewWindow, x: i32, y: i32) {
    let size = w.outer_size().unwrap_or(PhysicalSize::new(380, 460));
    clamp_set(w, x - size.width as i32 / 2 - 40, y - 60, size);
}

/// Opens (or focuses) a shelf window. Must not run on the main thread.
pub fn open_shelf_at(
    app: &AppHandle,
    id: Option<String>,
    at: Option<(i32, i32)>,
    temp: bool,
) -> Result<String, String> {
    let id = match id {
        Some(i) => {
            if !valid_id(&i) {
                return Err("invalid shelf id".into());
            }
            i
        }
        None => {
            // Re-use a shelf that is still empty instead of piling up new ones.
            let empty = open_ids(app)
                .into_iter()
                .find(|i| read_shelf(app, i).map(|v| is_empty(&v)).unwrap_or(false));
            match empty {
                Some(i) => i,
                None => uuid::Uuid::new_v4().simple().to_string()[..12].to_string(),
            }
        }
    };
    let label = format!("shelf-{id}");

    if let Some(w) = app.get_webview_window(&label) {
        if let Some((x, y)) = at {
            place(&w, x, y);
        }
        let _ = w.show();
        let _ = w.set_focus();
        return Ok(id);
    }

    let s = current(app);
    let path = shelf_path(app, &id);
    let mut on_top = s.shelf_on_top;
    match read_shelf(app, &id) {
        Some(v) => {
            if let Some(b) = v.get("onTop").and_then(|b| b.as_bool()) {
                on_top = b;
            }
        }
        None => {
            fs::create_dir_all(shelves_dir(app)).map_err(|e| e.to_string())?;
            let now = now_ms();
            let shelf = json!({
                "id": id, "name": "", "color": null, "items": [],
                "createdAt": now, "updatedAt": now, "onTop": on_top, "temp": temp
            });
            fs::write(&path, shelf.to_string()).map_err(|e| e.to_string())?;
        }
    }

    let w = WebviewWindowBuilder::new(app, &label, WebviewUrl::App("index.html".into()))
        .title("Fluent Drop")
        .inner_size(SHELF_W, SHELF_H)
        .min_inner_size(290.0, 260.0)
        .decorations(false)
        .transparent(true)
        .shadow(true)
        .always_on_top(on_top)
        .skip_taskbar(true)
        .visible(false)
        .build()
        .map_err(|e| e.to_string())?;

    look::apply(&w, &s);
    match at {
        Some((x, y)) => place(&w, x, y),
        None => place_default(app, &w, &id),
    }

    // Failsafe: never leave a hidden window behind if the page fails to load.
    let w2 = w.clone();
    std::thread::spawn(move || {
        std::thread::sleep(Duration::from_secs(4));
        if !w2.is_visible().unwrap_or(true) {
            let _ = w2.show();
        }
    });

    let _ = app.emit("shelves-changed", ());
    Ok(id)
}

/// Safe to call from any thread, including the main thread.
pub fn open_shelf_bg(app: &AppHandle, id: Option<String>, at: Option<(i32, i32)>) {
    let app = app.clone();
    std::thread::spawn(move || {
        let _ = open_shelf_at(&app, id, at, false);
    });
}

pub fn open_at_cursor_bg(app: &AppHandle) {
    let at = app.cursor_position().ok().map(|p| (p.x as i32, p.y as i32));
    open_shelf_bg(app, None, at);
}

#[tauri::command]
pub fn list_shelves(app: AppHandle) -> Vec<Value> {
    let open = open_ids(&app);
    let mut out = Vec::new();
    if let Ok(rd) = fs::read_dir(shelves_dir(&app)) {
        for e in rd.flatten() {
            let p = e.path();
            if p.extension().map(|x| x != "json").unwrap_or(true) {
                continue;
            }
            let Some(mut v) = fs::read_to_string(&p)
                .ok()
                .and_then(|t| serde_json::from_str::<Value>(&t).ok())
            else {
                continue;
            };
            let id = v.get("id").and_then(|x| x.as_str()).unwrap_or("").to_string();
            let is_open = open.contains(&id);
            if is_disposable(&v) && !is_open {
                continue;
            }
            if let Some(o) = v.as_object_mut() {
                o.insert("open".into(), json!(is_open));
            }
            out.push(v);
        }
    }
    out.sort_by_key(|v| std::cmp::Reverse(v.get("updatedAt").and_then(|x| x.as_u64()).unwrap_or(0)));
    out
}

#[tauri::command]
pub fn load_shelf(app: AppHandle, id: String) -> Result<Value, String> {
    if !valid_id(&id) {
        return Err("invalid shelf id".into());
    }
    read_shelf(&app, &id).ok_or_else(|| "shelf not found".into())
}

#[tauri::command]
pub fn save_shelf(app: AppHandle, mut shelf: Value) -> Result<(), String> {
    let id = shelf
        .get("id")
        .and_then(|x| x.as_str())
        .ok_or("missing id")?
        .to_string();
    if !valid_id(&id) {
        return Err("invalid shelf id".into());
    }
    let path = shelf_path(&app, &id);
    // A deleted shelf must not come back from a late save.
    if !path.exists() {
        return Ok(());
    }
    if let Some(o) = shelf.as_object_mut() {
        o.remove("open");
    }
    fs::write(&path, shelf.to_string()).map_err(|e| e.to_string())?;
    let _ = app.emit("shelves-changed", ());
    Ok(())
}

#[tauri::command]
pub async fn open_shelf(app: AppHandle, id: Option<String>) -> Result<String, String> {
    open_shelf_at(&app, id, None, false)
}

#[tauri::command]
pub async fn delete_shelf(app: AppHandle, id: String) -> Result<(), String> {
    if !valid_id(&id) {
        return Err("invalid shelf id".into());
    }
    remove_files(&app, &id);
    if let Some(w) = app.get_webview_window(&format!("shelf-{id}")) {
        let _ = w.destroy();
    }
    let _ = app.emit("shelves-changed", ());
    Ok(())
}

#[tauri::command]
pub async fn close_shelf(app: AppHandle, id: String) -> Result<(), String> {
    if !valid_id(&id) {
        return Err("invalid shelf id".into());
    }
    if let Some(w) = app.get_webview_window(&format!("shelf-{id}")) {
        let _ = w.destroy();
    }
    Ok(())
}
