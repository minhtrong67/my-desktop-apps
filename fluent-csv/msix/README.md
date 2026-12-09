# Microsoft Store package

| Folder / file | Purpose |
|---|---|
| `Assets/` | All icon sizes the manifest needs: scales 100–400 %, `targetsize` and `unplated` variants for the taskbar, Start, File Explorer and Alt+Tab |
| `store/` | Store logos for Partner Center: poster 720×1080 and 1440×2160, box art 1080 and 2160, app tile 300, 150 and 71 (transparent background) |
| `AppxManifest.xml` | Manifest template (CSV and TSV file associations) |
| `build-msix.ps1` | Builds the exe and the `.msix` |

1. In Partner Center reserve the name, then copy **Package/Identity/Name** and **Publisher** into `AppxManifest.xml`.
2. Run `.\msix\build-msix.ps1 -Version 4.1.0.0` on Windows (needs the Windows SDK).
3. Upload `msix/out/*.msix`. The Store signs the package.

The version must increase with every submission and the last part must stay `0` (for example `4.1.0.0`).
The app needs the WebView2 runtime, which ships with Windows 11 and current Windows 10.
