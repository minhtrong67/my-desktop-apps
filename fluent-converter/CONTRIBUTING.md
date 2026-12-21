# Contributing

Fluent Converter is 100 % open source (MIT) — issues and pull requests are welcome.

## Setup
```powershell
pnpm install
pnpm tauri dev
```
Requirements: Node.js 20+, pnpm, Rust stable (MSVC toolchain), WebView2.

## Before you open a pull request
```powershell
pnpm typecheck            # strict TypeScript
pnpm test                 # UI smoke tests (jsdom, mocked Tauri)
cargo test -p fluent-converter   # backend tests (run from the Cargo workspace root)
```
- Keep new converters honest: never report success without verifying the produced file, never fake progress.
- Declare every supported format in `src-tauri/src/formats.rs` – the UI reads its format lists from there.
- UI strings live in `src/lib/i18n.ts` (English + Vietnamese).
- Regenerate icons with `python scripts/make-icons.py` after editing the SVGs in `assets/`.
