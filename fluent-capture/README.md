<div align="center">

<img src="assets/logo.png" width="128" alt="Fluent Capture logo" />

# Fluent Capture

**Capture anything. Instantly.**

A fast, private screenshot utility for Windows 11, built in Microsoft Fluent Design.<br/>
Free and open source. No account, no telemetry, no cloud.

[![License: MIT](https://img.shields.io/badge/License-MIT-0078D4?style=for-the-badge)](LICENSE)
[![Platform](https://img.shields.io/badge/Windows-11-0078D4?style=for-the-badge&logo=windows11&logoColor=white)](#requirements)
[![Open Source](https://img.shields.io/badge/Open%20Source-100%25-107C10?style=for-the-badge&logo=opensourceinitiative&logoColor=white)](#open-source)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-8764B8?style=for-the-badge)](CONTRIBUTING.md)

<br/>

<img src="screenshots/01-home.png" width="860" alt="Fluent Capture home" />

</div>

---

## Contents

[Tech stack](#tech-stack) · [Features](#features) · [Screenshots](#screenshots) · [Getting started](#getting-started) · [Shortcuts](#shortcuts) · [Architecture](#architecture) · [Performance](#performance) · [Status and limitations](#status-and-limitations) · [Open source](#open-source)

## Tech stack

<div align="center">

<img src="https://skillicons.dev/icons?i=tauri,rust,solidjs,ts,tailwind,vite,pnpm,windows&perline=8" alt="Tauri, Rust, SolidJS, TypeScript, Tailwind CSS, Vite, pnpm, Windows" />

</div>

| | Technology | Role |
|---|---|---|
| <img src="https://skillicons.dev/icons?i=tauri" width="22"/> | **Tauri 2** | Native shell, windows, tray, IPC |
| <img src="https://skillicons.dev/icons?i=rust" width="22"/> | **Rust** + `windows` crate | Capture, keyboard hook, OCR, clipboard, files |
| <img src="https://skillicons.dev/icons?i=solidjs" width="22"/> | **SolidJS 2.0** | Fine-grained reactive UI |
| <img src="https://skillicons.dev/icons?i=ts" width="22"/> | **TypeScript** | Typed frontend and IPC layer |
| <img src="https://skillicons.dev/icons?i=tailwind" width="22"/> | **Tailwind CSS 4** | Styling with Fluent design tokens |
| <img src="https://skillicons.dev/icons?i=vite" width="22"/> | **Vite 8** | Build and dev server |
| <img src="https://skillicons.dev/icons?i=pnpm" width="22"/> | **pnpm** | Package manager |
| <img src="https://lucide.dev/logo.dark.svg" width="22"/> | **Lucide** | Icons |

## Features

| | |
|---|---|
| **Instant capture** | Hidden overlays stay ready. The screen is frozen first (menus, tooltips and toasts included), then shown with no fade-in. |
| **Four modes** | Rectangle (handles, magnifier, magnetic snapping), window, full screen, freeform with transparent output. |
| **Instant capture option** | Release the mouse and it is copied or saved straight away: no toolbar, no markup. |
| **Quick Markup** | Pen, highlighter, eraser, shapes, arrows, text, blur, pixelate and redact. Annotations stay editable until export. |
| **Image editor** | Zoom, pan, crop, rotate, flip, resize, colour picker, copy, save as, pin. |
| **Pin to screen** | Always-on-top images with Ctrl+wheel zoom and Shift+wheel opacity. |
| **Text extractor** | Local Windows OCR, QR decoding, email and phone detection with one-click redaction. |
| **Colour picker** | Magnifier, HEX and RGB, click to copy. |
| **Capture history** | Cached thumbnails, search, filter, open in your default Windows viewer, delete to the Recycle Bin. |
| **Native Windows 11 feel** | Mica, system accent colour, light/dark/system theme, High Contrast, reduced motion, tray, start with Windows. |
| **Private by design** | Everything runs locally. No telemetry, accounts, cloud, remote OCR or update checks. |

## Screenshots

<table>
  <tr>
    <td width="50%"><img src="screenshots/02-capture-markup.png" alt="Capture overlay with Quick Markup" /><br/><sub><b>Capture overlay</b> with Quick Markup</sub></td>
    <td width="50%"><img src="screenshots/03-capture-history.png" alt="Capture history" /><br/><sub><b>Capture history</b> (light theme)</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="screenshots/01-home.png" alt="Home" /><br/><sub><b>Home</b> (dark theme)</sub></td>
    <td width="50%"><img src="screenshots/04-settings.png" alt="Settings and About" /><br/><sub><b>Settings</b> and About</sub></td>
  </tr>
</table>

> The screenshots are rendered from the real interface with sample data; the desktop image in the overlay is a mock-up.

## Getting started

### Requirements

- Windows 11 22H2 or later (x64)
- [Rust](https://rustup.rs) stable, [Node.js](https://nodejs.org) 20+, [pnpm](https://pnpm.io)
- WebView2 runtime (included with Windows 11)

### Run and build

```powershell
pnpm install
pnpm dev        # run the app in development
pnpm build      # NSIS installer (setup.exe) in target/release/bundle/nsis
pnpm test       # frontend tests
```

The project is a member of a shared Cargo workspace (`members = ["*/src-tauri"]`) and reuses its `target` folder.

## Shortcuts

| Shortcut | Action |
|---|---|
| `Win` `Shift` `S` or `PrtScn` | Screenshot |
| `Win` `Shift` `T` | Text extractor |
| `Win` `Shift` `C` | Colour picker |
| `Alt` `PrtScn` | Windows copies the active window; Fluent Capture confirms it |

All shortcuts can be changed, disabled or paused in **Settings**. Windows-reserved combinations are handled with a low-level keyboard hook; `Win+L` and `Ctrl+Alt+Del` can never be intercepted, and no shortcut fires while an elevated (admin) window has focus.

## Architecture

```
src/                      SolidJS 2 frontend (one bundle, code-split per window)
  windows/                Home, Overlay, Editor, Pin
  features/markup/        annotation engine + tool strip
  pages/                  Home, History, Editor, Recordings, Settings
  lib/                    typed IPC, settings store, i18n (EN/VI), tooltips and effects
src-tauri/src/
  capture.rs              monitors, GDI screen grab, window list
  shortcuts.rs            global keyboard hook
  ocr.rs                  Windows OCR and QR decoding
  wnd.rs                  window lifecycle (Home, overlays, pins, editor)
  commands.rs             IPC commands with structured errors
scripts/make-icons.py     generates every app icon from code
```

## Performance

- **Fast show.** The frozen screen is sent as raw RGBA and painted with `putImageData`, so the browser image decoder is never involved. DWM window transitions are disabled for overlays, which removes the slow fade-in.
- **Fast copy.** A plain copy sends raw pixels straight to the clipboard, with no PNG encode or decode.
- **Low memory.** The Home window is destroyed when closed to the tray, only the hidden overlays stay loaded, frozen images are freed after each capture, and thumbnails are cached on disk.
- **Tray idle saver** (on by default, can be turned off in Settings). With no window open, the process enters Windows efficiency mode (EcoQoS) and the hidden overlays ask WebView2 for a low memory target; both are lifted the moment a capture starts.
- Release profile uses size optimisation and LTO from the workspace.

No benchmark numbers are claimed; measure on your own hardware.

## Status and limitations

- **Screen recording, the clip editor and GIF export are not implemented yet** and are marked in the UI.
- Validated in CI-like conditions without Windows: `cargo check` for `x86_64-pc-windows-msvc`, TypeScript, build, and 10 automated tests (UI runtime, capture flow, annotation engine). The keyboard hook, GDI capture, Windows OCR, tray and installer still need testing on real Windows 11 hardware.
- Selections cannot span two monitors. Windows that block capture (DRM) appear black. HDR monitors are captured as SDR.

## Open source

Fluent Capture is **100% open source** under the [MIT License](LICENSE). Use it, study it, fork it. Contributions are welcome, see [CONTRIBUTING.md](CONTRIBUTING.md).

## Credits

Made by **minhtrong67** with AI support from **Claude Sonnet 5.5** (Anthropic).
