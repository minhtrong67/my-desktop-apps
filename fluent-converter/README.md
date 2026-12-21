<div align="center">

<img src="assets/app-icon-256.png" width="128" alt="Fluent Converter logo" />

# Fluent Converter

**Convert images, video, Office documents, audio and data files — offline, private and fast.**
A native-feeling Windows 11 app built with Microsoft Fluent Design 2.

[![License: MIT](https://img.shields.io/badge/License-MIT-0F6CBD?style=for-the-badge)](LICENSE)
![Platform](https://img.shields.io/badge/Windows-10%20%7C%2011-0078D4?style=for-the-badge&logo=windows11&logoColor=white)
![Open source](https://img.shields.io/badge/100%25-Open%20Source-2EA043?style=for-the-badge&logo=opensourceinitiative&logoColor=white)

![Tauri](https://img.shields.io/badge/Tauri_2-24C8D8?logo=tauri&logoColor=white)
![Solid](https://img.shields.io/badge/Solid_2-2C4F7C?logo=solid&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![Rust](https://img.shields.io/badge/Rust-000000?logo=rust&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS_4-06B6D4?logo=tailwindcss&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-9135FF?logo=vite&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-003B57?logo=sqlite&logoColor=white)
![pnpm](https://img.shields.io/badge/pnpm-F69220?logo=pnpm&logoColor=white)

</div>

---

## Screenshots

<table>
  <tr>
    <td width="50%"><img src="screenshots/01-overview.png" alt="Overview" /><br /><sub><b>Overview</b> — statistics, quick actions, recent conversions</sub></td>
    <td width="50%"><img src="screenshots/02-image-converter.png" alt="Image converter" /><br /><sub><b>Converter</b> — batch queue with real progress</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="screenshots/03-components.png" alt="Components" /><br /><sub><b>Components</b> — what works with and without FFmpeg / LibreOffice</sub></td>
    <td width="50%"><img src="screenshots/04-office-light.png" alt="Office documents, light theme" /><br /><sub><b>Office documents</b> — light theme</sub></td>
  </tr>
</table>

<sub>Screenshots are rendered from the real UI with sample data (`scripts/screenshots`); the Windows 11 Mica material only exists in the real window.</sub>

## Features

| | |
|---|---|
| 🖼️ **Image** | JPG · PNG · WebP · GIF · BMP · TIFF · ICO — resize, rotate, flip, quality |
| 🎬 **Video** | MP4 · MKV · MOV · AVI · WebM · WMV · FLV · MPEG · 3GP · GIF — H.264 / H.265 / VP9 / AV1, trim, compress |
| 🎵 **Audio** | MP3 · WAV · FLAC · AAC · M4A · OGG · OPUS · WMA · AIFF — bitrate, normalise, extract from video |
| 📄 **Office** | Word · Excel · PowerPoint ⇄ PDF, DOCX, ODT, XLSX, ODS, PPTX, ODP, CSV, HTML… |
| 🧾 **Data** | JSON · YAML · TOML · CSV · TSV · XML · XLSX |
| 🧰 **Utilities** | JSON formatter, Base64, URL/HTML encode, UUID, hashes, timestamps, colours, text tools, EXIF & file metadata, duplicate finder |
| ⚙️ **App** | Queue with cancel/retry · history & statistics (SQLite) · presets · English / Tiếng Việt · light / dark / Windows accent |

**Honest by design:** every result is verified before it is reported as done, progress is never faked, and unsupported formats are clearly marked as unsupported.

## Optional components

Images and data files work out of the box. Install the two free tools below from **Settings → Components** (one click) — or skip them.

| | Without it | With it |
|---|---|---|
| <img src="https://cdn.simpleicons.org/ffmpeg" width="18" /> **FFmpeg** (≈ 100 MB) | Video & Audio converters stay off | All video & audio formats, GIF, trim, extract audio |
| <img src="https://cdn.simpleicons.org/libreoffice" width="18" /> **LibreOffice** (≈ 350 MB) | Office converter stays off | Word / Excel / PowerPoint conversion and PDF export |
| **Both** | Image + Data + Utilities only | **Every converter unlocked** |

FFmpeg is downloaded only on request from gyan.dev (HTTPS, verified with the published SHA-256) into the app's own folder; LibreOffice is installed with `winget`. Already installed? They are detected automatically.

## Tech stack

<table>
  <tr>
    <td align="center" width="110"><img src="https://cdn.simpleicons.org/tauri" width="40" /><br /><sub>Tauri 2</sub></td>
    <td align="center" width="110"><img src="https://cdn.simpleicons.org/solid" width="40" /><br /><sub>Solid 2</sub></td>
    <td align="center" width="110"><img src="https://cdn.simpleicons.org/typescript" width="40" /><br /><sub>TypeScript</sub></td>
    <td align="center" width="110"><img src="https://cdn.simpleicons.org/rust/888888" width="40" /><br /><sub>Rust</sub></td>
    <td align="center" width="110"><img src="https://cdn.simpleicons.org/tailwindcss" width="40" /><br /><sub>Tailwind CSS 4</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="https://cdn.simpleicons.org/vite" width="40" /><br /><sub>Vite 8</sub></td>
    <td align="center"><img src="https://cdn.simpleicons.org/sqlite" width="40" /><br /><sub>SQLite</sub></td>
    <td align="center"><img src="https://cdn.simpleicons.org/ffmpeg" width="40" /><br /><sub>FFmpeg</sub></td>
    <td align="center"><img src="https://cdn.simpleicons.org/libreoffice" width="40" /><br /><sub>LibreOffice</sub></td>
    <td align="center"><img src="https://cdn.simpleicons.org/pnpm" width="40" /><br /><sub>pnpm</sub></td>
  </tr>
</table>

Rust crates: `tokio` · `rusqlite` · `image` · `calamine` · `rust_xlsxwriter` · `quick-xml` · `csv` · `serde` · `ureq`. UI icons: [Lucide](https://lucide.dev) · brand logos: [Simple Icons](https://simpleicons.org).

## Getting started

**Requirements:** Windows 10/11 (WebView2) · Node.js 20+ · [pnpm](https://pnpm.io) · Rust stable with the MSVC toolchain.

```powershell
pnpm install
pnpm tauri dev          # run in development
pnpm tauri build        # NSIS + MSI installers
```

The project is a member of a shared Cargo workspace (`members = ["*/src-tauri"]`) and reuses its `target` cache. Keep the npm `@tauri-apps/*` packages on the same minor version as the Rust `tauri` crates in your `Cargo.lock`.

| Command | Purpose |
|---|---|
| `pnpm typecheck` | strict TypeScript check |
| `pnpm test` | UI smoke tests (every page rendered with a mocked backend) |
| `cargo test -p fluent-converter` | backend tests with real files, FFmpeg and LibreOffice |
| `pnpm icons` | regenerate every icon asset from `assets/*.svg` |

## Project structure

```
fluent-converter/
├─ src/                    Solid 2 frontend (pages, components, stores, i18n, Fluent design tokens)
├─ src-tauri/
│  ├─ src/convert/         image · data · media (FFmpeg) · office (LibreOffice)
│  ├─ src/queue.rs         bounded-concurrency queue, cancellation, output verification
│  ├─ src/components.rs    optional components: detect / download / verify / install
│  ├─ src/db.rs            SQLite history, presets, statistics
│  ├─ src/formats.rs       single source of truth for supported formats
│  ├─ icons/               app icons (multi-size .ico, PNGs)
│  ├─ installer/           NSIS / WiX installer artwork
│  └─ tests/               integration tests
├─ assets/                 icon SVG sources (full / mid / small / glyph)
├─ store-assets/           Microsoft Store logos (scales, target sizes, unplated forms)
├─ screenshots/            README images
└─ scripts/                make-icons.py · fetch-ffmpeg.ps1 · screenshots harness
```

## Performance

- Lean release profile (`opt-level = "s"`, LTO, stripped, `panic = "abort"`), no router or state library, lazy-loaded pages (main JS ≈ 140 kB / 49 kB gzip).
- Window starts hidden and appears after the first painted frame — no white flash; page chunks are pre-warmed during idle time.
- Conversions run off the UI thread with a configurable concurrency limit (default 2), streaming I/O and throttled progress events.
- WebView2 background networking and component updates are disabled.

## Branding & icons

The icon follows Fluent 2 guidance (rounded tile, soft depth, centred glyph, consistent margin) and ships with hand-tuned art for small sizes: the `.ico` contains 16 · 20 · 24 · 32 · 40 · 48 · 64 · 96 · 128 · 256 px for Explorer views, taskbar, installer and uninstaller. `store-assets/` holds the Microsoft Store set (Square44/71/150/310, Wide310×150, StoreLogo, splash, listing logos, `targetsize` and `unplated` variants).

## Known limitations

- Office layout fidelity depends on LibreOffice; PDF is output-only; password-protected files fail with a clear error.
- Not supported yet: AVIF / HEIC / SVG / RAW images, archives, fonts, 3D models, video & audio merge/split, task pause.
- Animated GIF/WebP are converted from the first frame; spreadsheet dates export as Excel serial numbers.
- Mica needs Windows 11 (Windows 10 falls back to a plain background).

## Contributing

Contributions are welcome — see [CONTRIBUTING.md](CONTRIBUTING.md).

## License & credits

Released under the [MIT License](LICENSE) — free and open source.

- **Author:** [minhtrong67](https://github.com/minhtrong67)
- **AI support:** Claude Sonnet 5.5
- FFmpeg (GPL/LGPL) and LibreOffice (MPL) are separate projects with their own licences and are not distributed inside this repository.
