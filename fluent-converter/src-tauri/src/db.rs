use crate::error::Result;
use crate::models::*;
use rusqlite::{params, params_from_iter, Connection, Row};
use std::path::Path;

pub fn open(path: &Path) -> Result<Connection> {
    if let Some(dir) = path.parent() {
        std::fs::create_dir_all(dir)?;
    }
    let conn = Connection::open(path)?;
    conn.execute_batch("PRAGMA journal_mode=WAL; PRAGMA synchronous=NORMAL; PRAGMA foreign_keys=ON;")?;
    migrate(&conn)?;
    Ok(conn)
}

const MIGRATIONS: &[&str] = &[
    "CREATE TABLE history (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        category TEXT NOT NULL,
        source_name TEXT NOT NULL,
        source_path TEXT NOT NULL,
        output_name TEXT NOT NULL DEFAULT '',
        output_path TEXT NOT NULL DEFAULT '',
        source_format TEXT NOT NULL,
        target_format TEXT NOT NULL,
        input_size INTEGER NOT NULL DEFAULT 0,
        output_size INTEGER NOT NULL DEFAULT 0,
        status TEXT NOT NULL,
        duration_ms INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL,
        error TEXT,
        options_json TEXT NOT NULL DEFAULT '{}'
    );
    CREATE INDEX idx_history_created ON history(created_at DESC);
    CREATE INDEX idx_history_status ON history(status);
    CREATE TABLE presets (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        category TEXT NOT NULL,
        target TEXT NOT NULL,
        options_json TEXT NOT NULL DEFAULT '{}',
        favorite INTEGER NOT NULL DEFAULT 0,
        is_default INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL
    );",
];

fn migrate(conn: &Connection) -> Result<()> {
    let current: usize = conn.query_row("PRAGMA user_version", [], |r| r.get::<_, i64>(0))? as usize;
    for (i, sql) in MIGRATIONS.iter().enumerate().skip(current) {
        let tx = conn.unchecked_transaction()?;
        tx.execute_batch(sql)?;
        tx.execute_batch(&format!("PRAGMA user_version = {}", i + 1))?;
        tx.commit()?;
    }
    Ok(())
}

pub fn now_ms() -> i64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_millis() as i64)
        .unwrap_or(0)
}

fn row_to_history(r: &Row) -> rusqlite::Result<HistoryRecord> {
    let opts: String = r.get("options_json")?;
    Ok(HistoryRecord {
        id: r.get("id")?,
        category: r.get("category")?,
        source_name: r.get("source_name")?,
        source_path: r.get("source_path")?,
        output_name: r.get("output_name")?,
        output_path: r.get("output_path")?,
        source_format: r.get("source_format")?,
        target_format: r.get("target_format")?,
        input_size: r.get::<_, i64>("input_size")?.max(0) as u64,
        output_size: r.get::<_, i64>("output_size")?.max(0) as u64,
        status: r.get("status")?,
        duration_ms: r.get("duration_ms")?,
        created_at: r.get("created_at")?,
        error: r.get("error")?,
        options: serde_json::from_str(&opts).unwrap_or_default(),
    })
}

pub fn insert_history(conn: &Connection, t: &Task) -> Result<()> {
    let out = t.output.clone().unwrap_or_default();
    let out_name = Path::new(&out)
        .file_name()
        .map(|s| s.to_string_lossy().to_string())
        .unwrap_or_default();
    let dur = match (t.started_at, t.finished_at) {
        (Some(a), Some(b)) => b - a,
        _ => 0,
    };
    conn.execute(
        "INSERT INTO history (category, source_name, source_path, output_name, output_path, source_format, target_format,
            input_size, output_size, status, duration_ms, created_at, error, options_json)
         VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,?13,?14)",
        params![
            t.category.as_str(),
            t.source_name,
            t.source,
            out_name,
            out,
            t.source_format,
            t.target_format,
            t.size as i64,
            t.output_size.unwrap_or(0) as i64,
            t.status.as_str(),
            dur,
            t.finished_at.unwrap_or_else(now_ms),
            t.error,
            serde_json::to_string(&t.options).unwrap_or_else(|_| "{}".into())
        ],
    )?;
    Ok(())
}

pub fn list_history(conn: &Connection, q: &HistoryQuery) -> Result<Vec<HistoryRecord>> {
    let mut sql = String::from("SELECT * FROM history WHERE 1=1");
    let mut args: Vec<String> = vec![];
    if let Some(s) = q.search.as_ref().filter(|s| !s.trim().is_empty()) {
        sql.push_str(" AND (source_name LIKE ? ESCAPE '\\' OR output_name LIKE ? ESCAPE '\\')");
        let like = format!(
            "%{}%",
            s.trim().replace('\\', "\\\\").replace('%', "\\%").replace('_', "\\_")
        );
        args.push(like.clone());
        args.push(like);
    }
    if let Some(c) = q.category.as_ref().filter(|s| !s.is_empty()) {
        sql.push_str(" AND category = ?");
        args.push(c.clone());
    }
    if let Some(s) = q.status.as_ref().filter(|s| !s.is_empty()) {
        sql.push_str(" AND status = ?");
        args.push(s.clone());
    }
    sql.push_str(if q.oldest_first { " ORDER BY created_at ASC, id ASC" } else { " ORDER BY created_at DESC, id DESC" });
    sql.push_str(&format!(" LIMIT {} OFFSET {}", q.limit.unwrap_or(500).clamp(1, 5000), q.offset.unwrap_or(0).max(0)));
    let mut stmt = conn.prepare(&sql)?;
    let rows = stmt.query_map(params_from_iter(args.iter()), row_to_history)?;
    Ok(rows.collect::<rusqlite::Result<Vec<_>>>()?)
}

