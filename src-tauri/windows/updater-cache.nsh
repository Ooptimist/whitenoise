; Keep one exact full installer as the dictionary for the next incremental update.
; This runs only after a successful install; it never reads or removes user settings.
!macro CacheCurrentInstaller
  Push $R6
  Push $R7
  CreateDirectory "$LOCALAPPDATA\${BUNDLEID}\updater\installers"
  ClearErrors
  CopyFiles /SILENT "$EXEPATH" "$LOCALAPPDATA\${BUNDLEID}\updater\installers\${VERSION}.exe"
  ${IfNot} ${Errors}
    FindFirst $R6 $R7 "$LOCALAPPDATA\${BUNDLEID}\updater\installers\*.exe"
    updater_cache_loop:
      StrCmp $R7 "" updater_cache_done
      StrCmp $R7 "${VERSION}.exe" updater_cache_next
      Delete "$LOCALAPPDATA\${BUNDLEID}\updater\installers\$R7"
    updater_cache_next:
      FindNext $R6 $R7
      Goto updater_cache_loop
    updater_cache_done:
      FindClose $R6
  ${EndIf}
  Pop $R7
  Pop $R6
!macroend
