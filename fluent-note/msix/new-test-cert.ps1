<#
  Creates a self-signed TEST certificate for local MSIX installs (never uploaded to the Store).
  Run once in an ADMIN PowerShell:  .\msix\new-test-cert.ps1
  Output: msix\test-cert.pfx (password test1234). The Subject must equal the manifest Publisher.
#>
param([string]$Password = "test1234")
$ErrorActionPreference = "Stop"
$subject = "CN=9DAF801F-35C3-437E-878F-CECBC6840B6F"
$pfx = Join-Path $PSScriptRoot "test-cert.pfx"

$cert = New-SelfSignedCertificate -Type Custom -Subject $subject -KeyUsage DigitalSignature `
  -FriendlyName "Fluent Note (test)" -CertStoreLocation "Cert:\CurrentUser\My" `
  -TextExtension @("2.5.29.37={text}1.3.6.1.5.5.7.3.3", "2.5.29.19={text}")
Export-PfxCertificate -Cert $cert -FilePath $pfx -Password (ConvertTo-SecureString $Password -AsPlainText -Force) | Out-Null

# trust it so Add-AppxPackage accepts the test package (needs admin)
$cer = Join-Path $env:TEMP "fluent-note-test.cer"
Export-Certificate -Cert $cert -FilePath $cer | Out-Null
Import-Certificate -FilePath $cer -CertStoreLocation "Cert:\LocalMachine\TrustedPeople" | Out-Null
Remove-Item $cer
Write-Host "Created $pfx and trusted it on this PC."
