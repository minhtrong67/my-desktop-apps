<div align="center">

<img src="src-tauri/icons/128x128@2x.png" width="120" alt="Fluent JSON logo">

# Fluent JSON

**A fast, offline JSON editor and toolbox for Windows, designed with Microsoft Fluent Design.**

[![License: MIT](https://img.shields.io/badge/License-MIT-0078D4?style=for-the-badge)](LICENSE)
[![Open Source](https://img.shields.io/badge/Open%20Source-100%25-2EA043?style=for-the-badge&logo=opensourceinitiative&logoColor=white)](#license)
[![Windows 10 | 11](https://img.shields.io/badge/Windows-10%20%7C%2011-0078D4?style=for-the-badge&logo=windows11&logoColor=white)](#installation)
[![Microsoft Store](https://img.shields.io/badge/Microsoft%20Store-ready-5E5E5E?style=for-the-badge&logo=microsoftstore&logoColor=white)](#publish-to-the-microsoft-store)

<br>

<img src="https://skillicons.dev/icons?i=tauri,rust,ts,vite,html,css&perline=6" alt="Tauri, Rust, TypeScript, Vite, HTML, CSS">

</div>

---

## ✨ Highlights

|  |  |
|---|---|
| 🧩 **Editor** | CodeMirror 6 with live error markers, folding, find and replace, tabs, session restore and drag and drop |
| 🌳 **Tree** | Lazy tree view with search, inline edit, copy path or value |
| 🔎 **Query** | JSONPath with filters, slices and history |
| 🔀 **Compare** | Structural change list and side by side diff |
| 🛡️ **Schema** | Validate against JSON Schema draft-07, 2019-09 and 2020-12, or generate a schema |
| 🔁 **Convert** | JSON ⇄ YAML, CSV, XML, and TypeScript types |
| 🧾 **JSON variants** | JSON, JSONC, JSON5, JSON Lines (NDJSON), GeoJSON, `.webmanifest` and `.har` files |
| 🎨 **Fluent look** | Mica, Mica Alt, Acrylic and Smoke window effects, system accent color, light and dark themes |
| ⚡ **Light** | Built on Tauri and the system WebView2. No bundled browser, no network, low memory use |

## 🧾 Supported formats

| Format | Extensions | How the app treats it |
|---|---|---|
| **JSON** | `.json` | Strict parsing with exact error positions. **Repair** fixes comments, trailing commas, single quotes and unquoted keys |
| **JSONC** | `.jsonc`, `tsconfig*.json`, `jsconfig*.json`, `.code-workspace` | Comments and trailing commas are valid. Formatting asks before removing comments |
| **JSON5** | `.json5` | Comments, single quotes, unquoted keys, trailing commas and `+1` style numbers are valid |
| **JSON Lines** | `.jsonl`, `.ndjson` | One value per line. Errors point to the exact line. Format and Minify keep one compact record per line. Tree, query, compare and convert see the file as an array. Pasted text that is clearly JSON Lines is detected too |
| **GeoJSON, Web manifest, HAR** | `.geojson`, `.webmanifest`, `.har` | Regular JSON with their own extensions, so they open and associate like any JSON file |

The status bar shows the format and, for JSON Lines, the number of records.

## 🪟 Window effects

Pick one in **Settings → Appearance → Window effect**. The default is **Mica**.

| Effect | What it is | Best for |
|---|---|---|
| **Mica** | Soft material tinted by your desktop wallpaper. Sampled once, so it is cheap | Main app window |
| **Mica Alt** | A deeper, higher-contrast Mica that separates the tab strip from the content | Apps with a tabbed title bar |
| **Acrylic** | Frosted glass that blurs what is behind the window in real time | A glassy look (uses more resources) |
| **Smoke** | A clear window under a dark translucent veil, no blur, the same in light and dark mode | A dimmed, focused look |

Mica and Mica Alt need Windows 11. Acrylic and Smoke also work on Windows 10 1809+. When an effect is unavailable the app falls back to solid Fluent surfaces.

## ⚙️ Personalization

| Setting | Options |
|---|---|
| Language | English, Tiếng Việt, System |
| Theme | Light, Dark, System |
| Accent color | **Automatic** (follows Windows, on by default), 15 Microsoft colors, custom |
| Text size | Small, Medium, Large |
| Font | System font (not configurable) |
| Window effect | Mica, Mica Alt, Acrylic, Smoke |
| On startup | Remember size and position, or always maximized |

The app has its own title bar, so every effect reaches the top edge of the window.

## ⌨️ Shortcuts

| Action | Keys |
|---|---|
| New · Open · Save · Save as · Close tab | `Ctrl+N` · `Ctrl+O` · `Ctrl+S` · `Ctrl+Shift+S` · `Ctrl+W` |
| Command palette | `Ctrl+K` |
| Next · previous tab | `Ctrl+Tab` · `Ctrl+Shift+Tab` |
| Format · minify | `Alt+Shift+F` · `Alt+Shift+M` |
| Find and replace | `Ctrl+F` |
| Switch view | `Ctrl+1` … `Ctrl+5` |
| Settings | `Ctrl+,` |

## 📦 Installation

Download `Fluent JSON_<version>_x64-setup.exe` from the releases page and run it. It installs per user and needs no administrator rights.

**Requirements:** Windows 10 or 11 with the WebView2 runtime (preinstalled on Windows 11).

## 🛠️ Development

**Prerequisites:** [Node.js](https://nodejs.org) 18+, [pnpm](https://pnpm.io), [Rust](https://rustup.rs) (stable) and the [Tauri prerequisites](https://tauri.app/start/prerequisites/).

```bash
pnpm install        # install dependencies
pnpm dev            # run the desktop app with hot reload
pnpm build          # build the installer
```

| Command | Purpose |
|---|---|
| `pnpm vite:dev` | Frontend only, in a browser (no native effects) |
| `pnpm vite:build` | Type-check and build the frontend |
| `python scripts/generate-icons.py` | Regenerate app, installer and Store icons (`pip install pillow`) |

The installer is written to `src-tauri/target/release/bundle/nsis/` (or to the workspace `target/` folder when the project is part of a Cargo workspace).

## 🏪 Publish to the Microsoft Store (MSIX)

The Store package is built from the command line with [`msix/build-msix.ps1`](msix/build-msix.ps1). No MSIX Packaging Tool is needed.

**Requirements:** the Windows 10/11 SDK (`makeappx`, `makepri`, `signtool`).

**1. Build and test locally** with a test certificate (the publisher in the manifest is taken from the certificate):

```powershell
pnpm install
pnpm build
.\msix\new-test-cert.ps1      # once; or copy the test-cert.pfx you already use. Run elevated once to trust it
.\msix\build-msix.ps1 -Version 2.0.0.0 -SkipBuild -Pfx .\msix\test-cert.pfx -PfxPassword test1234
Add-AppxPackage .\msix\out\FluentJSON_2.0.0.0_x64.msix

# remove it again
Get-AppxPackage minhtrong67.FluentJSON | Remove-AppxPackage
```

**2. Build the package for the Store** (unsigned, the Store signs it):

```powershell
# once: copy Package/Identity/Publisher from Partner Center into msix\identity.json
.\msix\build-msix.ps1 -Version 2.0.0.0 -SkipBuild
```

Upload `msix\out\FluentJSON_2.0.0.0_x64.msix` in Partner Center. The last part of the version must be `0`. Store logos for the listing page are in [`store/`](store).

| Item | Where |
|---|---|
| Package identity and publisher | [`msix/identity.json`](msix/identity.json) |
| Manifest (file associations, capabilities) | [`msix/AppxManifest.template.xml`](msix/AppxManifest.template.xml) |
| App, tile and file icons (all scales, unplated) | [`msix/assets/`](msix/assets), generated by `scripts/generate-icons.py` |

The app uses the WebView2 runtime that ships with Windows 11 and current Windows 10.

## 🧱 Tech stack

<div align="center">

| | | | | | |
|:-:|:-:|:-:|:-:|:-:|:-:|
| <img src="https://skillicons.dev/icons?i=tauri" width="48"><br>**Tauri 2** | <img src="https://skillicons.dev/icons?i=rust" width="48"><br>**Rust** | <img src="https://skillicons.dev/icons?i=ts" width="48"><br>**TypeScript** | <img src="https://skillicons.dev/icons?i=vite" width="48"><br>**Vite** | <img src="https://skillicons.dev/icons?i=css" width="48"><br>**Fluent CSS** | <img src="https://skillicons.dev/icons?i=pnpm" width="48"><br>**pnpm** |

</div>

Also used: [CodeMirror 6](https://codemirror.net) (editor), [Ajv](https://ajv.js.org) (schema validation, loaded on first use), [js-yaml](https://github.com/nodeca/js-yaml) (YAML) and [Lucide](https://lucide.dev) (icons).

## 📁 Project structure

```text
fluent-json/
├── index.html               # app shell
├── public/                  # static assets
├── scripts/generate-icons.py
├── msix/                    # MSIX packaging scripts, manifest and icon assets
├── store/                   # Microsoft Store listing art
├── src/
│   ├── main.ts              # bootstrap, tabs, toolbar, status bar, shortcuts
│   ├── docs.ts, editor.ts   # open documents and the CodeMirror wrapper
│   ├── json.ts, jsonpath.ts, convert.ts, diff.ts
│   ├── theme.ts, settings.ts, i18n.ts
│   ├── ui.ts, icons.ts, palette.ts, tooltip.ts, tauri.ts
│   ├── views/               # welcome, tree, query, compare, convert, schema, settings
│   └── styles/              # tokens and window effects, shell, views, code fonts
└── src-tauri/               # Rust shell, icons, installer configuration
```

## 🤝 Contributing

Issues and pull requests are welcome. Please run `pnpm vite:build` before opening a pull request.

## 📄 License

Fluent JSON is **free and open source software**, released under the [MIT License](LICENSE).

---

<div align="center">

Made with ❤️ by **minhtrong67** · AI assistant: **Claude Sonnet 5.5**

</div>
