# Fluent Drop

A shelf for your files, links and text, designed for Windows 11 (Fluent Design). Built with Tauri 2 + Rust + React.

- Shake the mouse while dragging (or press **Ctrl+Alt+D**) to open an always-on-top shelf.
- Drop files and folders, paste images, links and text (Ctrl+V), then drag them out where you need them.
- Name a shelf, give it a color, close it and open it again later from the library.
- Settings: language (English, Tiếng Việt, System), theme, accent color (automatic by default), text size, background effect (Mica, Mica Alt, Acrylic, Smoke), window size behavior, shake options.

## Run

```bash
pnpm install
pnpm dev      # development
pnpm build    # installer in <workspace>/target/release/bundle
```

This project is a member of the Cargo workspace in the parent folder (`*/src-tauri`), so it shares the `./target` build cache.

## Notes

- Effect previews in Settings are drawn with CSS. To show real screenshots, put `mica.png`, `micaalt.png`, `acrylic.png`, `smoke.png` in `src/assets/effects/`.
- Dropping text or links dragged from a browser is not possible on Windows while file drop is enabled; paste them (Ctrl+V) or use the **+** button instead.
- Data is stored in `%APPDATA%\com.minhtrong67.fluentdrop`.
