<div align="center">

<img src="assets/banner.svg" alt="Fluent File" width="100%">

<br>

![Version](https://img.shields.io/badge/version-1.2.0-0067C0)
![Platform](https://img.shields.io/badge/Windows-10%20%7C%2011-0078D4?logo=windows&logoColor=white)
![Tauri](https://img.shields.io/badge/Tauri-2-24C8DB?logo=tauri&logoColor=white)
![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Rust](https://img.shields.io/badge/Rust-stable-DEA584?logo=rust&logoColor=black)
![License](https://img.shields.io/badge/license-MIT-2EA043)
![Open source](https://img.shields.io/badge/open%20source-yes-2EA043)

**[Download](https://github.com/minhtrong67/my-tauri-apps/releases)** · **[Report a bug](https://github.com/minhtrong67/my-tauri-apps/issues)** · **[Contribute](CONTRIBUTING.md)**

</div>

---

Fluent File is a **free and open source** file manager for Windows with Microsoft Fluent Design. It keeps what you use in File Explorer every day and adds what Explorer lacks, in a small native app built with Tauri.

## At a glance

| | | |
| :---: | :---: | :---: |
| 🗂️<br>**Tabs and dual pane**<br>Several folders at once, drag between panes | ⚡<br>**Fast**<br>Virtual list, folders with 100,000 files stay smooth | ⌘<br>**Command palette**<br>`Ctrl+K` finds files, folders and commands |
| 🪟<br>**Mica and Fluent**<br>Light, dark, system accent colour | 🗑️<br>**Own Recycle Bin**<br>Restore, delete, empty, in the file list | 📦<br>**Archives**<br>ZIP / RAR, extract many at once |
| 🖱️<br>**Drag out to any app**<br>Chrome, Google Drive, chat apps | 🏷️<br>**Tags and folder icons**<br>Colour tags, custom folder looks | 🔍<br>**Quick look**<br>Images, video, PDF, CSV, JSON, fonts, code |

## Screenshots

| Home | Details view |
| :---: | :---: |
| ![Home](screenshots/image01.png) | ![Details](screenshots/image02.png) |
| **Icon view and quick look** | **Dual pane and settings** |
| ![Icon view](screenshots/image03.png) | ![Dual pane](screenshots/image04.png) |

## Features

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

- Light, dark or system theme, Windows accent colour that follows the system (or your own), Mica
- Ten readable fonts including bundled Inter and Roboto; solid, outline or thin icons
- English and Tiếng Việt, or follow Windows
- Editable context menu with your own commands; keyboard shortcut list in Settings
- Optional default file manager for folders and drives (reversible), tray mode, global shortcut `Ctrl+Alt+E`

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

1. Download the installer from [Releases](https://github.com/minhtrong67/my-tauri-apps/releases).
2. Run `Fluent-File-Setup.exe` (per user, no administrator rights).
3. If SmartScreen warns about an unsigned app: **More info → Run anyway**.

Requires Windows 10 or 11 (64-bit) with WebView2 (included in Windows 11). Mica needs Windows 11.

## Build from source

```bash
git clone https://github.com/minhtrong67/my-tauri-apps.git
cd my-tauri-apps/fluent-file
pnpm install
pnpm dev              # desktop app with hot reload
pnpm build            # installer in target/release/bundle/nsis
```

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
├─ tools/          icon, glyph and preset generators
├─ scripts/        clean and portable build helpers
├─ assets/         banner and web assets
└─ screenshots/    images used in this README
```

## Open source

Fluent File is released under the [MIT License](LICENSE): use it, change it, share it. Contributions of every size are welcome, from a translation to a bug fix. Read [CONTRIBUTING.md](CONTRIBUTING.md) to get started.

## Credits

Designed and developed by **minhtrong67**, built with **Claude Sonnet 5.5** (Anthropic). Icons from [Fluent System Icons](https://github.com/microsoft/fluentui-system-icons), [Lucide](https://lucide.dev) and [Simple Icons](https://simpleicons.org). Fonts: [Inter](https://rsms.me/inter/) and [Roboto](https://fonts.google.com/specimen/Roboto).
