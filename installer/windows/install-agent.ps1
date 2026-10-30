<#
.SYNOPSIS
    System Revamp Enterprise Endpoint Suite Silent Installer (Windows).
    Supports Active Directory GPO, Microsoft Intune, SCCM, and manual elevation.

.PARAMETER ServerUrl
    Central fleet management server URL (e.g. https://fleet.domain.edu:8000).

.PARAMETER EnrollToken
    Cryptographic one-time enrollment token issued by the admin console.

.PARAMETER InstallDir
    Target directory for installation (Defaults to %ProgramFiles%\SystemRevampAgent for Admin).

.PARAMETER AutoContain
    Enable autonomous kernel containment on canary breach ($true or $false).

.PARAMETER InstallServices
    Install and start both SystemRevampCanary and SystemRevampAgent as Windows Services ($true or $false).

.PARAMETER DemoFast
    Enable high-frequency demo intervals for lab evaluations.
#>

[CmdletBinding()]
param (
    [string]$ServerUrl = "http://127.0.0.1:8000",
    [string]$EnrollToken = "srt_lab_deployment",
    [string]$InstallDir = "",
    [switch]$AutoContain,
    [switch]$InstallServices = $true,
    [switch]$DemoFast
)

$ErrorActionPreference = "Stop"

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "   ⚡ System Revamp v2.0 Enterprise Agent Installer" -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Cyan

# 1. Detect elevation and assign installation destination
$isAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)

if (-not $InstallDir) {
    if ($isAdmin) {
        $InstallDir = "$env:ProgramFiles\SystemRevampAgent"
    } else {
        $InstallDir = "$env:LocalAppData\SystemRevampAgent"
    }
}

try {
    if (!(Test-Path $InstallDir)) {
        New-Item -ItemType Directory -Path $InstallDir -Force | Out-Null
    }
    Write-Host "[+] Target directory: $InstallDir" -ForegroundColor Green
} catch {
    $InstallDir = "$env:LocalAppData\SystemRevampAgent"
    if (!(Test-Path $InstallDir)) {
        New-Item -ItemType Directory -Path $InstallDir -Force | Out-Null
    }
    Write-Host "[+] Target directory (user space fallback): $InstallDir" -ForegroundColor Yellow
}

# 2. Locate Agent package and Canary Guard native binary
$ScriptRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$ProjectRoot = Split-Path -Parent (Split-Path -Parent $ScriptRoot)

$AgentCandidates = @(
    (Join-Path $ProjectRoot "agent"),
    (Join-Path (Get-Location) "agent"),
    "C:\Users\Daksh Gehlot\OneDrive\Desktop\System Revamp\agent"
)

$CanaryCandidates = @(
    (Join-Path $ProjectRoot "canary_guard\target\release\canary-guard.exe"),
    (Join-Path $ProjectRoot "agent\bin\canary-guard.exe"),
    "C:\Users\Daksh Gehlot\OneDrive\Desktop\System Revamp\agent\bin\canary-guard.exe"
)

$AgentSource = $null
foreach ($path in $AgentCandidates) {
    if ($path -and (Test-Path $path)) {
        $AgentSource = $path
        break
    }
}

$CanarySource = $null
foreach ($path in $CanaryCandidates) {
    if ($path -and (Test-Path $path)) {
        $CanarySource = $path
        break
    }
}

# 3. Copy files to production directory
if ($AgentSource -and (Test-Path $AgentSource)) {
    Copy-Item -Path $AgentSource -Destination $InstallDir -Recurse -Force
    Write-Host "[+] Copied Agent package to $InstallDir" -ForegroundColor Green
}

$BinDir = Join-Path $InstallDir "bin"
if (!(Test-Path $BinDir)) {
    New-Item -ItemType Directory -Path $BinDir -Force | Out-Null
}

if ($CanarySource -and (Test-Path $CanarySource)) {
    $TargetCanary = Join-Path $BinDir "canary-guard.exe"
    Copy-Item -Path $CanarySource -Destination $TargetCanary -Force
    Write-Host "[+] Deployed native Canary Guard daemon: $TargetCanary" -ForegroundColor Green
}

