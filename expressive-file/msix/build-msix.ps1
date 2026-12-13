<#
  Builds the MSIX package of Expressive File (run from the project root, Windows PowerShell or PowerShell 7).

  Test build (signed, for local install):
    .\msix\build-msix.ps1 -Version 1.3.0.0 -SkipBuild -Pfx .\msix\test-cert.pfx -PfxPassword test1234
  Store build (unsigned, the Store signs it):
    .\msix\build-msix.ps1 -Version 1.3.0.0 -SkipBuild

  Needs: Windows 10/11 SDK (makeappx, makepri, signtool) and, without -SkipBuild, pnpm + Rust.
  If the .pfx does not exist it is created (self-signed, subject = Publisher). Trusting it needs an Administrator PowerShell once.
#>
param(
  [Parameter(Mandatory = $true)][string]$Version,
  [switch]$SkipBuild,
  [string]$Pfx,
  [string]$PfxPassword = 'test1234',
  [string]$OutDir
)
$ErrorActionPreference = 'Stop'
$msix = $PSScriptRoot
$root = Split-Path $msix -Parent
if (-not $OutDir) { $OutDir = Join-Path $msix 'out' }

if ($Version -notmatch '^\d+\.\d+\.\d+\.\d+$') { throw "Version must have 4 parts, for example 1.3.0.0 (got '$Version')." }
if (-not $Version.EndsWith('.0')) { Write-Warning 'The Store reserves the last part of the version: use x.y.z.0 for the package you upload.' }
$id = Get-Content (Join-Path $msix 'store-identity.json') -Raw | ConvertFrom-Json

# --- Windows SDK tools ------------------------------------------------------------------------------------------------
function Find-SdkTool([string]$name) {
  $kits = Join-Path ${env:ProgramFiles(x86)} 'Windows Kits\10\bin'
  $hit = Get-ChildItem $kits -Directory -ErrorAction SilentlyContinue | Where-Object { $_.Name -match '^10\.' } | Sort-Object { [version]$_.Name } -Descending |
    ForEach-Object { Join-Path $_.FullName "x64\$name" } | Where-Object { Test-Path $_ } | Select-Object -First 1
  if (-not $hit) { throw "$name not found. Install the Windows 10/11 SDK (Signing Tools and MSIX Packaging Tools)." }
  return $hit
}
$makeappx = Find-SdkTool 'makeappx.exe'
$makepri = Find-SdkTool 'makepri.exe'

