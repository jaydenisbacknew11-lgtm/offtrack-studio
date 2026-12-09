@echo off
setlocal
powershell.exe -NoProfile -Command "$dir=Join-Path $env:LOCALAPPDATA 'Offtrack Studio Credentials'; New-Item -ItemType Directory -Force $dir | Out-Null; foreach($name in 'YOUTUBE_API_KEY','ACOUSTID_API_KEY'){ $secret=Read-Host ('Enter '+$name+' (blank keeps current value)') -AsSecureString; if($secret.Length -gt 0){ConvertFrom-SecureString $secret | Set-Content -LiteralPath (Join-Path $dir $name)} }"
echo Restart the Offtrack Studio background Node process before opening the app again.
