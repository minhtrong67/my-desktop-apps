<#
  Build an MSIX for Fluent Recorder.

  Store build (unsigned):
    pnpm build --no-bundle
    .\msix\build-msix.ps1 -Version 1.0.0.0 -SkipBuild

  Test build (signed, installable):
    .\msix\build-msix.ps1 -Version 1.0.0.0 -SkipBuild -Pfx .\msix\test-cert.pfx -PfxPassword test1234
    Add-AppxPackage .\msix\out\FluentRecorder_1.0.0.0_x64.msix
    Get-AppxPackage *FluentRecorder* | Remove-AppxPackage
#>
param(
  [Parameter(Mandatory)] [string] $Version,
  [ValidateSet('x64', 'arm64')] [string] $Arch = 'x64',
  [switch] $SkipBuild,
  [string] $Pfx,
  [string] $PfxPassword = 'test1234',
  # Replace with the values from Partner Center once the name is reserved.
  [string] $IdentityName = 'minhtrong67.FluentRecorder',
  [string] $Publisher = 'CN=9DAF801F-35C3-437E-878F-CECBC6840B6F',
  [string] $PublisherDisplayName = 'minhtrong67'
)

$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
Set-Location $root

if ($Version -notmatch '^\d+\.\d+\.\d+\.\d+$') { throw 'Version must look like 1.0.0.0' }

# ---- 1. Build the app -------------------------------------------------------------
$triple = if ($Arch -eq 'arm64') { 'aarch64-pc-windows-msvc' } else { $null }
if (-not $SkipBuild) {
  if ($triple) { pnpm build --no-bundle --target $triple } else { pnpm build --no-bundle }
  if ($LASTEXITCODE -ne 0) { throw 'Build failed' }
}

# The shared Cargo workspace keeps one target folder in the parent directory.
$candidates = @(
  (Join-Path $root '..\target'),
  (Join-Path $root 'src-tauri\target')
) | ForEach-Object { if ($triple) { Join-Path $_ "$triple\release" } else { Join-Path $_ 'release' } }
$exe = $candidates | ForEach-Object { Join-Path $_ 'fluent-recorder.exe' } | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $exe) { throw 'fluent-recorder.exe not found. Run: pnpm build --no-bundle' }

# ---- 2. Test certificate (only when signing) ------------------------------------------
$pubValue = $Publisher
if ($Pfx) {
  if (-not (Test-Path $Pfx)) {
    $cert = New-SelfSignedCertificate -Type Custom -Subject 'CN=FluentRecorderTest' `
      -KeyUsage DigitalSignature -FriendlyName 'Fluent Recorder test' `
      -CertStoreLocation 'Cert:\CurrentUser\My' `
      -TextExtension @('2.5.29.37={text}1.3.6.1.5.5.7.3.3', '2.5.29.19={text}')
    $pw = ConvertTo-SecureString $PfxPassword -AsPlainText -Force
    Export-PfxCertificate -Cert $cert -FilePath $Pfx -Password $pw | Out-Null
    Write-Host "Created test certificate: $Pfx"
    Write-Host 'Trust it once (admin): Import-Certificate -FilePath <cer> -CertStoreLocation Cert:\LocalMachine\TrustedPeople'
    $cer = [IO.Path]::ChangeExtension($Pfx, '.cer')
    Export-Certificate -Cert $cert -FilePath $cer | Out-Null
  }
  # The manifest publisher must match the certificate subject.
  $x509 = New-Object Security.Cryptography.X509Certificates.X509Certificate2($Pfx, $PfxPassword)
  $pubValue = $x509.Subject
}

# ---- 3. Stage the package ---------------------------------------------------------------
$stage = Join-Path $PSScriptRoot 'stage'
$out = Join-Path $PSScriptRoot 'out'
Remove-Item $stage -Recurse -Force -ErrorAction SilentlyContinue
New-Item $stage, $out -ItemType Directory -Force | Out-Null
Copy-Item $exe $stage
Copy-Item (Join-Path $PSScriptRoot 'Assets') (Join-Path $stage 'Assets') -Recurse

$manifest = Get-Content (Join-Path $PSScriptRoot 'AppxManifest.template.xml') -Raw
$manifest = $manifest.Replace('{{IDENTITY}}', $IdentityName).
  Replace('{{PUBLISHER}}', [Security.SecurityElement]::Escape($pubValue)).
  Replace('{{PUBLISHER_DISPLAY}}', $PublisherDisplayName).
  Replace('{{VERSION}}', $Version).
  Replace('{{ARCH}}', $Arch)
Set-Content (Join-Path $stage 'AppxManifest.xml') $manifest -Encoding UTF8

# ---- 4. Pack and sign -----------------------------------------------------------------------
function Find-SdkTool($name) {
  $hit = Get-ChildItem "${env:ProgramFiles(x86)}\Windows Kits\10\bin" -Recurse -Filter $name -ErrorAction SilentlyContinue |
    Where-Object { $_.FullName -match '\\x64\\' } | Sort-Object FullName -Descending | Select-Object -First 1
  if (-not $hit) { throw "$name not found. Install the Windows 10/11 SDK." }
  $hit.FullName
}

$msix = Join-Path $out "FluentRecorder_${Version}_$Arch.msix"
& (Find-SdkTool 'makeappx.exe') pack /d $stage /p $msix /o
if ($LASTEXITCODE -ne 0) { throw 'makeappx failed' }

if ($Pfx) {
  & (Find-SdkTool 'signtool.exe') sign /fd SHA256 /f $Pfx /p $PfxPassword $msix
  if ($LASTEXITCODE -ne 0) { throw 'signtool failed' }
  Write-Host 'Signed test package.'
} else {
  Write-Host 'Unsigned package for the Microsoft Store.'
}
Write-Host "Done: $msix"
