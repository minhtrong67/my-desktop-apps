<#
.SYNOPSIS
  Packs the already built app into an MSIX (signed test build or unsigned Microsoft Store build).

.EXAMPLE
  pnpm install; pnpm build --no-bundle
  .\msix\build-msix.ps1 -Version 2.1.0.0 -SkipBuild -Pfx .\msix\test-cert.pfx -PfxPassword test1234   # signed test package
  .\msix\build-msix.ps1 -Version 2.1.0.0 -SkipBuild                                                    # unsigned, for the Store
#>
[CmdletBinding()]
param(
    # Four-part MSIX version. Default: version in package.json + ".0".
    [string]$Version,
    # Skip "pnpm install" and "pnpm build --no-bundle" (use the exe that is already built).
    [switch]$SkipBuild,
    # Test certificate (see new-test-cert.ps1). Leave empty for the Store build, which must not be signed.
    [string]$Pfx,
    [string]$PfxPassword,
    # Product identity from Partner Center (Product management > Product identity), app name "Material Screenshot".
    #   Package Family Name : minhtrong67.MaterialScreenshot_w3mqxemmtx426
    #   Store ID            : 9N6BJX06TSNJ
    [string]$IdentityName         = 'minhtrong67.MaterialScreenshot',
    [string]$Publisher            = 'CN=9DAF801F-35C3-437E-878F-CECBC6840B6F',
    [string]$PublisherDisplayName = 'minhtrong67',
    [string]$OutDir
)
$ErrorActionPreference = 'Stop'

$msix = $PSScriptRoot
$root = Split-Path $msix -Parent
if (-not $OutDir) { $OutDir = Join-Path $msix 'out' }
$staging = Join-Path $msix 'staging'

function Step($text) { Write-Host "==> $text" -ForegroundColor Cyan }

function Find-SdkTool([string]$name) {
    $cmd = Get-Command $name -ErrorAction SilentlyContinue
    if ($cmd) { return $cmd.Source }
    $kits = Join-Path ${env:ProgramFiles(x86)} 'Windows Kits\10\bin'
    if (Test-Path $kits) {
        $hit = Get-ChildItem $kits -Directory | Where-Object { $_.Name -match '^\d' } | Sort-Object { [version]$_.Name } -Descending |
            ForEach-Object { Join-Path $_.FullName "x64\$name" } | Where-Object { Test-Path $_ } | Select-Object -First 1
        if ($hit) { return $hit }
    }
    return $null
}

# ---- version -------------------------------------------------------------------------------------------------
if (-not $Version) {
    $pkg = Get-Content (Join-Path $root 'package.json') -Raw | ConvertFrom-Json
    $Version = "$($pkg.version).0"
}
if ($Version -notmatch '^\d+\.\d+\.\d+\.\d+$') { throw "Version must have four parts, e.g. 2.1.0.0 (got '$Version')." }

# ---- build ---------------------------------------------------------------------------------------------------
if (-not $SkipBuild) {
    Push-Location $root
    try {
        Step 'pnpm install';             pnpm install;             if ($LASTEXITCODE) { throw 'pnpm install failed.' }
        Step 'pnpm build --no-bundle';   pnpm build --no-bundle;   if ($LASTEXITCODE) { throw 'pnpm build failed.' }
    } finally { Pop-Location }
}

# ---- locate the exe (works with a shared Cargo workspace target folder too) -----------------------------------
Step 'Locating the release build'
$exeName = 'material-screenshot.exe'
$targets = @()
try {
    Push-Location (Join-Path $root 'src-tauri')
    $meta = cargo metadata --format-version 1 --no-deps 2>$null | ConvertFrom-Json
    if ($meta) { $targets += $meta.target_directory }
} catch { } finally { Pop-Location }
$targets += (Join-Path $root 'src-tauri\target'), (Join-Path $root 'target'), (Join-Path $root '..\target')
$exe = $targets | ForEach-Object { Join-Path $_ "release\$exeName" } | Where-Object { Test-Path $_ } |
    Sort-Object { (Get-Item $_).LastWriteTime } -Descending | Select-Object -First 1
