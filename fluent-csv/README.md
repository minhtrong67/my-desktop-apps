<div align="center">

<img src="brand/logo-512.png" width="128" alt="Fluent CSV" />

# Fluent CSV

### A fast, free and fully open-source CSV editor for Windows
Designed with Microsoft Fluent Design · Mica · Light and dark · English and Vietnamese

<br/>

[![Open Source](https://img.shields.io/badge/Open%20Source-100%25-2ea44f?style=for-the-badge&logo=opensourceinitiative&logoColor=white)](https://github.com/minhtrong67/my-tauri-apps)
[![License: MIT](https://img.shields.io/badge/License-MIT-0078D4?style=for-the-badge)](LICENSE)
[![Platform](https://img.shields.io/badge/Windows-10%20%7C%2011-0078D4?style=for-the-badge&logo=windows11&logoColor=white)](#install)
[![Version](https://img.shields.io/badge/Version-4.1.0-5C2D91?style=for-the-badge)](#)

<br/>

<img src="https://skillicons.dev/icons?i=tauri,rust,react,ts,vite,tailwind,pnpm,windows&perline=8" alt="Tauri, Rust, React, TypeScript, Vite, Tailwind CSS, pnpm, Windows" />

</div>

<br/>

<div align="center">

| | |
|:---:|:---:|
| <img src="screenshots/image01.png" alt="Welcome" /> | <img src="screenshots/image02.png" alt="Table view" /> |
| <img src="screenshots/image03.png" alt="Settings" /> | <img src="screenshots/image04.png" alt="Dark theme" /> |

</div>

## ✨ Features

| | |
|---|---|
| 🚀 **Big files, no freeze** | Opening a large CSV or log in Excel is slow and heavy. Fluent CSV uses a **virtual grid** that only draws what you see, so a million rows scroll smoothly |
| 📝 **Edit like Excel** | Multi-cell selection, formula bar, fill, undo and redo. **Copy and paste match Excel** (tabs, quotes, line breaks inside cells) |
| 📂 **Open many formats** | CSV, TSV, PSV, TXT, **LOG**, **XLSX**, XLSB, XLS, XLSM, ODS, JSON, JSON Lines, Markdown, HTML tables, XML |
| 💾 **Export many formats** | CSV, TSV, Excel, JSON, JSON Lines, XML, SQL `INSERT`, Markdown, HTML |
| 🔎 **Data tools** | Sort, filters, find and replace (regex), column statistics, remove duplicates and empty rows |
| 🗂 **Made for work** | Tabs, drag and drop, row details pane, table, card and list views, command palette, crash recovery |
| 🔤 **Right encoding** | UTF-8, UTF-16, Windows-125x (including Vietnamese), GBK, Shift_JIS, EUC-KR. Delimiter and line endings are detected for you |
| ⚡ **Light and fast** | Opens in a blink, system fonts only, capped undo memory |

### Supported files

| | Open | Save / export |
|---|:---:|:---:|
| CSV, TSV, PSV, TXT, DAT | ✅ | ✅ |
| LOG (columns if the lines are delimited, otherwise one line per row) | ✅ | ✅ |
| Excel: XLSX, XLSM, XLSB, XLS, XLTX | ✅ | XLSX |
| OpenDocument: ODS | ✅ | |
| JSON (array of objects, array of arrays, or wrapped in `data`) | ✅ | ✅ |
| JSON Lines / NDJSON | ✅ | ✅ |
| Markdown tables | ✅ | ✅ |
| HTML tables (pick one if the page has several) | ✅ | ✅ |
| XML (repeated records) | ✅ | ✅ |
| SQL `INSERT` | | ✅ |

## 🎨 Fluent Design

| Setting | Options |
|---|---|
| **Theme** | System · Light · Dark |
| **Accent color** | Automatic (follows Windows, on by default) · 16 Microsoft colors · Custom |
| **Window effect** | **Mica** (default) · **Mica Alt** · **Acrylic** · **Smoke** |
| **Text size** | Small · Medium · Large (the font is always your system font) |
| **Language** | System · English · Tiếng Việt |
| **On startup** | Remember size and position · Always open maximized |

The title bar is built into the app: tabs, window buttons and drag area are drawn by Fluent CSV itself.

### Window effects

| Effect | What it is |
|---|---|
| **Mica** | The Windows 11 default. A soft backdrop that samples your wallpaper once, so it is light on resources |
| **Mica Alt** | A deeper Mica with more saturation and contrast. Made for tabbed title bars: it separates the title bar from the content |
| **Acrylic** | Live frosted glass: you can faintly see the windows behind. Recalculated all the time, so it uses more resources |
| **Smoke** | A semi-transparent black veil that dims everything behind the window. The same in light and dark |

## 📥 Install

**Microsoft Store**: coming soon.  
**Build it yourself** (below) to get a Windows installer.

## 🛠 Build from source

You need [Node.js 20+](https://nodejs.org), [pnpm](https://pnpm.io), [Rust](https://rustup.rs) and the [Tauri prerequisites for Windows](https://tauri.app/start/prerequisites/).

```bash
pnpm install
pnpm dev          # run the desktop app with hot reload
pnpm build        # create the Windows installer (NSIS)
pnpm web:dev      # UI only in the browser (window effects are simulated)
```

To publish on the Microsoft Store, see [`msix/`](msix/README.md): it has every icon size, the listing art, the manifest and a build script.

## 🧱 Tech stack

| | |
|---|---|
| <img src="https://skillicons.dev/icons?i=tauri" width="28" align="center" /> **Tauri 2** | Native window, file access, installer |
| <img src="https://skillicons.dev/icons?i=rust" width="28" align="center" /> **Rust** | File reading, encodings, accent color, window state |
| <img src="https://skillicons.dev/icons?i=react" width="28" align="center" /> **React 19** | The whole interface |
| <img src="https://skillicons.dev/icons?i=ts" width="28" align="center" /> **TypeScript** | Strict types across the UI |
| <img src="https://skillicons.dev/icons?i=vite" width="28" align="center" /> **Vite 7** | Fast dev server and build |
| <img src="https://skillicons.dev/icons?i=tailwind" width="28" align="center" /> **Tailwind CSS 4** | Styling on top of Fluent design tokens |

## 📁 Project structure

```
src/            React UI (components) and logic (lib: store, theme, csv, io, ops)
src-tauri/      Rust backend, capabilities, icons and installer config
msix/           Microsoft Store package: assets, manifest, build script, listing art
brand/          Logo sources (SVG) and exports
public/         Favicon and the Excel reader
screenshots/    README images
```

## 🤝 Open source

Fluent CSV is **100% open source** under the [MIT License](LICENSE). Use it, learn from it, fork it, improve it.

**Source code:** [github.com/minhtrong67/my-tauri-apps](https://github.com/minhtrong67/my-tauri-apps)

## 👤 Credits

<table>
  <tr>
    <td align="center"><a href="https://github.com/minhtrong67"><img src="https://github.com/minhtrong67.png" width="72" alt="minhtrong67" /></a><br/><b>minhtrong67</b><br/>Author · <a href="https://github.com/minhtrong67">GitHub</a></td>
    <td align="center"><img src="https://img.shields.io/badge/Claude-Sonnet%205.5-D97757?style=for-the-badge&logo=anthropic&logoColor=white" alt="Claude Sonnet 5.5" /><br/><b>Claude Sonnet 5.5</b><br/>AI assistant · <a href="https://www.anthropic.com">Anthropic</a></td>
  </tr>
</table>

<div align="center"><sub>Made with care for Windows. If you like it, give the repository a ⭐</sub></div>
