<div align="center">

# Fluent Cleaner

**A modern, Windows-only disk analyzer, file search and cleanup app.**

![Tauri](https://img.shields.io/badge/Tauri_2-24C8DB?style=for-the-badge&logo=tauri&logoColor=white)
![React](https://img.shields.io/badge/React_19-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![Vite](https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)
![Rust](https://img.shields.io/badge/Rust-000000?style=for-the-badge&logo=rust&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-003B57?style=for-the-badge&logo=sqlite&logoColor=white)
![Windows](https://img.shields.io/badge/Windows_10_%7C_11-0078D4?style=for-the-badge&logo=windows11&logoColor=white)

</div>

Fluent Cleaner shows where your disk space goes, finds files instantly and cleans up safely. Everything runs locally on your PC.

## Features

**Disk analysis**
- Fast, cancellable scans of drives or folders
- Sunburst and Treemap views, plus Table, Tree and Extensions views
- Breadcrumb navigation, sorting, filtering, largest files, file types
- Coverage report: denied folders, errors and skipped links

**Scan history**
- Every completed scan is saved automatically
- Compare two scans (added, removed, changed)
- Storage trends over time
- Export reports to CSV, JSON and Markdown

**Fluent Index (file search)**
- Persistent local index of file names and metadata
- Instant search with filters: name, extension, size, date, location
- Build, rebuild and remove indexes
- Optional live updates through Windows file system notifications

**Smart cleanup**
- Temp files, Windows leftovers, app caches, browser caches, old downloads
- Duplicate finder (size, then BLAKE3 hash), large files, empty folders
- Review before cleaning. Recycle Bin by default, permanent delete is opt-in
- Cleanup journal, and a backend guard that blocks protected Windows locations

**Apps and optimization**
- Installed apps with publisher, version, size and data footprint
- Native uninstall, leftover detection, startup manager with restore
- System info and shortcuts to Windows storage tools

## Principles

Windows only · 100% local · no cloud · no AI · no CLI · no telemetry · safe by default

## Development

Requirements: Windows 10/11, [Rust](https://rustup.rs), [Node.js](https://nodejs.org) 20+, [pnpm](https://pnpm.io), WebView2.

```powershell
pnpm install
pnpm tauri dev        # run in development
pnpm tauri build      # installer (NSIS / MSI)
```

The project is a member of the shared Cargo workspace (`*/src-tauri`), so build output goes to the workspace `target` folder.

If `pnpm tauri dev` reports a version mismatch between `@tauri-apps/api` and the `tauri` crate, run `cargo update -p tauri` in the workspace root.

## Performance notes

- Only folders are kept in memory while scanning; files are folded into folder totals and bounded "largest" lists
- Scan results are stored compressed in SQLite; at most three scans stay in RAM
- Pages are lazy-loaded, no heavy UI or chart libraries
- Release profile (size-optimized, LTO, stripped) comes from the workspace

## Screenshots

Put screenshots in the `screenshots/` folder.

## Author

[minhtrong67](https://github.com/minhtrong67) · AI support: Claude Sonnet 5.5

## License

Open source.

## Version sync

`@tauri-apps/*` npm packages must match the `tauri` crates by major/minor. They are pinned to 2.12 (api, cli) and 2.8 (dialog). After `cargo update`, bump the npm versions to match.