if (-not $exe) { throw "Cannot find $exeName. Run 'pnpm build --no-bundle' first (or drop -SkipBuild)." }
Write-Host "    $exe  ($([math]::Round((Get-Item $exe).Length / 1MB, 1)) MB)"

# ---- staging -------------------------------------------------------------------------------------------------
Step 'Preparing the package folder'
if (Test-Path $staging) { Remove-Item $staging -Recurse -Force }
New-Item $staging -ItemType Directory | Out-Null
Copy-Item $exe (Join-Path $staging $exeName)
Copy-Item (Join-Path $msix 'Assets') (Join-Path $staging 'Assets') -Recurse

$manifest = Get-Content (Join-Path $msix 'AppxManifest.template.xml') -Raw
$map = @{
    '{{IDENTITY_NAME}}' = $IdentityName; '{{PUBLISHER}}' = $Publisher; '{{PUBLISHER_DISPLAY_NAME}}' = $PublisherDisplayName
    '{{VERSION}}' = $Version; '{{EXECUTABLE}}' = $exeName
}
foreach ($k in $map.Keys) { $manifest = $manifest.Replace($k, [Security.SecurityElement]::Escape($map[$k])) }
[IO.File]::WriteAllText((Join-Path $staging 'AppxManifest.xml'), $manifest, (New-Object Text.UTF8Encoding($false)))

# ---- resources.pri (lets Windows pick the right scale / targetsize / unplated icon) -----------------------------
$makepri = Find-SdkTool 'makepri.exe'
if ($makepri) {
    Step 'Indexing logo assets (makepri)'
    $cfg = Join-Path $msix 'priconfig.xml'
    & $makepri createconfig /cf $cfg /dq en-US /o | Out-Null
    & $makepri new /pr $staging /cf $cfg /mn (Join-Path $staging 'AppxManifest.xml') /of (Join-Path $staging 'resources.pri') /o | Out-Null
    if ($LASTEXITCODE) { throw 'makepri failed.' }
    Remove-Item $cfg -Force -ErrorAction SilentlyContinue
} else {
    Write-Warning 'makepri.exe not found (install the Windows 10/11 SDK). Continuing without resources.pri: icons will still work, but only the base-size files are used.'
}

# ---- pack ----------------------------------------------------------------------------------------------------
$makeappx = Find-SdkTool 'makeappx.exe'
if (-not $makeappx) { throw 'makeappx.exe not found. Install the Windows 10/11 SDK (it ships with Visual Studio Build Tools).' }
New-Item $OutDir -ItemType Directory -Force | Out-Null
$out = Join-Path $OutDir "MaterialScreenshot_${Version}_x64.msix"
Step 'Packing'
& $makeappx pack /d $staging /p $out /o | Out-Null
if ($LASTEXITCODE) { throw 'makeappx failed.' }

# ---- sign (test build only) ------------------------------------------------------------------------------------
if ($Pfx) {
    $signtool = Find-SdkTool 'signtool.exe'
    if (-not $signtool) { throw 'signtool.exe not found. Install the Windows 10/11 SDK.' }
    if (-not (Test-Path $Pfx)) { throw "Certificate not found: $Pfx (create it with .\msix\new-test-cert.ps1)." }
    Step 'Signing (test certificate)'
    & $signtool sign /fd SHA256 /f $Pfx /p $PfxPassword $out | Out-Null
    if ($LASTEXITCODE) { throw 'signtool failed. The certificate subject must equal the Publisher in the manifest.' }
} else {
    Write-Host '    Unsigned package: upload it to Partner Center (the Store signs it). It cannot be installed locally.' -ForegroundColor Yellow
}

Remove-Item $staging -Recurse -Force
Write-Host ''
Write-Host "Done: $out" -ForegroundColor Green
if ($Pfx) {
    Write-Host "Install : Add-AppxPackage `"$out`""
    Write-Host "Remove  : Get-AppxPackage $IdentityName | Remove-AppxPackage"
}
