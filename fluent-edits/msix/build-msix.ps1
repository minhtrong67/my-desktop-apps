<#
.SYNOPSIS  Packs Fluent Edit as an .msix (Microsoft Store / local test).
.EXAMPLE   .\msix\build-msix.ps1 -Version 2.1.0.0 -SkipBuild -Pfx .\msix\test-cert.pfx -PfxPassword test1234   # signed test package
.EXAMPLE   .\msix\build-msix.ps1 -Version 2.1.0.0 -SkipBuild                                                    # unsigned, for the Store
#>
param(
  [string]$Version,                 # 4 parts, e.g. 2.1.0.0 (Store: the 4th part must be 0). Default: package.json version + ".0"
  [switch]$SkipBuild,               # reuse the existing release build
  [string]$Pfx,                     # optional: sign with this certificate (test installs only)
  [string]$PfxPassword = ''
)
$ErrorActionPreference = 'Stop'
$here = $PSScriptRoot
$root = Split-Path $here -Parent
Set-Location $root

if (-not $Version) { $Version = ((Get-Content package.json -Raw | ConvertFrom-Json).version) + '.0' }
if ($Version -notmatch '^\d+\.\d+\.\d+\.\d+$') { throw "Version must have 4 parts (e.g. 2.1.0.0), got '$Version'." }
if (-not $Version.EndsWith('.0')) { Write-Warning 'The Microsoft Store requires the 4th version part to be 0.' }

if (-not $SkipBuild) {
  pnpm install
  pnpm build --no-bundle
  if ($LASTEXITCODE -ne 0) { throw 'Build failed.' }
}

# --- locate the release exe (the Cargo workspace may keep `target` in a parent folder) ---
$exeName = 'fluent-edits.exe'
$cands = @()
$dir = $root
for ($i = 0; $i -lt 4 -and $dir; $i++) {
  $cands += Join-Path $dir "target\release\$exeName"
  $cands += Join-Path $dir "src-tauri\target\release\$exeName"
  $dir = Split-Path $dir -Parent
}
$exe = $cands | Where-Object { Test-Path $_ } | Sort-Object { (Get-Item $_).LastWriteTime } -Descending | Select-Object -First 1
if (-not $exe) { throw "Cannot find $exeName. Run: pnpm build --no-bundle" }
Write-Host "Using $exe"

# --- Windows SDK tools ---
$kits = Join-Path ${env:ProgramFiles(x86)} 'Windows Kits\10\bin'
$bin = Get-ChildItem $kits -Directory -ErrorAction SilentlyContinue | Where-Object { $_.Name -match '^10\.' } |
  Sort-Object { [version]$_.Name } -Descending | ForEach-Object { Join-Path $_.FullName 'x64' } |
  Where-Object { Test-Path (Join-Path $_ 'makeappx.exe') } | Select-Object -First 1
if (-not $bin) { throw 'Windows SDK not found (makeappx.exe). Install the "Windows SDK" (winget install Microsoft.WindowsSDK.10.0.26100).' }
$makeappx = Join-Path $bin 'makeappx.exe'; $makepri = Join-Path $bin 'makepri.exe'; $signtool = Join-Path $bin 'signtool.exe'

# --- stage the package layout ---
$stage = Join-Path $here 'stage'
$out = Join-Path $here 'out'
Remove-Item $stage -Recurse -Force -ErrorAction SilentlyContinue
New-Item $stage, (Join-Path $stage 'Assets'), $out -ItemType Directory -Force | Out-Null
Copy-Item $exe $stage
Copy-Item (Join-Path $here 'Assets\*') (Join-Path $stage 'Assets') -Recurse
# unscaled copies so the manifest paths exist even without scale lookup
foreach ($n in 'Square44x44Logo','Square71x71Logo','Square150x150Logo','Square310x310Logo','Wide310x150Logo','StoreLogo') {
  Copy-Item (Join-Path $here "Assets\$n.scale-100.png") (Join-Path $stage "Assets\$n.png")
}
(Get-Content (Join-Path $here 'AppxManifest.template.xml') -Raw).Replace('{{VERSION}}', $Version) |
  Set-Content (Join-Path $stage 'AppxManifest.xml') -Encoding UTF8

# --- resource index (needed for scale / targetsize icons) ---
$cfg = Join-Path $here 'priconfig.xml'
& $makepri createconfig /cf $cfg /dq en-US /pv 10.0.0 /o | Out-Null
& $makepri new /pr $stage /cf $cfg /mn (Join-Path $stage 'AppxManifest.xml') /of (Join-Path $stage 'resources.pri') /o | Out-Null
if ($LASTEXITCODE -ne 0) { throw 'makepri failed.' }
Remove-Item $cfg -Force -ErrorAction SilentlyContinue

# --- pack (+ sign) ---
$msix = Join-Path $out "FluentEdit_${Version}_x64.msix"
Remove-Item $msix -Force -ErrorAction SilentlyContinue
& $makeappx pack /d $stage /p $msix /o
if ($LASTEXITCODE -ne 0) { throw 'makeappx failed.' }

if ($Pfx) {
  if (-not (Test-Path $Pfx)) { throw "Certificate not found: $Pfx (run .\msix\new-test-cert.ps1 as Administrator first)." }
  & $signtool sign /fd SHA256 /f $Pfx /p $PfxPassword $msix
  if ($LASTEXITCODE -ne 0) { throw 'signtool failed.' }
  Write-Host 'Signed with the test certificate (local install only).' -ForegroundColor Yellow
} else {
  Write-Host 'Unsigned package: upload it to Partner Center (Microsoft signs it).' -ForegroundColor Yellow
}
Remove-Item $stage -Recurse -Force
Write-Host "Done: $msix" -ForegroundColor Green
