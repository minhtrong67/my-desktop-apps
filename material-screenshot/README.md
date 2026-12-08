<div align="center">

<img src="assets/icon.svg" width="112" alt="Material Screenshot logo">

# Material Screenshot

**Turn plain screenshots into polished images.**<br>
Capture, style, annotate and export, in a fast native Windows app built with Tauri 2 and Material 3 Expressive.

[![Release](https://img.shields.io/badge/release-v2.1.0-F44336?style=flat-square)](https://github.com/minhtrong67/my-tauri-apps/releases)
[![Platform](https://img.shields.io/badge/platform-Windows%2010%2F11-0078D4?style=flat-square)](#installation)
[![Tauri](https://img.shields.io/badge/Tauri-2-FFC131?style=flat-square)](https://tauri.app)
[![License](https://img.shields.io/badge/license-MIT-4CAF50?style=flat-square)](LICENSE)

</div>

<table>
  <tr>
    <td><img src="screenshots/image01.png" alt="Editor with the Aurora style"></td>
    <td><img src="screenshots/image02.png" alt="Annotating directly on the image"></td>
  </tr>
  <tr>
    <td><img src="screenshots/image03.png" alt="Dark theme and multi-size export"></td>
    <td><img src="screenshots/image04.png" alt="Settings dialog"></td>
  </tr>
</table>

## Features

| | |
|---|---|
| **Capture** | Screenshot of the monitor under the cursor with an optional 3 s / 5 s delay, global shortcut `Ctrl + Alt + S`, paste from the clipboard, open files or drag and drop. |
| **Styles** | One-click looks (Clean, Ocean, Sunset, Night, Aurora, Glass, Candy, Phone and more) plus your own saved styles, with import and export. |
| **Background and layout** | Solid, gradient or image backgrounds, padding, corner radius, shadow, aspect ratios and alignment. |
| **Frames** | Browser, window and device frames with a title or address bar. |
| **Text and logo** | Captions and an optional logo or watermark. |
| **Annotations** | Rectangle, ellipse, arrow, line, text, numbered steps, highlighter, blur / pixelate and spotlight. |
| **Editing** | Crop, undo / redo, zoom, and a press-and-hold *compare with original* view. |
| **Export** | PNG, JPEG or WebP at 1x to 3x; social media sizes in one go; batch export for many images. |
| **Personal** | Light, dark or system mode; Material You (Windows accent) or 18 theme colors; English and Vietnamese. |

## Installation

1. Download the latest `Material-Screenshot_x.y.z_x64-setup.exe` from [Releases](https://github.com/minhtrong67/my-tauri-apps/releases).
2. Run the installer. No administrator rights are needed.

Requires Windows 10 or 11 with the WebView2 runtime (included in Windows 11; the installer fetches it if missing).

## Settings

| Section | Options |
|---|---|
| **Appearance** | Mode (system / light / dark), theme color (**Material You** follows the Windows accent color, or pick one), color style, contrast. |
| **General** | Language (System / English / Tiếng Việt), text size, system font switch, startup window (remember size and position, or always open maximized), reduce animations. |
| **Save and capture** | Save folder (Downloads by default), ask where to save, global shortcut, capture delay. |

The app uses Roboto Flex, the Material 3 Expressive typeface. Turn on **System font** to use the Windows UI font instead.

## Keyboard shortcuts

| Shortcut | Action |
|---|---|
| `Ctrl + Alt + S` | Capture the screen (works from anywhere) |
| `Ctrl + O` / `Ctrl + V` | Open / paste an image |
| `Ctrl + S` / `Ctrl + C` | Save / copy the result |
| `Ctrl + Z` / `Ctrl + Y` | Undo / redo |
| `Ctrl + ,` / `Ctrl + /` | Settings / shortcut list |
| `V R O A L T N H B S` | Select, rectangle, ellipse, arrow, line, text, step, highlight, blur, spotlight |
| `C` · `X` | Crop · toggle the original image |
| `Ctrl + B` | Show / hide the options panel |
| `0` · `1` · `+` · `-` | Fit · 100% · zoom in · zoom out |

## Development

Prerequisites: [Node.js](https://nodejs.org) 20+, [pnpm](https://pnpm.io), [Rust](https://rustup.rs) and the [Tauri prerequisites for Windows](https://tauri.app/start/prerequisites/).

```bash
pnpm install        # install dependencies
pnpm dev            # run the desktop app with hot reload
pnpm web            # run only the UI in the browser (no capture or file access)
pnpm build          # build the installer (src-tauri/target/release/bundle/nsis)
pnpm typecheck      # TypeScript check
pnpm icons          # regenerate every icon (needs: pip install cairosvg pillow)
```

> pnpm blocks dependency build scripts by default. `pnpm-workspace.yaml` already allows the one that is needed (`esbuild`).

If this project lives inside a Cargo workspace, keep the shared `[profile.*]` sections in the workspace root `Cargo.toml`; Cargo ignores them in member crates.

## Project structure

```
app/                 React + TypeScript UI (Vite, Tailwind CSS 4)
  src/lib/           editor engine, rendering, theme, i18n, Tauri bridge
  src/components/    editor panels, settings, dialogs, UI primitives
src-tauri/           Rust backend (capture, file access, window state, accent color)
  icons/ installer/  app, installer and uninstaller icons, NSIS bitmaps
scripts/             icon generator
assets/              logo and landing page assets
screenshots/         README images
index.html           landing page
```

## Tech stack

Tauri 2 · Rust · React 19 · TypeScript · Vite · Tailwind CSS 4 · Material Color Utilities · Lucide icons · Roboto Flex

## Author

Made by [minhtrong67](https://github.com/minhtrong67), built with Claude Sonnet 5.5.

## License

Released under the [MIT License](LICENSE).
