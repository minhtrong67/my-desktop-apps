<div align="center">

<img src="src-tauri/icons/icon.png" width="120" alt="Fluent Note logo">

# Fluent Note

**A fast, tabbed notepad for Windows, designed with Microsoft Fluent.**

[![Windows](https://img.shields.io/badge/Windows-10%20%7C%2011-0078D4?logo=windows&logoColor=white)](#install)
[![Open source](https://img.shields.io/badge/open%20source-100%25-2EA44F?logo=opensourceinitiative&logoColor=white)](LICENSE)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)
[![Made with Tauri](https://img.shields.io/badge/Tauri-2-24C8DB?logo=tauri&logoColor=white)](https://tauri.app)

English · [Tiếng Việt](README.vi.md)

<img src="screenshots/editor-light.png" width="860" alt="Fluent Note with the Mica material">

</div>

## Highlights

|  |  |
| --- | --- |
| 🪟 **Native look** | Fluent 2 controls, system font, Mica, Mica Alt, Acrylic and Smoke backgrounds. |
| ✍️ **Made for writing** | Tabs, find & replace (regex), line numbers, word wrap, focus mode, zoom. |
| 📂 **Opens what you throw at it** | 60+ text formats: `.txt` `.md` `.json` `.csv` `.log` `.yaml` `.xml` `.py` `.js` `.html` and more. |
| 🛟 **Safe by default** | Autosave, unsaved text restored after a restart, detects outside changes. |
| 🎨 **Yours to tune** | English and Vietnamese, light / dark / system, 17 accent colors or match Windows automatically. |
| ⚡ **Light and quick** | Small Rust core, system font only, no bundled web fonts. |

## Screenshots

| Light (Mica) | Dark (Acrylic) |
| :---: | :---: |
| <img src="screenshots/editor-light.png" alt="Light theme"> | <img src="screenshots/editor-dark.png" alt="Dark theme"> |
| **Appearance** | **Window effects** |
| <img src="screenshots/settings-appearance.png" alt="Appearance settings"> | <img src="screenshots/settings-effects.png" alt="Window effect picker"> |

<sub>Screenshots are rendered in a browser over a sample wallpaper to show the materials; on Windows the real Mica, Acrylic and Smoke come from the system.</sub>

## Window effects

| Effect | Look | Notes |
| --- | --- | --- |
| **Mica** (default) | Soft tint from your wallpaper. | Light on resources. Windows 11. |
| **Mica Alt** | Deeper tint that sets the title bar apart. | Windows 11 22H2+. |
| **Acrylic** | Frosted glass that blurs what is behind it. | Uses more resources. |
| **Smoke** | Dark translucent layer, in light or dark mode. | Always uses the dark palette. |

Where a material is not available, the window falls back to a solid background.

## Features

| | |
| --- | --- |
| **Tabs** | Top or side layout, drag to reorder, pin tabs, right-click menu. |
| **Editing** | Find & replace with regex, go to line, duplicate / delete line, insert time & date, spell check. |
| **Files** | Encoding detection (UTF-8, UTF-16, Windows code pages), CRLF / LF, drag & drop, recent files. Binary files and files over 200 MB are refused with a clear message. |
| **Sessions** | Open tabs and unsaved drafts are restored on launch. |
| **Window** | Remembers size and position, or always opens maximized. Built-in title bar. |
| **Settings** | Language, theme, accent color (automatic by default), text size, window effect. Searchable, with export and import. `Ctrl+,` |
| **Command palette** | Every command in one place: `Ctrl+Shift+P`. |

## Keyboard shortcuts

| Action | Shortcut | Action | Shortcut |
| --- | --- | --- | --- |
| New tab | `Ctrl+N` | Find / Replace | `Ctrl+F` / `Ctrl+H` |
| Open | `Ctrl+O` | Find next / previous | `F3` / `Shift+F3` |
| Save / Save as | `Ctrl+S` / `Ctrl+Shift+S` | Go to line | `Ctrl+G` |
| Close tab | `Ctrl+W` | Duplicate / delete line | `Ctrl+Shift+D` / `Ctrl+Shift+K` |
| Next / previous tab | `Ctrl+Tab` / `Ctrl+Shift+Tab` | Word wrap | `Alt+Z` |
| Command palette | `Ctrl+Shift+P` | Zoom in / out / reset | `Ctrl++` / `Ctrl+-` / `Ctrl+0` |
| Settings | `Ctrl+,` | Focus mode / Full screen | `Ctrl+Shift+Enter` / `F11` |

## Install

1. [Build the installer](#build) or take it from your releases page.
2. Run **Fluent Note_x.y.z_x64-setup.exe**.

Needs Windows 10 or 11 (64-bit) and the WebView2 runtime (already part of Windows 11).
To publish on the Microsoft Store, see [docs/MSIX.md](docs/MSIX.md).

## Build

Requirements: [Node.js 20+](https://nodejs.org), [pnpm](https://pnpm.io), [Rust](https://rustup.rs) and the [Tauri prerequisites for Windows](https://tauri.app/start/prerequisites/).

```bash
pnpm install        # install dependencies
pnpm dev            # run the desktop app with hot reload
pnpm build          # create the installers in target/release/bundle
```

Other scripts: `pnpm web:dev` (UI only, in a browser) and `pnpm icons` (regenerate icons, MSIX assets and file associations; needs Python + Pillow).

## Tech stack

<p>
  <a href="https://tauri.app"><img src="https://skillicons.dev/icons?i=tauri" height="48" alt="Tauri"></a>
  <a href="https://www.rust-lang.org"><img src="https://skillicons.dev/icons?i=rust" height="48" alt="Rust"></a>
  <a href="https://react.dev"><img src="https://skillicons.dev/icons?i=react" height="48" alt="React"></a>
  <a href="https://www.typescriptlang.org"><img src="https://skillicons.dev/icons?i=ts" height="48" alt="TypeScript"></a>
  <a href="https://vite.dev"><img src="https://skillicons.dev/icons?i=vite" height="48" alt="Vite"></a>
  <a href="https://tailwindcss.com"><img src="https://skillicons.dev/icons?i=tailwind" height="48" alt="Tailwind CSS"></a>
  <a href="https://pnpm.io"><img src="https://skillicons.dev/icons?i=pnpm" height="48" alt="pnpm"></a>
  <a href="https://www.python.org"><img src="https://skillicons.dev/icons?i=python" height="48" alt="Python"></a>
</p>

Also: [Zustand](https://zustand-demo.pmnd.rs) for state and [Fluent System Icons](https://github.com/microsoft/fluentui-system-icons).

## Project structure

```text
fluent-note
├─ app/                React frontend
│  └─ src/
│     ├─ components/   Editor, tabs, settings, dialogs, UI primitives
│     ├─ lib/          Theme, window effects, commands, i18n, session
│     └─ store/        Settings, documents and UI state
├─ src-tauri/          Rust core: files, encodings, window effects, session
│  └─ icons/           App, file-type, installer and MSIX icons
├─ tools/              Icon and file-association generator
├─ docs/               MSIX / Microsoft Store guide
└─ screenshots/
```

## Good to know

- **Where data lives** – settings are kept by the web view; window size, open tabs and drafts are saved as files in the app data folder.
- **Acrylic can feel heavy** on some PCs while dragging the window. Use Mica if you notice it.

## Open source

Fluent Note is free and **100% open source** under the MIT license. Issues and pull requests are welcome.

## Credits

Created by [**minhtrong67**](https://github.com/minhtrong67) with AI support from **Claude Sonnet 5.5**.
Source code: [minhtrong67/my-tauri-apps](https://github.com/minhtrong67/my-tauri-apps).

## License

[MIT](LICENSE) © 2026 minhtrong67
