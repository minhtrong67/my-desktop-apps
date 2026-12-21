<#
  Downloads FFmpeg for Windows and copies ffmpeg.exe + ffprobe.exe into src-tauri/resources/ffmpeg,
  where Tauri bundles them with the installer.

  -Flavor gpl   (default) gyan.dev "essentials" build: includes x264, x265, VP9, AV1 and MP3 encoders.
                License: GPL v3 - distributing it inside your installer means you must comply with the GPL.
  -Flavor lgpl  BtbN LGPL build: no x264/x265 (H.264/H.265 encoding will be unavailable), easier licensing.
#>
param([ValidateSet("gpl","lgpl")][string]$Flavor = "gpl")

$ErrorActionPreference = "Stop"
$dest = Join-Path $PSScriptRoot "..\src-tauri\resources\ffmpeg"
New-Item -ItemType Directory -Force -Path $dest | Out-Null
$tmp = Join-Path $env:TEMP "fs-ffmpeg"
Remove-Item -Recurse -Force $tmp -ErrorAction SilentlyContinue
New-Item -ItemType Directory -Force -Path $tmp | Out-Null

$url = if ($Flavor -eq "gpl") { "https://www.gyan.dev/ffmpeg/builds/ffmpeg-release-essentials.zip" }
       else { "https://github.com/BtbN/FFmpeg-Builds/releases/download/latest/ffmpeg-master-latest-win64-lgpl.zip" }
$zip = Join-Path $tmp "ffmpeg.zip"
Write-Host "Downloading $url ..."
Invoke-WebRequest -Uri $url -OutFile $zip
Expand-Archive -Path $zip -DestinationPath $tmp -Force
foreach ($name in "ffmpeg.exe","ffprobe.exe") {
  $f = Get-ChildItem -Path $tmp -Recurse -Filter $name | Select-Object -First 1
  if (-not $f) { throw "$name not found in the archive" }
  Copy-Item $f.FullName (Join-Path $dest $name) -Force
}
Remove-Item -Recurse -Force $tmp
Write-Host "Done. FFmpeg ($Flavor) is in $dest"
