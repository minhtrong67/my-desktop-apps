<div align="center">

<img src="docs/logo.svg" width="112" alt="Fluent Cleaner logo" />

# Fluent Cleaner

**See what uses your disk, then clean it up.**<br/>
A fast, private and native-looking disk analyzer, file search and cleanup app for Windows 10 and 11.

<br/>

![Windows](https://img.shields.io/badge/Windows_10_%7C_11-0078D4?style=for-the-badge&logo=windows11&logoColor=white)
![Offline](https://img.shields.io/badge/100%25_Offline-107C10?style=for-the-badge)
![No telemetry](https://img.shields.io/badge/No_telemetry-5C2D91?style=for-the-badge)
![Version](https://img.shields.io/badge/version-0.1.0-444?style=for-the-badge)

<br/>

<img src="screenshots/01-overview.png" width="860" alt="Overview" />

</div>

<br/>

## Tech stack

<div align="center">

<img src="https://skillicons.dev/icons?i=tauri,rust,react,ts,vite,tailwind,sqlite,pnpm&perline=8" alt="Tauri, Rust, React, TypeScript, Vite, Tailwind CSS, SQLite, pnpm" />

</div>

| Layer | Technology |
| --- | --- |
| Shell | Tauri 2 (WebView2) |
| Backend | Rust, rayon, rusqlite, notify, blake3 |
| Frontend | React 19, TypeScript, Vite, Tailwind CSS 4 |
| Storage | SQLite (compressed scan results, file index) |
| Tooling | pnpm, Cargo workspace |

## Screenshots

<table>
  <tr>
    <td width="50%"><img src="screenshots/02-disk-analyzer.png" alt="Disk analyzer" /><br/><sub><b>Disk analyzer</b> · pie chart, treemap, folders and file types</sub></td>
    <td width="50%"><img src="screenshots/03-apps.png" alt="Apps" /><br/><sub><b>Apps</b> · icons, size, data footprint and uninstall</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="screenshots/04-settings.png" alt="Settings" /><br/><sub><b>Settings</b> · theme, language, accent colour, window</sub></td>
    <td width="50%"><img src="screenshots/01-overview.png" alt="Overview" /><br/><sub><b>Overview</b> · drives, quick actions, recent scans</sub></td>
  </tr>
</table>

<sub>Screenshots use sample data.</sub>

## Features

| | Feature | What it does |
| :-: | --- | --- |
| 📊 | **Disk analyzer** | Multi-threaded scans with live progress and time estimate. Pie chart, treemap, folder table, tree, file types, largest files and a coverage report. |
| 🕘 | **History** | Every scan is saved. Compare two scans, follow trends over time, export to CSV, JSON or Markdown. |
| 🔎 | **File search** | A local index of file names. Instant search with type, size and date filters. Optional live updates. |
| 🧹 | **Cleanup** | Temp files, caches, browsers, old downloads, duplicates, large files and empty folders. Recycle Bin by default, with a journal. |
| 🧩 | **Apps** | Installed apps with real icons, size and data footprint. Native uninstall and leftover finder. |
| ⚡ | **Optimize** | Startup manager with restore, Windows storage tools and system info. |
| 🎨 | **Fluent design** | Mica backdrop, integrated title bar, Windows accent colour or any of 48 Microsoft colours, light and dark themes. |
| 🌐 | **Languages** | English and Vietnamese. |

## Safe by default

- Nothing is removed until you confirm. Items go to the Recycle Bin first.
- A backend guard blocks protected Windows locations (system folders, user profiles, credentials, boot files). The UI refuses first and shows a warning.
- No cloud, no account, no telemetry. Everything stays on your PC.

## Performance

- Scans keep only folders in memory. Files are folded into folder totals.
- Worker threads scale with the disk type (fewer on HDDs).
- Results are stored compressed in SQLite. At most three scans stay in RAM.
- Long lists are virtualized. Pages load on demand and are preloaded after first paint.
- The window stays hidden until styled, so it opens without a white flash.
- Release profile is size-optimized with LTO and stripped symbols.

## Getting started

**Requirements:** Windows 10/11, [Rust](https://rustup.rs), [Node.js](https://nodejs.org) 20+, [pnpm](https://pnpm.io) and WebView2.

```powershell
pnpm install
pnpm tauri dev        # run in development
pnpm tauri build      # NSIS and MSI installers
```

The project is a member of the shared Cargo workspace (`*/src-tauri`), so build output goes to the workspace `target` folder.

<details>
<summary><b>Version sync</b></summary>

`@tauri-apps/*` npm packages must match the `tauri` crates by major and minor version. They are pinned to 2.12 (api, cli) and 2.8 (dialog). After `cargo update`, bump the npm versions to match.

</details>

## Project structure

```text
fluent-cleaner/
├─ src/                 React + TypeScript UI
│  ├─ pages/            Overview, Analyzer, History, Search, Cleanup, Apps, Optimize, Settings
│  ├─ components/       Fluent controls, charts, title bar
│  └─ lib/              settings, i18n, API, formatting
├─ src-tauri/           Rust backend
│  ├─ src/              scan, index, cleanup, apps, icons, platform
│  └─ icons/            app icon set, installer images
├─ screenshots/
└─ docs/
```

## App icon

The icon is a Fluent-style tile with a disk ring. `src-tauri/icons` holds multi-size `icon.ico` (16 to 256 px), PNGs, Store logos and installer images for NSIS.

## Credits

<table>
  <tr>
    <td><b>Author</b></td>
    <td><a href="https://github.com/minhtrong67">minhtrong67</a></td>
  </tr>
  <tr>
    <td><b>AI support</b></td>
    <td>Claude Sonnet 5.5</td>
  </tr>
</table>

## License

Open source.
