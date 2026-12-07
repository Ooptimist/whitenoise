; Keep shortcut metadata (including AppUserModelID), but stop reusing the cached EXE icon.
!include "${__FILEDIR__}\updater-cache.nsh"
!macro SetDoudouShortcutIcon shortcut
  ${If} ${FileExists} "${shortcut}"
    !insertmacro IsShortcutTarget "${shortcut}" "$INSTDIR\${MAINBINARYNAME}.exe"
    Pop $0
    ${If} $0 = 1
      !insertmacro ComHlpr_CreateInProcInstance ${CLSID_ShellLink} ${IID_IShellLink} r0 ""
      ${If} $0 P<> 0
        ${IUnknown::QueryInterface} $0 '("${IID_IPersistFile}",.r1)'
        ${If} $1 P<> 0
          ${IPersistFile::Load} $1 '("${shortcut}", ${STGM_READWRITE})'
          ${IShellLink::SetIconLocation} $0 '(w "$INSTDIR\doudou-v1.ico", i 0)'
          ${IPersistFile::Save} $1 '("${shortcut}",1)'
          ${IUnknown::Release} $1 ""
        ${EndIf}
        ${IUnknown::Release} $0 ""
      ${EndIf}
      System::Call 'shell32::SHChangeNotify(i 0x2000, i 0x1005, w "${shortcut}", p 0)'
    ${EndIf}
  ${EndIf}
!macroend

!macro NSIS_HOOK_POSTINSTALL
  !insertmacro CacheCurrentInstaller
  !insertmacro SetDoudouShortcutIcon "$DESKTOP\${PRODUCTNAME}.lnk"
  !insertmacro SetDoudouShortcutIcon "$SMPROGRAMS\${PRODUCTNAME}.lnk"
  !if "${STARTMENUFOLDER}" != ""
    !insertmacro SetDoudouShortcutIcon "$SMPROGRAMS\$AppStartMenuFolder\${PRODUCTNAME}.lnk"
  !endif
  ; Update only this app's existing pins; preserve pin order and other apps.
  FindFirst $R6 $R7 "$APPDATA\Microsoft\Internet Explorer\Quick Launch\User Pinned\TaskBar\*.lnk"
  doudou_pin_loop:
    StrCmp $R7 "" doudou_pin_done
    !insertmacro SetDoudouShortcutIcon "$APPDATA\Microsoft\Internet Explorer\Quick Launch\User Pinned\TaskBar\$R7"
    FindNext $R6 $R7
    Goto doudou_pin_loop
  doudou_pin_done:
    FindClose $R6
  ; Tell Explorer to refresh icon associations, without restarting Explorer.
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0x1000, p 0, p 0)'
!macroend
