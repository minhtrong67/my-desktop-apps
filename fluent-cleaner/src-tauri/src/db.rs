use crate::error::*;
use rusqlite::Connection;
use std::path::Path;

const SCHEMA: &str = "
CREATE TABLE IF NOT EXISTS scans(
  id INTEGER PRIMARY KEY, root TEXT NOT NULL, started INTEGER NOT NULL, duration_ms INTEGER NOT NULL,
  total_size INTEGER NOT NULL, files INTEGER NOT NULL, dirs INTEGER NOT NULL, errors INTEGER NOT NULL,
  drive_total INTEGER NOT NULL DEFAULT 0, drive_free INTEGER NOT NULL DEFAULT 0,
  complete INTEGER NOT NULL DEFAULT 1, data BLOB NOT NULL);
CREATE INDEX IF NOT EXISTS scans_root ON scans(root, started);

CREATE TABLE IF NOT EXISTS index_roots(
  id INTEGER PRIMARY KEY, path TEXT NOT NULL UNIQUE, live INTEGER NOT NULL DEFAULT 0,
  updated INTEGER NOT NULL DEFAULT 0, state TEXT NOT NULL DEFAULT 'empty');

CREATE TABLE IF NOT EXISTS entries(
  id INTEGER PRIMARY KEY, root_id INTEGER NOT NULL, path TEXT NOT NULL, name TEXT NOT NULL,
  nlow TEXT NOT NULL, ext TEXT NOT NULL, size INTEGER NOT NULL, mtime INTEGER NOT NULL, is_dir INTEGER NOT NULL);
CREATE UNIQUE INDEX IF NOT EXISTS entries_root_path ON entries(root_id, path);

CREATE TABLE IF NOT EXISTS cleanup_journal(
  id INTEGER PRIMARY KEY, ts INTEGER NOT NULL, mode TEXT NOT NULL, items INTEGER NOT NULL,
  bytes INTEGER NOT NULL, failed INTEGER NOT NULL, details TEXT NOT NULL);

CREATE TABLE IF NOT EXISTS change_log(
  id INTEGER PRIMARY KEY, ts INTEGER NOT NULL, kind TEXT NOT NULL, target TEXT NOT NULL,
  label TEXT NOT NULL, before TEXT NOT NULL, after TEXT NOT NULL, reverted INTEGER NOT NULL DEFAULT 0);
";

/// Opens a connection tuned for a small memory footprint.
pub fn open(path: &Path) -> Res<Connection> {
    let conn = Connection::open(path)?;
    conn.busy_timeout(std::time::Duration::from_secs(10))?;
    conn.execute_batch(
        "PRAGMA journal_mode=WAL; PRAGMA synchronous=NORMAL; PRAGMA cache_size=-6144; PRAGMA temp_store=FILE;",
    )?;
    Ok(conn)
}

pub fn init(path: &Path) -> Res<()> {
    let conn = open(path)?;
    conn.execute_batch(SCHEMA)?;
    Ok(())
}
