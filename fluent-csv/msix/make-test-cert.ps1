<#
  Optional: makes a self-signed certificate so you can install the .msix on your own PC to test it
  (icons in File Explorer, file associations, Start tile) before uploading. The Store does not need it.
  Run PowerShell as Administrator.
  Then:  .\msix\build-msix.ps1 -Pfx .\msix\test-cert.pfx -PfxPassword test1234
         Add-AppxPackage .\msix\out\FluentCSV_4.1.0.0_x64.msix
#>
$subject = "CN=9DAF801F-35C3-437E-878F-CECBC6840B6F"   # must match Identity/Publisher in AppxManifest.xml
$cert = New-SelfSignedCertificate -Type Custom -Subject $subject -KeyUsage DigitalSignature -FriendlyName "Fluent CSV test" `
  -CertStoreLocation "Cert:\CurrentUser\My" -TextExtension @("2.5.29.37={text}1.3.6.1.5.5.7.3.3", "2.5.29.19={text}")
$secret = ConvertTo-SecureString -String "test1234" -Force -AsPlainText
Export-PfxCertificate -Cert $cert -FilePath "$PSScriptRoot\test-cert.pfx" -Password $secret | Out-Null
Export-Certificate -Cert $cert -FilePath "$PSScriptRoot\test-cert.cer" | Out-Null
Import-Certificate -FilePath "$PSScriptRoot\test-cert.cer" -CertStoreLocation "Cert:\LocalMachine\TrustedPeople" | Out-Null
Write-Host "Done. Password: test1234"
