# Microsoft Store package

| Folder / file | Purpose |
|---|---|
| `Assets/` | All icon sizes the manifest needs: scales 100–400 %, `targetsize` and `unplated` variants for the taskbar, Start, File Explorer and Alt+Tab |
| `store/` | Store logos for Partner Center: poster 720×1080 and 1440×2160, box art 1080 and 2160, app tile 300, 150 and 71 (transparent background) |
| `store-listing.md` | Ready-to-paste Store description (English and Vietnamese) |
| `AppxManifest.xml` | Manifest template (CSV and TSV file associations) |
| `build-msix.ps1` | Builds the exe and the `.msix` directly (skips MSIX Packaging Tool) |
| `fix-msix-icons.ps1` | Fixes the icons of an `.msix` made by MSIX Packaging Tool |

The manifest already holds the Store identity of **Fluent CSV** (`minhtrong67.FluentCSV`, publisher `CN=9DAF801F-35C3-437E-878F-CECBC6840B6F`, Store ID `9N2RW627K3JX`).

1. Run `.\msix\build-msix.ps1 -Version 4.1.0.0` on Windows (needs Node.js, pnpm, Rust and the Windows SDK).
2. Upload `msix/out/FluentCSV_4.1.0.0_x64.msix` in Partner Center. The Store signs it.
3. To try the package on your own PC first, run `make-test-cert.ps1` once (as Administrator), then `build-msix.ps1 -Pfx .\msix\test-cert.pfx -PfxPassword test1234 -SkipBuild` and `Add-AppxPackage` the result.

The version must increase with every submission and the last part must stay `0` (for example `4.1.0.0`).
The app needs the WebView2 runtime, which ships with Windows 11 and current Windows 10.

## NSIS setup.exe → MSIX Packaging Tool → Store

MSIX Packaging Tool builds its own icons from the exe, with only a few sizes. That is why `.csv` files show a small icon inside a frame in File Explorer's Large and Extra large views. Fix the package after it is made:

```powershell
.\msix\fix-msix-icons.ps1 -Package C:\path\FluentCSV.msix
```

It swaps in the full icon set (`Assets/`), points every file type at `FileIcon`, rebuilds `resources.pri` and writes `FluentCSV.fixed.msix`. Upload that file.

If you use `build-msix.ps1` instead, the assets are already included.

## Icons in File Explorer: checklist

| View | Icon size Windows asks for | Where it comes from |
|---|---|---|
| Details, List, Small | 16 | `icon.ico` 16 / `FileIcon.targetsize-16` |
| Medium | 48 | 48 |
| Large | 96 | 96 |
| Extra large | 256 | 256 (PNG inside the ICO) |
| Tiles, Content | 48 | 48 |

`icons/icon.ico` follows the Windows convention: **BMP** images for 16–128 px, a **PNG** for 256 px, 15 sizes in total. Check an `.ico` with any viewer that lists its layers.

After installing a new build Windows may keep drawing the old icon from its cache. Refresh it:

```powershell
ie4uinit.exe -show
# if it still shows the old icon:
Stop-Process -Name explorer -Force
Remove-Item "$env:LOCALAPPDATA\Microsoft\Windows\Explorer\iconcache*" -Force
Start-Process explorer
```
