; Instalador de RASTER (electron-builder, NSIS).
; Instalar en limpio: la calibracion, los montajes y la sesion de la cuenta se guardan aparte
; (Electron usa el nombre del paquete: %APPDATA%\@raster\desktop) y sobreviven a una reinstalacion.
; Si ya hay datos, se pregunta si borrarlos. Se usa $PROFILE (no $APPDATA) para no cambiar
; SetShellVarContext: con la instalacion para todos los usuarios, $APPDATA apunta a ProgramData.
; Los juegos bajados de la tienda (D-032) viven en datos\juegos: se pregunta aparte si borrarlos,
; porque volver a bajarlos necesita internet.

!define RASTER_DATA "$PROFILE\AppData\Roaming\@raster"
!define RASTER_GAMES "$PROFILE\AppData\Roaming\@raster\desktop\datos\juegos"
!define RASTER_GAMES_TMP "$PROFILE\AppData\Roaming\raster-juegos-guardados"

; Borra los datos de RASTER; si hay juegos bajados, pregunta si se conservan.
!macro RasterWipeData
  ; Las etiquetas son por sección: la macro va una vez al instalar y otra al desinstalar.
  StrCpy $R9 "0"
  IfFileExists "${RASTER_GAMES}\*.*" 0 raster_wipe_all
    MessageBox MB_YESNO|MB_ICONQUESTION|MB_DEFBUTTON2 "¿Borrar también los juegos bajados de la tienda?$\r$\n$\r$\nSí: se borran (para volver a jugarlos hay que bajarlos otra vez, con internet).$\r$\nNo: se conservan." IDYES raster_wipe_all
    StrCpy $R9 "1"
    RMDir /r "${RASTER_GAMES_TMP}"
    Rename "${RASTER_GAMES}" "${RASTER_GAMES_TMP}"
  raster_wipe_all:
  RMDir /r "${RASTER_DATA}"
  StrCmp $R9 "1" 0 raster_wipe_done
    CreateDirectory "$PROFILE\AppData\Roaming\@raster\desktop\datos"
    Rename "${RASTER_GAMES_TMP}" "${RASTER_GAMES}"
  raster_wipe_done:
!macroend

!macro customInstall
  ; Actualización desde RASTER (D-119): los datos se conservan sin preguntar.
  ${if} ${isUpdated}
    Goto raster_keep
  ${endIf}
  IfSilent raster_keep
  IfFileExists "${RASTER_DATA}\*.*" 0 raster_keep
    MessageBox MB_YESNO|MB_ICONQUESTION|MB_DEFBUTTON2 "¿Instalar en limpio?$\r$\n$\r$\nEste computador ya tiene datos de RASTER: la calibración de la pared, los montajes, las zonas tapadas y la sesión de la cuenta.$\r$\n$\r$\nSí: se borran y RASTER arranca como nuevo.$\r$\nNo: se conservan (lo normal al actualizar)." IDNO raster_keep
    !insertmacro RasterWipeData
  raster_keep:
!macroend

!macro customUnInstall
  ${ifNot} ${isUpdated}
    IfSilent raster_unkeep
      IfFileExists "${RASTER_DATA}\*.*" 0 raster_unkeep
      MessageBox MB_YESNO|MB_ICONQUESTION|MB_DEFBUTTON2 "¿Borrar también los datos de RASTER?$\r$\n$\r$\n(calibración, montajes y sesión de la cuenta)" IDNO raster_unkeep
      !insertmacro RasterWipeData
    raster_unkeep:
  ${endIf}
!macroend