# --- build the app ----------------------------------------------------------------------------------------------------
Push-Location $root
try {
  if (-not $SkipBuild) { pnpm install; if ($LASTEXITCODE) { throw 'pnpm install failed' }; pnpm build --no-bundle; if ($LASTEXITCODE) { throw 'build failed' } }
  # the Rust target folder can sit in the project, in src-tauri, in a parent Cargo workspace, or wherever CARGO_TARGET_DIR points
  $dirs = New-Object System.Collections.Generic.List[string]
  if ($env:CARGO_TARGET_DIR) { $dirs.Add((Join-Path $env:CARGO_TARGET_DIR 'release')) }
  $dirs.Add((Join-Path $root 'src-tauri\target\release'))
  $walk = $root
  for ($i = 0; $i -lt 4 -and $walk; $i++) { $dirs.Add((Join-Path $walk 'target\release')); $walk = Split-Path $walk -Parent }
  $exe = $dirs | ForEach-Object { Join-Path $_ $id.Executable } | Where-Object { Test-Path $_ } | Sort-Object { (Get-Item $_).LastWriteTime } -Descending | Select-Object -First 1
  if (-not $exe) { throw "$($id.Executable) not found. Run: pnpm build --no-bundle" }

  # --- signing identity: a test certificate must have the same subject as the package Publisher ---------------------------
  $publisher = $id.Publisher
  $secure = $null
  if ($Pfx) {
    $secure = ConvertTo-SecureString $PfxPassword -AsPlainText -Force
    if (-not (Test-Path $Pfx)) {
      Write-Host "Creating test certificate $Pfx ($publisher)"
      $cert = New-SelfSignedCertificate -Type Custom -Subject $publisher -KeyUsage DigitalSignature -FriendlyName 'Expressive File test' `
        -CertStoreLocation 'Cert:\CurrentUser\My' -KeyExportPolicy Exportable -NotAfter (Get-Date).AddYears(3) `
        -TextExtension @('2.5.29.37={text}1.3.6.1.5.5.7.3.3', '2.5.29.19={text}')
      Export-PfxCertificate -Cert $cert -FilePath $Pfx -Password $secure | Out-Null
      Remove-Item "Cert:\CurrentUser\My\$($cert.Thumbprint)" -ErrorAction SilentlyContinue
    }
    $pc = New-Object System.Security.Cryptography.X509Certificates.X509Certificate2 -ArgumentList (Resolve-Path $Pfx).Path, $PfxPassword
    $publisher = $pc.Subject
    $admin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
    $trusted = Get-ChildItem Cert:\LocalMachine\TrustedPeople -ErrorAction SilentlyContinue | Where-Object { $_.Thumbprint -eq $pc.Thumbprint }
    if (-not $trusted) {
      if ($admin) { Import-PfxCertificate -FilePath $Pfx -CertStoreLocation Cert:\LocalMachine\TrustedPeople -Password $secure | Out-Null; Write-Host 'Test certificate trusted.' }
      else { Write-Warning 'Run this script once from an Administrator PowerShell so Windows trusts the test certificate (needed to install the test package).' }
    }
  }

  # --- layout: exe + Assets + manifest + resources.pri ---------------------------------------------------------------------
  $layout = Join-Path $msix 'layout'
  if (Test-Path $layout) { Remove-Item $layout -Recurse -Force }
  New-Item -ItemType Directory -Path "$layout\Assets" | Out-Null
  Write-Host "Using $exe"
  Copy-Item $exe $layout
  Get-ChildItem (Join-Path $root 'src-tauri\icons\store') -File -Filter *.png | Copy-Item -Destination "$layout\Assets"

  $xml = Get-Content (Join-Path $msix 'AppxManifest.xml.template') -Raw
  $map = @{ IdentityName = $id.IdentityName; Publisher = $publisher; Version = $Version; DisplayName = $id.DisplayName; PublisherDisplayName = $id.PublisherDisplayName; Description = $id.Description; Executable = $id.Executable }
  foreach ($k in $map.Keys) { $xml = $xml.Replace("{{$k}}", [System.Security.SecurityElement]::Escape([string]$map[$k])) }
  [System.IO.File]::WriteAllText("$layout\AppxManifest.xml", $xml, (New-Object System.Text.UTF8Encoding $false))

  $cfg = Join-Path $msix 'priconfig.xml'
  & $makepri createconfig /cf $cfg /dq en-US /o | Out-Null; if ($LASTEXITCODE) { throw 'makepri createconfig failed' }
  & $makepri new /pr $layout /cf $cfg /mn "$layout\AppxManifest.xml" /of "$layout\resources.pri" /o | Out-Null; if ($LASTEXITCODE) { throw 'makepri new failed' }
  Remove-Item $cfg -ErrorAction SilentlyContinue

  # --- pack (+ sign) -----------------------------------------------------------------------------------------------------
  New-Item -ItemType Directory -Force $OutDir | Out-Null
  $out = Join-Path $OutDir ("{0}_{1}_x64.msix" -f $id.OutputPrefix, $Version)
  & $makeappx pack /d $layout /p $out /o | Out-Null; if ($LASTEXITCODE) { throw 'makeappx failed' }
  if ($Pfx) {
    $signtool = Find-SdkTool 'signtool.exe'
    & $signtool sign /fd SHA256 /f $Pfx /p $PfxPassword $out | Out-Null; if ($LASTEXITCODE) { throw 'signtool failed' }
    Write-Host "Signed test package: $out"
  } else {
    Write-Host "Unsigned Store package: $out  (upload this in Partner Center)"
  }
  Remove-Item $layout -Recurse -Force
}
finally { Pop-Location }
