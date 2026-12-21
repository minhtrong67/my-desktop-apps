<div align="center">

<img src="assets/icon-512.png" alt="Fluent File logo" width="112">

# Fluent File

**A fast, simple file manager for Windows, in Microsoft Fluent Design.**

<img src="assets/banner.svg" alt="Fluent File" width="100%">

[![Get it from Microsoft Store](https://img.shields.io/badge/Microsoft%20Store-Get%20it-0078D4?style=for-the-badge&logo=microsoftstore&logoColor=white)](https://apps.microsoft.com/detail/9MXJT3LSR34W)
[![Source code](https://img.shields.io/badge/Source%20code-minhtrong67-181717?style=for-the-badge&logo=github&logoColor=white)](https://github.com/minhtrong67)

![Version](https://img.shields.io/badge/version-1.3.0-0067C0)
![Platform](https://img.shields.io/badge/Windows-10%20%7C%2011-0078D4?logo=windows&logoColor=white)
![License](https://img.shields.io/badge/license-MIT-2EA043)
![Open source](https://img.shields.io/badge/open%20source-100%25-2EA043)

[Features](#features) · [Screenshots](#screenshots) · [Install](#install) · [Build](#build-from-source) · [Contribute](CONTRIBUTING.md)

</div>

---

Fluent File is a **free and fully open source** (MIT) file manager for Windows. It keeps what you use in File Explorer every day and adds what Explorer lacks, in a small native app built with Tauri.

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
| 🪟<br>**Mica, Acrylic, Acrylic Alt, Solid**<br>Light, dark, system accent | 🗑️<br>**Own Recycle Bin**<br>Restore, delete, empty | 📦<br>**Archives**<br>ZIP / RAR, extract many |
| 📥<br>**Dock**<br>A temporary shelf: drop files, drag them into any folder | 🏷️<br>**Tags and folder icons**<br>Colour tags, custom looks | 🖼️<br>**Built-in viewer**<br>Photos with basic editing, video player |

## Screenshots

| Home | Details view |
| :---: | :---: |
| ![Home](screenshots/image01.png) | ![Details](screenshots/image02.png) |
| **Dual pane (dark)** | **Settings: background effect** |
| ![Dual pane](screenshots/image03.png) | ![Settings](screenshots/image04.png) |

## Features

<details open>
<summary><b>Browse</b></summary>

- Tabs, breadcrumbs, folder tree, history, resizable sidebar, reorderable Quick access
- Context menu in the style of Windows 11 with **More options** (programs that open the item and the entries of installed apps); optionally File Explorer's own menu
- **Dock** (`Ctrl+Shift+D`): drop files from the app or Explorer, browse to a folder, drag them out
- **Viewer** for pictures and video (zoom, rotate, flip, crop, brightness / contrast / saturation, save a copy; speed, volume, full screen)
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
- Background effect: **Mica** (default), **Acrylic**, **Acrylic Alt** or **Solid**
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

**Microsoft Store (recommended):** [Fluent File: File Manager](https://apps.microsoft.com/detail/9MXJT3LSR34W).

**Installer:**

1. Download the installer from the project page on my [GitHub profile](https://github.com/minhtrong67).
2. Run `Fluent-File-Setup.exe` (per user, no administrator rights).
3. If SmartScreen warns about an unsigned app: **More info → Run anyway**.

Requires Windows 10 or 11 (64-bit) with WebView2 (included in Windows 11). Mica needs Windows 11.

## Build from source

The source code is open (MIT). Find it on my GitHub profile: **[github.com/minhtrong67](https://github.com/minhtrong67)**.

```bash
cd fluent-file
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
fluent-file/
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

Fluent File is released under the [MIT License](LICENSE): use it, change it, share it. Contributions of every size are welcome, from a translation to a bug fix. Read [CONTRIBUTING.md](CONTRIBUTING.md) to get started.

## Credits

Designed and developed by **minhtrong67**, built with **Claude Sonnet 5.5** (Anthropic). Icons: [Fluent System Icons](https://github.com/microsoft/fluentui-system-icons) (outline), the only icon set in the app. Fonts: [Inter](https://rsms.me/inter/) and [Roboto](https://fonts.google.com/specimen/Roboto).
