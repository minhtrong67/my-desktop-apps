<#
.SYNOPSIS
  Replaces the logos in an .msix made by MSIX Packaging Tool with the full, correctly sized set.

.DESCRIPTION
  The tool generates a manifest with a single logo that it scales itself, which looks blurry on the taskbar,
  Start and the Store. This script unpacks the package, copies store-assets/msix-assets into Assets\,
  points the manifest at them, and packs it again.

.EXAMPLE
  .\scripts\fix-msix-assets.ps1 -Package "C:\out\CustomFolderIcon.msix"

  The result is unsigned (CustomFolderIcon.fixed.msix). That is fine for the Store, which signs it for you.
  To test it locally, sign it with your own certificate first.
#>
param(
  [Parameter(Mandatory)] [string] $Package,
  [string] $Output = ($Package -replace "\.msix$", ".fixed.msix")
)

$ErrorActionPreference = "Stop"
$root = Resolve-Path "$PSScriptRoot\.."
$assets = Join-Path $root "store-assets\msix-assets"

$makeappx = Get-ChildItem "${env:ProgramFiles(x86)}\Windows Kits\10\bin\*\x64\makeappx.exe" -ErrorAction SilentlyContinue |
  Sort-Object FullName -Descending | Select-Object -First 1
if (-not $makeappx) { throw "makeappx.exe not found. Install the Windows 10/11 SDK." }

$work = Join-Path $env:TEMP ("msix-fix-" + [guid]::NewGuid())
& $makeappx.FullName unpack /p $Package /d $work /o | Out-Null
if ($LASTEXITCODE -ne 0) { throw "Could not unpack the package." }

# 1) logos: replace whatever the tool generated
$dest = Join-Path $work "Assets"
Remove-Item $dest -Recurse -Force -ErrorAction SilentlyContinue
New-Item -ItemType Directory $dest | Out-Null
Copy-Item "$assets\*" $dest

# 2) manifest: point every logo at the new files (Windows picks the right scale/target size by itself)
$manifestPath = Join-Path $work "AppxManifest.xml"
[xml]$xml = Get-Content $manifestPath -Raw
$ns = New-Object System.Xml.XmlNamespaceManager($xml.NameTable)
$ns.AddNamespace("m", "http://schemas.microsoft.com/appx/manifest/foundation/windows10")
$ns.AddNamespace("uap", "http://schemas.microsoft.com/appx/manifest/uap/windows10")
$uap = "http://schemas.microsoft.com/appx/manifest/uap/windows10"

$xml.SelectSingleNode("//m:Properties/m:Logo", $ns).InnerText = "Assets\StoreLogo.png"

foreach ($ve in $xml.SelectNodes("//uap:VisualElements", $ns)) {
  $ve.SetAttribute("BackgroundColor", "transparent")
  $ve.SetAttribute("Square150x150Logo", "Assets\Square150x150Logo.png")
  $ve.SetAttribute("Square44x44Logo", "Assets\Square44x44Logo.png")

  $tile = $ve.SelectSingleNode("uap:DefaultTile", $ns)
  if (-not $tile) { $tile = $xml.CreateElement("uap", "DefaultTile", $uap); $ve.AppendChild($tile) | Out-Null }
  $tile.SetAttribute("Wide310x150Logo", "Assets\Wide310x150Logo.png")
  $tile.SetAttribute("Square71x71Logo", "Assets\Square71x71Logo.png")
  $tile.SetAttribute("Square310x310Logo", "Assets\Square310x310Logo.png")

  $splash = $ve.SelectSingleNode("uap:SplashScreen", $ns)
  if (-not $splash) { $splash = $xml.CreateElement("uap", "SplashScreen", $uap); $ve.AppendChild($splash) | Out-Null }
  $splash.SetAttribute("Image", "Assets\SplashScreen.png")
}
$xml.Save($manifestPath)


# Resource index: lets Windows and the Store pick the right scale / target-size file for each logo.
# Without resources.pri the scaled files are ignored and the manifest paths are not found.
$makepri = Join-Path (Split-Path $makeappx.FullName) "makepri.exe"
Remove-Item "$work\resources.pri" -ErrorAction SilentlyContinue
if (Test-Path $makepri) {
  & $makepri createconfig /cf "$work\priconfig.xml" /dq en-US /o | Out-Null
  & $makepri new /pr $work /cf "$work\priconfig.xml" /mn "$work\AppxManifest.xml" /of "$work\resources.pri" /o | Out-Null
  if ($LASTEXITCODE -ne 0) { Write-Warning "makepri failed; the plain logo files are used instead." }
  Remove-Item "$work\priconfig.xml" -ErrorAction SilentlyContinue
} else {
  Write-Warning "makepri.exe not found; the plain logo files are used instead."
}

# 3) pack again (the old signature and block map are dropped, makeappx rebuilds the block map)
Remove-Item (Join-Path $work "AppxSignature.p7x"), (Join-Path $work "AppxBlockMap.xml") -ErrorAction SilentlyContinue
& $makeappx.FullName pack /d $work /p $Output /o | Out-Null
if ($LASTEXITCODE -ne 0) { throw "Could not pack the package." }
Remove-Item $work -Recurse -Force
Write-Host "Created $Output" -ForegroundColor Green
