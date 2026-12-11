<#
  Builds an MSIX package for the Microsoft Store.
  Usage:   .\msix\build-msix.ps1 -Version 4.1.0.0        (add -SkipBuild to reuse the last exe)
  Needs:   Node.js, pnpm, Rust and the Windows 10/11 SDK (makeappx.exe, makepri.exe).
  Output:  msix\out\FluentCSV_<version>_x64.msix  (upload this to Partner Center; the Store signs it)
  Optional local test signing: -Pfx path\to\cert.pfx -PfxPassword secret
#>
param(
  [string]$Version = "4.1.0.0",
  [string]$Pfx,
  [string]$PfxPassword,
  [switch]$SkipBuild   # reuse the exe from the last build
)
$ErrorActionPreference = "Stop"
if ($Version -notmatch '^\d+\.\d+\.\d+\.0$') { throw "Version must look like 4.1.0.0 (the Store needs the last number to be 0)." }
$root = (Resolve-Path "$PSScriptRoot\..").Path
$stage = Join-Path $PSScriptRoot "stage"
$out = Join-Path $PSScriptRoot "out"

function Find-SdkTool($name) {
  $hit = Get-ChildItem "${env:ProgramFiles(x86)}\Windows Kits\10\bin\*\x64\$name" -ErrorAction SilentlyContinue | Sort-Object FullName | Select-Object -Last 1
  if (-not $hit) { throw "$name not found. Install the Windows 10/11 SDK." }
  $hit.FullName
}
$makeappx = Find-SdkTool "makeappx.exe"
$makepri = Find-SdkTool "makepri.exe"

if (-not $SkipBuild) {
  Push-Location $root
  pnpm install
  pnpm tauri build --no-bundle
  Pop-Location
}

# the exe is in the shared workspace target (..\target) or in src-tauri\target
$exe = @("$root\..\target\release\fluent-csv.exe", "$root\target\release\fluent-csv.exe", "$root\src-tauri\target\release\fluent-csv.exe") | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $exe) { throw "fluent-csv.exe not found. Did the build fail?" }

Remove-Item $stage, $out -Recurse -Force -ErrorAction SilentlyContinue
New-Item $stage, $out -ItemType Directory | Out-Null
Copy-Item $exe $stage
Copy-Item "$PSScriptRoot\Assets" "$stage\Assets" -Recurse
(Get-Content "$PSScriptRoot\AppxManifest.xml" -Raw).Replace("__VERSION__", $Version) | Set-Content "$stage\AppxManifest.xml" -Encoding UTF8

# every image named in the manifest must exist (plain file or a scale-100 variant), or the Store rejects the package
$manifestText = Get-Content "$stage\AppxManifest.xml" -Raw
foreach ($m in [regex]::Matches($manifestText, 'Assets\\([A-Za-z0-9_.-]+)\.png')) {
  $base = $m.Groups[1].Value
  if (-not ((Test-Path "$stage\Assets\$base.png") -or (Test-Path "$stage\Assets\$base.scale-100.png"))) { throw "Manifest uses Assets\$base.png but the file is missing." }
}

# resources.pri lets Windows pick the right scale / targetsize / unplated icon
Push-Location $stage
& $makepri createconfig /cf priconfig.xml /dq en-US /pv 10.0.0 /o | Out-Null
& $makepri new /pr $stage /cf priconfig.xml /mn AppxManifest.xml /of resources.pri /o | Out-Null
Remove-Item priconfig.xml
Pop-Location

$pkg = Join-Path $out "FluentCSV_${Version}_x64.msix"
& $makeappx pack /d $stage /p $pkg /o
if ($Pfx) { & (Find-SdkTool "signtool.exe") sign /fd SHA256 /f $Pfx /p $PfxPassword $pkg }
Write-Host "Done: $pkg"
