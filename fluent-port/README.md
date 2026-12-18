# Fluent Port

A fast, lightweight **Windows** port monitor built with **Tauri 2 (Rust)**, **React**, **TypeScript**, **Vite**, **Tailwind CSS** and **Lucide Icons**, styled after Microsoft Fluent Design (Windows 11).

See which ports are listening, which process owns them, whether they are reachable from the network, and free a port with one click. Everything runs locally: no telemetry, no network calls.

## Features

- **Overview** – live counters, watched ports, items that need attention, busiest processes, and a "Check a port" box.
- **All ports** – every listening TCP/UDP endpoint with process name, PID, path, scope and insight. Search, filter by protocol / status / category, sort by any column.
- **Developer ports** – ~40 common dev ports (Vite, Next.js, Django, Postgres, Redis…) shown as occupied or available.
- **Exposed** – listeners reachable beyond localhost, with risk indicators and recommendations (can be turned off in Settings).
- **Connections** – optional inspection of established TCP connections (local/remote address, state, owning process). Only polled while the page is open.
- **Watchlist** – your own ports, saved locally and checked at every start; get notified when one becomes occupied or free.
- **Process management** – terminate a process (with confirmation), reveal its file in Explorer, copy port/PID. Detects administrator rights and offers *Restart as administrator*.
- **Fluent UI** – Light / Dark / System theme, **Mica / Mica Alt / Acrylic** window material, native title bar, custom dropdowns and switches, keyboard shortcuts.

## Keyboard shortcuts

| Keys | Action |
| --- | --- |
| `Ctrl + 1 – 6` | Switch page |
| `Ctrl + ,` | Settings |
| `Ctrl + F` or `/` | Focus search |
| `F5` / `Ctrl + R` | Refresh |
| `↑` `↓` | Move through the table |
| `Delete` | Terminate selected process |
| `Esc` | Close details |

## Requirements

- Windows 10 / 11 (Mica and Mica Alt need Windows 11; Windows 10 falls back to a solid background)
- [Node.js](https://nodejs.org) 20+ and [pnpm](https://pnpm.io)
- [Rust](https://rustup.rs) (stable, MSVC toolchain) and the Tauri prerequisites (WebView2 + Visual Studio Build Tools)

## Getting started

This project is one member of the shared Cargo workspace (`members = ["*/src-tauri"]`). Keep the folder next to your other Tauri projects so they share the single `./target` cache.

```bash
pnpm install
pnpm tauri dev        # run in development
pnpm tauri build      # NSIS installer, output in ../target/release/bundle
pnpm dev              # UI only in a browser, with mock data
```

> Tip: to see every process path and terminate elevated processes, run the app as administrator (the app can restart itself elevated from the banner or Settings).

## Performance notes

- Native Rust scanner on the Windows IP Helper API. A scan takes a few milliseconds, with no background threads.
- The backend returns a hash of the result; when nothing changed, the UI receives no list at all, so idle polling does no rendering.
- Polling is paused while the window is hidden or minimized. Interval is configurable (1–30 s) or can be switched off.
- Tables are virtualized, so thousands of connections only render the visible rows.
- Mica/Acrylic come from the OS (no CSS blur), the UI uses the system font (no web fonts), and the window is shown only after the first paint (no white flash).
- Release profile (workspace root): `opt-level = "s"`, LTO, `codegen-units = 1`, `strip`, `panic = "abort"`.

## Project layout

```
fluent-port/
├─ src/                 React UI (pages, components, lib)
│  ├─ lib/scanner.ts    polling controller (hash-based, visibility-aware)
│  ├─ lib/rows.ts       groups raw endpoints into port rows
│  └─ lib/insights.ts   exposure / risk explanations
└─ src-tauri/
   ├─ src/scan.rs       IP Helper tables, process snapshot, terminate, elevation
   └─ src/main.rs       Tauri commands, Mica/Acrylic via window-vibrancy
```

## Privacy

All data stays on your PC. Settings and your watchlist are stored in the WebView's local storage. Exposure hints describe how a port is bound; actual reachability also depends on Windows Firewall and your network.

---

Made by **minhtrong67** with AI support from Claude.
