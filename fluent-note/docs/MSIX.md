# Publishing to the Microsoft Store (NSIS → MSIX)

Workflow: build the NSIS installer, wrap it with **MSIX Packaging Tool**, then upload the `.msix` in Partner Center.

## 1. Build

```bash
pnpm install
pnpm build          # → target/release/bundle/nsis (the workspace root)/Fluent Note_x.y.z_x64-setup.exe
```

The installer registers the file types listed in `tools/filetypes.json` (txt, md, json, log, csv, yaml, xml, py, js, html ...) and gives them the document icon `filetype.ico`.

## 2. Package with MSIX Packaging Tool

- Installer: the `-setup.exe`; run it silently with `/S` as the installer parameter.
- Package version: four parts, e.g. `2.0.1.0` (the Store needs a higher version on every update).
- Publisher: must match the identity from Partner Center.
- After the capture, open **Package editor** and replace the generated visual assets with the files in `src-tauri/icons/msix/Assets/` (copy the whole folder to the package's `Assets` folder).

## 3. Visual assets in `AppxManifest.xml`

Reference the base names; Windows picks the right scale or target size automatically.

```xml
<uap:VisualElements DisplayName="Fluent Note" Description="Fast, tabbed notepad"
    BackgroundColor="transparent"
    Square150x150Logo="Assets\Square150x150Logo.png"
    Square44x44Logo="Assets\Square44x44Logo.png">
  <uap:DefaultTile Wide310x150Logo="Assets\Wide310x150Logo.png"
                   Square71x71Logo="Assets\Square71x71Logo.png"
                   Square310x310Logo="Assets\Square310x310Logo.png" />
  <uap:SplashScreen Image="Assets\SplashScreen.png" />
</uap:VisualElements>
<Properties>
  <Logo>Assets\StoreLogo.png</Logo>
</Properties>
```

Included for every logo: `scale-100/125/150/200/400`. For `Square44x44Logo` also `targetsize-16/24/32/48/256` plus `_altform-unplated` and `_altform-lightunplated`, so the taskbar, Start and Explorer show the icon full-size without a plate behind it.

## 4. File type associations (icons in Explorer)

Paste `src-tauri/icons/msix/FileTypeAssociations.xml` inside `<Extensions>` of the `<Application>` element (add `xmlns:uap="http://schemas.microsoft.com/appx/manifest/uap/windows10"` to `<Package>` if missing). Each group uses `Assets\FileLogo.png`; the package ships `FileLogo.targetsize-16/24/32/48/256.png` and `FileLogo.scale-*.png`, so Large and Extra large icon views are crisp.

## 5. Checking the result

- Explorer → View → Extra large icons: a document icon with the app badge fills the tile (no gray box).
- If an old icon is still shown, clear the icon cache: `ie4uinit.exe -show`, or restart Explorer.
- Run the **Windows App Certification Kit** before submitting.

## Regenerating

`pnpm icons` rebuilds `icon.ico` (16 → 256 px, the 256 px frame is PNG-compressed), `filetype.ico`, all MSIX assets, `FileTypeAssociations.xml`, `installer-hooks.nsh` and the `fileAssociations` block of `tauri.conf.json` from `tools/filetypes.json`.

## Command-line packaging (no MSIX Packaging Tool)

`msix/AppxManifest.xml` holds the Partner Center identity (`minhtrong67.FluentNote`) and every file association. `msix/build-msix.ps1` builds the package straight from the release exe.

```powershell
pnpm install
pnpm build

# one-time: test certificate (admin PowerShell), Subject = manifest Publisher
.\msix\new-test-cert.ps1

# 1. signed test package, install locally
.\msix\build-msix.ps1 -Version 2.0.1.0 -SkipBuild -Pfx .\msix\test-cert.pfx -PfxPassword test1234
Add-AppxPackage .\msix\out\FluentNote_2.0.1.0_x64.msix

# 2. uninstall the test build
Get-AppxPackage minhtrong67.FluentNote | Remove-AppxPackage

# 3. final unsigned package for the Store (Partner Center signs it)
.\msix\build-msix.ps1 -Version 2.0.1.0 -SkipBuild
```

Without `-SkipBuild` the script runs `pnpm build` itself. The release exe is read from the workspace's shared `target\release\` folder. Use a higher version for every Store submission.
