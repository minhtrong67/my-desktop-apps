<div align="center">

<img src="assets/icon.svg" width="120" alt="Material Screenshot logo">

# Material Screenshot

**Turn plain screenshots into polished images.**
Capture, style, annotate and export in a fast native Windows app, designed with Material 3 Expressive.

<br>

[![Release](https://img.shields.io/badge/release-v2.1.0-F44336?style=for-the-badge)](https://github.com/minhtrong67/my-tauri-apps/releases)
[![Open source](https://img.shields.io/badge/100%25-open%20source-3DDC84?style=for-the-badge&logo=opensourceinitiative&logoColor=white)](#open-source)
[![License](https://img.shields.io/badge/license-MIT-4CAF50?style=for-the-badge)](LICENSE)
[![Windows](https://img.shields.io/badge/Windows-10%20%7C%2011-0078D4?style=for-the-badge&logo=windows11&logoColor=white)](#install)

[![Tauri](https://img.shields.io/badge/Tauri_2-24C8D8?style=flat-square&logo=tauri&logoColor=white)](https://tauri.app)
[![Rust](https://img.shields.io/badge/Rust-000000?style=flat-square&logo=rust&logoColor=white)](https://www.rust-lang.org)
[![React](https://img.shields.io/badge/React_19-20232A?style=flat-square&logo=react&logoColor=61DAFB)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Material 3](https://img.shields.io/badge/Material_3_Expressive-6750A4?style=flat-square&logo=materialdesign&logoColor=white)](https://m3.material.io)

</div>

<table>
  <tr>
    <td width="50%"><img src="screenshots/image01.png" alt="Editor with the Aurora style"></td>
    <td width="50%"><img src="screenshots/image02.png" alt="Annotating directly on the image"></td>
  </tr>
  <tr>
    <td width="50%"><img src="screenshots/image03.png" alt="Dark theme and multi-size export"></td>
    <td width="50%"><img src="screenshots/image04.png" alt="Settings with Material You colors and frosted glass"></td>
  </tr>
</table>

## How it works

```mermaid
flowchart LR
    A["📸 Capture<br/>Ctrl+Alt+S · paste · drop"] --> B["🎨 Style<br/>looks · background · frame"]
    B --> C["✏️ Annotate<br/>arrows · steps · blur"]
    C --> D["📤 Export<br/>PNG · JPEG · WebP"]
```

## Features

| | Feature | Details |
|:-:|---|---|
| 📸 | **Capture** | Screen capture with a 3 s / 5 s delay, global shortcut `Ctrl + Alt + S`, clipboard paste, open file, drag and drop. |
| 🎨 | **Styles** | One-click looks (Clean, Ocean, Sunset, Night, Aurora, Glass, Candy, Phone…) plus your own saved styles with import / export. |
| 🖼️ | **Background and layout** | Solid, gradient or image backgrounds, padding, corner radius, shadow, aspect ratios. |
| 🪟 | **Frames** | Browser, window and device frames with a title or address bar. |
| 🔤 | **Text and logo** | Captions and an optional logo or watermark. |
| ✏️ | **Annotations** | Rectangle, ellipse, arrow, line, text, numbered steps, highlighter, pixelate, spotlight. |
| ✂️ | **Editing** | Crop, undo / redo, zoom, show-original toggle, collapsible options panel. |
| 📤 | **Export** | PNG, JPEG or WebP at 1x to 3x, several social sizes at once, batch export. |

## Personalize

| | Setting | Options |
|:-:|---|---|
| 🌗 | **Mode** | System · Light · Dark |
| 🎨 | **Theme color** | **Material You** (follows your Windows accent color) or 18 Material colors, color style, contrast |
| 🧊 | **Frosted glass** | Translucent blur on menus, dialogs, toasts and floating bars (Android 17 style), can be turned off |
| 🔠 | **Text** | Small · Medium · Large, Roboto Flex by default or the system font |
| 🌍 | **Language** | System · English · Tiếng Việt |
| 🪟 | **Startup window** | Remember size and position, or always open maximized |
| 💾 | **Save and capture** | Save folder, ask before saving, global shortcut, capture delay |

## Install

1. Download the latest installer from [Releases](https://github.com/minhtrong67/my-tauri-apps/releases).
2. Run it. No administrator rights are needed.

Requires Windows 10 or 11 (64-bit) with the WebView2 runtime, which is already included in Windows 11.

## Keyboard shortcuts

| Shortcut | Action | | Shortcut | Action |
|---|---|---|---|---|
| `Ctrl + Alt + S` | Capture the screen (global) | | `Ctrl + Z` / `Ctrl + Y` | Undo / redo |
| `Ctrl + O` / `Ctrl + V` | Open / paste image | | `Ctrl + B` | Show / hide options panel |
| `Ctrl + S` / `Ctrl + C` | Save / copy result | | `Ctrl + ,` / `Ctrl + /` | Settings / shortcut list |
| `C` · `X` | Crop · show original | | `0` · `1` · `+` · `-` | Fit · 100% · zoom |
| `V R O A L T N H B S` | Select, rectangle, ellipse, arrow, line, text, step, highlight, pixelate, spotlight | | | |

## Tech stack

<p>
  <img src="https://skillicons.dev/icons?i=tauri,rust,react,ts,vite,tailwind,pnpm&theme=light" alt="Tauri, Rust, React, TypeScript, Vite, Tailwind CSS, pnpm">
</p>

| Layer | Technology |
|---|---|
| Shell and backend | Tauri 2, Rust (`xcap` for screen capture) |
| UI | React 19, TypeScript, Tailwind CSS 4, Lucide icons |
| Design system | Material 3 Expressive, `@material/material-color-utilities`, Roboto Flex |
| Tooling | Vite, pnpm |

## Development

Prerequisites: [Node.js](https://nodejs.org) 20+, [pnpm](https://pnpm.io), [Rust](https://rustup.rs) and the [Tauri prerequisites for Windows](https://tauri.app/start/prerequisites/).

```powershell
pnpm install          # install dependencies
pnpm dev              # desktop app with hot reload
pnpm web              # UI only, in the browser (no capture or file access)
pnpm typecheck        # TypeScript check
pnpm build            # installer: src-tauri\target\release\bundle\nsis
pnpm icons            # regenerate icons (pip install cairosvg pillow)
```

> `@tauri-apps/*` packages are pinned to the same minor version as the Rust crates. After `cargo update`, bump them together.

### Microsoft Store (MSIX)

```powershell
pnpm install
pnpm build --no-bundle

# once, in an elevated PowerShell: unblock the scripts and create a test certificate
Unblock-File .\msix\build-msix.ps1, .\msix\new-test-cert.ps1
.\msix\new-test-cert.ps1

# 1. signed test package, then install it
.\msix\build-msix.ps1 -Version 2.1.0.0 -SkipBuild -Pfx .\msix\test-cert.pfx -PfxPassword test1234
Add-AppxPackage .\msix\out\MaterialScreenshot_2.1.0.0_x64.msix

# 2. remove the test package
Get-AppxPackage minhtrong67.MaterialScreenshot | Remove-AppxPackage

# 3. unsigned package for the Store
.\msix\build-msix.ps1 -Version 2.1.0.0 -SkipBuild
```

The package uses the product identity of the Store listing (`minhtrong67.MaterialScreenshot`, publisher `CN=9DAF801F-35C3-437E-878F-CECBC6840B6F`); the defaults are at the top of `msix\build-msix.ps1`. Listing images are in `msix\store`.

## Project structure

```text
app/                 React + TypeScript UI (Vite)
  src/lib/           editor engine, rendering, theme, i18n, Tauri bridge
  src/components/    panels, settings, dialogs, UI primitives
src-tauri/           Rust backend: capture, files, window state, accent color
msix/                Microsoft Store package: manifest, logo set, build scripts
scripts/             icon generator
screenshots/         README images
index.html           landing page
```

## Open source

Material Screenshot is **completely open source** under the [MIT License](LICENSE): free to use, study, modify and share. Issues and pull requests are welcome.

## Credits

Created by [**minhtrong67**](https://github.com/minhtrong67) with the help of Claude Sonnet 5.5.

<div align="center"><sub>Made with Tauri and Material 3 Expressive</sub></div>
