<#
  Builds the Fluent MD MSIX package.
    Local test : .\msix\build-msix.ps1 -Version 4.1.1.0 -Pfx .\msix\test-cert.pfx -PfxPassword test1234
    Store      : .\msix\build-msix.ps1 -Version 4.1.1.0
#>
param(
    [Parameter(Mandatory = $true)][ValidatePattern('^\d+\.\d+\.\d+\.0$')][string]$Version,
    [switch]$SkipBuild,
    [string]$Pfx,
    [string]$PfxPassword
)
$ErrorActionPreference = 'Stop'
$msix = $PSScriptRoot
$app = Split-Path $msix -Parent
$id = Get-Content (Join-Path $msix 'identity.json') -Raw | ConvertFrom-Json

if (-not $Pfx -and $id.publisher -eq 'CN=minhtrong67') {
    throw 'Store build: put Name, Publisher and PublisherDisplayName from Partner Center (Product identity) into msix\identity.json.'
}

function Find-SdkTool([string]$name) {
    $tool = Get-ChildItem "${env:ProgramFiles(x86)}\Windows Kits\10\bin\10.*\x64\$name" -ErrorAction SilentlyContinue |
        Sort-Object { [version]$_.Directory.Parent.Name } | Select-Object -Last 1
    if (-not $tool) { throw "$name not found. Install the Windows 10/11 SDK." }
    $tool.FullName
}
function Invoke-Tool([string]$exe, [string[]]$arguments) {
    & $exe @arguments | Out-Host
    if ($LASTEXITCODE -ne 0) { throw "$(Split-Path $exe -Leaf) failed ($LASTEXITCODE)." }
}
$makeappx = Find-SdkTool 'makeappx.exe'
$makepri = Find-SdkTool 'makepri.exe'

if (-not $SkipBuild) {
    Push-Location $app
    try { pnpm build; if ($LASTEXITCODE -ne 0) { throw 'pnpm build failed.' } } finally { Pop-Location }
}
# The Cargo workspace root (one level up) holds the shared target folder.
$exe = @((Join-Path $app '..\target\release\fluent-md.exe'), (Join-Path $app 'src-tauri\target\release\fluent-md.exe')) |
    Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $exe) { throw 'fluent-md.exe not found. Run "pnpm build" first.' }

$out = Join-Path $msix 'out'
$stage = Join-Path $out 'stage'
if (Test-Path $stage) { Remove-Item $stage -Recurse -Force }
New-Item $stage -ItemType Directory -Force | Out-Null
Copy-Item $exe $stage
Copy-Item (Join-Path $msix 'Assets') $stage -Recurse
# The .md file icon uses the same artwork, in every target size.
Get-ChildItem "$stage\Assets\Square44x44Logo.*" | ForEach-Object {
    Copy-Item $_.FullName (Join-Path $_.DirectoryName ($_.Name -replace '^Square44x44Logo', 'FileLogo'))
}

$esc = { param($s) [System.Security.SecurityElement]::Escape($s) }
$manifest = (Get-Content (Join-Path $msix 'AppxManifest.xml') -Raw).
    Replace('{NAME}', (& $esc $id.name)).
    Replace('{PUBLISHER}', (& $esc $id.publisher)).
    Replace('{PUBLISHER_DISPLAY}', (& $esc $id.publisherDisplayName)).
    Replace('{VERSION}', $Version)
Set-Content (Join-Path $stage 'AppxManifest.xml') $manifest -Encoding UTF8

# resources.pri is what lets Windows pick the right icon size.
$priConfig = Join-Path $out 'priconfig.xml'
Invoke-Tool $makepri @('createconfig', '/cf', $priConfig, '/dq', 'en-US', '/o')
[xml]$cfg = Get-Content $priConfig -Raw
$packaging = $cfg.SelectSingleNode('/resources/packaging')
if ($packaging) { [void]$packaging.ParentNode.RemoveChild($packaging) }  # keep a single resources.pri
$cfg.Save($priConfig)
Invoke-Tool $makepri @('new', '/pr', $stage, '/cf', $priConfig, '/mn', "$stage\AppxManifest.xml", '/of', "$stage\resources.pri", '/o')

$package = Join-Path $out "FluentMD_${Version}_x64.msix"
Invoke-Tool $makeappx @('pack', '/d', $stage, '/p', $package, '/o')

if ($Pfx) {
    if (-not $PfxPassword) { throw '-PfxPassword is required with -Pfx.' }
    $signtool = Find-SdkTool 'signtool.exe'
    if (-not [IO.Path]::IsPathRooted($Pfx)) { $Pfx = Join-Path (Get-Location) $Pfx }
    $password = ConvertTo-SecureString $PfxPassword -AsPlainText -Force
    if (-not (Test-Path $Pfx)) {
        Write-Host 'Creating a test certificate...'
        $new = New-SelfSignedCertificate -Type Custom -Subject $id.publisher -KeyUsage DigitalSignature `
            -CertStoreLocation 'Cert:\CurrentUser\My' -FriendlyName 'Fluent MD test' `
            -TextExtension @('2.5.29.37={text}1.3.6.1.5.5.7.3.3', '2.5.29.19={text}')
        Export-PfxCertificate -Cert $new -FilePath $Pfx -Password $password | Out-Null
    }
    $cert = New-Object System.Security.Cryptography.X509Certificates.X509Certificate2($Pfx, $PfxPassword)
    if ($cert.Subject -ne $id.publisher) { throw "Certificate is '$($cert.Subject)' but identity.json says '$($id.publisher)'. Delete the .pfx and run again." }
    Invoke-Tool $signtool @('sign', '/fd', 'SHA256', '/f', $Pfx, '/p', $PfxPassword, $package)

    # Windows only installs the package if the certificate is trusted on this PC (needs admin, once).
    if (-not (Test-Path "Cert:\LocalMachine\TrustedPeople\$($cert.Thumbprint)")) {
        $cer = [IO.Path]::ChangeExtension($Pfx, '.cer')
        [IO.File]::WriteAllBytes($cer, $cert.Export('Cert'))
        try { Import-Certificate -FilePath $cer -CertStoreLocation 'Cert:\LocalMachine\TrustedPeople' | Out-Null }
        catch { Write-Warning "Run once in an Administrator PowerShell: Import-Certificate -FilePath '$cer' -CertStoreLocation Cert:\LocalMachine\TrustedPeople" }
    }
}
Write-Host "Done: $package" -ForegroundColor Green
