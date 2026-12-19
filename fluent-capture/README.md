# Fluent Capture

> **Capture anything. Instantly.**
> A fast, private screenshot utility for Windows 11 in Microsoft Fluent Design.

Tauri 2 · SolidJS 2.0.5 · TypeScript · Tailwind CSS 4 · Vite · Rust (`windows` crate) · Lucide icons · pnpm

## Status (read this first)

This is **phase 1–5 of the spec** (screenshot engine, markup, editor, pin, OCR, colour picker, history, settings, tray).
**Screen recording, the clip editor and GIF export are not in this build** (planned phase 6); the UI says so explicitly.

Verified in the build environment (Linux, no Windows machine available):

| Check | Result |
|---|---|
| `cargo check --target x86_64-pc-windows-msvc` (Rust 1.100, `windows` 0.62) | passes |
| `tsc --noEmit`, `vite build` | pass |
| `pnpm test` – 10 tests: Solid 2 runtime render of Home/Settings/History, overlay selection → markup → binary `finish_capture`, annotation engine (move/resize/rotate/undo, blur/pixelate/redact change real pixels, crop/rotate/flip/resize), OCR helpers | pass |

**Not yet run on real Windows 11 hardware:** global hook, GDI capture, Windows OCR, tray, NSIS installer, multi-monitor/DPI behaviour.
Expect to fix small things on the first `pnpm dev`. No performance numbers are claimed.

## Run

```powershell
pnpm install
pnpm dev        # tauri dev
pnpm build      # NSIS installer in ../target/release/bundle/nsis (shared workspace target)
pnpm test       # frontend tests
```
Requirements: Windows 11 22H2+, Rust (stable), Node 20+, pnpm, WebView2 (included in Windows 11).
The project lives in your Cargo workspace (`members = ["*/src-tauri"]`), so it shares `./target`.

## Features

- **Instant capture**: a hidden overlay window per monitor stays loaded. On a shortcut the screen is grabbed first (GDI `BitBlt` + `CAPTUREBLT`, so menus, tooltips, Start and toasts are included), the image is served as an uncompressed BMP through a custom `capture://` protocol (no encode, no base64), and the overlay is shown only after the image is decoded (no flicker).
- **Modes**: rectangle (handles, magnifier, pixel coordinates, arrow-key nudge, Ctrl+arrows resize, magnetic snapping to window edges), window (hover highlight with title and size), full screen (per monitor), freeform (masked, transparent PNG).
- **Quick Markup**: pen, highlighter, eraser, rectangle, oval, line, arrow, text, blur, pixelate, solid redaction. Objects stay editable (move, resize, rotate, re-edit text) with undo/redo until export. Blur/pixelate/redact are rendered from the real pixels, so they are in every exported image.
- **Actions**: copy, save (PNG/JPEG + quality), pin, open in editor, extract text. With Quick Markup off, releasing the mouse finishes the capture using the auto-copy/auto-save settings.
- **Editor**: zoom, pan (Alt/middle drag), crop, rotate, flip, resize, annotations, pixel colour picker, copy, save as, pin.
- **Pin**: always on top, drag, resize, Ctrl+wheel zoom, Shift+wheel opacity, right-click menu, double-click/Esc to close, many pins.
- **Text extractor**: Windows.Media.Ocr (local, installed languages), word selection, copy all / without line breaks / selection, auto-copy, QR decoding (never opened automatically), email and phone detection with one-click redaction.
- **Colour picker**: magnifier, HEX/RGB, click copies HEX, Ctrl+click RGB, Shift+click keeps picking.
- **History**: lists the screenshot/recording folders (no copies), cached JPEG thumbnails generated on demand, search, filter, sort, open, copy, save as, reveal, delete to Recycle Bin (with confirmation).
- **Settings**: theme (system/light/dark), language (EN/VI/system), start with Windows, tray, shortcuts (modifiers + key, enable, conflict detection, pause, restore), screenshot, OCR, privacy, about.
- **Windows 11**: Mica Alt (`Effect::Tabbed`), accent colour from `UISettings`, High Contrast (`forced-colors`) and reduced-motion CSS.

## Shortcuts

| Default | Action |
|---|---|
| Win+Shift+S, PrtScn | Screenshot |
| Win+Shift+T | Text extractor |
| Win+Shift+C | Colour picker |
| Win+Shift+R | Recording (reserved, not implemented) |
| Alt+PrtScn | Windows keeps its own behaviour; Fluent Capture only shows a confirmation toast |

`RegisterHotKey` cannot claim Windows-reserved combinations, so a **low-level keyboard hook** (`WH_KEYBOARD_LL`) is used; handled combinations are swallowed and a dummy key tap prevents the Start menu from opening after Win+… .
Limits: no events while an **elevated** window has focus (UIPI); Win+L and Ctrl+Alt+Del can never be intercepted. If the Snipping Tool still reacts to PrtScn, disable "Use the Print screen button to open screen capture" in Windows Settings > Accessibility > Keyboard.

## Architecture

```
src/                       SolidJS 2 frontend, one bundle, code-split per window
  windows/  Home · Overlay · Editor · Pin       (chosen by Tauri window label)
  features/markup/  engine.ts (annotation model + rendering) · ToolStrip.tsx
  pages/  Home · History · Editor · Recordings · Settings
  lib/    ipc.ts (typed commands) · app.ts (settings, theme, toasts) · i18n.ts · icons.tsx
src-tauri/src/
  capture.rs   monitors, GDI grab, window list          shortcuts.rs  keyboard hook
  wnd.rs       Home/overlay/pin/editor lifecycle        ocr.rs        Windows OCR + QR (rqrr)
  commands.rs  IPC commands (structured AppError)       history.rs / sys.rs / tray.rs / settings.rs
```
Memory strategy: the Home window is **destroyed** when closed to the tray (its WebView is freed); only the hidden overlay(s) stay resident; frozen screen images are dropped as soon as a capture ends; thumbnails are cached on disk.
IPC: images move as raw binary (`invoke(cmd, Uint8Array, {headers})` and the `capture://` protocol), never as base64.

## Known limitations

- Overlay selection is per monitor (a selection cannot span two monitors).
- GDI capture: windows that block capture (`WDA_EXCLUDEFROMCAPTURE`, DRM) appear black; HDR monitors are captured as the SDR desktop.
- Capture delay has no on-screen countdown yet.
- Language switch changes UI text; tray labels follow it after settings are saved.
- Blur/pixelate preview is recomputed per frame; very large captures with many blur regions can feel heavy.

## Privacy

No telemetry, analytics, accounts, cloud, remote OCR or update checks. The CSP only allows local origins. Captured content is never logged.

## Credits & license

Made by **minhtrong67** with Claude (AI support). MIT. Repository link in *Settings → About* is a placeholder: edit `SettingsPage.tsx`.
