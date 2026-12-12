<#
.SYNOPSIS
  Builds the Fluent Media MSIX package (Microsoft Store or signed test package).

.EXAMPLE
  # signed test package (creates and trusts a test certificate on first use - run PowerShell as Administrator once)
  .\msix\build-msix.ps1 -Version 1.2.0.0 -SkipBuild -Pfx .\msix\test-cert.pfx -PfxPassword test1234

.EXAMPLE
  # package for the Microsoft Store (unsigned - the Store signs it)
  .\msix\build-msix.ps1 -Version 1.2.0.0 -SkipBuild
#>
[CmdletBinding()]
param(
  # 4-part version, e.g. 1.2.0.0 (the Store requires the last part to be 0)
  [string]$Version = '1.2.0.0',
  # Skip "pnpm install" + "pnpm build --no-bundle" (use the exe that is already built)
  [switch]$SkipBuild,
  # Sign with this certificate. If the file does not exist it is created (self-signed test certificate).
  [string]$Pfx,
  [string]$PfxPassword,
  # Output folder (default: msix\out)
  [string]$OutDir
)

$ErrorActionPreference = 'Stop'

# --- Identity (Partner Center > Product identity). Keep in sync with AppxManifest.template.xml ---
$PackageName = 'minhtrong67.FluentMedia'
$Publisher   = 'CN=9DAF801F-35C3-437E-878F-CECBC6840B6F'
$ExeName     = 'fluent-media.exe'
$FilePrefix  = 'FluentMedia'

$MsixDir = $PSScriptRoot
$Root    = Split-Path -Parent $MsixDir
if (-not $OutDir) { $OutDir = Join-Path $MsixDir 'out' }

if ($Version -notmatch '^\d+\.\d+\.\d+\.\d+$') { throw "Version must have 4 parts, e.g. 1.2.0.0 (got '$Version')." }
if ($Pfx -and -not $PfxPassword) { throw 'Pass -PfxPassword together with -Pfx.' }

function Step($text) { Write-Host "==> $text" -ForegroundColor Cyan }

function Find-SdkTool([string]$Name) {
  $cmd = Get-Command $Name -ErrorAction SilentlyContinue
  if ($cmd) { return $cmd.Source }
  $bin = Join-Path ${env:ProgramFiles(x86)} 'Windows Kits\10\bin'
  $hit = Get-ChildItem $bin -Directory -ErrorAction SilentlyContinue |
    Where-Object { $_.Name -match '^\d+\.\d+\.\d+\.\d+$' } |
    Sort-Object { [version]$_.Name } -Descending |
    ForEach-Object { Join-Path $_.FullName "x64\$Name" } |
    Where-Object { Test-Path $_ } | Select-Object -First 1
  if (-not $hit) { throw "$Name not found. Install the Windows 10/11 SDK (Visual Studio Installer > Windows SDK)." }
  return $hit
}

function Find-Exe {
  $targets = @()
  try {
    $meta = & cargo metadata --format-version 1 --no-deps --manifest-path (Join-Path $Root 'src-tauri\Cargo.toml') 2>$null | ConvertFrom-Json
    if ($meta.target_directory) { $targets += $meta.target_directory }
  } catch { }
  if ($env:CARGO_TARGET_DIR) { $targets += $env:CARGO_TARGET_DIR }
  # projects in a shared Cargo workspace build into the parent folder's target
  $targets += (Join-Path $Root 'src-tauri\target'), (Join-Path (Split-Path -Parent $Root) 'target'), (Join-Path $Root 'target')
  foreach ($t in $targets) {
    $p = Join-Path $t "release\$ExeName"
    if (Test-Path $p) { return (Resolve-Path $p).Path }
  }
  throw "$ExeName not found. Run: pnpm build --no-bundle"
}

# 1. Build ---------------------------------------------------------------
if (-not $SkipBuild) {
  Step 'Building the app'
  Push-Location $Root
  try {
    & pnpm install;              if ($LASTEXITCODE) { throw 'pnpm install failed' }
    & pnpm build --no-bundle;    if ($LASTEXITCODE) { throw 'pnpm build failed' }
  } finally { Pop-Location }
}

$Exe = Find-Exe
Step "Using $Exe"

# 2. Stage the package layout -------------------------------------------
$Stage = Join-Path $OutDir 'layout'
if (Test-Path $Stage) { Remove-Item $Stage -Recurse -Force }
New-Item -ItemType Directory -Path $Stage -Force | Out-Null
Copy-Item $Exe (Join-Path $Stage $ExeName)
Copy-Item (Join-Path $MsixDir 'Assets') (Join-Path $Stage 'Assets') -Recurse

$manifest = (Get-Content (Join-Path $MsixDir 'AppxManifest.template.xml') -Raw -Encoding UTF8).Replace('{{VERSION}}', $Version)
[System.IO.File]::WriteAllText((Join-Path $Stage 'AppxManifest.xml'), $manifest, (New-Object System.Text.UTF8Encoding($false)))

# 3. Pack ----------------------------------------------------------------
$Msix = Join-Path $OutDir "${FilePrefix}_${Version}_x64.msix"
Step "Packing $([IO.Path]::GetFileName($Msix))"
$log = & (Find-SdkTool 'makeappx.exe') pack /d $Stage /p $Msix /o 2>&1
if ($LASTEXITCODE) { $log | ForEach-Object { Write-Host $_ -ForegroundColor Red }; throw 'makeappx failed (see the messages above)' }

# 4. Sign (test package only) --------------------------------------------
if ($Pfx) {
  if (-not [IO.Path]::IsPathRooted($Pfx)) { $Pfx = Join-Path (Get-Location).Path $Pfx }
  $Pfx = [IO.Path]::GetFullPath($Pfx)
  if (-not (Test-Path $Pfx)) {
    Step 'Creating a test certificate'
    $cert = New-SelfSignedCertificate -Type Custom -Subject $Publisher -KeyUsage DigitalSignature `
      -FriendlyName 'Fluent Media (test)' -CertStoreLocation 'Cert:\CurrentUser\My' `
      -TextExtension @('2.5.29.37={text}1.3.6.1.5.5.7.3.3', '2.5.29.19={text}')
    $secure = ConvertTo-SecureString $PfxPassword -AsPlainText -Force
    Export-PfxCertificate -Cert $cert -FilePath $Pfx -Password $secure | Out-Null
    $cer = [IO.Path]::ChangeExtension($Pfx, '.cer')
    Export-Certificate -Cert $cert -FilePath $cer | Out-Null
    try {
      # Windows only installs packages signed by a trusted certificate (needs Administrator)
      Import-Certificate -FilePath $cer -CertStoreLocation 'Cert:\LocalMachine\TrustedPeople' | Out-Null
    } catch {
      Write-Warning 'Could not trust the test certificate. Run PowerShell as Administrator once, or import the .cer file into "Trusted People".'
    }
  }
  Step 'Signing the package'
  $log = & (Find-SdkTool 'signtool.exe') sign /fd SHA256 /f $Pfx /p $PfxPassword $Msix 2>&1
  if ($LASTEXITCODE) { $log | ForEach-Object { Write-Host $_ -ForegroundColor Red }; throw 'signtool failed (see the messages above)' }
}

Remove-Item $Stage -Recurse -Force
Write-Host ''
Write-Host "Done: $Msix" -ForegroundColor Green
if ($Pfx) { Write-Host "Install : Add-AppxPackage `"$Msix`""; Write-Host "Remove  : Get-AppxPackage $PackageName | Remove-AppxPackage" }
else      { Write-Host 'Unsigned package: upload it to Partner Center.' }
