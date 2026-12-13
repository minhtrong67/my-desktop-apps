<#
.SYNOPSIS
  Packs Fluent Switcher into an MSIX for the Microsoft Store (or for local testing).

.EXAMPLE
  # Signed test build
  .\msix\build-msix.ps1 -Version 1.0.0.0 -SkipBuild -Pfx .\msix\test-cert.pfx -PfxPassword test1234

.EXAMPLE
  # Unsigned Store build (Partner Center signs it)
  .\msix\build-msix.ps1 -Version 1.0.0.0 -SkipBuild
#>
[CmdletBinding()]
param(
  [string]$Version = '1.0.0.0',   # four parts, e.g. 1.0.0.0 (the Store needs the last part to be 0)
  [switch]$SkipBuild,             # use the exe from `pnpm build --no-bundle`
  [string]$Pfx,                   # sign with this certificate (test builds only)
  [string]$PfxPassword
)

$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
Set-Location $root

if ($Version -notmatch '^\d+\.\d+\.\d+\.\d+$') { throw "Version must have 4 parts, e.g. 1.0.0.0 (got '$Version')." }

# 1. Build (optional)
if (-not $SkipBuild) {
  pnpm build --no-bundle
  if ($LASTEXITCODE -ne 0) { throw 'pnpm build failed.' }
}

# 2. Find the exe. The workspace shares one target folder, so ask cargo where it is.
$target = (cargo metadata --format-version 1 --no-deps | ConvertFrom-Json).target_directory
$exe = Join-Path $target 'release\fluent-switcher.exe'
if (-not (Test-Path $exe)) { throw "Not found: $exe`nRun 'pnpm build --no-bundle' first." }

# 3. Locate the Windows SDK tools
function Find-SdkTool([string]$name) {
  $cmd = Get-Command $name -ErrorAction SilentlyContinue
  if ($cmd) { return $cmd.Source }
  $bin = Join-Path ${env:ProgramFiles(x86)} 'Windows Kits\10\bin'
  $hit = Get-ChildItem $bin -Recurse -Filter $name -ErrorAction SilentlyContinue |
    Where-Object { $_.FullName -match '\\x64\\' } | Sort-Object FullName -Descending | Select-Object -First 1
  if (-not $hit) { throw "$name not found. Install the Windows 10/11 SDK." }
  return $hit.FullName
}
$makeappx = Find-SdkTool 'makeappx.exe'

# 4. Stage the package layout
$out = Join-Path $PSScriptRoot 'out'
$layout = Join-Path $out 'layout'
if (Test-Path $layout) { Remove-Item $layout -Recurse -Force }
New-Item -ItemType Directory -Path $layout -Force | Out-Null

Copy-Item $exe $layout
Copy-Item (Join-Path $PSScriptRoot 'Assets') (Join-Path $layout 'Assets') -Recurse

# MakeAppx wants the plain file names from the manifest to exist. Add them from the 100% scale
# images; resources.pri (below) lets Windows still pick the right scale or target size.
foreach ($n in 'StoreLogo','Square44x44Logo','Square150x150Logo','Wide310x150Logo','SmallTile','LargeTile') {
  Copy-Item (Join-Path $layout "Assets\$n.scale-100.png") (Join-Path $layout "Assets\$n.png")
}

$manifest = (Get-Content (Join-Path $PSScriptRoot 'AppxManifest.xml') -Raw -Encoding UTF8).Replace('__VERSION__', $Version)
[System.IO.File]::WriteAllText((Join-Path $layout 'AppxManifest.xml'), $manifest, (New-Object System.Text.UTF8Encoding($false)))

# 5. Build resources.pri so scaled assets resolve
$makepri = Find-SdkTool 'makepri.exe'
$priCfg = Join-Path $out 'priconfig.xml'
& $makepri createconfig /cf $priCfg /dq en-US /o | Out-Null
if ($LASTEXITCODE -ne 0) { throw 'makepri createconfig failed.' }
& $makepri new /pr $layout /cf $priCfg /mn (Join-Path $layout 'AppxManifest.xml') /of (Join-Path $layout 'resources.pri') /o | Out-Null
if ($LASTEXITCODE -ne 0) { throw 'makepri new failed.' }

# 6. Pack
$msix = Join-Path $out "FluentSwitcher_${Version}_x64.msix"
& $makeappx pack /d $layout /p $msix /o
if ($LASTEXITCODE -ne 0) { throw 'makeappx failed.' }

# 7. Sign (test builds only)
if ($Pfx) {
  if (-not (Test-Path $Pfx)) { throw "Certificate not found: $Pfx" }
  $publisher = ([xml]$manifest).Package.Identity.Publisher
  $cert = New-Object System.Security.Cryptography.X509Certificates.X509Certificate2($Pfx, $PfxPassword)
  if ($cert.Subject -ne $publisher) { throw "Certificate subject '$($cert.Subject)' must equal the manifest Publisher '$publisher'." }
  $signtool = Find-SdkTool 'signtool.exe'
  & $signtool sign /fd SHA256 /f $Pfx /p $PfxPassword $msix
  if ($LASTEXITCODE -ne 0) { throw 'signtool failed.' }
  Write-Host "Signed (test certificate)." -ForegroundColor Yellow
} else {
  Write-Host "Unsigned. Upload this file to Partner Center; the Store signs it." -ForegroundColor Cyan
}

Write-Host "Done: $msix" -ForegroundColor Green
