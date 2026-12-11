<#
.SYNOPSIS
  Builds Fluent JSON as an MSIX package from the command line (no MSIX Packaging Tool).

.DESCRIPTION
  1. (optional) builds the release exe with Tauri
  2. stages the exe + assets + AppxManifest.xml, builds resources.pri
  3. packs msix\out\FluentJSON_<version>_<arch>.msix with makeappx
  4. signs it when -Pfx is given. Without -Pfx the package is left unsigned, which is what you upload to the Microsoft Store.

  Local test (signed with a test certificate, the manifest publisher is taken from the certificate):
    pnpm install
    pnpm build
    .\msix\build-msix.ps1 -Version 2.0.0.0 -SkipBuild -Pfx .\msix\test-cert.pfx -PfxPassword test1234
    Add-AppxPackage .\msix\out\FluentJSON_2.0.0.0_x64.msix
    Get-AppxPackage minhtrong67.FluentJSON | Remove-AppxPackage

  Store build (unsigned, uses the identity from msix\identity.json):
    .\msix\build-msix.ps1 -Version 2.0.0.0 -SkipBuild

.PARAMETER Version   Four-part version. The Store requires the last part to be 0. Defaults to package.json + ".0".
.PARAMETER SkipBuild Package the exe that is already built instead of running Tauri.
.PARAMETER Pfx       Test certificate (.pfx). Leave it out for the Store package.
.PARAMETER Exe       Path to the exe when it is not in the default target folder.
#>
[CmdletBinding()]
param(
  [string]$Version,
  [switch]$SkipBuild,
  [string]$Pfx,
  [string]$PfxPassword = '',
  [string]$Exe,
  [ValidateSet('x64', 'arm64', 'x86')][string]$Arch = 'x64',
  [string]$IdentityName,
  [string]$Publisher,
  [string]$PublisherDisplayName,
  [string]$OutDir
)

$ErrorActionPreference = 'Stop'
$msixDir = $PSScriptRoot
$root = Split-Path $msixDir -Parent
$exeName = 'fluent-json.exe'

function Step($text) { Write-Host "`n==> $text" -ForegroundColor Cyan }

function Find-SdkTool([string]$name) {
  $cmd = Get-Command $name -ErrorAction SilentlyContinue
  if ($cmd) { return $cmd.Source }
  $kits = Join-Path ${env:ProgramFiles(x86)} 'Windows Kits\10\bin'
  if (-not (Test-Path $kits)) { return $null }
  Get-ChildItem $kits -Directory |
    Where-Object { $_.Name -match '^\d+\.\d+\.\d+\.\d+$' } |
    Sort-Object { [version]$_.Name } -Descending |
    ForEach-Object { Join-Path $_.FullName "x64\$name" } |
    Where-Object { Test-Path $_ } |
    Select-Object -First 1
}

# ── identity (msix\identity.json, overridable from the command line) ─────────────────────────────
$id = Get-Content (Join-Path $msixDir 'identity.json') -Raw | ConvertFrom-Json
if (-not $IdentityName) { $IdentityName = $id.identityName }
if (-not $Publisher) { $Publisher = $id.publisher }
if (-not $PublisherDisplayName) { $PublisherDisplayName = $id.publisherDisplayName }

# ── version ──────────────────────────────────────────────────────────────────────────────────────
if (-not $Version) {
  $pkg = Get-Content (Join-Path $root 'package.json') -Raw | ConvertFrom-Json
  $Version = "$($pkg.version).0"
}
if ($Version -notmatch '^\d+\.\d+\.\d+\.\d+$') { throw "Version must have four parts, e.g. 2.0.0.0 (got '$Version')." }
if (-not $Version.EndsWith('.0')) { Write-Warning 'The Microsoft Store requires the last version part to be 0.' }

# ── build ────────────────────────────────────────────────────────────────────────────────────────
if (-not $SkipBuild) {
  Step 'Building the app (pnpm tauri build --no-bundle)'
  Push-Location $root
  try {
    pnpm install
    if ($LASTEXITCODE) { throw 'pnpm install failed.' }
    pnpm tauri build --no-bundle
    if ($LASTEXITCODE) { throw 'tauri build failed.' }
  } finally { Pop-Location }
}

# ── locate the exe (also works when the project sits inside a Cargo workspace) ───────────────────
if (-not $Exe) {
  $found = @()
  $dir = Join-Path $root 'src-tauri'
  for ($i = 0; $i -lt 4 -and $dir; $i++) {
    $candidate = Join-Path $dir "target\release\$exeName"
    if (Test-Path $candidate) { $found += Get-Item $candidate }
    $dir = Split-Path $dir -Parent
  }
  if (-not $found) { throw "Could not find target\release\$exeName. Run 'pnpm build' first or pass -Exe." }
  $Exe = ($found | Sort-Object LastWriteTime -Descending | Select-Object -First 1).FullName
}
if (-not (Test-Path $Exe)) { throw "Exe not found: $Exe" }
Write-Host "Exe: $Exe ($([math]::Round((Get-Item $Exe).Length / 1MB, 1)) MB)"

