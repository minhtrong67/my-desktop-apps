# Fluent Battery

Windows laptop battery monitor — Tauri 2, SolidJS 2.0.5, TypeScript, Rust, SQLite.

## Run
```
pnpm install
pnpm tauri dev
pnpm tauri build   # NSIS installer
```
Place this folder in your Desktop monorepo; the root `Cargo.toml` (`members = ["*/src-tauri"]`) picks it up automatically.

## What is read and from where
- Live level, power source, voltage, charge/discharge rate: `GetSystemPowerStatus` + WMI (`root/wmi`).
- Design capacity, manufacturer, serial, chemistry, cycle count, capacity history, recent usage: parsed from `powercfg /batteryreport` (no admin needed), cached and refreshed from Diagnostics.
- Anything a device does not report is shown as "—" / "Not reported", never invented.

## Notes
- Data: `GetSystemPowerStatus` + WMI (`root/wmi` Battery* classes). Values a device does not expose show "Not Available".
- Charging limits cannot be set via standard Windows APIs, so no fake controls are provided.
- Mica requires Windows 11; Windows 10 falls back to a translucent background.

## Version notes
- npm `@tauri-apps/*` packages are pinned to the same minor as the crates in the shared workspace `Cargo.lock` (tauri 2.12, plugin-dialog 2.8). If you later run `cargo update`, bump the npm packages to the same minors.
- `rusqlite` is 0.37 to match the other workspace members that bundle SQLite (only one `libsqlite3-sys` version may exist in a workspace).

## Screenshots
Rendered with sample data (not a real device).

| | |
|---|---|
| ![Dashboard](screenshots/01-dashboard.png) | ![Battery Health](screenshots/02-battery-health.png) |
| ![History](screenshots/03-battery-history.png) | ![Diagnostics](screenshots/04-diagnostics.png) |
