; Instalador de RASTER (electron-builder, NSIS).
; Instalar en limpio: la calibracion, los montajes y la sesion de la cuenta se guardan aparte
; (Electron usa el nombre del paquete: %APPDATA%\@raster\desktop) y sobreviven a una reinstalacion.
; Si ya hay datos, se pregunta si borrarlos. Se usa $PROFILE (no $APPDATA) para no cambiar
; SetShellVarContext: con la instalacion para todos los usuarios, $APPDATA apunta a ProgramData.

!macro customInstall
  IfSilent raster_keep
  IfFileExists "$PROFILE\AppData\Roaming\@raster\*.*" 0 raster_keep
    MessageBox MB_YESNO|MB_ICONQUESTION|MB_DEFBUTTON2 "¿Instalar en limpio?$\r$\n$\r$\nEste computador ya tiene datos de RASTER: la calibración de la pared, los montajes, las zonas tapadas y la sesión de la cuenta.$\r$\n$\r$\nSí: se borran y RASTER arranca como nuevo.$\r$\nNo: se conservan (lo normal al actualizar)." IDNO raster_keep
    RMDir /r "$PROFILE\AppData\Roaming\@raster"
  raster_keep:
!macroend

!macro customUnInstall
  ${ifNot} ${isUpdated}
    IfSilent raster_unkeep
      IfFileExists "$PROFILE\AppData\Roaming\@raster\*.*" 0 raster_unkeep
      MessageBox MB_YESNO|MB_ICONQUESTION|MB_DEFBUTTON2 "¿Borrar también los datos de RASTER?$\r$\n$\r$\n(calibración, montajes y sesión de la cuenta)" IDNO raster_unkeep
      RMDir /r "$PROFILE\AppData\Roaming\@raster"
    raster_unkeep:
  ${endIf}
!macroend
