$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$repo = 'jaydenisbacknew11-lgtm/offtrack-studio'
$installer = 'Offtrack-Setup-x64.exe'
$temp = Join-Path ([IO.Path]::GetTempPath()) ('Offtrack-' + [guid]::NewGuid())
try {
    Write-Host '[1/3] Finding the latest stable Offtrack release...' -ForegroundColor Green
    $cacheKey = [DateTimeOffset]::UtcNow.ToUnixTimeSeconds()
    $release = Invoke-RestMethod "https://api.github.com/repos/$repo/releases/latest?check=$cacheKey" -Headers @{'Cache-Control' = 'no-cache'}
    if ($release.tag_name -notmatch '^v(\d+\.\d+\.\d+)$') { throw 'The stable release has an unexpected version.' }
    $targetVersion = $Matches[1]
    $asset = @($release.assets | Where-Object name -eq $installer)
    if ($asset.Count -ne 1 -or $asset[0].digest -notmatch '^sha256:([a-fA-F0-9]{64})$') {
        throw 'A verified Windows installer is unavailable for this release.'
    }
    $expected = $Matches[1]
    New-Item -ItemType Directory $temp | Out-Null
    $path = Join-Path $temp $installer
    Write-Host "[2/3] Downloading $($release.tag_name) and checking SHA-256..." -ForegroundColor Cyan
    Invoke-WebRequest -UseBasicParsing $asset[0].browser_download_url -OutFile $path
    if ((Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash -ne $expected) { throw 'Checksum mismatch. Installation stopped.' }
    Write-Host '[3/3] Installing Offtrack for your Windows account...' -ForegroundColor Green
    $result = Start-Process -FilePath $path -ArgumentList '/S' -Wait -PassThru
    if ($result.ExitCode -ne 0) { throw "Setup exited with code $($result.ExitCode). Run the installer interactively for details." }
    $installed = Join-Path $env:LOCALAPPDATA 'Offtrack Studio'
    $versionFile = Join-Path $installed 'VERSION.txt'
    $registeredVersion = Get-ItemPropertyValue -LiteralPath 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\Offtrack' -Name DisplayVersion
    $actualVersion = if ($targetVersion -eq '1.0.5' -and !(Test-Path -LiteralPath $versionFile)) { $registeredVersion } else { (Get-Content -LiteralPath $versionFile -Raw).Trim() }
    if ($actualVersion -ne $targetVersion -or $registeredVersion -ne $targetVersion) {
        throw "Setup did not install Offtrack $targetVersion. The installed files report $actualVersion."
    }
    Write-Host "Offtrack $actualVersion installed. Close any open Offtrack window, then reopen it from Start." -ForegroundColor Green
} finally {
    if (Test-Path -LiteralPath $temp) { Remove-Item -LiteralPath $temp -Recurse -Force }
}
