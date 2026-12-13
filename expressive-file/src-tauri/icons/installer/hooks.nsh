; Expressive File - NSIS installer hooks (Tauri 2).
; Adds "Open with Expressive File" to the Explorer context menu of folders and folder backgrounds,
; and removes it again on uninstall. Per-user (HKCU), so no administrator rights are needed.

!macro NSIS_HOOK_POSTINSTALL
  WriteRegStr HKCU "Software\Classes\Directory\shell\ExpressiveFile" "" "Open with Expressive File"
  WriteRegStr HKCU "Software\Classes\Directory\shell\ExpressiveFile" "Icon" "$\"$INSTDIR\${MAINBINARYNAME}.exe$\""
  WriteRegStr HKCU "Software\Classes\Directory\shell\ExpressiveFile\command" "" "$\"$INSTDIR\${MAINBINARYNAME}.exe$\" $\"%1$\""
  WriteRegStr HKCU "Software\Classes\Directory\Background\shell\ExpressiveFile" "" "Open Expressive File here"
  WriteRegStr HKCU "Software\Classes\Directory\Background\shell\ExpressiveFile" "Icon" "$\"$INSTDIR\${MAINBINARYNAME}.exe$\""
  WriteRegStr HKCU "Software\Classes\Directory\Background\shell\ExpressiveFile\command" "" "$\"$INSTDIR\${MAINBINARYNAME}.exe$\" $\"%V$\""
!macroend

!macro NSIS_HOOK_POSTUNINSTALL
  DeleteRegKey HKCU "Software\Classes\Directory\shell\ExpressiveFile"
  DeleteRegKey HKCU "Software\Classes\Directory\Background\shell\ExpressiveFile"
!macroend
