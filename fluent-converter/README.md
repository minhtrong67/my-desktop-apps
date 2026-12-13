<p align="center"><img src="app-icon.svg" width="96" alt="logo"></p>
<h1 align="center">Fluent Converter</h1>
<p align="center">Open-source file converter for Windows with Fluent Design.</p>
<p align="center">
<img src="https://img.shields.io/badge/Tauri-2-24C8DB?logo=tauri&logoColor=white" alt="Tauri">
<img src="https://img.shields.io/badge/Rust-2021-000?logo=rust" alt="Rust">
<img src="https://img.shields.io/badge/JavaScript-ES2022-F7DF1E?logo=javascript&logoColor=black" alt="JavaScript">
<img src="https://img.shields.io/badge/pnpm-F69220?logo=pnpm&logoColor=white" alt="pnpm">
<img src="https://img.shields.io/badge/FFmpeg-007808?logo=ffmpeg&logoColor=white" alt="FFmpeg">
<img src="https://img.shields.io/badge/LibreOffice-18A303?logo=libreoffice&logoColor=white" alt="LibreOffice">
<img src="https://img.shields.io/badge/License-MIT-blue" alt="MIT">
</p>

## Screenshots
| Home | Converting |
|---|---|
| ![Home](screenshots/home.png) | ![Converting](screenshots/converting.png) |
| **Settings** | **Light theme** |
| ![Settings](screenshots/settings.png) | ![Light](screenshots/light.png) |

## Features
- Images, video, audio, Office and PDF, in batches
- Drag and drop; existing files are never overwritten
- Mica, Mica Alt, Acrylic and Smoke; auto accent color
- English and Vietnamese

## Requirements
Images work out of the box. For other formats:
```sh
winget install Gyan.FFmpeg
winget install TheDocumentFoundation.LibreOffice
winget install oschwartz10612.Poppler
```

## Development
The folder sits inside a shared Cargo workspace.
```sh
pnpm install
pnpm icon
pnpm dev
pnpm build
```

## Credits
Author: **minhtrong67** · AI support: **Claude Sonnet 5.5**

## License
Fully open source under [MIT](LICENSE).
