@echo off
setlocal
cd /d "%~dp0"
set "BIND_HOST=127.0.0.1"
set "PORT=51954"
if exist "%~dp0fpcalc.exe" set "FPCALC_PATH=%~dp0fpcalc.exe"
set "OFFTRACK_ORIGIN=http://127.0.0.1:51954"
set "EDGE=%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"
if not exist "%EDGE%" set "EDGE=%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"
if not exist "%EDGE%" (
  echo Microsoft Edge is needed to open Offtrack Studio in an app window.
  exit /b 1
)
powershell.exe -NoProfile -Command "try { $r=Invoke-WebRequest -UseBasicParsing ($env:OFFTRACK_ORIGIN+'/api/health') -TimeoutSec 2; if ($r.Headers['X-Offtrack-App'] -ne 'Offtrack Studio') { exit 2 } } catch { exit 1 }"
if errorlevel 2 (
  echo Port 51954 is already used by another app.
  exit /b 1
)
if errorlevel 1 (
  powershell.exe -NoProfile -Command "$dir=Join-Path $env:LOCALAPPDATA 'Offtrack Studio Credentials'; foreach($name in 'YOUTUBE_API_KEY','ACOUSTID_API_KEY'){ $file=Join-Path $dir $name; if(Test-Path -LiteralPath $file){$secret=Get-Content -LiteralPath $file | ConvertTo-SecureString; $credential=[System.Net.NetworkCredential]::new('', $secret); [Environment]::SetEnvironmentVariable($name,$credential.Password,'Process')} }; Start-Process -FilePath '.\node.exe' -ArgumentList '--env-file-if-exists=.env','server/http.mjs' -WindowStyle Hidden"
)
powershell.exe -NoProfile -Command "for($i=0;$i -lt 12;$i++){try{$r=Invoke-WebRequest -UseBasicParsing ($env:OFFTRACK_ORIGIN+'/api/health') -TimeoutSec 1; if($r.Headers['X-Offtrack-App'] -eq 'Offtrack Studio'){exit 0}}catch{};Start-Sleep -Milliseconds 350};exit 1"
if errorlevel 1 (
  echo Offtrack Studio could not start its local server.
  exit /b 1
)
start "" "%EDGE%" --app="%OFFTRACK_ORIGIN%"