pub fn get_history(conn: &Connection, id: i64) -> Result<Option<HistoryRecord>> {
    let mut stmt = conn.prepare("SELECT * FROM history WHERE id = ?1")?;
    let mut rows = stmt.query_map([id], row_to_history)?;
    Ok(rows.next().transpose()?)
}

pub fn delete_history(conn: &Connection, ids: &[i64]) -> Result<()> {
    let tx = conn.unchecked_transaction()?;
    for id in ids {
        tx.execute("DELETE FROM history WHERE id = ?1", [id])?;
    }
    tx.commit()?;
    Ok(())
}

pub fn clear_history(conn: &Connection) -> Result<()> {
    conn.execute("DELETE FROM history", [])?;
    Ok(())
}

pub fn prune_history(conn: &Connection, days: u32) -> Result<()> {
    if days == 0 {
        return Ok(());
    }
    let cutoff = now_ms() - (days as i64) * 86_400_000;
    conn.execute("DELETE FROM history WHERE created_at < ?1", [cutoff])?;
    Ok(())
}

pub fn history_count(conn: &Connection) -> Result<i64> {
    Ok(conn.query_row("SELECT COUNT(*) FROM history", [], |r| r.get(0))?)
}

pub fn stats(conn: &Connection) -> Result<Stats> {
    let (total, succeeded, failed, saved): (i64, i64, i64, i64) = conn.query_row(
        "SELECT COUNT(*),
                COALESCE(SUM(status='completed'),0),
                COALESCE(SUM(status='failed'),0),
                COALESCE(SUM(CASE WHEN status='completed' AND input_size > output_size THEN input_size - output_size ELSE 0 END),0)
         FROM history",
        [],
        |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?)),
    )?;
    let mut stmt = conn.prepare(
        "SELECT category, COUNT(*) c FROM history WHERE status='completed' GROUP BY category ORDER BY c DESC",
    )?;
    let by_category = stmt
        .query_map([], |r| Ok((r.get::<_, String>(0)?, r.get::<_, i64>(1)?)))?
        .collect::<rusqlite::Result<Vec<_>>>()?;
    let recent = list_history(conn, &HistoryQuery { limit: Some(6), ..Default::default() })?;
    Ok(Stats { total, succeeded, failed, saved_bytes: saved, by_category, recent })
}

fn row_to_preset(r: &Row) -> rusqlite::Result<Preset> {
    let opts: String = r.get("options_json")?;
    Ok(Preset {
        id: Some(r.get("id")?),
        name: r.get("name")?,
        category: r.get("category")?,
        target: r.get("target")?,
        options: serde_json::from_str(&opts).unwrap_or_default(),
        favorite: r.get::<_, i64>("favorite")? != 0,
        is_default: r.get::<_, i64>("is_default")? != 0,
    })
}

pub fn list_presets(conn: &Connection) -> Result<Vec<Preset>> {
    let mut stmt = conn.prepare("SELECT * FROM presets ORDER BY favorite DESC, name COLLATE NOCASE")?;
    let rows = stmt.query_map([], row_to_preset)?;
    Ok(rows.collect::<rusqlite::Result<Vec<_>>>()?)
}

pub fn save_preset(conn: &Connection, p: &Preset) -> Result<i64> {
    let opts = serde_json::to_string(&p.options).unwrap_or_else(|_| "{}".into());
    let tx = conn.unchecked_transaction()?;
    let id = match p.id {
        Some(id) => {
            tx.execute(
                "UPDATE presets SET name=?1, category=?2, target=?3, options_json=?4, favorite=?5, is_default=?6 WHERE id=?7",
                params![p.name, p.category, p.target, opts, p.favorite as i64, p.is_default as i64, id],
            )?;
            id
        }
        None => {
            tx.execute(
                "INSERT INTO presets (name, category, target, options_json, favorite, is_default, created_at)
                 VALUES (?1,?2,?3,?4,?5,?6,?7)",
                params![p.name, p.category, p.target, opts, p.favorite as i64, p.is_default as i64, now_ms()],
            )?;
            tx.last_insert_rowid()
        }
    };
    if p.is_default {
        // only one default per category
        tx.execute("UPDATE presets SET is_default=0 WHERE category=?1 AND id<>?2", params![p.category, id])?;
    }
    tx.commit()?;
    Ok(id)
}

pub fn delete_preset(conn: &Connection, id: i64) -> Result<()> {
    conn.execute("DELETE FROM presets WHERE id=?1", [id])?;
    Ok(())
}
