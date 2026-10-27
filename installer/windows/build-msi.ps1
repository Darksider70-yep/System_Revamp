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