# 4. Anti-Tampering: Enforce strict NTFS ACLs (SYSTEM & Admins FullControl, Users ReadOnly)
if ($isAdmin) {
    Write-Host "[*] Hardening installation directory ACLs..." -ForegroundColor Cyan
    try {
        & icacls.exe "$InstallDir" /inheritance:d | Out-Null
        & icacls.exe "$InstallDir" /grant:r "NT AUTHORITY\SYSTEM:(OI)(CI)F" /T /C /Q | Out-Null
        & icacls.exe "$InstallDir" /grant:r "BUILTIN\Administrators:(OI)(CI)F" /T /C /Q | Out-Null
        & icacls.exe "$InstallDir" /grant:r "BUILTIN\Users:(OI)(CI)RX" /T /C /Q | Out-Null
        Write-Host "[✓] Anti-Tampering NTFS security descriptors applied." -ForegroundColor Green
    } catch {
        Write-Host "[!] Note: Could not apply full ACL hardening ($($_.Exception.Message))" -ForegroundColor Yellow
    }
}

# 5. Perform initial device enrollment
Write-Host "[+] Enrolling endpoint with central server: $ServerUrl" -ForegroundColor Yellow
$env:PYTHONPATH = "$InstallDir;$AgentSource\..;$env:PYTHONPATH"

$DemoFastFlag = if ($DemoFast) { "--demo-fast" } else { "" }
$EnrollCmd = "python -m agent.main enroll --server '$ServerUrl' --token '$EnrollToken' $DemoFastFlag"
Invoke-Expression $EnrollCmd

# 6. Execute baseline telemetry scan
Write-Host "[+] Executing initial baseline telemetry scan..." -ForegroundColor Yellow
$ScanCmd = "python -m agent.main scan"
Invoke-Expression $ScanCmd

# 7. Register Enterprise Windows Services (If elevated and requested)
if ($isAdmin -and $InstallServices) {
    Write-Host "[*] Registering Enterprise Windows Services..." -ForegroundColor Cyan

    # A. SystemRevampCanary (Native Rust Deception Daemon)
    $TargetCanary = Join-Path $BinDir "canary-guard.exe"
    if (Test-Path $TargetCanary) {
        try {
            $CanaryArgs = "--service"
            if ($AutoContain) { $CanaryArgs += " --auto-contain" }
            $CanaryBinPath = "`"$TargetCanary`" $CanaryArgs"

            & sc.exe create "SystemRevampCanary" binPath= $CanaryBinPath start= auto DisplayName= "System Revamp Canary Guard Deception Daemon" | Out-Null
            & sc.exe description "SystemRevampCanary" "Autonomous ransomware crumble wall and cyber deception tripwire daemon for System Revamp." | Out-Null
            & sc.exe failure "SystemRevampCanary" reset= 86400 actions= restart/5000/restart/10000/restart/60000 | Out-Null
            & sc.exe start "SystemRevampCanary" | Out-Null
            Write-Host "[✓] Windows Service [SystemRevampCanary] registered & started." -ForegroundColor Green
        } catch {
            Write-Host "[!] Notice: Canary Guard service registration completed with warnings: $($_.Exception.Message)" -ForegroundColor Yellow
        }
    }

    # B. SystemRevampAgent (Python Fleet Daemon)
    try {
        $PyExe = (Get-Command python.exe -ErrorAction SilentlyContinue).Source
        if ($PyExe) {
            $AgentBinPath = "`"$PyExe`" -m agent.service run"
            & sc.exe create "SystemRevampAgent" binPath= $AgentBinPath start= auto DisplayName= "System Revamp Enterprise Fleet Agent" | Out-Null
            & sc.exe description "SystemRevampAgent" "Autonomous endpoint telemetry, driver diagnostics, and command runner for System Revamp." | Out-Null
            & sc.exe failure "SystemRevampAgent" reset= 86400 actions= restart/5000/restart/10000/restart/60000 | Out-Null
            & sc.exe start "SystemRevampAgent" | Out-Null
            Write-Host "[✓] Windows Service [SystemRevampAgent] registered & started." -ForegroundColor Green
        }
    } catch {
        Write-Host "[!] Notice: Agent service registration completed with warnings: $($_.Exception.Message)" -ForegroundColor Yellow
    }
} else {
    Write-Host "[*] Non-elevated install: Services skipped. Use 'python -m agent.main run-daemon' or elevate as Administrator." -ForegroundColor Yellow
}

Write-Host "==========================================================" -ForegroundColor Green
Write-Host "   ✓ System Revamp v2.0 Successfully Installed & Enrolled" -ForegroundColor Green
Write-Host "==========================================================" -ForegroundColor Green
exit 0

