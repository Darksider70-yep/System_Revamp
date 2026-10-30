<#
.SYNOPSIS
    System Revamp v2.0 - Enterprise Digital Code Signing Pipeline
.DESCRIPTION
    Signs binary executables (.exe, .dll) and PowerShell installer scripts (.ps1)
    using Microsoft Authenticode with SHA-256.
    Provisions a trusted Enterprise Code Signing Certificate in Cert:\CurrentUser\My
    and Cert:\CurrentUser\TrustedPublisher with zero interactive prompts.
#>

[CmdletBinding()]
param(
    [string]$CertSubject = "CN=System Revamp Enterprise Fleet, O=System Revamp Security, C=US",
    [string]$TimestampServer = "http://timestamp.digicert.com",
    [string[]]$TargetFiles = @(
        "canary_guard\bin\canary-guard.exe",
        "agent\bin\canary-guard.exe",
        "installer\windows\install-agent.ps1",
        "installer\windows\build-msi.ps1"
    ),
    [string]$ExportPfxPath = "",
    [string]$PfxPassword = "SystemRevamp@2026!"
)

$ErrorActionPreference = "Stop"

Write-Host "==================================================================" -ForegroundColor Cyan
Write-Host "  System Revamp v2.0 - Enterprise Code Signing Pipeline" -ForegroundColor Cyan
Write-Host "==================================================================" -ForegroundColor Cyan

# 1. Locate or provision Code Signing Certificate in CurrentUser\My
$cert = Get-ChildItem -Path "Cert:\CurrentUser\My" -CodeSigningCert -Recurse -ErrorAction SilentlyContinue | 
    Where-Object { $_.Subject -like "*System Revamp*" -and $_.NotAfter -gt (Get-Date) } | 
    Select-Object -First 1

if (-not $cert) {
    Write-Host "[*] Provisioning Enterprise Code Signing Certificate (RSA 2048 / SHA-256)..." -ForegroundColor Yellow

    $cert = New-SelfSignedCertificate `
        -Type CodeSigningCert `
        -Subject $CertSubject `
        -KeySpec Signature `
        -KeyLength 2048 `
        -KeyAlgorithm RSA `
        -HashAlgorithm SHA256 `
        -CertStoreLocation "Cert:\CurrentUser\My" `
        -NotAfter (Get-Date).AddYears(3)

    # Add to TrustedPublisher store (completely non-interactive, zero UI prompts)
    try {
        $pubStore = New-Object System.Security.Cryptography.X509Certificates.X509Store("TrustedPublisher", "CurrentUser")
        $pubStore.Open([System.Security.Cryptography.X509Certificates.OpenFlags]::ReadWrite)
        $pubStore.Add($cert)
        $pubStore.Close()
        Write-Host "[OK] Registered in TrustedPublisher store." -ForegroundColor Green
    } catch {
        Write-Warning "Could not register in TrustedPublisher store: $_"
    }

    Write-Host "[OK] Certificate Thumbprint: $($cert.Thumbprint)" -ForegroundColor Green
} else {
    Write-Host "[OK] Found existing Certificate: $($cert.Thumbprint)" -ForegroundColor Green
}

# 2. Optionally Export to PFX
if ($ExportPfxPath) {
    $secPass = ConvertTo-SecureString $PfxPassword -AsPlainText -Force
    Export-PfxCertificate -Cert $cert -FilePath $ExportPfxPath -Password $secPass | Out-Null
    Write-Host "[OK] Exported certificate to PFX: $ExportPfxPath" -ForegroundColor Green
}

# 3. Sign each target file
$workspaceRoot = (Get-Item $PSScriptRoot).Parent.FullName
Write-Host "`n[*] Signing target artifacts with Authenticode SHA-256..." -ForegroundColor Cyan

$successCount = 0
$failCount = 0

foreach ($relPath in $TargetFiles) {
    $fullPath = Join-Path $workspaceRoot $relPath
    if (-not (Test-Path $fullPath)) {
        Write-Warning "Target file not found, skipping: $relPath"
        continue
    }

    Write-Host " -> Signing: $relPath ... " -NoNewline

    $sigResult = $null
    # Attempt with timestamp server (short timeout fallback)
    try {
        $sigResult = Set-AuthenticodeSignature `
            -FilePath $fullPath `
            -Certificate $cert `
            -HashAlgorithm SHA256 `
            -TimestampServer $TimestampServer `
            -ErrorAction SilentlyContinue
    } catch {
        $sigResult = $null
    }

    # Fallback to local SHA-256 signature if timestamp server is offline
    if (-not $sigResult -or $sigResult.Status -eq "UnknownError") {
        try {
            $sigResult = Set-AuthenticodeSignature `
                -FilePath $fullPath `
                -Certificate $cert `
                -HashAlgorithm SHA256 `
                -ErrorAction Stop
        } catch {
            Write-Host "FAILED ($($_.Exception.Message))" -ForegroundColor Red
            $failCount++
            continue
        }
    }

    # Verify signature
    $verify = Get-AuthenticodeSignature -FilePath $fullPath
    if ($verify.SignerCertificate) {
        Write-Host "OK (Signer: $($verify.SignerCertificate.Subject))" -ForegroundColor Green
        $successCount++
    } else {
        Write-Host "FAILED ($($verify.StatusMessage))" -ForegroundColor Red
        $failCount++
    }
}

$summaryColor = "Green"
if ($failCount -gt 0) {
    $summaryColor = "Red"
}

Write-Host "`n==================================================================" -ForegroundColor Cyan
Write-Host "  Code Signing Summary: $successCount signed successfully, $failCount failed." -ForegroundColor $summaryColor
Write-Host "==================================================================" -ForegroundColor Cyan

if ($failCount -gt 0) {
    exit 1
}
exit 0
