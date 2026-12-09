<div align="center">

<img src="assets/icon.png" alt="Claude Reporter" width="120" />

# Claude Reporter

**Know which Claude account is ready before you open Chrome.**

A fast, native Windows app that tracks Claude usage limits and reset times across your Chrome profiles.<br/>
Built with Microsoft Fluent Design, Mica and a Chrome extension. **100% open source.**

[![License: MIT](https://img.shields.io/badge/license-MIT-c6613f?style=flat-square)](LICENSE)
![Platform](https://img.shields.io/badge/Windows-10%20%7C%2011-0078d4?style=flat-square&logo=windows11&logoColor=white)
![Open source](https://img.shields.io/badge/open%20source-yes-107c10?style=flat-square)
![Version](https://img.shields.io/badge/version-1.0.0-605e5c?style=flat-square)

<img src="https://skillicons.dev/icons?i=tauri,rust,react,ts,vite,pnpm,js,html,css&perline=9" alt="Tauri, Rust, React, TypeScript, Vite, pnpm, JavaScript, HTML, CSS" />

<br/><br/>

<img src="assets/screenshots/dashboard-light.png" alt="Dashboard in light mode" width="49%" />
<img src="assets/screenshots/dashboard-dark.png" alt="Dashboard in dark mode" width="49%" />

</div>

---

## Why

If you use several Claude accounts, one per Chrome profile, it is hard to tell which one still has capacity and when the others come back. Claude Reporter shows it at a glance and opens the right profile for you.

| Part | What it does |
| --- | --- |
| **Chrome extension** | Runs in each profile and reports its limits to the desktop app. |
| **Desktop app** | Receives reports on `127.0.0.1` only. Live countdowns, usage trends, notifications. |

Everything stays on your computer. Nothing is sent to any server.

> Claude Reporter is an independent project and is not affiliated with Anthropic or Microsoft.

## Features

- **Dashboard** of every account: ready, waiting or no data, in grid or list view, with search and filters
- **Countdown** to the next reset, usage history and a "may run out" forecast
- **One click** to open the right Chrome profile, or the best available account
- **Notifications** for low limits and resets, with quiet hours
- **Fluent look**: Windows 11 Mica, custom title bar, smooth motion that respects *reduce motion*
- **Personal**: language, color mode, accent color, text size and background effect
- **Lightweight**: native Rust backend, no bundled browser engine, timers pause while hidden in the tray, window shown only when ready
- Tray icon, optional start with Windows, single instance, CSV export

<div align="center">
<img src="assets/screenshots/appearance-light.png" alt="Appearance settings in light mode" width="49%" />
<img src="assets/screenshots/appearance-dark.png" alt="Appearance settings in dark mode" width="49%" />
</div>

## Appearance

| Setting | Options |
| --- | --- |
| Language | English · Tiếng Việt · System |
| Color mode | Light · Dark · System |
| Accent color | **Match Windows accent (default)** or any color of the Windows palette |
| Text size | Small · Medium · Large (font is always the system font) |
| Background effect | **Mica (default)** · Mica Alt · Acrylic · Smoke |

**Background effects**

- **Mica** is a soft tint sampled from your wallpaper. It is cheap on resources and made for long-lived windows.
- **Mica Alt** is a deeper variant with stronger contrast, made for apps with a tabbed title bar so the title area stands apart from the content.
- **Acrylic** is real-time frosted glass that blurs what is behind the window. It costs more performance and is normally used for transient surfaces such as flyouts and menus.
- **Smoke** is a translucent black layer that does not depend on light or dark mode. It darkens the UI beneath modal dialogs, so the app switches to dark colors while it is on.

Mica Alt needs Windows 11 22H2 or later and Acrylic needs Windows 10 1809 or later. When an effect is not supported the app falls back to a solid background that matches the theme and tells you so.

**Window.** *On launch* can reopen the window at its last size and position, or always start maximized. Geometry is saved a moment after you stop moving or resizing, and again on close.

## Install

### From source

Requirements: [Node.js 18+](https://nodejs.org), [pnpm](https://pnpm.io) or npm, [Rust](https://rustup.rs) and the [Tauri prerequisites](https://tauri.app/start/prerequisites/) for Windows (WebView2, MSVC build tools).

```bash
pnpm install
pnpm build         # installer in src-tauri/target/release/bundle/
```

Development: `pnpm dev`. Browser preview with demo data: `pnpm dev:mock`.

### Chrome extension

Repeat for each Chrome profile:

1. Open `chrome://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and choose the `extension` folder.
3. Open the extension's **Settings** and enter the **port** and **token** shown in the app under **Settings → Connection**.
4. Stay signed in to claude.ai in that profile.

Shortcuts: `Ctrl+R` refresh · `Ctrl+F` search · `Ctrl+1` dashboard · `Ctrl+,` settings · `Ctrl+B` sidebar.

## Tech stack

| | |
| --- | --- |
| <img src="https://skillicons.dev/icons?i=tauri" width="28" align="center" /> **Tauri 2** | Native shell, tray, notifications, single instance, autostart |
| <img src="https://skillicons.dev/icons?i=rust" width="28" align="center" /> **Rust** | Backend, local server, window effects (`window-vibrancy`) |
| <img src="https://skillicons.dev/icons?i=react" width="28" align="center" /> **React 18** | UI with Fluent UI System Icons |
| <img src="https://skillicons.dev/icons?i=ts" width="28" align="center" /> **TypeScript** | Typed UI and i18n |
| <img src="https://skillicons.dev/icons?i=vite" width="28" align="center" /> **Vite** | Dev server and build |
| <img src="https://skillicons.dev/icons?i=js" width="28" align="center" /> **Chrome MV3** | Extension (service worker, content script) |

## Project layout

```
app/          React + TypeScript UI
src-tauri/    Rust backend (tray, server, notifications, window)
extension/    Chrome extension (Manifest V3)
scripts/      Icon generator
assets/       Logo, screenshots, Microsoft Store logo set
```

`python scripts/make_icons.py` (needs Pillow) regenerates the app icons, extension icons and the Microsoft Store logo set in `assets/store`.

## Privacy

The extension talks only to `claude.ai` (with your own session) and `127.0.0.1`. Requests to the app carry a secret token that you can regenerate at any time.

## Open source

Claude Reporter is free and fully open source under the MIT license. Issues and pull requests are welcome.

## Credits

Created by **minhtrong67** with AI assistance from **Claude Sonnet 5.5**.

## License

[MIT](LICENSE)
