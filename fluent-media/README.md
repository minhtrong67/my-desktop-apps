<div align="center">

<img src="public/icon.png" alt="Fluent Media" width="120" />

# Fluent Media

**A fast, lightweight video player for Windows with a native Fluent Design look.**

[![Get it from Microsoft Store](https://img.shields.io/badge/Microsoft%20Store-Get%20it-0078D4?logo=microsoftstore&logoColor=white)](https://apps.microsoft.com/detail/9NB61FT0BWQV)
![Platform](https://img.shields.io/badge/Windows-10%20%7C%2011-0078D4?logo=windows11&logoColor=white)
![License](https://img.shields.io/badge/license-MIT-2EA44F)
![Open source](https://img.shields.io/badge/open%20source-100%25-8764B8)

<img src="https://skillicons.dev/icons?i=tauri,rust,react,ts,vite,tailwind,pnpm" alt="Tauri, Rust, React, TypeScript, Vite, Tailwind CSS, pnpm" />

</div>

<br />

<p align="center">
  <img src="screenshots/home.png" alt="Home" width="49%" />
  <img src="screenshots/player.png" alt="Player" width="49%" />
  <img src="screenshots/library.png" alt="Library" width="49%" />
  <img src="screenshots/settings.png" alt="Settings" width="49%" />
</p>

## ✨ Highlights

| | |
| --- | --- |
| 🎬 **Playback** | Resume where you left off, playlists, speed control, frame stepping, A-B loop, bookmarks, sleep timer, mini player |
| 🖼️ **Picture & sound** | Brightness, contrast, saturation, hue, zoom, rotate, flip, volume boost, night mode |
| 💬 **Subtitles** | `.srt`, `.vtt`, `.ass` / `.ssa` with auto-detect, delay, size, color, position and background |
| 📚 **Library** | Scans your Videos folder and extra folders, grid / list view, search, sort, cached thumbnails |
| 🎨 **Fluent Design** | Mica, Mica Alt, Acrylic and Smoke effects, light / dark theme, accent color that follows Windows |
| 🌍 **Personal** | English and Vietnamese, three text sizes, system font, custom screenshot folder |
| ⚡ **Light** | Tauri + Rust backend, starts fast and keeps memory use low |

## 📦 Install

- **Microsoft Store:** [get Fluent Media](https://apps.microsoft.com/detail/9NB61FT0BWQV)
- **From source:** see [Development](#-development)

Requires Windows 10 or later (64-bit). Mica and Mica Alt need Windows 11; Windows 10 falls back to the closest available effect.

## ⌨️ Keyboard shortcuts

| Key | Action | Key | Action |
| --- | --- | --- | --- |
| `Space` `K` | Play / pause | `S` | Screenshot |
| `←` `→` | Skip back / forward | `Q` | Playlist |
| `J` `L` | Skip 10 seconds | `R` | Rotate 90° |
| `↑` `↓` | Volume | `T` | Mini player (`Esc` exits) |
| `M` | Mute | `C` `V` | Switch / toggle subtitles |
| `[` `]` | Slower / faster | `G` `H` | Subtitle delay − / + |
| `,` `.` | Previous / next frame | `0`–`9` | Jump to 0–90 % |
| `Shift+N` `Shift+P` | Next / previous video | `Ctrl+O` | Open file (`Shift`: folder) |

Double-click the left or right side of the video to skip, and the middle to maximize or restore the window.

## 🛠 Development

Prerequisites: [Node.js](https://nodejs.org) 18+, [pnpm](https://pnpm.io), [Rust](https://www.rust-lang.org/tools/install) (stable) and the [Tauri prerequisites for Windows](https://tauri.app/start/prerequisites/).

```bash
pnpm install      # install dependencies
pnpm dev          # run in development mode
pnpm build        # build the app and the NSIS installer
pnpm typecheck    # type-check the frontend
```

### Package for the Microsoft Store (MSIX)

Run in PowerShell from the project folder. Requires the Windows 10/11 SDK (`makeappx`, `signtool`).

```powershell
pnpm install
pnpm build --no-bundle

# Test package: signed, installable on this PC.
# The first run creates a test certificate (run PowerShell as Administrator once).
Unblock-File .\msix\build-msix.ps1
.\msix\build-msix.ps1 -Version 1.2.0.0 -SkipBuild -Pfx .\msix\test-cert.pfx -PfxPassword test1234
Add-AppxPackage .\msix\out\FluentMedia_1.2.0.0_x64.msix

# Remove the test package
Get-AppxPackage minhtrong67.FluentMedia | Remove-AppxPackage

# Store package: unsigned, upload to Partner Center
.\msix\build-msix.ps1 -Version 1.2.0.0 -SkipBuild
```

The package is written to `msix\out`. Store listing images are in [`store-assets`](store-assets).

## 🗂 Project structure

```
src/             React + TypeScript frontend
  components/    Player, controls, dialogs, shared UI
  views/         Home and Settings
  lib/           State, translations, theme and window helpers
src-tauri/       Rust backend: window state, media scanning, thumbnails, window effects
msix/            MSIX manifest, assets and packaging script
store-assets/    Microsoft Store logos and tiles
screenshots/     Screenshots used in this README
```

## 🧰 Built with

[Tauri 2](https://tauri.app) · [Rust](https://www.rust-lang.org) · [React 18](https://react.dev) · [TypeScript](https://www.typescriptlang.org) · [Vite](https://vitejs.dev) · [Tailwind CSS](https://tailwindcss.com) · [Zustand](https://zustand-demo.pmnd.rs) · [Fluent UI System Icons](https://github.com/microsoft/fluentui-system-icons)

## 🤝 Credits

Created by **minhtrong67**, with the support of the AI assistant **Claude Sonnet 5.5**.

## 📄 License

Fluent Media is free and open source software, released under the [MIT License](LICENSE).
