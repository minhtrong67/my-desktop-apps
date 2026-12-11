<div align="center">

<img src="src-tauri/icons/icon.png" width="120" alt="Site Launcher icon" />

# Site Launcher

**Open your browser profiles in one click, each with the websites you choose.**

English · [Tiếng Việt](README.vi.md)

<br />

![Open Source](https://img.shields.io/badge/Open%20Source-100%25-3fb950?style=for-the-badge&logo=opensourceinitiative&logoColor=white)
![License](https://img.shields.io/badge/License-MIT-0078d4?style=for-the-badge)
![Platform](https://img.shields.io/badge/Windows-10%20%7C%2011-0078d4?style=for-the-badge&logo=windows&logoColor=white)

![Tauri](https://img.shields.io/badge/Tauri-2-24C8DB?style=flat-square&logo=tauri&logoColor=white)
![Rust](https://img.shields.io/badge/Rust-stable-000000?style=flat-square&logo=rust&logoColor=white)
![React](https://img.shields.io/badge/React-18-61DAFB?style=flat-square&logo=react&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-6-646CFF?style=flat-square&logo=vite&logoColor=white)
![pnpm](https://img.shields.io/badge/pnpm-package%20manager-F69220?style=flat-square&logo=pnpm&logoColor=white)

</div>

## Overview

If you keep several browser profiles (work, personal, media...), opening each one and loading the same pages gets repetitive. **Site Launcher** reads the profiles of your installed browsers and opens any of them, or many at once, with your chosen websites already in tabs. It can also close them and shows which profiles are running.

Supports **Google Chrome · Microsoft Edge · Brave · Vivaldi · Cốc Cốc · Mozilla Firefox**.

## Screenshots

<!-- Add screenshots to the screenshots folder (image01.png, image02.png, ...), then show them here:
<img src="screenshots/image01.png" alt="Main window" />
-->

## Features

| | |
| --- | --- |
| **Fluent Design** | Windows 11 look with built-in title bar, light, dark or system appearance |
| **Backdrop effects** | Mica (default), Mica Alt, Acrylic and Smoke, with a visual picker |
| **Theme color** | All Windows accent colors, or *Auto* to follow your Windows accent (default) |
| **Text size** | Small, Medium or Large, using the system font |
| **Languages** | English, Vietnamese, or follow the system |
| **Many browsers** | Only installed browsers are shown, each with its own profiles |
| **Websites to open** | Up to 5 per launch, one tab each, from a saved-sites list or typed in |
| **Sites per profile** | Use the shared list or a custom one for any profile |
| **Open and close** | One profile, a selection or all. Closing sends the normal "close window" request so tabs can be restored |
| **Live status** | A green dot and a *Running* badge show which profiles are open |
| **Window behavior** | Remember the last size, or always open maximized |
| **Shortcuts** | `Ctrl+F` search · `Ctrl+A` select all · `Esc` clear or close |

## Installation

**Requirements:** Windows 10 or 11, at least one supported browser, and the Microsoft Edge WebView2 Runtime (included in Windows 11). Mica needs Windows 11; Mica Alt needs Windows 11 22H2 or later. Acrylic and Smoke work on Windows 10.

1. Build the installer (see [Build](#build)) or download it from the releases page.
2. Run `Site Launcher_<version>_x64-setup.exe`. It installs for the current user and needs no administrator rights.
3. Start **Site Launcher** from the Start menu.

> Pages that need a login open signed out unless that profile is already signed in.

## Development

Prerequisites: [Node.js](https://nodejs.org) 18+, [pnpm](https://pnpm.io), [Rust](https://rustup.rs) (stable) and the [Tauri prerequisites for Windows](https://tauri.app/start/prerequisites/).

```bash
pnpm install   # install dependencies
pnpm dev       # run the app with hot reload
```

This project lives in a Cargo workspace (`members = ["*/src-tauri"]`), so all Rust builds share one `target` folder.

## Build

```bash
pnpm build
```

Outputs, relative to the workspace root:

- `target/release/site-launcher.exe`: portable executable
- `target/release/bundle/nsis/`: installer

The version comes from `package.json`. Bump it there before each release (and in `src-tauri/Cargo.toml`).

## How it works

- **Chromium browsers:** profiles come from the browser's `Local State` file. Opening runs `<browser> --profile-directory=<dir> --new-window <urls...>`.
- **Firefox:** profiles come from `profiles.ini`. Opening runs `firefox -no-remote -P <name> -new-window <url> -new-tab <urls...>`. Firefox does not show the profile name on its windows, so *Running* only detects windows opened by Site Launcher.
- **Closing** tracks the windows the app opened and, for Chromium browsers, windows whose title contains the profile name. Only windows of the matching browser are touched.
- **Accent color** is read from the Windows registry. **Settings** and saved sites are stored locally in the app.

If a browser is installed in an unusual place, adjust `exe_path()` in `src-tauri/src/main.rs`.

## Project structure

```
site-launcher/
├── src/
│   ├── components/
│   │   ├── AccentPicker.jsx    # Windows accent colors and Auto switch
│   │   ├── Avatar.jsx          # profile photo with initials fallback
│   │   ├── Controls.jsx        # pivot, segmented control, radio, checkbox, switch
│   │   ├── EffectPicker.jsx    # Mica, Mica Alt, Acrylic, Smoke cards
│   │   ├── Fav.jsx             # colored site badge
│   │   ├── Icons.jsx           # app logo and icons
│   │   ├── Row.jsx             # one profile row
│   │   ├── SettingsPanel.jsx   # settings and About
│   │   ├── SitePicker.jsx      # multi-select address box (max 5)
│   │   ├── SitesCard.jsx       # default websites card
│   │   ├── SitesModal.jsx      # websites for one profile
│   │   ├── TitleBar.jsx        # built-in title bar
│   │   ├── Toast.jsx           # notifications
│   │   └── Tooltip.jsx         # tooltips that stay inside the window
│   ├── App.jsx                 # main screen and logic
│   ├── i18n.js                 # English and Vietnamese strings
│   ├── main.jsx                # entry point
│   ├── settings.js             # persisted settings
│   ├── sites.js                # address helpers
│   ├── styles.js               # Fluent Design CSS
│   ├── tauri.js                # Tauri wrapper and backdrop effects
│   └── theme.js                # accent palette and color math
├── src-tauri/
│   ├── capabilities/           # window permissions
│   ├── icons/                  # app, installer and Microsoft Store icons
│   ├── src/main.rs             # browsers, profiles, open, close, accent color
│   ├── Cargo.toml
│   └── tauri.conf.json
├── screenshots/
├── index.html
├── package.json
└── vite.config.js
```

## Contributing

Site Launcher is fully open source. Issues and pull requests are welcome.

## Credits

- **Author:** [minhtrong67](https://github.com/minhtrong67)
- **AI support:** Claude Sonnet 5.5

## License

[MIT](LICENSE) © 2026 minhtrong67
