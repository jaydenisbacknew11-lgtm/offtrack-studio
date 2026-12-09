$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$repo = 'jaydenisbacknew11-lgtm/offtrack-studio'
$installer = 'Offtrack-Setup-x64.exe'
$temp = Join-Path ([IO.Path]::GetTempPath()) ('Offtrack-' + [guid]::NewGuid())
try {
    Write-Host '[1/3] Finding the latest stable Offtrack release...' -ForegroundColor Green
    $release = Invoke-RestMethod "https://api.github.com/repos/$repo/releases/latest"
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
    Write-Host 'Ready. Open Offtrack from your Start menu.' -ForegroundColor Green
} finally {
    if (Test-Path -LiteralPath $temp) { Remove-Item -LiteralPath $temp -Recurse -Force }
}