# SIG # Begin signature block
# MIIFlQYJKoZIhvcNAQcCoIIFhjCCBYICAQExDzANBglghkgBZQMEAgEFADB5Bgor
# BgEEAYI3AgEEoGswaTA0BgorBgEEAYI3AgEeMCYCAwEAAAQQH8w7YFlLCE63JNLG
# KX7zUQIBAAIBAAIBAAIBAAIBADAxMA0GCWCGSAFlAwQCAQUABCCT9pC+/fgGTJxj
# jEwJOJ0l7JLwCTS2FtlDL/DT0oCkMqCCAwowggMGMIIB7qADAgECAhBJYQkPN7on
# j0YUBn3E/KpPMA0GCSqGSIb3DQEBCwUAMBsxGTAXBgNVBAMMEFN5c3RlbSBSZXZh
# bXAgQ0kwHhcNMjYxMDMwMjA1NDIwWhcNMjcxMDMwMjExNDIwWjAbMRkwFwYDVQQD
# DBBTeXN0ZW0gUmV2YW1wIENJMIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKC
# AQEAyiLmj0XcJySSRLKy3EYlk+yRY49auw9Oh9rvDoQ2itrvuklwr/Yd+ywaf2KS
# J1nqiq2rNEzC0IWVIpJllLpM5Hta7k9pFB0VtbDitecZXyKJchXa5fibaMriOTs5
# yPsaJv0v4XWvAtaC+9MBNasytx41eDgBCVQolqi0it8rye9yR3PkLqrEEFwEcoJz
# Kk9i3MUy5A5BJlzoD7BXD60s//I4yXeJuq7+QrMC8s6H2zaYoZ/aoTYnmIQtBvSa
# GL3j2cg8qE0UCrYFVmFIh/vNHolRnsDIPwZKn4kZkovzTXZtLn1UDVsnaYA+bZea
# 0IyVlsjm1kcHFeXegehUX5GqxQIDAQABo0YwRDAOBgNVHQ8BAf8EBAMCB4AwEwYD
# VR0lBAwwCgYIKwYBBQUHAwMwHQYDVR0OBBYEFAYz/87sk1S804g+1Nnh2SYXS0jz
# MA0GCSqGSIb3DQEBCwUAA4IBAQCwiZITKRcwgEiCaYX3c7CZuJnr9xIWmbO3Y8jz
# QkiHeeRqmcF1pcrYsWgQX3aDKWsy3T7FWW9LvUwbFeGxbnkLlu1VgpmMIraB1xmC
# PeBLjN0OQJaUf1ezZGP9lgu6mUP+d7GHmzl3DVZczbv/wk4y/FaF37fVySj/6O/5
# FLBvIokSpYzKvinlBQE7X10qqofaYaAIyIGXlGmigIM+Q+YU5R3C5Fe9DD3xwzlE
# aV8IvvlOpUCkjNAVuQ72pOmzvy3FfLbOOydOXOb8uBiZmFFVaqMV5/feXLMi7ynZ
# zBPbIuv6RlsQts1HLj77i5mrSRuc80c+j4z4dyrZRmV44zRGMYIB4TCCAd0CAQEw
# LzAbMRkwFwYDVQQDDBBTeXN0ZW0gUmV2YW1wIENJAhBJYQkPN7onj0YUBn3E/KpP
# MA0GCWCGSAFlAwQCAQUAoIGEMBgGCisGAQQBgjcCAQwxCjAIoAKAAKECgAAwGQYJ
# KoZIhvcNAQkDMQwGCisGAQQBgjcCAQQwHAYKKwYBBAGCNwIBCzEOMAwGCisGAQQB
# gjcCARUwLwYJKoZIhvcNAQkEMSIEIDQkcLIUlCVgTU+/I7S8lC5XK+RRs6n+adkk
# 6aLbMNZdMA0GCSqGSIb3DQEBAQUABIIBAAC5hBBVD1zeIceRUTzboAjQ6L2yrNFS
# PQuMw2DFzf4J40BSafdOtDwddNgg8ZOb1i5jZxgBjEGMmqnrF/2W8uTkwvB9daWh
# XIq2AubwNjjMprZIBHkrypYTATCHXGYD/6lXYrlbITrQQl4vvpjO6sUHbsffpamC
# e+lU4af0YiVln5qD2jfS+cbDc7G9onKpOQUC/XxIqf+tE5DgYl0ErsZ6Wjjmgpfo
# A70z0yaFb98CkeNtqIykPpG1kadEqRHkxtXb371vZ7ZxVojmJVVSjYYYgWU2IFqY
# eiWNJqGKoEyeWicmxu+lsy6hk/xVl9Tm/Bni4zWolcYTQ3K1q00PYiI=
# SIG # End signature block
