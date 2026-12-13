<div align="center">

<img src="assets/icon.png" width="128" alt="Fluent Switcher logo" />

# Fluent Switcher

**Your wallpaper follows Windows light and dark mode.**
Pick a pair of images once. Fluent Switcher swaps them the moment Windows changes mode.

[![License: MIT](https://img.shields.io/badge/License-MIT-0078D4?style=flat-square)](LICENSE)
[![Open source](https://img.shields.io/badge/Open%20source-100%25-107C10?style=flat-square)](#license)
[![Windows 10 | 11](https://img.shields.io/badge/Windows-10%20%7C%2011-0078D4?style=flat-square&logo=windows11&logoColor=white)](#requirements)
[![Microsoft Store](https://img.shields.io/badge/Microsoft%20Store-9NNG65PK6P48-000000?style=flat-square&logo=microsoft&logoColor=white)](https://apps.microsoft.com/detail/9NNG65PK6P48)

<br />

<img src="screenshots/1-dark-mica.png" alt="Fluent Switcher in dark mode with Mica" width="860" />

</div>

<br />

## Features

| | |
|---|---|
| 🌗 **Automatic switching** | Changes the wallpaper as soon as Windows switches between light and dark. |
| 🗂️ **Wallpaper sets** | Save as many light/dark pairs as you like. Apply one with a single click, from the app or the tray. |
| 🪟 **Real Windows 11 materials** | Mica, Mica Alt, Acrylic or Smoke, chosen with a visual picker. Mica is the default. |
| 🎨 **Accent colour** | Auto from your wallpaper (default), your Windows accent, or the Microsoft palette. |
| 🔤 **Readable by default** | System font, three text sizes, light/dark/system theme. |
| 🌍 **English and Vietnamese** | Follows your system language, or pick one. |
| 📐 **Window memory** | Remembers its size, or always opens maximized. Both survive packaging. |
| 🪶 **Light on resources** | Closing the window frees the web view. The tray keeps working with almost no memory. |
| 🔒 **Private** | No network access, no telemetry. Images stay on your PC. |

## Screenshots

<table>
  <tr>
    <td><img src="screenshots/2-light-sets.png" alt="Wallpaper sets in light mode" /></td>
    <td><img src="screenshots/3-settings-effects.png" alt="Background effect picker" /></td>
  </tr>
  <tr>
    <td align="center"><sub>Wallpaper sets</sub></td>
    <td align="center"><sub>Background effect picker</sub></td>
  </tr>
  <tr>
    <td><img src="screenshots/4-light-vietnamese.png" alt="Light theme in Vietnamese with Mica Alt" /></td>
    <td><img src="screenshots/1-dark-mica.png" alt="Dark theme with Mica" /></td>
  </tr>
  <tr>
    <td align="center"><sub>Light theme, Vietnamese, Mica Alt</sub></td>
    <td align="center"><sub>Dark theme, Mica</sub></td>
  </tr>
</table>

> Screenshots are rendered previews of the interface over sample wallpapers.

## Tech stack

<div align="center">

![Tauri](https://img.shields.io/badge/Tauri_2-24C8DB?style=for-the-badge&logo=tauri&logoColor=white)
![Rust](https://img.shields.io/badge/Rust-000000?style=for-the-badge&logo=rust&logoColor=white)
![WebView2](https://img.shields.io/badge/WebView2-0078D4?style=for-the-badge&logo=microsoftedge&logoColor=white)
![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=for-the-badge&logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=for-the-badge&logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)
![pnpm](https://img.shields.io/badge/pnpm-F69220?style=for-the-badge&logo=pnpm&logoColor=white)
![PowerShell](https://img.shields.io/badge/PowerShell-5391FE?style=for-the-badge&logo=powershell&logoColor=white)
![Windows 11](https://img.shields.io/badge/Windows_11-0078D4?style=for-the-badge&logo=windows11&logoColor=white)

</div>

No frontend framework and no bundler: the UI is plain HTML, CSS and JavaScript, so the app starts fast and stays small.

## Requirements

- Windows 10 (1809 or newer) or Windows 11
- Mica and Mica Alt need Windows 11. Acrylic and Smoke work on Windows 10 1809+.
- [WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/) (already included in Windows 11)

## Getting started

You need [Rust](https://rustup.rs) (1.85+), [Node.js](https://nodejs.org) and [pnpm](https://pnpm.io).

```powershell
git clone https://github.com/minhtrong67/fluent-switcher.git
cd fluent-switcher
pnpm install
pnpm dev                    # run in development
pnpm build                  # installer (NSIS)
pnpm build --no-bundle      # just the .exe, used for the MSIX
```

The project is a member of a Cargo workspace (`*/src-tauri`). The release profile (size-optimised, LTO, stripped) lives in the workspace `Cargo.toml`, not in this crate.

## Package for the Microsoft Store (MSIX)

Run these in PowerShell, from the project folder. You need the Windows 10/11 SDK (for `makeappx` and `signtool`).

```powershell
pnpm install
pnpm build --no-bundle

# Once, as Administrator: create and trust a test certificate
Unblock-File .\msix\build-msix.ps1, .\msix\new-test-cert.ps1
.\msix\new-test-cert.ps1

# 1. Signed test build, then install it
.\msix\build-msix.ps1 -Version 1.0.0.0 -SkipBuild -Pfx .\msix\test-cert.pfx -PfxPassword test1234
Add-AppxPackage .\msix\out\FluentSwitcher_1.0.0.0_x64.msix

# 2. Remove the test build
Get-AppxPackage minhtrong67.FluentSwitcher | Remove-AppxPackage

# 3. Official Store build (unsigned, Partner Center signs it)
.\msix\build-msix.ps1 -Version 1.0.0.0 -SkipBuild
```

Upload `msix\out\FluentSwitcher_<version>_x64.msix` in Partner Center. Store listing images are in [`store/`](store).
Never commit `test-cert.pfx` (it is git-ignored).

## How it works

- **Theme watcher** checks the Windows mode once a second (a registry read, almost free) and applies the matching wallpaper when it changes.
- **Wallpapers** are set through the `IDesktopWallpaper` COM API, which works inside MSIX. Copies of your images are kept in `Pictures\Fluent Switcher`.
- **Low memory:** closing the window destroys the web view. Launching at sign-in starts in the tray without creating a window at all.
- **Window options** are stored in the app config. The window is created hidden, sized, then shown after the first painted frame, so there is no flash.
- **MSIX notes:** packaged apps cannot write to `HKCU` outside their own virtual registry, so the app does not edit Windows settings. Launch at sign-in uses the manifest `StartupTask`.

## Project structure

```
fluent-switcher/
├─ src-tauri/            Rust backend
│  ├─ src/
│  │  ├─ commands.rs     Tauri commands used by the UI
│  │  ├─ config.rs       Settings model and storage
│  │  ├─ imaging.rs      Image import, thumbnails, accent colour
│  │  ├─ state.rs        Shared state and snapshots
│  │  ├─ window.rs       Window creation, materials, size memory
│  │  ├─ tray.rs         Tray menu
│  │  ├─ watcher.rs      Light/dark watcher
│  │  └─ sys/            Windows APIs (wallpaper, theme, startup)
│  └─ icons/             App icons (.ico + PNG)
├─ ui/                   HTML, CSS and JavaScript (en + vi)
├─ msix/                 Manifest, assets and PowerShell scripts
├─ store/                Microsoft Store listing images
├─ assets/               Logo sources
└─ screenshots/
```

## Contributing

Issues and pull requests are welcome. Please keep changes small, run `cargo clippy` and `cargo fmt`, and keep UI text short.

## License

Fluent Switcher is **fully open source** under the [MIT License](LICENSE).

## Credits

- **Author:** [minhtrong67](https://github.com/minhtrong67)
- **AI support:** Claude Sonnet 5.5