# ── signing certificate decides the publisher of a test build ───────────────────────────────────
if ($Pfx) {
  if (-not (Test-Path $Pfx)) {
    # First run: create the test certificate instead of failing (copy your own test-cert.pfx here to reuse it).
    $pfxFull = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($Pfx)
    Write-Warning "Certificate not found: $Pfx. Creating a new test certificate."
    $pw = if ($PfxPassword) { $PfxPassword } else { 'test1234' }
    & (Join-Path $msixDir 'new-test-cert.ps1') -Out $pfxFull -Password $pw
    if (-not (Test-Path $pfxFull)) { throw 'Could not create the test certificate.' }
    $PfxPassword = $pw
  }
  $cert = New-Object System.Security.Cryptography.X509Certificates.X509Certificate2((Resolve-Path $Pfx).Path, $PfxPassword)
  $Publisher = $cert.SubjectName.Name
  Write-Host "Test build: publisher taken from the certificate ($Publisher)"
} elseif ($Publisher -like '*REPLACE-WITH*') {
  throw 'Set the Store publisher in msix\identity.json (Partner Center > Product identity > Package/Identity/Publisher), or pass -Publisher.'
}

# ── SDK tools ────────────────────────────────────────────────────────────────────────────────────
$makeappx = Find-SdkTool 'makeappx.exe'
if (-not $makeappx) { throw 'makeappx.exe not found. Install the Windows 10/11 SDK (https://developer.microsoft.com/windows/downloads/windows-sdk/).' }
$makepri = Find-SdkTool 'makepri.exe'
$signtool = $null
if ($Pfx) {
  $signtool = Find-SdkTool 'signtool.exe'
  if (-not $signtool) { throw 'signtool.exe not found. Install the Windows 10/11 SDK.' }
}

# ── stage ────────────────────────────────────────────────────────────────────────────────────────
Step 'Staging package files'
$work = Join-Path $msixDir 'staging'
if (Test-Path $work) { Remove-Item $work -Recurse -Force }
New-Item -ItemType Directory -Path $work | Out-Null
Copy-Item $Exe (Join-Path $work $exeName)
Copy-Item (Join-Path $msixDir 'assets') (Join-Path $work 'Assets') -Recurse

$esc = { param($v) [System.Security.SecurityElement]::Escape([string]$v) }
$manifest = Get-Content (Join-Path $msixDir 'AppxManifest.template.xml') -Raw
$map = @{
  IdentityName = $IdentityName; Publisher = $Publisher; PublisherDisplayName = $PublisherDisplayName
  Version = $Version; Arch = $Arch; Executable = $exeName; DisplayName = $id.displayName; Description = $id.description
}
foreach ($k in $map.Keys) { $manifest = $manifest.Replace("{{$k}}", (& $esc $map[$k])) }
$manifestPath = Join-Path $work 'AppxManifest.xml'
[IO.File]::WriteAllText($manifestPath, $manifest, (New-Object System.Text.UTF8Encoding($false)))

# ── resources.pri: lets Windows pick the right scale / targetsize / unplated icon ────────────────
if ($makepri) {
  Step 'Building resources.pri'
  $priCfg = Join-Path $msixDir 'priconfig.xml'
  & $makepri createconfig /cf $priCfg /dq en-US /pv 10.0.0 /o | Out-Null
  if ($LASTEXITCODE) { throw 'makepri createconfig failed.' }
  & $makepri new /pr $work /cf $priCfg /mn $manifestPath /of (Join-Path $work 'resources.pri') /o | Out-Null
  if ($LASTEXITCODE) { throw 'makepri new failed.' }
  Remove-Item $priCfg -Force
} else {
  Write-Warning 'makepri.exe not found: icons are packaged without resources.pri (they work, but without per-size icon selection).'
}

# ── pack ─────────────────────────────────────────────────────────────────────────────────────────
Step 'Packing MSIX'
if (-not $OutDir) { $OutDir = Join-Path $msixDir 'out' }
New-Item -ItemType Directory -Path $OutDir -Force | Out-Null
$package = Join-Path $OutDir "FluentJSON_${Version}_${Arch}.msix"
& $makeappx pack /d $work /p $package /o | Out-Null
if ($LASTEXITCODE) { throw 'makeappx pack failed (run it without "| Out-Null" for details).' }

# ── sign (test builds only) ──────────────────────────────────────────────────────────────────────
if ($Pfx) {
  Step 'Signing with the test certificate'
  & $signtool sign /fd SHA256 /f (Resolve-Path $Pfx).Path /p $PfxPassword $package | Out-Null
  if ($LASTEXITCODE) { throw 'signtool failed. Check the password and that the certificate subject is a valid publisher.' }
}

Remove-Item $work -Recurse -Force

# Windows only installs a sideloaded package when its certificate is trusted on this PC.
if ($Pfx -and -not (Get-ChildItem Cert:\LocalMachine\TrustedPeople | Where-Object { $_.Thumbprint -eq $cert.Thumbprint })) {
  Write-Warning "This certificate is not trusted yet, so the installer will say 'publisher certificate could not be verified'. Run once in an Administrator PowerShell:`n  Import-PfxCertificate -FilePath '$((Resolve-Path $Pfx).Path)' -CertStoreLocation Cert:\LocalMachine\TrustedPeople -Password (ConvertTo-SecureString '$PfxPassword' -AsPlainText -Force)"
}
$size = [math]::Round((Get-Item $package).Length / 1MB, 1)
Write-Host "`nDone: $package ($size MB, $(if ($Pfx) { 'signed with test certificate' } else { 'unsigned: upload to the Microsoft Store' }))" -ForegroundColor Green
if ($Pfx) {
  Write-Host "Install:   Add-AppxPackage '$package'"
  Write-Host "Uninstall: Get-AppxPackage $IdentityName | Remove-AppxPackage"
}
