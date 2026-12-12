<div align="center">

<img src="src-tauri/icons/icon.png" alt="Fluent Photos" width="128" />

# Fluent Photos

**A fast, modern photo viewer and editor for Windows, built with Fluent Design.**

[![Get it from Microsoft Store](https://img.shields.io/badge/Microsoft%20Store-Get%20it-0078D4?logo=microsoft&logoColor=white)](https://apps.microsoft.com/detail/9NM8XJ3RL0NT)
![Platform](https://img.shields.io/badge/Windows-10%20%7C%2011-0078D4?logo=windows11&logoColor=white)
![Version](https://img.shields.io/badge/version-2.1.0-2ea44f)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)
![Open source](https://img.shields.io/badge/open%20source-100%25-brightgreen)

<br />

<img src="https://skillicons.dev/icons?i=tauri,rust,react,ts,vite,tailwind,pnpm&perline=7" alt="Tauri, Rust, React, TypeScript, Vite, Tailwind CSS, pnpm" />

</div>

<br />

<p align="center">
  <img src="screenshots/image01.png" alt="Library" width="49%" />
  <img src="screenshots/image02.png" alt="Viewer" width="49%" />
</p>
<p align="center">
  <img src="screenshots/image03.png" alt="Editor" width="49%" />
  <img src="screenshots/image04.png" alt="Settings" width="49%" />
</p>

## ✨ Highlights

| | |
|---|---|
| 🎨 **Fluent Design** | Windows 11 look with real Mica, a built-in title bar, the system font and your Windows accent color. |
| 🪟 **Window effects** | Mica (default), Mica Alt, Acrylic and Smoke, with a live preview for each. |
| 🖼️ **Calm viewer** | Nothing is ever drawn on top of a picture. Full screen hides every control. |
| ⚡ **Fast and light** | Virtualized grid, cached thumbnails and lazy loaded screens keep memory low. |
| 🔒 **Private** | Everything stays on your PC. No account, no cloud, no tracking. |
| 🌐 **English and Vietnamese** | Follows your system language, or choose one. |

## 📸 Features

**Library**
- Scans a folder and its sub folders (default: Pictures).
- Group by day, sort, filter by folder or format, search by name.
- Timeline scroll bar with month and year markers.
- Favorites, albums, duplicate finder, batch rename, copy or move, Recycle Bin with undo.
- Drag and drop, or open pictures from Explorer.

**Viewer**
- Smooth zoom and pan, rotate, full screen, slideshow (fade, slide, zoom).
- Details panel with EXIF, histogram and map link. Optional picture strip.
- Copy image or path, set as wallpaper, show in Explorer.

**Editor**
- Crop, rotate, flip and straighten.
- Brightness, contrast, saturation, warmth, tint, highlights, shadows, sharpness, vignette, auto enhance.
- Filters, drawing, shapes, text, stickers and blur.
- Undo and redo, before/after, save, save as, export. EXIF is kept when saving JPEG.

**Formats:** JPG, PNG, GIF, WebP, BMP, ICO, AVIF.

## ⚙️ Settings

| Section | Options |
|---|---|
| Appearance | Language, theme (system, light, dark), accent color (automatic by default), text size, background effect |
| Window | Remember size and position, or always start maximized |
| Library | Library folder, scan on startup |
| Viewer | JPEG quality, keep EXIF, confirm before deleting |

**Background effects**

| Effect | Look | Notes |
|---|---|---|
| Mica *(default)* | Soft tint from your wallpaper | Light on resources. Windows 11 |
| Mica Alt | Deeper tint that sets the title bar apart | Windows 11 22H2 or later |
| Acrylic | Frosted glass that blurs what is behind | Uses more resources |
| Smoke | Dark translucent layer, always dark | Windows 10 and 11 |

If an effect is not supported, the app uses solid colors.

## ⌨️ Keyboard shortcuts

| Key | Action | Key | Action |
|---|---|---|---|
| `←` `→` | Previous / next | `E` | Edit |
| `+` `-` `Ctrl+Wheel` | Zoom | `Ctrl+C` | Copy image |
| `0` `1` | Fit / actual size | `Del` | Delete |
| `F` | Full screen | `Ctrl+A` | Select all |
| `I` | Details | `Ctrl+Z` `Ctrl+Y` | Undo / redo |
| `H` | Favorite | `Ctrl+S` | Save |
| `S` | Slideshow | `Ctrl+F` | Search |
| `R` `Shift+R` | Rotate right / left | `Ctrl+O` | Open folder |
| `F5` | Refresh | `Ctrl+,` | Settings |
| `Esc` | Back / close | | |

## 🚀 Getting started

**Requirements:** Windows 10 (1809+) or 11 with [WebView2](https://developer.microsoft.com/microsoft-edge/webview2/), [Node.js](https://nodejs.org) 20+, [pnpm](https://pnpm.io), and [Rust](https://www.rust-lang.org/tools/install) with the MSVC build tools ([Tauri prerequisites](https://tauri.app/start/prerequisites/)).

```powershell
pnpm install
pnpm dev                 # run the app with hot reload
pnpm build               # release build and NSIS installer
pnpm build --no-bundle   # release exe only
```

### Package for the Microsoft Store (MSIX)

Needs the Windows 10/11 SDK. Run in PowerShell from the project folder:

```powershell
pnpm install
pnpm build --no-bundle

# once, as Administrator: create and trust a test certificate
Unblock-File .\msix\build-msix.ps1
.\msix\build-msix.ps1 -NewTestCert

# 1. signed test package, then install it
.\msix\build-msix.ps1 -Version 2.1.0.0 -SkipBuild -Pfx .\msix\test-cert.pfx -PfxPassword test1234
Add-AppxPackage .\msix\out\FluentPhotos_2.1.0.0_x64.msix

# 2. remove the test package
Get-AppxPackage minhtrong67.FluentPhotos | Remove-AppxPackage

# 3. package for the Store (unsigned, Microsoft signs it)
.\msix\build-msix.ps1 -Version 2.1.0.0 -SkipBuild
```

Other commands: `pnpm web` (interface only, in a browser), `pnpm typecheck`, `cargo test` (in `src-tauri`).

## 🗂️ Project structure

```
fluent-photos/
├── src/                   React + Vite interface
│   ├── components/        TitleBar, buttons, menus, dialogs, toasts, select
│   ├── features/          Gallery, Viewer, Editor, Settings, Dialogs
│   └── lib/               State, translations, theme and effects, actions, editor engine
├── src-tauri/             Rust app (Tauri 2)
│   ├── src/lib.rs         Scanning, thumbnails, EXIF, saving, Recycle Bin, window handling
│   ├── src/winstate.rs    Window size and position memory (unit tested)
│   ├── capabilities/      Window permissions
│   ├── icons/             App icons (ICO 16 to 256 px, PNG)
│   └── installer/         NSIS installer images
├── msix/                  Microsoft Store package: manifest, assets, build script
└── screenshots/
```

## 🧰 Tech stack

<table>
  <tr>
    <td align="center" width="110"><a href="https://tauri.app"><img src="https://skillicons.dev/icons?i=tauri" width="48" /></a><br />Tauri 2</td>
    <td align="center" width="110"><a href="https://www.rust-lang.org"><img src="https://skillicons.dev/icons?i=rust" width="48" /></a><br />Rust</td>
    <td align="center" width="110"><a href="https://react.dev"><img src="https://skillicons.dev/icons?i=react" width="48" /></a><br />React 18</td>
    <td align="center" width="110"><a href="https://www.typescriptlang.org"><img src="https://skillicons.dev/icons?i=ts" width="48" /></a><br />TypeScript</td>
    <td align="center" width="110"><a href="https://vite.dev"><img src="https://skillicons.dev/icons?i=vite" width="48" /></a><br />Vite 6</td>
    <td align="center" width="110"><a href="https://tailwindcss.com"><img src="https://skillicons.dev/icons?i=tailwind" width="48" /></a><br />Tailwind 4</td>
  </tr>
</table>

Icons by [Lucide](https://lucide.dev). Imaging with Canvas (editor) and the `image` and `kamadak-exif` crates.

## 🤝 Contributing

Fluent Photos is fully open source. Issues and pull requests are welcome.

## 👤 Credits

- Author: **minhtrong67**
- AI support: **Claude Sonnet 5.5**

## 📄 License

Released under the [MIT License](LICENSE).
