<#
  Creates a self-signed TEST certificate whose subject matches the Store publisher, exports it to
  msix\test-cert.pfx and trusts it on this PC. Run once, in PowerShell as Administrator.
  The test certificate is only for local installs; Store submissions are signed by Microsoft.
#>
param([string]$PfxPassword = 'test1234')
$ErrorActionPreference = 'Stop'
$subject = 'CN=9DAF801F-35C3-437E-878F-CECBC6840B6F'   # must equal Identity/Publisher in AppxManifest
$pfx = Join-Path $PSScriptRoot 'test-cert.pfx'
$cert = New-SelfSignedCertificate -Type Custom -Subject $subject -KeyUsage DigitalSignature `
  -FriendlyName 'Fluent Edit (test)' -CertStoreLocation 'Cert:\CurrentUser\My' `
  -TextExtension @('2.5.29.37={text}1.3.6.1.5.5.7.3.3', '2.5.29.19={text}')
$sec = ConvertTo-SecureString -String $PfxPassword -Force -AsPlainText
Export-PfxCertificate -Cert $cert -FilePath $pfx -Password $sec | Out-Null
$cer = Join-Path $env:TEMP 'fluent-edit-test.cer'
Export-Certificate -Cert $cert -FilePath $cer | Out-Null
Import-Certificate -FilePath $cer -CertStoreLocation 'Cert:\LocalMachine\TrustedPeople' | Out-Null
Write-Host "Test certificate ready: $pfx" -ForegroundColor Green
