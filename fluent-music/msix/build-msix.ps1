<#
.SYNOPSIS  Packs the release build of Fluent Music into an .msix (Microsoft Store / sideload).

.EXAMPLE   .\msix\build-msix.ps1 -Version 2.3.0.0 -SkipBuild -Pfx .\msix\test-cert.pfx -PfxPassword test1234   # signed test package
.EXAMPLE   .\msix\build-msix.ps1 -Version 2.3.0.0 -SkipBuild                                                    # unsigned, for the Store

.PARAMETER Version      4-part version (1.2.3.0). Defaults to the app version from package.json + ".0". The Store reserves the last part: keep it 0.
.PARAMETER SkipBuild    Use the exe that is already built (pnpm build --no-bundle). Without it the script runs that command first.
.PARAMETER Pfx          Certificate to sign with (test builds only). Created on the fly when the file does not exist (needs an Administrator shell).
.PARAMETER Arch         x64 (default) or arm64 - must match the exe that was built.
#>
param(
  [string]$Version,
  [switch]$SkipBuild,
  [string]$Pfx,
  [string]$PfxPassword = 'test1234',
  [ValidateSet('x64', 'arm64', 'x86')][string]$Arch = 'x64',
  [string]$OutDir
)
$ErrorActionPreference = 'Stop'
$msix = $PSScriptRoot
$root = Split-Path $msix -Parent
if (-not $OutDir) { $OutDir = Join-Path $msix 'out' }

function Fail($m) { Write-Host "`n[msix] $m`n" -ForegroundColor Red; exit 1 }

# -- version --
$pkg = Get-Content (Join-Path $root 'package.json') -Raw | ConvertFrom-Json
if (-not $Version) { $Version = "$($pkg.version).0" }
if ($Version -notmatch '^\d+\.\d+\.\d+\.\d+$') { Fail "Version must have 4 parts, e.g. 2.3.0.0 (got '$Version')." }
if (-not $Version.EndsWith('.0')) { Write-Host "[msix] Warning: the Store reserves the last version part - use x.y.z.0" -ForegroundColor Yellow }

# -- Windows SDK tools --
function Find-SdkTool($name) {
  $bins = Join-Path ${env:ProgramFiles(x86)} 'Windows Kits\10\bin'
  $hit = Get-ChildItem $bins -Recurse -Filter $name -ErrorAction SilentlyContinue | Where-Object { $_.FullName -match '\\bin\\\d+\.\d+\.\d+\.\d+\\x64\\' } |
    Sort-Object { [version]($_.FullName -replace '^.*\\bin\\(\d+\.\d+\.\d+\.\d+)\\.*$', '$1') } -Descending | Select-Object -First 1
  if (-not $hit) { Fail "$name not found. Install the 'Windows 10/11 SDK' (Visual Studio Installer > Individual components)." }
  $hit.FullName
}
$makeappx = Find-SdkTool 'makeappx.exe'
$signtool = if ($Pfx) { Find-SdkTool 'signtool.exe' }

# -- build --
if (-not $SkipBuild) {
  Push-Location $root
  try { pnpm install --frozen-lockfile; pnpm build --no-bundle; if ($LASTEXITCODE) { Fail 'pnpm build failed.' } } finally { Pop-Location }
}

# -- find the exe (the Cargo workspace keeps one target folder; a local src-tauri\target works too) --
$targets = @()
try {
  Push-Location (Join-Path $root 'src-tauri')
  $meta = cargo metadata --no-deps --format-version 1 2>$null | ConvertFrom-Json
  if ($meta.target_directory) { $targets += $meta.target_directory }
} catch {} finally { Pop-Location }
$targets += (Join-Path (Split-Path $root -Parent) 'target'), (Join-Path $root 'src-tauri\target')
$exe = $targets | ForEach-Object { Join-Path $_ 'release\fluent-music.exe' } | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $exe) { Fail "fluent-music.exe not found. Run 'pnpm build --no-bundle' first. Looked in:`n  $($targets -join "`n  ")" }
Write-Host "[msix] exe: $exe ($([math]::Round((Get-Item $exe).Length / 1MB, 1)) MB)"

# -- stage --
$stage = Join-Path $OutDir '.stage'
Remove-Item $stage -Recurse -Force -ErrorAction SilentlyContinue
New-Item -ItemType Directory -Path $stage -Force | Out-Null
Copy-Item $exe (Join-Path $stage 'fluent-music.exe')
Copy-Item (Join-Path $msix 'Assets') (Join-Path $stage 'Assets') -Recurse
Copy-Item (Join-Path $root 'LICENSE') (Join-Path $stage 'LICENSE.txt') -ErrorAction SilentlyContinue
(Get-Content (Join-Path $msix 'AppxManifest.template.xml') -Raw).Replace('{{VERSION}}', $Version).Replace('{{ARCH}}', $Arch) |
  Set-Content (Join-Path $stage 'AppxManifest.xml') -Encoding UTF8

# -- pack --
$file = Join-Path $OutDir "FluentMusic_${Version}_$Arch.msix"
Remove-Item $file -Force -ErrorAction SilentlyContinue
& $makeappx pack /d $stage /p $file /o | Out-Host
if ($LASTEXITCODE) { Fail 'makeappx failed.' }

# -- sign (test builds) --
if ($Pfx) {
  if (-not (Test-Path $Pfx)) {
    Write-Host "[msix] $Pfx not found - creating a test certificate (needs an Administrator shell)"
    & (Join-Path $msix 'new-test-cert.ps1') -Password $PfxPassword -OutDir (Split-Path $Pfx -Parent)
  }
  & $signtool sign /fd SHA256 /a /f $Pfx /p $PfxPassword $file | Out-Host
  if ($LASTEXITCODE) { Fail 'signtool failed. The certificate subject must equal the Publisher in the manifest.' }
}
Remove-Item $stage -Recurse -Force

$size = [math]::Round((Get-Item $file).Length / 1MB, 1)
Write-Host "`nOK $file  ($size MB)  $(if ($Pfx) { '- signed (test)' } else { '- unsigned: upload this to Partner Center' })" -ForegroundColor Green
if ($Pfx) { Write-Host "  Install:   Add-AppxPackage `"$file`"`n  Remove:    Get-AppxPackage minhtrong67.FluentMusic-OfflinePlayer | Remove-AppxPackage" }
