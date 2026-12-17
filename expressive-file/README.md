<div align="center">

<img src="assets/icon-512.png" alt="Expressive File logo" width="112">

# Expressive File

**A fast, simple file manager for Windows, in Material 3 Expressive.**

<img src="assets/banner.svg" alt="Expressive File" width="100%">

[![Get it from Microsoft Store](https://img.shields.io/badge/Microsoft%20Store-Get%20it-6750A4?style=for-the-badge&logo=microsoftstore&logoColor=white)](https://apps.microsoft.com/detail/9MXJT3LSR34W)
[![Source](https://img.shields.io/badge/Open%20source-GitHub-2EA043?style=for-the-badge&logo=github&logoColor=white)](https://github.com/minhtrong67)

![Version](https://img.shields.io/badge/version-1.3.0-6750A4)
![Platform](https://img.shields.io/badge/Windows-10%20%7C%2011-6750A4?logo=windows&logoColor=white)
![Open source](https://img.shields.io/badge/open%20source-MIT-2EA043)
![Open source](https://img.shields.io/badge/open%20source-100%25-2EA043)

[Features](#features) · [Screenshots](#screenshots) · [Install](#install) · [Build](#build-from-source) · [Contribute](CONTRIBUTING.md)

</div>

---

Expressive File is a **free and fully open source** file manager for Windows. It keeps what you use in File Explorer every day and adds what Explorer lacks, in a small native app built with Tauri.

## Tech stack

<div align="center">

<img src="https://skillicons.dev/icons?i=tauri,rust,react,ts,vite,tailwind,pnpm,windows&perline=8" alt="Tauri, Rust, React, TypeScript, Vite, Tailwind CSS, pnpm, Windows">

| Layer | Tools |
| :---: | :---: |
| **Shell** | Tauri 2 · Rust · WebView2 |
| **UI** | React 18 · TypeScript · Tailwind CSS 4 · Zustand |
| **Build** | Vite · pnpm · MSIX (Microsoft Store) |

</div>

## At a glance

| | | |
| :---: | :---: | :---: |
| 🗂️<br>**Tabs and dual pane**<br>Several folders at once | ⚡<br>**Fast**<br>100,000 files stay smooth | ⌘<br>**Command palette**<br>`Ctrl+K` finds anything |
| 🪟<br>**Frosted glass, Material You**<br>Android 17 style glass, dynamic colour | 🗑️<br>**Own Recycle Bin**<br>Restore, delete, empty | 📦<br>**Archives**<br>ZIP / RAR, extract many |
| 🖱️<br>**Drag out to any app**<br>Chrome, Drive, chat apps | 🏷️<br>**Tags and folder icons**<br>Colour tags, custom looks | 🔍<br>**Quick look**<br>Images, video, PDF, code |

## Screenshots

| Home | Details view |
| :---: | :---: |
| ![Home](screenshots/image01.png) | ![Details](screenshots/image02.png) |
| **Dual pane (dark)** | **Settings: background effect** |
| ![Dual pane](screenshots/image03.png) | ![Settings](screenshots/image04.png) |

## Features

- **Drop Dock** (Ctrl+Shift+D, can be switched off in Settings): a temporary shelf. Drop files or folders on it, browse elsewhere, then drag them out into the folder you want (move, Ctrl to copy), or use *Move all here* / *Copy all here*.
- **Built-in viewer** (off by default, switch in Settings): Enter or double-click opens pictures and videos in the app. Pictures can be rotated, flipped, cropped and tuned (brightness, contrast, saturation, filters) and saved over the original or as a copy. Video has a full Material player (seek, volume, speed, loop, full screen).
- **Context menu your way**: switch on the entries that your installed programs added to Explorer's menu (no paths to type), pick which shell *Open in PowerShell* uses (Windows Terminal, PowerShell 7, Windows PowerShell, ...), or use the real Windows context menu instead of the app's.
- **Settings search** and a **Shortcuts** page that lists every keyboard shortcut.
- **Fonts**: Google Sans Flex (the Material 3 Expressive standard), Roboto Flex, Roboto, Inter, Noto Sans, or the system font with one switch.
- **Material Symbols everywhere**, including file and folder icons; folders can get a colour and a Material Symbol.

<details open>
<summary><b>Browse</b></summary>

- Tabs, breadcrumbs, folder tree, history, resizable sidebar, reorderable Quick access
- Details, small, medium and large icon views, grouping, filters, view memory per folder
- Columns like Explorer: date modified / created / accessed, type, size, extension, attributes, tags, picture dimensions, folder. **Drag a column header to reorder it**
- Thumbnails of the whole picture, real icons for programs and shortcuts, folder previews
- This PC shows drive capacity as a bar, line, ring, gauge, blocks or tiles
- Home: live clock, quick access, frequent folders and recent files. Items that no longer exist disappear by themselves

</details>

<details>
<summary><b>Work with files</b></summary>

- Copy, move, rename, delete with a real progress bar and percentage, cancel, and a conflict dialog (replace, skip, keep both)
- Replacing is fast and safe: the old item is set aside and only deleted when the new one is in place
- Drag files **out of the window** into other programs, with an Explorer-style translucent preview
- ZIP / RAR compress and extract; select several archives and extract them together
- Batch rename with live preview and random rename patterns
- Colour tags, pinned folders, per-folder icon and colour (3,000+ logos and emoji)
- **Open with**: the programs that fit the file (like Explorer), your own programs, and "Choose another app"

</details>

<details>
<summary><b>Find things</b></summary>

- `Ctrl+K` palette: accent-insensitive, any word order, includes hidden items and sub-folders
- Filter as you type, recursive search, advanced search with regex, type, size and date

</details>

<details>
<summary><b>Make it yours</b></summary>

- Light, dark or system theme, Windows accent colour that follows the system (or your own)
- One switch for **frosted glass** (Android 17 style): translucent, blurred surfaces tinted with your own wallpaper colours, which also seed the Material You palette; off gives the plain Material 3 Expressive look
- Material You colours from one seed colour (or your Windows accent), with five palette styles: Tonal Spot, Vibrant, Expressive, Neutral, Fidelity
- Ten readable fonts including bundled Inter and Roboto; solid, outline or thin icons
- English and Tiếng Việt, or follow Windows
- Editable context menu with your own commands; keyboard shortcut list in Settings
- Optional default file manager for folders and drives (reversible; installer version only), tray mode, global shortcut `Ctrl+Alt+E`

</details>

## Keyboard shortcuts

| Action | Shortcut | Action | Shortcut |
| --- | --- | --- | --- |
| Command palette | `Ctrl+K` | Settings | `Ctrl+,` |
| New tab / close tab | `Ctrl+T` / `Ctrl+W` | New window | `Ctrl+N` |
| Address bar | `Ctrl+L` | Search / advanced search | `Ctrl+F` / `Ctrl+Shift+F` |
| New folder | `Ctrl+Shift+N` | Rename | `F2` |
| Copy / cut / paste | `Ctrl+C` / `X` / `V` | Delete / delete permanently | `Del` / `Shift+Del` |
| Undo | `Ctrl+Z` | Copy path | `Ctrl+Shift+C` |
| Back / forward / up | `Alt+←` / `→` / `↑` | Properties | `Alt+Enter` |
| Quick look | `Space` | Details pane | `Alt+P` |
| Dual pane | `F9` | Refresh | `F5` |
| Details / icon view | `Ctrl+1` / `Ctrl+2` | Terminal here | `Ctrl+Alt+T` |

The full list is in **Settings → General → Keyboard shortcuts**.

## Install

**Microsoft Store (recommended):** [Expressive File: File Manager](https://apps.microsoft.com/detail/9MXJT3LSR34W).

**Installer:**

1. Get the installer from the author's [GitHub profile](https://github.com/minhtrong67).
2. Run `Expressive-File-Setup.exe` (per user, no administrator rights).
3. If SmartScreen warns about an unsigned app: **More info → Run anyway**.

Requires Windows 10 or 11 (64-bit) with WebView2 (included in Windows 11). The frosted blur works best on Windows 11.

## Build from source

```bash
# get the source code from the author's GitHub profile: https://github.com/minhtrong67
cd expressive-file
pnpm install
pnpm dev              # desktop app with hot reload
pnpm build            # installer in target/release/bundle/nsis
```

Microsoft Store package (MSIX): see [msix/README.md](msix/README.md).

Prerequisites: [Node.js 20+](https://nodejs.org), [pnpm](https://pnpm.io), [Rust](https://rustup.rs) and the [Tauri prerequisites for Windows](https://tauri.app/start/prerequisites/).

| Command | What it does |
| --- | --- |
| `pnpm web:dev` | UI only in a browser, with an in-memory demo file system |
| `pnpm icons` | Regenerate app, installer, uninstaller and Microsoft Store icons |
| `pnpm clean` / `pnpm clean:deep` | Remove build output, caches and junk (`:deep` also node_modules and `target`) |
| `pnpm unused` | Report unused files, exports and dependencies |

The Tauri JS API and the Rust crate must be on the same minor version (both are pinned to 2.12).

## How it works

```mermaid
flowchart LR
  UI["React + TypeScript UI<br/>list, tabs, dialogs"] -- "invoke / events" --> Core["Tauri core (Rust)"]
  Core --> FS[("File system<br/>list, copy, move, watch")]
  Core --> Shell["Windows shell<br/>icons, thumbnails, Recycle Bin"]
  Core --> Reg["Registry<br/>accent, open-with, default file manager"]
```

```
expressive-file/
├─ src/            React app: components, store (Zustand), hooks, lib, i18n
├─ src-tauri/      Rust backend, capabilities, app / installer / Store icons
├─ msix/           Microsoft Store (MSIX) packaging script and manifest
├─ store-logos/    Store listing images (poster, box art, tile icons)
├─ tools/          icon, glyph and preset generators
├─ scripts/        clean and portable build helpers
├─ assets/         banner and web assets
└─ screenshots/    images used in this README
```

## Open source

**Expressive File is open source.** It is released under the [MIT License](LICENSE): use it, change it, share it. The source code and the author's other projects are on GitHub: **[github.com/minhtrong67](https://github.com/minhtrong67)**. Contributions of every size are welcome, from a translation to a bug fix. Read [CONTRIBUTING.md](CONTRIBUTING.md) to get started.

## Credits

Designed and developed by **minhtrong67**, built with **Claude Sonnet 5.5** (Anthropic). Icons: [Material Symbols](https://fonts.google.com/icons) (Rounded) and [Simple Icons](https://simpleicons.org) for brand logos. Fonts: [Google Sans Flex](https://fonts.google.com/specimen/Google+Sans+Flex) and [Roboto Flex](https://fonts.google.com/specimen/Roboto+Flex). Colour: [material-color-utilities](https://github.com/material-foundation/material-color-utilities).
