Unicode true
RequestExecutionLevel user
SilentInstall silent
Name "Offtrack"
OutFile "payload/Offtrack.exe"
Icon "../public/offtrack.ico"
Section
  SetOutPath "$EXEDIR"
  Exec '"$SYSDIR\cmd.exe" /D /C ""$EXEDIR\Offtrack.cmd""'
SectionEnd
