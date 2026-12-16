<div align="center">

<img src="public/icon.svg" width="96" alt="Fluent Recorder" />

# Fluent Recorder

A simple, fast screen recorder for Windows 10 and 11, with a native Fluent Design look.
No watermark. Free and open source.

<p>
  <img src="https://skillicons.dev/icons?i=tauri,rust,react,ts,vite,tailwind&theme=dark" alt="Tauri, Rust, React, TypeScript, Vite, Tailwind CSS" />
</p>

</div>

## Screenshots

| Record | Library |
| :---: | :---: |
| ![Record](screenshots/record.png) | ![Library](screenshots/library.png) |
| **Settings** | **Background effects** |
| ![Settings](screenshots/settings.png) | ![Effects](screenshots/effects.png) |

## Features

- **Screen or window**: record a whole display or a single app window.
- **Audio**: microphone, system sound, or both. Volume boost up to 400%.
- **Quality**: up to 1080p and beyond at 30 or 60 fps. Bitrate control.
- **Formats**: MP4 with H.264 or H.265 (falls back to H.264 if H.265 is missing).
- **Timer**: start after a delay and stop automatically.
- **Shortcut**: start and stop from anywhere (`Ctrl + Shift + R` by default, changeable).
- **Library**: play, show in folder, or delete recordings.
- **Private**: hides its own window from the recording.
- **Native ARM64** build supported.

### Look and feel

- Fluent Design with an integrated title bar.
- Language: System, English, Tiếng Việt.
- Theme: System, Light, Dark.
- Accent color: Automatic (from your wallpaper, on by default) or any Microsoft color.
- Text size: Small, Medium, Large. System font only.
- Background: Mica (default), Mica Alt, Acrylic, Smoke.
- Window: remember size, or always open maximized.

## Performance

- Frames above the chosen frame rate are dropped before encoding (less CPU, GPU and RAM).
- The window opens only after the first frame is drawn. No empty window, no flash.
- The wallpaper is decoded once for the automatic accent color, and again only when it changes.
- No UI framework runtime beyond React. Theme changes only update CSS variables.
- WebView2 runs in low-memory mode. Timers stop while the window is hidden.
- Tip for `pnpm dev`: debug builds run capture and encoding unoptimized. Add this to the workspace `Cargo.toml` to dev-build dependencies with full speed:

```toml
[profile.dev.package."*"]
opt-level = 3
```

Measure memory with `pnpm build --no-bundle` and the release exe.

## How it works

| Part | Technology |
| --- | --- |
| Screen capture | Windows Graphics Capture (`windows-capture`) |
| Encoding | Media Foundation, hardware accelerated when available |
| Audio | WASAPI through `cpal` (microphone and loopback), mixed at 48 kHz |
| Window effects | DWM backdrops (`window-vibrancy`) |
| App shell | Tauri 2 |
| Interface | React, TypeScript, Vite, Tailwind CSS 4, Radix UI (WinUI 3 style) |

## Develop

Requirements: Windows 10 (1903+) or 11, [Rust](https://rustup.rs), Node.js, `pnpm`, WebView2.

```powershell
pnpm install
pnpm dev            # run the app
pnpm build          # installer
pnpm build --no-bundle   # exe only (used for MSIX)
```

Unit tests for the audio, color and MP4 helpers:

```powershell
cargo test -p fluent-recorder
```

## Microsoft Store (MSIX)

```powershell
pnpm install
pnpm build --no-bundle
Unblock-File .\msix\build-msix.ps1

# Test build (signed), then install it
.\msix\build-msix.ps1 -Version 1.0.0.0 -SkipBuild -Pfx .\msix\test-cert.pfx -PfxPassword test1234
Add-AppxPackage .\msix\out\FluentRecorder_1.0.0.0_x64.msix
Get-AppxPackage *FluentRecorder* | Remove-AppxPackage

# Store build (unsigned)
.\msix\build-msix.ps1 -Version 1.0.0.0 -SkipBuild
```

Set `-IdentityName`, `-Publisher` and `-PublisherDisplayName` to the values from Partner Center.

## Credits

- Author: [minhtrong67](https://github.com/minhtrong67)
- AI support: Claude Sonnet 5.5

## License

Open source. See the repository for details.
