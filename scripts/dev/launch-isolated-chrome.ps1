
# Resolve paths relative to the script directory
$Root = $PSScriptRoot
$UserDataRoot = Join-Path $Root "../../temp/dev/chrome-user-data"
$UserDataRoot = [System.IO.Path]::GetFullPath($UserDataRoot)

# Chrome executable
$Chrome = @(
    "${env:ProgramFiles}\Google\Chrome\Application\chrome.exe",
    "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe",
    "${env:LOCALAPPDATA}\Google\Chrome\Application\chrome.exe"
) | Where-Object { Test-Path $_ } | Select-Object -First 1

if (-not $Chrome) {
    throw "Google Chrome executable not found."
}

# Profiles and corresponding URLs
$Instances = @(
    @{ Name = "student"; Port = 8401 },
    @{ Name = "teacher"; Port = 8402 },
    @{ Name = "admin";   Port = 8403 }
)

# Create root directory if needed
New-Item -ItemType Directory -Path $UserDataRoot -Force | Out-Null

foreach ($Instance in $Instances) {
    $Name = $Instance.Name
    $Port = $Instance.Port
    $UserDataDir = Join-Path $UserDataRoot $Name
    $Url = "http://localhost:$Port"

    New-Item -ItemType Directory -Path $UserDataDir -Force | Out-Null

    Write-Host "Launching $Name -> $Url" -ForegroundColor Cyan

    Start-Process -FilePath $Chrome -ArgumentList @(
        "--user-data-dir=`"$UserDataDir`"",
        "--no-first-run",
        "--no-default-browser-check",
        "--new-window",
        $Url
    )
}

Write-Host "All Chrome instances launched." -ForegroundColor Green
