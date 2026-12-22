<div align="center">

# 🚀 My Tauri Apps

**A monorepo of lightweight desktop apps built with Tauri 2, Rust and React, styled with Material Design 3 and Fluent Design.**

[![Tauri 2](https://img.shields.io/badge/Tauri-2.x-24C8DB?logo=tauri&logoColor=white)](https://tauri.app)
[![Rust](https://img.shields.io/badge/Rust-1.77%2B-DEA584?logo=rust&logoColor=white)](https://www.rust-lang.org)
[![React](https://img.shields.io/badge/React-TypeScript-61DAFB?logo=react&logoColor=black)](https://react.dev)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-v4-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com)
[![Platform](https://img.shields.io/badge/Platform-Windows%2010%20%7C%2011-0078D4?logo=windows&logoColor=white)](https://github.com/minhtrong67/my-desktop-apps/releases)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](./LICENSE)
[![Download on MEGA](https://img.shields.io/badge/Download-Installers%20on%20MEGA-D9272E?logo=mega&logoColor=white)](https://mega.nz/folder/gQhygbSR#U1sZ5eMceyMRiswi_D58-A)

[Website](https://minhtrong67.github.io/my-tauri-apps/) •
[Apps](#-apps) •
[Architecture](#-architecture) •
[Getting Started](#%EF%B8%8F-getting-started) •
[Download](#-download) •
[Tiếng Việt](#-tiếng-việt)

</div>

---

## 🌟 Overview

**My Tauri Apps** is a collection of small, fast desktop applications. Each app is a separate [Tauri 2](https://tauri.app) project with a Rust backend and a web frontend rendered by the system **WebView2**, so installers are small and memory use stays low compared with Electron-based apps.

The apps come in two design families:

- 🎨 **Material** apps follow [Material Design 3](https://m3.material.io/) with dynamic color and light/dark themes.
- 🪟 **Fluent** apps follow Windows Fluent Design for a native Windows 11 look.

### Highlights

- ⚡ **Lightweight**: Rust backend, system WebView, size-optimized release builds.
- 🧩 **Single-purpose apps**: calculator, notes, file explorer, document and data editors, media players and more.
- 🌐 **Bilingual**: most apps support English and Vietnamese.
- 📦 **One workspace**: all apps share one Cargo workspace and one build cache.

---

## 📱 Apps

| App | Description |
| --- | --- |
| [`claude-reporter`](./claude-reporter) | Track Claude usage limits across Chrome profiles. |
| [`code-image`](./code-image) | Turn your code into beautiful images |
| [`custom-folder-icon`](./custom-folder-icon) | Change folder icons and colors on Windows 11 and 10 |
| [`expressive-file`](./expressive-file) | Expressive File - a simple, fast file manager with Material 3 Expressive, built with Tauri. |
| [`fluent-battery`](./fluent-battery) | Laptop battery health monitor |
| [`fluent-capture`](./fluent-capture) | Fluent Capture - fast screenshot and screen recording utility for Windows 11 |
| [`fluent-cleaner`](./fluent-cleaner) | Disk analyzer, local file search and cleanup for Windows |
| [`fluent-converter`](./fluent-converter) | Fluent Converter - offline-first file converter |
| [`fluent-cover`](./fluent-cover) | Instant screen privacy for Windows |
| [`fluent-csv`](./fluent-csv) | Fluent CSV |
| [`fluent-drop`](./fluent-drop) | Fluent Drop - a shelf for files, links and text |
| [`fluent-edits`](./fluent-edits) | A simple video editor with a Microsoft Fluent Design interface. |
| [`fluent-file`](./fluent-file) | Fluent File - a simple, fast file manager with Microsoft Fluent Design, built with Tauri. |
| [`fluent-json`](./fluent-json) | Fluent JSON - a full-featured JSON editor and toolbox built with Tauri and Microsoft Fluent Design |
| [`fluent-launcher`](./fluent-launcher) | - |
| [`fluent-md`](./fluent-md) | Fluent Design Markdown editor and viewer |
| [`fluent-media`](./fluent-media) | Fluent Media - Fluent Design video player for Windows |
| [`fluent-mp3-downloader`](./fluent-mp3-downloader) | Fluent MP3 Downloader - download MP3 from YouTube, TikTok and Spotify (Microsoft Fluent Design) |
| [`fluent-music`](./fluent-music) | Fluent Music - Fluent Design music player for Windows |
| [`fluent-note`](./fluent-note) | Fluent Note - a fast, tabbed notepad in Microsoft Fluent Design, built with Tauri. |
| [`fluent-photos`](./fluent-photos) | Fluent Photos |
| [`fluent-port`](./fluent-port) | Windows port monitor with Microsoft Fluent Design |
| [`fluent-recorder`](./fluent-recorder) | Fluent Recorder - a simple screen recorder for Windows 10 and 11 |
| [`fluent-switcher`](./fluent-switcher) | Switch your wallpaper automatically with Windows light and dark mode |
| [`m3e-theme-builder`](./m3e-theme-builder) | Design, preview and export Material Design 3 color themes. |
| [`material-calculator`](./material-calculator) | A fast, full-featured Material 3 Expressive calculator built with Tauri 2 |
| [`material-calendar`](./material-calendar) | Material Calendar — a Material 3 Expressive desktop calendar built with Tauri 2 |
| [`material-docx`](./material-docx) | A Word-style word processor with Material Design 3 Expressive and real .docx support. |
| [`material-music`](./material-music) | Material Music - offline music player (Material 3 Expressive) |
| [`material-pdf`](./material-pdf) | Material PDF - a fast, beautiful PDF reader and editor |
| [`material-screenshot`](./material-screenshot) | Material Screenshot |
| [`material-weather`](./material-weather) | A fast, beautiful Material 3 Expressive weather app built with Tauri 2. |
| [`material-xlsx`](./material-xlsx) | Material Xlsx - a simple, modern spreadsheet editor for .xlsx files |
| [`site-launcher`](./site-launcher) | Open browser profiles with the websites you choose, in one click |

---

## ⚡ Architecture

All apps are members of one **Cargo workspace** defined in the root [`Cargo.toml`](./Cargo.toml):

```toml
[workspace]
resolver = "2"
members = ["*/src-tauri"]

[profile.dev]
debug = 0

[profile.release]
opt-level = "s"       # optimize for size
lto = true            # link-time optimization
codegen-units = 1     # better LTO results
strip = true          # strip debug symbols
panic = "abort"       # remove unwinding overhead
```

### Why a workspace?

A separate `target/` folder per Tauri app can take several GB each. With a workspace:

- **Shared build cache**: every app compiles into one root `target/` folder.
- **Dependency reuse**: common crates such as `tauri`, `serde` and `tokio` are built once.
- **Consistent release profile**: every app gets the same size and performance settings.

### Project layout

```text
my-tauri-apps/
├── Cargo.toml              # workspace configuration
├── Cargo.lock              # shared lockfile
├── index.html              # project website
├── <app-name>/
│   ├── package.json
│   ├── src/                # frontend (React / TypeScript or vanilla JS)
│   └── src-tauri/          # Rust backend and Tauri config
│       └── Cargo.toml
└── ...
```

---

## 🛠️ Getting Started

### Prerequisites

- **Node.js** 18 or newer (20+ recommended)
- **Rust** 1.77 or newer ([rustup.rs](https://rustup.rs))
- **Visual Studio C++ Build Tools** on Windows
- **WebView2** (included in Windows 10/11)

### Clone

```bash
git clone https://github.com/minhtrong67/my-desktop-apps.git
cd my-desktop-apps
```

### Run an app in development

```bash
cd material-calculator   # any app folder
npm install
npm run tauri dev
```

### Build an installer

```bash
cd material-calculator
npm run tauri build
```

Installers are written to `target/release/bundle/` (`nsis/` for `.exe`, `msi/` for `.msi`).

---

## 📥 Download

Prebuilt Windows installers for all apps are available on MEGA:

<div align="center">

[![Download from MEGA](https://img.shields.io/badge/⬇%20Download%20all%20apps-MEGA-D9272E?style=for-the-badge&logo=mega&logoColor=white)](https://mega.nz/folder/gQhygbSR#U1sZ5eMceyMRiswi_D58-A)

</div>

**How to install**

1. Open the MEGA folder above and download the installer of the app you want.
2. Run the installer (`.exe` or `.msi`).
3. If Windows SmartScreen shows a warning, click **More info → Run anyway**. The installers are not code-signed.

Installers may also be published on the [Releases](https://github.com/minhtrong67/my-desktop-apps/releases) page.

---

## 🇻🇳 Tiếng Việt

**My Tauri Apps** là bộ sưu tập ứng dụng desktop gọn nhẹ viết bằng **Tauri 2**, **Rust** và **React**, thiết kế theo **Material Design 3** và **Fluent Design**.

- 🚀 Tiết kiệm RAM và dung lượng hơn so với ứng dụng Electron.
- 🧩 Mỗi ứng dụng làm tốt một việc: máy tính, ghi chú, quản lý tệp, soạn thảo văn bản/bảng tính/CSV, trình phát nhạc và video, chỉnh sửa ảnh, v.v.
- 🌐 Hỗ trợ song ngữ Anh - Việt ở đa số ứng dụng.
- ⚡ Toàn bộ dự án dùng chung một **Cargo Workspace**, chia sẻ bộ nhớ đệm biên dịch và tiết kiệm hàng chục GB ổ cứng.

Tải bản cài đặt Windows (`.exe`) của toàn bộ ứng dụng tại [MEGA](https://mega.nz/folder/gQhygbSR#U1sZ5eMceyMRiswi_D58-A).

---

## 🤝 Contributing

Issues and pull requests are welcome.

1. Fork the repository
2. Create a branch: `git checkout -b feature/my-feature`
3. Commit: `git commit -m "feat: add my feature"`
4. Push: `git push origin feature/my-feature`
5. Open a Pull Request

## 📜 License & Credits

- **Author**: [minhtrong67](https://github.com/minhtrong67)
- **AI assistance**: built with the help of Claude (Anthropic)
- **License**: [MIT](./LICENSE)

<div align="center">

Built with ❤️ using Tauri 2, Rust and React

</div>
