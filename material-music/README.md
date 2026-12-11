<div align="center">

<img src="src-tauri/icons/icon.png" width="160" alt="Material Music" />

# Material Music

**A fast, offline music player for your local library, designed with Material 3 Expressive.**

[![Open Source](https://img.shields.io/badge/Open%20Source-100%25-E61A61?style=for-the-badge&logo=opensourceinitiative&logoColor=white)](LICENSE)
[![License: MIT](https://img.shields.io/badge/License-MIT-green?style=for-the-badge)](LICENSE)
[![Windows](https://img.shields.io/badge/Windows-10%20%7C%2011-0078D4?style=for-the-badge&logo=windows&logoColor=white)](#install)
[![Offline](https://img.shields.io/badge/100%25-Offline-4CAF50?style=for-the-badge)](#)
[![PRs welcome](https://img.shields.io/badge/PRs-welcome-FF9800?style=for-the-badge)](CONTRIBUTING.md)

English · [Tiếng Việt](README.vi.md)

<br/>

<img src="screenshots/image01.png" alt="Material Music" width="860" />

</div>

---

## ✨ Why Material Music

| | |
|---|---|
| 🎨 **Material 3 Expressive** | Roboto Flex, three text sizes, shape-morphing controls, real spring motion, tonal surfaces and a cookie-shaped icon. |
| 💿 **Shape-shifting cover** | A squircle when paused; a spinning, scalloped record while music plays. |
| 🌈 **Material You** | Follows your device accent color, 15 presets, a custom color, or the colors of the album art. |
| 🪟 **Frosted glass** | Optional translucent, blurred surfaces inspired by recent Android releases. |
| 📊 **Spectrum visualizer** | Bars on a log-frequency axis with peak caps and reflection, synced to the audio output delay. |
| 🔒 **Private by design** | No account, no streaming, no tracking. Your music stays on your PC. |
| ⚡ **Fast and light** | Starts quickly, lazy-loads heavy screens, virtualized lists, low idle CPU and RAM. |

## 🖼️ Screenshots

| Songs | Albums | Now Playing |
|:---:|:---:|:---:|
| <img src="screenshots/image02.png" /> | <img src="screenshots/image03.png" /> | <img src="screenshots/image04.png" /> |

## 🛠️ Tech stack

<p align="center">
  <img src="https://skillicons.dev/icons?i=tauri,rust,react,ts,vite,tailwind,nodejs,python&perline=8" alt="Tauri, Rust, React, TypeScript, Vite, Tailwind CSS, Node.js, Python" />
</p>

| | Used for |
|---|---|
| <img src="https://skillicons.dev/icons?i=tauri" width="28" /> **Tauri 2** | Native window, tray, installer, small footprint |
| <img src="https://skillicons.dev/icons?i=rust" width="28" /> **Rust** | Library scan, tags (lofty), file watching, lyrics, window state |
| <img src="https://skillicons.dev/icons?i=react" width="28" /> **React 18** | UI, Zustand store, virtualized lists |
| <img src="https://skillicons.dev/icons?i=ts" width="28" /> **TypeScript** | Type-safe frontend and audio engine (Web Audio) |
| <img src="https://skillicons.dev/icons?i=vite" width="28" /> **Vite** | Fast dev server and code-split build |
| <img src="https://skillicons.dev/icons?i=tailwind" width="28" /> **Tailwind CSS** | Material 3 tokens as CSS variables |
| <img src="https://skillicons.dev/icons?i=python" width="28" /> **Python (Pillow)** | Icon generator: app, installer and Microsoft Store assets |

## 🎵 Features

<table>
<tr>
<td width="33%" valign="top">

**📚 Library**
- Add folders, files or drag and drop
- Auto scan with live folder watching
- Songs, Albums, Artists, Playlists, Favorites, Recent, Statistics
- Accent-insensitive search (`Ctrl+F`)
- Tag editor, duplicate finder, smart playlists, M3U
- Atomic saves, daily backups, restore

</td>
<td width="33%" valign="top">

**▶️ Playback**
- Gapless, crossfade, ReplayGain
- 10-band equalizer, playback speed
- Queue with drag to reorder
- Sleep timer with fade-out
- Mini player, output device selection
- Synced lyrics (`.lrc`, tags, optional [LRCLIB](https://lrclib.net))

</td>
<td width="33%" valign="top">

**🖥️ Desktop**
- Resizable, collapsible sidebar
- Remembers window size, or start maximized
- Close to tray, always on top
- Media keys, global hotkeys, custom shortcuts
- English, Vietnamese or system language
- Optional [ListenBrainz](https://listenbrainz.org) scrobbling (off by default)

</td>
</tr>
</table>

**Supported formats:** `MP3` `FLAC` `WAV` `OGG` `Opus` `M4A` `AAC`

<details>
<summary><b>⌨️ Keyboard shortcuts</b></summary>

| Key | Action | Key | Action |
|---|---|---|---|
| `Space` | Play / pause | `M` | Mute |
| `Ctrl+←` `Ctrl+→` | Previous / next | `S` | Shuffle |
| `←` `→` | Seek 5 s | `R` | Repeat |
| `↑` `↓` | Volume | `L` | Favorite |
| `Q` | Queue | `N` | Now Playing |
| `Ctrl+F` | Search | `F5` | Rescan library |

Every shortcut can be changed in *Settings → About → Keyboard shortcuts*.

</details>

## 📥 Install

1. Download `Material-Music_<version>_x64-setup.exe` from the **Releases** page.
2. Run it. It installs per user and needs no administrator rights. If SmartScreen appears (the installer is not code-signed), choose **More info → Run anyway**.
3. Launch **Material Music**. Your Music folder is scanned automatically.

Requirements: Windows 10 (1809+) or Windows 11, 64-bit, Microsoft Edge WebView2 (preinstalled on current Windows).

App data: `%APPDATA%\com.minhtrong67.material-music`. Cover cache: `%LOCALAPPDATA%\com.minhtrong67.material-music`.

## 🧑‍💻 Build from source

Prerequisites: [Node.js](https://nodejs.org) 20+, [Rust](https://rustup.rs) stable and the [Tauri prerequisites](https://tauri.app/start/prerequisites/).

```bash
npm install
npm run dev        # desktop app with hot reload
npm run build      # Windows installer (copied to download/)
```

| Command | Purpose |
|---|---|
| `npm run typecheck` · `npm run lint` · `npm test` | Quality checks |
| `npm run check:i18n` | English and Vietnamese must match |
| `npm run icons` | Regenerate app, installer, uninstaller and Store icons (`pip install pillow`) |
| `npm run portable` | Portable zip after a build |

> The npm packages `@tauri-apps/*` and the Rust crates `tauri*` are pinned to the same minor version. Update them together.

## 🏪 Microsoft Store (MSIX)

`msix/` contains the manifest template and every logo size the Store needs (tiles, taskbar, splash, badge, store listing). See [`msix/README.md`](msix/README.md).

## 🗂️ Project structure

```
src/                React + TypeScript UI
  components/       Shared UI (navigation, player, dialogs, M3E controls)
  views/            Library views, Settings, Statistics, Duplicates
  lib/              Audio engine, store (Zustand), theme, i18n, shapes
src-tauri/          Rust backend: scan, tags, lyrics, window state, tray
  icons/            Icon set (ico, icns, png, tiles, installer art)
msix/               Microsoft Store assets and manifest
scripts/            Icon generator, i18n check, release helpers
```

## 🤝 Open source

Material Music is **fully open source** under the [MIT license](LICENSE): use it, study it, change it and share it. Contributions are welcome, see [CONTRIBUTING.md](CONTRIBUTING.md).

## 👤 Credits

| | |
|---|---|
| **Author** | `minhtrong67` |
| **AI assistant** | `Claude Sonnet 5.5` (Anthropic) |

<div align="center">

Made with ♥ for people who still love their music files.

</div>
