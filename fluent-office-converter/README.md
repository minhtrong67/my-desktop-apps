# Fluent Office Converter

![Tauri](https://img.shields.io/badge/Tauri_2-24C8DB?logo=tauri&logoColor=white) ![React](https://img.shields.io/badge/React_19-20232A?logo=react) ![Vite](https://img.shields.io/badge/Vite_7-646CFF?logo=vite&logoColor=white) ![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white) ![Tailwind](https://img.shields.io/badge/Tailwind_4-06B6D4?logo=tailwindcss&logoColor=white) ![Rust](https://img.shields.io/badge/Rust-000000?logo=rust)

Offline batch converter for office documents, spreadsheets, presentations, PDFs and images, in Fluent Design.

## Requirements
Node.js, pnpm, Rust, WebView2. No office suite or other external program is needed.

## Run
Put this folder next to the workspace `Cargo.toml`, then:

    pnpm install
    pnpm tauri dev
    pnpm tauri build

## Formats
| Input | Output |
|---|---|
| DOCX, DOCM, ODT, PPTX, PPTM, ODP | PDF, DOCX, TXT, HTML |
| XLS, XLSX, XLSM, ODS, CSV | PDF, XLSX, CSV, HTML, TXT, DOCX |
| TXT, MD | PDF, DOCX, HTML |
| PDF | DOCX (editable or keep layout), XLSX, TXT, HTML, PNG; merge, split |
| PNG, JPG, BMP | PDF, DOCX |

Office files are converted by content: text, headings and tables. Fonts, colors, embedded pictures and the original layout are not kept. Legacy DOC, PPT and RTF are not supported.

## Screenshots
Add 4 images to `screenshots/`.

## About
Open source. Author: [minhtrong67](https://github.com/minhtrong67). AI support: Claude Sonnet 5.5.
