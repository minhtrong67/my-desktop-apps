#Requires -RunAsAdministrator
<#
  Creates a self-signed test certificate whose subject equals the manifest Publisher,
  exports test-cert.pfx (password: test1234) and test-cert.cer, and trusts it on this PC.
  Run once. Never upload or commit the .pfx.
#>
$ErrorActionPreference = 'Stop'
$subject  = 'CN=9DAF801F-35C3-437E-878F-CECBC6840B6F'
$password = ConvertTo-SecureString 'test1234' -AsPlainText -Force
$pfx = Join-Path $PSScriptRoot 'test-cert.pfx'
$cer = Join-Path $PSScriptRoot 'test-cert.cer'

$cert = New-SelfSignedCertificate -Type Custom -Subject $subject -KeyUsage DigitalSignature `
  -FriendlyName 'Fluent Switcher (test)' -CertStoreLocation 'Cert:\CurrentUser\My' -NotAfter (Get-Date).AddYears(2) `
  -TextExtension @('2.5.29.37={text}1.3.6.1.5.5.7.3.3', '2.5.29.19={text}')

Export-PfxCertificate -Cert $cert -FilePath $pfx -Password $password | Out-Null
Export-Certificate    -Cert $cert -FilePath $cer | Out-Null
Import-Certificate    -FilePath $cer -CertStoreLocation 'Cert:\LocalMachine\TrustedPeople' | Out-Null

Write-Host "Created $pfx" -ForegroundColor Green
