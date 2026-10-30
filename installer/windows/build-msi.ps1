<#
.SYNOPSIS
    Builds the Enterprise MSI Installer for System Revamp Endpoint Suite.
    Uses WiX Toolset v3 / v4 or provides one-click setup.
#>

$ErrorActionPreference = "Stop"

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "   📦 Building Enterprise MSI Installer (System Revamp)" -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Cyan

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$WxsFile = Join-Path $ScriptDir "SystemRevampAgent.wxs"
$OutputDir = Join-Path $ScriptDir "out"
$MsiOutput = Join-Path $OutputDir "SystemRevampAgent.msi"

if (!(Test-Path $OutputDir)) {
    New-Item -ItemType Directory -Path $OutputDir -Force | Out-Null
}

# 1. Check for WiX v4 tool (wix.exe)
$WixExe = Get-Command "wix.exe" -ErrorAction SilentlyContinue
if ($WixExe) {
    Write-Host "[+] Found WiX Toolset v4: $($WixExe.Source)" -ForegroundColor Green
    & wix.exe build "$WxsFile" -o "$MsiOutput"
    Write-Host "[✓] Built MSI Installer: $MsiOutput" -ForegroundColor Green
    exit 0
}

# 2. Check for WiX v3 tools (candle.exe and light.exe)
$Candle = Get-Command "candle.exe" -ErrorAction SilentlyContinue
$Light = Get-Command "light.exe" -ErrorAction SilentlyContinue

if ($Candle -and $Light) {
    Write-Host "[+] Found WiX Toolset v3 (candle & light)" -ForegroundColor Green
    $WixObj = Join-Path $OutputDir "SystemRevampAgent.wixobj"
    & candle.exe "$WxsFile" -out "$WixObj"
    & light.exe "$WixObj" -out "$MsiOutput" -ext WixUIExtension
    Write-Host "[✓] Built MSI Installer: $MsiOutput" -ForegroundColor Green
    exit 0
}

# 3. WiX not found on path
Write-Host "[!] WiX Toolset not detected on system PATH." -ForegroundColor Yellow
Write-Host "    To compile the raw .wxs file into an official Microsoft .msi package, run:" -ForegroundColor Cyan
Write-Host "      winget install WiX.Toolset" -ForegroundColor White
Write-Host "      -- or --" -ForegroundColor White
Write-Host "      dotnet tool install --global wix" -ForegroundColor White
Write-Host ""
Write-Host "[*] In the meantime, use the enterprise PowerShell silent installer:" -ForegroundColor Cyan
Write-Host "      powershell -ExecutionPolicy Bypass -File .\installer\windows\install-agent.ps1 -ServerUrl 'https://fleet.domain.edu'" -ForegroundColor White

exit 0

# SIG # Begin signature block
# MIIFlQYJKoZIhvcNAQcCoIIFhjCCBYICAQExDzANBglghkgBZQMEAgEFADB5Bgor
# BgEEAYI3AgEEoGswaTA0BgorBgEEAYI3AgEeMCYCAwEAAAQQH8w7YFlLCE63JNLG
# KX7zUQIBAAIBAAIBAAIBAAIBADAxMA0GCWCGSAFlAwQCAQUABCA7psFfi/NjHB4a
# L//zEACdrVxrqXbxzCS4e9gtMz0G1aCCAwowggMGMIIB7qADAgECAhBJYQkPN7on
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
# gjcCARUwLwYJKoZIhvcNAQkEMSIEICatfbeaE0CGbxpKovAS4rmVOW+q2shAbYIs
# /Y7FiWjSMA0GCSqGSIb3DQEBAQUABIIBAAliCxnVu078miYnoQON2Mn6OSdA58iP
# MNf4B0Maw4ExlsvwBk51FcpOkvt/tXtaoJZxFH2dkWksWsAQcM3M7pvf/wureqwu
# sbWOPw2K1RYsRfXS+8EekgR2AEKo3Kn/Q9uwZCmUZBWV8Um+FbPuhQoTvmRv4WMZ
# DKMWoiAMqRcNguGlXyY6rcdFKiF84paU1s3hSrwknvjwnosDE5/l1SNYxoA8Vh90
# YP4SEhh1PzJv/W7BAzv0jYHTtRiyzGFe6KcWWCgHDRkTXzY5DwXPXl8wbGsHJMYP
# wFeaKTeaBsLeWvSPFZu9JlXeTVGNow6YkwcsXoR31qGON/2p7rMQ8cI=
# SIG # End signature block
