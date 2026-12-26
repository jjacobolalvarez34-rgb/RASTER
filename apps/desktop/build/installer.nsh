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

; Buscar una instalación que ya exista (D-144). Va en preInit, antes de cualquier página: si la hay,
; se ofrece actualizarla ahí mismo y el instalador se vuelve a abrir en modo actualizar (--updated),
; que no pregunta carpeta ni toca los datos. Para eso se lee lo que dejó el instalador anterior en el
; registro: primero lo de este usuario y después lo de todos los usuarios.
!ifndef BUILD_UNINSTALLER
  !include "WordFunc.nsh"
  !insertmacro VersionCompare

  !macro RasterFind ROOT FLAG
    ${if} $R1 == ""
      ReadRegStr $R1 ${ROOT} "${INSTALL_REGISTRY_KEY}" InstallLocation
      ReadRegStr $R2 ${ROOT} "${UNINSTALL_REGISTRY_KEY}" DisplayVersion
      StrCpy $R3 "${FLAG}"
      ; Si la carpeta se borró a mano, no cuenta como instalado.
      ${ifNot} ${FileExists} "$R1\${APP_EXECUTABLE_FILENAME}"
        StrCpy $R1 ""
      ${endIf}
    ${endIf}
  !macroend

  !macro preInit
    ${ifNot} ${isUpdated}
    ${andIfNot} ${Silent}
    ${andIfNot} ${UAC_IsInnerInstance}
      SetRegView 64
      StrCpy $R1 ""
      !insertmacro RasterFind HKCU "/currentuser"
      !insertmacro RasterFind HKLM "/allusers"
      ${if} $R1 != ""
        StrCpy $R4 "¿Actualizarlo a la ${VERSION}?"
        ${if} $R2 != ""
          ${VersionCompare} "${VERSION}" "$R2" $R5
          ${if} $R5 == 0
            StrCpy $R4 "Es la misma versión de este instalador. ¿Instalarla otra vez encima, para repararla?"
          ${elseIf} $R5 == 2
            StrCpy $R4 "Es más nueva que la de este instalador. ¿Volver a la ${VERSION}?"
          ${endIf}
        ${endIf}
        MessageBox MB_YESNOCANCEL|MB_ICONQUESTION|MB_TOPMOST|MB_SETFOREGROUND "${PRODUCT_NAME} $R2 ya está instalado en este computador:$\r$\n$R1$\r$\n$\r$\n$R4$\r$\n$\r$\nSí: se instala en esa misma carpeta. Se conservan tus datos, tu cuenta y los juegos bajados. Si ${PRODUCT_NAME} está abierto, se cierra.$\r$\nNo: elegir otra carpeta o instalar en limpio.$\r$\nCancelar: no se cambia nada." IDYES raster_update IDNO raster_manual
        Quit
        raster_update:
          Exec '"$EXEPATH" --updated $R3'
          Quit
        raster_manual:
      ${endIf}
    ${endIf}
  !macroend

  ; Al actualizar no se pregunta para quién se instala: se respeta lo que ya había.
  !macro customInstallMode
    ${if} ${isUpdated}
      ${if} $hasPerUserInstallation == "1"
        StrCpy $isForceCurrentInstall "1"
      ${elseIf} $hasPerMachineInstallation == "1"
        StrCpy $isForceMachineInstall "1"
      ${endIf}
    ${endIf}
  !macroend
!endif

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
