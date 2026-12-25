<div align="center">

<img src="src-tauri/icons/128x128@2x.png" width="112" alt="Fluent Sound logo" />

# Fluent Sound

**Every app, its own output.**

A lightweight Windows utility for routing apps to different audio devices and controlling their volume.

[![License: MIT](https://img.shields.io/badge/License-MIT-0f6cbd.svg)](LICENSE)
![Open Source](https://img.shields.io/badge/Open%20Source-100%25-107c10.svg)
![Windows](https://img.shields.io/badge/Windows-10%201803%2B%20%7C%2011-0078d4.svg)
![Tauri 2](https://img.shields.io/badge/Tauri-2-24C8D8?logo=tauri&logoColor=white)
![SolidJS 2](https://img.shields.io/badge/SolidJS-2.0-2C4F7C?logo=solid&logoColor=white)
![Rust](https://img.shields.io/badge/Rust-1.92%2B-000000?logo=rust&logoColor=white)

</div>

## Screenshots

| Routing | Audio devices |
| :---: | :---: |
| <img src="screenshots/01-routing.png" alt="Routing matrix" /> | <img src="screenshots/02-devices.png" alt="Audio devices, light theme" /> |
| **Microphone** | **Equalizer** |
| <img src="screenshots/03-microphone.png" alt="Microphone meter" /> | <img src="screenshots/04-equalizer.png" alt="Five-band equalizer" /> |

<sub>Captured from the app UI with sample data. On Windows the text uses Segoe UI Variable.</sub>

## Features

| | |
| --- | --- |
| **Per-app routing** | Drag an app onto a device, or pick it from a menu. |
| **Volume control** | App and device volume, mute, mute all. |
| **Devices** | Default playback, recording and communications devices; offline devices remembered. |
| **Microphone** | Live dBFS meter with clip indicator. |
| **Equalizer** | 5 bands, ±12 dB, presets (relay based). |
| **Tray** | Runs in the background and frees window memory when hidden. |
| **Fluent UI** | Light, dark and system themes, accent color, Mica on Windows 11. |

## Tech stack

<div align="center">

| <img src="https://cdn.simpleicons.org/tauri/24C8D8" width="44" alt="Tauri" /> | <img src="https://cdn.simpleicons.org/solid/4F88C6" width="44" alt="SolidJS" /> | <img src="https://cdn.simpleicons.org/typescript/3178C6" width="44" alt="TypeScript" /> | <img src="https://cdn.simpleicons.org/rust/DEA584" width="44" alt="Rust" /> |
| :---: | :---: | :---: | :---: |
| **Tauri 2** | **SolidJS 2.0** | **TypeScript** | **Rust** |
| <img src="https://cdn.simpleicons.org/tailwindcss/06B6D4" width="44" alt="Tailwind CSS" /> | <img src="https://cdn.simpleicons.org/vite/9135FF" width="44" alt="Vite" /> | <img src="https://cdn.simpleicons.org/lucide/F56565" width="44" alt="Lucide" /> | <img src="https://cdn.simpleicons.org/pnpm/F69220" width="44" alt="pnpm" /> |
| **Tailwind CSS 4** | **Vite 8** | **Lucide** | **pnpm** |

</div>

Audio runs on **Windows Core Audio / WASAPI** through the `windows` crate.

## Getting started

Requirements: Windows 10 1803+ (64-bit), [Rust 1.92+](https://rustup.rs), [Node.js 20.19+](https://nodejs.org), [pnpm](https://pnpm.io), Microsoft C++ Build Tools and WebView2.

```powershell
pnpm install
pnpm tauri dev      # run in development
pnpm tauri build    # NSIS setup.exe and MSI
```

The crate is a member of a Cargo workspace (`members = ["*/src-tauri"]`), so output goes to the workspace `target/` folder.

## How it works

```mermaid
flowchart LR
  UI[SolidJS UI] <-->|commands and events| Core[Rust core]
  Core --> Sessions[Audio sessions and devices]
  Core --> Policy[Windows audio policy]
  Apps[Apps] -->|routed| Source[Virtual cable]
  Source -->|loopback| EQ[5-band EQ] --> Out[Your speakers]
```

**Routing** uses the same internal Windows interface as *Settings › Volume mixer* (`AudioPolicyConfig`).
It needs no driver, and success is shown only after Windows confirms the change.

**Equalizer** is a relay: route apps to a virtual cable (for example VB-Cable), choose it as the source and your speakers as the target.

## Project structure

```
src/                 SolidJS UI (components, pages, stores, services)
src-tauri/src/
  audio/             Core Audio engine
  services/          monitoring, devices, tray, window, updater
  commands/          typed Tauri commands
  models/  storage/  data types and JSON persistence
src-tauri/icons/     app, installer and Microsoft Store assets
screenshots/
```

## Icons and packaging

* `icons/icon.ico` contains 16, 20, 24, 32, 40, 48, 64, 96, 128 and 256 px images, so every File Explorer view stays sharp.
* The same icon is used by the app, `setup.exe` and the uninstaller; installer artwork is in `icons/installer/`.
* `icons/store/` holds tile, taskbar (plated and unplated), splash and listing images for an MSIX package. Tauri builds NSIS and MSI only; create the MSIX separately.

## Releasing updates

1. `pnpm tauri signer generate -w ~/.tauri/fluent-sound.key`
2. In `tauri.conf.json`, put the public key in `plugins.updater.pubkey` (a placeholder now) and set `bundle.createUpdaterArtifacts` to `true` (off so a normal build needs no key).
3. Build with `TAURI_SIGNING_PRIVATE_KEY` set and publish the installer, signature and `latest.json` on GitHub Releases.
4. Enter `owner/repo` in *Settings › Updates*.

## Known limitations

* The routing interface is undocumented and could change in a future Windows build.
* Some apps switch devices only after you pause and resume playback.
* Windows offers no per-app microphone volume.
* The equalizer only affects audio sent to the source device.

## Test status

The code type-checks for Windows (`cargo check`, `tsc`), builds with Vite, and the UI was tested with sample data.
Audio behaviour, the tray and the installers **still need testing on real Windows 10 and 11**.

## Open source

Fluent Sound is **fully open source** under the [MIT License](LICENSE). Issues and pull requests are welcome.

**Author:** [minhtrong67](https://github.com/minhtrong67)  
**AI support:** Claude Sonnet 5.5
