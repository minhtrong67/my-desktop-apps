<p align="center"><img src="app-icon.svg" width="96" alt="logo"></p>
<h1 align="center">Fluent Image Converter</h1>
<p align="center">Open-source image converter for Windows with Fluent Design.</p>
<p align="center">
<img src="https://img.shields.io/badge/Tauri-2-24C8DB?logo=tauri&logoColor=white" alt="Tauri">
<img src="https://img.shields.io/badge/Rust-2021-000?logo=rust" alt="Rust">
<img src="https://img.shields.io/badge/JavaScript-ES2022-F7DF1E?logo=javascript&logoColor=black" alt="JavaScript">
<img src="https://img.shields.io/badge/pnpm-F69220?logo=pnpm&logoColor=white" alt="pnpm">
<img src="https://img.shields.io/badge/License-MIT-blue" alt="MIT">
</p>

## Screenshots
| Home | Converting |
|---|---|
| ![Home](screenshots/home.png) | ![Converting](screenshots/converting.png) |
| **Settings** | **Light theme** |
| ![Settings](screenshots/settings.png) | ![Light](screenshots/light.png) |

## Features
- PNG, JPG, WebP, BMP, GIF, TIFF and ICO, plus image to PDF
- Batch conversion with progress; existing files are never overwritten
- Keeps camera orientation; adjustable JPG quality
- Mica, Mica Alt, Acrylic and Smoke; auto accent color
- English and Vietnamese
- Nothing else to install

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
