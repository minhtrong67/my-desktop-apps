<#
  Fixes the icons of an .msix made by MSIX Packaging Tool (from the NSIS setup.exe).

  Why: the tool builds its own assets from the exe icon, with few sizes. For the CSV / TSV file types it then has no
  large icon, so File Explorer draws a small icon inside a frame in Large and Extra large icon views.
  This script replaces every logo with the full set from msix\Assets, points the file types at FileIcon,
  rebuilds resources.pri and packs the package again.

  Usage:  .\msix\fix-msix-icons.ps1 -Package C:\path\FluentCSV.msix
  Output: the same folder, <name>.fixed.msix   (sign it again if you test locally; the Store signs uploads itself)
#>
param(
  [Parameter(Mandatory = $true)][string]$Package,
  [string]$Pfx,
  [string]$PfxPassword
)
$ErrorActionPreference = "Stop"
function Find-SdkTool($name) {
  $hit = Get-ChildItem "${env:ProgramFiles(x86)}\Windows Kits\10\bin\*\x64\$name" -ErrorAction SilentlyContinue | Sort-Object FullName | Select-Object -Last 1
  if (-not $hit) { throw "$name not found. Install the Windows 10/11 SDK." }
  $hit.FullName
}
$makeappx = Find-SdkTool "makeappx.exe"; $makepri = Find-SdkTool "makepri.exe"
$assets = Join-Path $PSScriptRoot "Assets"
$work = Join-Path ([IO.Path]::GetTempPath()) ("fluentcsv-msix-" + [guid]::NewGuid().ToString("N"))
$pkgPath = (Resolve-Path $Package).Path
$fixed = [IO.Path]::ChangeExtension($pkgPath, ".fixed.msix")

& $makeappx unpack /p $pkgPath /d $work /o | Out-Null

# 1. replace the assets (old generated ones go away, so no stale scale/targetsize files stay behind)
$dest = Join-Path $work "Assets"
if (Test-Path $dest) { Remove-Item $dest -Recurse -Force }
Copy-Item $assets $dest -Recurse
Get-ChildItem $work -Filter "resources.pri" -Recurse | Remove-Item -Force

# 2. point the manifest at them
$mf = Join-Path $work "AppxManifest.xml"
[xml]$xml = Get-Content $mf -Raw
$ns = New-Object Xml.XmlNamespaceManager($xml.NameTable)
$ns.AddNamespace("m", "http://schemas.microsoft.com/appx/manifest/foundation/windows10")
$ns.AddNamespace("uap", "http://schemas.microsoft.com/appx/manifest/uap/windows10")
$uap = "http://schemas.microsoft.com/appx/manifest/uap/windows10"

$xml.SelectSingleNode("//m:Properties/m:Logo", $ns).InnerText = "Assets\StoreLogo.png"
$ve = $xml.SelectSingleNode("//uap:VisualElements", $ns)
$ve.SetAttribute("Square150x150Logo", "Assets\Square150x150Logo.png")
$ve.SetAttribute("Square44x44Logo", "Assets\Square44x44Logo.png")
$ve.SetAttribute("BackgroundColor", "transparent")
$tile = $ve.SelectSingleNode("uap:DefaultTile", $ns)
if ($tile) {
  $tile.SetAttribute("Wide310x150Logo", "Assets\Wide310x150Logo.png")
  $tile.SetAttribute("Square71x71Logo", "Assets\Square71x71Logo.png")
  $tile.SetAttribute("Square310x310Logo", "Assets\Square310x310Logo.png")
}
$splash = $ve.SelectSingleNode("uap:SplashScreen", $ns)
if ($splash) { $splash.SetAttribute("Image", "Assets\SplashScreen.png") }

# file types: every association gets the FileIcon set
foreach ($fta in $xml.SelectNodes("//uap:FileTypeAssociation", $ns)) {
  $logo = $fta.SelectSingleNode("uap:Logo", $ns)
  if (-not $logo) {
    $logo = $xml.CreateElement("uap", "Logo", $uap)
    $after = $fta.SelectSingleNode("uap:DisplayName", $ns)
    if ($after) { [void]$fta.InsertAfter($logo, $after) } else { [void]$fta.PrependChild($logo) }
  }
  $logo.InnerText = "Assets\FileIcon.png"
}
$xml.Save($mf)

# 3. resources.pri lets Windows choose the right scale / targetsize / unplated file
Push-Location $work
& $makepri createconfig /cf priconfig.xml /dq en-US /pv 10.0.0 /o | Out-Null
& $makepri new /pr $work /cf priconfig.xml /mn AppxManifest.xml /of resources.pri /o | Out-Null
Remove-Item priconfig.xml
Pop-Location

if (Test-Path $fixed) { Remove-Item $fixed -Force }
& $makeappx pack /d $work /p $fixed /o
if ($Pfx) { & (Find-SdkTool "signtool.exe") sign /fd SHA256 /f $Pfx /p $PfxPassword $fixed }
Remove-Item $work -Recurse -Force
Write-Host "Done: $fixed"
Write-Host "To see the new icons right away, clear the icon cache:  ie4uinit.exe -show"
