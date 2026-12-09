<#
.SYNOPSIS
  Packages the release build as an .msix for the Microsoft Store.

.EXAMPLE
  pnpm build --no-bundle
  .\scripts\build-msix.ps1 -IdentityName "12345minhtrong67.CustomFolderIcon" `
      -Publisher "CN=XXXXXXXX-XXXX-XXXX-XXXX-XXXXXXXXXXXX" -PublisherDisplayName "minhtrong67"

  Use the three values from Partner Center > Product identity. The result is unsigned:
  the Store signs it for you when you upload it.
#>
param(
  [Parameter(Mandatory)] [string] $IdentityName,
  [Parameter(Mandatory)] [string] $Publisher,
  [Parameter(Mandatory)] [string] $PublisherDisplayName,
  # Store versions must be four numbers, and the last one must stay 0.
  [string] $Version = ((Get-Content "$PSScriptRoot\..\package.json" -Raw | ConvertFrom-Json).version + ".0")
)

$ErrorActionPreference = "Stop"
$root = Resolve-Path "$PSScriptRoot\.."
$exe = Join-Path $root "src-tauri\target\release\custom-folder-icon.exe"
if (-not (Test-Path $exe)) { throw "Release build not found. Run 'pnpm build --no-bundle' first." }

$makeappx = Get-ChildItem "${env:ProgramFiles(x86)}\Windows Kits\10\bin\*\x64\makeappx.exe" -ErrorAction SilentlyContinue |
  Sort-Object FullName -Descending | Select-Object -First 1
if (-not $makeappx) { throw "makeappx.exe not found. Install the Windows 10/11 SDK." }

$stage = Join-Path $root "src-tauri\target\msix-stage"
$out = Join-Path $root "src-tauri\target\msix"
Remove-Item $stage -Recurse -Force -ErrorAction SilentlyContinue
New-Item -ItemType Directory -Force "$stage\Assets", $out | Out-Null

Copy-Item $exe $stage
Copy-Item "$root\store-assets\msix-assets\*" "$stage\Assets"

(Get-Content "$root\msix\AppxManifest.xml" -Raw) `
  -replace "{{IDENTITY_NAME}}", $IdentityName `
  -replace "{{PUBLISHER}}", $Publisher `
  -replace "{{PUBLISHER_DISPLAY_NAME}}", $PublisherDisplayName `
  -replace "{{VERSION}}", $Version |
  Set-Content "$stage\AppxManifest.xml" -Encoding UTF8


# Resource index: lets Windows and the Store pick the right scale / target-size file for each logo.
# Without resources.pri the scaled files are ignored and the manifest paths are not found.
$makepri = Join-Path (Split-Path $makeappx.FullName) "makepri.exe"
Remove-Item "$stage\resources.pri" -ErrorAction SilentlyContinue
if (Test-Path $makepri) {
  & $makepri createconfig /cf "$stage\priconfig.xml" /dq en-US /o | Out-Null
  & $makepri new /pr $stage /cf "$stage\priconfig.xml" /mn "$stage\AppxManifest.xml" /of "$stage\resources.pri" /o | Out-Null
  if ($LASTEXITCODE -ne 0) { Write-Warning "makepri failed; the plain logo files are used instead." }
  Remove-Item "$stage\priconfig.xml" -ErrorAction SilentlyContinue
} else {
  Write-Warning "makepri.exe not found; the plain logo files are used instead."
}

$package = Join-Path $out "CustomFolderIcon_$Version`_x64.msix"
& $makeappx.FullName pack /d $stage /p $package /o
if ($LASTEXITCODE -ne 0) { throw "makeappx failed." }
Write-Host "Created $package" -ForegroundColor Green
