<#
.SYNOPSIS  Creates the self-signed test certificate used to sign a TEST build of the MSIX (not needed for the Store upload).
.NOTES     Run once, in PowerShell as Administrator. The certificate subject must equal the Publisher in AppxManifest.template.xml.
           Output: msix\test-cert.pfx (password: test1234) and msix\test-cert.cer, trusted on this PC (TrustedPeople).
#>
param(
  [string]$Subject = 'CN=9DAF801F-35C3-437E-878F-CECBC6840B6F',
  [string]$Password = 'test1234',
  [string]$OutDir = $PSScriptRoot
)
$ErrorActionPreference = 'Stop'
$cert = New-SelfSignedCertificate -Type Custom -Subject $Subject -KeyUsage DigitalSignature -FriendlyName 'Fluent Music (test)' `
  -CertStoreLocation 'Cert:\CurrentUser\My' -TextExtension @('2.5.29.37={text}1.3.6.1.5.5.7.3.3', '2.5.29.19={text}') -NotAfter (Get-Date).AddYears(2)
$pwd = ConvertTo-SecureString -String $Password -Force -AsPlainText
$pfx = Join-Path $OutDir 'test-cert.pfx'
$cer = Join-Path $OutDir 'test-cert.cer'
Export-PfxCertificate -Cert $cert -FilePath $pfx -Password $pwd | Out-Null
Export-Certificate -Cert $cert -FilePath $cer | Out-Null
# without trust the test package cannot be installed
Import-Certificate -FilePath $cer -CertStoreLocation 'Cert:\LocalMachine\TrustedPeople' | Out-Null
Remove-Item "Cert:\CurrentUser\My\$($cert.Thumbprint)" -Force
Write-Host "OK  $pfx  (password: $Password)" -ForegroundColor Green
