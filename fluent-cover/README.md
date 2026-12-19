<div align="center">

<img src="src-tauri/icons/icon.png" width="96" alt="Fluent Cover" />

# Fluent Cover

**Your screen. Your privacy. One shortcut away.**

Instant screen privacy for Windows, built with Rust + Tauri 2, React and TypeScript.

</div>

## Introduction

Fluent Cover covers your desktop with a frosted-glass blur, a disguise wallpaper or a solid color the moment privacy matters. It runs quietly in the system tray, works 100% offline and needs no account.

> 🇻🇳 **Tiếng Việt:** Fluent Cover che màn hình Windows tức thì bằng kính mờ, hình nền ngụy trang hoặc màu đơn sắc. Chạy ngầm trong khay hệ thống, hoàn toàn offline, giao diện song ngữ Anh – Việt.

## Screenshots

Put your screenshots in the `screenshots` folder (`image01.png`, `image02.png`, `image03.png`…) and list them here:

| | | |
|---|---|---|
| ![](screenshots/image01.png) | ![](screenshots/image02.png) | ![](screenshots/image03.png) |

## Features

- **Instant full-screen cover** on every monitor with a global hotkey; reacts to monitors being plugged, unplugged or resized.
- **Area covers**: movable, resizable, lockable covers over parts of the screen.
- **Window covers**: click a window and the cover follows it (move, resize, minimize, close).
- **Disguise mode**: frosted glass, custom wallpaper or solid color; switch scenes with a hotkey.
- **Panic veil** and **auto-veil** after inactivity, with optional auto-reveal.
- **Privacy lock**: optional PIN (salted SHA-256, stored locally) before a cover can be dismissed.
- **Task-switcher protection**: blocks Alt+Tab and Win+Tab while covered (Win+L still works).
- **Fluent design**: Mica backdrop, Segoe UI Variable, Lucide icons, six themes (Blush, Lavender, Cream, Midnight, Black, White), light/dark/system, custom accent.
- **English & Vietnamese**, auto-detected on first launch.
- **Tray app**: closing the window keeps protection running; the settings window is destroyed to free memory.

Default shortcuts: `Ctrl+Alt+H` cover/reveal · `Ctrl+Alt+P` panic · `Ctrl+Alt+N` switch scene · `Ctrl+Alt+B` area cover · `Ctrl+Alt+W` cover a window.

## Download

Installers are published on the GitHub Releases page of this repository (Windows 10 1809+ / Windows 11, x64).

## Install

Run the `Fluent Cover_x.y.z_x64-setup.exe` installer (per-user, no admin rights needed). Mica needs Windows 11; the blur needs Windows 10 1809+ (older builds fall back to a darker tint).

## Tech stack

Tauri 2 · Rust · React 19 · Vite · TypeScript · Tailwind CSS 4 · Lucide · `window-vibrancy` · `windows-sys`.

## Development

Requires Node.js 20+, [pnpm](https://pnpm.io), Rust (stable) and the WebView2 runtime.

```bash
pnpm install
pnpm tauri dev
```

This project lives in a Cargo workspace (the `Cargo.toml` one folder up uses `members = ["*/src-tauri"]` and shares one `./target`).

## Build

```bash
pnpm tauri build
```

The NSIS installer is written to `target/release/bundle/nsis/` of the workspace.

## Project structure

```
fluent-cover/
├─ src/                 React UI (settings window)
│  ├─ pages/            Home, Covers, Appearance, Shortcuts, Privacy, Settings
│  ├─ overlay/          Tiny entry used by every cover window
│  └─ lib/              API, i18n, theme, store
├─ src-tauri/src/
│  ├─ overlay.rs        Full-screen veil, scenes, area covers
│  ├─ cover.rs          Window covers + z-order tracker
│  ├─ hooks.rs          Alt+Tab / Win+Tab blocking, window picking
│  ├─ shortcuts.rs      Global hotkeys + conflict reporting
│  ├─ watcher.rs        Auto-veil, recovery, display changes
│  └─ sys.rs, tray.rs, mainwin.rs, commands.rs, settings.rs, state.rs
└─ screenshots/
```

## Credits

Created by **minhtrong67** with AI support from **Claude**.

## License

MIT, see [LICENSE](LICENSE).
