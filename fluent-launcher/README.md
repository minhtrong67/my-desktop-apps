<div align="center">

<img src="src-tauri/icons/128x128.png" alt="Fluent Launcher" width="96" height="96"/>

# Fluent Launcher

**A fast, keyboard-first launcher for Windows, built in Microsoft Fluent Design.**<br/>
Press <kbd>Alt</kbd> + <kbd>Space</kbd> and find apps, files, commands and more.

![Windows](https://img.shields.io/badge/Windows-10%20%7C%2011-0078D4?logo=windows11&logoColor=white)
![Tauri](https://img.shields.io/badge/Tauri-2-24C8D8?logo=tauri&logoColor=white)
![Rust](https://img.shields.io/badge/Rust-backend-000000?logo=rust&logoColor=white)
![React](https://img.shields.io/badge/React-19-149ECA?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)

[Features](#-features) · [Shortcuts](#-shortcuts) · [Getting started](#-getting-started) · [Tech stack](#-tech-stack) · [Credits](#-credits)

</div>

<br/>

<table>
  <tr>
    <td><img src="screenshots/01-home.png" alt="Home"/></td>
    <td><img src="screenshots/02-results.png" alt="Search results"/></td>
  </tr>
  <tr>
    <td><img src="screenshots/03-light-theme.png" alt="Light theme"/></td>
    <td><img src="screenshots/04-settings.png" alt="Settings"/></td>
  </tr>
</table>

## ✨ Features

| | Feature | What it does |
|---|---|---|
| 🚀 | **Apps** | Finds Start Menu apps and ranks them by how often you open them. |
| 📁 | **Files and folders** | Searches all drives from a local index. Shows size and date, filters by extension. |
| 🧮 | **Calculator** | Type `= 12*(3+4)` and copy the result. |
| 🌐 | **Web search** | Google, Bing, DuckDuckGo, YouTube, plus your own providers. |
| 🔖 | **Bookmarks** | Chrome, Edge, Brave and Cốc Cốc. |
| ⚙️ | **Windows tools** | Settings pages, Task Manager, Services, Registry Editor and more. |
| ⏻ | **System commands** | Lock, sleep, sign out, restart, shut down (with confirmation). |
| 📋 | **Clipboard history** | The last 50 text items. |
| ⌨️ | **Shell** | Run CMD and PowerShell commands. |
| 🕘 | **Recent items** | Your last opened apps, files and folders. |

### 🎨 Design and customization

- **Window materials:** Mica, Mica Alt, Acrylic, frosted glass, liquid glass, or solid.
- **Themes:** light, dark, or system. 24 accent colors, or follow the Windows accent color.
- **Layout:** width, height, corner radius, row density, clock and date formats.
- **Fonts:** pick any font installed on your PC.
- **Motion:** four open animations with adjustable speed. Respects reduced motion.
- **Languages:** English, Vietnamese, or follow the system.
- **Window:** drag it anywhere, or always open it at the screen center.

## ⌨️ Shortcuts

| Key | Action |
|---|---|
| <kbd>Alt</kbd> + <kbd>Space</kbd> | Show or hide (changeable in Settings) |
| <kbd>↑</kbd> <kbd>↓</kbd> / <kbd>Enter</kbd> | Select / open |
| <kbd>Alt</kbd> + <kbd>1</kbd>…<kbd>9</kbd> | Open a result directly |
| <kbd>Ctrl</kbd> + <kbd>Enter</kbd> | Open the containing folder |
| <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>Enter</kbd> | Run as administrator |
| <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>C</kbd> | Copy path |
| <kbd>Ctrl</kbd> + <kbd>,</kbd> | Settings |
| <kbd>Esc</kbd> | Clear, go back, or close |

**Search prefixes**

| Prefix | Example | Result |
|---|---|---|
| `f ` / `file:` / `folder:` | `f report` | Files or folders only |
| `in:` | `in: invoice` | Search inside text files |
| `.ext` | `.pdf report` | Filter files by extension |
| `app` / `set` / `sys` / `bm` | `set display` | Apps, settings, system, bookmarks |
| `g` `b` `ddg` `yt` | `g tauri` | Web search |
| `cb` | `cb token` | Clipboard history |
| `=` | `= 2^10` | Calculator |
| `>` / `ps` | `> ipconfig` | CMD / PowerShell |

## 🚀 Getting started

**Requirements:** Windows 10/11, [Node.js](https://nodejs.org) 20+, [pnpm](https://pnpm.io), [Rust](https://rustup.rs) and the WebView2 runtime.

```bash
pnpm install
pnpm tauri dev      # run in development
pnpm tauri build    # build the installer (NSIS)
```

The installer is created in `target/release/bundle/nsis`. This project is a member of a Cargo workspace, so build output goes to the shared `target` folder.

## 🧰 Tech stack

<p>
  <img src="https://skillicons.dev/icons?i=tauri,rust,react,ts,vite,tailwind,pnpm&theme=dark" alt="Tauri, Rust, React, TypeScript, Vite, Tailwind CSS, pnpm"/>
  &nbsp;
  <img src="https://img.shields.io/badge/Lucide-icons-F56565?logo=lucide&logoColor=white" alt="Lucide"/>
</p>

| Layer | Used for |
|---|---|
| **Rust + Tauri 2** | Window, tray, hotkey, file index, system integration |
| **React + TypeScript** | Interface and search logic |
| **Vite + Tailwind CSS 4** | Build and styling |
| **Lucide** | Icons (Windows shell icons for apps and files) |

## 🗂 Project structure

```text
fluent-launcher/
├─ src/              React app (UI, search, settings, translations)
├─ src-tauri/        Rust backend (index, hotkey, tray, icons)
│  └─ icons/         App and installer icons
└─ screenshots/      README images
```

## 🔒 Privacy and performance

- Everything runs locally. No account, cloud, telemetry or AI service.
- The file index is a plain file in your app data folder, rebuilt in the background.
- When hidden, the app trims its memory use to stay light.

## 💬 Credits

- **Author:** [minhtrong67](https://github.com/minhtrong67)
- **AI assistant:** Claude Sonnet 5.5
