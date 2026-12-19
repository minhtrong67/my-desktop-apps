<div align="center">

<img src="screenshots/app-icon.png" width="112" alt="Fluent Port logo" />

# Fluent Port

**See what is listening on your PC, and free any port in one click.**

A fast, lightweight Windows port monitor with a Microsoft Fluent Design interface.

<img src="https://skillicons.dev/icons?i=tauri,rust,react,ts,vite,tailwind,pnpm&theme=light" alt="Tauri, Rust, React, TypeScript, Vite, Tailwind CSS, pnpm" />

![Platform](https://img.shields.io/badge/Windows-10%20%7C%2011-0078D4?logo=windows11&logoColor=white)
![Tauri](https://img.shields.io/badge/Tauri-2-24C8DB?logo=tauri&logoColor=white)
![Rust](https://img.shields.io/badge/Rust-stable-000000?logo=rust&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![Privacy](https://img.shields.io/badge/privacy-100%25%20local-2EA043)

</div>

<br />

<table>
  <tr>
    <td><img src="screenshots/01-overview.png" alt="Overview" /></td>
    <td><img src="screenshots/02-ports.png" alt="All ports with details panel (dark)" /></td>
  </tr>
  <tr>
    <td><img src="screenshots/03-developer.png" alt="Developer ports (Vietnamese UI)" /></td>
    <td><img src="screenshots/04-exposed.png" alt="Exposed ports (dark)" /></td>
  </tr>
</table>

<sub>Screenshots are rendered from the UI with sample data.</sub>

## ✨ Highlights

| | |
| :-- | :-- |
| 📡 **Live port monitor** | Every listening TCP/UDP endpoint, auto-refreshed, with process, PID and path |
| 🧑‍💻 **Developer ports** | ~40 common dev ports (Vite, Next.js, Django, Postgres, Redis…) marked free or occupied |
| 🛡️ **Exposure insights** | Spot ports reachable beyond localhost, with plain-language advice |
| 🔌 **Free a port** | Terminate the owning process with confirmation, or reveal its file in Explorer |
| 👀 **Watchlist** | Track your own ports and get notified when they become occupied or free |
| 🌐 **Connections** | Optional view of established TCP connections |
| 🎨 **Fluent UI** | Mica backdrop, Light / Dark / System theme, English and Tiếng Việt |
| 🔒 **Private** | No telemetry, no network calls, settings stay on your PC |

## 🧰 Tech stack

<table>
  <tr>
    <td align="center"><img src="https://skillicons.dev/icons?i=tauri" width="48" /><br /><sub>Tauri 2</sub></td>
    <td align="center"><img src="https://skillicons.dev/icons?i=rust" width="48" /><br /><sub>Rust</sub></td>
    <td align="center"><img src="https://skillicons.dev/icons?i=react" width="48" /><br /><sub>React</sub></td>
    <td align="center"><img src="https://skillicons.dev/icons?i=ts" width="48" /><br /><sub>TypeScript</sub></td>
    <td align="center"><img src="https://skillicons.dev/icons?i=vite" width="48" /><br /><sub>Vite</sub></td>
    <td align="center"><img src="https://skillicons.dev/icons?i=tailwind" width="48" /><br /><sub>Tailwind CSS</sub></td>
    <td align="center"><img src="https://skillicons.dev/icons?i=pnpm" width="48" /><br /><sub>pnpm</sub></td>
  </tr>
</table>

Icons by [Lucide](https://lucide.dev).

## 🚀 Getting started

**Requirements:** Windows 10/11 · [Node.js](https://nodejs.org) 20+ · [pnpm](https://pnpm.io) · [Rust](https://rustup.rs) (MSVC toolchain) · WebView2 and Visual Studio Build Tools

This project is a member of the shared Cargo workspace (`members = ["*/src-tauri"]`), so keep the folder next to your other Tauri apps to share one `./target` cache.

```bash
pnpm install
pnpm tauri dev      # develop
pnpm tauri build    # NSIS installer -> ../target/release/bundle/nsis
pnpm dev            # UI only in a browser, with sample data
```

> Run the app as administrator to see every process path and to end elevated processes. It can restart itself elevated from the banner or Settings.

## ⌨️ Shortcuts

| Keys | Action | Keys | Action |
| :-- | :-- | :-- | :-- |
| `Ctrl` `1`–`6` | Switch page | `F5` / `Ctrl` `R` | Refresh |
| `Ctrl` `,` | Settings | `↑` `↓` | Move in table |
| `Ctrl` `F` / `/` | Search | `Delete` | Terminate selected |
| `Esc` | Close details | | |

## ⚡ Performance

- **Native scanner**: Rust on the Windows IP Helper API, a few milliseconds per scan, no background threads.
- **Zero-cost idle**: the backend returns a hash; when nothing changed the UI receives and renders nothing.
- **Pauses when hidden**: polling stops while the window is minimized. Interval is 1–30 s or off.
- **Virtualized tables**: only visible rows exist in the DOM, so thousands of connections stay smooth.
- **Light by design**: Mica from the OS (no CSS blur), system font, transform/opacity-only animations, window shown after first paint (no flash).
- **Small binary**: `opt-level = "s"`, LTO, `strip`, `panic = "abort"` from the workspace profile. No `@tauri-apps/api` package, so npm and crate versions can never drift apart.

## 🗂️ Project layout

```
fluent-port/
├─ src/                    React UI
│  ├─ lib/scanner.ts       polling controller (hash-based, visibility-aware)
│  ├─ lib/rows.ts          groups raw endpoints into port rows
│  ├─ lib/insights.ts      exposure explanations
│  └─ lib/locales/vi.ts    Vietnamese dictionary
├─ src-tauri/
│  ├─ src/scan.rs          IP Helper tables, process snapshot, terminate, elevation
│  ├─ src/main.rs          Tauri commands, Mica via window-vibrancy
│  └─ icons/               .ico (16–256 px), PNG and Store logos
└─ screenshots/
```

## 🔐 Privacy

Everything stays on your PC. Exposure hints describe how a port is bound; actual reachability also depends on Windows Firewall and your network.

<div align="center">

Made by **minhtrong67** with AI support from Claude.

</div>
