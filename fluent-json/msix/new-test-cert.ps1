<#
.SYNOPSIS
  Creates a self-signed test certificate (msix\test-cert.pfx) for sideloading a test build of Fluent JSON.
  You can also copy the test-cert.pfx you already use for another app: build-msix.ps1 takes the publisher from the certificate.

.EXAMPLE
  .\msix\new-test-cert.ps1
  .\msix\new-test-cert.ps1 -Subject "CN=minhtrong67" -Password test1234
#>
[CmdletBinding()]
param(
  [string]$Subject = 'CN=minhtrong67',
  [string]$Password = 'test1234',
  [string]$Out = (Join-Path $PSScriptRoot 'test-cert.pfx')
)
$ErrorActionPreference = 'Stop'

$cert = New-SelfSignedCertificate -Type Custom -Subject $Subject -KeyUsage DigitalSignature `
  -FriendlyName 'Fluent JSON test certificate' -CertStoreLocation 'Cert:\CurrentUser\My' -KeyExportPolicy Exportable `
  -TextExtension @('2.5.29.37={text}1.3.6.1.5.5.7.3.3', '2.5.29.19={text}') -NotAfter (Get-Date).AddYears(3)

Export-PfxCertificate -Cert $cert -FilePath $Out -Password (ConvertTo-SecureString $Password -AsPlainText -Force) | Out-Null
$cer = [IO.Path]::ChangeExtension($Out, '.cer')
Export-Certificate -Cert $cert -FilePath $cer | Out-Null
Write-Host "Created $Out (password: $Password)"

# A sideloaded package is only installed when its certificate is trusted. This needs an elevated PowerShell.
$admin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if ($admin) {
  Import-Certificate -FilePath $cer -CertStoreLocation 'Cert:\LocalMachine\TrustedPeople' | Out-Null
  Write-Host 'Certificate trusted on this PC (LocalMachine\TrustedPeople).'
} else {
  Write-Warning "Not elevated, so the certificate is NOT trusted yet. Run this once in an Administrator PowerShell:`n  Import-Certificate -FilePath '$cer' -CertStoreLocation Cert:\LocalMachine\TrustedPeople"
}
