@echo off
setlocal
set "OFFTRACK_SOURCE=%~dp0"
set "OFFTRACK_DEST=%LOCALAPPDATA%\Offtrack Studio"
robocopy "%OFFTRACK_SOURCE%." "%OFFTRACK_DEST%" /E /NFL /NDL /NJH /NJS /NP
if errorlevel 8 exit /b 1
powershell.exe -NoProfile -Command "$w=New-Object -ComObject WScript.Shell; foreach($folder in 'Programs','DesktopDirectory'){ $location=[Environment]::GetFolderPath($folder); if($location){ $s=$w.CreateShortcut((Join-Path $location 'Offtrack Studio.lnk')); $s.TargetPath=Join-Path $env:OFFTRACK_DEST 'Offtrack.cmd'; $s.WorkingDirectory=$env:OFFTRACK_DEST; $s.IconLocation=(Join-Path $env:OFFTRACK_DEST 'public\offtrack.ico'); $s.WindowStyle=7; $s.Save() } }"
if errorlevel 1 exit /b 1
echo Installed Offtrack Studio in your Start menu.
call "%OFFTRACK_DEST%\Offtrack.cmd"
