# MSIX packaging

Identity values come from Partner Center (**Product identity**) and live in `store-identity.json`.

```powershell
pnpm install
pnpm build --no-bundle

# once, from an Administrator PowerShell
Unblock-File .\msix\build-msix.ps1

# 1. signed test package, then install it
.\msix\build-msix.ps1 -Version 1.3.0.0 -SkipBuild -Pfx .\msix\test-cert.pfx -PfxPassword test1234
Add-AppxPackage .\msix\out\FluentFile_1.3.0.0_x64.msix

# 2. remove the test package
Get-AppxPackage minhtrong67.FluentFileFileManager | Remove-AppxPackage

# 3. Store package (unsigned, the Store signs it)
.\msix\build-msix.ps1 -Version 1.3.0.0 -SkipBuild
```

Notes
- Requires the Windows 10/11 SDK (makeappx, makepri, signtool).
- The test certificate is created on first use; `test-cert.pfx` is git-ignored. Remove the test package before installing the Store build.
- The last part of the version must be `0` for the Store.
- "Default file manager" is hidden in the packaged app (a package cannot change the real registry).
