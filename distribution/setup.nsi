Unicode true
!include "MUI2.nsh"
!include "x64.nsh"
RequestExecutionLevel user
Name "Offtrack"
OutFile "Offtrack-Setup-x64.exe"
InstallDir "$LOCALAPPDATA\Offtrack Studio"
!define MUI_ICON "../public/offtrack.ico"
!define MUI_UNICON "../public/offtrack.ico"
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_RUN "$INSTDIR\Offtrack.exe"
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"
!define REG "Software\Microsoft\Windows\CurrentVersion\Uninstall\Offtrack"
Function .onInit
 ${IfNot} ${RunningX64}
   MessageBox MB_OK "Offtrack requires 64-bit Windows." /SD IDOK
   Abort
 ${EndIf}
FunctionEnd
!macro StopServer
 ${DisableX64FSRedirection}
 nsExec::ExecToStack `"$SYSDIR\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -NonInteractive -Command "try { $$target = Join-Path $$env:LOCALAPPDATA 'Offtrack Studio\node.exe'; Get-Process node -ErrorAction SilentlyContinue | Where-Object { $$_.Path -eq $$target } | ForEach-Object { Stop-Process -Id $$_.Id -Force -ErrorAction Stop; if (!$$_.WaitForExit(5000)) { throw 'Offtrack process still running' } }; exit 0 } catch { exit 1 }"`
 ${EnableX64FSRedirection}
 Pop $0
 Pop $1
 StrCmp $0 "0" stopped
 SetErrorLevel 3
 Abort "Offtrack could not stop its local process. Close Offtrack and run setup again."
 stopped:
!macroend
Section
 SetShellVarContext current
 IfFileExists "$PROGRAMFILES32\Microsoft\Edge\Application\msedge.exe" ready
 IfFileExists "$PROGRAMFILES64\Microsoft\Edge\Application\msedge.exe" ready
 DetailPrint "Installing Microsoft Edge with Windows Package Manager"
 nsExec::ExecToStack 'winget.exe install --id Microsoft.Edge --exact --silent --accept-package-agreements --accept-source-agreements'
 Pop $0
 Pop $1
 IfFileExists "$PROGRAMFILES32\Microsoft\Edge\Application\msedge.exe" ready
 IfFileExists "$PROGRAMFILES64\Microsoft\Edge\Application\msedge.exe" ready
 MessageBox MB_OK "Install Microsoft Edge from microsoft.com/edge, then run setup again." /SD IDOK
 SetErrorLevel 2
 Abort
 ready:
 !insertmacro StopServer
 SetOutPath "$INSTDIR"
 ClearErrors
 File /r "payload\*"
 IfErrors 0 extracted
 SetErrorLevel 4
 Abort "Offtrack could not replace its installed files."
 extracted:
 WriteUninstaller "$INSTDIR\Uninstall.exe"
 CreateShortcut "$DESKTOP\Offtrack.lnk" "$INSTDIR\Offtrack.exe" "" "$INSTDIR\public\offtrack.ico"
 CreateDirectory "$SMPROGRAMS\Offtrack"
 CreateShortcut "$SMPROGRAMS\Offtrack\Offtrack.lnk" "$INSTDIR\Offtrack.exe"
 CreateShortcut "$SMPROGRAMS\Offtrack\Update or repair.lnk" "$INSTDIR\Maintenance.cmd"
 WriteRegStr HKCU "${REG}" "DisplayName" "Offtrack"
 WriteRegStr HKCU "${REG}" "DisplayVersion" "${VERSION}"
 WriteRegStr HKCU "${REG}" "DisplayIcon" "$INSTDIR\Offtrack.exe"
 WriteRegStr HKCU "${REG}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
SectionEnd
Section "Uninstall"
 SetShellVarContext current
 !insertmacro StopServer
 Delete "$DESKTOP\Offtrack.lnk"
 Delete "$SMPROGRAMS\Offtrack\Offtrack.lnk"
 Delete "$SMPROGRAMS\Offtrack\Update or repair.lnk"
 RMDir "$SMPROGRAMS\Offtrack"
 !include "remove-files.nsh"
 Delete "$INSTDIR\Uninstall.exe"
 RMDir "$INSTDIR"
 DeleteRegKey HKCU "${REG}"
SectionEnd
