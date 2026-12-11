<div align="center">

<img src="assets/app-icon.svg" width="112" alt="Fluent MD logo">

# Fluent MD

**A fast Markdown editor and viewer for Windows, built with Fluent Design.**

![Version](https://img.shields.io/badge/version-1.1.0-0078D4)
![Windows](https://img.shields.io/badge/Windows-10%20%7C%2011-0078D4)
[![Open source](https://img.shields.io/badge/open%20source-100%25-2E7D32)](#license)
[![License: MIT](https://img.shields.io/badge/license-MIT-2E7D32)](LICENSE)

[Features](#-features) · [Screenshots](#-screenshots) · [Tech stack](#-tech-stack) · [Build](#-build-from-source) · [License](#license)

</div>

## 📸 Screenshots

| Split view | Dark theme and find |
| :---: | :---: |
| ![Editor and live preview side by side](screenshots/image01.png) | ![Dark theme with the find bar](screenshots/image02.png) |
| **Settings** | **Vietnamese and command palette** |
| ![Accent colors and window effects](screenshots/image03.png) | ![Command palette in Vietnamese](screenshots/image04.png) |

<sub>Captured from the web build, so window effects are not shown.</sub>

## ✨ Features

| | |
| --- | --- |
| ✍️ **Write** | Tabs, split view, formatting toolbar, templates, image paste, find and replace |
| 👀 **Read** | GitHub-style preview, code highlighting, task lists, outline |
| 📤 **Share** | Export to HTML, print or save as PDF |
| 🛟 **Stay safe** | Autosave, session restore, atomic saves, change detection |
| 🎨 **Personalize** | Light, dark or system theme · 48 Windows accent colors with Auto · 3 text sizes |
| 🪟 **Window effects** | Mica (default), Mica Alt, Acrylic, Smoke |
| 🌐 **Languages** | English, Tiếng Việt, or follow the system |
| 🔒 **Private** | Your files stay on your computer; only remote images in a document use the network |

## 🧰 Tech stack

<p align="center">
  <img src="https://skillicons.dev/icons?i=tauri,rust,react,ts,vite,tailwind,pnpm" alt="Tauri, Rust, React, TypeScript, Vite, Tailwind CSS, pnpm">
</p>

| Layer | Tools |
| --- | --- |
| Desktop shell | Tauri 2, Rust |
| Interface | React 19, TypeScript, Tailwind CSS 4, Zustand, Fluent System Icons |
| Editor and Markdown | CodeMirror 6, marked, DOMPurify, highlight.js |

## 🚀 Build from source

You need [Node.js](https://nodejs.org) 20+, [pnpm](https://pnpm.io), [Rust](https://rustup.rs) and the [Tauri prerequisites](https://tauri.app/start/prerequisites/).

```bash
pnpm install   # install dependencies
pnpm dev       # run with hot reload
pnpm build     # create the installer
```

The installer is written to `target/release/bundle/nsis/` in the Cargo workspace root.

### MSIX package (Microsoft Store)

Needs the Windows SDK. Fill `msix/identity.json` with the values from Partner Center first.

```powershell
# local test (signed with a test certificate, created on first run)
.\msix\build-msix.ps1 -Version 4.1.1.0 -SkipBuild -Pfx .\msix\test-cert.pfx -PfxPassword test1234
Add-AppxPackage .\msix\out\FluentMD_4.1.1.0_x64.msix

# uninstall
Get-AppxPackage minhtrong67.FluentMD | Remove-AppxPackage

# unsigned package to upload to the Store
.\msix\build-msix.ps1 -Version 4.1.1.0 -SkipBuild
```

## 📁 Project structure

```text
fluent-md/
├── app/          Interface (React)
├── src-tauri/    Rust backend, config and app icons
├── assets/       Icon sources
├── msix/         MSIX build script, manifest and assets
├── store/        Microsoft Store images
├── screenshots/
└── tools/icons/  Icon generator: node tools/icons/make-icons.mjs
```

## 👤 Credits

| Author | AI support |
| :---: | :---: |
| **minhtrong67** | **Claude Sonnet 5.5** (Anthropic) |

## License

Fluent MD is **fully open source** under the [MIT License](LICENSE). You can use, change and share it.
Source: <https://github.com/minhtrong67/my-tauri-apps>
