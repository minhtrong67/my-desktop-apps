<div align="center">

<img src="src-tauri/icons/icon.png" width="128" alt="Fluent Music" />

# Fluent Music

**A fast, offline music player for Windows with a native Fluent 2 look.**

[![License: MIT](https://img.shields.io/badge/license-MIT-0078D4?style=flat-square)](LICENSE)
![Open source](https://img.shields.io/badge/open%20source-100%25-107C10?style=flat-square)
![Windows 10 | 11](https://img.shields.io/badge/Windows-10%20%7C%2011-0078D4?style=flat-square&logo=windows11&logoColor=white)
![Version](https://img.shields.io/badge/version-2.3.1-8764B8?style=flat-square)
![Microsoft Store](https://img.shields.io/badge/Microsoft%20Store-ready-0078D4?style=flat-square&logo=microsoftstore&logoColor=white)

[Tiếng Việt](README.vi.md)

<img src="screenshots/01-home.png" width="840" alt="Fluent Music home" />

</div>

## Why Fluent Music

It plays the music already on your PC. No account, no streaming, no ads, no tracking. It uses Windows 11 materials (Mica, Acrylic), follows your system theme and accent color, and stays light on memory.

## Built with

<div align="center">

<img src="https://skillicons.dev/icons?i=rust,tauri,react,ts,vite,tailwind,pnpm,vitest,githubactions&perline=9" alt="Rust, Tauri, React, TypeScript, Vite, Tailwind CSS, pnpm, Vitest, GitHub Actions" />

</div>

| Layer | Stack |
| --- | --- |
| Shell and backend | [Tauri 2](https://tauri.app) + Rust (scanning, tags, lyrics, tray, window effects) |
| UI | React 18, TypeScript, Vite 5, Tailwind CSS 3 |
| State | Zustand |
| Icons | Fluent UI System Icons |
| Tests and CI | Vitest, ESLint, GitHub Actions |
| Packaging | NSIS installer, portable zip, MSIX (Microsoft Store) |

## Features

**Library**
- MP3, FLAC, WAV, OGG, Opus, M4A and AAC.
- Albums, artists, playlists, smart playlists, favorites, history and statistics.
- Folder watching, drag and drop, duplicate finder, backup and restore.

**Playback**
- Gapless playback, crossfade, ReplayGain, 10-band equalizer, sleep timer, output device selection.
- Synced lyrics from `.lrc` files, embedded tags or [LRCLIB](https://lrclib.net) (only when you ask).
- Now playing view with spectrum visualizer, mini player, media keys, global hotkeys, tray icon.
- Optional [ListenBrainz](https://listenbrainz.org) scrobbling.

**Statistics**
- Day, week, month and year views with donut and bar charts.
- Export your listening report as a PNG image.

**Fluent look and feel**
- Integrated title bar, resizable sidebar, smooth motion with loading skeletons.
- Theme: System, Light or Dark. Accent color: **Automatic** (follows Windows, on by default), the Microsoft palette, or any custom color.
- Background effect: **Mica** (default), **Mica Alt**, **Acrylic** or **Smoke**.
- Text size: Small, Medium or Large. Always the system font.
- Language: System, English or Tiếng Việt.
- Remembers window size and position, or always opens maximized.

## Screenshots

<table>
  <tr>
    <td><img src="screenshots/02-now-playing.png" alt="Now playing" /></td>
    <td><img src="screenshots/04-statistics.png" alt="Statistics" /></td>
  </tr>
  <tr>
    <td colspan="2" align="center"><img src="screenshots/03-settings.png" width="620" alt="Settings: background effects" /></td>
  </tr>
</table>

## Requirements

- Windows 10 1809+ or Windows 11 (64-bit) with the Microsoft Edge WebView2 runtime.
- Mica needs Windows 11, Mica Alt needs Windows 11 22H2+, Acrylic works on Windows 10 1809+. Unsupported effects fall back to a solid color.

## Build from source

You need Node 20+, [pnpm](https://pnpm.io) 10, stable Rust and the [Tauri prerequisites](https://tauri.app/start/prerequisites/).

```powershell
pnpm install
pnpm dev                 # run in development
pnpm build --no-bundle   # release exe only (used for MSIX)
pnpm dist                # NSIS installer, copied to download/
pnpm portable            # portable zip in download/
```

Quality checks: `pnpm test`, `pnpm typecheck`, `pnpm lint`, `pnpm check:i18n`. Run `pnpm icons` to regenerate every icon and Store asset from `public/icon.svg`.

## Package for the Microsoft Store (MSIX)

Needs the Windows SDK (`makeappx`, `signtool`).

```powershell
pnpm install
pnpm build --no-bundle

# once, as Administrator: create a test certificate
Unblock-File .\msix\build-msix.ps1
Unblock-File .\msix\new-test-cert.ps1

# 1. signed test package, then install it
.\msix\build-msix.ps1 -Version 2.3.1.0 -SkipBuild -Pfx .\msix\test-cert.pfx -PfxPassword test1234
Add-AppxPackage .\msix\out\FluentMusic_2.3.1.0_x64.msix

# 2. remove the test package
Get-AppxPackage minhtrong67.FluentMusic-OfflinePlayer | Remove-AppxPackage

# 3. final package for the Store (unsigned, Microsoft signs it)
.\msix\build-msix.ps1 -Version 2.3.1.0 -SkipBuild
```

Store logos, tiles, poster and box art are generated into `msix/Assets` and `msix/store-assets`.

## Project layout

```
fluent-music/
├─ src/              React app: components, views, store, audio engine, theme, i18n
├─ src-tauri/        Rust backend and Tauri config
├─ msix/             Store manifest, build scripts, logo and tile assets
├─ public/           App icon (SVG master)
├─ scripts/          Icon generation, installer and portable packaging, i18n check
├─ tests/            Vitest unit tests
├─ tools/preview/    Fake backend to screenshot the UI in a browser
└─ screenshots/      README images
```

## Open source

Fluent Music is **fully open source** under the [MIT license](LICENSE). Contributions are welcome, see [CONTRIBUTING.md](CONTRIBUTING.md).

## Credits

Made by **minhtrong67**, built with the help of AI: **Claude Sonnet 5.5**.
