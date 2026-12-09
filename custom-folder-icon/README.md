<div align="center">

<img src="public/icon.png" width="112" alt="Custom Folder Icon logo" />

# Custom Folder Icon

**Give every folder its own look.** Change folder icons, colors, patterns and labels on Windows 10 and 11, in a native-feeling Fluent Design app.

[![License: MIT](https://img.shields.io/badge/license-MIT-2ea44f)](LICENSE)
![Platform](https://img.shields.io/badge/Windows-10%20%7C%2011-0067C0?logo=windows11&logoColor=white)
![Tauri](https://img.shields.io/badge/Tauri-2-24C8DB?logo=tauri&logoColor=white)
![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=white)
![Rust](https://img.shields.io/badge/Rust-backend-DEA584?logo=rust&logoColor=black)
![Open source](https://img.shields.io/badge/open%20source-100%25-brightgreen)

<br />

<img src="docs/screenshots/main-dark.png" alt="Custom Folder Icon, dark theme" width="880" />

</div>

<br />

## ✨ Highlights

| | |
|---|---|
| 🎨 **Full folder design** | 8 styles, solid / linear / radial fills, 7 patterns and ready-made color palettes. |
| 🧩 **8,000+ icons** | Material, Font Awesome, Lucide, app logos, emoji, or your own image. |
| 🔤 **Text on folders** | Short labels such as a version or status, drawn with your system font. |
| 📚 **Batch editing** | Drop in many folders and apply one design to all, or only the parts you pick. |
| 💾 **Presets** | 28 built-in looks. Save your own and share them as JSON. |
| 📌 **Permanent** | Uses the native `desktop.ini`, so icons survive restarts and follow the folder. |
| 🪟 **Feels like Windows** | Mica backdrop, light/dark theme, your Windows accent color, smooth motion. |
| ⚡ **Light and fast** | Small Rust backend, opens instantly, icon sets load only when needed. |

<div align="center">
<img src="docs/screenshots/main-light.png" alt="Light theme" width="49%" />
<img src="docs/screenshots/presets-dark.png" alt="Presets" width="49%" />
</div>

## 🚀 Quick start

**You need:** Windows 10/11 · [Node.js](https://nodejs.org) 20+ · [pnpm](https://pnpm.io) 10+ · [Rust](https://rustup.rs) (MSVC) · [WebView2](https://developer.microsoft.com/microsoft-edge/webview2/) (built into Windows 11)

```bash
pnpm install
pnpm dev        # run the app with hot reload
pnpm build      # create the installer in src-tauri/target/release/bundle
```

<details>
<summary>More scripts</summary>

```bash
pnpm web:dev    # UI only, in a browser (previews work, applying icons does not)
pnpm typecheck  # TypeScript check
```

This project uses **pnpm**. Please do not commit `package-lock.json` or `yarn.lock`.

</details>

## ⚙️ Settings

<img align="right" src="docs/screenshots/settings-dark.png" alt="Settings" width="46%" />

| Setting | Options |
|---|---|
| Theme | System · Light · Dark |
| Language | System · English · Tiếng Việt |
| Accent color | **Automatic** (your Windows accent), presets, or any custom color |
| On startup | Remember window size · Always maximized |
| Explorer | Optional right-click entry, one-click “Restart Explorer” |

The window uses the Windows 11 **Mica** backdrop. Where Mica is not available (for example Windows 10), the app switches to a solid background automatically.

<br clear="right" />

## 🔧 How it works

```mermaid
flowchart LR
    A[Design on canvas] --> B[Encode multi-size .ico]
    B --> C[Write icon + desktop.ini<br/>into the folder]
    C --> D[Notify Explorer<br/>to refresh]
    D --> E[Clean up old icon files]
```

1. The design is drawn on a canvas and encoded as a multi-size `.ico` (256 → 16 px).
2. The Rust backend writes a uniquely named icon file and updates `desktop.ini`. A new file name each time beats Explorer's icon cache, and the old icon is kept until the new one is in use.
3. Windows needs the folder to be read-only to honor `desktop.ini`; the app sets that attribute and tells Explorer to refresh right away.
4. **Restore** removes the icon entries (and `desktop.ini` when nothing else is left), then deletes the icon file.

## 🛍️ Publish to the Microsoft Store

The repository includes everything needed to package the app as MSIX:

| Path | What it is |
|---|---|
| `store-assets/listing/` | Partner Center images: app tile icons (300, 150, 71), box art (1080, 2160), poster art (720×1080, 1440×2160) |
| `store-assets/msix-assets/` | Package logos in every scale: Square44 / 71 / 150 / 310, Wide310x150, StoreLogo, SplashScreen, plus unplated taskbar sizes |
| `msix/AppxManifest.xml` | Manifest template, filled in with your Partner Center identity |
| `scripts/build-msix.ps1` | Builds and packs the `.msix` directly from the release build |
| `scripts/fix-msix-assets.ps1` | Swaps in the full logo set for a package made with MSIX Packaging Tool |

```powershell
pnpm build --no-bundle
.\scripts\build-msix.ps1 -IdentityName "<Package/Identity/Name>" `
                         -Publisher "<Package/Identity/Publisher>" `
                         -PublisherDisplayName "<Publisher display name>"
```

Upload the `.msix` from `src-tauri/target/msix`; the Store signs it for you. Requires the Windows 10/11 SDK (`makeappx.exe`).

**Already have a `setup.exe` and prefer MSIX Packaging Tool?** That works too. Package the installer, then run the logo fix so the Store gets the full set of sizes instead of the single logo the tool generates:

```powershell
pnpm build
# MSIX Packaging Tool: "Application package" > installer from src-tauri/target/release/bundle/nsis
# (tip: pass /S as installer arguments, and install the WebView2 runtime on the capture machine first)
.\scripts\fix-msix-assets.ps1 -Package "C:\path\to\CustomFolderIcon.msix"
```

> **Note:** Store (MSIX) apps cannot write the shell registry, so the Explorer right-click option is hidden automatically in that build. Everything else works the same.

## 🗂️ Project structure

```
src/                 React UI
  components/        panels, settings, toast, tooltip
  lib/               settings, i18n, icon sets, canvas rendering, .ico encoder
src-tauri/           Rust backend: desktop.ini, shell refresh, accent color, window setup
store-assets/        Microsoft Store artwork
msix/  scripts/      MSIX manifest template and packaging script
docs/screenshots/    images used in this README
```

## 🤝 Contributing

Custom Folder Icon is **free and open source**. Bug reports, ideas and pull requests are welcome.

1. Fork the repository and create a branch.
2. Run `pnpm install` and `pnpm dev`.
3. Make sure `pnpm typecheck` passes, then open a pull request with a short description.

## 📄 License

Released under the [MIT License](LICENSE). You may use, modify and distribute it freely, including commercially.

## 🙏 Credits

- Icons: [Material Design Icons](https://pictogrammers.com/library/mdi/) (Apache-2.0) · [Font Awesome Free](https://fontawesome.com) (CC BY 4.0) · [Simple Icons](https://simpleicons.org) (CC0) · [Lucide](https://lucide.dev) (ISC) · [Emojibase](https://emojibase.dev) (MIT)
- Built with [Tauri](https://tauri.app), [React](https://react.dev), [Tailwind CSS](https://tailwindcss.com) and [Vite](https://vite.dev).
- Made by **minhtrong67**, with code written by Claude Sonnet 5.5 from the author's prompts.
