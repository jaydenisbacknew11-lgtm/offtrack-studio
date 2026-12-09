@echo off
powershell.exe -NoProfile -Command "try { & ([scriptblock]::Create((Invoke-WebRequest -UseBasicParsing 'https://raw.githubusercontent.com/jaydenisbacknew11-lgtm/offtrack-studio/main/install.ps1').Content)) } catch { Write-Error $_; exit 1 }"
pause
