<div align="center">

<img src="src-tauri/icons/128x128@2x.png" alt="Fluent Drop" width="128" height="128" />

# Fluent Drop

**A shelf for your files, links and text.**<br/>
Drop things on a small always-on-top shelf, keep working, then drag them where they belong.

![Windows 10/11](https://img.shields.io/badge/Windows-10%20%7C%2011-0078D4?logo=windows11&logoColor=white)
![Open source](https://img.shields.io/badge/Open%20source-100%25-107C10)
![License](https://img.shields.io/badge/License-MIT-blue)
![Tauri](https://img.shields.io/badge/Tauri-2-24C8DB?logo=tauri&logoColor=white)

<img src="screenshots/02-shelf.png" alt="Fluent Drop shelf on the desktop" width="860" />

</div>

## Features

| | |
|---|---|
| **Shake to open** | Shake the mouse while dragging, or press `Ctrl+Alt+D`, and a shelf appears. |
| **Holds anything** | Files, folders, images, links and text snippets. Paste with `Ctrl+V`. |
| **Drag out** | Drag one item, a selection or the whole shelf to any app or folder. |
| **Save for later** | Name a shelf, give it a color, close it and come back from the library. |
| **Large view** | See every item of a shelf in one roomy dialog. |
| **Fluent Design** | Mica material, custom title bar, light and dark theme, Windows accent color. |
| **Light on memory** | The library window is freed while the app rests in the tray. |

## Screenshots

<div align="center">

<img src="screenshots/01-library.png" alt="Library" width="420" /> <img src="screenshots/03-view-shelf.png" alt="Large view" width="420" />

<img src="screenshots/04-settings.png" alt="Settings" width="420" />

</div>

## Tech stack

<div align="center">

<img src="https://skillicons.dev/icons?i=tauri,rust,react,ts,vite,css&perline=6" alt="Tauri, Rust, React, TypeScript, Vite, CSS" />

</div>

| Layer | Technology |
|---|---|
| App shell | [Tauri 2](https://tauri.app) |
| Native side | Rust (shake detection, windows, storage) |
| Interface | React + TypeScript + Vite |
| Icons | [Lucide](https://lucide.dev) |

## Get started

```bash
pnpm install
pnpm dev        # run in development
pnpm build      # installer: <workspace>/target/release/bundle/nsis
```

Requirements: [Node.js](https://nodejs.org), [pnpm](https://pnpm.io), [Rust](https://rustup.rs) and the
[WebView2 runtime](https://developer.microsoft.com/microsoft-edge/webview2/) (included in Windows 11).

This project is a member of a Cargo workspace (`*/src-tauri` in the parent folder), so every app shares one `target` build cache.

## Settings

Language (English, Tiếng Việt, System) · Theme · Accent color (automatic by default) · Text size ·
Window size on open · Shake options · Start with Windows · Run in background.

## Project layout

```
fluent-drop/
├─ src/            React interface (library, shelf window, settings)
├─ src-tauri/      Rust app, icons and installer images
├─ store-assets/   App tile and Microsoft Store logos
└─ screenshots/    Images used in this README
```

## Notes

- Dropping text or links dragged from a browser is not possible on Windows while file drop is on. Paste them with `Ctrl+V` or use the **+** button.
- Data lives in `%APPDATA%\com.minhtrong67.fluentdrop`.

## Open source

Fluent Drop is free and fully open source under the [MIT license](LICENSE).
Source code, issues and ideas are welcome on [GitHub · minhtrong67](https://github.com/minhtrong67).

## Credits

Made by [minhtrong67](https://github.com/minhtrong67) with AI support from Claude Sonnet 5.5.
