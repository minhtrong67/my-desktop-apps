<div align="center">

<img src="src-tauri/icons/128x128.png" width="96" alt="Material Calendar logo" />

# Material Calendar

**A fast, offline desktop calendar designed with Material 3 Expressive.**

![Tauri 2](https://img.shields.io/badge/Tauri-2-24C8DB?logo=tauri&logoColor=white)
![React 18](https://img.shields.io/badge/React-18-149ECA?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![License: MIT](https://img.shields.io/badge/License-MIT-green)

</div>

## Overview

Material Calendar is a lightweight desktop calendar that starts instantly, works fully offline and keeps all data on your machine. It follows Material 3 Expressive with springy shape-morphing motion, adapts to light/dark mode and your system accent colour, and uses your device's native UI font.

## Features

- **Four views** – Month, Week, Day and Agenda, with a live "now" line and direction-aware transitions.
- **Events** – title, location, notes, all-day or timed, eight colours, quick create by clicking a day or time slot.
- **Recurring events** – daily, weekly, monthly and yearly.
- **Reminders** – system notifications (or an in-app alert when the window is focused) with one-click snooze.
- **Drag & drop** – move events between days and time slots; recurring events move as a series.
- **Undo** – undo deletes from the snackbar, or any change with `Ctrl/⌘ + Z`.
- **Vietnamese lunar calendar** – lunar dates and traditional festivals in every view.
- **Import / Export** – back up events as JSON; duplicates are skipped on import.
- **Theming** – Light, Dark or System; **Auto** accent follows your OS colour, or choose a preset / custom colour.
- **Languages** – English, Tiếng Việt, or follow the system.
- **Window behaviour** – remember the last window size, or always start maximized.
- **Keyboard shortcuts** – `N` new · `T` today · `M` `W` `D` `A` views · `←` `→` navigate · `Ctrl/⌘ + Z` undo · `Ctrl/⌘ + Enter` save.
- **Private by design** – no accounts, no telemetry, no network access.

## Getting started

**Requirements:** [Node.js](https://nodejs.org) 18+, [pnpm](https://pnpm.io), [Rust](https://rustup.rs) and the [Tauri prerequisites](https://tauri.app/start/prerequisites/) for your OS.

```bash
pnpm install        # install dependencies
pnpm dev            # run the desktop app in development
pnpm build          # build the installer
pnpm typecheck      # type-check the UI
pnpm icons          # regenerate app icons from app-icon.png
```

The Windows installer is written to `target/release/bundle/nsis/` (Cargo's target directory — the workspace root when the project lives in a Cargo workspace). Use `pnpm tauri build --bundles <app|dmg|deb|appimage>` for other platforms.

## Project structure

```
src/                 React + TypeScript UI
  components/        Views, event sheet, settings, shared widgets
  lib/               Store, theme, i18n, lunar calendar, reminders, data
src-tauri/           Rust backend (window state, system accent, plugins)
public/              Static assets
app-icon.png         1024 px master icon
```

## Notes

- Window size is stored by the Rust backend and applied before the window is shown, so there is no resize flicker on launch.
- Events and settings are kept in the app's local storage; use **Export** for backups.

## Credits

Created by [minhtrong67](https://github.com/minhtrong67) with the help of **Claude Sonnet 5.5** (Anthropic).

## License

[MIT](LICENSE)
