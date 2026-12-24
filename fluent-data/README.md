<div align="center">

<img src="src-tauri/icons/icon.png" width="96" alt="Fluent Data">

# Fluent Data

**A fast, lightweight viewer and editor for CSV, JSON and Markdown on Windows.**

![Tauri](https://img.shields.io/badge/Tauri_2-24C8D8?logo=tauri&logoColor=white)
![Rust](https://img.shields.io/badge/Rust-000000?logo=rust&logoColor=white)
![React](https://img.shields.io/badge/React_19-20232A?logo=react)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-646CFF?logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-06B6D4?logo=tailwindcss&logoColor=white)
![Lucide](https://img.shields.io/badge/Lucide-F56565?logo=lucide&logoColor=white)
![pnpm](https://img.shields.io/badge/pnpm-F69220?logo=pnpm&logoColor=white)
![License](https://img.shields.io/badge/License-MIT-green)

</div>

## Screenshots

| Table | JSON source |
| :---: | :---: |
| ![Table](screenshots/1-table.png) | ![JSON](screenshots/2-json.png) |
| **Markdown split** | **Settings and About** |
| ![Markdown](screenshots/3-markdown.png) | ![Settings](screenshots/4-settings.png) |

<sub>UI rendered in a browser with sample data.</sub>

## Features

| | |
| --- | --- |
| 📊 **Tables** | CSV, TSV, PSV: edit, search, sort |
| 🌳 **JSON** | JSON, JSONC, JSON5, JSONL, GeoJSON: tree and source |
| 📝 **Markdown** | Preview, source, split |
| 🧰 **Editing** | Tabs, find and replace, format, auto save |
| 🎨 **Interface** | Fluent design, light and dark, English and Vietnamese |

## Quick start

Requires Windows 10/11, Node.js, pnpm and Rust. This folder is a member of the repository’s Cargo workspace.

```bash
git clone https://github.com/minhtrong67/my-desktop-apps
cd my-desktop-apps/fluent-data
pnpm install
pnpm app:dev     # development
pnpm app:build   # installer: ../target/release/bundle/nsis/fluent-data-setup.exe
```

## Project layout

```
fluent-data/
├─ src/          React UI
├─ src-tauri/    Rust backend and app icons
├─ scripts/      installer renaming
└─ screenshots/
```

## Open source

Fluent Data is fully open source under the [MIT License](LICENSE). Issues and pull requests are welcome.

**Author:** [minhtrong67](https://github.com/minhtrong67) · **AI support:** Claude Sonnet 5.6
