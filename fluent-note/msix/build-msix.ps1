<#
  Builds FluentNote.msix straight from the release exe (no installer, no MSIX Packaging Tool).

  Usage (PowerShell, from the project folder):
    .\msix\build-msix.ps1 -Version 2.0.1.0                 # runs "pnpm build", then packs
    .\msix\build-msix.ps1 -Version 2.0.1.0 -SkipBuild      # packs the existing release exe
    .\msix\build-msix.ps1 -Version 2.0.1.0 -SkipBuild -Pfx .\msix\test-cert.pfx -PfxPassword test1234
    -> msix\out\FluentNote_2.0.1.0_x64.msix

  Needs the Windows 10/11 SDK (makeappx.exe, makepri.exe). The Store signs the package itself,
  so signing is only needed to test-install: add -Pfx cert.pfx -PfxPassword "..." (Subject must equal the Publisher).
#>
param(
  [string]$Version = "2.0.0.0",
  [string]$Exe = "",
  [switch]$SkipBuild,
  [string]$Pfx = "",
  [string]$PfxPassword = ""
)
$ErrorActionPreference = "Stop"
$root = Split-Path $PSScriptRoot -Parent

if (-not $SkipBuild) {
  Push-Location $root
  try { pnpm build; if ($LASTEXITCODE -ne 0) { throw "pnpm build failed" } } finally { Pop-Location }
}

# the workspace keeps one shared "target" folder in a parent directory
if (-not $Exe) {
  $dir = $root
  for ($i = 0; $i -lt 4 -and -not $Exe; $i++) {
    $cand = Join-Path $dir "target\release\fluent-note.exe"
    if (Test-Path $cand) { $Exe = $cand }
    $dir = Split-Path $dir -Parent
  }
}
if (-not (Test-Path $Exe)) { throw "fluent-note.exe not found. Run 'pnpm build' first or pass -Exe <path>." }
if ($Version -notmatch '^\d+\.\d+\.\d+\.\d+$') { throw "Version needs four numbers, e.g. 2.0.1.0" }

$kit = Get-ChildItem "${env:ProgramFiles(x86)}\Windows Kits\10\bin\10.*\x64" -Directory -ErrorAction SilentlyContinue |
  Sort-Object Name -Descending | Where-Object { Test-Path (Join-Path $_.FullName "makeappx.exe") } | Select-Object -First 1
if (-not $kit) { throw "Windows SDK not found (makeappx.exe). Install the Windows 10/11 SDK." }
$makeappx = Join-Path $kit.FullName "makeappx.exe"
$makepri = Join-Path $kit.FullName "makepri.exe"
$signtool = Join-Path $kit.FullName "signtool.exe"

$stage = Join-Path $root "msix\stage"
$out = Join-Path $root "msix\out"
Remove-Item $stage -Recurse -Force -ErrorAction SilentlyContinue
New-Item -ItemType Directory -Force $stage, $out | Out-Null

Copy-Item $Exe (Join-Path $stage "fluent-note.exe")
Copy-Item (Join-Path $root "src-tauri\icons\msix\Assets") (Join-Path $stage "Assets") -Recurse
(Get-Content (Join-Path $root "msix\AppxManifest.xml") -Raw) -creplace '(<Identity\b[^>]*?\sVersion=")[\d\.]+(")', "`${1}$Version`$2" |
  Set-Content (Join-Path $stage "AppxManifest.xml") -Encoding UTF8

# resources.pri lets Windows choose the right scale / targetsize file for every logo
$cfg = Join-Path $stage "priconfig.xml"
& $makepri createconfig /cf $cfg /dq en-US /o | Out-Null
& $makepri new /pr $stage /cf $cfg /mn (Join-Path $stage "AppxManifest.xml") /of (Join-Path $stage "resources.pri") /o | Out-Null
Remove-Item $cfg

$pkg = Join-Path $out "FluentNote_${Version}_x64.msix"
& $makeappx pack /d $stage /p $pkg /o
if ($LASTEXITCODE -ne 0) { throw "makeappx failed" }

if ($Pfx) {
  if (-not (Test-Path $Pfx)) { throw "Certificate not found: $Pfx (create one with .\msix\new-test-cert.ps1)" }
  $Pfx = (Resolve-Path $Pfx).Path
  & $signtool sign /fd SHA256 /a /f $Pfx /p $PfxPassword $pkg
  if ($LASTEXITCODE -ne 0) { throw "signtool failed" }
}
Write-Host "Done: $pkg"
