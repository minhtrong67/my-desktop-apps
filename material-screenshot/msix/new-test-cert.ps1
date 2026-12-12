<#
.SYNOPSIS
  Creates a self-signed certificate for TEST builds of the MSIX package (run once, in an elevated PowerShell).

.DESCRIPTION
  The certificate subject must equal the Publisher in AppxManifest, otherwise Windows refuses to install the package.
  It writes msix\test-cert.pfx (used by build-msix.ps1 -Pfx) and trusts the certificate on this PC.
  Not needed for the Microsoft Store build: the Store signs the package itself.
#>
[CmdletBinding()]
param(
    [string]$Publisher = 'CN=9DAF801F-35C3-437E-878F-CECBC6840B6F',
    [string]$Password  = 'test1234'
)
$ErrorActionPreference = 'Stop'

$principal = [Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()
if (-not $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
    throw 'Run this script in an elevated (Administrator) PowerShell.'
}

$pfx = Join-Path $PSScriptRoot 'test-cert.pfx'
$cer = Join-Path $PSScriptRoot 'test-cert.cer'

$cert = New-SelfSignedCertificate -Type Custom -Subject $Publisher -KeyUsage DigitalSignature `
    -FriendlyName 'Material Screenshot (test)' -CertStoreLocation 'Cert:\CurrentUser\My' `
    -NotAfter (Get-Date).AddYears(3) `
    -TextExtension @('2.5.29.37={text}1.3.6.1.5.5.7.3.3', '2.5.29.19={text}')

Export-PfxCertificate -Cert $cert -FilePath $pfx -Password (ConvertTo-SecureString $Password -AsPlainText -Force) | Out-Null
Export-Certificate    -Cert $cert -FilePath $cer | Out-Null
Import-Certificate    -FilePath $cer -CertStoreLocation 'Cert:\LocalMachine\TrustedPeople' | Out-Null

Write-Host "Test certificate ready: $pfx (password: $Password)" -ForegroundColor Green
