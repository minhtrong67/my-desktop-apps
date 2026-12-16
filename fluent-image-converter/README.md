<p align="center"><img src="app-icon.svg" width="96" alt="logo"></p>
<h1 align="center">Fluent Image Converter</h1>
<p align="center">Open-source image converter for Windows with Fluent Design.</p>
<p align="center">
<img src="https://img.shields.io/badge/Tauri-2-24C8DB?logo=tauri&logoColor=white" alt="Tauri">
<img src="https://img.shields.io/badge/Rust-2021-000?logo=rust" alt="Rust">
<img src="https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black" alt="React">
<img src="https://img.shields.io/badge/Vite-7-646CFF?logo=vite&logoColor=white" alt="Vite">
<img src="https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white" alt="TypeScript">
<img src="https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white" alt="Tailwind CSS">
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
- Reads PNG, JPG, WebP, BMP, GIF, TIFF, ICO, SVG, TGA, QOI, PNM
- Writes PNG, JPG, WebP, AVIF, BMP, GIF, TIFF, ICO, TGA, QOI, PPM, PDF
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


## Build
`pnpm build` creates the installer in `target/release/bundle/nsis/` (setup and uninstaller both carry the app icon).

## Store assets
Logos for Microsoft Partner Center are in `store-assets/` (poster 720x1080 and 1440x2160, box art 1080 and 2160, tiles 300, 150, 71).

## Credits
Author: **minhtrong67** · AI support: **Claude Sonnet 5.5**

## License
Fully open source under [MIT](LICENSE).
