<#
.SYNOPSIS
  Packs Fluent Photos as an MSIX: a signed test package, or the unsigned package for the Microsoft Store.

.EXAMPLE
  # one time (PowerShell as Administrator): create and trust a test certificate
  .\msix\build-msix.ps1 -NewTestCert

  # signed test package
  .\msix\build-msix.ps1 -Version 2.1.0.0 -SkipBuild -Pfx .\msix\test-cert.pfx -PfxPassword test1234

  # package for the Store (no signing, Microsoft signs it)
  .\msix\build-msix.ps1 -Version 2.1.0.0 -SkipBuild
#>
[CmdletBinding()]
param(
  [string]$Version = "",          # x.y.z.0 (the last number must stay 0 for the Store). Default: package.json version + ".0"
  [switch]$SkipBuild,             # use the exe from the last "pnpm build --no-bundle"
  [string]$Pfx = "",              # sign with this certificate (test packages only)
  [string]$PfxPassword = "test1234",
  [switch]$NewTestCert            # create msix\test-cert.pfx and trust it (needs Administrator)
)

$ErrorActionPreference = "Stop"
$Msix      = $PSScriptRoot
$Root      = Split-Path -Parent $Msix
$Name      = "FluentPhotos"
$ExeName   = "fluent-photos.exe"
$Publisher = "CN=9DAF801F-35C3-437E-878F-CECBC6840B6F"   # Partner Center > Product identity > Package/Identity/Publisher

function Find-SdkTool([string]$tool) {
  $bin = Join-Path ${env:ProgramFiles(x86)} "Windows Kits\10\bin"
  $hit = Get-ChildItem $bin -Recurse -Filter $tool -ErrorAction SilentlyContinue |
    Where-Object { $_.FullName -match "\\x64\\" } | Sort-Object FullName -Descending | Select-Object -First 1
  if (-not $hit) { throw "$tool not found. Install the Windows 10/11 SDK (Visual Studio Installer > Windows SDK)." }
  $hit.FullName
}

# ---------- test certificate ----------
if ($NewTestCert) {
  $pfxPath = Join-Path $Msix "test-cert.pfx"
  $cert = New-SelfSignedCertificate -Type Custom -Subject $Publisher -KeyUsage DigitalSignature -FriendlyName "Fluent Photos test" `
    -CertStoreLocation "Cert:\CurrentUser\My" -TextExtension @("2.5.29.37={text}1.3.6.1.5.5.7.3.3", "2.5.29.19={text}")
  $secure = ConvertTo-SecureString $PfxPassword -AsPlainText -Force
  Export-PfxCertificate -Cert $cert -FilePath $pfxPath -Password $secure | Out-Null
  $cer = Join-Path $Msix "test-cert.cer"
  Export-Certificate -Cert $cert -FilePath $cer | Out-Null
  Import-Certificate -FilePath $cer -CertStoreLocation "Cert:\LocalMachine\TrustedPeople" | Out-Null   # lets Windows install the test package
  Remove-Item $cer
  Write-Host "Test certificate ready: $pfxPath (password: $PfxPassword)" -ForegroundColor Green
  return
}

# ---------- version ----------
if (-not $Version) {
  $Version = ((Get-Content (Join-Path $Root "package.json") -Raw | ConvertFrom-Json).version) + ".0"
}
if ($Version -notmatch '^\d+\.\d+\.\d+\.0$') { throw "Version must look like 2.1.0.0 (the Store reserves the last number)." }

# ---------- build ----------
if (-not $SkipBuild) {
  Push-Location $Root
  try { pnpm install; if ($LASTEXITCODE) { throw "pnpm install failed" }; pnpm build --no-bundle; if ($LASTEXITCODE) { throw "build failed" } } finally { Pop-Location }
}

# the exe is in src-tauri\target\release, or in the shared workspace target folder above the project
$candidates = @()
for ($d = $Root; $d; $d = Split-Path -Parent $d) {
  $p = Join-Path $d "target\release\$ExeName"; if (Test-Path $p) { $candidates += Get-Item $p }
  $p = Join-Path $d "src-tauri\target\release\$ExeName"; if (Test-Path $p) { $candidates += Get-Item $p }
}
$exe = $candidates | Sort-Object LastWriteTime -Descending | Select-Object -First 1
if (-not $exe) { throw "$ExeName not found. Run: pnpm build --no-bundle" }
Write-Host "Using $($exe.FullName)  ($($exe.LastWriteTime))"

# ---------- stage ----------
$stage = Join-Path $Msix ".stage"
$out   = Join-Path $Msix "out"
if (Test-Path $stage) { Remove-Item $stage -Recurse -Force }
New-Item -ItemType Directory $stage, $out -Force | Out-Null
Copy-Item $exe.FullName (Join-Path $stage $ExeName)
Copy-Item (Join-Path $Msix "Assets") (Join-Path $stage "Assets") -Recurse
# makeappx needs the exact file names used in the manifest, so each logo also gets a plain copy (taken from the scale-200 image)
foreach ($n in "Square44x44Logo", "Square71x71Logo", "Square150x150Logo", "Square310x310Logo", "Wide310x150Logo", "StoreLogo") {
  $plain = Join-Path $stage "Assets\$n.png"
  if (-not (Test-Path $plain)) { Copy-Item (Join-Path $stage "Assets\$n.scale-200.png") $plain }
}
(Get-Content (Join-Path $Msix "AppxManifest.xml") -Raw -Encoding UTF8).Replace("{{VERSION}}", $Version) |
  Set-Content (Join-Path $stage "AppxManifest.xml") -Encoding UTF8

# ---------- resource index ----------
# resources.pri lets Windows pick the right icon file (scale, targetsize, unplated). Without it the icon is drawn on a grey plate.
$makepri = Find-SdkTool "makepri.exe"
$priCfg  = Join-Path $Msix ".priconfig.xml"
& $makepri createconfig /cf $priCfg /dq en-US /pv 10.0.0 /o | Out-Host
if ($LASTEXITCODE) { throw "makepri createconfig failed" }
& $makepri new /pr $stage /cf $priCfg /mn (Join-Path $stage "AppxManifest.xml") /of (Join-Path $stage "resources.pri") /o | Out-Host
if ($LASTEXITCODE) { throw "makepri new failed" }
Remove-Item $priCfg -Force

# ---------- pack ----------
$pkg = Join-Path $out "${Name}_${Version}_x64.msix"
& (Find-SdkTool "makeappx.exe") pack /d $stage /p $pkg /o /h SHA256 | Out-Host
if ($LASTEXITCODE) { throw "makeappx failed" }

# ---------- sign (test packages only) ----------
if ($Pfx) {
  $c = New-Object System.Security.Cryptography.X509Certificates.X509Certificate2 (Resolve-Path $Pfx).Path, $PfxPassword
  if ($c.Subject -ne $Publisher) { Write-Warning "Certificate subject '$($c.Subject)' does not match the manifest publisher '$Publisher': Windows will refuse to install the package." }
  & (Find-SdkTool "signtool.exe") sign /fd SHA256 /f (Resolve-Path $Pfx).Path /p $PfxPassword $pkg | Out-Host
  if ($LASTEXITCODE) { throw "signtool failed" }
  Write-Host "Signed test package: $pkg" -ForegroundColor Green
} else {
  Write-Host "Package for the Store (unsigned): $pkg" -ForegroundColor Green
}
Remove-Item $stage -Recurse -Force
