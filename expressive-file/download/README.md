# download/

Put the Windows installer here so the **Download** button on the landing page (`index.html`) works.

1. Build the app: `npm run build`
2. Copy the installer from `target/release/bundle/nsis/` (workspace root) — it is named like `Expressive File_1.2.0_x64-setup.exe`
3. Paste it into this folder and rename it to **`Expressive-File-Setup.exe`**

The landing page links to `download/Expressive-File-Setup.exe`. To use another file name, change the
`DOWNLOAD_FILE` constant at the top of the `<script>` block in `index.html`.

## Portable build (optional)

`npm run build:portable` builds the app without an installer and copies `expressive-file.exe` here as **`Expressive-File-Portable.exe`**. The landing page offers it as the second download button.
