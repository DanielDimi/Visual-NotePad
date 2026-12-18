 ; Keep the profile name but use a dedicated directory and registry identity.
!undef APP_FILENAME
!define APP_FILENAME "Visual NotePad 1"

!macro customInit
  ReadRegStr $R6 HKCU "${INSTALL_REGISTRY_KEY}" InstallLocation
  ${If} $R6 != ""
    ${IfNot} ${FileExists} "$R6\.vnp-install"
      MessageBox MB_ICONSTOP|MB_OK "No se pudo verificar la instalación anterior." /SD IDOK
      SetErrorLevel 3
      Quit
    ${EndIf}
  ${EndIf}
  ${If} ${FileExists} "$INSTDIR\*.*"
  ${AndIfNot} ${FileExists} "$INSTDIR\.vnp-install"
    MessageBox MB_ICONSTOP|MB_OK "La carpeta ya contiene archivos. Se ha cancelado la instalación." /SD IDOK
    SetErrorLevel 4
    Quit
  ${EndIf}
!macroend

!macro customInstall
  FileOpen $R6 "$INSTDIR\.vnp-install" w
  FileWrite $R6 "${APP_GUID}"
  FileClose $R6
!macroend

!macro customRemoveFiles
  ; Never delete a directory tree. User files and the profile survive.
  SetOutPath "$TEMP"
  ${IfNot} ${FileExists} "$INSTDIR\.vnp-install"
    SetErrorLevel 3
    Quit
  ${EndIf}
  Delete "$INSTDIR\${APP_EXECUTABLE_FILENAME}"
  Delete "$INSTDIR\${UNINSTALL_FILENAME}"
  Delete "$INSTDIR\Visual NotePad_wer.dll"
  Delete "$INSTDIR\chrome_100_percent.pak"
  Delete "$INSTDIR\chrome_200_percent.pak"
  Delete "$INSTDIR\d3dcompiler_47.dll"
  Delete "$INSTDIR\dxcompiler.dll"
  Delete "$INSTDIR\dxil.dll"
  Delete "$INSTDIR\ffmpeg.dll"
  Delete "$INSTDIR\icudtl.dat"
  Delete "$INSTDIR\LICENSE.electron.txt"
  Delete "$INSTDIR\LICENSES.chromium.html"
  Delete "$INSTDIR\resources.pak"
  Delete "$INSTDIR\snapshot_blob.bin"
  Delete "$INSTDIR\v8_context_snapshot.bin"
  Delete "$INSTDIR\vk_swiftshader_icd.json"
  Delete "$INSTDIR\vk_swiftshader.dll"
  Delete "$INSTDIR\vulkan-1.dll"
  Delete "$INSTDIR\locales\en-US.pak"
  Delete "$INSTDIR\locales\es-419.pak"
  Delete "$INSTDIR\locales\es.pak"
  Delete "$INSTDIR\resources\app-update.yml"
  Delete "$INSTDIR\resources\app.asar"
  Delete "$INSTDIR\resources\elevate.exe"
  Delete "$INSTDIR\.vnp-install"
  RMDir "$INSTDIR\resources"
  RMDir "$INSTDIR\locales"
  RMDir "$INSTDIR"
!macroend
