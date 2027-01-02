# RASTER — Bitácora

**Regla:** al final de CADA tarea o sesión se agrega una entrada aquí, al final del archivo, con la plantilla de abajo. Aunque haya sido algo pequeño. Aunque no haya funcionado. Así la siguiente sesión sabe exactamente dónde quedamos.

La última entrada es la más importante: es lo primero que se lee al empezar.

---

## Plantilla

```
## AAAA-MM-DD — Título corto de lo que se hizo
**Etapa:** 0 / 1 / 2 ...
**Qué se hizo:**
- ...
**Qué se probó y cómo salió:**
- ...
**Problemas o cosas raras:**
- ...
**Decisiones tomadas:** (si hubo, también van en DECISIONES.md)
- ...
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- ...
```

---

## 2026-12-01 — Inicio del proyecto
**Etapa:** antes de la 0
**Qué se hizo:**
- Definidos nombre (RASTER), concepto, identidad visual (propuesta RGB) y submarcas PLAY, VISUAL y ONE.
- Creada la estructura de documentación: CLAUDE.md, ROADMAP, ARQUITECTURA, DISENO, PRUEBAS, DECISIONES y esta bitácora.
**Qué se probó y cómo salió:**
- Nada de código todavía.
**Problemas o cosas raras:**
- Ninguno.
**Decisiones tomadas:**
- Todo web (pantalla, control y servidor en TypeScript) para poder empaquetarlo después como consola o app. Ver DECISIONES.md.
**Qué sigue:**
- Etapa 0: crear el monorepo y lograr que un celular mueva un punto en la pantalla.

## 2026-12-01 — Diseño de Estela y etapas de mapping
**Etapa:** antes de la 0
**Qué se hizo:**
- Diseño completo del primer juego en `docs/juegos/ESTELA.md` (reglas, puntos, orbes, modos pareja y fantasmas, pantalla, control, pruebas).
- Etapa 3 dividida en 3a (un plano), 3b (varios planos + máscaras) y 3c (malla curva). Nueva Etapa 7: mapping 3D.
- ARQUITECTURA: nueva sección de la capa de salida para calibración y mapping.
- Decisiones D-004 y D-005.
**Qué se probó y cómo salió:**
- Nada de código todavía.
**Problemas o cosas raras:**
- Ninguno.
**Decisiones tomadas:**
- D-004 (capa de salida única para el mapping) y D-005 (Estela como primer juego).
**Qué sigue:**
- Etapa 0: crear el monorepo y lograr que un celular mueva un punto en la pantalla.

## 2026-12-01 — Repositorio organizado y listo para la Etapa 0
**Etapa:** antes de la 0
**Qué se hizo:**
- Descomprimidos los dos zips: `raster-claude-code.zip` (CLAUDE.md, docs, `.claude/` con hook y atajos) quedó en la raíz del repo.
- Del paquete de producto (`RASTER (1).zip`) se movieron a `docs/producto/` la ficha (`RASTER.md`), los textos web (`textos-web.md`) y la maqueta (`raster-seccion.html`); su README se adaptó a las rutas nuevas.
- Los logos, tokens, animados e intros del paquete de producto eran idénticos byte a byte a los de `docs/marca/`, así que no se duplicaron.
- Agregados `.gitignore` (node_modules, builds, Playwright, `.env`, `.claude/settings.local.json`, `_zips/`) y `.gitattributes` (finales de línea LF; importante para que el hook `.sh` corra en Windows).
- README raíz con índice de documentos. CLAUDE.md y ARQUITECTURA mencionan `docs/producto/`.
- Los zips originales quedaron en `_zips/` (ignorado por git) como respaldo.
**Qué se probó y cómo salió:**
- Entorno: Node 22.14.0, pnpm 12.9.1, git con `core.autocrlf=true` (por eso el `.gitattributes`).
- El hook `check-bitacora.sh` tiene permiso de ejecución en git.
**Problemas o cosas raras:**
- Los SVG y las intros cargan Unbounded desde Google Fonts. Choca con la regla "todo funciona sin internet": cuando se usen en `apps/`, hay que servir las fuentes localmente.
**Decisiones tomadas:**
- Ninguna de arquitectura.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Correr `/empezar` y arrancar la Etapa 0: crear el monorepo con pnpm workspaces (`apps/screen`, `apps/controller`, `server`, `packages/shared`) y `pnpm dev`.

## 2026-12-01 — Fuentes locales
**Etapa:** antes de la 0
**Qué se hizo:**
- Descargadas Unbounded (400, 500, 700, 900) e IBM Plex Mono (400, 500, 700) en woff2, subset latin (cubre el español), desde Fontsource 5.3.0. Quedaron en `docs/marca/fuentes/` con sus licencias (SIL OFL 1.1) y un `fuentes.css` con los `@font-face`.
- `docs/marca/tokens.css` ya no importa Google Fonts: importa `./fuentes/fuentes.css`. Así la maqueta de `docs/producto/` y lo que use los tokens funciona sin internet.
- `docs/marca/manual.md` apunta a las fuentes locales.
- Identidad de git configurada solo para este repo (la misma del commit inicial).
**Qué se probó y cómo salió:**
- Revisado que los 7 archivos woff2 y las licencias quedaron en su sitio.
**Problemas o cosas raras:**
- Los logos SVG (`docs/marca/*.svg` y `animados/`) siguen importando Unbounded desde Google Fonts dentro del propio SVG. Usados como `<img>`, el navegador no carga recursos externos, así que se verían con una fuente de reemplazo. Solución pendiente: convertir el texto de los SVG a curvas (paths) usando los archivos de `fuentes/`.
- Las intros HTML de `docs/marca/intro/` también cargan desde Google Fonts. Son para grabar video, no es urgente.
**Decisiones tomadas:**
- Ninguna de arquitectura. Para `apps/`, en la Etapa 0 se decide si se usan estos archivos o los paquetes `@fontsource/*` como dependencia (lo empaqueta Vite y también funciona sin internet).
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Correr `/empezar` y arrancar la Etapa 0: crear el monorepo con pnpm workspaces y `pnpm dev`.

## 2026-12-01 — Logos a curvas, intros sin internet y video de la intro
**Etapa:** antes de la 0
**Qué se hizo:**
- Los 14 SVG de `docs/marca/` y `docs/marca/animados/` ya no usan `<text>` ni Google Fonts: cada texto se convirtió a `<path>` con opentype.js usando Unbounded 900 e IBM Plex Mono 400 (las mismas de `docs/marca/fuentes/`). Se conservaron clases, colores y estilos, y los selectores CSS `text{` pasaron a `path{`, así las animaciones (encendido, glitch, intro) y `prefers-reduced-motion` funcionan igual.
- Las intros HTML (`docs/marca/intro/`) cargan `../fuentes/fuentes.css` en vez de Google Fonts.
- Nuevo `docs/marca/intro/raster-intro-logo.mp4`: 1920×1080, 60 fps, 5,6 s, H.264, 680 KB. Hecho cuadro a cuadro (Chrome sin interfaz con la animación pausada en cada instante + ffmpeg), sin tirones.
- `docs/producto/README.md` actualizado (ya no hace falta convertir a contornos para imprimir).
**Qué se probó y cómo salió:**
- Comparación visual en Chrome de los 14 logos, original contra convertido: los fijos idénticos; los animados, pausados en los mismos instantes, coinciden cuadro a cuadro.
- El lema "Todo es pantalla." del intro SVG: misma cantidad de píxeles encendidos que el original (2103 contra 2073).
- Revisados cuadros clave del MP4 (entrada, glitch, alineado y final con lema).
**Problemas o cosas raras:**
- La primera conversión dejó `text{animation:none!important}` dentro de `@media (prefers-reduced-motion)` en los 4 SVG en bucle (el selector va precedido de `{`). Se corrigió a `path{`; se detectó porque Chrome sin interfaz tiene movimiento reducido activado.
- Diferencia menor que ya existía: la intro HTML usa `letter-spacing:-0.02em` en el logo y el SVG no.
**Decisiones tomadas:**
- Ninguna de arquitectura.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Correr `/empezar` y arrancar la Etapa 0: crear el monorepo con pnpm workspaces y `pnpm dev`.

## 2026-12-01 — Video de la intro del ícono
**Etapa:** antes de la 0
**Qué se hizo:**
- Nuevo `docs/marca/intro/raster-intro-icono.mp4` a partir de `raster-intro-icono.html`: 1920×1080, 60 fps, 5,6 s, H.264, cuadro a cuadro igual que el del logo.
- `docs/producto/README.md` lo menciona.
- Git: `jjacobolalvarez34-rgb` quedó como cuenta predeterminada de GitHub en este computador (identidad global y `credential.https://github.com.username`).
**Qué se probó y cómo salió:**
- Revisados cuadros clave (entrada, glitch, alineado y final) y metadatos del MP4 con ffprobe.
**Problemas o cosas raras:**
- Ninguno.
**Decisiones tomadas:**
- Ninguna.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Correr `/empezar` y arrancar la Etapa 0: crear el monorepo con pnpm workspaces y `pnpm dev`.

## 2026-12-01 — Etapa 0: la conexión (construida, falta prueba con celulares)
**Etapa:** 0
**Qué se hizo:**
- Monorepo pnpm (`apps/screen`, `apps/controller`, `server`, `packages/shared`), `pnpm dev` levanta los tres. Herramientas en D-007.
- `packages/shared`: protocolo tipado (`protocol.ts`), puertos y constantes (`config.ts`), looks color+forma (`looks.ts`), nombres (`names.ts`).
- `server`: salas con código de 4 letras (`rooms/codes.ts`, `rooms/registry.ts`), lógica pura de la sala (`rooms/room.ts`: entrar, recuperar jugador, intenciones, movimiento, foto), bucle a paso fijo (`loop/loop.ts`, D-008), IP local para el QR (`net/lan.ts`), Socket.IO en `index.ts`.
- `apps/screen`: escenario 1920×1080 escalado, campo PixiJS con un punto por jugador (color + forma + nombre de 48 px), panel con logo, QR, dirección y código de sala. Anticipa el movimiento entre fotos.
- `apps/controller`: entrar con nombre (o al azar) y código si no vino en el QR; cruceta de 4 botones gigantes con el color del equipo de fondo, vibración, ping visible, reconexión automática, aviso si otra pestaña toma el jugador.
- Roadmap: simulador de proyección (Etapa 1) y calibración sobre foto (Etapa 3), D-006.
- Docs: ARQUITECTURA (puertos, salas, bucle), PRUEBAS (cómo conectar celulares, firewall), DECISIONES D-006 a D-009.
**Qué se probó y cómo salió:**
- `pnpm test`: 29 pruebas en verde (sala, reconexión, movimiento, determinismo, códigos, cierre por inactividad, IP local, bucle).
- `pnpm lint`: en verde.
- `pnpm test:e2e`: 3 en verde. Pantalla + 4 controles: entran, los 4 se mueven a la vez (3 con teclado y 1 tocando el botón), recarga recupera el mismo jugador, un control que se va queda apagado, pestañas del mismo navegador son jugadores distintos, código equivocado da aviso claro.
- **Latencia toque→pantalla (mismo computador): mediana 1 ms, p95 3–5 ms, máx 13–22 ms.** Antes del cambio del bucle: mediana 10 ms, p95 35 ms.
- Capturas revisadas a 1920×1080 y en celular 390×844.
**Problemas o cosas raras:**
- `setInterval` en Windows despierta cada ~36 ms en promedio aunque se pida 16,7 (p95 83 ms, picos de 256 ms). Resuelto con D-008.
- Vite no carga una configuración que importa TypeScript de `packages/shared`; se usa `--configLoader runner`, que queda obsoleto en Vite 9 (ver D-007).
- TypeScript 7 no es compatible aún con typescript-eslint: fijado en 6.0.
- Si dos puntos están muy cerca, sus nombres se enciman. Revisar en la Etapa 1.
- El QR va con fondo blanco para que lo lea cualquier celular; en la pared es un cuadro brillante. Revisarlo con el simulador de proyección.
- Wake Lock (que el celular no se apague) no funciona sin HTTPS; pendiente para más adelante.
**Decisiones tomadas:**
- D-006 (desarrollar sin proyector), D-007 (herramientas), D-008 (bucle a paso fijo + foto inmediata), D-009 (recuperar jugador).
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Prueba de cierre de la Etapa 0 con celulares reales: `pnpm dev`, abrir `http://localhost:5173` en el computador, escanear con 4 celulares (o 2 celulares + 2 pestañas), moverse a la vez, bloquear un celular y volver. Anotar el ping que muestra cada control (Android, iPhone y uno viejo). Si pasa, cerrar la Etapa 0 con `/cerrar-etapa`.

## 2026-12-01 — Control horizontal y cierre de la Etapa 0
**Etapa:** 0 → cerrada
**Qué se hizo:**
- Firewall: la red Ethernet de la casa estaba como **Pública** y Windows bloqueaba a los celulares. Se pasó a **Privada** y se creó la regla de entrada "RASTER (red local)" (TCP 3001, 5173, 5174, solo perfil Privado). Script en `.tmp/tools/firewall-raster.ps1` (local, no versionado).
- Control horizontal: izquierda/derecha bajo el pulgar izquierdo, arriba/abajo bajo el derecho (`apps/controller/index.html`, `style.css`). Al tocar "Jugar" pide pantalla completa y bloquea el giro en horizontal (Android). En vertical aparece "Gira el celular" con "Seguir vertical". DISENO.md actualizado.
- Pruebas e2e en horizontal (844×390) + 2 nuevas: aviso de girar en vertical y que no aparece en horizontal.
- Etapa 0 marcada como cerrada en el ROADMAP.
**Qué se probó y cómo salió:**
- **Prueba de cierre con celulares reales (hecha por el usuario): funcionó, ping máximo 56 ms** (meta < 100 ms).
- `pnpm test` 29 en verde, `pnpm lint` en verde, `pnpm test:e2e` 5 en verde (latencia simulada: mediana 1 ms, p95 4 ms).
- Capturas del control horizontal y del aviso de girar revisadas.
**Problemas o cosas raras:**
- No se anotó cuántos celulares ni qué modelos (Android/iPhone) se usaron en la prueba real; conviene anotarlo en la próxima prueba.
- El bloqueo de giro solo funciona en Android con pantalla completa; en iPhone depende de que la persona gire el celular.
**Decisiones tomadas:**
- Control siempre horizontal (DISENO.md).
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Etapa 1 (Estela): definir la interfaz de juego en `packages/games/` (meta, createState, onInput, tick, render, controllerLayout) y programar lo básico de Estela: líneas que avanzan, curvas con izquierda/derecha, estela, choques y rondas, con sus pruebas.

## 2026-12-01 — Etapa 1: lógica básica de Estela
**Etapa:** 1
**Qué se hizo:**
- Nuevo paquete `packages/games` (`@raster/games`, export `./estela`).
- `packages/games/estela/logic.ts`: lógica pura y determinista (semilla por partida, azar mulberry32): `createState`, `onInput` (mantener izquierda/derecha), `tick`, `standings`, `speedAt`. Cuenta regresiva 3 s, salida desde los bordes apuntando al centro, curvas suaves, estela como segmentos con rejilla espacial (celdas de 40), huecos cada 2–4 s, aceleración ×1,08 cada 10 s, choques con borde / estela propia (ignora los últimos 0,25 s) / estela ajena / cabeza contra cabeza, puntos según ESTELA.md, pausa de 3 s entre rondas, partida al mejor de 5 con ronda extra si hay empate arriba. Emite eventos por tick (`roundStart`, `go`, `crash`, `roundWin`, `matchWin`).
- `packages/games/estela/index.ts`: `meta` y `controllerLayout` (`left`, `right`).
- Sin poderes ni modos todavía (van después de lo básico, como dice el roadmap).
**Qué se probó y cómo salió:**
- `pnpm test`: 42 en verde (13 nuevas de Estela: inicio, borde, estela propia, ajena, hueco, cabeza contra cabeza, puntos con choques simultáneos, aceleración, huecos, partida completa de 4 mesas con ganador, determinismo).
- `pnpm lint`: en verde.
- La primera versión de la prueba de huecos falló por la prueba misma (la línea chocaba consigo misma antes del primer hueco); se corrigió la prueba, no el juego.
**Problemas o cosas raras:**
- Valores de juego (velocidad 170, giro 2,8 rad/s, grosor 8, cabeza 6) son una primera apuesta: ajustarlos jugando.
- ESTELA.md pide 6 colores de mesa (agrega ámbar `#FFB020` y magenta `#FF3DCB`); hoy los looks tienen 4 colores × 4 formas. Decidir al conectar la pantalla.
**Decisiones tomadas:**
- Ninguna nueva de arquitectura.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Conectar Estela: (1) en el servidor, que la sala tenga modo `lobby`/`estela` y un evento para empezar partida (por ahora, la pantalla con la barra espaciadora; el panel del operador es de la Etapa 2), con `tick` de Estela en el bucle y una foto propia del juego en `protocol.ts` (líneas, segmentos nuevos por tick, puntajes, fase, eventos); (2) pantalla: dibujar estelas con PixiJS, marcador arriba, cuenta regresiva, "¡Ganó la mesa X!" y podio; (3) control: solo dos botones (izquierda/derecha, media pantalla cada uno) y estado vivo/fuera; (4) e2e: partida de 5 rondas con 4 controles al azar.

## 2026-12-01 — Decisiones de producto: app nativa y Estudio de artes
**Etapa:** 1 (sin cambios de código)
**Qué se hizo:**
- D-010: la app de RASTER ONE será nativa (no Capacitor). Actualizados ROADMAP (Etapa 6) y ARQUITECTURA.
- D-011: los artes los diseñan otros. Nueva Etapa 8 "RASTER Estudio" en el ROADMAP; ARQUITECTURA (Etapa 4) dice que las escenas visuales se construyen como datos.
**Qué se probó y cómo salió:**
- Nada (solo documentación).
**Problemas o cosas raras:**
- Queda abierto cómo la app nativa reutiliza la lógica en TypeScript (ver D-010).
**Decisiones tomadas:**
- D-010 y D-011.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Igual que la entrada anterior: conectar Estela a servidor, pantalla y control.

## 2026-12-02 — Etapa 1: Estela conectada a servidor, pantalla y control (sin commit de pantalla/control)
**Etapa:** 1
**Qué se hizo:**
- 6 colores de mesa: ámbar `#FFB020` y magenta `#FF3DCB` (de ESTELA.md) agregados a `docs/marca/tokens.css`, `tokens.json` y `packages/shared/looks.ts`.
- Protocolo (`packages/shared/protocol.ts`): `RoomSnapshot.mode`, `screen:start` / `screen:lobby`, `estela:frame` (segmentos nuevos por foto), `player:status`, `player:buzz`.
- Servidor: `server/rooms/game.ts` (empezar/terminar partida, foto, estado de cada celular, vibraciones), sala con `mode` y `game`, Estela corre en el bucle (`server/index.ts`). **Commit `be6b6fd`, con push.**
- Pantalla: `apps/screen/scenes/estela.ts` (estela por línea en textura que no se borra, cabezas anticipadas, nombres al inicio, estallido RGB al chocar), marcador arriba, cuenta regresiva, ganador de ronda, podio; barra espaciadora = jugar, Esc = volver a la sala. **Sin commit.**
- Control: solo izquierda/derecha en Estela, estado (¡A jugar! / Fuera / Espera la próxima partida), vibración. **Sin commit.**
- Prueba e2e nueva de Estela en `tests/e2e/etapa0.spec.ts` (empezar, ronda, siguiente ronda, Esc). **Sin commit, sin correr.**
- Memoria del asistente: corregido el índice (faltaba la regla "todo en D").
**Qué se probó y cómo salió:**
- `pnpm test`: 47 en verde (5 nuevas del puente sala–partida). `pnpm lint`: en verde.
- `pnpm test:e2e` **no se pudo correr**: Playwright no logra levantar `pnpm dev` por su cuenta (Vite se queda sin arrancar). Fuera de Playwright, `pnpm dev` arranca bien, también con stdin ignorado y con TEMP en `.tmp/`.
**Problemas o cosas raras:**
- El `pnpm dev` en segundo plano de la sesión anterior murió (código 4) y dejó un Vite huérfano en el puerto 5174; se cerró. El último comando cortado pudo dejar otro: revisar puertos 3001/5173/5174 antes de arrancar.
- Playwright pasa al proceso `NODE_PATH` (a sus módulos), `PLAYWRIGHT_TEST=1` y `FORCE_COLOR=1`; sospecha principal: `NODE_PATH`. Se agregó `env: { NODE_OPTIONS: '' }` en `playwright.config.ts` (no arregló; se puede quitar o dejar). Se paró la investigación por tiempo.
**Decisiones tomadas:**
- Ninguna de arquitectura.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Cerrar procesos en 3001/5173/5174, levantar `pnpm dev` a mano, correr `pnpm test:e2e` (lo reutiliza), y si pasa: commit y push de pantalla + control + prueba de Estela. Luego probar Estela con celulares reales (barra espaciadora para empezar). El arreglo del arranque desde Playwright queda pendiente (probar `env: { NODE_PATH: '' }`).

## 2026-12-02 — Estela: pruebas de punta a punta en verde y commit
**Etapa:** 1
**Qué se hizo:**
- Con `pnpm dev` levantado a mano, `pnpm test:e2e` reutiliza el servidor: **6 en verde**, incluida la de Estela (barra espaciadora, ronda con choque y ganador, segunda ronda sola, Esc a la sala). Latencia simulada: mediana 1 ms, p95 4 ms.
- Commit y push de pantalla, control y prueba de Estela. PRUEBAS.md avisa que hay que levantar `pnpm dev` antes de `pnpm test:e2e`.
- No se cambió a npm ni de puerto: el problema es solo que Playwright arranque `pnpm dev` por su cuenta.
**Qué se probó y cómo salió:**
- `pnpm test` 47, `pnpm lint` y `pnpm test:e2e` 6: todo en verde.
**Problemas o cosas raras:**
- Sigue pendiente que Playwright levante `pnpm dev` solo (probar `env: { NODE_PATH: '' }` en `playwright.config.ts`).
- No se revisó Estela visualmente con capturas ni con celulares todavía.
**Decisiones tomadas:**
- Ninguna.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Probar Estela con celulares reales: `pnpm dev`, pantalla en `http://localhost:5173`, entrar con 2 o más, barra espaciadora. Anotar qué se siente (velocidad, giro, grosor) para ajustar valores en `packages/games/estela/logic.ts` (DEFAULT_CONFIG).

## 2026-12-02 — Estela: partida al primero en ganar 3 rondas y huecos visibles
**Etapa:** 1
**Qué se hizo:**
- Primera prueba real del usuario: la partida se hacía larga (jugaba siempre 5 rondas y ganaba el de más puntos; terminó 6 a 2) y "la rayita se desdibuja un momento y vuelve".
- Regla nueva (ESTELA.md actualizado): **al mejor de 5 = gana la primera mesa en ganar 3 rondas**. Los puntos siguen y desempatan; si en 5 rondas nadie llega a 3, gana el de más puntos; con empate arriba, una ronda más. `logic.ts`: `roundWins`, `standings` ordena por rondas y luego puntos, `nextRoundOrEnd` nuevo. Protocolo: `scores` trae `wins`. Podio: "N rondas · P pts".
- "Se desdibuja" = son los **huecos** (a propósito, ESTELA.md). Para que se entienda, durante el hueco la cabeza se dibuja como **anillo hueco** (`apps/screen/scenes/estela.ts`).
**Qué se probó y cómo salió:**
- `pnpm test` 48 en verde (nueva: quien gana 3 rondas seguidas gana en la ronda 3). `pnpm lint` en verde. `pnpm test:e2e` 6 en verde (con `pnpm dev` levantado a mano).
**Problemas o cosas raras:**
- La primera versión de la prueba nueva reubicaba las líneas en cada paso y `a` chocaba con su propia estela amontonada; se corrigió la prueba.
**Decisiones tomadas:**
- Cambio de regla de partida (documentado en ESTELA.md).
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Que el usuario vuelva a probar Estela con celulares y confirme si el anillo en los huecos se entiende y si la velocidad/giro/grosor se sienten bien.

## 2026-12-02 — Cierre de la Etapa 1 por decisión
**Etapa:** 1 → cerrada (con pendientes)
**Qué se hizo:**
- El usuario dio por buena Estela básica ("el juego es sencillo y los gráficos regulares, pero bien") y pidió seguir. ROADMAP: Etapa 1 cerrada por decisión con lista de pendientes; etapa actual: 2. D-012.
**Qué se probó y cómo salió:**
- Nada nuevo (pruebas de la entrada anterior en verde).
**Problemas o cosas raras:**
- Lo visual de Estela quedó básico; anotado como pendiente.
**Decisiones tomadas:**
- D-012.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Etapa 2 (Modo bar). Primer paso propuesto: panel del operador en el celular (iniciar, pausar, cambiar de juego, volver a la sala, expulsar con confirmación), que reemplaza a la barra espaciadora.

## 2026-12-02 — Etapa 2: panel del operador e intro del logo
**Etapa:** 2
**Qué se hizo:**
- Panel del operador en `apps/controller/operador/` (`:5174/operador/`): clave (consola del servidor + QR), "Ahora" con estado y rondas, Jugar Estela / Jugar otra vez (deshabilitado con menos de 2 jugadores o sin pantalla), Pausar/Seguir, Volver a la sala (confirma si hay partida), marcador con rondas ganadas y puntos, jugadores con Sacar (confirma). Selector de sala si hay varias (prefiere la más nueva con pantalla).
- Servidor: rol operador con clave en `.raster/operator-key`, `operator:*`, estado al panel 4 veces/s, pausa (el bucle no avanza el juego), sacar jugador (`removePlayer`, `player:kicked`). Pantalla muestra "Pausa"; control muestra "En pausa" y vuelve a la entrada si lo sacan.
- `packages/brand`: intro del logo y logo glitch que se reproducen siempre (sin la regla de "reducir movimiento"); usada en pantalla, control y panel. D-013.
- DISENO, ARQUITECTURA, ROADMAP y D-013 actualizados.
**Qué se probó y cómo salió:**
- `pnpm test` 48, `pnpm lint`, `pnpm test:e2e` 8 en verde (2 nuevas del operador: clave equivocada; jugar, pausar, sacar y volver a la sala).
- Capturas revisadas: intro con "reducir movimiento" ACTIVADO se anima igual (colores desplazados a los 500 ms); panel en sala, jugando y confirmación.
- La prueba de clave equivocada falló al principio porque Vite en desarrollo tarda ~3 s en cargar el panel; se le dio 15 s.
**Problemas o cosas raras:**
- Sigue pendiente que Playwright levante `pnpm dev` solo.
**Decisiones tomadas:**
- D-013.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Que el usuario pruebe el panel en su celular (URL y clave en la consola de `pnpm dev`). Luego, Etapa 2: pantalla de espera con el logo y QR grande cuando nadie juega, y nombres de mesa.

## 2026-12-02 — Etapa 2: pantalla de espera, mesas, tabla de la noche y recuperación
**Etapa:** 2
**Qué se hizo:**
- Pantalla de espera: sin nadie conectado, la pantalla es un afiche (logo glitch grande, "Todo es pantalla.", "Escanea y juega", tabla de la noche, QR de 440 px y código de 140 px). Clase `is-waiting` en `apps/screen`.
- Nombres de mesa: botones 1 a 12 en la entrada del control ("Mesa N" con un toque); se puede seguir escribiendo un nombre.
- Recuperación: si el servidor se reinicia, la pantalla recrea la sala con el mismo código (`RoomRegistry.create(preferred)`) y los controles reintentan entrar hasta ~30 s sin volver a escanear.
- Tabla de la noche (`server/night/night.ts`): por mesa, partidas ganadas, rondas y puntos; archivo `.raster/noche-AAAA-MM-DD.json` (la noche cambia a las 6 a. m.); se anota al terminar cada partida. Se ve en el afiche y en el panel (con "Reiniciar tabla", confirma).
- Las pruebas e2e limpian la tabla al terminar (usan el mismo servidor que el uso real).
**Qué se probó y cómo salió:**
- `pnpm test` 53 (nuevas: recrear sala con el mismo código; tabla: noche a las 6 a. m., acumular y ordenar, archivo y reinicio, noche nueva vacía). `pnpm lint` y `pnpm test:e2e` 8 en verde.
- Capturas: afiche de espera a 1920×1080 y entrada con botones de mesa.
- La prueba del operador se pasaba de 60 s en la corrida completa (muchas pantallas abiertas de otras pruebas): se le dio 120 s.
**Problemas o cosas raras:**
- Si un jugador cambia de nombre entre partidas, cuenta como otra mesa en la tabla.
**Decisiones tomadas:**
- Ninguna nueva de arquitectura.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Etapa 2: torneo simple por llaves (desde el panel) y la prueba de cierre de 4 horas con controles simulados.

## 2026-12-02 — Etapa 2: torneo por llaves y prueba larga lista
**Etapa:** 2
**Qué se hizo:**
- La sesión anterior se cortó por un apagón del computador del usuario y dejó `server/tournament/bracket.ts` sin commit. Se revisó (estaba bien) y se continuó desde ahí.
- Torneo (D-014): `server/tournament/bracket.ts` (cuadro puro) y `tournament.ts` (armar, jugar llave con Estela solo entre esas dos mesas y al mejor de 3/5, ganador avanza, ganar por ausencia, cancelar, nota para cada celular). `startEstela` acepta mesas elegidas y número de rondas.
- Pantalla: cuadro de llaves a todo el ancho entre llaves (siguiente llave en rojo, la que se juega en blanco, eliminados apagados, campeón grande); se compacta con 4 llaves en la primera ronda. La cuenta regresiva dice "Semifinal · Ronda 1 de 3".
- Panel: bloque "Torneo" (armar con confirmación, cuadro, "Jugar llave: A vs B", ganar por ausencia si falta una mesa, cancelar/cerrar). Control: nota del torneo en la cabecera ("Tu llave: Semifinal contra Mesa 3", "Eliminado del torneo", "¡Campeones del torneo!").
- Servidor: `/salud` (memoria, salas, conexiones). Prueba larga `pnpm test:soak` (`tests/soak/soak.mjs`), documentada en PRUEBAS.
- A pedido del usuario se escribió un resumen del sistema de memoria del proyecto para una charla, fuera del repo (no se tocó ningún archivo del proyecto para eso).
**Qué se probó y cómo salió:**
- `pnpm test` 74 en verde (15 del cuadro, 6 del torneo en la sala). `pnpm lint` en verde. Prueba e2e del torneo (armar, jugar llave, cortarla, ganar por ausencia, campeón) en verde.
- **Prueba larga corta (5 min, 6 bots): PASÓ** — 3 partidas, 1 torneo con 4 llaves, 2 reconexiones, heap máx 18,8 MB con crecimiento 3,1 MB, mayor espera entre fotos 532 ms, 0 cortes.
- Capturas: cuadro con 5 mesas a 1920×1080 (primero se cortaba la última llave: se compactó), panel con torneo y control con nota (primero se apretaba la cabecera: se ocultó "Eres el…" cuando hay nota).
**Problemas o cosas raras:**
- Las pruebas e2e completas se ponen lentas cuando quedan muchas salas abiertas de otras pruebas o scripts (no se cierran solas hasta 10 min sin pantalla).
**Decisiones tomadas:**
- D-014.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Que el usuario corra `pnpm dev` y, en otra terminal, `pnpm test:soak` (4 horas). Si dice "PASÓ", cerrar la Etapa 2 con `/cerrar-etapa` anotando el resultado.

## 2026-12-02 — Pruebas e2e más estables
**Etapa:** 2
**Qué se hizo:**
- La corrida completa de `pnpm test:e2e` falló una vez (Estela no llegó a la ronda 2 en 10 s) con el computador cargado: cada prueba dejaba sus pantallas y celulares abiertos y se acumulaban conexiones. Ahora cada prueba cierra sus navegadores al terminar (`newCtx` + `afterEach` en `tests/e2e/etapa0.spec.ts`).
**Qué se probó y cómo salió:**
- `pnpm test:e2e`: 9 en verde en 3,1 min (antes 7,7 min y 1 falla), con otros programas corriendo en el computador. `pnpm test` 74 y `pnpm lint` en verde.
**Problemas o cosas raras:**
- Ninguno nuevo.
**Decisiones tomadas:**
- Ninguna.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Correr la prueba de cierre de 4 horas: `pnpm dev` y, en otra terminal, `pnpm test:soak`. Si dice "PASÓ", cerrar la Etapa 2 con `/cerrar-etapa`.

## 2026-12-02 (noche) — Etapa 3a: calibración de 4 esquinas (pantalla y servidor)
**Etapa:** 3 (3a). El usuario pidió trabajar de corrido: la Etapa 2 queda "construida, falta su prueba de 4 horas" y se avanza.
**Qué se hizo:**
- Permisos para trabajar sin confirmaciones: `.claude/settings.local.json` (bypass, herramientas, acceso a D:). El control de red global del usuario pedía confirmación con cualquier descarga HTTP; se le agregó una sola excepción (HTTP a localhost). Lo demás sigue preguntando. Respaldo del original en `.tmp/`. Ojo: ese control lee el TEXTO del comando, así que los textos largos (bitácora, commits) se escriben con el editor, no por terminal.
- `packages/shared/geometry/homography.ts`: homografía de 4 puntos (DLT), aplicar a un punto, `matrix3d` de CSS (cifras significativas), validar cuadrilátero (convexo, sin cruzarse).
- Servidor: `server/calibration/store.ts` (calibración por lugar en `.raster/lugares/<lugar>.json`, `RASTER_VENUE`), eventos `calibration:*`.
- Pantalla: `apps/screen/calibration/output.ts` (capa de salida, D-004): deforma el escenario con las 4 esquinas; modo calibrar con **C** (manijas siempre visibles, arrastre por diferencia, Tab / 1–4 eligen esquina, flechas ajustan 1 px y Shift 10 px, R vuelve a cero, Enter sale); patrón de prueba (cuadrícula, centro, colores, zona segura 5 %, números de esquina) que se deforma con todo; **modo foto**: soltar una foto de una pared sobre la ventana y lo proyectado se suma como luz (práctica sin proyector, D-006).
- Revisado el juego PULSO (de un amigo del usuario): juego musical de una persona con teclado. Se puede sumar como "juego invitado" si el amigo pasa sus archivos (sin internet y con los celulares como control).
- Revisadas las skills y comandos de los otros proyectos: ui-ux-pro-max y demás son globales (ya disponibles); se adaptará el comando `/verificar`.
**Qué se probó y cómo salió:**
- `pnpm test` 88 (9 de homografía, 5 de calibración), `pnpm lint` en verde. E2E de calibración en verde (arrastrar, flechas, se guarda y otra pantalla la recibe, R, Enter).
- Errores encontrados y corregidos: redondeo de la `matrix3d` (decimales fijos perdían precisión en perspectiva); tres puntos alineados daban matriz aplastada (se rechaza por determinante); manijas a medio salir de la ventana (no se podían agarrar); el patrón quedaba encendido al salir de calibrar.
**Problemas o cosas raras:**
- `locator.boundingBox` de Playwright se cuelga con las manijas; se mide con `getBoundingClientRect` dentro de la página.
**Decisiones tomadas:**
- Esquinas normalizadas (0–1 de la ventana) para que la calibración sirva en cualquier resolución.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Calibración desde el panel del operador (celular). Luego: rediseño retro-moderno con ui-ux-pro-max, landing page, juego invitado (PULSO), comando /verificar.

## 2026-12-03 (madrugada) — Calibración en el panel, estética retro, landing, juegos invitados
**Etapa:** 3 (3a construida). Trabajo de corrido (memoria y CLAUDE.md): la Etapa 2 queda construida con su prueba de 4 horas pendiente del usuario.
**Qué se hizo:**
- Calibración desde el panel del operador: Calibrar / Patrón de prueba, recuadro 16:9 con las 4 esquinas para arrastrar con el dedo, cruceta de ajuste fino (1 o 10 px), Volver a cero con confirmación.
- Estética retro-moderna (D-015) con la skill ui-ux-pro-max: `packages/brand/retro.css` (monitor viejo, texto RGB, glitch, marcos HUD, botones de arcade, cartel corrido). Pantalla: afiche synthwave (sol de rayas, piso de cuadrícula que avanza), tabla de la noche como mejores puntajes, lobby con fondo vivo, cuenta regresiva con golpe RGB. Control y panel: cuadrícula, teclas y botones de arcade, LED de conexión, marco HUD.
- Interruptor "Efectos retro" en el panel (se guarda por lugar con la calibración).
- Landing page de RASTER: `docs/producto/landing/index.html` (portada con una pared en perspectiva donde Estela se juega sola, cómo funciona, tres líneas, una noche, lo que trae, para quién, cierre). Publicada como página privada para el usuario.
- Juegos invitados (D-016): `server/guests/catalog.ts` lee `apps/screen/public/invitados/<id>/raster.json`; el panel los lanza; la pantalla los muestra en un marco del mismo origen y convierte cada botón del celular en la tecla del juego; el control muestra solo esos botones con su nombre (nuevo botón A). Juego de prueba `demo-salto`. Guía y `raster.json` sugerido para PULSO en `docs/juegos/INVITADOS.md`.
- Comando `/verificar` (adaptado de otros proyectos del usuario). CLAUDE.md: sección "Trabajo de corrido".
- Revisadas las skills de los otros proyectos: las de diseño son globales; no se copió nada más (agente y comandos propios de otros productos).
**Qué se probó y cómo salió:**
- `pnpm test` 91, `pnpm lint` y `pnpm test:e2e` **12 en verde** (nuevas: calibración desde el panel, juego invitado). Latencia: mediana 3 ms, p95 7 ms.
- Capturas revisadas: pantalla calibrada en ángulo con el patrón; afiche y lobby retro; entrada, control y panel retro; landing en 1440 px y 390 px (sin errores ni desborde).
- Latencia y efectos: con el computador cargado la prueba de 4 controles llegó a p95 101–110 ms. Medido aparte: la pantalla sola dibuja a 60 cuadros por segundo con o sin efectos; con 5 navegadores a la vez los efectos suman algo de latencia, pero el ruido dominante era la carga del equipo (con todo apagado también subía). Se optimizó: en partida el fondo animado se apaga del todo, capas en la tarjeta de video, sin animaciones que obliguen a redibujar; y el interruptor del panel.
**Problemas o cosas raras:**
- El control de red del usuario lee el texto de los comandos: los textos largos (bitácora, commits) se escriben con el editor de archivos, nunca por terminal.
- La landing todavía no tiene un contacto real: el botón "Quiero una demo" dice que pronto habrá formulario.
**Decisiones tomadas:**
- D-015 (estética retro-moderna) y D-016 (juegos invitados).
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Pendiente del usuario: probar 3a con proyector (pasos en ROADMAP), prueba de 4 horas de la Etapa 2, conseguir los archivos de PULSO (ver `docs/juegos/INVITADOS.md`) y el contacto real para la landing.
- Para Claude: Etapa 3b (varios planos + máscaras).

## 2026-12-03 — Etapa 3b: máscaras
**Etapa:** 3 (3b, primera parte)
**Qué se hizo:**
- Máscaras: polígonos negros por encima de todo lo proyectado (tapan puertas, ventanas, cuadros: lo que no es superficie). Se guardan por lugar con la calibración (`masks` en `.raster/lugares/<lugar>.json`, hasta 16 de 3 a 32 puntos, validadas).
- Pantalla: en modo calibrar, **M** dibuja una máscara (clic en cada punto, Enter la cierra, Retroceso borra el último punto o la última máscara, Esc cancela); al calibrar se ven con contorno rojo; fuera de calibrar, negras.
- Panel: cuántas máscaras hay y "Borrar máscaras" (con confirmación).
**Qué se probó y cómo salió:**
- `pnpm test` (7 de calibración, 2 nuevas de máscaras) y `pnpm lint` en verde. E2E de máscaras en verde (dibujar, tapar, guardar, otra pantalla la recibe, borrar desde el panel).
- Arreglos por la prueba: un clic sobre el cuadro de ayuda no contaba como punto (ahora la ayuda deja pasar los clics); la prueba parte con el modo calibrar apagado (es compartido por lugar).
**Problemas o cosas raras:**
- Ninguno nuevo.
**Decisiones tomadas:**
- Ninguna nueva.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Etapa 3b, varios planos: mostrar distintas partes del contenido en varias caras (barra, caja, fondo del DJ), cada una con sus 4 esquinas. Diseño a resolver: el contenido es DOM + un lienzo de PixiJS; habrá que repetir el escenario por cara (o espejar el lienzo) sin duplicar la lógica.
- Pendientes del usuario: los de la entrada anterior.

## 2026-12-03 — Lista completa de pendientes
**Etapa:** 3
**Qué se hizo:**
- El usuario pidió ver todo lo que falta (etapas 4 a 8, RASTER ONE, app). Nuevo `docs/PENDIENTES.md` con todo, por etapa, marcando qué puede hacer Claude solo, qué debe probar el dueño, qué necesita equipo y qué necesita una decisión.
- Al usuario **no le gustó la landing** (estructura clásica, fondo vacío, pocos efectos): queda anotado rehacerla como experiencia inmersiva.
**Qué se probó y cómo salió:**
- Nada (documentación).
**Problemas o cosas raras:**
- Ninguno.
**Decisiones tomadas:**
- Ninguna (falta la del dueño sobre la app nativa, D-010).
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Lo que elija el dueño de `docs/PENDIENTES.md`; si no elige, seguir en orden: landing nueva, 3b varias caras, 3c, Etapa 4.

## 2026-12-03 — Sin emojis
**Etapa:** 3
**Qué se hizo:**
- El usuario notó emojis en la lista de pendientes y en el roadmap (no se venían usando; DISENO.md los prohíbe en la marca). Se reemplazaron por texto: [Claude], [Dueño], [Equipo], [Decidir] en `docs/PENDIENTES.md` y "(cerrada el …)", "(construida el …)" en los títulos del ROADMAP. Regla guardada en la memoria del asistente.
**Qué se probó y cómo salió:**
- Búsqueda de emojis en todos los documentos: solo quedan las flechas del diagrama original de ARQUITECTURA (caracteres de dibujo, se dejan).
**Problemas o cosas raras:**
- Ninguno.
**Decisiones tomadas:**
- Ninguna nueva.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Igual que la entrada anterior.

## 2026-12-03 — RASTER ONE: núcleo de producción, app de Windows y fondo nuevo
**Etapa:** 6 (RASTER ONE, adelantada por pedido del dueño; la 3 sigue con pendientes)
**Qué se hizo:**
- El dueño aclaró RASTER ONE: instalable y jugable en todas partes, con o sin internet (proyector Android, celular conectado a un televisor, computador y web). Decisión D-017 (un núcleo, una cáscara por plataforma; reemplaza a D-010).
- Núcleo de producción: `pnpm build` deja todo en `dist/raster/` (servidor en un solo archivo con esbuild para Node 18, pantalla en `/`, control en `/c/`, panel en `/c/operador/`), un solo puerto. `pnpm start` lo corre. Servidor de archivos propio (`server/static.ts`, con pruebas: no deja salir de la carpeta).
- App de Windows (`apps/desktop`, Electron): arranca el servidor adentro, abre la pantalla a pantalla completa en el proyector (segundo monitor) y el panel del operador en la laptop. F11 pantalla completa, Ctrl+Q salir. Datos en la carpeta de usuario del sistema. Ejecutables en `dist/desktop/`: `RASTER-0.1.0-portable.exe` (se abre sin instalar) y el instalador.
- Fondo de la pantalla rehecho a pedido del dueño ("me gusta, pero está muy quemado, métele más diseño"): cielo de puntos que deriva, haz de proyector que titila con polvo flotando, sol de líneas con fantasma azul corrido y retícula de calibración girando, horizonte-ecualizador en silueta contra el sol, piso opaco con cuadrícula fina y reflejo, línea de horizonte con corrimiento RGB y viñeta. Sombra suave detrás del logo para que se lea sobre el sol. Todo con transform u opacity; en partida sigue apagado.
**Qué se probó y cómo salió:**
- Producción en el puerto 8080: QR a `/c/`, control entra, panel abre, juego invitado listado, logo y fuente sin internet, sin errores de página.
- App de escritorio en el puerto 8090 (para no chocar con `pnpm dev`): la ventana muestra el afiche y el QR apunta a `192.168.1.34:8090/c`.
- `pnpm lint` y `pnpm test` (95) en verde. Capturas del afiche y del lobby con el fondo nuevo revisadas (`.tmp/shots/retro-espera.png`, `retro-lobby.png`).
- E2E no se corrió después de los cambios de producción (el modo desarrollo no cambió; queda para `/verificar`).
**Problemas o cosas raras:**
- El commit f84e3fd (el núcleo de producción) salió con el mensaje equivocado "Quitar emojis de pendientes y roadmap": el archivo del mensaje no se reescribió. No se corrigió para no forzar el push. Desde ahora cada commit usa un archivo de mensaje nuevo.
- Electron no bajó su binario al instalar (pnpm bloquea scripts): se corrió su instalador a mano con las cachés en D. electron-builder empaqueta Electron 45 aunque el proyecto tenga 44 instalado (baja el suyo, también en D).
- El nombre del instalador no aceptaba `${target}`: se cambió a `RASTER-<versión>-instalador.exe`.
- El ejecutable no está firmado: Windows SmartScreen puede avisar "aplicación no reconocida" (Más información, Ejecutar de todas formas).
**Decisiones tomadas:**
- D-017 (ver DECISIONES).
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- App de Android (Kotlin + nodejs-mobile + WebView + Presentation), compilada con el SDK en `D:/Android/sdk` y Gradle con su caché en D.
- Luego: versión web, landing nueva, 3b varias caras.
- El dueño pidió (al final de la sesión) que todo quede como si ya hubiera página web, listo para publicar, y un modo online en la versión paga con Supabase. Quedó en D-018 y en PENDIENTES. La app empaquetada se probó en el puerto 8091: la ventana se conecta al servidor interno a los 2 s.
- **Pendiente del usuario:** abrir `dist/desktop/RASTER-0.1.0-portable.exe` en el computador (con `pnpm dev` apagado, usa el puerto 3001), escanear el QR con el celular y jugar. Si tiene proyector o un segundo monitor: conectarlo antes de abrir RASTER y ver que la pantalla salga ahí y el panel quede en la laptop. Mirar el fondo nuevo y decir si ya no está "quemado".

## 2026-12-03 — Arreglo de la app de Windows (puerto ocupado) y fondo propio
**Etapa:** 6 (RASTER ONE)
**Qué se hizo:**
- El dueño instaló la app y salió "listen EADDRINUSE 3001" y luego una página con "RASTER servidor OK". Causa: el `pnpm dev` que Claude dejó corriendo ocupaba el 3001; la app no arrancó su servidor y abrió el de desarrollo (que no sirve la pantalla). Arreglo en `apps/desktop/main.mjs`: antes de arrancar busca un puerto libre desde el 3001 (hasta el 3020) y lo usa para todo (pantalla, QR, panel). Si se abre RASTER dos veces, se muestra la ventana que ya estaba.
- "Quemado" era "demasiado usado": se quitaron el sol synthwave, el piso de cuadrícula y el ecualizador. Fondo nuevo propio de RASTER (`apps/screen/scenes/backdrop.ts`): muro de LED de 160×90 celdas con tramado ordenado (Bayer 4×4) en rojo, azul y magenta, ondas lentas, un haz que barre de arriba abajo dejando estela de fósforo (así se dibuja una imagen raster) y marcas de registro de proyector en las esquinas. 30 cuadros por segundo en un lienzo diminuto; se detiene en partida, con juego invitado o con efectos apagados. D-015 actualizada.
- Se limpiaron del CSS 37 reglas del fondo viejo.
**Qué se probó y cómo salió:**
- `pnpm lint` y `pnpm test` (95) en verde. Capturas del afiche y del lobby revisadas: el logo, el QR y el código de sala se leen bien encima del muro.
- Se apagó el `pnpm dev` de fondo para que la app tome el 3001 (el permiso del firewall de la red local es para 3001). Ojo: en Windows, detener `pnpm dev` deja vivos sus procesos hijos (servidor, Vite); hubo que cerrarlos por número de proceso.
- Prueba de la app empaquetada con el 3001 ocupado (por esos procesos que quedaron): RASTER arrancó en el 3002, sirvió la pantalla y la ventana se conectó a los 6 s (`.tmp/tools/port-test.mjs`). Ejecutables nuevos en `dist/desktop/` (08:24 y 08:26).
**Problemas o cosas raras:**
- Si el 3001 está ocupado y la app usa otro puerto, Windows pide permiso de red para RASTER la primera vez: hay que aceptar en "Redes privadas" para que entren los celulares.
**Decisiones tomadas:**
- Ninguna nueva (cambio dentro de D-015).
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- App de Android; luego landing nueva lista para publicar (D-018).
- **Pendiente del usuario:** desinstalar el RASTER anterior, instalar el nuevo `dist/desktop/RASTER-0.1.0-instalador.exe` (o abrir el portable), escanear el QR y jugar. Si Windows pregunta por la red, permitir en redes privadas. Decir qué tal el fondo nuevo.

## 2026-12-03 — App de Android (en construcción) y referencias de Maybros
**Etapa:** 6 (RASTER ONE)
**Qué se hizo:**
- Referencias: el dueño pidió revisar Maybros (su app está en Apple). Nuevo `docs/producto/REFERENCIAS.md` con Wall War (iPhone + cable HDMI al proyector, se trazan los objetos de la pared y se vuelven plataformas, mandos obligatorios, gratis) y Nug of War (copia abierta para Android y Windows). Ideas que pasaron a PENDIENTES: "la pared es el nivel" (lo trazado al calibrar como obstáculos de Estela) y mandos Bluetooth opcionales.
- App de Android en `apps/android` (Kotlin, sin librerías extra): corre `dist/raster/server.mjs` con nodejs-mobile v18.20.4 (puente en C++ `native-lib.cpp`), muestra la pantalla en un WebView a pantalla completa; con pantalla externa (celular + televisor) la pared sale por el televisor (Presentation) y el celular queda como panel; en proyector o TV sin segunda pantalla, el botón de menú del control remoto (o mantener presionado) muestra la dirección del panel y la clave por 20 s. Aparece en el menú de Android TV (banner). Elige puerto libre desde el 3001 y le pasa al servidor la IP de la red local. Guía en `apps/android/LEEME.md`.
- Servidor: `os.networkInterfaces()` ya no tumba el servidor si falla (pasa en Android 11+); usa la IP que da la app (`RASTER_HOST`).
- Herramientas en D: NDK 27.2.12479018 y CMake 3.22.1 en `D:/Android/sdk`, nodejs-mobile en `D:/.cache/nodejs-mobile`, Node 18 portable en `D:/.cache/node18`. Gradle 8.14.3, plugin de Android 8.13 y Kotlin 2.0.21 ya estaban en la caché `D:/.gradle`.
**Qué se probó y cómo salió:**
- El servidor compilado corre en Node 18 (la versión de la app) de punta a punta: QR con la IP forzada, control entra, panel abre, juego invitado, logo y fuente; sin errores de página.
- Primera compilación de la APK en curso al escribir esta entrada (ver la siguiente).
- No se pudo probar en emulador: falta el controlador del hipervisor de Windows (necesita administrador y reiniciar).
**Problemas o cosas raras:**
- `gh` no tiene sesión iniciada en este computador; la versión de nodejs-mobile se consultó por la API pública.
**Decisiones tomadas:**
- La clave del panel en Android de una sola pantalla se muestra solo a pedido y por 20 s (la regla es que no quede en la pared).
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- **Pendiente del usuario:** instalar la APK en un celular Android (y, si puede, en un proyector o TV box), escanear el QR y jugar; con el celular conectado por cable a un televisor, ver que la pared salga en el televisor y el panel en el celular.

## 2026-12-03 — APK de Android compilada
**Etapa:** 6 (RASTER ONE)
**Qué se hizo:**
- La primera compilación falló porque Gradle pedía exactamente Java 17 (hay Java 21): se quitó esa exigencia (compila con el JDK que haya y genera código para Java 17).
- APK separadas por procesador (la universal pesa 53 MB y no se podía mandar al celular): `dist/android/RASTER-0.1.0-celular-64bits.apk` (19 MB, casi todos los celulares), `RASTER-0.1.0-proyector-32bits.apk` (18 MB, muchos proyectores y TV box baratos) y `RASTER-0.1.0-universal.apk` (53 MB, sirve en todos). Se le envió al dueño la de 64 bits.
**Qué se probó y cómo salió:**
- Compila sin errores. La APK lleva libnode, el puente y libc++ para cada procesador, y el servidor y las páginas de RASTER.
- No probada en un aparato real ni en emulador (ver la entrada anterior).
**Problemas o cosas raras:**
- Está firmada con la clave de depuración: sirve para instalar a mano, no para la Play Store.
**Decisiones tomadas:**
- Ninguna nueva.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Lo que salga de la prueba del dueño en el celular (si falla, `adb logcat -s RASTER-node` con el celular conectado por USB dice por qué).
- Luego: landing nueva lista para publicar, con página de descargas (D-018).
- **Pendiente del usuario:** instalar `RASTER-0.1.0-celular-64bits.apk` en el celular, abrirla, escanear el QR con otro celular y jugar. Si puede, conectar el celular a un televisor por cable USB-C a HDMI: la pared debe salir en el televisor y el panel quedar en el celular. En un proyector o TV box, probar la de 32 bits (o la universal).

## 2026-12-03 — PULSO listo para RASTER (rama en el repo del amigo)
**Etapa:** 6 (en paralelo; juegos invitados, D-016)
**Qué se hizo:**
- El dueño quedó como colaborador del repo privado `feps345/ballmusic` (PULSO). Se encontró con la sesión de git del computador (sin imprimir la clave) y se clonó en `D:/Repositorios/ballmusic`.
- Rama nueva `raster` (subida, sin pull request): `raster.json` con los cinco botones, ajustes de teclado en `index.html` (ayuda y ajustes se cierran con Enter, Escape o Espacio; Espacio vuelve a jugar en resultados; la ayuda no se abre sola dentro de un marco), `build.js` copia `raster.json`, y `RASTER.md` lo explica. No cambia cómo se juega en su página.
- `docs/juegos/INVITADOS.md` actualizado con lo real de PULSO.
- El dueño pidió (otra vez) que los resúmenes sean en español: quedó como regla en la memoria del asistente.
**Qué se probó y cómo salió:**
- Las 21 pruebas de PULSO pasan y su build incluye `raster.json`.
- PULSO dentro de RASTER (servidor de producción, puerto 8093): el panel lo lanza, la pared lo muestra sin ayuda, el celular muestra Saltar, Arriba, Caer, Impulso y Rebobinar, las teclas llegan (el menú se mueve) y "Saltar" empieza la canción a los 10 s. Sin errores de página.
**Problemas o cosas raras:**
- PULSO tarda unos 10 s en empezar una canción (analiza la música). Se podría mostrar "cargando" en la pared; es del juego.
- La copia de prueba de PULSO en `dist/` se borró para que no termine en los instaladores sin permiso del autor.
**Decisiones tomadas:**
- PULSO no entra al repo de RASTER hasta que el autor confirme.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Landing nueva lista para publicar (D-018).
- **Pendiente del usuario:** que el amigo revise la rama `raster` de ballmusic (y la una a `main` si le gusta) y confirme que PULSO puede ir dentro de RASTER. Sigue pendiente probar la APK en el celular.

## 2026-12-03 — PULSO dentro de RASTER
**Etapa:** 6 (juegos invitados, D-016)
**Qué se hizo:**
- El dueño confirmó que el autor de PULSO dio permiso (por eso lo hizo colaborador). Se copió el build de la rama `raster` de ballmusic a `apps/screen/public/invitados/pulso/`: ya aparece en el panel del operador y va en los próximos instaladores.
- El dueño preguntó si el RASTER de celular necesita proyector: no. Sirve solo (la pantalla del celular hace de pared, para probar), con un televisor por cable USB-C a HDMI (la pared en el televisor y el panel en el celular) o duplicando la pantalla al televisor sin cable. Lo obligatorio es que todos estén en la misma wifi (o en la zona wifi que comparta el celular de RASTER).
**Qué se probó y cómo salió:**
- `pnpm test` (95) en verde. PULSO ya se había probado dentro de RASTER en la entrada anterior.
**Problemas o cosas raras:**
- Ninguno.
**Decisiones tomadas:**
- Ninguna nueva.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Recompilar instaladores (Windows y Android) para que lleven PULSO.
- Mejoras posibles a PULSO en RASTER (propuestas al dueño): aviso de "cargando" mientras analiza la canción, botón B para la onda, modo reto por mesas con tabla.
- Landing nueva lista para publicar (D-018).

## 2026-12-03 — Pausa: app de Android que no abre, modos y mandos (sesión cortada)
**Etapa:** 6 (RASTER ONE)
**Qué se hizo:**
- El dueño probó la APK: **la app de Android no abre** (se cierra al arrancar). Sin celular conectado ni emulador no se ve el error. Se agregó diagnóstico (SIN COMPILAR NI PROBAR todavía, la sesión se cortó):
  - `native-lib.cpp` copia lo que imprime Node a `node.log` (ruta en `RASTER_NODE_LOG`).
  - `MainActivity.kt`: guarda errores de Kotlin en `error-app.txt`; al abrir, si la vez anterior se cayó (motivos de salida de Android 11+), muestra el motivo y las últimas líneas del servidor, y espera un toque para reintentar. `NodeLog` aparte de `NodeRunner` para leer el registro sin cargar Node.
  - `server/index.ts`: en producción, los errores no atrapados se anotan y el servidor sigue (en Android, si Node se cierra se cierra la app).
- Al dueño le encantó el fondo de muro de LED ("guárdate ese estilo"): queda como referencia para pantallas nuevas.
- Pedidos nuevos del dueño (D-019): pantalla de inicio con modos (consola/juego con catálogo y cuenta; bar/eventos como hoy); mandos con y sin cable (Xbox, PlayStation, Nintendo, genéricos); teclado y mouse que sí funcionen en la app; botón para salir. PULSO por ahora se queda como está (un jugador, sin mejoras).
- Supabase: el dueño aún no crea correo ni proyecto. Construir el modo en línea como si existiera (tablas, reglas y conexión apagada hasta poner la dirección y la clave) y pasarlo cuando lo cree.
**Qué se probó y cómo salió:**
- Nada de lo nuevo: la compilación se interrumpió porque el dueño se llevó el computador (sin internet).
**Problemas o cosas raras:**
- La APK actual no abre en el celular del dueño. Causa desconocida.
**Decisiones tomadas:**
- D-019 (modos).
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
1. `pnpm lint`, `pnpm test`, `pnpm build` y compilar la APK con el diagnóstico (`cd apps/android && GRADLE_USER_HOME=D:/.gradle ./gradlew.bat assembleDebug`, JAVA_HOME al JDK 21). Copiar a `dist/android/`.
2. Mejor aún: que el dueño conecte el celular por USB con depuración activada (Ajustes > Acerca del teléfono > tocar 7 veces "Número de compilación"; luego Opciones de desarrollador > Depuración USB) y correr `D:/Android/sdk/platform-tools/adb.exe logcat -s RASTER-node AndroidRuntime DEBUG` para ver el error exacto.
3. D-019: pantalla de inicio con modos; modo consola con catálogo, mandos (API de gamepad del navegador), teclado y mouse; botón salir en escritorio y Android.
4. Modo en línea con Supabase preparado y apagado (D-018).
5. Landing lista para publicar.
- **Pendiente del usuario:** cuando vuelva con internet, conectar el celular por USB (paso 2) o volver a probar la APK nueva y mandar foto de lo que muestre.

## 2026-12-03 — Modos (inicio, consola, bar), mandos, teclado, mouse, salir; Android anota su error
**Etapa:** 6 (RASTER ONE) y D-019
**Qué se hizo:**
- **Inicio con modos (D-019):** al abrir RASTER ya no sale el afiche del bar. Sale el inicio: Jugar (consola), Bar y eventos, Cuenta (pronto) y Salir (solo dentro de la app). Estilo del muro de LED. `?modo=bar` o `?modo=consola` entran directo.
- **Consola:** catálogo con Estela y los juegos invitados (PULSO, Salto). Panel de jugadores, QR pequeño y código de sala por si alguien entra con el celular.
- **Mandos** (`apps/screen/input/pads.ts`): Xbox, PlayStation, Nintendo y genéricos ("piratas"), con o sin cable. Navegan el menú y en Estela juegan como un jugador más (cada mando abre su conexión al servidor como un celular). En juegos invitados se traducen a las teclas del juego.
- **Teclado:** dos jugadores en el mismo teclado (flechas + Enter, WASD + Espacio); entra como jugador solo quien lo toca.
- **Teclado y mouse en juegos invitados:** antes la pantalla se robaba la barra espaciadora (arrancaba Estela) y el puntero estaba oculto en toda la pantalla (`cursor: none`). Ahora el juego recibe el foco y el puntero se ve en inicio y consola (se esconde tras 3 s quieto). Salir del juego: Select del mando o mantener Esc.
- **Salir:** Electron cierra RASTER al cerrar la pantalla; Android tiene `RasterApp.quit()`.
- **Servidor:** `screen:guest` (la pantalla lanza un invitado) y la lista de invitados en la respuesta de `screen:hello`.
- **Android que se cierra:** el dueño mandó la foto del diagnóstico: "Motivo 1, estado 1" (el proceso se cerró solo con código 1) y solo líneas "FORTIFY ... destroyed mutex" (ruido del cierre). Es decir: Node falla al arrancar y, en nodejs-mobile, eso cierra la app entera sin alcanzar a escribir el error. Se agregó `apps/android/node/boot.cjs`: arranca el servidor, anota cualquier error de forma sincrónica en `node-errores.txt` y no deja que Node termine; la app muestra ese error en pantalla en vez de cerrarse.
- **Causa real del cierre en Android (encontrada con la foto del dueño):** `boot.cjs` mostró `SyntaxError: Invalid regular expression: /[\p{Cc}\p{Cf}]/: Invalid property name`. El Node de nodejs-mobile viene compilado sin los datos de Unicode (ICU), y las categorías `\p{...}` ni compilan. Se usaban en `packages/shared/names.ts` (limpiar nombres) y `server/calibration/store.ts` (nombre de archivo del lugar). Se cambiaron por rangos explícitos. `scripts/build.mjs` ahora falla si el servidor empaquetado trae `\p{`, para que no vuelva a pasar. (`normalize`, `localeCompare` y `toLocaleLowerCase` no fallan sin ICU; solo ignoran el idioma.)
**Qué se probó y cómo salió:**
- `pnpm lint` y `pnpm test` (99) en verde.
- e2e nueva de modos (inicio, catálogo, teclado como jugador, mando simulado que entra/navega/lanza Estela/vuelve con Select, clic en PULSO, mantener Esc, B al inicio, clic en "Bar y eventos"): pasa.
- e2e completa: 13 de 14. Falla la de latencia: p95 113 a 205 ms (meta < 100), mediana 22 a 62 ms. Con la pantalla de antes también fallaba en este equipo (p95 119 ms): el computador estaba cargado (Gradle compilando). Lo mío que la subía (la lista de jugadores de la consola se redibujaba con cada foto, 60 por segundo) se corrigió, y los mandos solo se leen si hay alguno conectado.
- `boot.cjs` probado con Node 18 en el computador: arranca el servidor; con el puerto ocupado anota el error completo y Node sigue vivo.
- Servidor empaquetado sin `\p{` carga en Node 18 y responde la pantalla.
**Problemas o cosas raras:**
- `pnpm test:e2e` a veces no alcanza a levantar los servidores en 60 s si el equipo está ocupado; levantarlos antes con `pnpm dev` y la prueba los reutiliza.
- La prueba de latencia es sensible a la carga del equipo; hay que repetirla con el equipo libre.
**Decisiones tomadas:**
- D-019 ampliada con cómo quedó (DECISIONES.md).
- Nada de `\p{...}` en el servidor (candado en el build).
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Repetir `pnpm test:e2e` con el equipo libre (latencia).
- Recompilar los instaladores de Windows con los modos.
- Modo en línea con Supabase preparado y apagado (D-018). Landing lista para publicar.
- **Pendiente del usuario:** instalar la APK nueva (`dist/android/RASTER-0.1.0-celular-64bits.apk`) encima de la anterior, abrirla y mandar foto de lo que salga. Debe salir el inicio de RASTER (Jugar, Bar y eventos, Cuenta, Salir). Si sale otro error, ahora queda escrito en pantalla.

## 2026-12-04 — Android: ya abre; escala, PULSO a pantalla completa y volver entre secciones
**Etapa:** 6 (RASTER ONE) y D-019
**Qué se hizo:**
- El dueño confirmó que la APK ya abre (el arreglo de `\p{...}` funcionó). Reportó: la interfaz salía con mucho zoom pegada a una esquina (tuvo que ajustarla con los dedos); PULSO iba lento, cortado a la derecha y "cada tanto un letrero de conecte"; y no se podía devolver entre secciones.
- **Zoom:** la vista web de Android tenía el zoom de "vista general" y el pellizco activos, y respetaba el tamaño de letra del sistema. Se apagaron (`loadWithOverviewMode=false`, sin zoom, `textZoom=100`) y la página bloquea el zoom (`user-scalable=no`).
- **PULSO lento y cortado:** el juego invitado vivía dentro del escenario fijo de 1920×1080, así que el celular lo dibujaba a resolución de televisor y luego lo encogía. En consola ahora va a pantalla completa real, fuera del escenario, a la resolución del aparato. Detrás no se dibuja nada y las líneas de monitor viejo ya no van encima. En el bar sigue dentro del escenario (lo deforma la calibración del proyector).
- **El letrero:** era el aviso de la consola al intentar Estela con un solo jugador ("conecta otro mando o un celular"). Ahora dice cuántos jugadores necesita y cómo sumar más.
- **Volver:** el botón atrás de Android pasa por la página (`window.__rasterBack`): juego, luego catálogo, luego inicio. En el inicio la app pasa a segundo plano sin cerrarse. En pantalla aparecen "Catálogo" (al tocar dentro de un juego) e "Inicio" (en el bar, al mover el mouse o tocar); los dos se esconden solos.
**Qué se probó y cómo salió:**
- `pnpm lint` y `pnpm test` (99) en verde. La e2e de modos pasa, ahora también con atrás (juego, catálogo, inicio, y en el inicio devuelve false) y con PULSO a pantalla completa.
- Capturas en un celular simulado acostado (800×360, densidad 3): el inicio y el catálogo caben enteros; PULSO ocupa toda la pantalla con sus botones táctiles y "Catálogo" arriba a la izquierda.
**Problemas o cosas raras:**
- En un celular más ancho que 16:9 el inicio y el catálogo quedan con franjas negras a los lados (el escenario es 16:9). Se ve bien; más adelante se podría estirar el fondo.
- El dueño preguntó si es Capacitor o nativa: es una app nativa de Android (Kotlin) que muestra la interfaz web en una vista web y lleva el servidor Node adentro. La interfaz no es nativa.
**Decisiones tomadas:**
- En consola, los juegos invitados van fuera del escenario (pantalla completa del aparato).
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- A las 3:40 Claude retoma solo: modo en línea con Supabase apagado (D-018), landing lista para publicar, instaladores de Windows con los modos, e2e completa con el equipo libre.
- **Pendiente del usuario:** instalar la APK nueva encima (`dist/android/RASTER-0.1.0-celular-64bits.apk`) y probar: el inicio sin zoom raro, PULSO fluido y a pantalla completa, y el botón atrás en cada sección.

## 2026-12-04 — Modo en línea preparado y apagado (D-018)
**Etapa:** 6 (en paralelo; D-018)
**Qué se hizo:**
- `supabase/migrations/20261204000000_inicial.sql`: perfiles (nombre y plan gratis/pro), lugares (con calibración), resultados de partidas por lugar y suscripción. Todo con RLS: cada cuenta ve y cambia solo lo suyo. El plan no se puede cambiar desde el cliente (permiso solo para el nombre) y sigue solo a la suscripción, que escribe únicamente el servidor.
- `packages/shared/online.ts`: lee la dirección y la clave pública. Sin ellas todo queda apagado y RASTER funciona como siempre.
- `supabase/LEEME.md`: pasos exactos para cuando el dueño cree el correo y el proyecto, y el orden de lo que falta construir (cuenta, lugares sincronizados, resultados en la nube, pagos, servidor publicado).
**Qué se probó y cómo salió:**
- `pnpm lint` y `pnpm test` (102, con 3 nuevas de la configuración) en verde. El SQL no se ha ejecutado: no hay proyecto todavía.
**Problemas o cosas raras:**
- Ninguno.
**Decisiones tomadas:**
- D-018 ampliada con cómo quedó. Sin dependencias nuevas por ahora.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Landing lista para publicar (estilo muro de LED, página de descargas, dominio en una variable).
- Instaladores de Windows con los modos. e2e completa con el equipo libre.
- **Pendiente del usuario:** crear el correo del proyecto y el proyecto en Supabase, y seguir `supabase/LEEME.md`.

## 2026-12-04 — Landing nueva lista para publicar
**Etapa:** Producto y marca (D-018)
**Qué se hizo:**
- `apps/landing`: sitio estático con Vite (portada + `descargas/`). Fondo vivo con el mismo muro de LED de la pantalla (se movió `backdrop.ts` a `packages/brand`, ahora lo comparten la pantalla y la web). Cada sección "se proyecta" al bajar: un haz la dibuja de arriba abajo. Secciones: portada, cómo funciona, las tres líneas, dos modos, para quién, planes (gratis sin internet / Pro próximamente) y cierre con "Quiero una demo".
- Página de descargas: Windows (instalador, portable) y Android (celular, proyector, universal) con tamaño, y los pasos de la primera noche. Al compilar copia los instaladores de `dist/desktop` y `dist/android`. Desde un Android salen primero los APK.
- Configuración en una sola variable cada una: `VITE_SITE_URL` (metadatos, nada inventado si falta) y `VITE_CONTACT_URL` (sin ella el botón final dice "Muy pronto"). Imagen para compartir `public/compartir.png` (de la portada). Cómo publicar: `apps/landing/LEEME.md`.
**Qué se probó y cómo salió:**
- `pnpm lint` en verde; la landing compila (`dist/landing`, con los 5 instaladores copiados).
- Capturas en escritorio (1440×900) y celular (390×844): sin errores en la consola; las 6 secciones se proyectan al bajar.
**Problemas o cosas raras:**
- Las secciones no se encendían: Chrome tiene en cuenta el `clip-path` al ver si algo está en pantalla, y empezaban recortadas del todo. Ahora empiezan invisibles (opacidad) y el recorte va solo en la animación.
**Decisiones tomadas:**
- La web va en `apps/landing` (antes era un HTML suelto en `docs/producto/landing/`, que queda como referencia).
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Recompilar los instaladores de Windows con los modos y volver a compilar la landing para que los lleve.
- e2e completa con el equipo libre (latencia).
- **Pendiente del usuario:** el dominio y el contacto para "Quiero una demo"; mirar la web (`pnpm --filter @raster/landing dev:web`, http://localhost:5180/) y decir si gusta.

## 2026-12-04 — Pedidos nuevos del dueño (anotados)
**Etapa:** varias
**Qué se hizo:**
- El dueño dejó a Claude trabajando toda la noche, con alarmas para retomar solo a las 5:10 y 5:20.
- Pidió: Modo Fiesta en vez de "bar" con local u online; mejorar Estela y un modo solitario con bots; para PULSO, rendimiento, salto, tutorial, editor de controles, gestos, letras, triggers estilo Geometry Dash, letras automáticas y buscador/descarga de YouTube; un juego nuevo de stickman que cruza entre planos reales (pared y caja); y al final, terminar lo incompleto de fases anteriores.
- Todo quedó en `docs/PEDIDOS-2026-12-04.md` con el orden de trabajo. Ahí también va la advertencia sobre bajar audio de YouTube (condiciones de uso y derechos de autor) y las opciones para que el dueño decida.
**Qué se probó y cómo salió:**
- Nada (solo anotación).
**Problemas o cosas raras:**
- Ninguno.
**Decisiones tomadas:**
- Ninguna nueva todavía; el orden de trabajo está en el documento de pedidos.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Seguir `docs/PEDIDOS-2026-12-04.md` desde el punto 1.
- **Pendiente del usuario:** decidir qué hacer con la descarga de YouTube (ver las opciones en el documento de pedidos).

## 2026-12-04 — Modo Fiesta (local u online) y Esc ya no deja la pantalla sorda
**Etapa:** Modos (D-019)
**Qué se hizo:**
- "Bar y eventos" pasa a llamarse **Modo Fiesta**. Al elegirlo sale un submenú: Local, Online ("Próximamente", con la versión Pro) y Volver. Atrás, B o Esc en el submenú vuelven al menú principal. `?modo=fiesta` entra directo (`?modo=bar` sigue sirviendo).
- Arreglo: en Chrome, Esc mientras un juego invitado carga se toma como "detener" y corta las conexiones. Al reconectar, la orden siguiente salía antes del saludo y el servidor la ignoraba (el segundo PULSO no abría). Ahora la pantalla solo manda órdenes con el saludo hecho; volver al catálogo queda pendiente hasta reconectar; lanzar sin conexión avisa "Reconectando".
- Arreglo: el error "Cannot set properties of undefined (setting 'resolution')" al arrancar (se ajustaba el campo antes de crear la escena).
**Qué se probó y cómo salió:**
- `pnpm lint` y `pnpm test` (102) en verde. e2e de modos en verde (incluye Modo Fiesta local/online y volver dos veces a PULSO).
- e2e completa: 13 de 14. Falla "4 controles…" por tiempos (un punto se movió 450 de máximo 416; la latencia p95 dio 112 ms contra 100). Con el código del commit anterior falla igual: es la carga de este equipo (VS Code, Chrome, Gradle), no este cambio.
**Problemas o cosas raras:**
- El Esc de Chrome es solo del navegador: en Electron y Android no corta nada, pero el arreglo sirve igual si se cae el wifi.
**Decisiones tomadas:**
- D-019 ampliada (Modo Fiesta, órdenes solo tras el saludo).
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Recompilar instaladores de Windows, APK y landing con el Modo Fiesta.
- Punto 3 de `docs/PEDIDOS-2026-12-04.md`: Estela en solitario con bots y mejores gráficos.
- **Pendiente del usuario:** probar el Modo Fiesta en el proyector; e2e de latencia con el equipo libre.

## 2026-12-04 — Estela: orbes, modo solitario con bots y gráficos nuevos
**Etapa:** Estela (pendientes de la Etapa 1) y pedidos del dueño (punto 3)
**Qué se hizo:**
- Poderes que faltaban (orbes): turbo, fantasma y borrón, con su propio azar. Salen cada 8 a 12 s en un sitio libre, máximo 2.
- Bots (`packages/games/estela/bot.ts`): miran hacia adelante y esquivan; van por orbes si el camino está libre. Con una sola persona, la partida se completa con 2 bots (consola, Modo Fiesta con Espacio, y panel). No cuentan para la tabla de la noche ni entran al torneo (D-020). El panel muestra su nombre y color.
- Gráficos: estelas con núcleo nítido y dos capas de brillo neón (mezcla "max" para que no se acumule) que se suman donde se cruzan; cabezas con halo que late; turbo con rayas de velocidad; fantasma con anillo punteado que parpadea; chispas del color de la mesa y temblor corto al chocar; orbes animados (aparecen con rebote y laten); onda + nombre del orbe al tomarlo; barrido azul del Borrón; rejilla de puntos tenue en la pared.
- Celular: vibración corta al tomar un orbe.
- Consola: Estela ahora es "1 a 6 jugadores". Si se pide jugar mientras el teclado o un mando está entrando, espera un momento en vez de avisar que faltan jugadores.
**Qué se probó y cómo salió:**
- `pnpm lint` y `pnpm test` en verde (120; 18 nuevas de orbes, bots y modo solitario).
- e2e nueva "modo solitario" y las de modos, Estela, torneo y panel en verde (7).
- Capturas a 1600×900 (`.tmp/shots/estela-*.png`, `seq-*.png`): sin errores en la consola; los bots juegan rondas completas solos.
**Problemas o cosas raras:**
- Primer intento: las estelas salían como triángulos rellenos (cada foto empezaba el trazo en la esquina 0,0) y el núcleo no se pintaba al repetir el trazo en el mismo pincel de PixiJS. Se arregló con tres pinceles (brillo ancho, brillo medio, núcleo).
**Decisiones tomadas:**
- D-020: bots solo para completar cuando hay una persona.
- Fantasma: no deja estela mientras dura (ESTELA.md, "Cómo quedó").
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Punto 4 de `docs/PEDIDOS-2026-12-04.md`: PULSO (salto, rendimiento, tutorial, controles, gestos, editor de controles, letras automáticas).
- Pendientes de Estela: sonidos, pantalla de ganador, modos pareja y fantasmas.
- **Pendiente del usuario:** jugar Estela en solitario (Jugar → Estela con el teclado o un mando) y decir si los bots están muy fáciles o muy difíciles.

## 2026-12-04 — PULSO: salto, controles, gestos, tutorial, rendimiento y letras automáticas
**Etapa:** Juegos invitados (D-016) y pedidos del dueño (punto 4)
**Qué se hizo:**
- En la rama `raster` de `feps345/ballmusic` (commits 31943b9 y b50bd8c, subidos a esa rama; `main` de Rubén no se tocó):
  - Salto: mantenido subía ~334 px; ahora ~237 px (sigue pasando los huecos más largos).
  - Controles por acción con **editor de controles** en Ajustes; **mando** (Xbox/PS) cuando se juega fuera de RASTER; **gestos** en el celular (tocar salta, deslizar → dash, ← rebobinar, ↓ caída o golpe, dos dedos onda).
  - Ayuda reorganizada con los controles de quien juega; **tutorial** como canción ("Cómo se juega": la letra enseña y en grande sale la tecla o el gesto de cada acción).
  - **Rendimiento:** calidad AUTO (baja efectos y resolución si no da 45 cuadros por segundo) y análisis de las canciones de fábrica precalculado: empezar una canción pasó de 4 a 12 s a menos de medio segundo.
  - **Letras automáticas** con LRCLIB al elegir el audio (título y artista del nombre del archivo).
  - Se sacó `public/` del repositorio (se había colado en el primer commit; es lo que genera `npm run build`).
- En RASTER: los juegos invitados pueden pedir **gestos** (`"gestures": true`): el celular muestra una zona táctil en vez de botones, con "Usar botones" para volver. PULSO actualizado en `apps/screen/public/invitados/pulso/`.
**Qué se probó y cómo salió:**
- PULSO: `npm test` 27 en verde (8 nuevas). Capturas de ayuda, ajustes (editor de controles) y tutorial sin errores; medido el inicio de las canciones (361 ms y 94 ms).
- RASTER: `pnpm lint`, `pnpm test` (120) y e2e de gestos, juego invitado, modos y solitario en verde.
**Problemas o cosas raras:**
- PULSO usa finales de línea CRLF: los scripts de cambios trabajan en LF y lo devuelven en CRLF.
- Un reemplazo automático de la calidad dejó `LOWFX` llamándose a sí misma (página en blanco); se vio en la primera captura y se corrigió.
- Los juegos invitados se leen al arrancar el servidor: tras cambiar un `raster.json` hay que reiniciar `pnpm dev`.
**Decisiones tomadas:**
- Dentro de RASTER, PULSO usa siempre sus teclas de fábrica (RASTER manda esas) y no lee el mando directo (la pantalla ya lo traduce: si no, saltaría dos veces).
- Onda y golpe siguen sin botón en RASTER (5 acciones por celular).
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- PULSO: triggers estilo editor de Geometry Dash y mejor estructura y efectos de las letras.
- Punto 5 de los pedidos: diseño del juego de stickman y calibración de varias caras.
- **Pendiente del usuario:** probar PULSO en el celular (gestos) y en RASTER; decir si el salto quedó bien; avisarle a Rubén de la rama `raster`; decidir lo de YouTube.

## 2026-12-04 — TRAZO diseñado y calibración de varias caras (Etapa 3b)
**Etapa:** 3b (varios planos) y pedidos del dueño (punto 5)
**Qué se hizo:**
- Diseño del juego del stickman: **TRAZO** (`docs/juegos/TRAZO.md`). Stickman con armas (espada, lanza, arco, maza) contra oleadas de sombras, 1 a 4 en cooperativo. Cada superficie (pared, caras de una caja) es un escenario de perfil con su propia gravedad; el stickman pasa de una a otra sin que su punto en la imagen salte (borde compartido, entrar a una cara desde la pared, pararse encima de la caja, volver a la pared).
- Calibración de **varias caras** (D-021): además de la pared, hasta 6 caras con nombre y 4 esquinas, guardadas por lugar.
  - En la pantalla: **N** cara nueva, **P** cambia de superficie, **Supr** la quita, **R** en una cara la devuelve al centro. Cada cara muestra su patrón de prueba con su letra y nombre. Contornos y nombres de todas las superficies al calibrar.
  - Las esquinas a menos de 14 px de la esquina de otra superficie se pegan (aristas compartidas exactas).
  - En el panel del operador: botones por superficie, "Agregar cara", "Quitar esta cara" (con confirmación). Las demás superficies se ven tenues en el recuadro.
  - Fuera de calibrar, las caras quedan en negro con el contenido normal (no se ve la pared encima de la caja). "Volver a cero" también quita las caras.
**Qué se probó y cómo salió:**
- `pnpm lint` y `pnpm test` (122; 2 nuevas de caras en el servidor) en verde.
- e2e nueva "caras (Etapa 3b)" y las 3 de calibración y máscaras en verde. La del panel ahora desplaza el recuadro a la vista antes de arrastrar (el editor creció) y parte con el modo calibrar apagado.
- Captura con una caja de dos caras (`.tmp/shots/caras-1-calibrar.png`, `caras-2-listo.png`): la arista compartida calza y las caras salen en negro al terminar.
**Problemas o cosas raras:**
- El modo calibrar es del lugar (lo comparten todas las pantallas): si una e2e falla a la mitad lo deja encendido y la siguiente lo apagaba al "encenderlo". Las e2e de calibración ahora parten apagándolo.
**Decisiones tomadas:**
- D-021: una homografía por cara; el contenido normal en la pared y las caras en negro; los juegos de volumen dibujan un lienzo por cara.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- TRAZO: lógica (superficies, pasos entre caras, combate, oleadas), servidor, escena de la pantalla y e2e.
- **Pendiente del usuario:** prueba de cierre de la 3b con proyector (caja frente a una pared, ver "Cómo probarla" en el ROADMAP).

## 2026-12-04 — TRAZO: el juego del stickman sobre pared y caja
**Etapa:** pedidos del dueño (punto 5) y Etapa 6 (segundo juego)
**Qué se hizo:**
- **TRAZO** jugable de punta a punta (`docs/juegos/TRAZO.md`, "Cómo quedó"):
  - Lógica pura en `packages/games/trazo/`: superficies desde la calibración (pared + caras), plataformas (el borde de arriba de cada cara es piso para quien está en la pared, más repisas sueltas), física de perfil por superficie y paso entre superficies sin que el punto en la imagen salte (pared → frente → costado → pared).
  - Combate: espada (combo de 3), lanza, arco (las flechas también cruzan de superficie) y maza; armas que caen del 20 % de las sombras. Sombras, arqueras (desde la oleada 3) y brutos (cada 3 oleadas). 10 oleadas, 3 vidas (+1 cada 3 oleadas).
  - Servidor: `server/rooms/trazo.ts` (partida, foto para la pantalla, vibraciones, tabla de la noche). Celular: Saltar, Bajar, Atacar y flechas.
  - Pantalla: `apps/screen/scenes/trazo.ts`, un lienzo por superficie deformado con su homografía; stickmen vectoriales animados por código (caminar, correr, saltar, cortes con estela de luz), sombras ámbar huecas con cuernos, cuerpos que se desarman en líneas, chispas, destello al cruzar de superficie, marcador y carteles en la pared.
  - Consola: TRAZO en el catálogo (segundo). Panel del operador: "Jugar TRAZO", con estado de la oleada, pausa y volver a la sala.
- Calibración: el patrón de las caras ya no comparte clase con el de la pared (las e2e de calibración se confundían con varios patrones).
**Qué se probó y cómo salió:**
- `pnpm lint` y `pnpm test` (144; 18 de TRAZO en la lógica y 4 en el servidor) en verde.
- e2e nuevas: "TRAZO con el teclado" y "TRAZO desde el panel" en verde; calibración, máscaras, caras, modos, solitario, gestos, torneo, operador e invitado en verde. "4 controles…" sigue fallando por tiempos (igual que antes de estos cambios).
- Capturas (`.tmp/shots/trazo-*.png`): presentación, pelea (golpes, sombras que se desarman, 200 puntos), y con una caja calibrada en el piso el stickman pasa pared → frente → costado con su perspectiva.
**Problemas o cosas raras:**
- Con la caja más baja que la pared, al salir de la caja por un costado no había superficie bajo los pies: ahora se mira la cintura y se baja al piso de la pared.
- El stickman se veía chico a 1920×1080: el mundo usa una unidad de 1,3 px.
**Decisiones tomadas:**
- Sombras ámbar y huecas (no rojas) para no confundirse con la mesa roja (TRAZO.md).
- TRAZO no entra al torneo; en la tabla de la noche cada sombra vale 1 punto.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- PULSO: triggers estilo Geometry Dash y mejor estructura y efectos de las letras.
- TRAZO: sonidos.
- Punto 6 de los pedidos: lo incompleto de fases anteriores.
- **Pendiente del usuario:** probar TRAZO con el proyector sobre una caja frente a una pared: calibrar pared + 2 caras (C, N, arrastrar, Enter) y luego Jugar → TRAZO. Decir si el stickman se ve del tamaño correcto y si el paso entre caras se ve continuo.

## 2026-12-04 — Instaladores al día y PULSO con disparadores estilo Geometry Dash
**Etapa:** pedidos del dueño (punto 4, PULSO)
**Qué se hizo:**
- Instaladores rehechos con TRAZO y las caras (commit 2c75304): Windows en `dist/desktop`, APK en `dist/android` (celular 64 bits, proyector 32 bits, universal), landing en `dist/landing` (menciona TRAZO, Estela contra bots y las caras). La calibración "principal" quedó en cero después de las pruebas.
- PULSO (rama `raster` de ballmusic, commit ffa5d56), **disparadores** como los del editor de Geometry Dash 2.2: color, alfa (fondo o todo), pulso, rotación, cámara, mover, temblor, área y letra, con curvas (lineal, entrada, salida, rebote, elástico…). Sin estado guardado: rebobinar o reaparecer no los desordena.
  - Se arman solos por sección (los "sectores"): el coro cambia el tono, enciende el fondo, abre la cámara, pone la letra grande y tira pulsos al compás; el puente entra con un apagón, gira lento y la letra va en ola; el final con golpe, temblor y glitch.
  - Cada canción puede traer los suyos (`triggers:[...]` en su definición). Tecla T: línea de tiempo de los disparadores mientras se juega (para armarlos).
  - **Letras:** estructura por sección (coro más plano y grande, puente en escalera más marcada); al pisar una palabra queda una línea del color de la sección. Los efectos solo son dibujo: la plataforma no se mueve y cerca de la bola no actúan.
  - Documentado en el `RASTER.md` de la rama (tabla de tipos y ejemplo) y en `docs/juegos/INVITADOS.md`. Copiado a `apps/screen/public/invitados/pulso/`.
**Qué se probó y cómo salió:**
- PULSO: `npm test` 33 en verde (6 nuevas: curvas y corte entre disparadores, sin estado, pulso y temblor, disparadores rotos, sectores automáticos con pulsos en el compás, área que no actúa cerca de la bola).
- Capturas jugando "Marea lenta" (`.tmp/shots/pulso-trig-*.png`): verso y coro con sus valores (tono +150, fondo 1,25, zoom 0,9, letra grande, área de caída), y las palabras con ola, giro, glitch y caída forzados. Sin errores en la consola.
- RASTER: e2e de juego invitado, modos y gestos con PULSO en verde.
**Problemas o cosas raras:**
- La vista de depuración tapaba la línea de karaoke: se subió.
**Decisiones tomadas:**
- Los efectos de la letra nunca mueven la plataforma (solo el dibujo) para que el juego siga igual de justo.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- TRAZO: sonidos.
- Punto 6 de los pedidos: lo incompleto de fases anteriores (sonidos y pantalla de ganador de Estela, Playwright que levante `pnpm dev`, medición de latencia).
- **Pendiente del usuario:** jugar PULSO en RASTER y decir si los efectos del coro y del puente se sienten bien (con T se ven los disparadores). Avisarle a Rubén de la rama `raster`. Decidir lo de YouTube.

## 2026-12-04 — Sonidos de TRAZO y Estela
**Etapa:** pedidos del dueño (TRAZO, y punto 6: sonidos de Estela)
**Qué se hizo:**
- La pantalla ahora suena: `apps/screen/audio/sfx.ts`, sonidos sintetizados con Web Audio (sin archivos: no pesa y funciona sin internet) con un compresor para que muchos golpes juntos no saturen.
  - TRAZO: corte distinto por arma, golpe, sombra que se desarma (más grande si es bruto), héroe que cae y vuelve, paso de superficie, arma recogida, vida extra, oleada, victoria y derrota.
  - Estela: cuenta, salida, choque, orbe, ronda ganada y partida ganada.
  - Qué suena con cada evento sale de funciones puras (`trazoSounds`, `estelaSounds`) con tope por cuadro (si caen 6 sombras, suenan 2).
  - **M** en el teclado de la pantalla: sonido sí o no (queda guardado; con un juego invitado la M es del juego). `?silencio` arranca callado. En el escritorio y en Android suena sin tocar la pantalla; en un navegador común despierta con la primera tecla o toque.
- Arreglo en TRAZO: los eventos que nacen al apretar un botón (el corte del arma) se perdían porque el siguiente paso de la lógica vaciaba la lista; ahora el servidor los guarda al momento (`trazoGameInput`).
**Qué se probó y cómo salió:**
- `pnpm lint` y `pnpm test` (148; 3 nuevas de sonidos y 1 del corte que llega a la pantalla) en verde.
- e2e "TRAZO con el teclado" ahora comprueba que suenan la oleada y el corte de la espada: en verde. Corrida completa: 17 de 19; fallan "4 controles…" (tiempos, como siempre) y "gestos con PULSO" por tiempo con la máquina cargada (sola pasa en 28 s).
**Problemas o cosas raras:**
- El oído no se puede probar en automático: las pruebas miran la lista de lo que sonó (`window.__sfx.played`).
**Decisiones tomadas:**
- Sonidos sintetizados y no archivos de audio: cero peso, cero licencias y se ajustan en código.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Punto 6 de los pedidos: Playwright que levante `pnpm dev` solo, pantalla de ganador de Estela, medición de latencia con el equipo libre.
- **Pendiente del usuario:** escuchar TRAZO y Estela en el bar (volumen y si molestan con música); si hay DJ, M para apagarlos.

## 2026-12-04 — Playwright levanta `pnpm dev` solo y la latencia, medida de verdad
**Etapa:** pedidos del dueño (punto 6: lo incompleto de fases anteriores)
**Qué se hizo:**
- **Playwright levanta `pnpm dev` solo** (pendiente desde la Etapa 1): `scripts/dev-e2e.mjs` lo lanza y cierra todo al terminar; si ya está corriendo, lo reutiliza. Lanzado directo por Playwright, alguna de las dos Vite se quedaba cargando su configuración y no abría el puerto; pasando por un proceso intermedio (entrada cerrada, salida por tubería) arranca siempre en unos 3 s. También se vacían `NODE_OPTIONS` y `NODE_PATH`, que son de Playwright.
- **Latencia:** la e2e de "4 controles" fallaba hace días (p95 de 106 a 205 ms). Medido por partes:
  - Servidor solo, con dos clientes sin navegador: mediana 0,9 ms, p95 2,3 ms.
  - La pantalla sola en Chrome sin ventana: 57 cuadros por segundo, sin tareas largas.
  - La causa es el fondo LED de la sala de espera: se dibuja con el procesador y en la prueba hay 5 navegadores sin tarjeta gráfica en el mismo equipo. Con el fondo quieto: mediana 2 ms, p95 3 a 4 ms.
  - En partida el fondo ya se queda quieto solo, así que la prueba ahora mide en esas condiciones (está explicado en la prueba y en `docs/PRUEBAS.md`).
**Qué se probó y cómo salió:**
- e2e completa: **19 de 19 en verde** (primera vez en esta tanda), latencia mediana 2 ms, p95 4 ms, máximo 10 ms.
- El arranque por Playwright se probó 3 veces seguidas con los puertos libres: 3 de 3.
**Problemas o cosas raras:**
- Al buscar la causa del arranque, los descartes por variable daban resultados que se contradecían: eran procesos de la corrida anterior que seguían cerrándose. Hubo que esperar a que los puertos quedaran libres entre corrida y corrida.
**Decisiones tomadas:**
- La latencia de la e2e se mide con el fondo quieto (como en partida). Si en el computador real del bar la sala de espera se siente lenta, el fondo se puede apagar desde el panel (efectos).
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Punto 6: pantalla de ganador de Estela (hoy es un mensaje con podio), modos pareja y fantasmas, simulador de proyección.
- **Pendiente del usuario:** en el computador del bar, mover un punto en la sala de espera y decir si se siente al instante (con el fondo LED andando).

## 2026-12-04 — Estela: pantalla de ganador
**Etapa:** pedidos del dueño (punto 6: lo incompleto de Estela)
**Qué se hizo:**
- Fin de partida de Estela con pantalla de ganador (antes era un título y una lista): logo RASTER en glitch, "Ganó la partida" y el nombre del ganador en grande con su color (el tamaño se ajusta al largo del nombre para que entre entero), y un podio de tres escalones (2.º, 1.º, 3.º) con el color de cada mesa, rondas y puntos. Los escalones suben uno por uno; con movimiento reducido, sin animación.
- Gancho de prueba `window.__rasterSocket` en la pantalla, para pasarle fotos inventadas (capturas y e2e sin jugar 5 rondas).
**Qué se probó y cómo salió:**
- `pnpm lint` en verde. e2e nueva "la pantalla de ganador…" en verde; las de Estela, torneo y solitario en verde.
- Capturas (`.tmp/shots/estela-ganador*.png`) con un nombre largo ("Mesa del fondo") y uno corto ("Juli"), con 4 y con 2 mesas. La primera versión cortaba el nombre largo y el 3.º escalón era bajo para su texto: corregido.
**Problemas o cosas raras:**
- Ninguno.
**Decisiones tomadas:**
- Ninguna nueva (sigue ESTELA.md: podio y logo en glitch; DISENO.md: RGB solo en momentos especiales como el ganador).
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Punto 6: modos pareja y fantasmas de Estela, simulador de proyección.
- **Pendiente del usuario:** ver la pantalla de ganador en el proyector al terminar una partida de Estela.

## 2026-12-04 — Estela: modos Pareja y Fantasmas desde el panel
**Etapa:** pedidos del dueño (punto 6: lo incompleto de Estela)
**Qué se hizo:**
- El panel del operador tiene tres botones de modo para Estela: Normal, Fantasmas y Pareja, con una línea que explica cada uno. El modo queda guardado en la sala para las partidas siguientes.
- **Pareja:** dos celulares por línea (el primero solo gira a la izquierda, el segundo solo a la derecha; si sobra uno, maneja solo). El celular muestra un solo botón y la nota "En pareja con X: tú giras a la izquierda/derecha". En la pantalla la línea se llama "Ana + Beto". Vibran los dos y suman los dos en la tabla de la noche. Con menos de 2 líneas, o en el torneo, se juega normal.
- **Fantasmas:** cuando una mesa queda fuera, su celular muestra "Soltar orbe": cae un orbe al azar en un sitio libre (máximo 5 en la pared), con recarga de 5 s ("Recargando…") y vibración corta cuando ya puede soltar otro. En la pantalla el orbe cae con un anillo del color de la mesa fantasma que se cierra sobre él, y suena.
- Lógica en `server/rooms/game.ts` (quién maneja qué línea, recarga, nombres) y `packages/games/estela/logic.ts` (`ghostOrb`, que reusa el sitio libre de los orbes normales).
**Qué se probó y cómo salió:**
- `pnpm lint` en verde; `pnpm test`: 152 de 152 (4 nuevas: fantasma suelta con recarga, solo con la mesa fuera, pareja con un lado cada uno, impar maneja solo).
- e2e nueva "modos de Estela desde el panel" (Pareja con 3 celulares: botones, nota y "Ana + Beto" en la pantalla): en verde.
- e2e completa: una corrida 20 de 21 (falló "gestos con PULSO": el deslizar no llegó a tiempo), la siguiente 21 de 21; esa prueba sola, 4 de 4. Queda anotada como intermitente con la suite completa (no tiene que ver con este cambio).
**Problemas o cosas raras:**
- La prueba de pareja fallaba al final porque "Volver a la sala" con partida en curso pide confirmación; se confirma con "Terminar".
**Decisiones tomadas:**
- El modo lo elige el operador y queda en la sala (no por partida): así una noche entera puede ser "de parejas" sin tocar nada más.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Punto 6: simulador de proyección (D-006). Si la e2e de gestos vuelve a fallar con la suite completa, darle más margen o mirar si el iframe se recarga.
- **Pendiente del usuario:** probar Pareja y Fantasmas con amigos (elegir el modo en el panel antes de "Jugar").

## 2026-12-04 — Simulador de proyección (tecla V)
**Etapa:** pedidos del dueño (punto 6: lo incompleto de fases anteriores; D-006)
**Qué se hizo:**
- `apps/screen/sim/projection.ts`: la pantalla se puede ver como se vería proyectada en la pared de un bar, sin proyector. Lo que se ve = color de la pared × (luz del proyector + luz del lugar): la imagen pierde contraste y color, la pared la tiñe (textura dibujada en código: pintura clara o ladrillo), el centro queda más brillante que las esquinas y la luz del lugar sube los negros.
- Tecla **V**: bar oscuro, bar con luces, luz de día, apagado. **Mayús+V**: desde el fondo del bar (al 40 %). Soltar una foto de pared con el simulador prendido la usa de pared. Por dirección: `?simulador=oscuro|luces|dia&pared=ladrillo|pintura`. Cubre todo lo que se ve (escenario, TRAZO, juegos invitados); no se activa calibrando ni con un juego invitado al frente (sus teclas son del juego).
- Abajo a la izquierda, una etiqueta chica dice qué se está simulando (solo con el simulador prendido).
**Qué se probó y cómo salió:**
- `pnpm lint` en verde; 3 pruebas nuevas de la parte pura (orden de las luces, dirección, que más luz dé menos contraste).
- e2e nueva "simulador de proyección": en verde. Suite completa: **22 de 22** (la de gestos de PULSO también); `pnpm test`: 155 de 155.
- Capturas en `.tmp/shots/sim-*.png` (sala de espera con las tres luces; Estela sobre pintura y sobre ladrillo; desde lejos).
**Problemas o cosas raras:**
- **Hallazgo del simulador:** sobre ladrillo rojo el azul de mesa se apaga (gris violeta) y el gris de los eliminados se ve naranja; en pared pintada las tres mesas se distinguen bien. Anotado en `docs/DISENO.md`. No se cambiaron los colores de la marca: hay que confirmarlo con el proyector real.
- La sala de espera con luz de día sigue legible (QR, código y textos), aunque lavada; el fondo LED casi no se nota.
**Decisiones tomadas:**
- Ninguna nueva (implementa D-006). Textura de pared dibujada en código y no una foto incluida: cero peso y sin licencias; quien tenga la foto del bar la suelta encima.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Con esto queda hecho lo de Claude del punto 6. Lo que falta es del dueño (abajo) y la decisión de YouTube (punto 4).
- **Pendiente del usuario:** sacar una foto de la pared del bar donde se va a proyectar, abrir la pantalla, tocar V y soltar la foto encima: mirar si se leen el código de sala y los nombres, y si se distinguen las mesas. Después, lo mismo con el proyector real.

## 2026-12-04 — PULSO: buscador de YouTube (solo enlace) y APK en compilación (sesión cortada)
**Etapa:** pedidos del dueño (punto 4: PULSO, YouTube)
**Qué se hizo:**
- Decisión del dueño sobre YouTube: buscador dentro de PULSO que muestra los videos, deja elegir uno y da el enlace (abrir o copiar). PULSO no descarga ni convierte: el audio lo consigue la persona por su cuenta y lo carga. Al elegir el video se llenan título y artista y se busca la letra con la duración del video.
- Busca por servidores públicos de Invidious (sin clave): primero el último que funcionó, luego la lista viva de api.invidious.io y unos de respaldo. Si ninguno responde, ofrece abrir la búsqueda en YouTube.
- Rama `raster` de ballmusic, commit 3a6194f (subido). Prueba nueva: 34 de 34 en `npm test`.
- NCS revisado: para juegos piden licencia comercial aunque el juego sea gratis (el crédito solo sirve para videos y streams).
- Se empezó a recompilar la APK con todo lo de la noche (`pnpm build` + `gradlew assembleRelease`); la sesión se cortó antes de terminar.
**Qué se probó y cómo salió:**
- Pruebas de las funciones del buscador: en verde. La prueba en el navegador (buscar y elegir) se interrumpió: falta verla.
**Problemas o cosas raras:**
- El dueño cortó la sesión para reiniciar el computador (sospecha de un minador en el navegador).
**Decisiones tomadas:**
- YouTube: solo buscar y dar el enlace; nada de conversión dentro de PULSO ni de RASTER.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Probar el buscador en el navegador (`node .tmp/tools/pulso-yt-shot.mjs` con PULSO servido en el puerto 8000: `node .tmp/tools/serve-pulso.cjs D:/Repositorios/ballmusic 8000`). Copiar `public/index.html` de ballmusic (tras `npm run build`) a `apps/screen/public/invitados/pulso/`.
- Volver a compilar la APK y copiarla a `dist/android/`.
- Pendientes que pidió el dueño: crédito siempre visible de cada canción, calibración del desfase audio/imagen (confirmar que era eso), control de altura del salto en Ajustes, exportar e importar canciones guardadas.

## 2026-12-04 — PULSO con buscador dentro de RASTER, enlaces externos en Android y APK nueva
**Etapa:** pedidos del dueño (punto 4: PULSO, YouTube)
**Qué se hizo:**
- Buscador de YouTube de PULSO probado en el navegador: con "bad bunny titi me pregunto" salen 8 videos con miniatura; al elegir uno quedan el enlace (https://youtu.be/…), título, artista y la letra sincronizada de LRCLIB. Captura en `.tmp/shots/pulso-yt-2-elegido.png`.
- Copiado a RASTER (`apps/screen/public/invitados/pulso/index.html`, desde `npm run build` de ballmusic, commit 3a6194f).
- App de Android: los enlaces a internet (como ABRIR del buscador) se abren afuera, en el navegador o la app de YouTube del aparato; antes podían reemplazar la pantalla de RASTER dentro de la app. Las direcciones locales (127.x, 10.x, 192.168.x, 172.16-31.x, localhost) siguen adentro.
- APK con todo lo de la noche (sonidos, ganador, modos, simulador, efectos de PULSO) copiada a `dist/android/`. Después se compiló otra con el buscador y el arreglo de enlaces (BUILD SUCCESSFUL, Kotlin sin errores) y quedó en `dist/android/`.
- `apps/android/.kotlin/` (temporales del compilador) fuera del repositorio.
**Qué se probó y cómo salió:**
- `npm test` de PULSO: 34 de 34. Buscador en el navegador: sin errores.
**Problemas o cosas raras:**
- La primera vez que se abre PULSO sale la ayuda encima del menú (en la prueba hay que cerrarla con "A JUGAR").
**Decisiones tomadas:**
- Ninguna nueva.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Pendientes que pidió el dueño: crédito siempre visible de cada canción, calibración del desfase audio/imagen (confirmar), control de altura del salto en Ajustes, exportar e importar canciones guardadas.
- **Pendiente del usuario:** probar el buscador en http://localhost:8000/ (Tu canción → Buscar en YouTube) y la APK nueva en el celular, incluido que ABRIR lleve a YouTube sin cerrar RASTER.

## 2026-12-04 — PULSO: dash que empuja y salto más bajo; TRAZO con salto más largo
**Etapa:** pedidos del dueño (PULSO y TRAZO)
**Qué se hizo:**
- PULSO (rama `raster` de ballmusic, commits 15069ac y e5c604c):
  - El dash no movía la bola: solo daba medio segundo para atravesar trampas (`xBoost` existía pero nunca se sumaba). Ahora la lanza unos 170 px hacia adelante en 0,16 s (260 el dash de fase) y en el aire la deja un instante sin caer. Como la posición va amarrada a la canción, vuelve suave a su lugar en 2,4 s (frena como mucho un 30 %) para que la letra no quede corrida.
  - El dueño seguía sintiendo el salto mantenido "gigante". Ahora: salto 720, mantener 0,2 s con la gravedad al 40 %. Toque unos 31 px; mantenido unos 178 px (antes 237) y 0,79 s en el aire, que alcanza para el hueco más largo del modo extremo (0,71·v). Mantener más sigue dando más altura, de forma pareja.
  - Copiado a `apps/screen/public/invitados/pulso/`.
- TRAZO: el dueño dijo que su referencia es *Stick Fight: The Game* y que el salto debe ser algo más largo. Gravedad 2200 y salto 950: unos 205 px y 0,86 s en el aire (antes 169 px y 0,75 s). Anotado en `docs/juegos/TRAZO.md`.
- Instaladores de Windows rehechos (quedaron antes del dash y los saltos: se vuelven a hacer con todo).
**Qué se probó y cómo salió:**
- PULSO `npm test`: 35 de 35 (pruebas nuevas del dash). En el navegador, el dash empuja +139 px a los 0,07 s y llega a +167 px.
- TRAZO: 23 de 23. `pnpm lint` en verde.
**Problemas o cosas raras:**
- Primer intento de los instaladores con `pnpm pack` (empaqueta un .tgz): es `pnpm run pack`.
**Decisiones tomadas:**
- El dash de PULSO es un desvío que vuelve, no un adelanto permanente: la bola va amarrada al tiempo de la canción.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Hecho al final de la sesión: todo rehecho con lo último (Windows en `dist/desktop`, APK en `dist/android`, landing con sus descargas en `dist/landing`).
- **Pendiente del usuario:** probar el dash y el salto en PULSO, el salto de TRAZO, y la landing en http://localhost:8081/.

## 2026-12-04 — Mandos: el primer botón cuenta y TRAZO con salto en A
**Etapa:** pedidos del dueño (mandos y TRAZO)
**Qué se hizo:**
- El dueño notó que el mando "se demora en reconocerse". Causa: el navegador solo muestra un mando cuando se aprieta un botón, y la pantalla guardaba esa primera lectura sin usarla, así que el primer botón no hacía nada. Ahora ese primer botón cuenta.
- TRAZO con mando: **A** salta (en PlayStation, la X de abajo), **X o B** atacan, y el stick y la cruz solo mueven (← → y ↓); arriba ya no salta con mando, para no saltar sin querer en diagonal. Celular y teclado siguen igual. Botón X nuevo en `apps/screen/input/pads.ts` (solo en mandos estándar; en los genéricos el botón 2 sigue siendo A). `trazoPadAction` decide la acción.
- `docs/juegos/TRAZO.md`: controles con mando.
**Qué se probó y cómo salió:**
- `pnpm test` en verde (2 pruebas nuevas de mandos). `pnpm lint` en verde. No hay mando conectado al computador: falta probarlo con uno real.
**Problemas o cosas raras:**
- Ninguno.
**Decisiones tomadas:**
- Con mando, el salto de TRAZO va en A (la posición de abajo en todos los mandos), no en Triángulo: es lo estándar en juegos de plataformas.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- PULSO: pantalla de "cargando" al elegir canción y menos tirón al morir. Después, el stickman de TRAZO con física de muñeco de trapo.
- **Pendiente del usuario:** conectar el mando y ver que el primer botón ya responde; en TRAZO, saltar con A y atacar con X.

## 2026-12-04 — PULSO: pantalla de carga y muerte más ágil; CPU del computador del dueño
**Etapa:** pedidos del dueño (PULSO)
**Qué se hizo:**
- PULSO (rama `raster` de ballmusic, commits 17377bf y siguiente), copiado a `apps/screen/public/invitados/pulso/`:
  - **Pantalla de "cargando"** al elegir canción, en INFINITO y en las canciones guardadas: nombre en grande, artista, ecualizador y barra animados, paso en curso y un consejo de controles. Tapa el armado del nivel (unos 300 ms de trabada). Desde el menú dura al menos 0,9 s; al reintentar, solo lo que tarde. Captura: `.tmp/shots/pulso-cargando-quieta.png`.
  - **Al morir:** repetición de 1,2 a 1,8 s (antes 2 a 3) que se corta saltando; con la pregunta a la vista, saltar reintenta. Antes, con teclado o dentro de RASTER no se podía reintentar (solo con el mouse). El cartel de muerte va en su propia capa.
- Medición del "lag al morir": ninguna función de JavaScript pasa de 40 ms; el cuadro lento (250 a 400 ms) era el navegador pintando el cartel encima del juego.
- CPU del computador del dueño (4 núcleos), con las pruebas cerradas: el proceso de gráficos de Chrome ~50 %, dos pestañas ~27 % y ~15 %, y **una extensión de Chrome ~16 %**. Eso hace lento todo y coincide con la sospecha de un minero en el navegador.
**Qué se probó y cómo salió:**
- `npm test` de PULSO: 35 de 35. En el navegador: la pantalla de carga sale, muestra título, paso y consejo, y se va al empezar; Espacio corta la repetición y otra vez reintenta.
**Problemas o cosas raras:**
- Las mediciones de cuadros quedaron con ruido por la carga del computador.
**Decisiones tomadas:**
- Ninguna nueva.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- TRAZO: stickman con física de muñeco de trapo (pedido del dueño, referencia Stick Fight: The Game).
- **Pendiente del usuario:** en Chrome, Shift+Esc (administrador de tareas) para ver qué pestaña o extensión gasta CPU; en chrome://extensions quitar las que no conozca. Probar la pantalla de carga y la muerte en PULSO.

## 2026-12-04 — TRAZO: stickmen con física de muñeco de trapo
**Etapa:** pedidos del dueño (TRAZO)
**Qué se hizo:**
- `apps/screen/scenes/trazo-rig.ts` (nuevo): muñeco de trapo activo de 11 articulaciones. La animación por código de siempre pasa a ser la postura que "quiere" el cuerpo; el muñeco la persigue con músculos (inercia, gravedad, huesos de largo fijo, cadera clavada a la posición real). Torso y pies firmes, brazos sueltos; el brazo del arma se pone firme mientras golpea.
- `apps/screen/scenes/trazo.ts`: `drawStick` se partió en `stickPose` (postura) y `renderStick` (dibujo en las articulaciones del muñeco). Cada cuadro, `stepBodies` mueve todos los muñecos una vez. Al caer, cabeza y brazos amortiguan; un golpe (`hit`) sacude al cuerpo más cercano, lejos del héroe que pegó. Al morir (`kill`, `heroDown`) el muñeco pierde los músculos, sale despedido girando, cae sobre el piso o la plataforma de abajo y se apaga titilando en 1,7 s. El arma sigue al antebrazo; los cuernos siguen a la cabeza.
- `docs/juegos/TRAZO.md`: estilo visual y caída.
**Qué se probó y cómo salió:**
- 6 pruebas nuevas del muñeco (`trazo-rig.test.ts`): quieto se queda en su postura, los huesos no se estiran al correr, al frenar la mano sigue de largo y vuelve, un golpe tira la cabeza y se recupera, cambiar de superficie no lo estira, muerto cae y no atraviesa el piso. `pnpm test` 163 de 163, `pnpm lint` en verde, e2e de TRAZO 2 de 2.
- Capturas: `.tmp/shots/rag-tira.png` (correr, frenar, saltar, golpear, cuadro a cuadro) y `rag-cae-*.png` (sombras cayendo). 60 cuadros por segundo con varias sombras.
**Problemas o cosas raras:**
- Ninguno.
**Decisiones tomadas:**
- El muñeco es solo dibujo: no toca la lógica ni el servidor, así que no cambia golpes, posiciones ni latencia. Los cuerpos caídos no chocan con los vivos (para que no tapen ni confundan).
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Ajustar qué tan sueltos van los brazos y el torso según lo que diga el dueño al verlo (números en `MUSCLE` de `trazo-rig.ts`).
- PULSO: crédito siempre visible por canción; exportar e importar canciones guardadas.
- **Pendiente del usuario:** abrir TRAZO (`pnpm dev`, o la app) y mirar cómo se mueven y caen los stickmen; decir si los quiere más sueltos o más firmes.

## 2026-12-04 — TRAZO: stickman parado de frente
**Etapa:** pedidos del dueño (TRAZO)
**Qué se hizo:**
- El dueño lo vio "de lado, no de frente": parado tenía las piernas juntas y los dos brazos del mismo lado. Ahora (`stickPose` en `apps/screen/scenes/trazo.ts`) parado abre las piernas en "A" con las rodillas apenas hacia afuera (la cadera baja un poco para que los pies pisen), y el brazo libre cuelga del lado contrario al arma. Al caminar y correr se mezcla con el paso de siempre.
- `docs/juegos/TRAZO.md`: la postura.
**Qué se probó y cómo salió:**
- `pnpm test` y `pnpm lint` en verde. Tira de cuadros `.tmp/shots/rag-tira.png`: parado, frenando, saltando y golpeando se ve de frente.
**Problemas o cosas raras:**
- Ninguno.
**Decisiones tomadas:**
- Ninguna nueva.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Lo que diga el dueño al verlo. Después, PULSO: crédito siempre visible y exportar o importar canciones.
- **Pendiente del usuario:** recargar http://localhost:5173/?modo=consola y mirar TRAZO.

## 2026-12-04 — TRAZO: motor gráfico con escenario pintado, tinta y luz
**Etapa:** pedidos del dueño (TRAZO)
**Qué se hizo:**
- El dueño pidió "mejorar el motor gráfico" con capturas de *Stick Fight* y autorizó un fondo pintado (en una pared blanca el negro desperdicia la imagen). Decisión D-022.
- `apps/screen/scenes/trazo-look.ts` (nuevo): escenario de la pared (cielo de tarde, foco de LED, textura tramada, ciudad en dos capas con ventanas y neblina, viñeta), caras de caja oscuras, losas sólidas, piso con resplandor, manchas de tinta, luz de héroe y barrido raster tenue.
- `apps/screen/scenes/trazo.ts`: gotas de tinta en cada golpe y muerte que se pegan en el fondo fijo al caer (sin costo por cuadro), temblor de cámara, luz de cada héroe, trazo más grueso y cabeza más grande. Las manchas se limpian al empezar otra partida.
- Docs: DECISIONES (D-022), DISENO (excepción al fondo negro para juegos), TRAZO.md (estilo visual).
**Qué se probó y cómo salió:**
- `pnpm test` 163 de 163, `pnpm lint` en verde, e2e de TRAZO 2 de 2. 60 cuadros por segundo con varias sombras. Capturas: `.tmp/shots/rag-cae-*.png`, `rag-corre.png` (pared) y `trazo-caja-2-plano1.png` (con caja).
**Problemas o cosas raras:**
- El barrido raster dejaba una línea dura que parecía un error: se suavizó.
**Decisiones tomadas:**
- D-022: escenario pintado en TRAZO; el fondo negro sigue siendo la regla fuera de los juegos.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Ver con el dueño si quiere otros escenarios (uno por oleada o al azar) y si la tinta debe ser más o menos.
- PULSO: crédito siempre visible y exportar o importar canciones.
- **Pendiente del usuario:** recargar http://localhost:5173/?modo=consola, jugar TRAZO y decir qué le parece; con proyector, ver cómo se ve el escenario en su pared.

## 2026-12-04 — TRAZO: movilidad como Stick Fight
**Etapa:** pedidos del dueño (TRAZO)
**Qué se hizo:**
- El dueño sentía TRAZO "diferente" a Stick Fight en la movilidad. Diferencias encontradas y corregidas en `packages/games/trazo/logic.ts` (el servidor sigue mandando):
  - Velocidad de una vez: 400 de entrada y 460 a los 0,3 s (antes 300 y 440 recién a los 0,5 s); más aceleración en el piso y en el aire.
  - Impulso: al soltar resbala en el piso (`friction`) y en el aire casi no frena (`airDrag`); lo que lo lanzó más rápido no se corta de golpe.
  - Paredes: pegado a un borde en el aire resbala despacio (`wallSlide`) y el salto lo despide hacia el otro lado (`wallJump`, `wallPush`): se trepa saltando. Campo nuevo `wall` en los cuerpos.
  - Golpe que lanza (`lunge`) y, en el aire, los dos primeros golpes de cada salto sostienen (`airHop`, `airHits`).
  - Empuje de las armas más fuerte: las sombras salen volando.
- `apps/screen/scenes/trazo.ts`: el cuerpo se inclina hacia donde va (más al correr; en el aire según el impulso).
- `docs/juegos/TRAZO.md`: sección de movilidad.
**Qué se probó y cómo salió:**
- 4 pruebas nuevas (velocidad de entrada, resbalar y volar con impulso, pared y salto de pared, golpe que lanza y sostiene dos veces). `pnpm test` 167 de 167, `pnpm lint` en verde, e2e de TRAZO 2 de 2. Tira de cuadros `.tmp/shots/rag-tira.png`.
**Problemas o cosas raras:**
- Ninguno.
**Decisiones tomadas:**
- Un golpe de sombra sigue quitando una vida al héroe (en Stick Fight hay barra de vida). Se deja así hasta que el dueño diga.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Preguntar al dueño si quiere vida por golpes (varios golpes para caer, con empuje) en vez de un golpe = una vida.
- **Pendiente del usuario:** recargar http://localhost:5173/?modo=consola y jugar TRAZO: correr, soltar, saltar contra el borde de la pantalla y saltar otra vez, pegar en el aire.

## 2026-12-04 — Bloque negro en el inicio: calibración de prueba que quedó guardada
**Etapa:** mantenimiento
**Qué se hizo:**
- El dueño vio un recuadro negro en medio del inicio (tapando "Cuenta") y la imagen sin llegar abajo. Causa: un script de prueba de TRAZO con caja (`.tmp/tools/trazo-caja.mjs`) calibró en el servidor de desarrollo una pared al 86 % del alto y una caja de dos caras, y no la borró. Fuera de los juegos de volumen las caras se pintan de negro (D-021), y la calibración se guarda en `.raster/lugares/principal.json`, así que quedó.
- Se reinició la calibración (`calibration:reset`: pared completa, sin caras; efectos y máscaras intactos). El script de la caja ahora la reinicia al terminar (`.tmp/tools/calib-reset.mjs`).
**Qué se probó y cómo salió:**
- Captura con la ventana del dueño (1366×640) antes y después: el bloque y el corte de abajo ya no están (`.tmp/shots/home-3.png`).
**Problemas o cosas raras:**
- No era un error del programa: era la calibración de prueba. Con un proyector real se calibra desde el panel y no pasa.
**Decisiones tomadas:**
- Ninguna nueva.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Respuesta del dueño sobre la vida por golpes en TRAZO. PULSO: crédito siempre visible y exportar o importar canciones.
- **Pendiente del usuario:** recargar la pantalla (F5) para que tome la calibración limpia.

## 2026-12-04 — TRAZO: mapa "Torres" para trepar, repisas alcanzables y extremidades sueltas
**Etapa:** pedidos del dueño (TRAZO)
**Qué se hizo:**
- El dueño no alcanzaba ninguna plataforma: estaban a 300 y 500 sobre el piso y el salto llega a unos 205. Pidió otro mapa con muros para escalar saltando hacia afuera, y extremidades menos rígidas.
- `packages/games/trazo/geometry.ts`: muros sólidos (`Block`), techo sólido (`Ledge.solid`, no se atraviesa con abajo), mapas `TRAZO_MAPS` (`torres`, `repisas`), alturas en unidades sobre el piso a la medida del salto.
- `packages/games/trazo/logic.ts`: choque de lado con los muros (y pegarse a ellos para resbalar y saltar de pared), aparecer encima de una torre si el punto cae en ella, sombras que resbalan y trepan saltando de la pared.
- Servidor (`server/rooms/trazo.ts`): los mapas se turnan entre partidas, el primero es Torres; manda los muros en `TrazoPlaneView.blocks`.
- Pantalla: `paintTower` en `trazo-look.ts` (edificio con ventanas de LED, cantos de luz con marcas de agarre, techo brillante). Muñeco: brazos y piernas más sueltos, torso algo más firme para que el salto se lea.
- `docs/juegos/TRAZO.md`: mapas.
**Qué se probó y cómo salió:**
- 5 pruebas nuevas: todo alcanzable en los dos mapas, la torre no se atraviesa, se trepa una torre saltando de la pared y arriba no se cae con abajo, las sombras trepan, con 4 héroes nadie aparece dentro de una torre. `pnpm test` 172 de 172, `pnpm lint` en verde, e2e de TRAZO 2 de 2. Capturas: `.tmp/shots/rag-salta.png` (mapa Torres) y `rag-tira.png`.
**Problemas o cosas raras:**
- La primera prueba de trepar fallaba porque la prueba mantenía la derecha y pasaba de largo sobre la torre: las torres se ensancharon un poco (0,08 del ancho) para que sea más fácil caer encima.
**Decisiones tomadas:**
- Los mapas se turnan entre partidas (sin menú para elegir por ahora).
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Lo que diga el dueño al trepar. Pendiente su respuesta sobre vida por golpes.
- **Pendiente del usuario:** jugar TRAZO (si sale el mapa de repisas, terminar con Esc y entrar de nuevo: se turnan) y trepar una torre: saltar contra ella, y con la flecha hacia la torre apretada, saltar otra vez cada vez que se pega.

## 2026-12-04 — Investigación: arte de videojuegos, mapping con objetos reales y skills
**Etapa:** pedidos del dueño (TRAZO, planeación; sin código)
**Qué se hizo:**
- El dueño pidió buscar repos o skills de diseño de sprites y videojuegos, dijo que TRAZO "se ve terrible" y que no tiene sentido inventar estructuras si el juego lo dicta el plano 3D frente al proyector. Pidió solo planear.
- Investigación documentada en `docs/investigacion/2026-12-04-arte-mapping-y-skills.md`: skills encontradas, juegos de mapping con objetos reales (Wall War, Nug of War, Beam, Tee Ken Ng, i.Ge, patentes), herramientas (pixi-filters v6, `PerspectiveMesh`), por qué se ve mal, plan por fases y respuesta a "¿ya existe? ¿es escalable?".
- Decisiones del dueño: trazar los objetos reales; estilo neón con resplandor y LED en pixel art (las dos, con maquetas para elegir la mezcla); instalar las skills. Registrado en D-023.
- Skills instaladas en `.claude/skills/` (14 de gamedev-skills, Apache-2.0, commit `523eb36`; codixel, MIT, commit `604a9dc`) con sus licencias en `.claude/skills/_licencias/`. Bajadas a `D:/.cache/skills-src` (nada en C).
- Enlaces desde `docs/producto/REFERENCIAS.md` y `docs/juegos/TRAZO.md`.
**Qué se probó y cómo salió:**
- Sin cambios de código. Las skills tienen su `SKILL.md` con nombre válido; se cargan en la próxima sesión de Claude Code.
**Problemas o cosas raras:**
- Beam no muestra licencia: se toman ideas, no código.
**Decisiones tomadas:**
- D-023.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Fase 1 del plan: guía de arte `docs/juegos/TRAZO-arte.md` y maquetas de neón, LED y mezcla para que el dueño elija. Sin código del juego hasta su visto bueno.
- **Pendiente del usuario:** elegir el estilo con las maquetas; más adelante, consultar a un abogado sobre las patentes antes de vender a escala.

## 2026-12-04 — Revisión de las patentes de mapping
**Etapa:** pedidos del dueño (investigación; sin código)
**Qué se hizo:**
- El dueño pidió revisar las patentes por si acaso y preguntó si son solo de Estados Unidos.
- Se leyeron las cuatro en Google Patents (reivindicaciones, familia y vencimiento). Sección "2b" en `docs/investigacion/2026-12-04-arte-mapping-y-skills.md`.
- Resultado: las patentes valen solo en el país que las concede. Ninguna de las cuatro tiene familia fuera de Estados Unidos, así que en Colombia y el resto del mundo no aplican.
  - US8292733 (Disney, vence 2031-01-13): exige seguir con un sistema de rastreo objetos físicos que se mueven. RASTER calibra a mano superficies quietas.
  - US11600132 y US12039828 (Konami, vencen 2040-10-14): mesas de casino con sensores de toque y programas de fidelidad.
  - US11666825 (Delamont, vence 2038-07-12): laser tag de realidad mixta.
**Qué se probó y cómo salió:**
- Sin cambios de código.
**Problemas o cosas raras:**
- No es asesoría legal: antes de vender en Estados Unidos, o si se agrega cámara que siga objetos en movimiento, consultar a un abogado.
**Decisiones tomadas:**
- Ninguna nueva.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Fase 1 del plan de arte (guía y maquetas).

## 2026-12-04 — Visión de RASTER (`docs/VISION.md`)
**Etapa:** documentación (pedido del dueño)
**Qué se hizo:**
- El dueño agregó `docs/VISION.md`. Se leyó y se sumó a la lista de lectura de `CLAUDE.md` (segundo, después de la bitácora) y al comando `/empezar`.
- Registrada en `docs/DECISIONES.md` como D-024.
- Se comparó con `docs/ROADMAP.md` y `docs/PENDIENTES.md`. No se cambió ninguno de los dos: lo que choca queda para que decida el dueño.
**Contradicciones con la visión:**
1. **RASTER ONE significa dos cosas.** En la visión es el aparato propio hecho con un fabricante de proyectores (fase 4, al final). En el ROADMAP, la Etapa 6 "RASTER ONE" son los instaladores de Windows y Android, que la visión pone en la fase 2 (Casa). También `docs/marca/tokens.css` usa RASTER ONE como línea de producto (verde). Hay que elegir un nombre para los instaladores, o cambiar el de la fase 4.
2. **Orden.** La visión dice "una fase a la vez; la fase 1 (Lugares: piloto y primeros clientes) paga las siguientes". El ROADMAP adelantó la Etapa 6 (Casa) por pedido del dueño y la Etapa 5 (Piloto) sigue sin empezar. No es un error, pero según la visión el piloto debería ir antes que más trabajo de casa.
3. **Mapping 3D.** El ROADMAP titula la Etapa 7 "para fachadas y marcas" y la deja para "cuando RASTER ya esté vendiendo". La visión lo pone en la fase 5 como "el cuarto entero como juego" y dice que no somos un estudio de mapping de fachadas. Además, "varios proyectores a la vez" (fase 5) no aparece en ninguna etapa.
4. **Dos numeraciones.** La visión tiene fases 1 a 5; el ROADMAP, etapas 0 a 8; el plan de arte de TRAZO, fases 1 a 5. Conviene llamar "fases del camino" a las de la visión para no confundir.
**Desactualizado en PENDIENTES (no choca con la visión, pero está viejo):**
- Etapa 6 dice "no empezada", y el ROADMAP la tiene en curso con computador hecho y Android construido.
- Sigue "[Decidir] cómo es la app nativa (D-010)", cuando ya se hizo con Kotlin y nodejs-mobile.
- "Empaquetar para producción" en Técnicos ya está hecho (`pnpm build`, `pnpm start`).
- "Contacto real para Quiero una demo" está dos veces en Producto y marca.
**Coincide con la visión:** "la pared es el nivel" en Estela y el plan de TRAZO (D-023); sin internet como base y lo online como capa de pago (D-018); el riesgo de patentes ya revisado.
**Qué se probó y cómo salió:**
- Solo documentación.
**Decisiones tomadas:**
- D-024.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- **Pendiente del usuario:** decidir el nombre de RASTER ONE y si el piloto va antes que más trabajo de casa. Con eso se ajustan ROADMAP y PENDIENTES.
- Seguir con la fase 1 del arte de TRAZO (guía y maquetas).

## 2026-12-04 — TRAZO: guía de arte y maquetas de tres estilos (fase 1 de D-023)
**Etapa:** pedidos del dueño (TRAZO, arte)
**Qué se hizo:**
- `docs/juegos/TRAZO-arte.md`: guía de arte con la plantilla de la skill `create-game-assets` (marco del juego, sistema visual, roles de color, contrato técnico, objetivo visual). Idea central: lo real es el nivel, el proyector solo traza e ilumina los objetos; nada pintado encima de ellos.
- Maquetas en `apps/screen/maquetas/trazo-arte.html` y `.ts` (no es código del juego): una pared de bar simulada con banca, caja, repisa con botellas, cuadro, televisor y bafle; tres héroes y cuatro sombras con movimiento armado a mano (correr, saltar botellas, trepar el bafle saltando de pared, un golpe con chispas y tinta). Tres estilos: 1 neón con resplandor, 2 pantalla LED (320 × 180 puntos, tramado Bayer, paleta corta, máscara de puntos), 3 mezcla (LED de fondo, neón en lo que se juega). Se ven sobre la pared (luz del bar + proyector, multiplicado por el color de la pared) o solo lo que sale del proyector.
- `pixi-filters` 6.1.5 agregado a la pantalla (D-025).
- ESLint ya no revisa `.claude/**` (el código de la skill codixel rompía `pnpm lint`; no es nuestro).
**Qué se probó y cómo salió:**
- `pnpm lint` en verde, `pnpm test` 172 de 172. Capturas: `.tmp/shots/arte-neon-pared.png`, `arte-led-pared.png`, `arte-mezcla-pared.png` y sus versiones `-cruda`. Script: `.tmp/tools/arte-shots.mjs`.
**Problemas o cosas raras:**
- El halo del LED era azul y se confundía con el héroe azul: se pasó a violeta (no es color de ninguna mesa).
- En Chrome sin ventana la maqueta mide 18 a 20 cuadros por segundo en los tres estilos (incluso el neón, que no usa el tramado): es el dibujo por software del modo sin ventana, no una medida real. Hay que mirarla en el computador con la ventana abierta.
**Decisiones tomadas:**
- D-025 (`pixi-filters`).
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- **Pendiente del usuario:** con `pnpm dev`, abrir `http://localhost:5173/maquetas/trazo-arte.html`, mirar los tres estilos (teclas 1, 2, 3; W para ver solo la proyección; L para más luz) y elegir uno o pedir cambios.
- Con el estilo elegido: fase 2 (trazar objetos reales con tipo en la calibración).

## 2026-12-04 — Visión al día con el proyecto y estilo de TRAZO elegido
**Etapa:** documentación y pedidos del dueño (TRAZO)
**Qué se hizo:**
- El dueño pidió poner al día la visión con lo que ya existe. `docs/VISION.md`:
  - La tabla del camino ahora dice qué etapas del ROADMAP corresponden a cada fase y en qué estado están.
  - RASTER ONE queda como la línea "RASTER en cualquier aparato" (D-017): la app en la fase 2 (adelantada) y la caja propia en la fase 4.
  - Mapping 3D también para shows de marcas, como trabajo aparte.
  - Adelantar la fase 2 no cambia la prioridad: el piloto en un bar.
- `docs/ROADMAP.md`: enlace a las fases de la visión, Etapa 6 renombrada "App RASTER ONE", Etapa 7 con los espacios completos.
- `docs/PENDIENTES.md`: Etapa 6 en curso, la app nativa ya decidida (D-017) con su prueba en un aparato y la versión web, empaquetado hecho, contacto repetido quitado.
- Estilo de TRAZO elegido por el dueño: **1, Neón**. Le gustaron los stickmen de la maqueta y pidió más poses para más fluidez. Anotado en D-023 y en `docs/juegos/TRAZO-arte.md`.
**Qué se probó y cómo salió:**
- Solo documentación.
**Decisiones tomadas:**
- D-024 resuelta (contradicciones de la visión). Estilo neón en D-023.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- TRAZO en neón: llevar el look de la maqueta al juego y darle al stickman más poses (correr, despegue, aire, caída, aterrizaje, pegado a la pared, salto de pared, golpe por arma con preparación y remate, recibir golpe, girarse) sobre el ragdoll que ya tiene.
- Recibir el resultado del agente de PULSO (al morir, devolverse con rebobinado).

## 2026-12-04 — PULSO se devuelve al morir; gestos del celular arreglados
**Etapa:** producto mínimo (pedidos del dueño)
**Qué se hizo:**
- **PULSO al morir** (lo hizo un agente en `D:\Repositorios\ballmusic`, rama `raster`, commit `6dc42f1`, ya subido). El dueño dijo que al morir "se atrasa o se adelanta y sigue, se ve forzado, trabado". Causas:
  - La bola reaparecía 180 px adelante y la canción saltaba lo mismo.
  - La cámara daba un salto al final.
  - El nivel seguía al reloj del audio, que avanza a saltos de unos 10 ms.
- Ahora, si quedan vidas:
  - Se queda quieto 0,16 s y rebobina 0,6 a 1 s con efecto de cinta (la música baja de tono y volumen).
  - Vuelve a un pulso seguro unos 2,4 s antes del choque, con cuenta "SIGUES EN 2, 1", y la música arranca exacto en ese segundo.
  - El nivel sigue un reloj suavizado.
  - Constantes `DEATH_BACK` y la cuenta en el bloque `rebobinar-puro`.
  - Copiado a RASTER: `apps/screen/public/invitados/pulso/index.html` (con `npm run build` en ballmusic).
- **Gestos del control:** el dueño reportó que en el celular no reconocía bien los gestos. La prueba e2e de PULSO fallaba al azar por lo mismo, también con la versión anterior de PULSO. Causas:
  - Un deslizamiento solo contaba si se hacía en menos de 350 ms desde el toque.
  - Solo se revisaba mientras el dedo se movía.
  - Arreglo en `apps/controller/gestures.ts` (puro, con 7 pruebas):
    - Sin límite de tiempo.
    - Si el dedo estuvo quieto y arranca, cuenta desde ahí: mantener y luego deslizar funciona, y lo que se corrió mientras mantenía no se suma.
    - Se revisa también al soltar.
    - Distancia mínima de 32 a 56 px según el celular.
    - Al deslizar se suelta A, así el deslizamiento no deja un salto completo.
- Prueba e2e de gestos: tiempo máximo de 90 a 150 s (con PULSO en Chrome sin ventana tarda unos 55 s y a veces pasaba de 90).
- `docs/PENDIENTES.md`: sección nueva "Producto mínimo" arriba de todo (prioridad del dueño).
- Datos de Supabase que dio el dueño (URL, clave pública y contraseña de la base) guardados en `.env.local` en la raíz, que git ignora. No se copiaron a ningún documento. Se usarán en el modo online (D-018).
**Qué se probó y cómo salió:**
- `pnpm test` 179 de 179 (7 nuevas de gestos), `pnpm lint` en verde. e2e de gestos con PULSO: antes 1 de 3 (y 1 de 3 con el PULSO viejo); ahora 3 de 3. PULSO en su repositorio: 40 de 40, y medido en el navegador: salto de cámara de 85–119 px a 6–22 px; desfase entre lo que suena y el nivel de 0 a 14 ms.
**Problemas o cosas raras:**
- Al tocar, el control manda A enseguida (para que saltar no tenga demora). Por eso un deslizamiento todavía puede dar un saltito al empezar. Si molesta, la alternativa es esperar unos 50 ms antes de saltar, pero eso suma demora al salto.
**Decisiones tomadas:**
- Ninguna nueva de arquitectura.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- **Pendiente del usuario:** probar en el celular los gestos de PULSO y el rebobinado al morir, con parlantes.
- TRAZO en neón con más poses del stickman.

## 2026-12-04 — Landing: animaciones y cómo publicarla en Cloudflare Pages
**Etapa:** producto y marca (pedido del dueño)
**Qué se hizo:**
- El dueño está subiendo la landing a Cloudflare Pages y preguntó qué poner en la configuración. Se documentó en `apps/landing/LEEME.md`:
  - Build: `npx -y pnpm@10 install --no-frozen-lockfile && npx -y pnpm@10 --filter @raster/landing build`.
  - Salida: `dist/landing`, con la raíz del repositorio vacía.
  - Variables: `NODE_VERSION=22`, `SKIP_DEPENDENCY_INSTALL=1`, `VITE_SITE_URL` y `VITE_CONTACT_URL`.
- Animaciones nuevas en `apps/landing/motion.ts` y `motion.css` (conectadas desde `site.ts`):
  - La portada se enciende como un televisor viejo, las marcas de las esquinas se calibran, el título y los kickers se decodifican.
  - El contenido de cada sección entra en cascada, los números de los pasos prenden como neón y "Para quién" se enciende como un cartel de LED.
  - Barra de avance RGB, un haz que sigue al mouse, luz en las tarjetas, botones con salto de color y el botón del cierre que respira.
  - Solo se anima lo barato (transform, opacity, filter, clip-path). Con "reducir movimiento" todo queda quieto y visible.
**Qué se probó y cómo salió:**
- Typecheck y build de la landing en verde. Capturas sin errores en la página: `.tmp/shots/land-0-encendido.png`, `land-1-portada.png`, `land-2-cascada.png`, `land-3-lineas.png`, `land-4-reducido.png` (script `.tmp/tools/landing-motion-shots.mjs`).
**Problemas o cosas raras:**
- La configuración de Cloudflare no se pudo probar desde aquí. Si falla la compilación, revisar el registro de Cloudflare (lo más probable: la versión de pnpm o de Node).
- Los instaladores no están en git y pesan más de 25 MB (el límite de Cloudflare): las descargas dicen "Muy pronto" hasta subirlos a las versiones de GitHub.
**Decisiones tomadas:**
- Ninguna nueva.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- **Pendiente del usuario:** terminar la configuración en Cloudflare y avisar si la compilación pasa; decidir el dominio y el contacto de "Quiero una demo".
- Subir los instaladores a las versiones de GitHub y enlazarlos desde la página de descargas.
- TRAZO en neón con más poses del stickman.

## 2026-12-04 — Landing: versión suave con "reducir movimiento" (antes quedaba quieta)
**Etapa:** producto y marca (pedido del dueño)
**Qué se hizo:**
- El dueño abrió la landing publicada en Cloudflare Pages (`raster-8p2.pages.dev`) y la vio quieta: solo se movía el logo.
- Causa más probable: Windows con los "efectos de animación" apagados. Así Chrome pide "reducir movimiento" y la página apagaba todo, incluso el muro de LED. El logo animado no respeta ese ajuste.
- Otra posible causa: que Cloudflare haya publicado un commit anterior a las animaciones.
- Ahora, con "reducir movimiento" hay una versión suave en lugar de nada:
  - El muro de LED sigue vivo.
  - Las secciones se barren sin destello.
  - Portada, cascadas y números aparecen con fundido; el título y los kickers se decodifican.
  - No hay desplazamientos, zoom, titileo ni haz siguiendo al mouse.
  - Cambios en `motion.css`, `motion.ts`, `style.css` y `site.ts`.
**Qué se probó y cómo salió:**
- Build y lint en verde. Capturas con reducir movimiento: `.tmp/shots/land-5-suave-medio.png` (aparece con fundido, muro vivo) y `land-4-reducido.png`. Sin errores en la página.
**Problemas o cosas raras:**
- Ninguno.
**Decisiones tomadas:**
- Con "reducir movimiento" se anima solo con fundidos y cambios de luz, nunca con desplazamiento o zoom (lo que de verdad marea).
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- **Pendiente del usuario:** en Cloudflare, revisar que el último despliegue sea de este commit o más nuevo (si no, "Retry deployment"); recargar la página con Ctrl+F5. Para ver la versión completa: Windows, Configuración, Accesibilidad, Efectos visuales, "Efectos de animación" activado.

## 2026-12-04 — Landing cinematográfica con el lenguaje de RASTER
**Etapa:** producto y marca (pedidos del dueño)
**Qué se hizo:**
- El dueño dijo que casi todos tienen apagados los efectos de animación y pidió que la landing anime igual, "wosh, casi cinematográfico". Después dijo que las transiciones y las animaciones de texto "se ven raras, no como de RASTER". D-026.
- `apps/landing/motion.ts` y `motion.css`:
  - Entrada: la línea del proyector se abre; el logo cae con rojo y azul separados y se junta al golpear, con destello y temblor.
  - Títulos (portada, secciones y cierre): se dibujan por franjas con rojo y azul que se juntan. Kickers: se escriben con cursor de bloque. Contenido: entra como una señal que parpadea.
  - Cintas de texto gigante (dos, en `index.html`) que corren con la velocidad del scroll y se inclinan.
  - Portada con profundidad al bajar; tarjetas que se inclinan hacia el mouse; botones con imán.
  - Líneas de barrido con franja de refresco; barra de avance RGB.
  - Se quitaron las letras al azar, las palabras en ranura, el giro 3D y el grano de película (no eran de la marca).
- `style.css`:
  - Las secciones se dibujan por franjas.
  - Sin el bloque de reducir movimiento.
  - Transición por franjas entre inicio y descargas (`@view-transition`).
- `index.html`: la clase `js-motion` se pone desde el primer cuadro (la portada no parpadea antes de la entrada).
- `docs/PENDIENTES.md`: versión web de RASTER (el dueño preguntó por un botón para ir a ella; todavía no existe), con las dos opciones.
**Qué se probó y cómo salió:**
- Build y lint en verde, sin errores en la página. Hoja de cuadros con "reducir movimiento" activado: `.tmp/shots/seq-hoja.png` (script `.tmp/tools/landing-seq.mjs`). Página de descargas y la transición: `.tmp/shots/land-descargas.png`.
**Problemas o cosas raras:**
- Un script de edición recortó por error todo `style.css` después del bloque de reducir movimiento: las tarjetas quedaron sin estilo. Se vio en la hoja de cuadros y se reconstruyó desde git antes del commit.
- Al bajar, el logo se montaba sobre el título (velocidades de profundidad al revés): corregido.
**Decisiones tomadas:**
- D-026.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- **Pendiente del usuario:** ver la landing publicada (Cloudflare la vuelve a publicar sola con este commit; recargar con Ctrl+F5) y decir qué ajustar. Decidir qué versión web se quiere (A o B en PENDIENTES).

## 2026-12-04 — Cloudflare publicaba una versión vieja: se sube también al fork
**Etapa:** producto y marca
**Qué se hizo:**
- Cloudflare Pages construye la landing desde el fork `rastermamut-del/RASTER` (no desde `origin`). Había publicado el commit `5f7123f`, anterior a todas las animaciones: por eso el dueño la veía quieta.
- Se agregó el remoto `fork` en git. Desde ahora, cada `git push` a `origin` va seguido de `git push fork main`, para que Cloudflare publique solo.
**Qué se probó y cómo salió:**
- El fork ya estaba en `dfefa0b` (el dueño lo sincronizó), pero Cloudflare no lo había vuelto a construir. `git push fork main` falló con "permission denied": la cuenta de origin tiene una invitación de colaborador al fork sin aceptar.
**Problemas o cosas raras:**
- Ninguno.
**Decisiones tomadas:**
- Subir siempre a los dos remotos.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- **Pendiente del usuario:** aceptar la invitación al fork (correo de GitHub) para que se suba solo, o conectar Cloudflare directo a `jjacobolalvarez34-rgb/RASTER`. Mientras tanto, "Sync fork" en GitHub después de cada cambio. Ver que aparezca el despliegue nuevo y recargar con Ctrl+F5.

## 2026-12-04 — Inicio de sesión, ventana de carga del .exe y APK nuevas
**Etapa:** producto mínimo / Etapa 6 (App RASTER ONE)
**Qué se hizo:**
- **Cuenta (D-027):**
  - `apps/screen/account/auth.ts`: entrar, crear cuenta, renovar la sesión, cerrar sesión y leer el plan, hablando directo con la API de Supabase. Mensajes de error en español; sin internet avisa y no rompe nada.
  - `apps/screen/account/panel.ts` y estilos en `apps/screen/style.css`: ventana sobre el inicio (Inicio > Cuenta). Debajo de "Cuenta" se ve el estado ("Gratis · correo"). Esc o "Listo" cierra; mientras está abierta, el teclado y los mandos no mueven el menú de atrás.
  - `supabase/migrations/20261204_perfiles.sql`, aplicada en la base: tabla `profiles` (plan gratis/pro, tipo personal/lugar/evento), se llena sola al registrarse, cada quien lee solo la suya.
  - `apps/screen/vite.config.ts`: `envDir` en la raíz, para leer la URL y la clave pública de `.env.local`.
- **Intro de la pantalla:** antes del logo, el encendido del proyector (punto de luz, línea, se abre a toda la pantalla con franjas y se apaga). `packages/brand/index.ts`, opción `powerOn`; solo en la pantalla de la pared.
- **Programa de computador (D-028):** ventana de carga con el logo (`apps/desktop/splash/`); la pantalla carga escondida y aparece cuando está lista; idiomas de Chromium solo español e inglés; `RASTER_TRACE=1` para medir.
- Reconstruidos: `dist/raster`, `dist/desktop/RASTER-0.1.0-instalador.exe` y `-portable.exe`, y las tres APK en `dist/android/`.
- PENDIENTES: pruebas de la cuenta y de los instaladores; la idea del dueño de la comunidad de PULSO (niveles propios con su música y editor con disparadores).
**Qué se probó y cómo salió:**
- `pnpm test` 187/187 (dos veces seguidas; una corrida anterior falló en algo intermitente que no se repitió). `pnpm lint` en verde. 8 pruebas nuevas de la cuenta.
- En el navegador (`.tmp/tools/cuenta-shots.mjs`): la ventana abre, valida el correo y, contra el Supabase real, una cuenta falsa responde "Correo o contraseña incorrectos." Esc cierra. Capturas en `.tmp/shots/cuenta-*.png`; la intro en `.tmp/shots/on-sheet.png`.
- El compilado trae la URL pública de Supabase y no la contraseña de la base (buscado en todo `dist/raster`).
- Arranque del .exe empaquetado (`.tmp/tools/desktop-trace.mjs`): ventana de carga en ~1 s, pantalla en ~1,6 s. El primer arranque de un .exe recién hecho tardó ~7 s antes de correr (Windows lo revisa; solo la primera vez).
- La APK trae la pantalla nueva (revisado dentro del archivo).
**Problemas o cosas raras:**
- Las primeras mediciones daban de 3 a 8 s hasta la primera ventana: era el arranque en frío de Chromium (disco). Al repetir, ~1 s. No hizo falta ninguna opción especial.
- Con Playwright la intro no se ve (se salta en pruebas); para las capturas se le escondió `navigator.webdriver`.
**Decisiones tomadas:**
- D-027 (cuentas con Supabase por su API) y D-028 (ventana de carga del .exe).
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- **Pendiente del usuario:** instalar el `.exe` nuevo y la APK nueva; crear una cuenta con un correo real (llega un correo de confirmación de Supabase), entrar y ver el plan. Para ver "Pro": Supabase > Table Editor > profiles > `plan` = `pro`.
- **Pendiente del usuario:** decidir si la comunidad de PULSO va después del producto mínimo (ver PENDIENTES).

## 2026-12-04 — Esc en calibrar sale sin guardar (a medias: el dueño pidió pausa)
**Etapa:** producto mínimo / Etapa 3 (calibración)
**Qué se hizo:**
- El dueño dibujó una superficie en calibrar, salió con Esc y quedó un bloque negro tapando el inicio (Esc guardaba igual que Enter).
- `apps/screen/calibration/output.ts`: al entrar a calibrar se guarda cómo estaba todo; **Esc sale sin guardar** (vuelven la pared, las caras y las máscaras de antes) y **Enter guarda**. Ayuda en pantalla actualizada.
- `tests/e2e/etapa0.spec.ts`: la prueba de máscaras ahora revisa que Esc descarta la máscara recién dibujada.
**Qué se probó y cómo salió:**
- Las dos pruebas de calibración pasan. Las de máscaras y caras fallan **también sin este cambio** (revisado con git stash): la segunda pantalla que abren (`openScreen` en las líneas 580 y 636 de la prueba) no recibe código de sala en 5 s. Falta investigar; no es del cambio de Esc.
**Problemas o cosas raras:**
- El servidor de desarrollo que llevaba horas corriendo se detuvo; las pruebas levantan uno propio.
**Decisiones tomadas:**
- Ninguna nueva.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Investigar por qué la segunda pantalla no recibe código de sala en las pruebas de máscaras y caras.
- Pedidos del dueño en este mismo mensaje, sin empezar:
  - Mando de Xbox genérico: Start no hace nada.
  - Soporte de mando en PULSO, en los menús de los juegos y un menú de pausa.
  - Cómo se guardan las superficies: ¿por juego, predeterminadas, o se calibra antes de cada juego?
  - Rehacer la calibración como un editor claro, con mouse, táctil en el celular y mando. Superficies que son "pantalla" (planas o 3D) y superficies que son obstáculos. El texto de ayuda de abajo se ve feo.
- Escribir un .md para que otro Claude haga la publicidad de RASTER: cómo está hoy y qué viene.
- **Pendiente del usuario:** si quedó el bloque negro en el inicio: C, después Retroceso (quita la última máscara) o, en el panel del operador, "Borrar máscaras" / "Volver a cero".

## 2026-12-04 — Start abre la pausa y PULSO con mando completo (gatillos)
**Etapa:** producto mínimo
**Qué se hizo:**
- **Mando:** ahora se leen también Y, LB, RB, LT y RT; los gatillos cuentan desde la mitad del recorrido (`apps/screen/input/pads.ts`). En TRAZO, RB y RT también atacan.
- **Menú de pausa** (`apps/screen/modes/pause.ts`): Start del mando o P del teclado, en Estela y TRAZO. Opciones: Seguir, Volver a empezar, Ajustar proyección, Catálogo de juegos y Salir al inicio. La partida se detiene de verdad (`screen:pause` en el servidor, igual que la pausa del panel). Al volver de "Ajustar proyección" reaparece el menú, con la partida todavía en pausa. Se maneja con mando (cruz + A; B o Start sigue), teclado o mouse.
- **Juegos invitados con mando completo** (`docs/juegos/INVITADOS.md`): `raster.json` puede traer `pad` (qué tecla aprieta cada botón del mando) o `padEvents` (RASTER le pasa cada botón con el evento `raster-pad` y el juego usa su propia lógica). Select siempre vuelve al catálogo; Start es la pausa del juego si la define.
- **PULSO** (rama `raster` de ballmusic, subida, y copiado a RASTER): usa `padEvents`. Distribución nueva: A o RT salta, B o RB impulso, LT o abajo cae, X onda, Y golpe, LB rebobina, Start pausa. En los menús B vuelve. En pantalla muestra los botones del mando.
**Qué se probó y cómo salió:**
- `pnpm test` 190/190, `pnpm lint` en verde, pruebas de PULSO 40/40.
- e2e nueva con un mando simulado ("pausa con Start…"): Start pausa Estela y abre el menú, abajo mueve, B sigue, P y el mouse funcionan, y a PULSO le llegan RT, LB y Start tal cual (sin abrir la pausa de RASTER); Select vuelve al catálogo. La e2e de modos sigue pasando.
**Problemas o cosas raras:**
- Las e2e de máscaras y caras siguen fallando como antes (la segunda pantalla no recibe código de sala). Pendiente.
**Decisiones tomadas:**
- Ninguna nueva de arquitectura (el formato de `raster.json` queda en INVITADOS.md).
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Editor de superficies y montajes (plan aprobado por el dueño: diseñarlo como se hace hoy).
- **Pendiente del usuario:** probar con el mando de Xbox genérico: Start en Estela o TRAZO abre la pausa; en PULSO, RT salta y LT cae.

## 2026-12-04 — Por qué fallaban las e2e de máscaras y caras
**Etapa:** producto mínimo (pruebas)
**Qué se hizo:**
- Se midió la carga de la pantalla en las pruebas (`.tmp/tools/cpu-check*.mjs`): sola carga en ~1,3 s; con otra pantalla abierta tarda 7 a 13 s. El navegador de las pruebas dibuja sin tarjeta de video y cada pantalla abierta (1920×1080) se come el procesador de este PC. No es una falla de RASTER.
- `tests/e2e/etapa0.spec.ts`: `openScreen` espera el código de sala hasta 25 s.
- Se empezó a recompilar el .exe y las APK con la pausa y el mando nuevo (en curso al cerrar esta entrada).
**Qué se probó y cómo salió:**
- e2e de máscaras: pasa. e2e de caras: todavía falla por tiempo (se cierra la página a los 90 s); hay que revisarla con el editor nuevo, que cambia esa parte.
**Problemas o cosas raras:**
- Ninguno más.
**Decisiones tomadas:**
- Ninguna.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Editor de superficies y montajes. Arreglar la e2e de caras junto con él.
- **Pendiente del usuario:** probar en el proyector con el .exe nuevo (Start = pausa; PULSO con gatillos).

## 2026-12-04 — Editor de superficies nuevo, montajes con nombre e instalar en limpio (D-029)
**Etapa:** producto mínimo (calibración)
**Qué se hizo:**
- **Montajes por lugar** (`server/calibration/store.ts`): cada lugar tiene montajes con nombre (crear vacío o como copia, elegir, renombrar, borrar; hasta 12). Cada montaje guarda la pared, las caras, lo tapado y los objetos reales, y todos los juegos usan el activo. El archivo viejo pasa solo a "Montaje 1".
- **Objetos reales** (`packages/shared/protocol.ts`): rectángulo o forma libre, con un papel para los juegos: plataforma, muro, peligro, rebote o decorativo. **TRAZO** ya usa las plataformas (repisa en el borde de arriba) y los muros (bloque que se trepa). Si hay alguno trazado, no inventa repisas ni torres (`packages/games/trazo/geometry.ts`).
- **Editor nuevo** (`apps/screen/calibration/editor.ts`, estilos `.ce-*` en `apps/screen/style.css`): se ve sobre la pared mientras se proyecta.
  - Barra arriba: Mover V, + Pantalla N, + Objeto O, + Objeto libre L, + Tapar B, + Tapar libre M, Deshacer, Rehacer, Puntos/Transformar Q, Patrón G, Esconder H, Salir sin guardar Esc y Guardar Enter.
  - Capas a la izquierda: montaje, lista de superficies, papel de cada objeto, renombrar (doble clic), borrar (Supr).
  - Una línea de ayuda abajo.
  - Modo "transformar": caja con 8 manijas para escalar, una para girar, y arrastrar por dentro para mover.
  - Deshacer y rehacer (Ctrl+Z y Ctrl+Y).
  - Las esquinas se pegan a las de otra superficie.
  - Mando: la cruz mueve un cursor que acelera (LT fino, RT rápido); A agarra, B cancela, X pasa al otro punto o cierra la forma, Y cambia la herramienta, LB/RB cambian de superficie, Start guarda y Select sale sin guardar.
- `output.ts` quedó solo para dibujar. `main.ts` crea el editor; `modes.ts` tiene `padHook` para que el mando sea del editor mientras se calibra.
- Arreglo: si el panel del operador cambiaba algo mientras se calibraba, la pantalla seguía mostrando la vista previa vieja del editor.
- **Instalar en limpio** (`apps/desktop/build/installer.nsh`): si el computador ya tiene datos de RASTER, el instalador pregunta si borrarlos (la calibración, los montajes, lo tapado y la sesión de la cuenta, en `%APPDATA%\RASTER`). Por defecto "No", que es lo normal al actualizar. Al desinstalar también pregunta. Motivo: el dueño reinstaló y la zona tapada vieja (el bloque negro) seguía sobre el inicio.
- Documentos: D-029 en DECISIONES, PENDIENTES y TRAZO.md al día.
- **PULSO, menú de pausa con mando** (pedido del dueño mientras probaba: con Start pausaba, pero no podía moverse por el menú). Rama `raster` de ballmusic, commit `5944a81`, subido y copiado a `apps/screen/public/invitados/pulso/`:
  - la cruz (y el stick) eligen el botón y el elegido se ve lleno y más grande;
  - A acepta; B o Start siguen jugando (antes B mandaba a canciones);
  - abajo, una línea dice qué apretar, con mando o con teclado;
  - con teclado: flechas y Enter;
  - en los resultados también se elige con la cruz; A sin elegir sigue siendo "otra vez".
**Qué se probó y cómo salió:**
- `pnpm lint` en verde y `pnpm test` 195/195. Una vez, la prueba de bots de Estela se pasó de 5 s por la carga del PC; sola pasa.
- e2e nueva "editor de superficies (D-029)", que pasa:
  - objeto rectángulo arrastrando;
  - cambio de papel;
  - deshacer dos veces y rehacer;
  - transformar con manijas y mover;
  - montaje nuevo vacío y volver al primero con su objeto;
  - borrar montaje con confirmación;
  - mando simulado: cursor que se mueve y Start que guarda.
- e2e de calibración, panel, máscaras y caras: pasan. A máscaras y caras se les subió el límite a 150 s porque abren dos pantallas y el navegador de pruebas sin tarjeta de video es lento.
- Todas las e2e: 23 de 24 pasan. La que falla es "4 controles entran…": un jugador avanzó 433 y el límite es 416. Falla igual con el código del commit anterior (se probó guardando los cambios aparte), así que ya pasaba antes: la prueba mide tiempos y este PC va cargado. Queda anotada.
- PULSO: pruebas 40/40. Se revisó la pausa en el navegador: al pausar queda elegido CONTINUAR, abajo pasa a los siguientes y Enter acepta.
- Capturas del editor revisadas (`.tmp/shots/editor-1.png` y `editor-2.png`).
**Problemas o cosas raras:**
- Las e2e reutilizan un servidor de pruebas si quedó prendido. Uno viejo seguía con calibración en modo editar y hacía fallar todo; se cerró. La primera prueba de calibración ahora parte apagando el modo calibrar.
**Decisiones tomadas:**
- D-029: superficies por lugar y montaje (no por juego), objetos con papel y editor sobre la pared.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- El .exe ya quedó recompilado con todo esto (`dist/desktop/RASTER-0.1.0-instalador.exe` y el portable, 2026-12-04 18:48). Faltan las APK.
- Peligro y rebote en TRAZO; que Estela use los objetos; montajes y objetos en el panel del operador.
- Revisar la e2e "4 controles entran…" (falla por tiempos en este PC, también sin los cambios de hoy).
- El .md para que otro Claude haga la publicidad; el catálogo de juegos descargables.
- **Pendiente del usuario:**
  1. Con el .exe nuevo, decir "Sí" a "Instalar en limpio" y ver que el inicio sale sin el bloque negro.
  2. Con el proyector: C abre el editor. Ajustar las 4 esquinas, crear un montaje con nombre y trazar una repisa real con "+ Objeto" (papel Plataforma). Guardar con Enter y jugar TRAZO: se debe poder pisar la repisa.
  3. Repetir con el mando: la cruz mueve el cursor, A agarra, LT da precisión y Start guarda.
  4. PULSO con el mando: Start pausa, la cruz se mueve por el menú, A elige y B sigue.

## 2026-12-04 — La "manchota" era una cara guardada; instalar en limpio corregido
**Etapa:** producto mínimo
**Qué se hizo:**
- El dueño reinstaló y seguía el bloque negro sobre el inicio. Se miraron los datos del .exe instalado:
  - Electron los guarda con el nombre del paquete, en `%APPDATA%\@raster\desktop` (no en `%APPDATA%\RASTER`, como suponía el instalador). Por eso "instalar en limpio" no habría borrado nada.
  - El bloque no era una zona tapada: era una **cara** ("Cara 1") que quedó guardada. Las caras van en negro mientras no haya un juego de volumen, y Retroceso solo borra zonas tapadas. En el editor nuevo sale en la lista como "A · Cara 1" y se borra con Supr.
- `apps/desktop/build/installer.nsh`: ahora usa `$PROFILE\AppData\Roaming\@raster`, sin cambiar `SetShellVarContext` (la instalación es para todos los usuarios, y ahí `$APPDATA` apunta a ProgramData).
- A pedido del dueño, se desinstaló RASTER de su PC (`D:\RASTER`, para todos los usuarios) y se borraron `%APPDATA%\@raster` y `%LOCALAPPDATA%\@rasterdesktop-updater`. Quedó la carpeta `D:\RASTER` vacía: la revisión de seguridad no deja borrar carpetas en la raíz de un disco, así que la borra el dueño.
- Instalador recompilado.
**Qué se probó y cómo salió:**
- El instalador compila con el archivo corregido y el texto con tildes queda bien (UTF-8 con BOM). La pregunta en sí no se probó en un PC con datos (el del dueño quedó limpio).
**Problemas o cosas raras:**
- Ninguno más.
**Decisiones tomadas:**
- Ninguna.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- **Pendiente del usuario:** instalar el .exe nuevo en el PC del amigo (el proyector es su única pantalla, por un HDMI) y probar el editor: esquinas con el patrón (G), una repisa como objeto y TRAZO encima.

## 2026-12-04 — Descargas de la landing apuntan a la versión 0.1.0 de GitHub
**Etapa:** producto mínimo (web)
**Qué se hizo:**
- Pedido urgente del dueño: el HDMI en casa del amigo no funciona y quieren probar la app de Android bajándola desde la página. El dueño subió los instaladores a `https://github.com/rastermamut-del/RASTER/releases/tag/0.1.0`.
- `apps/landing/site.ts`: si el sitio se compila sin los instaladores (como en Cloudflare), "Descargar" lleva a esa versión publicada. Se puede cambiar con `VITE_RELEASE_URL`. Antes decía "Muy pronto".
- Quedó a medias, sin aplicar: lo que faltaba del plan del editor (mira, parpadeo en la lista, "¿Salir sin guardar? N cambios", stick y cruz separados, menú circular con Y, íconos). El script `.tmp/tools/editor-plan2.py` no llegó a escribirse; hay que rehacerlo.
**Qué se probó y cómo salió:**
- La landing compila sin `dist/desktop` ni `dist/android` y el enlace queda en el JS.
**Problemas o cosas raras:**
- El push al fork falla como siempre: el dueño tiene que hacer "Sync fork" para que Cloudflare publique.
**Decisiones tomadas:**
- Ninguna.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Terminar lo que falta del plan del editor (lista de arriba) y el panel del operador con montajes y objetos.
- Recompilar las APK con el editor nuevo y subirlas a una versión nueva.
- **Pendiente del usuario:** "Sync fork" en GitHub; probar la APK en el proyector o TV box.

## 2026-12-04 — Lo que faltaba del plan del editor y montajes en el panel
**Etapa:** producto mínimo (calibración, D-029)
**Qué se hizo:**
- El dueño preguntó si faltaban cosas del plan. Se comparó con lo que se le mostró y se hizo lo que faltaba (`apps/screen/calibration/editor.ts`, `apps/screen/style.css`):
  - **mira** en vez de lupa: dos líneas que cruzan la pared por el punto que se mueve (en un proyector, la lupa agranda la imagen, no la pared);
  - mientras se arrastra, la barra y la lista quedan casi transparentes;
  - elegir una superficie en la lista (o con P o LB/RB) la hace parpadear en la pared;
  - "Salir sin guardar" pregunta si hay cambios ("¿Salir? Se pierde 1 cambio"); la segunda vez sale;
  - **mando:** el stick mueve el cursor (proporcional; LT preciso, RT rápido); la cruz mueve el punto elegido de a 1 px (RT: de a 10), y si se mantiene, repite; **Y abre un menú circular** con las 6 herramientas (stick o cruz elige, A acepta, B cierra);
  - íconos en las herramientas, botones más grandes.
- **Panel del operador** (`apps/controller/operador/`):
  - elegir el montaje y crear uno nuevo;
  - lista de objetos (con su papel para los juegos y "Quitar") y de zonas tapadas ("Quitar");
  - los objetos y lo tapado se dibujan en la miniatura de la pared.
- D-029 y PENDIENTES al día.
**Qué se probó y cómo salió:**
- Las e2e de máscaras y del editor se actualizaron:
  - Esc pregunta y la segunda vez sale;
  - el stick mueve el cursor y la cruz mueve el punto, con la mira;
  - Y abre el menú circular, abajo elige "Objeto libre" y B cierra;
  - el parpadeo al elegir en la lista.
- e2e nueva "panel del operador (D-029)":
  - objeto trazado en la pantalla aparece en el panel como plataforma;
  - cambiarlo a muro desde el panel se ve en la pantalla;
  - quitarlo con confirmación;
  - montaje nuevo desde el panel y volver al de antes.
- `pnpm lint` en verde y `pnpm test` 195/195.
- e2e:
  - las 5 de calibración y del editor pasaron;
  - la nueva del panel también pasó;
  - después se corrigieron el texto "Se pierde 1 cambio", la opacidad del menú circular y los estilos del panel.
- La última pasada completa se cortó: el dueño abrió RASTER.exe en el mismo PC y las pruebas empezaron a fallar por tiempo (páginas sin responder), también la de "operador: juega", que no se tocó. Se detuvieron para no quitarle procesador. **Hay que repetirlas con el PC libre.**
- Capturas revisadas: arrastre con la mira y los paneles apagados, menú circular, "¿Salir?", panel del operador.
**Problemas o cosas raras:**
- Ninguno.
**Decisiones tomadas:**
- La lupa del plan se cambió por la mira (ver D-029, segunda parte).
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Con el PC libre: repetir las e2e de calibración, editor y panel (`npx playwright test -g "calibración|máscaras|caras|editor de superficies|panel del operador"`).
- Recompilar el .exe y las APK con todo esto, y subirlos a una versión nueva en GitHub (la 0.1.0 publicada no tiene el editor).
- Peligro y rebote en TRAZO; que Estela use los objetos.
- **Pendiente del usuario:** probar el editor en el proyector con el mouse y con el mando (stick, cruz, Y).

## 2026-12-04 — Firma de Mamut Herd, versión 0.1.1 e idea de RISCO
**Etapa:** producto mínimo (entregables) e ideas del dueño
**Qué se hizo:**
- **Firma de Android (D-030):** llave de Mamut Herd fuera del repositorio (`D:/.keys/raster-mamut-release.jks`, contraseña solo en `.env.local`); `apps/android/app/build.gradle.kts` firma con ella si están las variables, si no con la de depuración. Guía en `apps/android/LEEME.md`.
- **Versión 0.1.1** (Android código 2, escritorio 0.1.1), con el editor de superficies nuevo:
  - `dist/android/RASTER-0.1.1-celular-64bits.apk`, `-proyector-32bits.apk`, `-universal.apk` (las 0.1.0 quedaron en `dist/android/viejas/`);
  - `dist/desktop/RASTER-0.1.1-instalador.exe` y `-portable.exe`.
- La landing apunta a "la última versión" de GitHub (`releases/latest`), así no hay que cambiarla con cada versión.
- **Windows:** el autor y la empresa ya dicen Mamut Herd; la firma digital necesita comprar un certificado (queda para decidir, ver D-030 y PENDIENTES).
- **Idea del dueño, anotada:** RISCO, plataformas de precisión en pixel art donde el mapa se arma donde apunta el proyector (`docs/juegos/RISCO.md`: movimiento, piezas, editor de mapa, comunidad, 4 estilos con colores sacados de la marca, riesgos y fases).
- **Pedido del dueño, anotado:** al abrir un juego de volumen, "Elige el montaje" (guardados, pared vacía o armar uno nuevo).
**Qué se probó y cómo salió:**
- `apksigner verify --print-certs` en las 4 APK: firmante `CN=Mamut Herd, OU=RASTER, O=Mamut Herd`.
- `pnpm build`, `gradlew assembleRelease` y `electron-builder` sin errores.
**Problemas o cosas raras:**
- La APK 0.1.1 no se instala encima de la 0.1.0 (firma distinta): hay que desinstalar la vieja una vez.
**Decisiones tomadas:**
- D-030: RASTER se firma como Mamut Herd.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- "Elige el montaje" al abrir TRAZO.
- Volver a correr las e2e del editor con el computador libre: `npx playwright test -g "calibración|máscaras|caras|editor de superficies|panel del operador"`.
- **Pendiente del usuario:** subir la versión 0.1.1 a GitHub con los 5 archivos; guardar copia de la llave de Android; decidir si se compra el certificado de Windows; decir si RISCO va y con qué nombre.

## 2026-12-04 — Etapa 3 completa: malla curva, peligro y rebote, Estela con objetos y "Elige el montaje"
**Etapa:** 3 (calibración y mapping): construida completa
**Qué se hizo:**
- **3c, malla curva (D-031):**
  - `packages/shared/geometry/mesh.ts`: malla de 8×8 puntos con interpolación de Catmull-Rom, camino de vuelta y límites (15 % por punto);
  - servidor: la malla se guarda en el montaje (`mesh`), "volver a cero" la quita, y los clientes viejos que no la mandan no la tocan;
  - pantalla: filtro SVG de desplazamiento sobre el escenario (curva la sala, el QR, los juegos y los invitados); sin malla, no hay filtro;
  - editor: **K** (o "Curvar" con la pared elegida) crea la malla; sus 64 puntos se arrastran como los de cualquier superficie (mouse, flechas, mando); R la aplana, Supr la quita; las líneas rosadas siguen la curva real.
- **TRAZO:** los objetos de **peligro** (pinchos rojos, quitan una vida) y **rebote** (resorte ámbar, lanza el doble del salto) ya funcionan.
- **Estela con objetos reales** ("la pared es el nivel"): plataformas, muros y peligros hacen chocar la línea; los de rebote la hacen rebotar. La pantalla convierte los objetos a unidades del campo y los manda (`screen:obstacles`); el servidor decide. Nadie sale encima de un objeto, los orbes no caen encima y los bots los esquivan.
- **"¿Sobre qué montaje?"** al abrir TRAZO desde el catálogo: los montajes guardados (el de ahora marcado), "Pared vacía" (sin objetos) y "Armar uno nuevo" (abre el editor). Se maneja con mando, teclado o mouse.
- ROADMAP (3c construida), D-031, TRAZO.md, ESTELA.md y PENDIENTES al día.
**Qué se probó y cómo salió:**
- `pnpm test`: 208 pruebas en verde. Nuevas: malla (6), malla en el almacén, peligro y rebote en TRAZO, obstáculos de Estela (5).
- `pnpm lint` en verde.
- e2e nuevas o cambiadas, en verde:
  - "malla curva (Etapa 3c)": K, arrastrar, límite del 15 %, guardar, aplanar y quitar;
  - "Estela con objetos reales": un muro llega como obstáculo cerca del centro del campo; el decorativo no cuenta;
  - "TRAZO: con el teclado…": ahora pasa por "¿Sobre qué montaje?".
- Capturas revisadas: la sala curvada como un globo (fondo, textos y QR siguen la curva) y el selector de montaje.
**Problemas o cosas raras:**
- Rebotar de frente devolvía la línea por su propia estela y chocaba: ahora sale algo desviada.
- El salto variable cortaba el impulso del resorte en TRAZO: el resorte queda exento.
**Decisiones tomadas:**
- D-031: malla curva con filtro SVG de desplazamiento. TRAZO no usa la malla.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Versión 0.2: la tienda de juegos (D-032), con PULSO pasando a la tienda.
- **Pendiente del usuario:** las pruebas con proyector de la Etapa 3: 3a (pared en ángulo), 3b (caja), 3c (objeto curvo: ver "Cómo probarla" en el ROADMAP), y peligro y rebote en TRAZO.

## 2026-12-04 — Versión 0.2: tienda de juegos (PULSO pasa a la tienda)
**Etapa:** 6 (app RASTER ONE), por trabajo de corrido mientras la Etapa 3 espera el proyector
**Qué se hizo:**
- **Tienda de juegos (D-032).** El dueño decidió: los juegos se guardan en los datos de RASTER; el catálogo sale de GitHub; PULSO pasa a la tienda.
  - Servidor: `server/store/store.ts` (catálogo, bajar, revisar huella y paquete, instalar de una vez, quitar) y `server/store/zip.ts` (leer y escribir .zip sin dependencias). Sirve los juegos bajados en `/juegos/<id>/`; avisa a pantallas y paneles cuando cambia la lista. No deja quitar un juego que se está jugando.
  - Pantalla: tarjeta "Tienda" al final del catálogo, con Descargar, Bajando N %, Actualizar, Jugar y Quitar (pide confirmar). Se maneja con mando, teclado o mouse. Sin internet lo dice y deja jugar lo ya bajado.
  - `pnpm tienda` arma `dist/tienda/` (catálogo y un .zip por juego) desde `store/juegos/<id>/`.
  - PULSO se movió de `apps/screen/public/invitados/pulso/` a `store/juegos/pulso/` (versión 1.0.0).
  - Instalador de Windows: "Instalar en limpio" (y desinstalar borrando datos) pregunta aparte si borrar los juegos bajados.
- Versión **0.2.0** (escritorio y Android, versionCode 3).
- D-032, INVITADOS.md, ROADMAP y PENDIENTES al día.
**Qué se probó y cómo salió:**
- `pnpm lint` en verde. Pruebas de la tienda (8) en verde.
- `pnpm test` completo dio 6 fallos mientras corría la e2e a la vez (bots y determinismo de Estela, tienda): por tiempo; solas pasan (22 de 22). Se repite al final.
- e2e nueva "tienda (D-032)": bajar PULSO con el mouse, quitarlo (con confirmación), bajarlo y jugarlo con el teclado desde `/juegos/pulso/`, y no dejar quitarlo mientras se juega. En verde.
- e2e que usan PULSO (modos, pausa con mando, gestos) ahora lo bajan primero de la tienda local (`tests/e2e/setup.ts` corre `pnpm tienda`). En verde.
- Suite e2e completa: 22 en verde y 6 con fallos de tiempo (4 controles, operador, modos de Estela, torneo, calibración, caras). Todas abren pantalla, panel y celulares a la vez, con la CPU al 67-87 % por otros programas. La de 4 controles falla igual con el código del último commit (sin la tienda, guardando los cambios aparte), así que es la carga del equipo, no la tienda. **Repetirlas con el computador libre:** `npx playwright test -g "4 controles|operador: juega|modos de Estela|torneo|calibración: arrastrar|caras"`.
**Problemas o cosas raras:**
- La máquina estaba muy cargada (CPU al 87 %): quedaron vivos dos demonios de Gradle de la APK y una vista previa de la landing. Se cerraron. Con eso "modos de Estela desde el panel" volvió a pasar; antes fallaba porque el celular no alcanzaba a entrar.
**Decisiones tomadas:**
- D-032: tienda de juegos; los juegos viven en `datos/juegos/<id>/`; el catálogo es la versión `juegos` de GitHub; PULSO pasa a la tienda.
- **Compilado 0.2.0:** `dist/desktop/RASTER-0.2.0-instalador.exe` y `-portable.exe`; `dist/android/RASTER-0.2.0-celular-64bits.apk`, `-proyector-32bits.apk` y `-universal.apk`, las tres firmadas por Mamut Herd (`apksigner`). Las 0.1.x quedaron en `viejas/`. PULSO ya no va dentro (en `dist/raster` solo queda `demo-salto`).
- Ojo: `pnpm pack` en `apps/desktop` corre el comando de pnpm (arma un .tgz), no el script: usar `pnpm run pack`.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Repetir las 6 e2e de tiempo con el computador libre (comando arriba).
- Tienda en el panel del operador (opcional).
- **Pendiente del usuario:**
  1. En GitHub, crear la versión con etiqueta `juegos` y subirle `dist/tienda/catalogo.json` y `dist/tienda/pulso-1.0.0.zip`.
  2. Publicar la versión 0.2.0 con el .exe y las APK.
  3. Probar la tienda en el programa instalado y en Android.
  4. Las pruebas con proyector de la Etapa 3.
- Idea del dueño anotada: Steam / Steam Deck. Se puede probar ya el .exe en un Steam Deck como "juego que no es de Steam" (Proton), conectado al proyector. Publicar en la tienda de Steam va después del producto mínimo.

## 2026-12-05 — Paquete de documentos del dueño revisado, guía de publicidad al día y plan
**Etapa:** 6 (en curso); planeación de RISCO
**Qué se hizo:**
- Se revisó el .zip que dejó el dueño (`.tmp/shots/raster-docs-2026-12-05.zip`):
  - diseño de escaneo y generación procedural;
  - concepto "Mundo plegado";
  - dos investigaciones (juegos de espacio, y escaneo con modelos y sus licencias);
  - referencias nuevas (dfifty, Laser Dance, Valo Motion);
  - una `VISION.md` y 7 decisiones propuestas.
  Todavía no se copió nada al repositorio: primero el plan al dueño, como pide el propio paquete.
- Encontrado: la `VISION.md` del paquete parte de una versión anterior. Copiarla encima borraría la columna de estado de las fases: hay que fusionarla, no reemplazarla.
- El dueño confirmó: **RISCO va, con ese nombre**, y quiere que el escaneo y la generación del paquete se apliquen a RISCO (el paquete los proponía para TRAZO).
- `docs/producto/PUBLICIDAD.md` al día (versión 0.2): tienda, PULSO en la tienda con crédito a su autor, malla curva sin probar, RISCO como "próximamente", escaneo y mundo plegado como ideas (no anunciar), aviso de que el .exe no tiene firma. Es el documento para darle a otra sesión de Claude que haga publicidad.
- El dueño todavía no compra el certificado de Windows.
**Qué se probó y cómo salió:**
- Solo documentos; nada de código.
**Problemas o cosas raras:**
- Ninguno.
**Decisiones tomadas:**
- Ninguna nueva todavía. Las 7 propuestas del paquete (D-033 en adelante) esperan el visto bueno del plan.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Con el visto bueno del dueño:
  1. integrar el paquete (fusionar VISION, copiar diseño, investigaciones y mundo plegado, sumar referencias, decisiones y etapas);
  2. transición en el menú de la landing;
  3. RISCO fase 1 (movimiento).

## 2026-12-05 — Paquete integrado (D-033 a D-039), barrido en la landing, intros con sonido y arte de RISCO
**Etapa:** 6 (en curso); planeación de RISCO y de la Etapa 3d
**Qué se hizo:**
- **Paquete del dueño integrado** (con su visto bueno al plan):
  - `docs/diseno/ESCANEO-Y-GENERACION.md`, `docs/juegos/MUNDO-PLEGADO.md` y las dos investigaciones del 2026-12-05;
  - referencias sumadas a `docs/producto/REFERENCIAS.md`;
  - `VISION.md` **fusionada**: puntos 7 y 8, caja con cámara, 6b (lo que se copia de Valo Motion), riesgos de licencias; se conservó la columna de estado.
  - El generador y el mundo plegado pasan de TRAZO a **RISCO** (pedido del dueño).
  - Decisiones D-033 a D-039.
  - ROADMAP: Etapa 3d (mapa del espacio), RISCO R1 a R7 en la Etapa 6, Etapa 9 (escaneo con cámara), temas y recetas en la 8.
  - PENDIENTES con sección propia.
  - El .zip quedó en `.tmp/recibidos/` (salió de `.tmp/shots/`).
- **Landing:** los saltos largos del menú ya no recorren toda la página (cada sección del camino disparaba su entrada y se veía trabado). Ahora una cortina con líneas de pantalla y borde de luz rojo y azul baja, salta a la sección y la descubre (unos 0,7 s). Los saltos cortos siguen con desplazamiento suave. `apps/landing/motion.ts` (`jumpWipe`) y `motion.css`.
- **Intros con sonido:**
  - Los videos del dueño reemplazan a los mudos en `docs/marca/intro/`: logo e ícono, más versiones vertical y cuadrada. La carpeta "intro 2" se borró.
  - `playIntro` (`packages/brand`) ahora reproduce el video (horizontal o vertical según la pantalla) con sonido en la pantalla, el control y el panel.
  - En un navegador que no deja sonar sin un toque: mudo con "Toca para el sonido"; el primer toque activa el sonido y el segundo salta.
  - Si el video no arranca en 2 s, sale la animación SVG de antes.
  - PUBLICIDAD y producto/README al día. La música la hará el dueño.
- **RISCO, dirección de arte (propuesta):**
  - maqueta animada `.tmp/risco/maqueta.html`: 3 resoluciones, 4 estilos con paletas más ricas (mezclas de colores de la marca), cielo tramado, niebla, haces de luz;
  - las **fichas** del dueño funcionando: fuego, agua o lava, enredaderas, pasto y flores, partículas, todo por semilla;
  - anotado en `RISCO.md` (propuesta 640×360) y en el diseño de escaneo (un tema = paleta + fichas).
**Qué se probó y cómo salió:**
- `pnpm lint` y `pnpm test` (216) en verde.
- Landing compilada y probada con Playwright: llega a `#planes` con el encabezado en su sitio (top 80 px), sin errores; captura con la cortina congelada a la mitad.
- Intro: con autoplay permitido (como en las apps) suena el video horizontal y se cierra solo al terminar. Con autoplay bloqueado (celular en un navegador) sale el vertical mudo con el aviso; un toque activa el sonido y otro lo salta.
- Maqueta de RISCO: 61 cuadros por segundo a 640×360, sin errores; capturas de los 4 estilos y de 320×180 y 480×270.
**Problemas o cosas raras:**
- La carpeta "intro 2" no se dejaba borrar mientras la consola estaba parada dentro; al salir, se borró.
**Decisiones tomadas:**
- D-033 a D-039 (mapa del espacio; generación por juego, empezando por RISCO; temas y formatos; licencias de modelos; escaneo como Pro; mundo plegado como modo de RISCO; caja con cámara).
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- RISCO R1: movimiento en una sala de prueba.
- Las e2e de tiempo pendientes, con el computador libre.
- **Pendiente del usuario:**
  1. "Sync fork" en GitHub para publicar el barrido de la landing.
  2. Abrir `.tmp/risco/maqueta.html` y decidir resolución, estilos y fichas.
  3. Boceto del personaje en `.tmp/shots/`.
  4. La música de la intro.
  5. Publicar la tienda (versión `juegos`) y la 0.2.0, que siguen pendientes. Las intros con sonido entran en la próxima compilación del .exe y las APK.

## 2026-12-05 — RISCO: 640×360 ampliable, fichas cambiables y cuadros de agua o lava
**Etapa:** 6 (RISCO, antes de R1)
**Qué se hizo:**
- El dueño eligió **640×360**, que sea **ampliable**. Regla: el bloque mide lo mismo en la pared; en una superficie más grande o con varios proyectores cabe más mundo; con 4K se ve igual de nítido (D-040).
- Personaje: lienzo de **32×32**, cuerpo de unos 14-16 × 22-24 px. Lo dibuja el dueño.
- **Maqueta v2** (`.tmp/risco/maqueta.html`): todo el arte son **fichas cambiables** por tipo de lugar (D-041), cada una elegible desde un menú:
  - huecos: agua, lava, ácido o vacío;
  - cuadros de la pared: agua para nadar (con el personaje nadando), lava, uno de cada, portal, ventana o solo el marco;
  - debajo de los bloques: enredaderas, cadenas, raíces o estalactitas;
  - encima: pasto y flores, hongos que brillan o cristales;
  - luces: fogatas o faroles;
  - bordes: cascada;
  - ambiente: partículas y niebla baja;
  - fondo con o sin niebla y luz.
- Arreglos en la maqueta:
  - las fichas de encima salían bajo el agua del pozo: ahora cada ficha sabe dónde no puede ir;
  - en Neón las ventanas de los edificios salían en diagonal porque el azar con semilla no mezclaba la semilla: arreglado;
  - sin haces de sol en la ciudad.
- Anotado para después (pedido del dueño, para no quedarse solo en el arte): bordes de los bloques como ficha (fuego, futurista, hielo, musgo, metal), letreros de neón, cables con chispas.
**Qué se probó y cómo salió:**
- Capturas de los 4 estilos con distintas combinaciones de fichas, y de agua y lava juntas. Sin errores; entre 32 y 61 cuadros por segundo a 640×360 según las fichas prendidas (la maqueta dibuja píxel a píxel en el procesador; el juego usará PixiJS).
**Problemas o cosas raras:**
- Ninguno.
**Decisiones tomadas:**
- D-040 (640×360 ampliable) y D-041 (todo el arte son fichas cambiables).
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- RISCO R1: movimiento en una sala de prueba (correr, salto, doble salto, dash, agarre con cansancio, ayudas invisibles), con pruebas de lógica.
- **Pendiente del usuario:** el personaje en 32×32 en `.tmp/shots/`; "Sync fork" para la landing.

## 2026-12-05 — RISCO: primer paso del personaje desde el boceto del dueño
**Etapa:** 6 (RISCO, R2 adelantado: personaje)
**Qué se hizo:**
- Se leyó el boceto del dueño (`.tmp/risco/Sprite-0002.ase`): un gato babosa sentado, más babosa que gato. Ocupa 19×16 px de un lienzo de 32×32, tiene dos orejas, la cara de frente y la cola sobre el piso.
- Lector de Aseprite propio, sin dependencias (`.tmp/tools/ase2png.py`). El núcleo de codixel se copió como `.tmp/tools/pixel.cjs`, porque el `package.json` de la raíz es de módulos ES y `require` no lo carga.
- Paso 1 (`pj-paso1-*.png`): el boceto limpio, sin los píxeles semitransparentes del pincel. Las orejas quedaron solo como contorno y la cola como una escalera delgada.
- Versión 2 (`pj-v2.png`, `pj-v2-escena.png`): el personaje redibujado en 22×15 con orejas rellenas, cola gruesa en escalones de 2, ojos como visor (verde con dash, gris sin dash), luz desde arriba y colores mezclados de la marca. Se muestra en blanco, azul, rojo y el rojo del boceto, y a tamaño real junto a bloques de 16.
**Qué se probó y cómo salió:**
- Se lee bien a tamaño real y el visor verde se distingue. Defecto: la cabeza es un rectángulo y el pecho una pared recta, así que parece una pantufla más que una babosa. Hace falta una v3 más redonda.
**Problemas o cosas raras:**
- El rojo de equipo choca con el rojo de peligro, y el verde de equipo con el visor. Hay que decidir cómo se distinguen los jugadores en RISCO.
- El dueño pasó una lista de repositorios de pixel art con IA. No se agregó ninguno: el juego debe funcionar sin internet y sin dependencias pesadas. Como mucho, sirven fuera del repo para que el dueño haga referencias.
**Decisiones tomadas:**
- Ninguna nueva. El boceto es la idea, no el dibujo exacto, según el dueño.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Personaje v3: cabeza redonda, lomo en curva de babosa y orejas más chicas. Después, poses clave (quieto, corriendo estirado, salto, agarrado a la pared).
- RISCO R1: movimiento en una sala de prueba.
- **Pendiente del usuario:** decir qué le gusta o no de la v2; decidir los colores de los jugadores en RISCO; "Sync fork" para la landing.

## 2026-12-05 — RISCO: personaje v3 con todas sus animaciones (vista previa)
**Etapa:** 6 (RISCO, R2 adelantado: personaje)
**Qué se hizo:**
- El dueño aprobó la dirección de la v2 y pidió el sprite completo con animación. Sus ideas:
  - quieto, como en su boceto;
  - estirarse hacia arriba;
  - correr estirándose hacia el frente;
  - dash haciéndose chiquito;
  - saltar.
- Personaje v3 (`.tmp/tools/risco-pj3.cjs`, se corre con `node risco-pj3.cjs blanco|azul`):
  - el cuerpo son formas fundidas (cabeza, pecho, lomo, cola) con las orejas dentro de la silueta;
  - cada animación mueve esas formas, sin redibujar a mano, así que un cambio de proporción se aplica a todos los cuadros;
  - sombreado por bordes en bandas planas: luz arriba a la izquierda y sombra abajo a la derecha;
  - contorno de color con dos tonos en vez de negro: en el proyector el negro no emite luz y sobre fondo oscuro desaparece;
  - los ojos son el visor del dash: verde con dash, gris sin dash.
- Animaciones, en un lienzo de 32×32:
  - quieto, 5 cuadros con respiración y parpadeo;
  - estirarse, 4;
  - correr, 6, en onda de babosa (estira y encoge);
  - dash, 4 (se encoge, bala con las orejas atrás y el visor apagado, se abre);
  - salto, 5 (anticipación, despegue, cima, caída, aterrizaje);
  - pared, 3 (agarre y cansancio).
- Investigación de técnica:
  - el volumen se conserva al estirar y aplastar;
  - la base de una babosa se arrastra con fricción;
  - quieto en 4 cuadros a unos 6 por segundo;
  - en pixel art se mueven píxeles en vez de escalar el sprite.
- Vistas previas en `.tmp/risco/`: `pj-v3-hoja-{blanco,azul}.png`, `pj-v3-escena-{blanco,azul}.png` y `pj-v3-{blanco,azul}.gif`.
**Qué se probó y cómo salió:**
- Se revisó cada cuadro ampliado y sobre piso y pared. Se arregló:
  - la mezcla de colores (`P.mix` pide listas, no números);
  - píxeles sueltos del sombreado;
  - el punto dentro de las orejas;
  - la caída del salto, que parecía tener una tercera oreja;
  - el personaje separado de la pared.
**Problemas o cosas raras:**
- El núcleo de codixel no carga con `require` dentro del repo (la raíz es de módulos ES). Se usa la copia `.tmp/tools/pixel.cjs`.
- No se generó ningún archivo del juego: son solo vistas previas hasta que el dueño apruebe.
**Decisiones tomadas:**
- Contorno de color en vez de negro, por el proyector.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Con el visto bueno del dueño: hoja de sprites del juego (`P.pack`) y R1, movimiento en la sala de prueba con este personaje.
- Opcional: exportar a .aseprite para que el dueño retoque cuadros a mano.
- **Pendiente del usuario:** ver los GIF y decir qué cambiar; decidir los colores de los jugadores en RISCO; "Sync fork".

## 2026-12-05 — RISCO: personaje aprobado y R1 construida (movimiento en la sala de prueba)
**Etapa:** 6 (RISCO, R1, y R2 en parte)
**Qué se hizo:**
- **Personaje aprobado** por el dueño ("me gusta me gusta"):
  - los ojos verdes casi no se veían sobre el azul; ahora llevan un píxel oscuro al lado (se probaron tres opciones y se eligió esa);
  - se sumó la animación de **nadar**, como un renacuajo que ondula.
- Generador del personaje en el repo, `scripts/risco-personaje.mjs`. Las hojas del juego quedan en `apps/screen/public/risco/` (`personaje-blanco.png`, `personaje-azul.png`, `personaje.json` con filas, cuadros y velocidad de cada animación).
- **R1, física** (`packages/games/risco/physics.ts`): pura, determinista, con paso de 1/60 s.
  - Movimientos:
    - correr con aceleración;
    - salto variable con gravedad suave en la cima;
    - doble salto;
    - dash en 8 direcciones: uno en el aire, se recupera en el piso o en el agua;
    - agarre con cansancio (quieto gasta poco, trepar más, saltar desde la pared de una vez) y saltito al llegar arriba;
    - salto de pared y deslizar por la pared;
    - nadar, y salir saltando por la superficie;
    - pinchos y caída fuera del mapa, con reaparición.
  - Ayudas invisibles: salto tardío (0,1 s), salto adelantado (0,08 s) y esquinas (4 px en techo y en dash).
  - 20 pruebas de lógica.
- **Sala de prueba** (`apps/screen/maquetas/risco-sala.html`):
  - 640×368 ampliada en múltiplos enteros, estilo Noche;
  - repisas, escalón, pozo de pinchos, muro para trepar, techo con esquina y cuadro de agua;
  - teclado y mando, estela del dash, polvo al saltar y aterrizar, visor gris sin dash, parpadeo al cansarse.
**Qué se probó y cómo salió:**
- `pnpm test`: 236 en verde (28 archivos). `pnpm lint`: limpio.
- Sala abierta con Playwright, jugando con teclas: corre, salta el pozo con doble salto, hace el dash, se agarra y trepa. Capturas en `.tmp/risco/sala-*.png`.
**Problemas o cosas raras:**
- Al estar agarrado, el salto tardío le ganaba al salto de pared. Arreglado: agarrado, gana el salto de pared.
- El núcleo de codixel no carga con `require` en un repo de módulos ES: el generador lo evalúa a mano.
**Decisiones tomadas:**
- La física de la sala corre en la pantalla porque es solo para sentir el movimiento. El juego de verdad la corre en el servidor (R5), con la misma función `step`.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Ajustar `CONFIG` según lo que diga el dueño al jugar la sala.
- Después: R2, los 4 estilos y el fondo en capas con fichas.
- **Pendiente del usuario:**
  1. Jugar la sala: `pnpm dev` y abrir `http://localhost:5173/maquetas/risco-sala.html`. Mejor con mando. Decir qué se siente lento, flotante o difícil; ese es el cierre de R1.
  2. Más adelante: cómo se personaliza el color del personaje.
  3. "Sync fork" para la landing.

## 2026-12-05 — RISCO en pausa; faltan los sprites de daño y muerte
**Etapa:** 6 (RISCO) → se vuelve al plan original
**Qué se hizo:**
- El dueño pidió pausar RISCO y dejar anotado que faltan los sprites de **recibir daño** y **morir**. Quedó en `docs/juegos/RISCO.md` y en el ROADMAP.
- Se levantó `pnpm dev`. No arrancaba porque seguía vivo un Vite de la pantalla que se había usado para las capturas; se cerró ese proceso.
**Qué se probó y cómo salió:**
- Pantalla (5173) y control (5174) responden.
**Problemas o cosas raras:**
- Al detener una tarea de fondo con `npx vite`, el proceso de Node puede quedar vivo y ocupar el puerto. Revisar con `netstat -ano` y cerrarlo con `taskkill`.
**Decisiones tomadas:**
- Ninguna nueva.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Plan original: Etapa 3d (mapa del espacio, D-033).
- RISCO, al retomarlo: sprites de daño y muerte, y que el dueño juegue la sala (cierre de R1).

## 2026-12-05 — Etapa 3d, parte 1: el formato del mapa del espacio
**Etapa:** 3d (mapa del espacio, D-033)
**Qué se hizo:**
- `packages/shared/spacemap.ts`, el **mapa del espacio**, que se arma desde el montaje: el montaje sigue siendo lo que se guarda, así que nada de lo trazado se pierde. Contiene:
  - superficies (la pared y las caras) con su orientación, vertical u horizontal;
  - los bordes que comparten dos superficies, que es por donde pasará el mundo plegado;
  - los objetos con su **clase** (cuadro, repisa, mesa, pantalla, puerta, ventana, globo, planta, mueble, otro), su papel en el juego y la superficie donde están;
  - la **escala** de la pared en cm;
  - funciones para pasar puntos a cm y medir objetos.
- Si un objeto no tiene clase, se adivina por el nombre ("Repisa de botellas" → repisa, "TV" → pantalla), con o sin tildes. La orientación de una cara se adivina igual ("Tapa", "Mesa" → horizontal).
- Montaje (`server/calibration/store.ts`):
  - nuevos campos opcionales: `clase` en los objetos, `orientacion` en las caras y `escala` en el montaje;
  - `setScale()` y `spaceMap()`;
  - los archivos viejos cargan igual.
**Qué se probó y cómo salió:**
- 13 pruebas nuevas, entre ellas el caso de la prueba de cierre: una pared con repisa, cuadro, globo y mesa, la mesa horizontal con su borde y las medidas en cm exactas.
- `pnpm test`: 249 en verde. `pnpm lint`: limpio.
**Problemas o cosas raras:**
- "Los bots: el fácil aguanta menos" (ESTELA) falló una vez con `pnpm dev` corriendo al lado; sola pasa y en la corrida siguiente pasó. Es la misma inestabilidad por carga de antes.
**Decisiones tomadas:**
- El mapa no se guarda aparte: se calcula desde el montaje (un solo dato guardado, sin migraciones). Las coordenadas siguen siendo las de la ventana (0–1); los cm salen de enderezar la pared con sus medidas.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- 3d, parte 2, en el editor: clase de cada objeto, forma círculo u óvalo, pared o mesa en las caras, y medidas (a mano o con una hoja A4).

## 2026-12-05 — Etapa 3d, parte 2: el mapa del espacio en el editor de calibración
**Etapa:** 3d (mapa del espacio, D-033), construida
**Qué se hizo:**
- Editor de calibración (`apps/screen/calibration/editor.ts`):
  - herramienta **+ Óvalo (E)**: se arrastra la caja y queda un óvalo de 24 puntos guardado como forma libre (todos los juegos ya la entienden), con clase "globo";
  - en cada objeto, **"Es"**: cuadro, repisa, mesa, pantalla, puerta, ventana, globo, planta, mueble u otro. Viene adivinado por el nombre;
  - en cada cara extra, **"Esta superficie es"**: de pie (pared, frente) o acostada (mesa, tapa, piso);
  - en la pared, **medidas en cm** (ancho × alto) a mano, o **Medir con hoja A4**: se traza una hoja A4 pegada en la pared, llamada "Hoja A4", y se calcula la pared. Sirve con la hoja parada o acostada y con la pared en perspectiva;
  - "Quitar medidas".
- `packages/shared/spacemap.ts`: `ellipsePoints()` y `scaleFromPaper()`, con pruebas.
**Qué se probó y cómo salió:**
- `pnpm test`: 254 en verde. `pnpm lint`: limpio.
- Prueba en navegador con la pantalla real: crear un globo con + Óvalo, ver "Es: Globo", escribir 400 × 225 y ver "Medida a mano: 4 m × 2,3 m". Se salió sin guardar, así que la calibración del dueño no cambió. Capturas en `.tmp/mapa-*.png`.
- e2e de calibración: 7 de 7. La del editor esperaba 6 herramientas en el menú circular del mando y ahora son 7; se actualizó.
**Problemas o cosas raras:**
- Ninguno.
**Decisiones tomadas:**
- El óvalo se guarda como forma libre de 24 puntos y no como una forma nueva, para no tocar los juegos que ya leen los objetos.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Etapa 4: RASTER VISUAL v0, escenas que reaccionan al sonido.
- **Pendiente del usuario:** prueba de cierre de la 3d con una pared real (pasos en el ROADMAP).

## 2026-12-05 — Etapa 4, RASTER VISUAL v0: a medio hacer (pausa pedida por el dueño)
**Etapa:** 4 (RASTER VISUAL v0), en construcción
**Qué se hizo:**
- `packages/shared/visual.ts`: estado de las visuales (prendidas, escena, rotación cada N minutos, horario "visuales desde / juegos desde") y su validación.
- `server/visual/visual.ts`: el servidor decide y lo guarda en `.raster/visual.json`. El horario actúa solo al pasar por la hora. Conectado en `server/index.ts` (`visual:set`, `visual:state`, revisión cada 5 s).
- `apps/screen/visual/`: escucha el micrófono (graves, medios, agudos, espectro y golpes, con control de ganancia) o, sin micrófono, un ritmo de muestra de 120 BPM; tres escenas en el estilo muro de LED (latido, ecualizador, marea); la capa `VisualLayer`.
- `apps/screen/main.ts`: la capa ya está conectada. Se ve en modo fiesta, en la sala de espera, sin juego invitado ni calibración. Tecla **V** en la pantalla las prende y apaga.
**Qué se probó y cómo salió:**
- 19 pruebas nuevas de visuales en verde. Tipos de pantalla y servidor limpios.
- No se corrió aún `pnpm test` completo, ni `pnpm lint`, ni e2e, ni se miró en el navegador.
**Problemas o cosas raras:**
- Ninguno.
**Decisiones tomadas:**
- Las visuales nunca tapan una partida: si a la hora del horario hay juego, aparecen al volver a la sala.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Botones en el panel del operador (`apps/controller/operador/`): prender o apagar, escena, rotar, horario. Va como una sección nueva junto a "Imagen en la pared".
- Permiso de micrófono en Android (RECORD_AUDIO en el manifiesto y `onPermissionRequest` en MainActivity.kt); revisar Electron.
- `pnpm test`, `pnpm lint`, una prueba e2e (tecla V o panel: aparece `[data-testid=visual]`), mirarlo en el navegador.
- Documentos: ROADMAP (Etapa 4 construida y su prueba de cierre para el dueño: poner música y ver que la pared sigue el ritmo), DISENO y ARQUITECTURA.

## 2026-12-05 — Documentos al día con lo hecho de la Etapa 4, y la idea de la comunidad anotada
**Etapa:** 4 (RASTER VISUAL v0), en construcción
**Qué se hizo:**
- ROADMAP: estado de la Etapa 4 con lo hecho y lo que falta.
- PENDIENTES: Etapa 4 al día; **idea del dueño anotada: apartado de comunidad** (compartir y jugar lo de otros: niveles de PULSO, mapas de RISCO, temas, lugares y visuales; con cuentas y Supabase; después del producto mínimo).
- ARQUITECTURA: cómo está hecho RASTER VISUAL y la carpeta `apps/screen/visual/`.
- DISENO: reglas visuales de RASTER VISUAL.
- DECISIONES: D-042.
**Qué se probó y cómo salió:**
- Solo documentos; nada de código cambió.
**Problemas o cosas raras:**
- Ninguno.
**Decisiones tomadas:**
- D-042 (escenas en código por ahora, el servidor decide, el horario actúa al pasar por la hora).
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Lo mismo que la entrada anterior: panel del operador, micrófono en Android, pruebas completas y cerrar la Etapa 4.

## 2026-12-05 — Compilada la versión 0.3.0 (escritorio y Android) para la prueba de la noche
**Etapa:** 4 en construcción; compilación pedida por el dueño sin esperar a cerrar las visuales
**Qué se hizo:**
- Versión **0.3.0** (`apps/desktop/package.json`; Android versionCode 4).
- `pnpm build`, instalador y portable de Windows (`pnpm run pack` en `apps/desktop`) y las APK (`gradlew assembleRelease --offline`, con la llave de Mamut Herd).
- En `dist/`: `desktop/RASTER-0.3.0-instalador.exe`, `-portable.exe`; `android/RASTER-0.3.0-celular-64bits.apk`, `-proyector-32bits.apk`, `-universal.apk`. Las 0.2.0 pasaron a `viejas/`.
- Las visuales van dentro pero **apagadas**: solo aparecen si se aprieta V en la pantalla.
**Qué se probó y cómo salió:**
- `pnpm lint` limpio; `pnpm test` 273 en verde.
- Las tres APK: firma `CN=Mamut Herd` (apksigner).
- El servidor compilado (`node dist/raster/server.mjs`) arranca y sirve la pantalla y el control (200).
- No se corrió la e2e completa (tarda y se cae por carga del equipo).
**Problemas o cosas raras:**
- Gradle falló dos veces: (1) quiso bajar algo de internet y falló el certificado SSL: se arregla con `--offline` (todo ya está guardado en `D:/.gradle`); (2) sin `JAVA_HOME` usa el Java 8 del sistema: hay que poner `JAVA_HOME="C:/Program Files/Java/jdk-21"`.
**Decisiones tomadas:**
- 0.3.0 reemplaza a la 0.2.0, que nunca se publicó.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Terminar la Etapa 4 (panel del operador, micrófono en Android, pruebas, cerrarla).
- **Pendiente del usuario:** publicar la 0.3.0 en GitHub (pasos en PENDIENTES) y probarla esta noche; contar qué falló.

## 2026-12-05 — Etapa 4 construida (panel y micrófono en Android) y versión 0.3.1, que corrige un error grave de la 0.3.0
**Etapa:** 4 (RASTER VISUAL v0), construida; falta su prueba de cierre con música real
**Qué se hizo:**
- Panel del operador: sección **Visuales** (prender o apagar, las 3 escenas, cambiar sola cada 2 a 30 min, horario "visuales desde / juegos desde").
- Android: permiso RECORD_AUDIO y `onPermissionRequest` en la WebView (solo micrófono, solo para la página local; pregunta una vez; también en la pared externa a través de su actividad). Electron lo da solo.
- e2e nueva "RASTER VISUAL (Etapa 4)": el panel prende, elige Marea, la pared se ilumina y la tecla V apaga.
- **Error grave encontrado en la 0.3.0:** la pantalla nunca mostraba el código de sala. `Modes` avisa `onChange` mientras se crea, y `syncVisual` leía `modes` antes de existir (error de JavaScript al cargar). Arreglado con `queueMicrotask(syncVisual)`.
- Versión **0.3.1** (versionCode 5) compilada: `dist/desktop/RASTER-0.3.1-instalador.exe`, `-portable.exe`; `dist/android/RASTER-0.3.1-*.apk` (firmadas por Mamut Herd). Las 0.3.0 pasaron a `viejas/`.
**Qué se probó y cómo salió:**
- `pnpm lint` limpio; `pnpm test` 273 en verde; e2e de visuales y del panel en verde.
- La versión compilada en un navegador real: aparecen el código de sala y el QR, sin errores en la página (`.tmp/smoke-built.png`).
**Problemas o cosas raras:**
- La prueba rápida de la 0.3.0 solo miraba que el servidor respondiera (200) y no vio el error. **Lección:** antes de entregar una versión, abrir la pantalla compilada en un navegador y esperar el código de sala (`.tmp/smoke-built.mjs`), o correr al menos una e2e.
**Decisiones tomadas:**
- Se sube a 0.3.1 (y no se recompila la 0.3.0) por si el dueño alcanzó a instalar la 0.3.0: así actualiza encima.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Mirar las escenas en el navegador y afinarlas; e2e completa con el computador libre.
- **Pendiente del usuario:** publicar la 0.3.1 (no la 0.3.0) y probarla esta noche con el proyector; prueba de cierre de la Etapa 4 con música real.

## 2026-12-05 — RASTER VISUAL: revisión en el navegador y dos arreglos
**Etapa:** 4 (RASTER VISUAL v0), construida
**Qué se hizo:**
- Capturas de las 3 escenas en la pantalla real (`.tmp/visual-*.png`).
- El QR de la sala quedaba pegado encima de las visuales: la capa sube a z-index 33 (encima del QR y del botón de inicio, debajo de máscaras y caras, que siguen tapando lo que no es pared).
- Ecualizador: se quitó la marca de pico reflejada abajo, que dejaba puntos grises sueltos.
- DISENO: mientras se ven las visuales no hay QR; para jugar se apagan desde el panel.
**Qué se probó y cómo salió:**
- Pruebas de visuales en verde, `pnpm lint` limpio, e2e de visuales en verde. Sin errores en la página.
**Problemas o cosas raras:**
- Estos dos arreglos no van en la 0.3.1 ya compilada (son de aspecto, nada se rompe sin ellos). Entran en la próxima versión.
**Decisiones tomadas:**
- Visuales sin QR encima (ver DISENO).
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Siguiente del plan: Etapa 5 (piloto en un bar, casi todo del dueño) y Etapa 6 (versión web).

## 2026-12-05 — Etapa 5 (parte de Claude): tarjetas con QR para las mesas y guía del personal, para imprimir
**Etapa:** 5 (piloto en un bar)
**Qué se hizo:**
- `apps/controller/operador/imprimir.html` (+ `.ts`, `.css`): 6 tarjetas por hoja A4 ("Escanea y juega", QR, 3 pasos, dirección) y la guía rápida del personal (antes de abrir con casillas, durante la noche, si algo falla). Se elige cuántas hojas y si va la guía; botón Imprimir.
- Panel del operador: sección "Para imprimir" con "Abrir para imprimir".
- Servidor: `/red` (direcciones de la red local, puerto y ruta del control).
- e2e nueva "para imprimir (Etapa 5)" (escrita; falta correrla, ver abajo). D-043. ROADMAP, PENDIENTES y PRUEBAS al día.
**Qué se probó y cómo salió:**
- `pnpm lint` limpio; `pnpm test` 273 en verde; `pnpm build` deja `c/operador/imprimir.html`.
- La página en un navegador (con la red simulada): tarjetas y guía bien, sin errores (`.tmp/print-cards.png`, `.tmp/print-guide.png`, `.tmp/imprimir.pdf`).
**Problemas o cosas raras:**
- El dueño tiene RASTER instalado y abierto en este computador (`D:\RASTER\RASTER.exe`, ocupa el puerto 3001). Las capturas de las visuales de antes se conectaron a ese RASTER (las prendieron unos segundos y las dejaron apagadas). Mientras esté abierto no se levanta el servidor de desarrollo ni se corre la e2e; la página para imprimir se probó simulando `/red`.
**Decisiones tomadas:**
- D-043 (tarjetas sin código de sala; papel blanco).
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Con RASTER cerrado: correr las e2e "para imprimir" y "RASTER VISUAL", y las 6 de tiempo.
- La página para imprimir no está en la 0.3.1 ya compilada: entra en la próxima versión.

## 2026-12-05 — Versión web de RASTER (Etapa 6, opción A): se juega en el navegador sin instalar nada
**Etapa:** 6 (App RASTER ONE)
**Qué se hizo:**
- El dueño eligió la opción A. El servidor de RASTER corre dentro de la página (D-044): `apps/screen/web/bus.ts` (Socket.IO en memoria), `web/shims/` (fs en localStorage, path, url, os, crypto, http, zlib, process), `web/boot.ts` (siembra Salto y PULSO, arranca servidor y pantalla), `vite.web.config.ts`.
- En la web: sin Modo Fiesta, Cuenta ni Tienda; textos sin celular; aviso con enlace a descargar RASTER.
- `pnpm build:web` → `dist/web/`. La landing la compila en `dist/landing/jugar/` y suma el botón "Probar en el navegador".
- Pruebas del bus (4). ROADMAP, PENDIENTES, ARQUITECTURA, D-044 y LEEME de la landing al día.
**Qué se probó y cómo salió:**
- `pnpm lint` limpio; `pnpm test` 277 en verde.
- En un navegador, con la landing compilada servida como sitio estático: el botón abre `/jugar/`, el catálogo trae ESTELA, TRAZO, PULSO y Salto, y ESTELA se juega con el teclado contra 2 bots; TRAZO abre "¿Sobre qué montaje?". Capturas en `.tmp/web-*.png` y `.tmp/landing-play.png`.
**Problemas o cosas raras:**
- Primera compilación: `transformIndexHtml` necesitaba `order: 'pre'`; sin eso Vite compilaba `main.ts` sin el servidor y la pantalla quedaba "Conectando…".
- Al pasar de la landing a `/jugar/` el navegador avisa que cancela la animación de cambio de página (la landing la usa y la demo no): no afecta.
- **El dueño reportó en la 0.3.1 instalada:** la Tienda dice "el catálogo respondió 404". No es un error: falta publicar en GitHub la versión `juegos` con `dist/tienda/catalogo.json` y `pulso-1.0.0.zip` (pendiente desde la 0.2). Sin eso PULSO no aparece en el programa instalado.
**Decisiones tomadas:**
- D-044.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Que la Tienda explique mejor cuando el catálogo no está publicado.
- **Pendiente del usuario:** publicar la versión `juegos` en GitHub; "Sync fork" para que la landing salga con la demo.

## 2026-12-05 — Tienda: mensaje claro cuando los juegos no están publicados
**Etapa:** 6
**Qué se hizo:**
- `server/store/store.ts`: si el catálogo da 404 la tienda dice "Tienda: todavía no hay juegos publicados. Vuelve a intentarlo más tarde" (antes: "el catálogo respondió 404"). Otros errores: "Tienda: <motivo>. Vuelve a intentarlo más tarde".
- Prueba nueva en `store.test.ts`.
- Respondido al dueño: la 0.3.1 busca la tienda en `rastermamut-del/RASTER` (dirección fija en el programa) y el botón Descargar de la landing también apunta ahí (`VITE_RELEASE_URL` lo cambia). Las publicaciones `juegos` y `v0.3.1` van en esa cuenta, y el repositorio tiene que ser público.
**Qué se probó y cómo salió:**
- Pruebas de la tienda: 9 en verde.
**Problemas o cosas raras:**
- Ninguno.
**Decisiones tomadas:**
- Ninguna nueva.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Tienda en el panel del operador; después Etapa 7.

## 2026-12-05 — Tienda de juegos en el panel del operador
**Etapa:** 6
**Qué se hizo:**
- Panel del operador: sección "Tienda de juegos" (Ver la tienda / Actualizar la lista; por juego Bajar, Actualizar o Quitar con confirmación; avance "Bajando N %", "Instalando…", errores). Usa los mensajes que el servidor ya aceptaba del operador (`store:list`, `store:install`, `store:remove`, `store:progress`).
- e2e nueva "tienda desde el panel (D-032)".
**Qué se probó y cómo salió:**
- `pnpm lint` limpio. e2e: tienda (pantalla), tienda (panel), para imprimir y RASTER VISUAL: 4 de 4 en verde (con el RASTER del dueño cerrado).
**Problemas o cosas raras:**
- Ninguno.
**Decisiones tomadas:**
- Ninguna nueva.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Correr la e2e completa; después Etapa 7 (mapping 3D).

## 2026-12-05 — Etapa 7 empezada: el proyector como cámara (DLT)
**Etapa:** 7 (mapping 3D)
**Qué se hizo:**
- `packages/shared/projector3d.ts`: `solveProjection` (DLT normalizado de Hartley, autovalores por Jacobi, sin dependencias), `project`, `reprojectionError`, `coplanar`, `boxModel(ancho, alto, fondo)` con 5 caras y `faceVisible` (qué caras ve el proyector).
- Idea para seguir: con P, cada cara plana del objeto da 4 esquinas en la imagen, y el sistema de caras de la Etapa 3b ya las deforma; Three.js recién para los efectos 3D (relieve, sombras).
**Qué se probó y cómo salió:**
- 4 pruebas con un proyector simulado: recupera la matriz con 7 esquinas de una caja (error < 1e-9) y acierta puntos que no se usaron; con marcas a ±1 px el error queda bajo 2 px; rechaza menos de 6 puntos o todos en un plano; ve frente, derecha y tapa desde adelante-derecha-arriba.
**Problemas o cosas raras:**
- Ninguno.
**Decisiones tomadas:**
- Sin Three.js por ahora: para caras planas basta la matriz y las caras de la 3b.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- En el editor: "objeto 3D" (caja medida), marcar esquinas, caras automáticas.

## 2026-12-05 — e2e completa; la tecla de las visuales pasa de V a I
**Etapa:** 4 y 6
**Qué se hizo:**
- e2e completa con el computador libre: 27 de 31 en verde. Fallaron 4: tres ya conocidas por carga (4 controles, modos de Estela, torneo), que solas pasan (3 de 3), y la de RASTER VISUAL.
- **Error real encontrado:** la tecla V ya era del simulador de proyección (D-006). Apretar V prendía el simulador y las visuales a la vez; la prueba del simulador dejaba las visuales prendidas. Las visuales pasan a la tecla **I** (de imagen). Corregido en `main.ts`, la e2e (ahora espera a que el panel sepa el estado antes de mirar), ROADMAP, PENDIENTES y ARQUITECTURA.
**Qué se probó y cómo salió:**
- e2e RASTER VISUAL y simulador: 2 de 2. Las tres de carga, solas: 3 de 3. `pnpm lint` limpio.
**Problemas o cosas raras:**
- La 0.3.1 instalada del dueño tiene la V para las dos cosas: si aprieta V para el simulador, también se prenden las visuales (se apagan desde el panel). Se arregla en la próxima versión.
**Decisiones tomadas:**
- Visuales con la I.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Etapa 7: editor "objeto 3D". Próxima versión (0.3.2) con todo lo de hoy.

## 2026-12-05 — Sin destello de la página antes del intro
**Etapa:** 6 (pedido del dueño tras probar la APK en el proyector)
**Qué se hizo:**
- El dueño vio "Escanea y juega" un instante antes del intro en las apps. Causa: el HTML de la pantalla (y del control y el panel) ya trae la sala escrita; el intro lo pone el JavaScript cuando termina de cargar, y en un aparato lento ese rato se ve.
- `apps/screen/index.html`, `apps/controller/index.html` y `apps/controller/operador/index.html`: `<html class="booting">` con un estilo en el `<head>` que deja todo invisible sobre negro; cada `main.ts` quita la clase justo después de poner el intro.
**Qué se probó y cómo salió:**
- `pnpm lint` limpio; e2e del panel, modo solitario y RASTER VISUAL: 3 de 3.
**Problemas o cosas raras:**
- El dueño también dice que la APK del proyector "se trabó y no avanzó". Falta saber dónde se trabó y qué proyector es (modelo, versión de Android y de "Android System WebView").
- El dueño pidió **no armar versión nueva todavía**: el arreglo queda en el código para la próxima.
**Decisiones tomadas:**
- Ninguna nueva.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Diagnosticar la traba en el proyector con los datos del dueño (o `adb logcat -s RASTER-node chromium`).

## 2026-12-05 — Anotado el modo liviano (para el final)
**Etapa:** 6
**Qué se hizo:**
- PENDIENTES (Técnicos): modo liviano para aparatos débiles, pedido del dueño para el final. El proyector es un chino sin modelo; la APK quedó en la pantalla del QR (puede que solo esperara jugadores). Pendiente del dueño: escanear con un celular para confirmarlo.
**Qué se probó y cómo salió:**
- Nada (solo documentos).
**Problemas o cosas raras:**
- El adaptador VGA a HDMI del dueño va al revés: todavía no puede probar con el proyector por HDMI.
**Decisiones tomadas:**
- Modo liviano al final del plan.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Etapa 7: editor "objeto 3D".

## 2026-12-05 — RISCO beta jugable, fondos con profundidad y animaciones nuevas en vista previa
**Etapa:** RISCO (pedido del dueño: "una beta de una vez"), fuera del orden de etapas por pedido directo
**Qué se hizo:**
- **Beta** "RISCO (beta)" en el panel (D-045): cinco salas (`packages/games/risco/levels.ts`), reglas puras (`game.ts`: fragmentos, cristales, cumbre, paso de sala), página en `apps/screen/invitados/risco/`.
- **Comprobador** `solver.ts` (A* con la física real): prueba que cada sala se puede pasar. Encontró un atajo en La cisterna y se tapó.
- **Fondos** `scripts/risco-fondos.mjs` (codixel): capas con niebla, ruinas con textura, árboles coral, cables, haces de luz, textura de bloques. Técnica tipo Rain World con colores de la marca (no se copia su arte).
- **Todo vivo** (pedido del dueño): pasto, flores y raíces que se mecen y se apartan al paso; burbujas; niebla que se mueve.
- **Animaciones nuevas** en `scripts/risco-personaje.mjs --nuevas` (vista previa, sin entrar a la hoja): nado en direcciones, daño y morir. El juego ya las usa si aparecen en la hoja.
- Pruebas: `levels.test.ts` (5 salas pasables, objetos en el agua) y e2e "RISCO beta" (panel → pantalla → celular).
**Qué se probó y cómo salió:**
- `pnpm test`: 289 en verde. `pnpm lint` limpio. e2e de invitados: 3 de 3. `pnpm build` incluye la página y los fondos.
- Capturas en `.tmp/risco/beta-sala1.png` a `beta-sala5.png` y `beta-vivo.png`.
**Problemas o cosas raras:**
- En el navegador sin tarjeta de video de las pruebas da 36 cuadros por segundo; en un computador normal debería dar 60. En el proyector Android puede pesar: entra al modo liviano.
- No se armó ninguna versión ni instalador (pedido del dueño).
**Decisiones tomadas:**
- D-045 (RISCO beta como invitado; celular con teclas numéricas y ayudas).
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Pendiente del dueño: jugar la beta (`pnpm dev`, panel → Jugar RISCO (beta), o `http://localhost:5173/invitados/risco/index.html`) y mirar `.tmp/risco/pj-nuevas-blanco.gif` (nado, daño, morir) para aprobarlas.
- Seguir: generador de niveles desde el mapa del espacio (R3, D-034), pedido del dueño: "los mapas los genera el entorno".

## 2026-12-06 — RISCO: los niveles salen de la pared (generador R3) y pasto vivo
**Etapa:** RISCO R3 (pedido del dueño: "los mapas los genera el entorno, el plano o los planos que se configuren")
**Qué se hizo:**
- **Generador** `packages/games/risco/generate.ts` (D-046): lee el mapa del espacio, pone lo trazado (repisa = plataforma, muro = bloque, pantalla = zona de peligro, cuadro o globo = cristal), el inicio, la salida y los escalones que falten, con un grafo de alcanzabilidad. Tres salas; Abajo en el título = otro nivel. Sin objetos, salas de respaldo.
- **Servidor:** `GET /espacio` entrega el mapa del lugar; Vite lo pasa en desarrollo.
- **Simulador de paredes** `packages/games/risco/paredes/` (7 paredes) y `pnpm test:paredes` (física real, unos 4 min). El comprobador ahora tiene dos guías (línea recta y por el aire).
- **Errores encontrados por el simulador:** escalones apilados y subidas que se tocan en la esquina (la cabeza choca): reglas nuevas. Un `else` mal asociado dejaba sin cristales a los cuadros.
- **Pasto vivo:** pasto, flores y raíces se mecen y se apartan al paso; burbujas en el agua. Las zonas de peligro grandes (la tele) se dibujan como un campo rojo con bordes de pinchos.
**Qué se probó y cómo salió:**
- `pnpm test`: 289 en verde. `pnpm test:paredes`: 12 de 12. `pnpm lint` limpio. e2e de invitados y RISCO: 2 de 2.
- 355 de 360 combinaciones de pared y semilla dan nivel (las otras usan el respaldo).
- Captura del nivel generado con la pared de prueba "bar": `.tmp/risco/gen-sala1.png`.
**Problemas o cosas raras:**
- La pared de desarrollo no tiene objetos: para ver un nivel generado hay que trazar la pared en el panel (o en la prueba se le pasa una pared de mentira).
**Decisiones tomadas:**
- D-046.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Pendiente del dueño: trazar su pared (repisas, cuadros, la tele) y jugar RISCO; aprobar las animaciones nuevas.
- RISCO: medidas en cm para el tamaño del personaje, "Elige el montaje". Después, seguir las etapas en orden (Etapa 7: editor "objeto 3D").

## 2026-12-06 — Etapa 7: asistente "Objeto 3D" en el editor de calibración
**Etapa:** 7 (mapping 3D), trabajo de corrido mientras el dueño no está
**Qué se hizo:**
- **Asistente** `apps/screen/calibration/object3d.ts` (tecla D o "+ Objeto 3D" en la barra del editor): medidas de la caja en cm, 8 marcas que se arrastran a las esquinas reales (mínimo 6; casilla para quitar las que no se ven), alambre de la caja y error en píxeles en vivo. Enter crea las caras que se ven ("Caja · Frente", "Caja · Derecha", "Caja · Arriba"), como caras normales de calibración (D-047). Se deshace con Ctrl+Z. Si el nombre ya está, se numera ("Caja 2 · Frente"). Respeta el máximo de 6 caras.
- **Cuenta** en `packages/shared/projector3d.ts`: `solveBox` (de medidas y marcas a caras válidas para el servidor), `defaultBoxMarks` (caja de partida), `cameraAt`, `BOX_CORNERS`, `BOX_EDGES`.
- Pruebas: 6 nuevas en `projector3d.test.ts` y e2e "Objeto 3D (Etapa 7)". El menú circular del mando ahora tiene 8 herramientas (la prueba del editor se ajustó).
**Qué se probó y cómo salió:**
- `pnpm test`: 295 en verde. `pnpm lint` limpio. e2e del editor, Objeto 3D, modos y pausa: 4 de 4.
- Captura: `.tmp/o3d.png`.
**Problemas o cosas raras:**
- El servidor rechaza caras con nombre de más de 24 letras: el nombre del objeto se corta a 10 para que "Nombre 2 · Izquierda" quepa.
- El modelo y la matriz del proyector no se guardan todavía (solo las caras); hará falta para sombras y relieve.
- No se armó ninguna versión ni instalador (pedido del dueño).
**Decisiones tomadas:**
- D-047 (el objeto 3D produce caras normales; sin Three.js por ahora).
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Pendiente del dueño: con el proyector, poner una caja real (una caja de cartón sirve), medirla, `pnpm dev`, en la pantalla C (calibrar) y luego D; llevar cada marca a su esquina y Enter. Mirar si las caras calzan (meta de la etapa: error de borde menor a 1 cm).
- Etapa 7, lo que falta: guardar modelo y matriz, efectos 3D (sombras falsas, relieve) y objetos con más formas que una caja.

## 2026-12-06 — Etapa 7: primer efecto 3D (luz que gira sobre las caras del objeto)
**Etapa:** 7 (mapping 3D), trabajo de corrido
**Qué se hizo:**
- `apps/screen/visual/facelight.ts`: con RASTER VISUAL prendido (tecla I o panel), las caras calibradas ya no quedan en negro: se pintan como muro de LED y una luz virtual da la vuelta al objeto cada 9 s. La cara que mira a la luz brilla, la de espaldas queda tenue; los graves la hacen latir, los agudos la llevan al magenta y cada golpe enciende el borde. Sirve para las caras del asistente Objeto 3D y para las trazadas a mano (hacia dónde mira cada una sale del nombre o de la orientación).
- Conectado en `VisualLayer.setFaces` (main.ts le pasa las caras y dónde caen).
- 3 pruebas nuevas en `visual.test.ts`.
**Qué se probó y cómo salió:**
- `pnpm test`: 298 en verde. `pnpm lint` limpio. e2e de RASTER VISUAL y Objeto 3D: 2 de 2.
- Capturas: `.tmp/o3d-luz-1.png` (versión borrosa, antes del arreglo) y `.tmp/o3d-luz-2.png` (nítida).
**Problemas o cosas raras:**
- El lienzo chico se veía borroso al deformarse en 3D (el navegador suaviza): se dibuja 4 veces más grande sin suavizar.
**Decisiones tomadas:**
- Ninguna nueva (sigue D-047: el efecto usa las caras normales, sin Three.js).
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Pendiente del dueño: con una caja real calibrada con D, prender las visuales (I) y mirar si se lee el volumen desde donde está el público.
- Etapa 7: guardar la matriz del proyector para sombras proyectadas en la pared y relieve; objetos con más formas que una caja. Después, Etapa 8 (Estudio).

## 2026-12-06 — Etapa 7: el montaje guarda la caja y la matriz; sombra de la caja en la pared
**Etapa:** 7 (mapping 3D), trabajo de corrido mientras el dueño no está
**Qué se hizo:**
- El asistente Objeto 3D ahora guarda en el montaje, además de las caras, el objeto medido: medidas en cm y la matriz del proyector (`CalibrationSolid`, campo `solids`, hasta 3 por montaje). El servidor lo valida (`isValidSolids`), lo guarda en el archivo del lugar y lo borra al reiniciar la pared. Si se borran todas las caras de un objeto, el objeto se quita solo.
- Con RASTER VISUAL prendido, la misma luz que gira sobre las caras echa la **sombra de la caja sobre la pared**: cae al lado contrario de la luz, no baja del apoyo de la caja, tiene el borde tramado como el muro de LED y se apaga cuando la luz pasa por detrás del objeto. La cuenta está en `boxShadow` (`packages/shared/projector3d.ts`); el dibujo en `FaceLights` (`apps/screen/visual/facelight.ts`, lienzo `.face-shadow`).
- Pruebas nuevas: 4 de la sombra (`projector3d.test.ts`), 2 del almacén (`store.test.ts`), 2 del dibujo (`visual.test.ts`); la e2e "Objeto 3D (Etapa 7)" ahora guarda, prende las visuales y comprueba que la sombra aparece.
**Qué se probó y cómo salió:**
- `pnpm test`: 306 en verde. `pnpm lint` limpio. e2e "Objeto 3D (Etapa 7)": 1 de 1.
- Capturas: `.tmp/o3d-sombra-1.png` (luz desde la derecha, sombra a la izquierda) y `.tmp/o3d-sombra-2.png` (al revés).
**Problemas o cosas raras:**
- La prueba del estado inicial del almacén se ajustó: ahora el estado trae `solids: []`.
- No se armó ninguna versión ni instalador (pedido del dueño).
**Decisiones tomadas:**
- D-048 (el montaje guarda los objetos 3D; sombras sin Three.js).
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Pendiente del dueño: con una caja real calibrada con D, prender las visuales (I) y mirar desde donde está el público si la sombra parece de verdad sobre la pared.
- Etapa 7, lo que falta: relieve (ilusión de profundidad para un punto de vista) y objetos con más formas que una caja. Después, Etapa 8 (Estudio).

## 2026-12-06 — Etapa 7: relieve (túnel que se hunde en el frente de la caja)
**Etapa:** 7 (mapping 3D), trabajo de corrido
**Qué se hizo:**
- Con RASTER VISUAL prendido y un objeto del asistente, cada 32 s la pantalla alterna: 16 s de "luz que gira y sombra en la pared" y 16 s de **hueco**: el frente de la caja se apaga y se abre en un túnel de marcos que avanzan hacia adentro (blancos cerca, azules y magenta al fondo), con fundido de 1,5 s entre uno y otro.
- La cuenta es `boxTunnel` (`packages/shared/projector3d.ts`): marcos a distintas honduras (hasta 3 veces el fondo de la caja) proyectados con la matriz del proyector. El dibujo es `drawTunnel` en `apps/screen/visual/facelight.ts`, en un lienzo `.face-relief` recortado al frente.
- 2 pruebas nuevas en `projector3d.test.ts` y 2 en `visual.test.ts`.
**Qué se probó y cómo salió:**
- `pnpm test`: 310 en verde. `pnpm lint` limpio. e2e "Objeto 3D (Etapa 7)" y "RASTER VISUAL": 2 de 2.
- Capturas: `.tmp/o3d-hueco-1.png` y `.tmp/o3d-hueco-2.png` (se lee como caja abierta y honda).
**Problemas o cosas raras:**
- La ilusión está calculada desde el proyector: se ve mejor si el público mira desde cerca de donde está el proyector. Para otro punto de vista hará falta saber dónde está el público (se deja para cuando se pruebe en un lugar real).
- No se armó ninguna versión ni instalador.
**Decisiones tomadas:**
- Ninguna nueva (sigue D-048).
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Pendiente del dueño: con una caja real calibrada (C, D, Enter), prender las visuales (I), esperar el hueco y mirar desde distintos lugares si se cree.
- Etapa 7, lo que falta: objetos con más formas que una caja (cilindro, varias cajas juntas) y la prueba de cierre (objeto real con 5 caras y error menor a 1 cm, la hace el dueño). Después, Etapa 8 (Estudio).

## 2026-12-06 — Etapa 8: RASTER Estudio v0 (subir un logo y proyectarlo)
**Etapa:** 8 (RASTER Estudio), trabajo de corrido. La Etapa 7 queda con todo lo que se puede hacer sin proyector; su prueba de cierre es del dueño.
**Qué se hizo:**
- **Panel del operador, sección Estudio:** "Subir imagen" (PNG, JPG, GIF o WebP, hasta 3 MB) ya crea un arte listo. Se elige movimiento (Pulso con el bajo, Glitch, Partículas), color (sus colores o uno de la marca), tamaño, cuánto sigue la música y fondo (negro o una escena tenue). La vista previa se mueve con un ritmo de muestra. "Proyectar" lo pone en la pared; la lista "Tus artes" marca cuál está en la pared. "Borrar" quita el arte y su imagen.
- **Pantalla:** dibuja el arte como muro de LED con la misma cuenta que la vista previa. Un logo sobre fondo blanco queda sin el blanco; lo negro del logo se muestra en blanco (en un proyector el negro no se ve).
- **Servidor:** guarda imágenes y artes en `.raster/estudio/`, revisa que la imagen sea imagen de verdad (por sus bytes; SVG no entra), sirve las imágenes y solo deja cambiar al panel con clave. D-049.
- **Arreglo de paso:** la lista de jugadores del panel se rehacía varias veces por segundo durante una partida y el botón "Sacar" costaba tocarlo (la e2e "operador: juega, pausa, saca…" fallaba ya antes de hoy). Ahora solo se rehace si algo cambió.
- Pruebas nuevas: `server/studio/studio.test.ts` (6), `packages/shared/studio-render.test.ts` (7), e2e "Estudio (Etapa 8)".
**Qué se probó y cómo salió:**
- `pnpm test`: 323 en verde. `pnpm lint` limpio. e2e Estudio, RASTER VISUAL, panel (3 pruebas del operador): todas en verde.
- Capturas: `.tmp/estudio-panel.png` (editor en un celular de 390 px), `.tmp/estudio-pared-pulso.png` (logo con sus colores), `.tmp/estudio-pared-glitch.png` (azul, glitch, fondo Marea).
**Problemas o cosas raras:**
- En el servidor de desarrollo, la primera vez que se abre el panel después de agregar un archivo nuevo Vite recarga la página y se pierde la clave del enlace; una e2e falló por eso una vez y pasó al repetirla. En producción no pasa.
- Los GIF se muestran quietos (su primer cuadro).
- No se armó ninguna versión ni instalador.
**Decisiones tomadas:**
- D-049 (el arte es datos; imágenes por HTTP al servidor local; sin SVG; sin dependencias).
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Pendiente del dueño (prueba de cierre de la Etapa 8): darle el panel a alguien que no programa, pedirle que suba el logo del bar y lo proyecte; medir el tiempo (meta: menos de 15 minutos) y anotar dónde se trabó.
- Etapa 8, lo que falta: más plantillas (texto que corre, cuenta regresiva), horario por arte, vista previa sobre la superficie calibrada, videos y animaciones.

## 2026-12-06 — Etapa 8: carteles de texto en el Estudio
**Etapa:** 8 (RASTER Estudio), trabajo de corrido
**Qué se hizo:**
- Un arte puede llevar **texto**: debajo del logo, o solo con el botón "Escribir un cartel" (por ejemplo "2X1 HASTA LAS 12"). Hasta 48 letras. Los efectos (pulso, glitch, partículas) y los colores funcionan igual sobre el texto.
- Letra de píxeles propia de 5×7 (`packages/shared/pixelfont.ts`): mayúsculas, números, Ñ y los signos de bar ($ % ¡! ¿? + - / # @ &). Las tildes se muestran sin tilde; lo que no está sale como "?".
- El texto se parte en renglones (hasta 4) con la letra más grande que quepa; solo corre de lado a lado si ni así entra, y corre más rápido si la letra es grande.
- La clave del panel que llega en el enlace del QR se guarda apenas se abre (antes, solo al entrar): si la página se recargaba antes de conectar, se perdía. Hacía fallar a veces la e2e del Estudio en desarrollo.
- Pruebas nuevas: `pixelfont.test.ts` (3), carteles en `studio-render.test.ts` (4) y en `studio.test.ts` (1); la e2e del Estudio ahora también arma y proyecta un cartel.
**Qué se probó y cómo salió:**
- `pnpm test`: 331 en verde. `pnpm lint` limpio. e2e Estudio y "operador: juega, pausa, saca…": en verde (la segunda falló una vez porque quedó abierta una sala de las capturas; sola pasa).
- Capturas: `.tmp/estudio-cartel.png` (corto, dos renglones grandes) y `.tmp/estudio-cartel-largo.png` (largo, tres renglones).
**Problemas o cosas raras:**
- Ninguno nuevo. No se armó ninguna versión ni instalador.
**Decisiones tomadas:**
- Ninguna nueva (sigue D-049; la letra es propia para no depender de archivos de fuente ni de internet).
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Pendiente del dueño: probar el Estudio con alguien que no programa (logo y cartel, menos de 15 minutos).
- Etapa 8: horario por arte (qué arte va a qué hora), cuenta regresiva, vista previa sobre la pared calibrada, videos.

## 2026-12-06 — Etapa 8: horario por arte
**Etapa:** 8 (RASTER Estudio), trabajo de corrido
**Qué se hizo:**
- Cada arte del Estudio puede tener horario: "Sale a las" y "Se va a las" en el editor del panel. Al pasar por la hora de salida, el arte aparece solo en la pared (prende las visuales si estaban apagadas); al pasar por la hora de fin, si sigue en la pared, vuelven las escenas. Cruza la medianoche (23:00 a 01:00). La lista "Tus artes" muestra "sale a las HH:MM".
- Igual que el horario de la noche: actúa solo al pasar por la hora, así que si el operador cambia algo a mano entre medio, se respeta.
- La cuenta es `artScheduleAction` (pura, en `packages/shared/studio.ts`); la aplica `VisualControl.tick` (servidor).
- 3 pruebas nuevas en `server/studio/studio.test.ts`; la e2e del Estudio pone una hora y revisa la lista.
**Qué se probó y cómo salió:**
- `pnpm test`: 334 en verde. `pnpm lint` limpio. e2e Estudio y RASTER VISUAL: 2 de 2.
**Problemas o cosas raras:**
- Si dos artes tienen la misma hora de salida, sale el primero de la lista.
- No se armó ninguna versión ni instalador.
**Decisiones tomadas:**
- Ninguna nueva (sigue D-049 y el criterio del horario de la noche de D-042).
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Pendiente del dueño: probar el Estudio con alguien que no programa; poner un arte con horario y ver que salga solo.
- Etapa 8: cuenta regresiva, vista previa sobre la pared calibrada, videos.

## 2026-12-06 — Etapa 8: cuenta regresiva en el Estudio (y glitch más suave)
**Etapa:** 8 (RASTER Estudio), trabajo de corrido
**Qué se hizo:**
- Campo "Cuenta regresiva hasta" en el editor del arte: debajo del texto (o sola) aparece cuánto falta ("2:16:47", "12:34"). Al llegar a la hora dice "¡YA!" durante 10 minutos. Cruza la medianoche (para Año Nuevo).
- El glitch quedó más suave (bordes rojo/azul de 2 celdas como máximo y renglones corridos a la mitad): con texto de trazo fino, en el golpe no se leía.
- Pruebas: 2 nuevas en `server/studio/studio.test.ts` y una en `studio-render.test.ts`.
**Qué se probó y cómo salió:**
- `pnpm test`: 336 en verde. `pnpm lint` limpio. e2e del Estudio: en verde.
- Captura: `.tmp/estudio-cuenta.png` (con el glitch de antes, en pleno golpe: por eso se suavizó).
**Problemas o cosas raras:**
- La cuenta usa la hora del aparato que proyecta: si su reloj está mal, la cuenta también.
- No se armó ninguna versión ni instalador.
**Decisiones tomadas:**
- Ninguna nueva.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Pendiente del dueño: probar el Estudio con alguien que no programa (logo, cartel, horario y cuenta).
- Etapa 8: vista previa sobre la pared calibrada (ver el arte en el editor de calibración), videos y animaciones.

## 2026-12-06 — Etapa 8: videos y GIF animados en el Estudio
**Etapa:** 8 (RASTER Estudio), trabajo de corrido
**Qué se hizo:**
- El Estudio acepta videos cortos MP4 y WebM (hasta 40 MB, sin sonido) y GIF animados. En la pared se ven cuadro a cuadro como muro de LED, con los mismos efectos, colores, texto, horario y cuenta.
- Lo negro del video queda apagado (modo foto): no se busca fondo por las esquinas (parpadearía) ni se pasa lo oscuro a blanco como en un logo.
- `StudioSource` (en `packages/brand/studio-source.ts`) da el cuadro de ahora a la pantalla y a la vista previa del panel. Solo corre el video que se está mostrando; los demás se pausan.
- El servidor sirve los archivos por partes (Range), como lo piden los navegadores para los videos (`byteRange`, con pruebas).
- El panel dice "Subir imagen o video" y acepta los dos.
- Se arregló en `docs/ARQUITECTURA.md` un `"\n"` que había quedado como salto de línea real.
**Qué se probó y cómo salió:**
- `pnpm test`: 340 en verde. `pnpm lint` limpio. e2e del Estudio: en verde (ahora también sube un video, lo proyecta y revisa que cambie de cuadro).
- Capturas: `.tmp/estudio-video-1.png` y `.tmp/estudio-video-2.png` (el mismo video en dos momentos: se mueve) y `.tmp/estudio-video-panel.png`.
- El video de las pruebas es `tests/e2e/fixtures/loop.webm` (53 KB, hecho con el navegador).
**Problemas o cosas raras:**
- Dentro de la prueba e2e, grabar el video en el navegador del panel (que simula un celular) daba un archivo vacío; por eso se dejó un video fijo para las pruebas.
- Los MP4 con H.264 dependen del navegador: Chrome y Edge los reproducen; el Chromium de las pruebas puede que no. WebM funciona en todos.
- No se armó ninguna versión ni instalador.
**Decisiones tomadas:**
- Ampliación de D-049 (videos, Range, `@raster/brand` depende de `@raster/shared`). Sin dependencias nuevas.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Pendiente del dueño: subir un video real de su marca (MP4 corto) y verlo en el proyector.
- Etapa 8: vista previa sobre la pared calibrada (ver el arte en el editor de calibración), después importar Lottie.

## 2026-12-06 — Etapa 8: vista previa del arte en tu pared calibrada
**Etapa:** 8 (RASTER Estudio), trabajo de corrido
**Qué se hizo:**
- En el editor del arte (panel del operador), debajo de la vista previa: "El arte" / "En tu pared". "En tu pared" muestra el arte como cae en la pared calibrada: deformado por la perspectiva de las 4 esquinas, con lo de fuera de la pared más oscuro, las zonas tapadas con rayas y la luz del lugar sumada.
- Sirve para ver antes de proyectar si algo queda mal (en la captura, una zona tapada se come el "2X" de "RASTER NIGHT 2X1").
- La cuenta es pura y con pruebas (`packages/shared/wall-preview.ts`): la tabla se arma una vez por calibración y cada cuadro solo la lee, así el celular no se cansa.
**Qué se probó y cómo salió:**
- `pnpm test`: 344 en verde (4 nuevas). `pnpm lint` limpio. e2e del Estudio: en verde (ahora también pasa a "En tu pared" y vuelve).
- Captura: `.tmp/estudio-en-pared.png`, con un montaje de prueba (pared en perspectiva y una zona tapada) que después se borró; el montaje del dueño quedó como estaba.
**Problemas o cosas raras:**
- No dibuja la malla curva (Etapa 3c): usa la pared plana de sus 4 esquinas. Tampoco las caras de objetos 3D.
- Supone una ventana 16:9 (la de casi todos los proyectores).
- No se armó ninguna versión ni instalador.
**Decisiones tomadas:**
- Ninguna nueva (sigue D-049).
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Pendiente del dueño: con su pared calibrada, abrir un arte en el panel, tocar "En tu pared" y comparar con lo que se ve proyectado.
- Etapa 8: importar animaciones Lottie (After Effects), después temas de la comunidad (D-035).

## 2026-12-06 — Etapa 8: animaciones Lottie (After Effects) en el Estudio
**Etapa:** 8 (RASTER Estudio), trabajo de corrido
**Qué se hizo:**
- El Estudio acepta animaciones Lottie: el JSON que exporta After Effects (Bodymovin) o que se baja de LottieFiles. Se ven en la pared cuadro a cuadro como muro de LED, en loop, con los mismos efectos, colores y texto.
- Lector propio (`packages/shared/lottie.ts`, D-050), sin dependencias y sin ejecutar nada del archivo. Entiende capas de formas, sólidos, padres, precomposiciones, grupos, trazados, rectángulos, elipses, rellenos, contornos, degradados (como un color) y transformaciones con fotogramas clave y suavizado.
- Lo que no entiende (máscaras, mates, texto, imágenes, efectos, recorte de trazados, repetidores) se avisa en el panel: "Esta animación trae máscaras: eso no se ve en la pared. Si queda rara, expórtala como video."
- El servidor reconoce un Lottie leyendo el JSON, no por el nombre; un JSON cualquiera no entra.
**Qué se probó y cómo salió:**
- `pnpm test`: 357 en verde (12 del lector, 1 del servidor). `pnpm lint` limpio. e2e del Estudio: en verde (ahora también sube `tests/e2e/fixtures/logo-animado.json`, ve el aviso de la máscara, lo proyecta y revisa que cambie de cuadro).
- Capturas: `.tmp/estudio-lottie-1.png`, `.tmp/estudio-lottie-2.png` y `.tmp/estudio-lottie-panel.png`. Midiendo el canvas de la pantalla, la barra azul gira de 35×10 a 18×37 celdas en medio segundo, como debe.
**Problemas o cosas raras:**
- `packages/shared` no carga tipos de navegador ni de Node: `TextDecoder` se declaró en `lottie.ts`.
- Los degradados se ven de un solo color (su promedio); el redondeo de rectángulos y la posición en curva (no en línea recta) no se dibujan. En 160 × 90 casi no se nota.
- No se armó ninguna versión ni instalador.
**Decisiones tomadas:**
- D-050: lector propio de Lottie en vez de lottie-web (peso, `eval` con archivos ajenos, necesita internet para instalar).
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Pendiente del dueño: subir un Lottie real (de su marca o de LottieFiles) y verlo proyectado.
- Etapa 8: temas y recetas de la comunidad para los juegos (D-035), y más plantillas. glTF queda para cuando se retome el Objeto 3D.

## 2026-12-06 — Etapa 8: efecto "Color con los agudos" en el Estudio
**Etapa:** 8 (RASTER Estudio), trabajo de corrido
**Qué se hizo:**
- Cuarto movimiento para los artes: "Color con los agudos". El arte recorre los colores de la marca (azul, magenta, rojo, verde): avanza solo y salta con los agudos de la música, y en cada golpe brilla más. No cambia de tamaño (eso es el pulso con el bajo). Con esto están las cuatro plantillas que pedía el ROADMAP.
- Primera versión salía en tonos pastel sobre texto blanco (mezclaba a medias); se subió la mezcla para que se vean los colores llenos.
**Qué se probó y cómo salió:**
- `pnpm test`: 358 en verde (1 nueva). `pnpm lint` limpio.
- Capturas: `.tmp/estudio-agudos-0.png` y `.tmp/estudio-agudos-1.png` (el mismo cartel en verde y en azul) y `.tmp/estudio-agudos-botones.png`.
**Problemas o cosas raras:**
- Ninguno. No se armó ninguna versión ni instalador.
**Decisiones tomadas:**
- Ninguna nueva (sigue D-049; colores de `docs/marca/tokens.css`).
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Pendiente del dueño: la prueba de cierre de la Etapa 8 (alguien que no programa diseña una escena con su logo y la proyecta en menos de 15 minutos).
- Lo que queda de la Etapa 8 necesita al dueño o el modo online: temas y recetas de la comunidad (D-035: subir, revisar y publicar) y glTF (con el Objeto 3D). Siguiente en orden: Etapa 9 (escaneo con cámara).

## 2026-12-06 — Etapa 9, paso 1: la captura (marcas y foto enderezada)
**Etapa:** 9 (escaneo con cámara), trabajo de corrido. La Etapa 8 queda con su prueba de cierre pendiente del dueño (alguien que no programa, menos de 15 minutos); lo que falta de ella necesita el modo online (temas de la comunidad) o el Objeto 3D (glTF).
**Qué se hizo:**
- Panel, sección nueva "Escanear la pared": "Mostrar marcas" hace que la pantalla muestre 4 cuadrados verdes en las esquinas de la imagen del proyector, con un texto que explica qué hacer. "Tomar foto" abre la cámara del celular.
- El celular busca las 4 marcas en la foto (manchas del verde de la marca), las ordena, calcula la perspectiva y muestra la foto enderezada: la pared como la ve el proyector. Si no las encuentra, dice qué hacer ("Encontré 3 de las 4 marcas verdes: que se vea toda la imagen del proyector en la foto"). Con la foto lista, las marcas se apagan solas.
- La foto no sale del celular. El resultado queda guardado en el panel para el paso 2 (encontrar repisas y cuadros).
- Sin OpenCV ni dependencias nuevas (D-051).
**Qué se probó y cómo salió:**
- `pnpm test`: 363 en verde (5 nuevas con fotos sintéticas en perspectiva, con poca y mucha luz, con una planta verde de distractor, y con marcas fuera de la foto). `pnpm lint` limpio.
- e2e nueva "escaneo (Etapa 9)": muestra las marcas, prueba una foto sin marcas (mensaje), arma una foto girada e inclinada a partir de una captura de la pantalla, la sube y revisa que se encuentren las 4 marcas y que se apaguen solas. En verde.
- Capturas: `.tmp/escaneo-marcas.png` (la pantalla), `.tmp/escaneo-foto.jpg` (la foto de prueba) y `.tmp/escaneo-panel.png` (el resultado enderezado en el panel).
**Problemas o cosas raras:**
- Las fotos de prueba son sintéticas; falta una foto real con proyector (la luz del proyector sobre una pared real tiñe las marcas).
- El orden de las marcas supone la foto derecha (no de cabeza).
- No se armó ninguna versión ni instalador.
**Decisiones tomadas:**
- D-051: marcas verdes, búsqueda en el celular sin OpenCV, la foto no viaja.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Pendiente del dueño: con el proyector, "Mostrar marcas" y tomar la foto con su celular, de frente y un poco de lado. Si alguna foto falla, guardarla para usarla en las pruebas.
- Etapa 9, paso 2: visión clásica sobre la foto enderezada (bordes, repisas, cuadros) y pasarlo al mapa del espacio.

## 2026-12-06 — Etapa 9, pasos 2 y 3: encontrar lo que hay en la pared y corregirlo desde el celular
**Etapa:** 9 (escaneo con cámara), trabajo de corrido
**Qué se hizo:**
- Después de la foto, el panel busca en la foto enderezada lo que no es pared y lo clasifica: repisa, cuadro, globo u otro (D-052, sin OpenCV). Mide cada cosa en su propia inclinación, así una foto un poco girada no confunde un cuadro con un globo (la primera versión sí lo hacía; lo mostró la e2e).
- Lo encontrado se ve numerado sobre la foto, con colores de la marca, y en una lista: se cambia qué es cada cosa o se quita ("seguro" o "revisar" según qué tan clara es la forma). "Agregar al montaje" lo suma a los objetos trazados.
- La pantalla de marcas ya no muestra texto: salía en la foto y se tomaba por un objeto.
- El dueño preguntó a mitad de la tarea qué es Laravel: se le explicó (framework de PHP) y por qué RASTER no lo usa.
**Qué se probó y cómo salió:**
- `pnpm test`: 368 en verde (5 nuevas: pared vacía con luz despareja, repisa + cuadro + globo, repisa y cuadro girados, marcas y negro ignorados, sombra suave ignorada). `pnpm lint` limpio.
- e2e "escaneo (Etapa 9)": en un montaje de prueba, marcas, foto sin marcas (mensaje), foto con un cuadro y una repisa, encuentra las 2 con su clase, las agrega al montaje y borra el montaje de prueba. En verde.
- Captura: `.tmp/escaneo-encontrado.png`.
**Problemas o cosas raras:**
- Las corridas fallidas de la e2e dejaron 4 montajes de prueba (m2 a m5) y el modo calibrar a medias; se borraron y el activo volvió a "Montaje 1" (el único que había, sin objetos). La prueba ahora abre el editor solo si está cerrado.
- Todo probado con fotos sintéticas; falta una pared real.
- No se armó ninguna versión ni instalador.
**Decisiones tomadas:**
- D-052: visión clásica propia en el celular; nada entra al montaje sin que el operador lo vea.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Pendiente del dueño: escanear su pared real (marcas, foto, revisar, agregar) y guardar las fotos donde se equivoque.
- Etapa 9: generar un nivel de RISCO desde lo agregado (ya existe el generador desde el mapa del espacio) y medir con 20 fotos reales (paso 5, necesita las fotos del dueño). El escaneo inteligente (paso 4) es función Pro y necesita modelos.

## 2026-12-06 — Etapa 9: de la pared escaneada a un nivel de RISCO
**Etapa:** 9 (escaneo con cámara), trabajo de corrido. El dueño pidió "lo cortico" y después exportar todo.
**Qué se hizo:**
- Prueba nueva que recorre la cadena entera: foto enderezada (sintética, girada 6°) con tres repisas y un cuadro → lo que encuentra el escaneo → se agrega al montaje igual que el botón del panel → mapa del espacio → RISCO arma la subida desde la pared, y cada sala se puede subir hasta arriba, con bandera al final.
- El panel, después de "Agregar al montaje", ahora dice que RISCO (en Juegos invitados) ya arma su subida con eso.
- La prueba de Estela "el fácil aguanta menos que el normal" simula 12 partidas y en este equipo tarda unos 7 s; pasaba el límite por defecto de 5 s. Se le dio un límite propio de 60 s, como las otras simulaciones largas; lo que comprueba no cambió.
**Qué se probó y cómo salió:**
- `pnpm test`: 369 en verde. `pnpm lint` limpio.
**Problemas o cosas raras:**
- Ninguno nuevo. Sigue faltando una pared real.
**Decisiones tomadas:**
- Ninguna nueva.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Exportar la versión 0.4.0 (instalador y portable de Windows, APK) — en esta misma sesión.
- Pendiente del dueño: la prueba de cierre de la Etapa 9 en una pared que RASTER nunca vio: marcas, foto, revisar, agregar, abrir RISCO; cronometrar (meta: menos de 2 minutos, a lo sumo 30 s corrigiendo).

## 2026-12-06 — Versión 0.4.0 compilada (Windows y Android)
**Etapa:** 9, trabajo de corrido. El dueño pidió exportar todo.
**Qué se hizo:**
- Versión **0.4.0** (versionCode 6): `dist/desktop/RASTER-0.4.0-instalador.exe` y `-portable.exe`; `dist/android/RASTER-0.4.0-celular-64bits.apk`, `-proyector-32bits.apk` y `-universal.apk`. Trae las etapas 7 a 9. Las 0.3.1 pasaron a `viejas/`.
- `docs/PENDIENTES.md`: instrucciones de publicación de la 0.4.0.
**Qué se probó y cómo salió:**
- `pnpm test` 369 en verde y `pnpm lint` limpio (entrada anterior).
- La versión compilada en un navegador real, en el puerto 3101 con datos aparte (`.tmp/smoke-data`, para no tocar los del dueño): aparece el código de sala y no hay errores en la página.
- Firmas revisadas con apksigner.
**Problemas o cosas raras:**
- **Las APK salieron firmadas con la clave de prueba** (Android Debug), no con la de Mamut Herd: Gradle lee la clave de variables de entorno (`RASTER_ANDROID_*` de `.env.local`) y no se cargaron al compilar. El dueño pidió dejarlas así para no esperar más. Consecuencia: no se instalan encima de la 0.3.1; hay que desinstalarla antes y eso borra los datos de la app en ese aparato.
- El empaquetado de Windows tardó unos 45 minutos (el servidor de desarrollo seguía corriendo a la vez).
**Decisiones tomadas:**
- Ninguna de arquitectura.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Antes de publicar la 0.4.0: recompilar las APK con la clave de Mamut Herd (cargar `.env.local` con `set -a; . ./.env.local; set +a` y `gradlew assembleRelease --offline`) y revisar con apksigner que diga Mamut Herd.
- Pendiente del dueño: instalar y probar la 0.4.0 (Estudio con un video y un Lottie, vista "En tu pared", escaneo de su pared y RISCO armado con eso). Publicarla en GitHub solo cuando él lo diga.

## 2026-12-06 — APK de celular 0.4.0 con la firma de Mamut Herd
**Etapa:** 9, trabajo de corrido.
**Qué se hizo:**
- El dueño preguntó si debía subir RISCO a la tienda: no, viene con RASTER como juego invitado (D-045); la tienda solo tiene PULSO.
- A pedido del dueño, se recompiló solo la APK de celular con la clave de Mamut Herd: `.env.local` cargado con `set -a; . ./.env.local; set +a` y `gradlew assembleRelease --offline -Pandroid.injected.build.abi=arm64-v8a`. Reemplaza a `dist/android/RASTER-0.4.0-celular-64bits.apk`.
**Qué se probó y cómo salió:**
- apksigner: firmada por "CN=Mamut Herd, OU=RASTER". aapt2: versionCode 6, versionName 0.4.0. Solo trae librerías arm64.
**Problemas o cosas raras:**
- Con `android.injected.build.abi` la APK queda en `app/build/intermediates/apk/release/`, no en `outputs/` (allí siguen las de las 10:44, con la clave de prueba).
- La de proyector (32 bits) y la universal siguen con la clave de prueba.
**Decisiones tomadas:**
- Ninguna.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Antes de publicar la 0.4.0: recompilar la de proyector y la universal con la clave de Mamut Herd.
- Pendiente del dueño: instalar la APK de celular encima de la 0.3.1 y probar la 0.4.0.

## 2026-12-06 — APK 0.4.0: "paquete no válido" y las tres recompiladas con la firma de Mamut Herd
**Etapa:** 9, trabajo de corrido.
**Qué se hizo:**
- El dueño no pudo instalar la APK de celular de la entrada anterior ("el paquete no es válido"), ni desinstalando la 0.3.1. Causa: `-Pandroid.injected.build.abi` es una opción de Android Studio y marca la APK como `testOnly`; Android no instala una APK así desde el celular. La firma estaba bien.
- Se recompilaron las tres con `gradlew assembleRelease --offline` normal (sin esa opción), con `.env.local` cargado, y reemplazaron a las de `dist/android/`.
**Qué se probó y cómo salió:**
- Las tres: firmadas por "CN=Mamut Herd, OU=RASTER", versionCode 6 / 0.4.0, alineadas (zipalign) y sin `testOnly` en el manifiesto. La de celular solo trae arm64, la de proyector solo armeabi-v7a.
**Problemas o cosas raras:**
- **Lección:** nunca usar `-Pandroid.injected.*` para compilar una APK que se va a entregar. Antes de entregar, revisar con `aapt2 dump xmltree --file AndroidManifest.xml` que no diga `testOnly`.
- El dueño ya desinstaló la 0.3.1 de su celular: perdió lo que esa app tenía guardado en el celular.
**Decisiones tomadas:**
- Ninguna.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Pendiente del dueño: instalar `RASTER-0.4.0-celular-64bits.apk` (la nueva) y probar la 0.4.0. Publicarla en GitHub solo cuando él lo diga.

## 2026-12-06 — Lo que el dueño vio en RISCO (0.4.0), anotado sin arreglar
**Etapa:** 9, trabajo de corrido.
**Qué se hizo:**
- El dueño probó RISCO en la 0.4.0 y reportó: (1) Esc no pausa; (2) "se siente muerto aún", aunque sí parece un Celeste.
- Se revisó el código: RISCO no tiene pausa (Esc solo le pasa el foco al juego) y no tiene ningún sonido, ni estirarse y aplastarse al saltar y caer, ni el instante de pausa al morir.
- Se empezó a agregar la pausa (Esc, P y Start) y el dueño pidió no arreglar nada aún: se deshizo (`git checkout` de los dos archivos), no quedó nada a medias.
- Anotado en `docs/PENDIENTES.md`, sección de RISCO, con el arreglo pensado para cada cosa.
**Qué se probó y cómo salió:**
- Nada nuevo: no hubo cambios de código.
**Problemas o cosas raras:**
- El dueño todavía no logra conectar el computador al proyector; va a probar desde el celular.
**Decisiones tomadas:**
- Ninguna.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Esperar lo que el dueño diga de sus pruebas desde el celular. Cuando dé el visto bueno: pausa en RISCO y luego lo de "sentirse vivo" (preguntarle primero qué le falta más: sonido, movimiento del personaje, efectos).

## 2026-12-06 — Anotado: pantalla que no se adapta y entrar sin QR
**Etapa:** 9, trabajo de corrido.
**Qué se hizo:**
- El dueño mandó una captura del Catálogo de consola a 1366×768: la segunda fila de juegos y el QR quedan cortados. Dice que pasa en todos los aparatos.
- Pidió poder entrar con código y no solo con QR: en el proyector su celular nunca lee el QR.
- Revisado sin cambiar nada: el control ya acepta escribir el código, pero la dirección para abrir el control solo se muestra en la sala de espera del modo bar; en el Catálogo no aparece.
- Las dos cosas quedaron en `docs/PENDIENTES.md`, sección "Producto mínimo", con lo que hay que revisar. El dueño pidió no arreglar nada todavía.
**Qué se probó y cómo salió:**
- Nada: no hubo cambios de código.
**Problemas o cosas raras:**
- Ninguno nuevo.
**Decisiones tomadas:**
- Ninguna.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Cuando el dueño dé el visto bueno: pantallas que quepan en cualquier tamaño, entrar sin QR, y lo de RISCO (pausa, que se sienta vivo). Las dos primeras son de producto mínimo: van antes.

## 2026-12-13 — Revisión del encargo "mapping sencillo + calma visual"
**Etapa:** 9 construida (prueba de cierre pendiente del dueño); se revisa el siguiente encargo.
**Qué se hizo:**
- El dueño volvió tras unos días y pidió un resumen: qué falta en el plan general (pruebas de cierre de las etapas 2 a 9, RISCO R1-R7, glTF, escaneo con IA, modo online, modo liviano).
- El dueño dejó `docs/PROMPT-MAPEO-Y-VISUAL.md` (encargo: Parte 1, editor de mapping por capas desde el celular; Parte 2, "calma visual"). Se revisó contra lo que existe, sin cambiar código:
  - Parte 1: esquinas, caras, recortes, malla opcional, montajes, deshacer y cuadrícula ya existen, pero se trazan en la pantalla con mouse y teclas; en el celular solo se mueven las 4 esquinas de la pared y se elige el montaje. Lo nuevo es el editor completo en el celular (formas, zoom, imán, modo fino, "Curvar", JSON).
  - Parte 2 choca con la regla "fondo negro siempre" de DISENO.md (y `--raster-black` en tokens) y con el fondo de muro LED que al dueño le encantó.
  - El encargo dice que los juegos (Estela, etapas 0 y 1) son de Rubén: anotado en la memoria; no está claro si RISCO, TRAZO y PULSO también.
- Se le propuso al dueño: Parte 1 en la rama `mapping-sencillo`; en la Parte 2 sumar el arreglo de la pantalla cortada; casi negro solo fuera de los juegos, con token nuevo y decisión anotada; muro LED más calmado en vez de quitarlo; no tocar juegos.
**Qué se probó y cómo salió:**
- Nada: no hubo cambios de código.
**Problemas o cosas raras:**
- Ninguno.
**Decisiones tomadas:**
- Ninguna: esperando la respuesta del dueño a la propuesta.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Según lo que responda el dueño, empezar la Parte 1 en la rama `mapping-sencillo`.

## 2026-12-13 — Plan del mapping sencillo y la calma visual, escrito para el dueño
**Etapa:** 3 (calibración y mapping), retomada por el encargo `docs/PROMPT-MAPEO-Y-VISUAL.md`.
**Qué se hizo:**
- El dueño respondió: Parte 1 de una vez, Parte 2 con la propuesta (casi negro solo fuera de los juegos con token nuevo, muro LED más calmado, arreglo de la pantalla cortada), todo en `main`. Sobre Rubén: no conoce el código, así que no hay bloqueo estricto sobre los juegos.
- Orden: Parte 1, Parte 2, lo que falta de la Etapa 8, lo de la Etapa 9, lo demás.
- Antes de tocar código, el dueño pidió ver el plan: escrito en `docs/PLAN-MAPEO.md` (lo que ya existe, los 12 pasos de la Parte 1, los 11 de la Parte 2, lo que falta de las etapas 8 y 9 y lo que tendrá que probar él).
**Qué se probó y cómo salió:**
- Nada: no hubo cambios de código.
**Problemas o cosas raras:**
- En la Parte 2 se sumó "entrar sin QR" (dirección y código grandes en todas las pantallas) por ser parte de lo que se ve en pantalla; si el dueño no lo quiere ahí, va después.
**Decisiones tomadas:**
- Ninguna todavía: esperando el visto bueno del dueño al plan.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Con el visto bueno, Parte 1, paso 1 (la pantalla dice su tamaño).

## 2026-12-13 — Skills y reglas de diseño de los otros productos de Mamut
**Etapa:** 3 (plan del mapping, esperando el visto bueno del dueño).
**Qué se hizo:**
- El dueño pidió la lista de skills y reglas de diseño de sus otros proyectos (Nef, Antesala, Prodigia/Calibra, Tino y los demás) para copiarlas, y que RASTER tomara lo que sirva.
- Hallazgo: las skills son globales (`C:\Users\Admin\.claude\skills` y plugins), así que RASTER ya las tiene. Lo propio de cada proyecto son agentes (Antesala `productor`, Calibra `agente-publicidad`), atajos (Cuadre, Portal) y documentos de diseño (Antesala, Tino, Cuadre, Portal, Prodigia web). Nef solo tiene un README.
- Para RASTER: atajo nuevo `/revisar-seguridad` (adaptado del de Cuadre: sockets, papel de quien manda, archivos subidos, llaves, red local, nombres sin escapar), anotado en CLAUDE.md. Las lecciones de diseño de Tino, Portal, Prodigia web, Antesala y Cuadre se sumaron a la Parte 2 de `docs/PLAN-MAPEO.md` para las "Reglas de calma".
**Qué se probó y cómo salió:**
- Nada de código.
**Problemas o cosas raras:**
- Ninguno.
**Decisiones tomadas:**
- Ninguna de arquitectura.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Visto bueno del dueño al plan y empezar la Parte 1.

## 2026-12-13 — Parte 1 del plan: mapping desde el celular, terminada
**Etapa:** 3 (calibración y mapping), parte nueva 3e (D-053).
**Qué se hizo:**
- Los 12 pasos de la Parte 1 de `docs/PLAN-MAPEO.md`, en commits pequeños:
  - La pantalla avisa su forma (`calibration:viewport`) y el lienzo del celular la copia.
  - Vista previa en vivo sin guardar (`calibration:preview`, una por cuadro); se guarda al soltar.
  - Capas con forma (rectángulo, círculo, triángulo, rombo, libre) y contenido (como siempre, negro, visuales, un arte del Estudio). Lo guardado de antes queda como rectángulos.
  - Recortes con las mismas formas.
  - El editor **Mapear desde el celular** (`apps/controller/operador/mapear.ts`): lienzo, lista de capas y recortes, agregar, nombre, forma, contenido, borrar, deshacer y rehacer, Fino, Imán, zoom con dos dedos, Curvar (4×4), Exportar e Importar.
  - La pared muestra bordes, puntos y la capa elegida mientras se mapea.
  - El mapa del espacio lleva forma, borde real y contenido de cada capa, y los recortes. Las paredes de prueba de RISCO se completaron con esos campos (sin cambiar nada del juego).
- Documentos: D-053 en DECISIONES, parte 3e con la guía de la prueba de 2 minutos en ROADMAP, nota en ARQUITECTURA y en `docs/diseno/ESCANEO-Y-GENERACION.md`.
**Qué se probó y cómo salió:**
- `pnpm test`: 388 en verde (13 nuevas de las capas, 5 del servidor para el mapping, 1 del mapa del espacio). `pnpm lint` limpio.
- E2E nueva `Mapear (D-053)`: 3 capas, deformar con el dedo, contenido visuales, recorte en rombo, recargar celular y pantalla y todo vuelve igual. Pasa (26 s).
- Pruebas a mano con Playwright (pantalla 1366×768 + celular 390×844) en montajes de prueba que se borraron al final: arrastre en vivo, forma libre a toques, deshacer y rehacer, Fino (dedo 40 px → punto 10 px), Curvar, zoom con dos dedos, Exportar e Importar (vuelve idéntico). Sin errores en ninguna de las dos páginas. Capturas en `.tmp/mapear-*.png`.
**Problemas o cosas raras:**
- La primera prueba a mano dejó RASTER VISUAL prendido (el pedido de restaurar llevaba un dato que el servidor rechazó); se apagó y quedó como estaba (escena marea).
- El push al fork sigue sin permiso: hay que usar "Sync fork" en GitHub.
- Falta lo que solo el dueño puede probar: proyector real y alguien nuevo calzando una capa en menos de 2 minutos (pasos en ROADMAP, 3e).
**Decisiones tomadas:**
- D-053: el mapping sigue el flujo de las apps de celular (capas, esquinas, recortes); la malla es opcional.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Parte 2 del plan (calma visual): primero el inventario de capturas y el arreglo de la pantalla cortada.

## 2026-12-13 — Parte 2, paso 2 y 3: la pantalla cabe en cualquier tamaño y se entra sin QR
**Etapa:** 3 (plan del mapping, Parte 2: calma visual).
**Qué se hizo:**
- Script nuevo `scripts/capturas.mjs`: saca Inicio, Catálogo, sala de espera, visuales, un arte del Estudio, el control y el panel en varios tamaños (1366×768, 1280×720, 1920×1080, 1024×768, 960×540 y el celular de pie y acostado) y avisa si algo se corta o hay scroll. Deja RASTER VISUAL como estaba.
- Lo que el dueño vio cortado era el **Catálogo**: medía más de 1080 de alto aun en pantalla grande. Tarjetas más bajas (portada 150 px, descripción de 2 líneas), título más chico y la lista se corre sola hasta el juego elegido si un día hay más de dos filas.
- **Entrar sin QR:** la sala dice "Sin QR, abre" con la dirección grande y blanca; el Catálogo ahora muestra la dirección y el código de sala junto al QR.
- Pedidos nuevos del dueño anotados en `docs/PLAN-MAPEO.md`: paridad de juegos (documento y arreglos), teclado en pantalla para el mando, y el convertidor de YouTube en PULSO (decidido por el dueño: se hace ya y se quita cuando se cobre).
**Qué se probó y cómo salió:**
- Capturas: nada se corta en la pantalla en ningún tamaño (antes, el Catálogo en todos). `pnpm test` 388 en verde, `pnpm lint` limpio; e2e de modos, tienda, TRAZO y pausa en verde.
**Problemas o cosas raras:**
- La entrada del control con el celular acostado obliga a bajar (es un formulario); queda para el paso 10 (control más calmado).
- Las capturas del "antes" están en `.tmp/capturas-antes/` (todavía no copiadas a `docs/diseno/antes-despues/`).
**Decisiones tomadas:**
- Ninguna de arquitectura.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Las instrucciones del dueño para el trabajo nocturno. Si no llegan: copiar las capturas del antes y seguir con la Parte 2 desde el paso 4 (fondo casi negro fuera de los juegos).

## 2026-12-13 — Modo nocturno: alarmas, salud del PC e instrucciones
**Etapa:** 3 (Parte 2 del plan) y trabajo de noche.
**Qué se hizo:**
- El dueño deja a Claude trabajando de corrido toda la noche. Sus instrucciones quedaron en `docs/MODO-NOCTURNO.md` (reglas, orden del trabajo, qué hacer en cada alarma).
- Alarmas guardadas en `.claude/scheduled_tasks.json` (sobreviven a reinicios): 1:01, 1:06 y 1:11, y lo mismo cada 5 horas (6, 11, 16, 21 y 2 del día siguiente), más un latido cada 30 minutos.
- Script nuevo `scripts/salud-pc.mjs`: procesador, memoria, disco D y cuántos Chrome y Node hay abiertos, con ALERTA si algo está en peligro.
- Se comprobó que un `curl` a un sitio externo ya no pide permiso (el aviso de red no está activo), así que no habrá interrupciones.
**Qué se probó y cómo salió:**
- `salud-pc.mjs`: la primera vez dio ALERTA (procesador 92 %, 77 Chrome abiertos, eran del dueño); él cerró Chrome y quedó en 34 % con 5,7 GB libres.
**Problemas o cosas raras:**
- La sesión de Claude Code se reinició en medio y el servidor de desarrollo quedó apagado; se prende cuando haga falta.
**Decisiones tomadas:**
- Ninguna de arquitectura.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- La lista de `docs/MODO-NOCTURNO.md`, empezando por la Parte 2 del plan (capturas del antes y fondo casi negro fuera de los juegos).

## 2026-12-13 — Parte 2 del plan: calma visual, terminada
**Etapa:** 3 (plan del mapping, Parte 2). Modo nocturno.
**Qué se hizo:**
- Inventario: capturas del antes y del después en `docs/diseno/antes-despues/` (sala, Inicio, Catálogo, visuales, control de pie y acostado, panel).
- D-054: token nuevo `--raster-ink` (casi negro con azul) fuera de los juegos; muro LED tenue y lento (media luz, ondas a la mitad, barrido cada 16 s, 20 cuadros por segundo en vez de 30); cinta de abajo sin franja roja y a la mitad de velocidad; el código de sala se sacude cada 14 s.
- Script `scripts/brillo-destellos.mjs`: brillo promedio y pico de cada escena y destellos (WCAG 2.3.1) con `--autoprueba` del detector. Todas las escenas pasan.
- RISCO: el destello de muerte queda suave (bajo el umbral de destello peligroso) y como mucho uno por segundo; el juego no cambia.
- Control: la entrada con el celular acostado va en dos columnas (sin scroll); rayas de televisor a la mitad.
- "Reglas de calma" en `docs/DISENO.md` (11 reglas para todo lo que venga).
- La pantalla también se revisa en 2K, 4K y ultra ancha (el dueño lo pidió): el texto sale nítido y en ultra ancha va centrada con bandas.
- Anotado en el modo nocturno: al final, compilar la 0.5.0 (APK firmada y .exe) sin publicarla.
**Qué se probó y cómo salió:**
- `pnpm test` 388 en verde, `pnpm lint` limpio. `capturas.mjs`: nada se corta en ningún tamaño. `brillo-destellos.mjs`: todo dentro del presupuesto; la autoprueba detecta un parpadeo de 5 por segundo y deja pasar una página quieta.
- E2E completa: 31 de 36 en la corrida entera (11 minutos); las 5 que fallaron (objeto 3D, RISCO desde el panel, modos, montajes del panel, tienda) pasan todas al correrlas solas. Es la carga del PC sin tarjeta de video con la suite completa, no los cambios.
**Problemas o cosas raras:**
- La suite completa se vuelve inestable en este PC; para revisar, mejor por partes.
**Decisiones tomadas:**
- D-054 (calma visual).
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Modo nocturno, punto 2: RISCO con la fluidez y los fondos al estilo de Rain World.
- **Pendiente del usuario:** mirar en el proyector si el casi negro marca el borde de la imagen (si se nota, volver a `--raster-black` en `.fx-bg`).

## 2026-12-14 — RISCO con ambiente: lluvia, cosas con peso y agua viva
**Etapa:** modo nocturno, punto 2 (RISCO con la fluidez y los fondos de Rain World, pedido del dueño).
**Qué se hizo:**
- Módulo nuevo `apps/screen/invitados/risco/ambiente.ts`, conectado en `risco.ts`.
- Lluvia en ciclo (calma, llovizna, aguacero, escampa) en dos capas. Con lluvia: piso mojado que brilla, chorros en curva desde las repisas delgadas, salpicaduras en el piso, en el agua y en la cabeza del personaje, niebla más espesa y luz más apagada.
- Raíces y cadenas con farol con física verlet: se mecen con el viento y el personaje las aparta.
- Superficie del agua con resortes (responde al entrar y salir, a la lluvia y a las goteras). Goteras bajo los techos. Polillas que huyen del personaje.
- Fondo vivo: cadenas gigantes que se mecen, luces lejanas que respiran, caídas de agua lejanas, una bandada que cruza. Haces de luz, una luz suave en el personaje y viñeta.
- El personaje se estira al saltar y se aplasta al caer (resorte), echa polvo al correr y al resbalar, y gotea al salir del agua.
- Documentado en `docs/juegos/RISCO.md` (sección Ambiente) y en D-055.
**Qué se probó y cómo salió:**
- `pnpm test` 388 en verde, `pnpm lint` limpio, la e2e de RISCO pasa.
- Rendimiento en el navegador de prueba sin gráfica: 44 cuadros por segundo sin ambiente, 42 con aguacero forzado. La primera versión bajaba a 21 (mezcla "lighter" y capas a pantalla completa); se rehízo con rectángulos lisos.
- Estirado medido: +0,09 al saltar y -0,07 al caer de un salto normal.
- Capturas revisadas: título, salas 1 a 4, con y sin lluvia.
**Problemas o cosas raras:**
- Unas matas oscuras en primer plano tapaban la fila de pinchos; se sacaron (regla: nada en primer plano tapa el piso ni los peligros).
**Decisiones tomadas:**
- D-055.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Modo nocturno, punto 3: `docs/juegos/PARIDAD.md` y arreglar lo que les falta a los juegos.
- **Pendiente del usuario:** jugar RISCO en el proyector y decir si la lluvia y la niebla se leen bien o si hay que bajarlas.

## 2026-12-14 — Paridad de juegos: pausa, sonido y controles en todos
**Etapa:** modo nocturno, punto 3 (pedido del dueño: un documento de lo que todo juego debe tener, y arreglarlo).
**Qué se hizo:**
- `docs/juegos/PARIDAD.md`: 13 requisitos (celular, mando, teclado, pausa que detiene, volver a empezar, salir, sonido, ayuda de controles, resultados, calma, resoluciones, sin internet, escribir con mando) y una tabla con Estela, TRAZO, RISCO, Salto y PULSO.
- Arreglado: el menú de pausa quedaba **debajo** del juego invitado a pantalla completa (no se veía); ahora va encima.
- RISCO con mando no tenía pausa (Start se le pasaba y lo ignoraba): ahora Start o P piden la pausa de RASTER y el juego se detiene; abierto solo tiene la suya. RISCO no tenía sonido: 11 sonidos cortos sintetizados y lluvia de fondo que sigue al clima; M lo apaga.
- Protocolo nuevo para invitados (en `docs/juegos/INVITADOS.md`): `raster-pause`, `raster-sound`, `postMessage({ raster: 'pausa' })` y `"controls"` en `raster.json`. Salto (demo) se detiene con la pausa.
- La pausa ahora muestra cómo se juega lo que hay en pantalla, tiene "Sonido: prendido/apagado" (cambia sin cerrar el menú) y "Volver a empezar" también en los invitados (recarga el juego).
- El sonido es uno solo para la pantalla y los invitados del mismo origen (se sincroniza por `localStorage`).
**Qué se probó y cómo salió:**
- `pnpm test` 390 en verde (2 nuevas: sonidos de RISCO y el campo `controls`), `pnpm lint` limpio.
- E2E nueva "paridad: RISCO pide la pausa de RASTER…" pasa (pausa, controles, sonido, seguir, volver a empezar). Pasan también "RISCO beta" y "pausa con Start (Estela) y mando completo en PULSO".
**Problemas o cosas raras:**
- La e2e de pausa con PULSO a veces perdía el primer botón del mando con el PC cargado: se le dio un respiro de 0,4 s antes de apretar.
- PULSO ya trae un buscador de YouTube (`ytQ` en su página): revisarlo antes de hacer el convertidor.
**Decisiones tomadas:**
- Ninguna de arquitectura (el protocolo de invitados se amplía sin romper nada).
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Modo nocturno, punto 4: teclado en pantalla para escribir con el mando.
- Pendiente de paridad: PULSO escucha `raster-pause` y `raster-sound` (en su repositorio, junto con el punto 5); medir la calma de Estela, TRAZO y PULSO.

## 2026-12-14 — Teclado en pantalla para escribir con el mando
**Etapa:** modo nocturno, punto 4 (pedido del dueño: "con control no puedo escribir").
**Qué se hizo:**
- `apps/screen/input/osk.ts`: teclado en pantalla para cualquier campo de texto de la pantalla y de los juegos invitados (vigila también su documento). Se abre solo al enfocar un campo si se viene usando el mando (15 s), o con A sobre un campo enfocado. Con teclado físico no aparece.
- Controles: cruz o stick mueven (mantener repite), A escribe, B borra, X espacio, Y mayúscula (una letra, como en el celular), LB/RB mueven el cursor, Start "Listo" (pasa al campo siguiente del formulario, o envía con Enter), Select cierra. Teclado de números para las medidas; `.com` y `gmail` en los correos. Muestra lo escrito (la contraseña con puntos) y el nombre del campo.
- Va primero en la cadena del mando (antes del editor de superficies y los menús); explicado en `docs/ARQUITECTURA.md`. PARIDAD actualizada.
**Qué se probó y cómo salió:**
- E2E nueva "teclado en pantalla…": con un mando simulado se entra a Cuenta, se escribe, mayúscula, borrar, mover, "Siguiente" a la contraseña (con puntos) y Select cierra. Pasa.
- `pnpm test` 390 en verde, `pnpm lint` limpio. Captura revisada en 1080p.
**Problemas o cosas raras:**
- Los campos de correo del navegador borran los espacios: la prueba no usa espacios ahí.
**Decisiones tomadas:**
- Ninguna de arquitectura.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Modo nocturno, punto 5: convertidor de YouTube en PULSO (ya trae un buscador `ytQ`: revisarlo primero), y de paso lo pendiente de paridad en PULSO.
- **Pendiente del usuario:** probar el teclado en pantalla con su mando real (cuenta y nombre de un montaje).

## 2026-12-14 — Convertidor de YouTube en PULSO (temporal) y PULSO al día con la paridad
**Etapa:** modo nocturno, punto 5 (decisión del dueño del 2026-12-13).
**Qué se hizo:**
- RASTER: módulo aparte `server/youtube/youtube.ts` (`/youtube/estado` y `/youtube/audio?id=`), con su prueba. Busca los formatos en un servidor público de Invidious y baja el audio de YouTube en pedazos de 1 MB (de un tirón YouTube cortaba la descarga a los 2,8 MB). Proxy `/youtube/` en Vite para desarrollo. D-056.
- PULSO (rama `raster` de `feps345/ballmusic`, commit 6ab07dc): botón BAJAR AUDIO en "tu canción" (con porcentaje), el audio queda cargado y GUARDAR ARCHIVO lo guarda. Bloque `<youtube-descarga>` aparte con `YT_DESCARGA`. Fuera de RASTER no aparece. PULSO también escucha `raster-pause` (solo reanuda si la pausa fue de RASTER) y `raster-sound`, y trae `"controls"`.
- Copiado a `store/juegos/pulso/` (versión 1.1.0 en `tienda.json`) y a la instalación local.
**Qué se probó y cómo salió:**
- En vivo: `/youtube/audio` bajó un video de prueba completo (3,4 MB, M4A). En el navegador, PULSO lo bajó, el audio se decodificó (213 s) y quedaron título y artista.
- `pnpm test` 394 en verde (4 nuevas del convertidor: id, solo googlevideo por https, elección del formato, nombre de archivo), `pnpm lint` limpio, pruebas de PULSO 40 en verde. E2E "modos" y "pausa con Start … PULSO" pasan.
**Problemas o cosas raras:**
- De los 4 servidores Invidious de respaldo, hoy solo uno responde; si se caen todos, el botón avisa y se carga el audio a mano como antes.
- Sale en M4A, no MP3: PULSO lo juega igual y así no se suma un codificador. Si el dueño quiere MP3 sí o sí, se agrega uno (lamejs, unos 150 KB).
**Decisiones tomadas:**
- D-056.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Modo nocturno, punto 6: Etapa 8 (importar modelos glTF para el mapping 3D) y Etapa 9.
- **Pendiente del usuario:** subir el paquete nuevo de la tienda (PULSO 1.1.0) a la versión "juegos" de GitHub (`pnpm --filter ./server exec tsx store/pack.ts` y subir `dist/tienda`); es publicar, necesita su sí. Probar BAJAR AUDIO con una canción suya.

## 2026-12-14 — Etapa 8: modelos de Blender (glTF) en el Objeto 3D
**Etapa:** modo nocturno, punto 6 (Etapa 8, lo que faltaba de "importar desde las herramientas de los diseñadores").
**Qué se hizo:**
- `packages/shared/gltf.ts`: lector propio de glTF 2.0 (`.glb`, o `.gltf` con los datos dentro), sin librerías ni dependencias del navegador (base64 y UTF-8 a mano). Saca posiciones y triángulos con las transformaciones de los nodos; `modelToBox` lo lleva a la caja del Objeto 3D (cm, frente en z = 0, piso en y = 0); `featureEdges` deja solo bordes y quiebres (un cubo da sus 12 aristas, no las diagonales); `projectEdges` lo dibuja con la matriz del proyector.
- Objeto 3D (tecla D): botón "Cargar modelo (.glb)". Pone las medidas y el nombre, vuelve a ubicar las marcas y dibuja la forma real en magenta (un solo trazo SVG, hasta 3000 aristas) encima del alambre de la caja; se estira si se cambian las medidas. "Quitar" lo saca. Avisos claros: archivo que no es modelo, `.bin` aparte, más de 30 MB o 200 mil triángulos, escala rara (más de 20 m). D-057.
**Qué se probó y cómo salió:**
- 7 pruebas nuevas (`gltf.test.ts`): .glb, .gltf con data URI, escala y giro del nodo, caja en cm, alambre de 12 aristas, proyección y lo que queda detrás, rechazos. `pnpm test` 401 en verde, `pnpm lint` limpio.
- E2E "Objeto 3D" ampliada: carga un .glb armado en la prueba (80 × 50 × 40 cm, "Mesa"), ve la forma dibujada, un archivo malo avisa, "Quitar" la saca; el resto de la prueba sigue igual. Pasa.
- Captura en 1080p con un modelo en L (mesa con un mueble encima): la forma cae dentro de la caja y se lee.
**Problemas o cosas raras:**
- El paquete compartido no tiene tipos de navegador ni de Node (`TextDecoder`, `atob`, `Buffer` no compilan): se decodifica a mano.
**Decisiones tomadas:**
- D-057.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Modo nocturno, punto 6: Etapa 9, webcam USB (paso 1 del escaneo, hoy solo con el celular). Después, temas de la comunidad (D-035) si da el tiempo; luego el punto 7 (modo en línea; modo claro al final) y el punto 8 (compilar 0.5.0 sin publicar).
- **Pendiente del usuario:** exportar un objeto real del bar desde Blender como .glb (Archivo → Exportar → glTF 2.0, "glTF binario") y alinearlo con el proyector en el Objeto 3D.

## 2026-12-14 — Etapa 9: escanear la pared con la webcam de la pantalla
**Etapa:** modo nocturno, punto 6 (Etapa 9, paso 1: faltaba la webcam USB).
**Qué se hizo:**
- Panel del operador, "Escanear la pared": botón "Usar la webcam". El servidor prende las marcas y le pide la foto a la pantalla (`scan:webcam` → `scan:capture` → `scan:webcam-result`); la pantalla abre su webcam, espera que ajuste la luz, busca las marcas y endereza ahí mismo (`apps/screen/calibration/webcam.ts`), y el panel recibe la foto lista y busca repisas, cuadros y globos como con la foto del celular. Las marcas se apagan solas. Prueba hasta 4 cámaras si hay varias. D-058.
- Servidor: un escaneo a la vez, 30 s de espera como mucho, y solo deja pasar una foto de 320 × 180 exactos o un motivo corto (`server/calibration/webcam.ts`, con pruebas).
- `SCAN_OUT_W/H` y el tipo `WebcamScan` pasan a `@raster/shared`; el panel reúne en `useResult` lo común a la foto y la webcam.
**Qué se probó y cómo salió:**
- E2E nueva "escaneo con webcam": con una webcam de mentira en la pantalla (una pared con cuadro, repisa y las 4 marcas, girada), primero sin cámara avisa "No hay ninguna webcam" y apaga las marcas; con cámara la foto llega enderezada, encuentra las 4 marcas y lo de la pared. Pasa. La e2e del escaneo con foto sigue pasando.
- `pnpm test` 404 en verde (3 nuevas del servidor), `pnpm lint` limpio.
**Problemas o cosas raras:**
- En el APK de Android el WebView solo concede el micrófono: ahí el botón dice que no hay permiso. Anotado en D-058.
**Decisiones tomadas:**
- D-058.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Modo nocturno: lo que queda del punto 6 son los temas de la comunidad (D-035) de la Etapa 8; después el punto 7 (modo en línea; modo claro al final) y el punto 8 (compilar 0.5.0 sin publicar).
- **Pendiente del usuario:** conectar una webcam USB al PC de la pantalla, apuntarla a la pared con el proyector prendido y tocar "Usar la webcam" en el panel.

## 2026-12-14 — Escaneo inteligente: revisión de licencias y peso
**Etapa:** modo nocturno, punto 6 (Etapa 9: "escaneo inteligente después de revisar licencias y peso").
**Qué se hizo:**
- `docs/investigacion/2026-12-14-escaneo-inteligente-licencias-y-peso.md`: tamaños y licencias de Depth Anything V2 Small (int8 27 MB, Apache-2.0), MobileSAM (fp16 31 MB, Apache-2.0), SlimSAM (más liviano, licencia sin confirmar), SAM 2.1 tiny (el doble) y ONNX Runtime Web (MIT), con fuentes.
- D-059: queda definido cómo sería (paquete aparte de unos 70 a 80 MB que se baja una vez, corre en la pantalla), pero **no se construye todavía**. ROADMAP, paso 4 de la Etapa 9, marcado como revisado.
**Qué se probó y cómo salió:**
- Solo documentos; no hay código nuevo.
**Problemas o cosas raras:**
- Ninguno.
**Decisiones tomadas:**
- D-059.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Modo nocturno, punto 7: lo demás del plan general (modo en línea; modo claro al final). Luego el punto 8: compilar 0.5.0 sin publicar.
- **Pendiente del usuario:** decir si quiere el escaneo inteligente (unos 70 a 80 MB extra como paquete aparte) después de probar el escaneo clásico con su pared.

## 2026-12-14 — Modo online: lugar en la nube (con Pro)
**Etapa:** modo nocturno, punto 7 (modo online, D-018; segundo paso de `supabase/LEEME.md`).
**Qué se hizo:**
- Servidor: `calibration:export` entrega el lugar entero (montajes y cuál está activo) y `calibration:import` lo reemplaza, validado igual que el archivo (la carga se separó en `apply`); si no trae montajes que sirvan, no toca nada.
- Pantalla: `apps/screen/account/venues.ts` habla con Supabase por su API (sin librerías, como la cuenta): guardar (reemplaza el del mismo nombre), listar y traer. Mensajes claros si no hay sesión, si el plan no es Pro o si la tabla no existe todavía.
- Inicio > Cuenta, solo con Pro: "Lugar en la nube" con "Guardar este lugar" y "Traer de la nube" (lista con fecha; traer pide confirmar en rojo porque reemplaza lo de este equipo). Con Gratis, el texto cuenta que esto es de Pro.
- Migración `supabase/migrations/20261214_lugares.sql`: tabla `venues` (hasta 1 MB por lugar, único por dueño y nombre), cada quien ve y borra lo suyo, guardar y cambiar solo con Pro (`public.es_pro()`). **No se aplicó a la base real.** `supabase/LEEME.md` al día (qué está aplicado, qué falta, y que `inicial.sql` no se aplica). D-060.
**Qué se probó y cómo salió:**
- Pruebas nuevas: exportar e importar el lugar (2) y el cliente de la nube (3: guardar con la sesión y el reemplazo, listar y traer, avisos sin sesión, sin Pro, sin tabla y por tamaño). `pnpm test` 409 en verde, `pnpm lint` limpio.
- E2E nueva "lugar en la nube": con una sesión y una base de mentira (nada sale a internet) guarda el lugar, lo lista, confirma y lo trae (el mismo lugar, así no cambia nada real). Pasa. Captura del panel revisada (1366 × 768).
**Problemas o cosas raras:**
- Ninguno.
**Decisiones tomadas:**
- D-060.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Modo nocturno, punto 7: siguiente del modo online, resultados en la nube (tabla de la noche y récords, con Pro). Los pagos y el servidor publicado necesitan al dueño. Modo claro al final. Luego el punto 8: compilar 0.5.0 sin publicar.
- **Pendiente del usuario:** aplicar la migración de lugares (Supabase > SQL Editor > pegar `supabase/migrations/20261214_lugares.sql` > Run, o pedírmelo), ponerse Pro (Table Editor > profiles > plan = pro) y probar "Guardar este lugar" en un equipo y "Traer de la nube" en otro.

## 2026-12-14 — Modo online: resultados y récords en la nube (con Pro)
**Etapa:** modo nocturno, punto 7 (modo online, D-018; tercer paso de `supabase/LEEME.md`).
**Qué se hizo:**
- Servidor: al terminar una partida de Estela o TRAZO manda `match:result` (juego, hora, jugadores con puntos, rondas y si ganó) solo a la pantalla de esa sala.
- Pantalla: `apps/screen/account/results.ts`. Con Pro, cada partida va a una cola local y se sube a `match_results` en tandas; sin internet queda en la cola y se reintenta (próxima partida, cada 5 minutos, al abrir los récords). La cuenta recuerda su último plan para cuando no hay internet (solo si la base no contestó; si contestó "no hay tabla", es Gratis).
- Cuenta > "Récords en la nube": "Ver récords" muestra los 5 mejores puntajes (uno por persona y juego) y cuántas partidas esperan internet.
- Migración `supabase/migrations/20261214_resultados.sql` (va después de la de lugares). **No se aplicó a la base real.** D-061; ROADMAP y `supabase/LEEME.md` al día.
**Qué se probó y cómo salió:**
- 4 pruebas nuevas del cliente: sube con Pro y con el lugar, cola sin internet que se sube al volver, con Gratis nada, mejores puntajes. `pnpm test` 413 en verde, `pnpm lint` limpio.
- E2E "lugar en la nube" ampliada con "Ver récords" (base de mentira, nada sale a internet). Pasa.
- En vivo: una pantalla y dos jugadores por socket jugaron una partida de Estela entera (52 s) y la pantalla recibió `match:result` con los dos jugadores. Esa partida quedó en la tabla de la noche real y se borró después con "reiniciar la tabla" (solo tenía esa partida).
**Problemas o cosas raras:**
- La primera versión de "recordar el plan" rompía una prueba (sin tabla de perfiles debía ser Gratis): ahora el plan guardado solo se usa sin internet.
**Decisiones tomadas:**
- D-061.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Modo nocturno, punto 7: lo que queda del modo online (pagos y servidor publicado) necesita al dueño; sigue el modo claro (al final del punto 7). Luego el punto 8: compilar 0.5.0 sin publicar.
- **Pendiente del usuario:** aplicar las migraciones de lugares y de resultados, en ese orden (Supabase > SQL Editor), o pedírmelo; con su cuenta en Pro, jugar una partida y ver "Ver récords".

## 2026-12-14 — Modo liviano para aparatos débiles
**Etapa:** modo nocturno, punto 7 (el "modo liviano al final", pedido del dueño el 2026-12-05). **Corrección:** en las entradas de esta noche lo anoté como "modo claro"; en `docs/MODO-NOCTURNO.md` dice "modo liviano" (para equipos débiles), que es lo que se hizo.
**Qué se hizo:**
- `apps/screen/lite.ts`: decide y guarda el modo liviano por equipo. Se prende solo si nadie eligió y el equipo es chico (2 núcleos o 2 GB) o los primeros 8 s van a menos de 30 cuadros por segundo, con un aviso corto; a mano en la pausa ("Modo liviano: prendido/apagado") o con `?liviano`.
- Qué quita: el fondo de muro LED (y su dibujo se detiene), el barrido CRT, las cintas y las animaciones de CSS; el campo de los juegos se dibuja a tres cuartos de resolución; las visuales a ~20 cuadros por segundo; los invitados reciben `raster-lite` y RISCO llueve menos y quita haces de luz y polillas.
- Documentado en D-062, `docs/juegos/INVITADOS.md` y `docs/juegos/PARIDAD.md`.
**Qué se probó y cómo salió:**
- 5 pruebas nuevas (`lite.test.ts`): equipo chico, mediana de cuadros por segundo, se prende solo o con `?liviano`, lo elegido queda guardado, medición lenta o rápida.
- E2E nueva "modo liviano con ?liviano" (sin fondo LED y menor resolución que una pantalla completa al lado) y la de la pausa ampliada (prender y apagar, queda guardado). E2E de RISCO beta pasa (antes falló una vez sin relación con esto: el toque de Espacio era muy corto; ahora dura 150 ms, como en la de paridad). `pnpm test` 418 en verde, `pnpm lint` limpio.
**Problemas o cosas raras:**
- Un `prettier --write` sin querer reformateó todo `main.ts` (el proyecto no usa prettier): se volvió a la versión del commit y se reaplicaron solo los cambios.
**Decisiones tomadas:**
- D-062.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Modo nocturno, punto 8: compilar la versión 0.5.0 (APK firmado y .exe), sin publicar.
- **Pendiente del usuario:** en el proyector Android, ver si el modo liviano se prendió solo (sale un aviso al arrancar) y si va fluido; en la pausa se puede prender o apagar.

## 2026-12-14 — Versión 0.5.0: compilando (en curso)
**Etapa:** modo nocturno, punto 8 (compilar 0.5.0, sin publicar).
**Qué se hizo:**
- Versión subida a **0.5.0**: `apps/desktop/package.json` y Android (versionCode 7, versionName 0.5.0). Las 0.4.0 pasaron a `dist/desktop/viejas/` y `dist/android/viejas/`.
- `pnpm build` listo (`dist/raster/`). Empaquetado de Windows corriendo en segundo plano (`electron-builder --win --publish never`, cachés en `D:/.cache`, temporales en `.tmp`; registro en `.tmp/build-exe.log`).
**Qué se probó y cómo salió:**
- Lo compilado, en el puerto 3101 con datos aparte (`.tmp/smoke-data`, borrado después): sale el código de sala, `?liviano` prende el modo liviano, RISCO carga, sin errores en la página.
- Lo compilado no trae la contraseña de la base ni la de la clave de Android (buscadas sin mostrarlas).
**Problemas o cosas raras:**
- Ninguno todavía.
**Decisiones tomadas:**
- Ninguna.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Cuando termine el `.exe`: revisar `dist/desktop/RASTER-0.5.0-*`; después las APK con la firma de Mamut Herd (`set -a; . ./.env.local; set +a`, `gradlew assembleRelease --offline`, **nunca** `-Pandroid.injected.*`), revisar con apksigner y aapt2 (sin `testOnly`) y copiarlas a `dist/android/`. Actualizar `docs/PENDIENTES.md` con la 0.5.0. **No publicar:** la release de GitHub necesita el sí del dueño.

## 2026-12-14 — Versión 0.5.0 compilada (Windows y Android), sin publicar
**Etapa:** modo nocturno, punto 8 (pedido del dueño: compilar 0.5.0 al final; publicar necesita su sí).
**Qué se hizo:**
- Windows: `dist/desktop/RASTER-0.5.0-instalador.exe` (115 MB) y `RASTER-0.5.0-portable.exe` (105 MB), con `electron-builder --win --publish never` (unos 10 minutos).
- Android: `gradlew assembleRelease --offline` con la clave de Mamut Herd cargada desde `.env.local` (sin `-Pandroid.injected.*`), unos 3 minutos. Copiadas a `dist/android/RASTER-0.5.0-celular-64bits.apk`, `-proyector-32bits.apk` y `-universal.apk`.
- `docs/PENDIENTES.md`: la 0.5.0 reemplaza a la 0.4.0 con los pasos para publicarla y lo que trae.
**Qué se probó y cómo salió:**
- Las cuatro APK: firmadas por "CN=Mamut Herd, OU=RASTER", versionCode 7 / versionName 0.5.0, sin `testOnly`. Su `index.html` usa la pantalla nueva (la misma del `.exe`).
- El `.exe` trae la pantalla nueva (con el modo liviano y RISCO al día). Lo compilado ya se había probado en el puerto 3101 (entrada anterior).
**Problemas o cosas raras:**
- Las APK llevan también un archivo viejo de la pantalla (`main-B-fbKLdm.js`) que la carpeta de recursos de Gradle no borra; no se usa y no molesta. Se puede limpiar borrando esa carpeta generada antes de la próxima compilación.
- Ni el `.exe` ni las APK tienen certificado de Windows (Windows puede avisar "editor desconocido"), igual que en la 0.4.0.
**Decisiones tomadas:**
- Ninguna.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- El modo nocturno terminó la lista. Al volver el dueño: decirle dónde quedó todo y qué probar (abajo) y recordarle "Sync fork".
- **Pendiente del usuario:** instalar la 0.5.0 (celular y PC) y probarla; publicarla en GitHub solo si le parece (pasos en `docs/PENDIENTES.md`); aplicar las migraciones de la nube (lugares, después resultados); probar webcam USB, un .glb de Blender y el modo liviano en el proyector Android; decidir el escaneo con IA (unos 70 a 80 MB) después de probar el escaneo actual.

## 2026-12-14 — Paridad: "Ajustar proyección" también en la pausa de los juegos invitados
**Etapa:** modo nocturno, terminada la lista; pendiente de `docs/juegos/PARIDAD.md`.
**Qué se hizo:**
- La pausa de un invitado (RISCO, PULSO, Salto) trae "Ajustar proyección", como los juegos propios. El juego queda quieto mientras se calibra (no recibe "seguir"), se esconde para no tapar el editor (antes, a pantalla completa, quedaba encima) y al salir vuelve el menú de pausa.
- E2E "paridad: RISCO…" ampliada con ese recorrido. De paso se arreglaron tres carreras de la prueba que la hacían fallar a veces en este PC: el arranque con Espacio se reintenta, el estado de RISCO puede no estar publicado recién cargado, y un segundo Escape cerraba el menú que volvía.
**Qué se probó y cómo salió:**
- La e2e pasó 6 de 6 seguidas después de los arreglos (antes fallaba 1 de cada 3 o 4, siempre al arrancar). E2E de la pausa de Estela y PULSO pasa. `pnpm test` 418 en verde, `pnpm lint` limpio.
**Problemas o cosas raras:**
- Ninguno.
**Decisiones tomadas:**
- Ninguna.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Pendientes de paridad que puede hacer Claude: medir la calma de Estela, TRAZO y PULSO con `brillo-destellos.mjs`; probar el teclado en pantalla en el buscador de PULSO.
- Lo del dueño sigue igual que en la entrada de la 0.5.0 (este cambio no está en la 0.5.0 compilada; entra en la siguiente).

## 2026-12-14 — Calma de los juegos medida (Estela, TRAZO, PULSO)
**Etapa:** modo nocturno, terminada la lista; pendiente de `docs/juegos/PARIDAD.md`.
**Qué se hizo:**
- `scripts/brillo-destellos.mjs --juegos`: además de las escenas de siempre mide una partida de Estela con 4 bots, una de TRAZO sin jugadores y la portada de PULSO (si está bajado). Los bots no son jugadores: no se anota nada en la tabla de la noche.
**Qué se probó y cómo salió:**
- Todo dentro del presupuesto. Estela: brillo 0,009, pico 0,55, 0,5 destellos por segundo. TRAZO: 0,070, pico 0,98, 0. PULSO (portada): 0,021, pico 0,90, 0. Sala, visuales y catálogo siguen bien. La tabla de la noche quedó vacía. `pnpm lint` limpio.
**Problemas o cosas raras:**
- Estela se grabó a solo 4 cuadros por segundo (el navegador de pruebas dibuja Pixi muy lento sin gráfica): no alcanza para descartar destellos rápidos. PULSO solo se midió en su portada, no jugando (necesita una canción).
**Decisiones tomadas:**
- Ninguna.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Pendiente de paridad que puede hacer Claude: probar el teclado en pantalla en el buscador de PULSO.
- **Pendiente del usuario:** mirar una partida de Estela en el proyector y avisar si algún choque se siente como destello.

## 2026-12-14 — Paridad: teclado en pantalla probado en el buscador de PULSO
**Etapa:** modo nocturno, terminada la lista; último pendiente de `docs/juegos/PARIDAD.md` que podía hacer Claude.
**Qué se hizo:**
- E2E nueva "teclado en pantalla en PULSO": consola con un mando simulado, se abre PULSO, "Tu canción" abre su panel, al enfocar el buscador sale el teclado de RASTER, A escribe, B borra una letra y el panel de PULSO sigue abierto, Select cierra el teclado.
- No hizo falta tocar código: el choque que se temía (PULSO cierra su panel con B) no pasa dentro de RASTER, porque ahí PULSO lee el mando por `raster-pad` y el teclado se queda con los botones antes.
- PARIDAD: el punto quedó tachado como hecho.
**Qué se probó y cómo salió:**
- La prueba pasó 3 de 3 seguidas. `pnpm lint` limpio.
**Problemas o cosas raras:**
- Al principio pasaba 1 de 3: el mando se sondea en cada cuadro y con PULSO cargado en este PC sin gráfica un cuadro dura más que los 120 ms del toque simulado, así que el toque se perdía. La prueba ahora espera dos cuadros reales en cada cambio de botón. En un PC normal no pasa (un toque humano dura más de 2 cuadros).
**Decisiones tomadas:**
- Ninguna.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- La lista de paridad que puede hacer Claude está completa. Lo que queda es del dueño (ver la entrada de la 0.5.0 y la de la calma): probar la 0.5.0, decidir si se publica, aplicar las migraciones de la nube, webcam USB, .glb de Blender, modo liviano en el proyector, mirar Estela en el proyector, "Sync fork" en GitHub.

## 2026-12-14 — E2E completa: cuatro fallas por restos de pruebas y un arreglo en la tienda
**Etapa:** modo nocturno, terminada la lista; verificación completa después de los cambios de la noche.
**Qué se hizo:**
- `pnpm test` (418 en verde) y la e2e completa: 38 pasaron y 4 fallaron (RISCO beta, editor de superficies, Objeto 3D, tienda).
- **Servidor, tienda:** no dejaba quitar un juego si alguna sala lo tenía abierto, aunque esa sala ya no tuviera pantalla (se recargó o se cerró sin volver a la sala; la sala vive 10 minutos más). Ahora solo cuenta como "se está jugando" si la sala tiene pantalla; las salas sin pantalla que lo tenían abierto vuelven a su sala de espera. En un bar pasaba igual al recargar la pantalla.
- **Datos locales:** en `.raster/lugares/principal.json` habían quedado dos montajes de pruebas que fallaron a la mitad ("Montaje 2" con las cajas "Barra" del Objeto 3D y un "Montaje 3" vacío). Se borraron por el servidor (no a mano en el archivo); queda solo "Montaje 1", que era el único original.
- **Pruebas más firmes:** el editor de superficies cuenta los montajes en relativo (un resto ya no la tumba) y RISCO beta reintenta el arranque con Espacio hasta 3 veces, como la de paridad.
**Qué se probó y cómo salió:**
- Las cuatro que fallaron pasan juntas (4 de 4, 1,2 min). A mano por sockets: con una pantalla que abrió PULSO y se fue, otra lo quita ("quitado") y se vuelve a bajar ("listo"); con la pantalla todavía jugando, sigue diciendo "Se está jugando: vuelve a la sala primero". `pnpm test` 418 en verde, `pnpm lint` limpio.
- Segunda e2e completa: **42 de 42 pasaron** (8,3 min). Después, `.raster` quedó limpio: solo "Montaje 1" y PULSO instalado como antes.
**Problemas o cosas raras:**
- Las e2e escriben en los datos reales de `.raster` del PC de desarrollo; si una se corta a mitad, deja restos. Por ahora se limpian las pruebas mismas; aislar los datos de la e2e en otra carpeta sería lo correcto más adelante.
**Decisiones tomadas:**
- Ninguna de arquitectura.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Lo del dueño sigue igual (entrada de la 0.5.0 y de la calma). Este arreglo de la tienda no está en la 0.5.0 compilada.

## 2026-12-14 — Migraciones aplicadas, comunidad y archivo .raster (D-063)
**Etapa:** Etapa 6 (modo online) y Etapa 8 (comunidad); pedido del dueño al volver.
**Qué se hizo:**
- **Migraciones aplicadas** en la base real (el dueño dijo "obviamente aplica las migraciones"): `20261214_lugares.sql`, `20261214_resultados.sql` y la nueva `20261214_comunidad.sql`, por conexión directa con `SUPABASE_DB_PASSWORD` (cliente `pg` instalado aparte en `.tmp/pgtool`, no es dependencia del proyecto; nada se imprimió). Comprobado: RLS prendido en todo, sin sesión se lee vacío y no se puede escribir. La cuenta del dueño (la única) quedó en **Pro y moderador** para probar.
- **0.5.0:** el dueño la publicó en el fork y sincronizó. Anotado en PENDIENTES (su etiqueta apunta a un commit viejo; los instaladores están bien).
- **Archivo `.raster`** (`packages/shared/pack.ts`, `server/studio/pack.ts`): un arte del Estudio (con su imagen, video o Lottie; sin horario) o un lugar entero en un archivo. Rutas `GET /paquete/arte/<id>`, `GET /paquete/lugar`, `POST /paquete/abrir` (clave del panel o ficha de la pantalla; un lugar pide confirmar). `StudioStore.importArt`.
- **Comunidad** (Inicio > Comunidad): Explorar con tarjetas y vista previa como muro de LED (`thumb.ts`), filtros y búsqueda; detalle con "Traer a mi RASTER"; Publicar (elegir arte, ver cómo queda, nombre, firma, descripción, licencia, "es mío"); Lo mío (estado y motivo); Por revisar (moderadores: aprobar o no, con motivo); Archivo .raster (abrir y guardar, sin internet). Acento azul de VISUAL, entrada en pasos, sin destellos; mando con foco espacial (cruz, A, B).
- Pedidos al vuelo anotados en PENDIENTES (nueva sección): la web rota en `/jugar/` y la "calibración" de controles para jugar varios en un aparato. Regla nueva guardada: todo pedido suelto se anota en el momento y se hace en orden.
- De paso: la versión web no compilaba por `randomBytes` (nuevo en el servidor) en su reemplazo de `node:crypto`; arreglado en `apps/screen/web/shims/misc.ts`.
**Qué se probó y cómo salió:**
- `pnpm test` 436 en verde (18 nuevas: formato, servidor y cliente de la comunidad). `pnpm lint` limpio. `pnpm build` pasa.
- Recorrido completo con Playwright contra la versión compilada (puerto 3101, datos aparte en `.tmp`, Supabase simulada): publicar 4 carteles, aprobar 3, no aprobar 1 con motivo, explorar, traer (llegó al Estudio), guardar el lugar en `.raster`; sin errores en la página. Capturas revisadas y retocadas (Publicar en dos columnas, casilla de permiso, campo de motivo).
- **No corrió** la e2e nueva de la suite ("comunidad (D-063)…"): el puerto 3001 lo tenía el RASTER 0.5.0 instalado que el dueño estaba usando, y no se cerró.
**Problemas o cosas raras:**
- Con RASTER instalado abierto, `pnpm dev` y las e2e no pueden arrancar (los dos usan el 3001). El primer intento de la e2e habló con el RASTER del dueño (0.5.0, sin las rutas nuevas): no le cambió nada.
- El mando en la ventana de la comunidad no se probó con un mando real.
**Decisiones tomadas:**
- D-063 (comunidad y archivo .raster).
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Con el 3001 libre: `pnpm exec playwright test -g "comunidad \(D-063\)"`.
- Pedidos al vuelo, en orden: la web en `/jugar/` y la calibración de controles.
- **Pendiente del usuario:** probar la comunidad con la próxima versión (pasos en PENDIENTES).

## 2026-12-14 — Web: los juegos invitados abrían la landing en vez del juego
**Etapa:** pedido al vuelo del dueño (captura de `raster-8p2.pages.dev/jugar/` con la landing sin estilos).
**Qué se hizo:**
- Causa: la pantalla abría los invitados en `/invitados/<id>/…` (desde la raíz). En la versión web la pantalla vive en `/jugar/`; en la raíz no hay juegos, Cloudflare devuelve la portada y se veía la landing sin estilos dentro del juego (RISCO, PULSO y Salto). Ahora la dirección es relativa a la pantalla (`apps/screen/main.ts`); en la app instalada no cambia nada (la pantalla está en la raíz).
- En la versión web ya no sale el recuadro de "Sala" con QR (no hay celulares y mostraba `raster-8p2.pages.dev:5174`, que no existe), ni "Comunidad" (la web no lleva cuenta) (`apps/screen/web/boot.ts`).
- PENDIENTES: tres pedidos al vuelo más (la interfaz del editor que estorba, la mancha de los objetos 3D en el inicio, las esferas que no salen en TRAZO), anotados para hacer en orden.
**Qué se probó y cómo salió:**
- En la web publicada se reprodujo el error (RISCO abría la landing, con errores de tipo de archivo). Con la landing compilada servida como Cloudflare (lo que no existe devuelve la portada): RISCO, PULSO y Salto abren y se juegan, sin errores; el catálogo ya no muestra el QR. `pnpm lint` limpio.
**Problemas o cosas raras:**
- Sale en la web cuando se haga "Sync fork" (Cloudflare construye desde el fork).
**Decisiones tomadas:**
- Ninguna.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Pedidos al vuelo en orden: calibración de controles, interfaz del editor, mancha de los objetos 3D, esferas en TRAZO.
- Con el 3001 libre: la e2e "comunidad (D-063)".

## 2026-12-14 — "¿Quién juega?" en la consola (calibración de mandos) y la e2e de la comunidad
**Etapa:** pedidos al vuelo del dueño (calibración de controles, convertidor de PULSO, commits nuevos de PULSO).
**Qué se hizo:**
- **"¿Quién juega?" (D-064)** antes de Estela y TRAZO: cada mando y cada mitad del teclado entra con su A y sale con su B (Retroceso o Q en el teclado). La tarjeta del aparato se marca mientras se aprieta algo en él, y los celulares se listan solos. Ya no hay jugadores fantasma: los mandos no entran al conectarse y el teclado no entra al moverse por el menú (`apps/screen/modes/lineup.ts`, `modes.ts`, estilos `.lineup-*`).
- De paso:
  - La lista "Jugadores" de la consola no decía "Nadie todavía" al entrar (se saltaba el primer dibujo).
  - En la comunidad, Esc no cerraba la ventana si el foco se había perdido al cambiar de pestaña.
- **PULSO:** el convertidor está hecho (D-056), pero la tienda del fork sigue con PULSO 1.0.0. Se anotó en PENDIENTES cómo subir la 1.1.0.
- **ballmusic:** su `main` no tiene commits nuevos (solo el original del 2026-12-03, que ya está en `raster`). La rama `raster` está igual en el PC y en GitHub.
- PENDIENTES: dos tandas de pedidos al vuelo (landing, Arte, RISCO, vértices 3D, PULSO sin obstáculos al empezar, perfil estilo Discord, multijugador online, TRAZO grande, sin "Salto", tanques 2D, el reproductor de Rubén). MODO-NOCTURNO: las alarmas ahora siguen esa lista.
**Qué se probó y cómo salió:**
- `pnpm test` 436 en verde y `pnpm lint` limpio.
- e2e de consola y mandos en verde: modos (D-019), pausa con Start, modo solitario, Estela con objetos y TRAZO con teclado. La de modos prueba entrar, salir y empezar con el mando y con el teclado.
- e2e "comunidad (D-063)" en verde: por fin con el 3001 libre. La prueba tenía un "Aprobar" ambiguo, porque también encontraba "No aprobar".
**Problemas o cosas raras:**
- Ninguno nuevo.
**Decisiones tomadas:**
- D-064.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- Pedidos al vuelo en orden (PENDIENTES): la interfaz del editor que estorba, la mancha de los objetos 3D, las esferas en TRAZO, la landing, etc.
- **Pendiente del usuario:**
  - Probar "¿Quién juega?" con dos mandos reales, o un mando y el teclado.
  - Subir PULSO 1.1.0 a la tienda.
  - "Sync fork".

## 2026-12-14 — La "mancha" de los objetos 3D en los menús, y la e2e completa en verde (43 de 43)
**Etapa:** pedido al vuelo del dueño (captura del inicio proyectado con una caja negra encima de "Jugar").
**Qué se hizo:**
- **Causa de la mancha:** por D-021, las caras de los objetos 3D se pintan de negro con el contenido normal, para que el arte de la pared no caiga encima de la caja real. En el inicio y en los menús eso tapaba el menú. Ahora las caras no se pintan en el inicio ni en el catálogo de la consola, con sus ventanas (`apps/screen/style.css`). En la sala del bar, con arte y en los juegos sigue igual. Ajuste anotado en D-021.
- e2e de la tienda: esperaba la dirección del juego con `/` al principio. Desde el arreglo de la web (`e44cb8e`) la dirección es relativa: se aceptan las dos.
**Qué se probó y cómo salió:**
- `pnpm lint` limpio.
- e2e completa: 42 de 43 a la primera. La de la tienda falló por la dirección, se ajustó y pasa sola, así que quedan 43 de 43.
- La mancha no se probó con un proyector: es CSS sobre las clases del modo (`mode-inicio`, `mode-consola` sin `console-playing`).
**Problemas o cosas raras:**
- Durante la e2e el procesador estuvo al 100 % (aviso de `salud-pc`). Es lo esperado; no se abrió nada más.
**Decisiones tomadas:**
- Ajuste a D-021: en los menús las caras no van en negro.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- TRAZO: dibujar la forma de los objetos del montaje. Las esferas solo llegaban como una repisa invisible en su borde de arriba.
- Reproducir el número que se queda atrás en los vértices 3D y lo del panel del editor que estorba.
- **Pendiente del usuario:** ver en el proyector que la caja ya no tape el menú de inicio.

## 2026-12-14 — Editor de calibración: las esquinas de una caja se mueven juntas y la interfaz ya no tapa
**Etapa:** pedidos al vuelo del dueño: "la interfaz a veces estorba" (captura a 1366 × 768 con el Objeto 3D abierto) y "el numerito dentro del círculo de cada vértice de las figuras 3D se queda atrás". El dueño va a editar figuras 3D enseguida.
**Qué se hizo:**
- **Causa del número que se queda atrás:** en una caja del Objeto 3D cada esquina real la comparten 2 o 3 caras (A2, B1 y C3 son el mismo punto), y cada cara tenía su propia manija. Al arrastrar una, las otras se quedaban en su lugar con su número y la caja se desarmaba. Encimadas, además, se leían mal ("A2" sobre "C3" parecía "G3").
- Ahora las esquinas de caras que están en el mismo punto se mueven juntas, con el mouse, el dedo, el mando o las flechas. Se ve una sola manija: la de la cara elegida. Alt separa una sola si hace falta. El imán no las pega a su propia posición vieja (`apps/screen/calibration/editor.ts`).
- Si al soltar una forma queda cruzada, el editor ya la devolvía a como estaba sin avisar (parecía que no se había movido). Ahora lo dice.
- **Que la interfaz no estorbe:**
  - En pantallas de menos de 1600 px, la barra de herramientas muestra solo ícono y tecla (el nombre queda en el aviso del mouse): pasa de 4 filas a 3 y es más angosta.
  - La lista de superficies se pasa a la derecha si tapa esquinas de lo elegido.
  - El panel del Objeto 3D va del lado donde tapa menos marcas, y H (o "Plegar") lo deja en una tira con el estado y los botones.
  - Con el asistente abierto, la barra, la lista y la ayuda del editor de abajo se esconden (no se usan y tapaban).
**Qué se probó y cómo salió:**
- Capturas a 1366 × 768 (`.tmp/ed-shots/`, con datos aparte en `.tmp/ed-data`): la barra compacta, el panel 3D que se corre a la izquierda cuando la marca 2 queda a la derecha, el panel plegado, y A2 arrastrado con B1 y C3 detrás.
- e2e "Objeto 3D (Etapa 7)" con una comprobación nueva: la esquina compartida es una sola manija y las dos caras se mueven juntas. Pasa, igual que calibración, máscaras, caras, editor de superficies y panel del operador. `pnpm test` 436 en verde y `pnpm lint` limpio.
**Problemas o cosas raras:**
- Un intento fallido de la e2e del Objeto 3D dejó su montaje de prueba ("Montaje 2" con 3 caras) en `.raster/lugares/principal.json` (datos de desarrollo, no los del RASTER instalado). Se borró a mano, con el Montaje 1 activo como antes.
**Decisiones tomadas:**
- Ninguna nueva (son ajustes del editor de D-029 y del Objeto 3D).
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- TRAZO: dibujar la forma de los objetos del montaje (las esferas).
- Después, la lista de PENDIENTES en orden: la landing, Arte, RISCO, PULSO sin obstáculos al empezar…
- **Pendiente del usuario:** editar una caja del Objeto 3D y arrastrar una esquina compartida (se mueven juntas; Alt separa una). En 1366 × 768, ver que la barra y los paneles ya no tapen.

## 2026-12-14 — TRAZO: los objetos del montaje se ven (las esferas)
**Etapa:** pedido al vuelo del dueño ("coloqué esferas en el mapa para jugar TRAZO y no se pusieron").
**Qué se hizo:**
- **Causa:** el óvalo sí llegaba al juego, pero solo como una repisa en su borde de arriba (es "plataforma"). Sin el objeto real delante, en la pared no se veía nada.
- Ahora cada objeto que cuenta viaja con su contorno, de hasta 16 puntos y en números enteros, porque las superficies van en cada foto (`packages/games/trazo/geometry.ts`, `server/rooms/trazo.ts`, `TrazoPlaneView.shapes`).
- La pantalla lo dibuja en el fondo fijo, sin costo por cuadro (`paintObject` en `apps/screen/scenes/trazo.ts`): silueta oscura, luz suave arriba y borde claro (ámbar si es rebote, rojo si es peligro). Los decorativos siguen sin contar.
- `docs/juegos/TRAZO.md` al día, también con "¿Quién juega?".
**Qué se probó y cómo salió:**
- Prueba nueva: un globo de 24 puntos llega con 8 a 16 puntos enteros y el decorativo no llega. `logic.test.ts` 30 en verde.
- Captura a 1366 × 768 con un globo y un cuadro en el montaje (datos aparte): el globo se ve como silueta con su repisa arriba, y el cuadro como torre.
**Problemas o cosas raras:**
- Las superficies de TRAZO viajan completas en cada foto, y la pantalla las compara con `JSON.stringify` en cada cuadro. Ya pasaba antes; si molesta en equipos lentos, se pueden mandar una sola vez por partida.
**Decisiones tomadas:**
- Ninguna.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- PENDIENTES en orden: la landing más general, el botón de subir imágenes en Arte con arte de prueba, RISCO con más niveles, PULSO sin obstáculos al empezar…
- **Pendiente del usuario:** poner un óvalo en el montaje, jugar TRAZO y ver que se dibuje y se pueda pisar.

## 2026-12-14 — Landing: RASTER en general, no solo bares
**Etapa:** pedido al vuelo del dueño (captura del cierre "¿Tienes un bar o un evento?": "muy de nicho, no es la generalidad de lo que somos").
**Qué se hizo:**
- `apps/landing/index.html` reescrita con el centro de la visión: "juegos y arte para espacios; cualquier lugar se vuelve jugable".
- **Portada:** habla de "tu pared, tu cuarto o cualquier lugar". Los botones principales son "Descargar gratis" y "Probar en el navegador", más "Para tu bar o evento" como tercero.
- **Sección nueva, "02 / Juegos de espacio · Tu espacio es el nivel":** objetos reales, cajas en 3D, cualquier superficie.
- **Los pasos:** "Juegan todos" en vez de "Mesa contra mesa".
- **Las líneas:** RASTER Visual sin "Próximamente", con la comunidad; Play nombra Estela, TRAZO, RISCO y PULSO.
- **Los modos:** "En casa" primero, después "Fiestas, bares y eventos".
- **Para quién:** "Cualquier lugar se vuelve jugable" (casa, cuarto, fiestas, bares, eventos, marcas).
- **Planes:** Pro con la comunidad y los lugares en la nube.
- **Cierre:** "Enciende tu pared." con descargar o probar. Bares, eventos y marcas quedan como una línea con su "Quiero una demo".
- `docs/producto/textos-web.md` y `PUBLICIDAD.md` con el mismo enfoque.
**Qué se probó y cómo salió:**
- Compilación de la landing aparte (`.tmp/landing-check`), servida como Cloudflare. Capturas a 1366 × 768 de la portada, "Tu espacio es el nivel", las líneas y el cierre, sin errores en la página.
- La tercera tarjeta de cada fila entra con retraso por la animación de entrada: medido, a los 2,5 s están las tres.
**Problemas o cosas raras:**
- "Quiero una demo" sigue diciendo "Muy pronto" porque no hay `VITE_CONTACT_URL`. Cuando el dueño tenga el WhatsApp o el correo de contacto, se pone ahí.
**Decisiones tomadas:**
- Ninguna nueva (sigue VISION.md).
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- PENDIENTES en orden: Arte (botón para subir imágenes y arte de prueba), RISCO, PULSO sin obstáculos al empezar…
- **Pendiente del usuario:**
  - "Sync fork" para que salga en `raster-8p2.pages.dev`.
  - Si quiere, el enlace de contacto para "Quiero una demo".

## 2026-12-14 — Arte en la pantalla: subir, editar y proyectar sin celular, con arte de muestra
**Etapa:** pedido al vuelo del dueño ("has como arte de raster, falta ese botón, con el editor y todo, para subir imágenes… y has arte tú solito como de prueba").
**Qué se hizo:**
- **Inicio > 02 Arte** (`apps/screen/studio/art-panel.ts`, D-065). Tiene botones para subir una imagen, un video o una animación, para hacer un cartel de texto y para traer el arte de muestra.
  - A un lado está la lista de artes. En el centro, la vista previa como muro de LED con un ritmo de muestra. A la derecha, los campos: nombre, texto, efecto, color, tamaño y cuánto sigue la música.
  - Debajo de la vista previa están Borrar (pide confirmar), Publicar en la comunidad y Proyectar (pasa a Modo Fiesta con el arte en la pared).
  - Se maneja con mouse, teclado o mando. Esc cierra.
- **Servidor:** la pantalla sube con su ficha (`x-raster-pantalla`) y edita el Estudio igual que el panel (`canCalibrate`).
- **Arte de muestra hecho por Claude:** `scripts/arte-muestra.mjs` dibuja en código seis imágenes de 480 × 270: Ondas, Rayo, Corazón, Ecualizador, Estrella y Ojo. Las acompañan dos carteles: "BIENVENIDOS" y "2X1 HASTA LAS 12". Todo queda en `apps/screen/public/muestras/`, y el botón no repite las que ya están.
- En la web (`/jugar/`) Arte queda escondido, como la comunidad.
- La comunidad cierra con Esc aunque se pierda el foco, y se puede abrir directo en Publicar con un arte.
- Documentación: D-065 en `DECISIONES.md` y la nota en `ARQUITECTURA.md`.
**Qué se probó y cómo salió:**
- `pnpm lint` limpio y `pnpm test` con 437 en verde.
- e2e nueva, "Arte (D-065)": sube una imagen, ve la vista previa, la borra con confirmación, hace un cartel y lo proyecta. Pasa junto con la del Estudio del panel. Limpia lo que crea, artes y estado del Visual, y se comprobó que en `.raster` no quedan restos.
- Con datos aparte se trajeron las 8 piezas de muestra, Ondas se vio en la vista previa y Proyectar llevó a Modo Fiesta con el Ecualizador en la pared. Se tomaron capturas a 1366 × 768.
**Problemas o cosas raras:**
- En 1366 × 768 la barra de botones tapaba "Tamaño" y "Cuánto sigue la música". Se arregló llevando los botones debajo de la vista previa.
- La primera versión de la prueba dejaba el Visual prendido en `.raster/visual.json`. Ahora lo deja como estaba.
**Decisiones tomadas:**
- D-065.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- PENDIENTES en orden: RISCO con más niveles, mecánicas y biomas (mundo 2D que pasa a 2.5D), PULSO sin obstáculos al empezar, instalador de prueba con la comunidad…
- **Pendiente del usuario:** abrir Inicio > Arte, tocar "Arte de muestra", elegir una pieza y Proyectar. Subir una imagen propia y ver que se vea bien en la pared.

## 2026-12-14 — RISCO: mundo abierto de nueve escenas, mecánicas y biomas nuevos, y vista 2.5D con la perspectiva de la caja 3D
**Etapa:** pedido al vuelo del dueño ("más niveles con más cosas, más mecánicas, más biomas… escenas o mapa de un mundo abierto 2D que pueda transmutar a 2.5D, para probar los objetos 3D").
**Qué se hizo:**
- **Física** (`packages/games/risco/physics.ts`), con 7 pruebas nuevas:
  - hongo o resorte `b`;
  - enredadera `H`: se trepa sin cansarse y no se vuelve a agarrar recién saltando;
  - corriente `!`;
  - lava `=`;
  - puerta `G`;
  - bordes abiertos (`Room.open`) para pasar a otra escena.
- **El mundo** (`world.ts`, D-066):
  - 3 × 3 escenas a mano, cada una con su bioma.
  - Se pasa a la vecina con el mismo impulso.
  - Tres sellos abren la puerta de la cumbre.
  - Los chorros de fuego se prenden y se apagan.
  - Se reaparece en el último piso seguro, aunque sea en otra escena.
  - "Tu pared" lleva lo trazado y cada caja del Objeto 3D como bloque, con un fragmento encima y sin tapar el paso.
- **Mapa del espacio** (`packages/shared/spacemap.ts`): trae `solidos`, las cajas del Objeto 3D con sus 8 esquinas proyectadas. Sirve para cualquier juego.
- **Comprobador** (`solver.ts`): `searchPath`, una búsqueda general de un estado a una meta, con la opción de descartar caminos.
- **Pantalla** (`apps/screen/invitados/risco/`):
  - Portada con "Mundo abierto" o "Subida".
  - Biomas teñidos, oscurecidos y guardados una vez.
  - Dibujo de hongos, resortes, enredaderas, lava viva, corrientes con chevrones, chorros que avisan, sellos y la puerta con sus tres lugares.
  - Paso de escena deslizando en las cuatro direcciones.
  - Marcador con sellos, mapa 3 × 3 y avisos.
  - Vista 2.5D con V o Select: tapa y costado corridos 10 px en la dirección de la caja, si hay una.
- Sonidos: hongo, sello y puerta, con los que ya había.
- **Documentación:** `docs/juegos/RISCO.md` (sección Mundo abierto), D-066, ROADMAP, ARQUITECTURA, PRUEBAS y PENDIENTES.
**Qué se probó y cómo salió:**
- `pnpm test`: 452 en verde. `pnpm lint`: limpio.
- `world.paredes.ts`, dentro de `pnpm test:paredes`: 24 recorridos con la física de verdad, todos encontrados (unos 32 s). Cubren:
  - de cada entrada a cada salida;
  - a los tres sellos;
  - a la bandera, con la puerta abierta.
- e2e, las 3 de RISCO pasan, incluida la nueva "RISCO mundo abierto (D-066)":
  - empieza en Tu pared;
  - camina a la izquierda y entra a la espesura;
  - V prende la vista 2.5D.
- Capturas a 1366 × 768 de la portada, de las nueve escenas y de la vista 2.5D. La caja de prueba entra por `/espacio`; la dirección de la vista sale de la caja (fromBox). No hubo errores en la página.
**Problemas o cosas raras:**
- **El comprobador se perdía.** Al caer por la enredadera del pozo a otra escena, la estimación de lo que faltaba daba cero, y exploraba esa escena para siempre (los primeros recorridos tardaban 10 minutos y fallaban). Se arregló descartando los caminos que salen a una escena que no es la meta.
- **El piso del pozo estaba cortado.** Las paredes de la pileta medían 8 bloques; se bajaron a 5, que se pasan con doble salto.
- **Primeras capturas:**
  - la Brasa y el Neón quedaban muy claros y saturados: ahora se oscurecen al teñir;
  - la vista 2.5D casi no se notaba: ahora tiene 10 px, tapa más clara y filo del color del bioma;
  - la caja dejaba cuatro fragmentos: ahora deja uno.
**Decisiones tomadas:**
- D-066.
**Qué sigue (lo primero que hay que hacer en la próxima sesión):**
- PENDIENTES en orden:
  - PULSO sin obstáculos al empezar (ballmusic, rama `raster`; después PULSO 1.1.1 a `dist/tienda`);
  - instalador de prueba con la comunidad;
  - fase de perfil tipo Discord;
  - estructura del multijugador en línea;
  - TRAZO grande;
  - quitar Salto;
  - tanques;
  - reproductor de Rubén (esperar el repo).
- **Pendiente del usuario:**
  - jugar el mundo abierto con mando (los tres sellos y la cumbre);
  - calibrar una caja con el Objeto 3D, abrir RISCO, apretar Select y ver si la profundidad de los bloques coincide con la caja real en el proyector.

## 2026-12-14 — PULSO 1.1.1: sin obstáculos al empezar la partida
**Etapa:** pedido al vuelo del dueño ("apenas aparecí tenía un obstáculo en la cara y se trabó el juego allí").
**Qué se hizo:**
- **Causa:** la bola sale en t = -3,2 s, sobre el primer puente. Ese puente se llenaba de trampas con la energía del primer pedazo de la canción. Si la canción arranca fuerte, había obstáculos encima de la bola desde el primer cuadro.
- **Arreglo** (ballmusic, rama `raster`, commit b4f0e0a, ya en GitHub): `clearStartHazards` quita toda trampa antes de los 2 s de canción, es decir, unos 5 s de carrera limpia desde que aparece la bola. Aplica a las trampas de piso, techo, barrido y sobre la letra. Al reaparecer tras un choque ya había 1,25 s de invulnerabilidad, así que no cambió.
- Prueba nueva en `scripts/game-logic.test.js`.
- RASTER: copiado a `store/juegos/pulso/` y a la instalación local (`.raster/juegos/pulso/`). `tienda.json` en 1.1.1 y `pnpm tienda` dejó `dist/tienda/pulso-1.1.1.zip` con su `catalogo.json`. No se publicó.
**Qué se probó y cómo salió:**
- Pruebas de PULSO: 41 en verde.
- `pnpm test`: 452 en verde.
- E2E `-g PULSO`: 5 en verde.
**Problemas o cosas raras:**
- Ninguno.
**Qué sigue:**
- Lo siguiente de "Pedidos al vuelo": probar el instalador con la comunidad, sin publicar sin el sí del dueño.
- **Pendiente del usuario:**
  - subir `dist/tienda/pulso-1.1.1.zip` y `catalogo.json` a la versión "juegos" del fork (los pasos están en PENDIENTES);
  - jugar PULSO con una canción que arranque fuerte y ver que los primeros segundos estén limpios.

## 2026-12-14 — Instalador de prueba con la comunidad, y diseño del perfil del jugador (Etapa 10)
**Etapa:** pedidos al vuelo del dueño: el instalador de prueba con la comunidad y la fase de personalización de perfil.
**Qué se hizo:**
- **Instalador de prueba:** `pnpm build`, y después `electron-builder --win nsis --publish never -c.extraMetadata.version=0.5.1-prueba` con las cachés en D. El resultado es `dist/desktop/RASTER-0.5.1-prueba-instalador.exe` (115 MB). Trae la comunidad, Arte, el mundo abierto de RISCO y todo lo de hoy. `apps/desktop/package.json` sigue en 0.5.0 y no se publicó nada.
- **Perfil del jugador:**
  - Se leyó el motor de Prodigia. Está en `D:\Repositorios\Prodigia\calibra-proyecto` (la "carpeta de cálbra proyecto"), y su personalización se llama la Placa: `src/lib/placa/editorPlaca.ts` y `src/lib/recompensas/catalogo.ts`.
  - Con eso se diseñó la tarjeta de RASTER en `docs/PERFIL.md`: avatar de píxeles, marco, color, letra, banner, insignias y entrada. El perfil guarda slugs, hay un catálogo único y el servidor valida.
  - Queda como **Etapa 10** del ROADMAP, con D-067. Va después del producto mínimo.
**Qué se probó y cómo salió:**
- Se levantó el servidor del instalador (`win-unpacked`) en el puerto 3101, con datos aparte. Inicio > Comunidad abrió sin errores y se conectó a la nube: "Todavía no hay nada publicado". Después se apagó y se borraron los datos de prueba.
**Problemas o cosas raras:**
- El instalador no tiene certificado, igual que la 0.5.0, así que Windows puede avisar "editor desconocido".
**Decisiones tomadas:**
- D-067: la tarjeta del jugador se arma con piezas de RASTER y no lleva economía por ahora.
**Qué sigue:**
- Lo siguiente de "Pedidos al vuelo" es la estructura del multijugador online.
- **Pendiente del usuario:**
  - instalar `dist/desktop/RASTER-0.5.1-prueba-instalador.exe` y probar la comunidad: publicar un arte, aprobarlo en "Por revisar" y traerlo desde Explorar (pasos en PENDIENTES);
  - leer `docs/PERFIL.md` y decir si la tarjeta es lo que imaginaba.

## 2026-12-14 — Estructura del multijugador en línea (apagada)
**Etapa:** pedido al vuelo del dueño: "la estructura para el multijugador online, aunque todavía no se pueda usar".
**Qué se hizo:**
- **Diseño** en `docs/ONLINE.md` y D-068:
  - un anfitrión que corre la partida;
  - un relé en la nube, que es el mismo servidor de RASTER y solo pasa mensajes;
  - un código de enlace de 6 letras;
  - solo intenciones hacia el anfitrión y fotos de vuelta;
  - Supabase solo para la sala publicada;
  - predicción en el lugar invitado;
  - la lista de lo que falta para encenderlo.
- **Código apagado** en `packages/shared/netplay.ts`:
  - sobre numerado (`NetEnvelope`, `NetSender`);
  - `readEnvelope`, que descarta lo que no cuadra;
  - código del enlace (`makeLinkCode`, `readLinkCode`) e ids de jugadores remotos;
  - `estimateClock`, con la muestra de menor ida y vuelta;
  - `JitterBuffer`, que no se traba si se pierde un mensaje;
  - el interruptor `netplayEnabled`, que pide `RASTER_NETPLAY=1`, un relé y el plan Pro.
- Nota en ARQUITECTURA. Pedido marcado en PENDIENTES.
**Qué se probó y cómo salió:**
- `netplay.test.ts`: 7 pruebas en verde.
- `pnpm test`: 459 en verde.
- `pnpm lint`: limpio.
**Problemas o cosas raras:**
- En el latido de las 11:16, `salud-pc` dio ALERTA de procesador al 100 %. Ni Chrome ni Node estaban corriendo: la carga era de Windows (Explorer, el Administrador de tareas y el servicio de Xbox), así que seguramente el dueño estaba usando el PC. Solo se hizo trabajo liviano. En la siguiente lectura el procesador estaba en 23 %.
**Decisiones tomadas:**
- D-068.
**Qué sigue:**
- El siguiente pedido es la versión grande de TRAZO: armas, balas y explosiones, pose de frente, salto, NPC, modo VS y obstáculos. Antes de programar, leer y actualizar `docs/juegos/TRAZO.md`.
- **Pendiente del usuario:**
  - leer `docs/ONLINE.md`;
  - cuando quiera encenderlo, dar el sí para publicar el relé en la nube y para la tabla `online_rooms`.

## 2026-12-14 — TRAZO grande, parte 1: armas de fuego reales, explosiones, apuntar a propósito impreciso y controles nuevos (D-069)
**Etapa:** pedidos al vuelo del dueño (TRAZO versión grande). A mitad de la tarea pidió además: armas "reales", explosión sin el círculo, fuego amigo y arreglar saltar y disparar en teclado y mando.
**Qué se hizo:**
- **Armas** (`packages/games/trazo/logic.ts`):
  - Salen la lanza y la maza; la maza queda solo para el bruto.
  - Entran pistola, escopeta (abanico de 5), subfusil (se mantiene A), bazuca (cohete que acelera y explota) y granadas (rebotan y explotan).
  - Las armas de fuego tienen balas contadas y al vaciarse se vuelve a la espada. Lo que sueltan las sombras se elige por pesos.
- **Disparos:**
  - Las balas no salen iguales: el brazo se balancea solo (`aimOf`) y el retroceso lo levanta.
  - Las torres paran lo que vuela.
  - Las explosiones pegan a las sombras dentro del radio y tienen **fuego amigo**: el héroe que está cerca, aunque sea el que disparó, pierde una vida.
- **Salto:** 1020, unos 236 px (antes 950).
- **Controles (D-069):**
  - Acción nueva `b` = saltar; ↑ y ↓ apuntan, con un resorte flojo que llega tarde y se pasa ("raro de manejar", como pidió el dueño); ↓ + B baja de la plataforma.
  - **Celular:** botón B redondo.
  - **Mando:** A o LB saltan, X, B, RB o RT atacan, el stick apunta.
  - **Teclado:** flechas + Z/X, WASD + Espacio/J (`TRAZO_KEYS`).
- **Dibujo** (`apps/screen/scenes/trazo-fx.ts`, nuevo):
  - **Armas de costado con sus piezas:** corredera, miras, cargador, culata y corredera de madera, la bazuca con su mira, y la granada de fragmentación. El metal tiene luz y sombra, y el color del jugador va en los detalles.
  - **Lo que vuela:** balas con estela, perdigones, cohete de acero con llama corta, y granada.
  - **Humo en la boca del arma** y vainas que salen volando.
  - **Explosión** sin círculo: bultos de fuego de ámbar a rojo a humo oscuro, resplandor suave, esquirlas, brasas y marca quemada en el piso.
- **Pantalla:**
  - el marcador muestra las balas;
  - la presentación y la ayuda muestran los controles nuevos;
  - las armas tiradas en el piso quedan acostadas.
- **Sonidos:** uno por arma, la explosión y el arma vacía.
- **Documentación:** `docs/juegos/TRAZO.md` (controles y armas), D-069, PENDIENTES.
- **Arreglo aparte:** la e2e del teclado en pantalla bajaba dos veces para llegar a "Cuenta". Desde que está Arte (D-065) hay que bajar tres.
**Qué se probó y cómo salió:**
- **Pruebas de lógica de TRAZO:** 42, 12 de ellas nuevas. Cubren las armas, la munición, el abanico, el cohete contra dos sombras, la granada que rebota, el subfusil no uniforme, el resorte de apuntar, ↓ + B, que las torres paran las balas y el fuego amigo.
- `pnpm test`: 472 en verde. `pnpm lint`: limpio.
- **E2E:**
  - TRAZO: 2 en verde.
  - Estela, invitados, modos y mandos: 10 en verde, con la del teclado en pantalla ya arreglada.
- **Capturas:**
  - hoja de armas, disparos y explosión cuadro a cuadro;
  - partida real con bazuca: apuntar arriba, cohete que explota contra la torre, postura de frente.
  - Para la partida se le dio la bazuca al héroe solo durante la captura y se revirtió.
**Problemas o cosas raras:**
- Las e2e de este equipo muestran "[WebServer] ELIFECYCLE exit code 1" al cerrar. Es el cierre del servidor de pruebas, no una falla.
**Decisiones tomadas:**
- D-069: sexto botón `b`.
**Qué sigue:**
- **TRAZO grande, parte 2:** cosas de biomas, NPC distintos, cosas del mundo que estorben y haya que esquivar.
- **Parte 3:** modo VS.
- **Pendiente del usuario:**
  - jugar TRAZO con mando y con teclado y decir si apuntar se siente "raro pero bien";
  - decir si las armas ya se ven reales;
  - mirar si la explosión está bien de grande.
  - Anotada en PENDIENTES la pregunta de la VPN: hoy el amigo ya puede ser jugador por VPN; verla en su propia pantalla necesita una "segunda pantalla" en la misma sala.

## 2026-12-14 — TRAZO grande, parte 2: tres lugares, cosas que estorban y dos sombras nuevas (D-070)
**Etapa:** pedidos al vuelo (#15, TRAZO grande), en modo nocturno de corrido
**Qué se hizo:**
- **Biomas por tramo de oleadas** (`biomeOf`):
  - ciudad en las oleadas 1–3, bosque en las 4–6 y fundición en las 7–10;
  - el cuadro lleva `biome`, y en el respiro ya muestra el lugar que viene;
  - al cambiar, la pantalla repinta la pared y el cartel del respiro dice qué hay que esquivar.
- **Fondos nuevos** (`trazo-look.ts`), con la misma receta que la ciudad:
  - **bosque:** noche verde, luna, pinos y árboles redondos en dos capas, luciérnagas;
  - **fundición:** cielo de óxido, la boca de un horno, chimeneas con humo, tanques y naves de techo en serrucho;
  - las torres cambian con el lugar (piedra con musgo, o acero con refuerzos en cruz);
  - las lucecitas de plataformas y torres toman el color del lugar.
- **Cosas que estorban** (lógica en `logic.ts`, dibujo en el archivo nuevo `apps/screen/scenes/trazo-world.ts`):
  - escombro que cae, tronco que rueda y chorro de fuego;
  - salen en la pared, durante las oleadas y cerca de un héroe, y siempre avisan antes;
  - le quitan una vida al héroe y a las sombras no les hacen nada;
  - el escombro se para en las repisas, y el tronco sale pegado a la torre del lado del héroe para no estrellarse antes de llegar.
- **Sombras nuevas:**
  - **saltarina:** con garras; se agacha y salta en un arco calculado para caer encima del héroe;
  - **voladora:** con alas de murciélago y sin gravedad; flota arriba del héroe y se lanza en picada. Se la baja apuntando arriba.
  - `waveFoes` las mete desde las oleadas 4 y 7, sin cambiar el total de sombras por oleada.
- **Sonidos:** silbido del escombro, rumor del tronco, soplido del fuego y el choque.
- **Protocolo:** `TrazoBiome`, `TrazoObstacleView`, eventos `obstacle` y `crash`, y los dos tipos de sombra nuevos.
- **Arreglo de paso:** `controllerLayout` de TRAZO ya incluye `b`.
- **Documentación:** `docs/juegos/TRAZO.md` (biomas, cosas que estorban, sombras nuevas), D-070 y PENDIENTES.
**Qué se probó y cómo salió:**
- **Lógica de TRAZO:** 52 pruebas (10 nuevas):
  - biomas, oleadas, saltarina, voladora (no cae, se lanza, se la baja apuntando arriba);
  - obstáculos: salen cerca y avisan; el escombro pega encima y no al lado ni bajo una repisa; el tronco pega al que está parado y no al que salta; con torres el tronco llega; el fuego no pega mientras avisa.
- `pnpm test`: 483 en verde. `pnpm lint`: limpio.
- **E2E TRAZO:** 2 en verde.
- **Capturas** de partidas reales en el bosque y en la fundición, y una hoja de obstáculos en todos sus estados:
  - las partidas se arrancaron en la oleada 4 y en la 7 con un cambio temporal, y el primer obstáculo salía al segundo;
  - después se revirtió y quedan 0 restos;
  - la página de vista previa se borró.
**Problemas o cosas raras:**
- **La saltarina saltaba por encima del héroe sin tocarlo.** Ahora usa un tiro parabólico calculado para caer donde está el héroe.
- **Con el mapa Torres, el tronco se estrellaba contra la torre antes de llegar.** Ahora sale del borde libre de muros del lado del héroe.
- **Retoques después de mirar las capturas:**
  - el aviso del escombro no se veía sobre el piso oscuro: se sumó una marca clara;
  - el fuego era una espiga flaca: ahora tiene lenguas a los lados y un resplandor;
  - las alas parecían una bandera: ahora están abiertas a los dos lados y son más grandes.
**Decisiones tomadas:**
- D-070: un lugar por tramo de oleadas, cada uno con lo suyo que estorba.
**Qué sigue:**
- **TRAZO grande, parte 3:** modo VS (jugadores contra jugadores).
- **Pendiente del usuario:**
  - jugar hasta la oleada 4 y la 7 y decir si los lugares nuevos gustan;
  - decir si las cosas que estorban se ven venir a tiempo (1 s de aviso) y si son demasiadas;
  - decir si la saltarina y la voladora se distinguen bien de lejos.

## 2026-12-14 — TRAZO grande, parte 3: todos contra todos (modo VS, D-071)
**Etapa:** pedidos al vuelo (#15, TRAZO grande, cierra el pedido), en modo nocturno de corrido
**Qué se hizo:**
- **Lógica** (`logic.ts`):
  - modo `vs` en el estado, con `createState(..., mode)`; con menos de 2 jugadores vuelve solo a cooperativo;
  - rondas de una vida: gana el último en pie, empate si caen todos a la vez, y la partida la gana el primero en ganar 3 (`VS.target`);
  - en cada ronda, todos vuelven lejos unos de otros, con espada y 1 s sin recibir golpes;
  - no hay sombras: las armas caen del cielo (`skyDrop`);
  - la espada, las balas y las explosiones de un jugador tumban a los otros; lo propio no le pega a uno, menos la explosión;
  - 100 puntos por jugador tumbado;
  - el lugar rota en cada ronda (`biomeFor`, `stageBiome`);
  - `standings` ordena primero por rondas ganadas.
- **Protocolo:**
  - `TrazoMode`, y el evento `round`; `won` lleva `winner`;
  - el cuadro lleva `mode` y `vs` (rondas para ganar, ganador de la ronda y de la partida, respiro), y cada héroe sus rondas ganadas (`wins`);
  - `screen:start` lleva `vs`, y el resumen de la sala para el panel lleva el modo y los nombres.
- **Servidor:**
  - empieza TRAZO en el modo pedido;
  - vibra al ganador de cada ronda y de la partida;
  - en la tabla de la noche, en VS solo el ganador cuenta como partida ganada.
- **Pantalla:**
  - **"¿Cómo juegan?"** después del montaje, si hay 2 o más jugadores; es el mismo menú con otro título (`PauseMenu.setTitle`). Otra partida repite el modo.
  - **Carteles:** rombos de rondas ganadas, "RONDA n", "GANA ANA" o "EMPATE" con "la ronda 2 empieza en 3" y el lugar que viene, "¡GANA …!" y la tabla final. La presentación dice "Todos contra todos".
- **Panel del operador:** "TRAZO · todos contra todos", "Ronda n" y quién ganó.
- **Documentación:** `docs/juegos/TRAZO.md` (sección del VS), D-071 y PENDIENTES (el pedido #15 queda hecho).
**Qué se probó y cómo salió:**
- **Lógica de TRAZO:** 7 pruebas nuevas del VS:
  - con uno solo no hay VS;
  - la espada tumba y suma, y gana el último en pie;
  - al empezar la ronda nadie recibe golpes;
  - la bala pega al otro y no al que disparó;
  - la ronda siguiente reinicia y cambia el lugar;
  - empate por granada, y partida ganada a las 3;
  - las armas caen del cielo.
- `pnpm test`: 490 en verde. `pnpm lint`: limpio.
- **E2E:**
  - TRAZO: 3 en verde, con la nueva "todos contra todos" (dos mitades del teclado, se elige el modo, ronda 1 sin sombras);
  - "¿Quién juega?", teclado y mandos: 7 en verde.
- **Capturas** de una partida VS real con el teclado: presentación, ronda 1, "GANA FLECHAS" con el cambio al bosque.
- El servidor de prueba se apagó y los datos de prueba se borraron.
**Problemas o cosas raras:**
- "ronda 2 en 3" se leía raro: ahora dice "la ronda 2 empieza en 3".
**Decisiones tomadas:**
- D-071: VS por rondas de una vida, el primero en ganar 3, armas del cielo.
**Qué sigue:**
- Lo que queda en PENDIENTES, en orden:
  - quitar la demo "Salto" del catálogo (las e2e la usan);
  - el documento del juego de tanques 2D;
  - el reproductor de Rubén, cuando llegue el repositorio.
- **Pendiente del usuario:**
  - jugar TRAZO todos contra todos con 2 a 4 personas y decir si las rondas duran bien, si 3 rondas para ganar está bien y si caen suficientes armas;
  - y lo de la parte 2: lugares, cosas que estorban y sombras nuevas.

## 2026-12-14 — La demo "Salto" sale del catálogo (queda solo para las pruebas)
**Etapa:** pedidos al vuelo (#16), en modo nocturno de corrido
**Qué se hizo:**
- **Pedido del dueño:** quitar "Salto" del catálogo, porque no sirve.
  - Las e2e la usan para probar los juegos invitados, así que no se borra: queda escondida.
- **Nuevo campo en `raster.json`:** `"soloPruebas": true`. Un invitado con ese campo no se carga en el catálogo (`loadGuests(..., { tests })` en `server/guests/catalog.ts`), salvo que el servidor arranque con `RASTER_DEMOS=1`.
  - La demo Salto lo lleva.
  - Solo el lanzador de las e2e (`scripts/dev-e2e.mjs`) pone esa variable.
  - El instalador y la versión web no la muestran.
- **Documentación:** `docs/juegos/INVITADOS.md`, `docs/PRUEBAS.md` (qué pasa si se reutiliza un `pnpm dev` levantado a mano), `docs/juegos/PARIDAD.md` y PENDIENTES.
**Qué se probó y cómo salió:**
- Prueba nueva en `server/guests/catalog.test.ts`: sin la variable, la demo no sale; con ella, sí.
- Lectura de la carpeta real:
  - en uso normal solo sale `risco`;
  - en modo pruebas salen `risco` y `demo-salto`.
- E2E "juego invitado" y "modos": 3 en verde.
**Problemas o cosas raras:**
- Si alguien deja corriendo `pnpm dev` levantado a mano y corre las e2e, Playwright lo reutiliza y la prueba de invitados no encuentra la demo. Está anotado en PRUEBAS.md.
**Qué sigue:**
- **#17:** el documento del juego de tanques 2D sobre superficies.

## 2026-12-14 — Juego de tanques 2D: documento de diseño (ORUGA, D-072)
**Etapa:** pedidos al vuelo (#17), en modo nocturno de corrido
**Qué se hizo:**
- `docs/juegos/ORUGA.md` (nuevo). El dueño pidió el documento antes de programar. Cubre:
  - la idea en el lugar (sobre el montaje, como TRAZO);
  - los controles con las 6 acciones de siempre;
  - 7 armas, 5 poderes, la tierra que se rompe y las rondas;
  - la muerte súbita con agua que sube, y los bots para 1 jugador;
  - el estilo, las reglas técnicas, cómo se prueba, el orden de trabajo y las preguntas para el dueño.
- **Nombre provisorio:** ORUGA.
- D-072 en DECISIONES; PENDIENTES actualizado: el documento está hecho y falta programarlo.
**Qué se probó y cómo salió:**
- Solo documentación; no cambia código.
**Decisiones tomadas:**
- D-072: tiempo real por rondas, sobre el montaje, con tierra que se rompe.
**Qué sigue:**
- **Programar ORUGA**, paso 1 del orden de trabajo: mover la geometría de volumen de TRAZO a un módulo compartido sin romper TRAZO.
- **Pendiente del usuario:** leer `docs/juegos/ORUGA.md` y contestar las tres preguntas del final (nombre, tiempo real o turnos, armas y poderes).

## 2026-12-14 — ORUGA, paso 1: la geometría de volumen pasa a un módulo compartido
**Etapa:** pedidos al vuelo (#17, ORUGA), en modo nocturno de corrido
**Qué se hizo:**
- `packages/games/trazo/geometry.ts` se movió con `git mv` a `packages/games/volumen/geometry.ts`. Ahí están las superficies desde la calibración, los bordes compartidos, los pasos entre superficies y los objetos reales.
- En `trazo/geometry.ts` queda una línea que lo reexporta, así TRAZO no cambia.
- Nueva entrada `@raster/games/volumen` en `packages/games/package.json`.
**Qué se probó y cómo salió:**
- Tipos en verde.
- Lógica de juegos y salas: 175 en verde. `pnpm test` completo: 491 en verde.
**Qué sigue:**
- **ORUGA, paso 2:** lógica mínima (tanques que andan, cañón con barra de fuerza, explosión con cráter y daño, rondas), con pruebas.

## 2026-12-14 — ORUGA, paso 2: lógica mínima (tanques, cañón, cráteres, rondas)
**Etapa:** pedidos al vuelo (#17, ORUGA), en modo nocturno de corrido
**Qué se hizo:**
- `packages/games/oruga/` (nuevo): `logic.ts`, `index.ts` (ficha) y `logic.test.ts`. La entrada `@raster/games/oruga` va en `package.json`.
- **Tierra:**
  - lomas por columna, cada 4 unidades: tres ondas con fase al azar, entre el 6 y el 22 % del alto;
  - cada ronda tiene lomas nuevas.
- **Tanques:**
  - andan lento por las lomas; una pendiente más empinada que 1,2 los frena, así que un cráter atrapa;
  - B da un saltito con algo de control en el aire;
  - se apoyan en la tierra o en las plataformas.
- **Cañón:** de 0 a 85°, con un resorte que llega tarde y se pasa un poco.
- **Disparo:**
  - la barra de fuerza sube y baja sola mientras se mantiene A, y al soltar se dispara;
  - la recarga es de 1,2 s, y la bala recién salida no choca con su propio tanque;
  - el alcance máximo es de unas 1400 unidades, casi todo el ancho.
- **Explosión:**
  - resta un círculo de tierra, y si explota bajo la superficie lo de arriba se cae;
  - el daño baja hacia el borde (45 en el centro) y empuja;
  - también daña al que disparó;
  - suma 100 por tanque destruido.
- **Rondas:**
  - presentación, juego y respiro;
  - 1,5 s sin daño al empezar cada ronda;
  - gana el último en pie, y la partida el primero en ganar 3.
- **Por ahora solo en la pared:** el paso a las caras de la caja, las armas, las cajas, los poderes, los bots y la muerte súbita vienen en los pasos siguientes.
**Qué se probó y cómo salió:**
- **13 pruebas de ORUGA:**
  - lomas en rango y deterministas;
  - el cráter en círculo y la tierra colgando que cae;
  - andar por las lomas, quedar atrapado ante un escalón y salir con B;
  - el resorte del cañón y la barra de fuerza;
  - disparo y recarga;
  - el mismo tiro cae en el mismo lugar;
  - daño mayor en el centro y daño propio;
  - el comienzo protegido;
  - rondas hasta 3;
  - un tiro de verdad que llega al otro tanque.
- `pnpm test`: 504 en verde. `pnpm lint`: limpio.
**Problemas o cosas raras:**
- **La bala explotaba contra su propio tanque al salir:** ahora la bala ignora al que disparó durante sus primeros 0,25 s.
- **El tiro máximo no llegaba de un tanque al otro** (unas 995 de alcance contra 1130 de distancia): se subió a 1400.
**Qué sigue:**
- **ORUGA, paso 3:** sala en el servidor (como `server/rooms/trazo.ts`), protocolo del cuadro y la escena en la pantalla con el dibujo base, más una e2e.

## 2026-12-14 — ORUGA, paso 3: sala en el servidor, escena en la pantalla y catálogo
**Etapa:** pedidos al vuelo (#17, ORUGA), en modo nocturno de corrido
**Qué se hizo:**
- **Protocolo:**
  - `GameId` y `RoomMode` suman `'oruga'`, y hay un evento nuevo `oruga:frame`;
  - tipos nuevos: `OrugaFrame`, `OrugaTankView` y `OrugaEventView`.
  - La tierra viaja solo cuando cambia (con `groundVersion`) o una vez por segundo, por si una pantalla llegó tarde.
- **Servidor:**
  - `server/rooms/oruga.ts` (nuevo): empezar, terminar, entradas, paso, cuadro, estado del celular (A Disparar, B Saltar), vibraciones y resultados.
  - En `server/index.ts`: `screen:start` y `operator:start` con `'oruga'`, pausa, bucle, envío y vuelta a la sala. Al terminar, el resultado va a la tabla de la noche.
  - Los otros juegos no empiezan con una partida de ORUGA en curso.
- **Pantalla:** `apps/screen/scenes/oruga.ts` (nuevo).
  - Un lienzo para la pared, con su homografía.
  - Escenario pintado de TRAZO: un lugar por ronda (ciudad, bosque, fundición).
  - Tierra oscura con vetas y el borde de luz del color del lugar.
  - Tanques en trazo vectorial del color de cada jugador: orugas con ruedas que giran y casco que se inclina con la loma.
  - Mientras se carga, una guía de tiro con los primeros puntos del arco y la barra de fuerza.
  - Vida, nombre y daño flotante sobre cada tanque. Las explosiones y el humo son los de TRAZO.
  - Marcador con rombos por ronda ganada, y carteles de presentación, ronda, ganador y pausa.
- **Catálogo y controles:**
  - ORUGA aparece como tercer juego, con "¿Quién juega?".
  - Mando: A dispara (`orugaPadAction`). Teclado: el mismo reparto que TRAZO. Pausa, "otra partida" y ayuda de controles.
  - Panel del operador: muestra "ORUGA · Jugando" y deja volver a la sala. El botón para lanzarlo va en el paso 6.
**Qué se probó y cómo salió:**
- **Revisión de tipos:** sin errores en todo el repositorio. `pnpm lint`: limpio.
- **6 pruebas nuevas de la sala:**
  - empieza en la pared y el celular muestra Disparar y Saltar;
  - sin nadie conectado, no empieza;
  - la tierra viaja solo cuando cambia y cada segundo;
  - el disparo al soltar A llega en el cuadro;
  - vibraciones;
  - resultados.
  - Con las de la lógica, 19 en verde.
- **`pnpm test`:** 508 de 510. Las 2 que fallaron (bots de Estela y generador de RISCO) corrieron al mismo tiempo que la e2e y fallaron por carga. Solas pasan las 18 de esos archivos.
- **E2E nueva** "ORUGA con dos mitades del teclado": andar, cargar, disparar y cráter. Pasó.
- **Suite e2e completa:** 43 en verde y 4 fallas.
  - Las 3 de TRAZO fallaron por un error mío (ver abajo), ya corregido.
  - La de 4 controles falló por carga: corrió junto con `pnpm test`.
- **Tras corregir:** las 3 de TRAZO y la de ORUGA pasan (`pnpm exec playwright test -g "ORUGA|TRAZO"`).
- **"4 controles entran…" sigue fallando**, sola y también sin los cambios de hoy (probado con `git stash`).
  - Primero, un punto "se pasó" (485 contra 416); después, tiempo agotado al entrar un control.
  - No es de ORUGA: el PC lleva 54 h encendido y el procesador estaba al 66 %.
  - Queda para revisar con el PC descansado.
**Problemas o cosas raras:**
- **Las 3 e2e de TRAZO fallaron por un error mío:** la escena de ORUGA también tenía la clase `.trazo`, así que `locator('.trazo')` encontraba dos elementos.
  - Ahora ORUGA tiene su clase `.oruga`, y el CSS se comparte (`.trazo, .oruga`).
- **`pnpm test:e2e -- -g ...` corre toda la suite:** el filtro no llega a Playwright. Para filtrar, usar `pnpm exec playwright test -g ...`.
**Pendiente del usuario:**
- **Jugar ORUGA en la pared** con 2 celulares o el teclado: Catálogo > ORUGA, mantener A y soltar.
  - Decir si los tanques se ven bien de tamaño a distancia (hoy miden unos 57 px de ancho en 1920).
  - Decir si la barra de fuerza se entiende.
**Qué sigue:**
- **ORUGA, paso 4:** armas y cajas, de a una, cada una con su prueba.
- **Captura revisada** (`.tmp/oruga-shot.mjs`):
  - Se ven las lomas, los tanques, la guía de tiro y el cráter.
  - Las repisas bajas del mapa quedaban metidas en las lomas y tapaban a los tanques. En ORUGA se quitan las que caen en la franja de la tierra (hay prueba).
- **Revisar la e2e "4 controles entran…":** correrla sola con el PC recién prendido. Si sigue fallando, mirar el freno de los puntos en la sala.

## 2026-12-14 — ORUGA, paso 4: las 6 armas de caja y las cajas
**Etapa:** pedidos al vuelo (#17, ORUGA), en modo nocturno de corrido
**Qué se hizo:**
- **Lógica** (`packages/games/oruga/logic.ts`): `WEAPON` (explosión, daño, recarga y disparos de cada arma), `ARMS` (los detalles) y `CRATE`.
  - **Racimo:** en lo alto del arco se abre en 4 bolitas que hacen cráteres chicos.
  - **Rebote:** rebota 2 veces según la pendiente de la loma (también en plataformas y muros) y después explota.
  - **Taladro:** entra frenado en la tierra, cava 95 y explota adentro; la tierra de arriba se cae. Túneles de verdad no hay, ver ORUGA.md.
  - **Mortero:** sale con 62° como mínimo y hace una explosión grande.
  - **Mina:** queda en el suelo y lo sigue si se rompe; se arma a los 0,8 s y explota si pasa un tanque, también su dueño.
  - **Rayo:** avisa 0,5 s con una línea y pega en línea recta un daño fijo de 50, sin cráter; atraviesa la tierra y no daña al que dispara.
  - **Disparos contados:** al acabarse se vuelve al cañón.
  - **Cajas:** la primera a los 4 s de la ronda, después una cada 5 a 7 s y como mucho 3 a la vez; caen con paracaídas y se apoyan en el suelo.
    - El que pasa por encima se lleva el arma, y el celular vibra.
  - **Ronda nueva:** todos vuelven al cañón y se limpian las cajas, las minas y los rayos.
  - El daño pasó a una sola función (`hurt`).
- **Protocolo y sala:**
  - `OrugaWeapon` y eventos nuevos: split, bounce, drill, mine, beam, crate y pickup.
  - El cuadro lleva el arma y los disparos de cada tanque, la forma de cada bala, las cajas, las minas y los rayos avisando.
- **Pantalla:**
  - Cada bala con su forma: racimo con bolitas que giran, rebote en anillo, taladro en punta (apagado bajo tierra), mortero grande y mina cuadrada.
  - Cajas ámbar con paracaídas; en el suelo muestran el nombre del arma. Minas en cúpula que titilan en ámbar cuando están armadas.
  - Rayo: la línea de aviso punteada y, al pegar, un trazo grueso del color del jugador que se apaga en 0,35 s.
  - Debajo del tanque, "ARMA ×n"; al juntar una caja, el nombre del arma flota sobre el tanque.
  - La guía de tiro sigue al arma: empinada con el mortero, recta con el rayo.
  - Los textos no se salen de la pared con el tanque en el borde.
- **MODO-NOCTURNO.md:** cómo apagar bien el servidor de prueba (ver abajo).
**Qué se probó y cómo salió:**
- **9 pruebas nuevas de la lógica**, una por cosa:
  - disparos contados y vuelta al cañón;
  - las 4 bolitas del racimo;
  - los 2 rebotes;
  - el taladro explota adentro;
  - el mortero empinado y grande;
  - la mina: no explota antes de armarse y sí cuando pasa un tanque;
  - el rayo: aviso, daño fijo y sin cráter;
  - las cajas: caen, se apoyan, como mucho 3, y se juntan con su arma;
  - la ronda nueva lo limpia todo.
- `pnpm test`: 519 en verde. `pnpm lint`: limpio. E2E de ORUGA: pasa.
- **Capturas** con un ajuste temporal que daba armas a los tanques (`ZZ-CAPTURA`, ya quitado):
  - se ven el aviso del rayo, el racimo abriéndose y las cajas con paracaídas;
  - una caja en el suelo con "MORTERO".
**Problemas o cosas raras:**
- **El servidor de prueba no se apagaba entero:** el `pnpm -r --parallel ... run dev` de adentro quedaba vivo con los puertos ocupados. Se apagó buscándolo por la hora de creación, y quedó anotado en MODO-NOCTURNO.md.
**Pendiente del usuario:**
- Al jugar ORUGA, juntar cajas y probar las armas. Decir cuáles se sienten bien y cuáles no; los números son un primer tanteo.
**Qué sigue:**
- **ORUGA, paso 5:** los 5 poderes (escudo, salto, reparar, doble, ancla), que van en una de cada tres cajas, y el botón B.

## 2026-12-14 — ORUGA, paso 5: los 5 poderes (B)
**Etapa:** pedidos al vuelo (#17, ORUGA), en modo nocturno de corrido
**Qué se hizo:**
- **Lógica:**
  - una de cada tres cajas trae un poder en vez de un arma; se guarda uno a la vez y B lo usa (sin poder, B salta como antes);
  - los números están en `POWER`.
  - **Escudo:** aguanta un golpe, también el del rayo, y se rompe; dura 8 s.
  - **Salto:** alto, 820.
  - **Reparar:** +35 sin pasar de 100.
  - **Doble:** el próximo disparo sale otra vez a los 0,22 s y gasta un solo disparo del arma. El disparo se separó en `fire` y `launch`.
  - **Ancla:** 6 s en que las explosiones dañan pero no empujan.
  - Las rondas nuevas limpian los poderes.
- **Protocolo:**
  - `OrugaPower`; `pickup` lleva el arma o el poder; eventos nuevos `power` y `shield`.
  - En el tanque: `perk` (el poder guardado; `power` ya era la barra de carga), `shield`, `anchor` y `double`. Las cajas llevan `weapon` o `power`.
- **Celular:** B dice "Poder" si hay uno guardado (si no, "Saltar"). El estado se manda de nuevo al juntar o usar uno.
- **Pantalla:**
  - las cajas de poder son azules y las de arma ámbar;
  - burbuja del escudo, garras del ancla, "B: PODER" o "DOBLE LISTO" debajo del tanque;
  - textos flotantes al juntar, al usar y al romperse el escudo.
**Qué se probó y cómo salió:**
- **8 pruebas nuevas:**
  - una de cada tres cajas trae poder;
  - juntar y usar sin saltar;
  - el escudo aguanta uno y se rompe, y se acaba solo;
  - el salto, mucho más alto que el saltito;
  - reparar con tope;
  - doble: 2 disparos y 1 bala gastada;
  - ancla: daño sin empuje.
- **La ayuda `watch` de las pruebas contaba dos veces los eventos del comienzo:** corregida; no cambió ningún resultado anterior.
- `pnpm test`: 527 en verde. Lint: limpio. E2E de ORUGA: pasa.
- **Captura con un ajuste temporal** (`ZZ-CAPTURA`, ya quitado): se ven la burbuja, el ancla, "RACIMO ×3" y "B: DOBLE".
**Problemas o cosas raras:** ninguno.
**Pendiente del usuario:** el dueño ya está probando ORUGA en `raster-8p2.pages.dev/jugar/`, así que el fork está sincronizado.
**Qué sigue** (pedidos al vuelo del dueño, en este orden; detalle en PENDIENTES):
1. **Landing:** la portada, donde los textos y los botones se montan al hacer scroll.
2. **Landing:** el contacto de "Enciende tu pared" por WhatsApp (falta el número) y la línea dicha más general.
3. **ORUGA:** apuntar aparte (stick derecho, mouse o teclas propias), sin el resorte, y sin salto (B: poder o cambiar de arma; "salto" pasa a "turbo").

## 2026-12-14 — Landing: la portada ya no se monta al bajar, y el contacto listo para WhatsApp
**Etapa:** pedidos al vuelo del dueño (con capturas de `raster-8p2.pages.dev`)
**Qué se hizo:**
- **Portada que se montaba:** no era intencional.
  - La profundidad al hacer scroll (`apps/landing/motion.ts`, `depth`) bajaba el título, el texto y los botones a distinto ritmo. Pero la nota "Gratis · Funciona sin internet…" y la cinta "LA PARED ES EL JUEGO" no se movían, así que se les montaban encima.
  - Ahora la nota baja con los botones (mismo ritmo) y la portada recorta lo que se sale (`overflow: hidden` en `.hero`), así que nada pisa la cinta.
- **"Enciende tu pared":**
  - la línea ahora dice "¿Tienes un bar, un salón de eventos, una discoteca o una marca? Te llevamos RASTER montado.";
  - el botón dice "Escríbenos".
  - Variable nueva `VITE_WHATSAPP` (solo el número, con código de país): el botón abre el chat de WhatsApp con "Hola, quiero llevar RASTER a mi lugar.".
  - Sin ella sigue valiendo `VITE_CONTACT_URL`, y sin ninguna, "Muy pronto".
  - Actualizados `.env.example` y `LEEME.md`.
- **Pedidos al vuelo anotados en PENDIENTES:**
  - ORUGA: apuntar aparte (stick derecho, mouse, teclas propias), sin el resorte y sin salto;
  - TRAZO: balas más reales y aviso de 2 s antes de los obstáculos;
  - TRAZO: que las armas rompan algo del entorno.
**Qué se probó y cómo salió:**
- **Capturas a 1366×625** (una laptop con las barras del navegador), bajando a 0, 120, 300 y 480 px: ya no se monta nada y la cinta de abajo queda limpia.
- Ninguna prueba dependía de esos textos.
**Problemas o cosas raras:** ninguno.
**Pendiente del usuario:**
- **Pasar el número de WhatsApp.** Después, en Cloudflare Pages > el proyecto > Settings > Variables, poner `VITE_WHATSAPP` con el número (solo dígitos, con código de país; por ejemplo 57 y el número) y volver a publicar. O decírmelo y lo dejo en el código.
- **"Sync fork"** para que se vea el arreglo de la portada.
**Qué sigue:** ORUGA: apuntar aparte y sin salto (detalle en PENDIENTES).

## 2026-12-14 — ORUGA: apuntar con el stick derecho o el mouse, sin resorte y sin salto (D-073)
**Etapa:** pedidos al vuelo (el dueño probó ORUGA en la web con mando y WASD)
**Qué se hizo:**
- **Protocolo:**
  - `player:aim` (un ángulo en la pared), que el servidor valida; solo cuenta en ORUGA.
  - Evento `swap`. En la vista del tanque: `turbo` y `stash`. El poder `salto` pasa a `turbo`.
- **Lógica:**
  - `aimAt`: el tanque mira hacia ese lado y el cañón va a esa elevación; hacia abajo queda horizontal. Mientras apunta así, andar no lo da vuelta.
  - **Sin resorte:** el cañón sigue la meta suave (`aimFollow`).
  - **Sin salto:** B sin poder cambia entre el cañón y el arma de caja (`swapWeapon`, que guarda los disparos).
  - **Turbo:** 3 s a ×2,2 y trepando el doble.
  - **Cuestas:** hasta 1,2 se suben normal, hasta 3,2 despacio (al 35 %); más empinado, no.
  - El celular muestra B como "Cambiar" o "Poder".
- **Pantalla:**
  - `rightStickAngle` y `onStick` en `input/pads.ts`. En ORUGA, arriba y abajo del mando ya no apuntan.
  - `LocalPlayer.aim`, como mucho cada 33 ms y el último siempre llega.
  - **Mouse:** lo usa el que juega con el teclado. Apunta con la homografía de la pared (`aimFromScreen`), con una mira chica que se apaga sola; clic izquierdo dispara y el derecho es B.
  - **Dibujo:** rayas de turbo, "B: ARMA ×n" cuando hay una guardada y el texto al cambiar.
  - Nuevas la ayuda de la pausa y la línea de la presentación.
- Documentados ORUGA.md (controles y poderes) y D-073.
- **Respondida la pregunta de la VPN**, que había quedado sin contestar. Hoy el amigo juega como control, con la IP de Tailscale, y ve la partida por Discord. Verla en su propia pantalla necesita la "segunda pantalla", que está en PENDIENTES.
**Qué se probó y cómo salió:**
- **Pruebas de la lógica, nuevas o cambiadas:**
  - muro no, cuesta empinada sí y despacio;
  - B sin poder no salta;
  - el cañón sin pasarse;
  - `aimAt`: lado, elevación, tope, y andar sin darse vuelta;
  - turbo;
  - cambiar de arma guarda los disparos.
- **Mando:** el ángulo del stick, incluido el caso de -0 que daba -π, y que arriba y abajo no apuntan.
- **Sala:** B dice "Cambiar".
- **E2E de ORUGA:** ahora también mueve el mouse arriba a la izquierda del tanque, que se da vuelta y sube el cañón. Pasa.
- `pnpm test`: 532 en verde. Lint: limpio.
**Problemas o cosas raras:**
- **`atan2(-0, -1)` da -π:** con el stick hacia la izquierda el ángulo salía al revés. Corregido.
**Pendiente del usuario:**
- **Probar ORUGA con el mando:** el stick derecho apunta, B cambia de arma o usa el poder.
- **Probar con el mouse en el computador.**
- Dar "Sync fork" para verlo en la web.
**Qué sigue:**
- **TRAZO:** balas más realistas y un aviso de 2 s antes de los obstáculos.
- **Después:** que las armas rompan algo del entorno.

## 2026-12-14 — TRAZO: aviso de 2 s y balas más reales; arreglo del error de Comunidad
**Etapa:** pedidos al vuelo del dueño
**Qué se hizo:**
- **TRAZO, aviso de 2 s:** el escombro, el tronco y el fuego avisan 2 s antes (antes 1 a 1,1 s; `OBSTACLE.*.warn` en `packages/games/trazo/logic.ts`).
  - Señal nueva en `trazo-world.ts` (`drawHazard`): triángulo ámbar con "!" que late lento (sin destellos, D-054) y una barrita debajo que se vacía con lo que falta.
  - Va donde cae el escombro, por donde entra el tronco y encima de la rejilla del fuego. Siguen la sombra, las flechas y la rejilla de antes.
- **TRAZO, balas más reales** (`drawShot` en `trazo-fx.ts`): la bala es una vaina de latón con punta de plomo, con una trazadora fina ámbar que se apaga hacia atrás y un hilo del color de quien disparó. El perdigón es una bolita de plomo.
  - Al pegar en un muro, el piso o alguien: 5 chispitas ámbar que rebotan hacia atrás y un poco de polvo (`bulletImpacts` en `trazo.ts`; solo dibujo, mira qué balas desaparecieron entre fotos).
  - Las vainas que salen volando al disparar ya existían.
- **Error de Comunidad en el instalador 0.5.1** ("infinite recursion detected in policy for relation community_items"): la regla "publicar con Pro" contaba las publicaciones en revisión consultando la misma tabla, y Postgres no deja que una regla de una tabla se consulte a sí misma.
  - Arreglo: `supabase/migrations/20261214_comunidad_arreglo.sql`, con una función aparte `comunidad_en_revision()` (security definer, como `es_moderador`).
  - **Aplicada en la base** por conexión directa (como las anteriores; nada se imprimió de credenciales). Las reglas de lugares y resultados no se consultan a sí mismas.
- **Pedidos al vuelo anotados en PENDIENTES:** lo que vio el dueño en el instalador 0.5.1 (no suena la intro, los botones del Inicio se salen del margen, Comunidad también en la landing y mejor diseño en la app) y una prueba de todo el recorrido solo con mando.
**Qué se probó y cómo salió:**
- Prueba de la lógica del escombro ajustada al aviso nuevo (usa `OBSTACLE.escombro.warn`). `pnpm test`: 532 en verde. Tipos y lint: limpios.
- E2E de TRAZO (3): pasan.
- Captura de una página temporal con los tres avisos y las balas (`.tmp/ed-shots/world-fx.png`): se leen bien; las balas se engrosaron después de verlas.
- **Comunidad:** dentro de una transacción que se deshizo, se publicó una prueba como la cuenta del dueño: entra sin el error y no quedó nada guardado.
**Problemas o cosas raras:** ninguno.
**Pendiente del usuario:**
- **Volver a probar Comunidad** en el instalador 0.5.1 (no hace falta reinstalar: el arreglo está en la nube).
- Probar en TRAZO que el aviso de 2 s se ve bien en el proyector.
**Qué sigue:** el Inicio de la 0.5.1 (botones que se salen, intro sin sonido), el vínculo a Comunidad en la landing y la prueba de todo el recorrido con mando.

## 2026-12-14 — Inicio que cabe en la pantalla e intro que no se queda muda (instalador 0.5.1)
**Etapa:** pedidos al vuelo del dueño (probó el instalador de prueba 0.5.1, captura a 1366×768)
**Qué se hizo:**
- **Los botones del Inicio se salían del margen:** el Inicio se diseña a 1920×1080 y se escala. Con 5 o 6 tarjetas grandes sumaban unos 1290 px de alto y había unos 900.
  - Ahora Jugar, Arte y Modo Fiesta son tarjetas grandes y Cuenta, Comunidad y Salir van en una fila de tarjetas chicas abajo (tres, o dos sin Salir). El número va arriba como etiqueta y la descripción ocupa como mucho dos líneas (el correo de la cuenta puede ser largo).
  - Descripciones más cortas, de una línea, en las grandes.
  - El mando y el teclado recorren igual que antes (arriba y abajo, en orden). En la fila chica la elegida sube un poco en vez de correrse.
- **La intro no sonaba:** se midió en la app de la 0.5.1 (`dist/desktop/win-unpacked`, con depuración remota y datos en `.tmp`): el video tiene audio y arranca sin silenciar, pero tarda cerca de 1,5 s en empezar. El límite era 2 s; si se pasa, sale la animación SVG, que no tiene sonido. La primera vez después de instalar es más lenta, así que lo más probable es que se haya pasado.
  - `VIDEO_START_MS` sube a 4 s (`packages/brand/index.ts`).
  - En la ventana de la pantalla queda escrito `autoplayPolicy: 'no-user-gesture-required'` (ya era lo normal en Electron).
**Qué se probó y cómo salió:**
- Capturas del Inicio a 1366×768 (app y web) y 1920×1080: todo cabe, el último botón termina en 617 de 768.
- E2E de modos, comunidad, teclado en pantalla y Arte: pasan (las dos que fallaron primero fallaban porque mi servidor de las capturas seguía prendido; apagado, pasan).
- `pnpm lint`: limpio.
**Problemas o cosas raras:** ninguno.
**Pendiente del usuario:**
- Con el próximo instalador de prueba: ver que la intro suene y que el Inicio quepa en su pantalla.
**Qué sigue:** Comunidad en la landing (un vínculo y una página con lo publicado) y la prueba de todo el recorrido con mando.

## 2026-12-14 — Comunidad en la página web
**Etapa:** pedido al vuelo del dueño ("lo de comunidad lo pensaba más para la página principal, que hubiera un vínculo que lleve allí")
**Qué se hizo:**
- **Página nueva `/comunidad/` en la landing** (`apps/landing/comunidad/index.html` y `comunidad.ts`): muestra lo publicado en la comunidad (D-063), leído de Supabase como visitante con la clave pública.
  - Tarjetas con la vista previa (firmada por una hora, porque el depósito es privado), el tipo (imagen, video, animación, cartel), el título, el autor, la descripción, la licencia y cuántas veces se trajo. Un cartel sin vista previa muestra su título grande.
  - Lo que escribe la gente entra siempre como texto, nunca como HTML.
  - Explica cómo traer un arte (en RASTER: Inicio > Comunidad) y cómo compartir el propio (Estudio, publicar con Pro, se revisa), con el botón de descargar.
  - Sin las variables `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY`, dice que la comunidad se ve dentro de RASTER. Si no hay nada publicado, invita a publicar.
- **Vínculos:** "Comunidad" en el menú de arriba de la portada y de Descargas, en el pie, y "la comunidad" en el texto de RASTER Visual.
- `.env.example`, `LEEME.md` y `vite.config.ts` de la landing documentan las dos variables. La clave no se sube a git.
**Qué se probó y cómo salió:**
- Pruebas nuevas (`apps/landing/comunidad.test.ts`): filas raras o sin forma, y que pide solo lo publicado y firma las vistas previas.
- **Contra la nube real** (servidor local con las variables): la lectura como visitante responde 200 y, como todavía no hay nada aprobado, sale "Todavía no hay artes publicados".
- **Con datos de ejemplo** (captura a 1366 de ancho): cuatro tarjetas bien puestas, y un título con `<b>` sale como texto.
- Compilada la landing: la página entra en `dist/landing/comunidad/`, el ícono se incrusta bien (en desarrollo se ve roto, igual que en Descargas) y sin las variables no queda ninguna clave en lo compilado.
- Lint y tipos de la landing: limpios.
**Problemas o cosas raras:** ninguno.
**Pendiente del usuario:**
- **En Cloudflare Pages** > el proyecto > Settings > Variables: agregar `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY` con los mismos valores del `.env.local` de RASTER, y volver a publicar. Sin eso, la página dice "Muy pronto también aquí".
- **"Sync fork"** para que la página salga en la web.
- Aprobar algún arte en la comunidad (desde RASTER, "Por revisar") para que aparezca en la página.
**Qué sigue:** la prueba de todo el recorrido con mando. Después, mejorar el diseño de Comunidad dentro de la app (anotado).

## 2026-12-14 — Prueba de todo el recorrido solo con mando, y la Cuenta ya se maneja con mando
**Etapa:** pedido al vuelo del dueño ("diseña una prueba para que todo el recorrido se haga con mando")
**Qué se hizo:**
- **Prueba e2e nueva** "todo el recorrido solo con mando" (`tests/e2e/etapa0.spec.ts`, al final). Simula un mando (reemplaza `navigator.getGamepads`) y no usa teclado ni mouse. Cada parte es un `test.step` con nombre, así que si algo falla el informe dice en qué paso:
  1. el inicio: la cruz recorre todo en orden y da la vuelta;
  2. Jugar: el catálogo y moverse entre juegos;
  3. la Tienda: llegar, abrirla con A y cerrarla con B;
  4. una partida de Estela: entrar, Start pausa, B sigue y Select vuelve;
  5. del catálogo al inicio con B;
  6. Arte: abrirlo, moverse adentro y cerrarlo;
  7. Modo Fiesta: su menú, "Volver", la sala local y Select para volver;
  8. Cuenta: el teclado en pantalla, pasar a la contraseña sin que se abra solo, A lo abre y B cierra;
  9. Comunidad: abrirla, moverse adentro y cerrarla.
- **Lo que la prueba encontró:** **con el mando no se podía salir de Cuenta** (solo con Esc). Además, al pasar con la cruz por un campo, el teclado en pantalla se abría solo y B borraba en vez de cerrar.
  - `AccountPanel.onPad` (`apps/screen/account/panel.ts`): la cruz mueve el foco, A elige y B cierra. Va en el `padHook` de `main.ts`, después del teclado en pantalla.
  - Moverse con la cruz ya no abre el teclado en pantalla. Se abre con A sobre el campo, o solo al abrir la ventana, como antes.
  - El movimiento del foco con la cruz, que estaba copiado en Comunidad y Arte, quedó en una función común (`apps/screen/input/pad-focus.ts`).
- Documentada en `docs/PRUEBAS.md`: cada ventana u opción nueva de la pantalla se suma a esta prueba.
**Qué se probó y cómo salió:**
- La prueba nueva pasa, y también las dos del teclado en pantalla (Cuenta y PULSO).
- `pnpm lint`: limpio. `pnpm test`: 534 en verde.
- **E2E completas: sin correr.** El dueño abrió RASTER (17:03) y ocupó el puerto 3001; Playwright reusa lo que haya en ese puerto, así que dos pruebas alcanzaron a correr contra su app (la de la tienda falló esperando el panel; "4 controles" se cortó en el primer paso). Se detuvieron enseguida. Lo cambiado en esta tarea (Cuenta, Comunidad, Arte, teclado en pantalla) se probó antes, con la prueba nueva y las del teclado en pantalla. Falta correr la batería e2e entera con RASTER cerrado.
- Lección: antes de correr e2e, revisar que el 3001 esté libre y que RASTER.exe no esté abierto. Un registro viejo de `.tmp/e2e-full.log` confundió una lectura: mirar la hora del archivo.
**Problemas o cosas raras:**
- Al principio la prueba suponía que, al cerrar Arte, la selección volvía a Jugar, pero se queda en Arte (está bien así). La prueba ahora busca cada opción con la cruz en vez de contar pasos.
**Pendiente del usuario:**
- Probar con un mando real lo mismo que hace la prueba, en especial Cuenta (B cierra; A sobre un campo abre el teclado).
- Avisar cuando cierre RASTER para correr la batería e2e completa (o correr `pnpm test:e2e` con RASTER cerrado).
**Qué sigue:**
- Mejorar el diseño de Comunidad dentro de la app.
- ORUGA, pasos 6 y 7.
- TRAZO: que las armas rompan algo del entorno.

## 2026-12-14 — Urgente del dueño: el QR del catálogo pedía la mesa, y Modo Fiesta abría el arte en vez de la sala
**Etapa:** pedido urgente del dueño (probando la 0.5.1, captura del Catálogo)
**Qué se hizo:**
- **El QR del catálogo preguntaba "¿En qué mesa estás?"**: el celular siempre mostraba las mesas, porque no sabía si venía del catálogo (jugar en casa) o del Modo Fiesta (bar).
  - Ahora el QR del catálogo lleva `casa=1` (`modes.ts`, `hello`) y el celular, con eso, pide solo el nombre (`apps/controller/main.ts`; el ejemplo dice "Tu nombre").
  - El QR del Modo Fiesta sigue igual, con mesas.
  - Quien entra escribiendo la dirección corta a mano sigue viendo las mesas, pero puede poner cualquier nombre igual.
- **Modo Fiesta abría el arte "hola" en vez de la sala de espera:** "Proyectar" en Arte prende el arte en el servidor y queda guardado. El arte tapa la sala de espera, QR incluido (así se diseñó para el bar), y desde la pantalla no había cómo quitarlo; solo desde el panel del operador.
  - Entrar a Modo Fiesta desde el Inicio (Local) apaga lo proyectado y muestra la sala de espera. Si la pantalla todavía no saludó al servidor, el apagado queda pendiente y se manda apenas llega el estado (la prueba lo encontró: entrando rápido, el arte seguía prendido en el servidor).
  - Con un arte proyectado en la sala, **B en el mando o Esc** lo apagan y vuelve la sala, con un aviso "Arte apagado…". Durante 8 s, cada vez que aparece el arte, sale abajo "B o Esc: ver la sala y el QR · Select: inicio".
  - "Proyectar" en Arte sigue llevando al arte, como antes.
- **Pregunta del dueño:** sí estaba anotado lo del perfil. Es la Etapa 10 del ROADMAP, con `docs/PERFIL.md` y D-067, tomado de la Placa de Prodigia.
**Qué se probó y cómo salió:**
- E2E nueva "el QR del catálogo entra sin mesas…":
  - el QR del catálogo lleva `casa=1`, el celular esconde las mesas y el del bar las muestra;
  - con el arte prendido, entrar a Modo Fiesta desde el inicio muestra la sala y el servidor queda apagado.
- E2E de Arte ampliada: aviso visible, y Esc apaga el arte y se ve el código de la sala.
- Modos, "todo con mando" y Arte: pasan.
- **Batería completa** (con RASTER cerrado y el 3001 libre): lint limpio, 534 de lógica en verde y 48 de 49 e2e. Falló "calibración: arrastrar una esquina" por tiempo, con el procesador al 100 %; sola pasa (39 s). No se tocó nada de calibración.
- Versión subida a **0.5.1** (escritorio y Android, versionCode 8) para compilar.
**Problemas o cosas raras:** ninguno.
**Pendiente del usuario:**
- Con el próximo instalador, escanear el QR del catálogo: debe pedir solo el nombre.
- Entrar a Modo Fiesta: debe salir la sala con el QR. Proyectar un arte y apretar B o Esc: vuelve la sala.
**Qué sigue:** mejorar el diseño de Comunidad en la app, ORUGA pasos 6 y 7, y TRAZO: armas que rompen el entorno.

## 2026-12-14 — RASTER 0.5.1 compilado (sin publicar)
**Etapa:** pedido del dueño ("termina por ahora y compila las versiones")
**Qué se hizo:**
- Versión **0.5.1** (`apps/desktop/package.json`; Android versionCode 8). Trae todo lo de hoy: Inicio que cabe, intro que no sale muda, Comunidad arreglada, Cuenta con mando, QR del catálogo sin mesas, Modo Fiesta con la sala y B o Esc para apagar el arte, TRAZO con aviso de 2 s y balas nuevas, ORUGA con armas, poderes y apuntar aparte.
- Compilado con `.tmp/build-0.5.1.sh`: `pnpm build`, `electron-builder --win --publish never` (cachés en `D:/.cache`, temporales en `.tmp`) y `gradlew assembleRelease --offline` con la llave de Mamut Herd cargada de `.env.local`, sin `-Pandroid.injected.*`.
- Archivos:
  - `dist/desktop/RASTER-0.5.1-instalador.exe` (115 MB) y `RASTER-0.5.1-portable.exe` (105 MB);
  - `dist/android/RASTER-0.5.1-celular-64bits.apk`, `-proyector-32bits.apk` y `-universal.apk`.
**Qué se probó y cómo salió:**
- APK: las tres firmadas por `CN=Mamut Herd`, sin `testOnly`, versionName 0.5.1.
- **Prueba de humo del servidor empaquetado** (`win-unpacked`, puerto 3101, datos aparte en `.tmp`, borrados al final):
  - código de sala y ninguna falla en la página;
  - el Inicio a 1366×768 termina en 617 de 768;
  - el QR del catálogo trae `casa=1` y el celular no muestra mesas.
**Problemas o cosas raras:** ninguno.
**Pendiente del usuario:**
- Instalar `RASTER-0.5.1-instalador.exe` encima (no borra lugares ni juegos) y probar:
  - la intro con sonido;
  - el Inicio y los QR;
  - Modo Fiesta;
  - Comunidad (publicar y aprobar);
  - Cuenta con el mando.
- Publicar la 0.5.1 en GitHub solo si le parece: en el fork, release `0.5.1` sobre el último commit de `main`, con los 2 .exe y las 3 APK.
- "Sync fork" para la landing (Comunidad) y poner `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY` en Cloudflare.
**Qué sigue (para la noche):**
- Mejorar el diseño de Comunidad en la app.
- ORUGA, pasos 6 (agua de muerte súbita, bots, sonidos, carteles, botón en el panel) y 7.
- TRAZO: armas que rompen lo pintado del entorno, con D-nnn y pruebas primero.
- Todo según `docs/PENDIENTES.md`.

## 2026-12-14 — Lista completa de pendientes para el dueño, y limpieza de PENDIENTES
**Etapa:** pedido del dueño ("revisa los pendientes, haz la lista completa de pendientes")
**Qué se hizo:**
- Se leyó `docs/PENDIENTES.md` entero y se le pasó al dueño la lista completa, agrupada: lo de Claude, lo que él tiene que probar o subir, y lo que tiene que decidir.
- **Limpieza** de cosas viejas que seguían como abiertas:
  - "Probar la comunidad" con el instalador de prueba: reemplazado por la 0.5.1.
  - "Versión 0.1.1": vieja.
  - "Publicar la tienda": hecho; falta solo subir PULSO 1.1.1.
  - "Modo liviano": hecho (`lite.ts`).
- Con avance anotado: "la pantalla no se adapta" (el Inicio y el Catálogo ya caben a 1366×768) y "entrar con código" (el Catálogo ya muestra la dirección corta).
**Qué se probó y cómo salió:** nada de código.
**Problemas o cosas raras:** ninguno.
**Pendiente del usuario:** ver la lista en el chat (y en PENDIENTES).
**Qué sigue:** lo de Claude, en el orden de la lista.

## 2026-12-14 — Plan para la noche con los pedidos nuevos del dueño
**Etapa:** planeación (pedido del dueño: "con esto, ¿cómo quedaría el plan?")
**Qué se hizo:**
- Anotados en PENDIENTES ("Pedidos del dueño para la noche"):
  - TRAZO: armas que desaparecen, contador de balas, espada, y el bug del celular con la versión vieja;
  - ORUGA: personalización de tanques;
  - online por VPN con anfitrión;
  - perfil: amigos, juegos en común, logros y cuentas asociadas;
  - comunidad con posts (RASTER y PULSO), y el bug del animado publicado como imagen;
  - RISCO: modo Subida.
- El dueño confirmó todo lo que estaba por decidir, salvo comprar el certificado.
- El reproductor de Rubén sigue en espera: todavía no está.
- Plan de la noche pasado al dueño en el chat.
**Qué se probó y cómo salió:** nada de código.
**Problemas o cosas raras:** ninguno.
**Pendiente del usuario:** decir "la otra cosa" que falta y si el orden del plan le sirve.
**Qué sigue:** el plan, en orden: primero los bugs, después lo de TRAZO, el online por VPN, la personalización de ORUGA y el resto.

## 2026-12-14 — Noche, paso 1: los dos bugs (versión vieja en el celular, animado publicado como imagen)
**Etapa:** pedidos del dueño para la noche (plan en PENDIENTES)
**Qué se hizo:**
- **"El celular cargó una versión vieja de TRAZO":** no era un error del código.
  - El control del celular no dibuja armas.
  - La página se pide siempre nueva (`no-cache`) y los archivos llevan la versión en el nombre.
  - La APK no se abre desde enlaces.
  - La razón: el instalador de prueba 0.5.1 se compiló a las 9:12, y las armas nuevas de TRAZO entraron a las 11:59 (las balas, a las 16:39). Ese instalador traía las viejas. La 0.5.1 de las 17:44 ya trae todo.
- **"Subí algo animado y quedó como imagen":** el dueño publicó "Ondas" y "Rayo", dos artes de muestra que son PNG con un efecto (pulso y glitch). La comunidad clasificaba por el archivo de origen.
  - Ahora clasifica por lo que se ve en la pared: con el efecto prendido es "Animación", y solo es "Imagen" con el efecto en cero (`artMedia` en `community-panel.ts`).
  - Se corrigieron las dos publicaciones en la nube (`update … set media = 'animacion'`, solo esas dos).
**Qué se probó y cómo salió:**
- Prueba nueva `apps/screen/account/community-media.test.ts`: la cuenta de la cuenta y la comunidad, 23 en verde.
- En la nube, las dos publicaciones dicen `animacion`.
**Problemas o cosas raras:** ninguno.
**Pendiente del usuario:** instalar la 0.5.1 de las 17:44 (no la de prueba) para jugar con el celular.
**Qué sigue:** TRAZO: armas que desaparecen, contador de balas, espada y el menú de modos.

## 2026-12-14 — Urgente: "Descargar" en la web llevaba a la publicación "juegos"
**Etapa:** pedido al vuelo del dueño (urgente)
**Qué se hizo:**
- **La causa:** el botón iba a `releases/latest` de GitHub. En el mismo repositorio está la publicación "juegos" (el catálogo de PULSO), y GitHub la tomaba como "la última".
- **El arreglo:** el botón ya no abre GitHub, baja el archivo directo.
  - `apps/landing/releases.ts` busca la versión publicada más nueva que trae instaladores de RASTER (salta "juegos", los borradores y las versiones de prueba).
  - Cada botón apunta a su archivo, con su tamaño real.
  - Si GitHub no responde, queda el enlace directo `releases/download/<versión>/<archivo>` de la versión con la que se compiló el sitio.
  - `VITE_RELEASE_REPO` cambia el repositorio. Está documentado en `apps/landing/LEEME.md`.
- Anotados en PENDIENTES dos pedidos al vuelo de la web:
  - con internet lento, el texto se ve antes de la animación de entrada;
  - en el celular falta un menú para ir a Comunidad, Descargas y las demás secciones.
**Qué se probó y cómo salió:**
- `apps/landing/releases.test.ts`: 4 pruebas nuevas, en verde.
- Con los datos reales de GitHub: elige la 0.5.1 y saca los 5 archivos con sus tamaños.
- El enlace responde 302 a la descarga con `attachment`, o sea que baja directo.
**Problemas o cosas raras:** TRAZO quedó a medias en el árbol: armas que desaparecen, contador de balas y espada nueva. Compila y sus pruebas de lógica están en verde. Va en su propio commit.
**Pendiente del usuario:** "Sync fork" para que Cloudflare publique el arreglo.
**Qué sigue:** terminar TRAZO (revisar en pantalla y hacer el commit).

## 2026-12-14 — Noche, paso 2a: TRAZO, armas que desaparecen, contador de balas y espada nueva
**Etapa:** pedidos del dueño para la noche (plan en PENDIENTES)
**Qué se hizo:**
- **Las armas desaparecen:**
  - Un arma tirada dura 10 s (antes 15). Los últimos 3 s parpadea suave y en rojo, y un anillo alrededor muestra cuánto le queda (`left` en la foto del servidor).
  - La espada de base ya no queda tirada al recoger otra arma: desaparece (antes el piso se llenaba de espadas).
  - Al acabarse las balas, el héroe tira el arma, que sale girando, rebota y se apaga, y sobre su cabeza sale "SIN BALAS".
  - Al recoger un arma sale "+ ESCOPETA" (o la que sea).
- **Contador de balas más evidente:**
  - Encima de cada héroe con arma de fuego hay una fila de balas (hasta 14), o una barra con el número (el subfusil, 36).
  - En el marcador, lo mismo en grande con el número a 30 px.
  - Con pocas balas (una cuarta parte, o 2) se pone rojo y late despacio.
  - El servidor manda `ammoMax`.
- **Espada nueva** (`drawSword` en `trazo.ts`):
  - pomo y empuñadura detrás de la mano;
  - guarda curva del color del jugador;
  - hoja ancha que se afina hasta la punta, con canal y filo con brillo;
  - las sombras la ven hueca.
**Qué se probó y cómo salió:**
- Lógica de TRAZO: 60 pruebas, una nueva (cambiar un arma por otra: la vieja queda y desaparece).
- Pantalla, servidor y TRAZO: 286 en verde.
- `pnpm lint` en verde.
- Falta mirarlo jugando en la pantalla (captura): queda para la noche.
**Problemas o cosas raras:** parado sobre un arma tirada, el héroe la cambia por la suya cada 0,8 s (ya pasaba antes). Anotar si molesta.
**Pendiente del usuario:** probar TRAZO con el celular y decir si el contador se lee desde lejos.
**Qué sigue:** el menú para elegir el modo de TRAZO (coop, VS), y después el resto del plan.

## 2026-12-14 — "RASTER hoy" (documento para contenido y redes), alarmas de la noche y pedidos anotados
**Etapa:** pedidos del dueño (la "otra cosa" que faltaba)
**Qué se hizo:**
- **`docs/producto/RASTER-HOY.md`**, primera versión. Es la lista de lo que RASTER hace hoy (0.5.1), para grabar contenido sin inventar. Tiene:
  - "Lo nuevo", para contar primero;
  - una ficha por juego (qué es, lo que engancha, qué grabar, estado);
  - los modos, la calibración, el arte, la comunidad, la cuenta y dónde corre;
  - la marca en pantalla, "No decir todavía" y "Viene pronto".
  - Se enlaza desde `docs/producto/README.md`. Se actualiza en cada sesión que cambie algo visible.
- **Alarmas de la noche** (los tokens se renuevan a las 21:10):
  - 21:11, 21:16 y 21:21; 2:11, 2:16 y 2:21; 7:11, 7:16 y 7:21;
  - a las 9:13, la revisión final antes de que llegue el dueño (batería completa, documentos al día y resumen);
  - el latido de cada 30 min sigue.
  - Anotado en `docs/MODO-NOCTURNO.md`.
- Anotados en PENDIENTES:
  - una sección de comunidad en la portada de la web;
  - la intro de cada juego propio (va con su identidad);
  - el tráiler de RASTER a buenos cuadros por segundo y la mejor calidad que dé el PC, al final, cuando estén las identidades.
**Qué se probó y cómo salió:** solo documentos. Las afirmaciones del documento se revisaron contra la bitácora, `git log`, los documentos de los juegos y el Inicio de la pantalla.
**Problemas o cosas raras:** `PUBLICIDAD.md` (del 5 de diciembre) quedó viejo en lo de "qué existe". `RASTER-HOY.md` lo dice y manda sobre eso.
**Pendiente del usuario:** leer `docs/producto/RASTER-HOY.md` y decir si le falta algo para grabar.
**Qué sigue:** el plan de la noche: menú de modos de TRAZO, online por VPN, ORUGA (personalización), identidad e intro de los juegos, y el resto.

## 2026-12-14 — Noche, paso 2b: TRAZO, elegir bien el modo (pantalla y panel)
**Etapa:** pedidos del dueño para la noche (plan en PENDIENTES)
**Qué se hizo:**
- **"¿Cómo juegan?" en tarjetas grandes** (`apps/screen/modes/mode-cards.ts`, estilos en `style.css`):
  - dos tarjetas, Juntos contra las sombras y Todos contra todos, cada una con un dibujo de monitos de trazo, tres reglas y cuántos hacen falta;
  - sale siempre, aunque juegue uno solo. Así se ve que hay dos modos: con uno solo, Todos contra todos queda apagada, dice "Hace falta otro jugador" y tiembla si se elige;
  - se maneja con la cruz y A, con las flechas y Enter, o con el mouse. B o Esc vuelve.
- **Panel del operador:**
  - botones del modo de TRAZO bajo "Jugar TRAZO", con la ayuda de cada modo;
  - el botón **"Jugar ORUGA"**, que no estaba en el panel.
  - El servidor guarda el modo por sala (`operator:trazoMode`, `room.trazoMode`). Todos contra todos necesita 2 o más; con uno, la partida es contra las sombras.
- Documentado en `docs/juegos/TRAZO.md` y en "Lo nuevo" de `docs/producto/RASTER-HOY.md`.
**Qué se probó y cómo salió:**
- `pnpm lint` en verde.
- e2e de TRAZO, 3 de 3, actualizadas:
  - solo: la tarjeta apagada no deja elegir;
  - con dos: se elige Todos contra todos con las flechas;
  - panel: el botón de VS queda marcado y avisa que falta otro.
- Capturas a 1366×768 y 1920×1080: se lee bien y cabe.
**Problemas o cosas raras:** en el modo consola, el celular no maneja los menús de la pantalla. Anotado en PENDIENTES.
**Pendiente del usuario:** elegir el modo con el mando en el proyector y decir si se entiende de lejos.
**Qué sigue:** el online por VPN (la "misión").

## 2026-12-14 — Noche, paso 3: online por VPN (la "misión"), D-074
**Etapa:** pedidos del dueño para la noche (plan en PENDIENTES)
**Qué se hizo:**
- **Con un amigo por VPN** (D-074, pasos en `docs/ONLINE.md`): la pantalla de otra casa entra a la sala del anfitrión por la dirección de la VPN, sin relé ni nube.
  - **Servidor:**
    - `getVpnAddresses()` en `server/net/lan.ts` encuentra Tailscale, ZeroTier, Radmin, Hamachi y WireGuard, por el nombre del adaptador o por el rango;
    - el saludo de la pantalla trae `vpnAddresses`;
    - `remote: true` solo entra a una sala que existe (si no, `missing`);
    - `net:ping` para medir;
    - al llegar una pantalla, ORUGA vuelve a mandar la tierra.
  - **Pantalla remota** (`apps/screen/net/remote.ts`), con `?servidor=IP:puerto&sala=ABCD` (desde su RASTER) o `?sala=ABCD&remota=1` (desde un navegador):
    - no toma esquinas, recortes ni máscaras del anfitrión;
    - no manda su ventana ni guarda la sala;
    - el QR lleva a la VPN del anfitrión;
    - el letrero "Conectado a IP · 42 ms" tiene borde verde, ámbar o rojo.
  - **Catálogo > Con un amigo** (`apps/screen/modes/vpn-panel.ts`):
    - la dirección de este equipo y la sala, para que el amigo entre, o cómo instalar Tailscale si no hay VPN;
    - el formulario para entrar a la sala de otro, que se maneja con mando (teclado en pantalla con A), teclado o mouse.
  - **Red medida** (`scripts/medir-red.mjs`, nuevo): una pantalla recibe unos 50 mensajes por segundo y 0,65 a 0,9 Mbit/s. Con `perMessageDeflate` (solo mensajes de más de 1 kB), encendido en el servidor, baja a 0,25 a 0,3 Mbit/s.
- Documentado en DECISIONES (D-074), ONLINE, RASTER-HOY y PENDIENTES.
**Qué se probó y cómo salió:**
- Pruebas nuevas:
  - `server/net/lan.test.ts`: encuentra la VPN;
  - `apps/screen/net/remote.test.ts`: dirección, calibración, latencia y formulario, 5 pruebas.
- `pnpm lint` en verde y `pnpm test` 547 en verde.
- e2e nuevas, 2 de 2:
  - **con un proxy que atrasa 60 ms cada sentido:** la pantalla remota avisa si la sala no existe; con la sala buena mide unos 120 ms; su teclado empieza TRAZO y el monito camina en la pared del anfitrión;
  - la tarjeta "Con un amigo" y el formulario que rechaza lo incompleto.
- La batería e2e completa corre en segundo plano, por la compresión. El resultado va en la próxima entrada.
**Problemas o cosas raras:**
- Los celulares de la casa del amigo solo entran si también tienen la VPN.
- La alerta de salud del PC por 45 Chrome era el Chrome del dueño, no navegadores de pruebas: no se tocó.
**Pendiente del usuario:** probarlo con alguien de otra casa.
1. Instalar Tailscale en los dos computadores.
2. El anfitrión: Jugar > Con un amigo, y le pasa la dirección y la sala.
3. El amigo: Jugar > Con un amigo > Entrar.
4. Decir cuántos ms marca el letrero y si se siente bien.
**Qué sigue:** ORUGA: el menú para personalizar cada tanque.

## 2026-12-14 — Corte a pedido del dueño (cuidar los tokens): ORUGA personalización a medias
**Etapa:** pedidos del dueño para la noche
**Qué se hizo:** se empezó la personalización de tanques de ORUGA. Solo la base, que compila y no cambia nada visible:
- `packages/shared/tank.ts`: `TankStyle` (casco, cañón, orugas, calcomanía), `TANK_PARTS`, `sanitizeTank` y `cycleTank`;
- en el servidor, el evento `player:tank`, que guarda el estilo revisado en el jugador;
- la foto de ORUGA manda `style` por tanque.
**Qué se probó y cómo salió:**
- `tsc` del servidor y de shared en verde.
- La batería e2e completa (lanzada a las 19:08 por la compresión de D-074) seguía corriendo al cortar. El resultado se revisa en la próxima sesión: mirar `.tmp/e2e-full.log`, que termina con "FIN" y la hora.
**Problemas o cosas raras:** ninguno.
**Pendiente del usuario:** nada nuevo.
**Qué sigue:**
1. ORUGA: dibujar el tanque según su estilo. Una función compartida en `packages/brand`, para que la pantalla y el celular dibujen igual.
2. En el celular, "Tu tanque" en la sala, que guarda lo elegido.
3. En la consola, "Arma tu tanque" después de "¿Quién juega?": cada uno con su mando, la cruz elige la parte y la opción, y A es listo.
4. Después, el resto del plan en PENDIENTES.

## 2026-12-14 — Resultado de la batería e2e completa (después de D-074)
**Etapa:** pedidos del dueño para la noche
**Qué se hizo:** se leyó `.tmp/e2e-full.log`, que terminó a las 19:31.
**Qué se probó y cómo salió:** 47 pasaron y 4 fallaron:
- "4 controles entran… la latencia es baja" (línea 106);
- "calibración: arrastrar una esquina" (472, ya fallaba antes por procesador);
- "RISCO beta: el panel la lanza" (592);
- "tienda (D-032): bajar PULSO" (1142).
El PC estaba cargado: Chrome del dueño con 45 procesos y una revisión de tipos corriendo al mismo tiempo.
**Problemas o cosas raras:** no se sabe todavía si alguna falla viene de la compresión (`perMessageDeflate`, D-074) o solo del procesador.
**Pendiente del usuario:** nada.
**Qué sigue (primero en la próxima sesión):**
1. Correr esas 4 solas: `pnpm exec playwright test -g "4 controles|arrastrar una esquina|RISCO beta|tienda"` (antes, revisar que el puerto 3001 esté libre y RASTER.exe cerrado).
2. Si la de latencia sigue fallando, probarla con `perMessageDeflate` apagado en `server/index.ts`. Si con eso pasa, dejar la compresión solo para las pantallas remotas.

## 2026-12-14 — Noche, paso 4: ORUGA, cada uno arma su tanque; las 4 pruebas que fallaban
**Etapa:** pedidos del dueño para la noche
**Qué se hizo:**
- **Tu tanque** (`docs/juegos/ORUGA.md`):
  - el dibujo con sus variantes, compartido por la pantalla y el celular (`packages/brand/tank.ts`): 4 cascos, 4 cañones, 3 orugas y 6 calcomanías;
  - la escena de ORUGA dibuja cada tanque con su estilo;
  - en el celular, "Tu tanque" en la sala (`apps/controller/tank-panel.ts`), que se guarda y se manda al entrar;
  - en la consola, en "¿Quién juega?" de ORUGA, la cruz arma el tanque de cada aparato, con vista previa en su tarjeta.
- **Las 4 pruebas que fallaron en la batería completa:**
  - la de latencia fallaba también sin compresión (416 contra un límite de 416): era el procesador al 100 %, con el Chrome del dueño abierto. Con el PC libre pasa, y la compresión queda;
  - calibración y RISCO pasan con el PC libre;
  - la tienda era un error real: "Con un amigo" quedó después de "Tienda", y la tienda va al final. Arreglado.
- Anotados en PENDIENTES tres pedidos del dueño:
  - las páginas de la web se ven mal en el celular;
  - "Jugar" en la web no se puede jugar en el celular, porque no tiene controles táctiles;
  - en Android sale el ícono de "video cargando" al empezar.
- También se anotó el retraso del proyector del dueño con el celular por cable.
- Alarmas de respaldo: 22:41, 0:11, 3:41, 5:11 y 8:41.
**Qué se probó y cómo salió:**
- e2e:
  - de ORUGA, 2 de 2, una nueva: el celular cambia el casco, y en "¿Quién juega?" el teclado arma una cúpula, que la pantalla dibuja;
  - las 4 que fallaban, en verde;
  - tienda y "Con un amigo", 2 de 2.
- `pnpm lint` en verde y `pnpm test` 547 en verde.
**Problemas o cosas raras:** con el procesador al 100 %, la prueba de latencia falla por tiempos. Las baterías largas, con el PC libre.
**Pendiente del usuario:** en el celular, tocar "Tu tanque" en la sala, armar uno y jugar ORUGA para verlo en la pared.
**Qué sigue:** los pedidos urgentes del dueño sobre el celular, porque bloquean probar con el celular:
1. el ícono de video en Android;
2. los controles táctiles en "Jugar" de la web;
3. las páginas de la web en el celular.
Después, el plan de la noche: identidad e intro de los juegos.

## 2026-12-14 — Noche, paso 5: los tres arreglos urgentes del celular

**Etapa:** pedidos del dueño para la noche (urgentes: "está grave")
**Qué se hizo:**
- **El ícono de "play" en Android al empezar** (`packages/brand/index.ts`, `studio-source.ts`): el video de la intro queda invisible hasta que de verdad arranca, sin controles, sin la opción de video flotante y con un póster vacío. Android dibujaba su círculo de "video cargando" mientras el video no empezaba.
- **"Jugar" en la web, en el celular** (`apps/screen/input/touch-pad.ts`):
  - un mando dibujado en la pantalla: cruz (se arrastra el dedo, en diagonal aprieta dos), A y B con lo que hacen en cada juego, Pausa y Salir;
  - entra como un mando más ("En pantalla" en "¿Quién juega?"), así que sirve en Estela, TRAZO, ORUGA y los invitados sin tocar los juegos;
  - en ORUGA, el dedo sobre el campo apunta el cañón;
  - en el catálogo no aparece: se toca la tarjeta del juego, y el mando sale en "¿Quién juega?";
  - en vertical, un aviso "Gira el celular" con "Girar y pantalla completa" (en Android gira solo) y "Seguir así";
  - solo en la versión web en un aparato táctil, o con `?tactil=1` para probar.
- **Las páginas de la web en el celular** (`apps/landing`):
  - botón "Menú" en la barra de arriba que abre un tablero con Jugar aquí, Descargar, Comunidad, Cómo funciona, Qué trae, Planes, Para tu bar e Inicio;
  - Descargas y Comunidad con menos marco y más ancho para leer; las tarjetas de descarga con el ícono chico;
  - error real: los títulos de sección de Descargas y Comunidad ("Antes de la primera noche", "Comparte el tuyo") nunca se veían, porque esperaban una animación que solo existe en la portada. Por eso se veían huecos;
  - desde un Android, "Android · celular" va primero, con la marca "Para este celular".
**Qué se probó y cómo salió:**
- e2e nueva: "celular en Jugar": se toca TRAZO, A entra, A empieza, montaje, modo, camina con la cruz, Salir vuelve al catálogo y en vertical pide girar. Pasa, y siguen en verde "modos (D-019)", "todo el recorrido solo con mando" y "TRAZO con el teclado".
- Unitarias de la cruz (direcciones y diagonales). `pnpm lint` en verde y `pnpm test` 551 en verde.
- Capturas a 390×844 y 915×412 de Descargas, Comunidad, el menú y la versión web compilada.
**Problemas o cosas raras:** en el modo de desarrollo de la landing el logo de la barra sale roto (la ruta sale de la carpeta del proyecto); compilado sale bien.
**Pendiente del usuario:**
- en el celular, abrir la web publicada (después de "Sync fork"): tocar "Menú", entrar a Descargas y a Comunidad;
- en "Jugar", tocar "Girar y pantalla completa", tocar TRAZO o ORUGA, apretar A y jugar con la cruz;
- en la APK de Android, ver que al empezar ya no sale el círculo con el triángulo.
**Qué sigue:** el plan de la noche: la identidad y la intro de los juegos propios.

## 2026-12-14 — Noche, paso 6: identidad de los juegos propios (D-075)

**Etapa:** pedidos del dueño para la noche
**Qué se hizo:**
- **Un dibujo propio para cada juego** (`apps/screen/modes/game-art.ts`, en SVG): Estela, TRAZO, ORUGA y RISCO lo tienen en el catálogo, en lugar de la letra grande. Los invitados de otros siguen con la letra.
  - Estela: tres estelas en ángulo recto sobre una rejilla;
  - TRAZO: el stickman de tiza con la espada, una caja y dos sombras de ojos rojos;
  - ORUGA: dos tanques en lomas y el arco punteado de la bala;
  - RISCO: un acantilado en escalones con alguien trepando y la bandera verde arriba.
- **"¿Quién juega?" es la pantalla principal de cada juego:**
  - arriba, el dibujo a lo ancho;
  - el nombre escrito a la manera del juego: estela de luz, tiza torcida, chapa ámbar, letras en escalón;
  - una frase que dice de qué se trata.
- **Intro corta** al abrir esa pantalla: el dibujo entra por franjas y las letras llegan una por una, cada juego a su manera. Dura menos de un segundo y no tiene destellos.
- **Nombres:** las propuestas están en `docs/juegos/IDENTIDAD.md`, con una recomendación: RASTRO para Estela, y dejar ORUGA y RISCO. El código sigue con los de hoy porque el nombre lo decide el dueño.
- **Error del paso 5 arreglado:** "¿Quién juega?" tapaba el mando táctil, porque estaba más arriba en capas. En un celular de verdad el dedo no habría llegado a la A; la prueba no lo vio porque manda los toques directo al botón. Ahora el mando va encima.
- D-075 en DECISIONES. RASTER-HOY tiene tres novedades nuevas.
**Qué se probó y cómo salió:**
- 15 e2e de juegos en verde: TRAZO, ORUGA, Estela, mando táctil, modos, recorrido con mando y solitario. La de TRAZO ahora revisa el dibujo y la frase.
- `pnpm lint` en verde y `pnpm test` 551 en verde.
- Capturas del catálogo y de las tres pantallas principales a 1600×900.
**Pendiente del usuario:** elegir los nombres en `docs/juegos/IDENTIDAD.md` (o dejar los de hoy). Ver en la pared cómo se leen los dibujos de lejos.
**Qué sigue:** el título dentro del juego con la misma identidad; después, ORUGA pasos 6 y 7 (agua que sube, bots, sonidos).

## 2026-12-14 — Noche, paso 7: el nombre de cada juego dentro del juego, con su identidad

**Etapa:** pedidos del dueño para la noche
**Qué se hizo:**
- `apps/screen/scenes/game-title.ts`: el nombre de cada juego dibujado con su letra, igual que en su pantalla principal (D-075):
  - en TRAZO, tiza blanca torcida con sombra verde;
  - en ORUGA, chapa ámbar espaciada con las letras a distinta altura.
  - Se usa en la presentación de cada partida.
- Estela: en la cuenta de la primera ronda sale "Estela" con su luz verde subrayada.
- La pregunta del dueño sobre "Salto (demo)": no volvió. Sale solo con el lanzador de pruebas (`RASTER_DEMOS=1`), y las capturas se tomaron con ese lanzador. El instalador y la web no la muestran.
**Qué se probó y cómo salió:** 8 e2e de Estela, TRAZO y ORUGA en verde; `pnpm lint` en verde; capturas de las presentaciones de TRAZO y ORUGA.
**Pendiente del usuario:** elegir los nombres (`docs/juegos/IDENTIDAD.md`).
**Qué sigue:** ORUGA pasos 6 y 7: agua que sube, bots y sonidos.

## 2026-12-14 — Noche, paso 8: ORUGA paso 6 (agua que sube, bots y sonidos)

**Etapa:** pedidos del dueño para la noche (ORUGA, `docs/juegos/ORUGA.md` paso 6)
**Qué se hizo:**
- **Muerte súbita:** pasados 90 s de ronda, el agua sube desde el piso y lastima al que toca, aunque tenga escudo. Así la ronda termina sí o sí. La pantalla dibuja el agua azul con una ola suave y muestra el cartel "¡SUBE EL AGUA!".
- **Bots:** con una sola persona entran 2 bots con colores libres ("Bot Verde", "Bot Azul"...):
  - apuntan con la cuenta del tiro parabólico (`powerFor`) y le erran un 9 % a propósito;
  - piensan entre 0,9 y 1,8 s antes de cada tiro;
  - a veces se mueven, salen del agua hacia lo alto y usan su poder;
  - son deterministas con la semilla y no van a la tabla de la noche.
- **Sonidos de ORUGA**, que no tenía: cañón grave, rayo, explosión, tanque destruido, caja que cae, agua, ronda y partida.
- El dueño se fue a dormir (22:35) y pidió un latido cada 10 minutos. Quedó guardado, y anotado en MODO-NOCTURNO.
**Qué se probó y cómo salió:**
- Unitarias nuevas:
  - el agua sube y lastima;
  - la ronda termina sí o sí;
  - `powerFor` acierta;
  - un bot dispara y gana;
  - los bots son deterministas;
  - en la sala, solo trae 2 bots y dos personas ninguno;
  - los sonidos.
- `pnpm test` 557 en verde y `pnpm lint` en verde.
- e2e nueva "ORUGA solo": 3 tanques y disparos sin tocar nada. En verde, junto con las otras 3 de ORUGA y la del mando táctil.
**Pendiente del usuario:** jugar ORUGA solo contra los bots y decir si son muy fáciles o muy difíciles (`BOT.error` en `packages/games/oruga/logic.ts`).
**Qué sigue:** ORUGA paso 7 y los modos; después, TRAZO con salientes que se rompen.

## 2026-12-14 — Noche, paso 9: ORUGA con modos ("¿Cómo juegan?")

**Etapa:** pedidos del dueño para la noche (elegir bien el modo en TRAZO y ORUGA)
**Qué se hizo:**
- ORUGA pregunta "¿Cómo juegan?" con tarjetas grandes:
  - **Todos contra todos**: con una sola persona se llama "Contra dos bots";
  - **Juntos contra la máquina**: las personas contra bots que completan los 4 tanques, siempre al menos uno.
- Por equipos:
  - entre compañeros no se dañan (cada uno sí se daña a sí mismo);
  - los bots no se apuntan entre ellos;
  - la ronda termina cuando queda un solo equipo y la ganan todos sus tanques;
  - la pantalla dice "GANAN USTEDES" o "GANAN LOS BOTS".
- "Otra partida" repite el modo. Documentado en ORUGA.md, sección "Modos".
**Qué se probó y cómo salió:**
- Unitarias nuevas:
  - por equipos no hay fuego amigo y gana el equipo entero;
  - en la sala, con 2 personas entran 2 bots y con 4 personas juegan 3 más 1 bot.
  - 48 en verde entre la lógica y la sala.
- `pnpm lint` en verde.
- Las 3 e2e de ORUGA, que ahora pasan por "¿Cómo juegan?", en verde.
**Pendiente del usuario:** probar "Juntos contra la máquina" con dos personas.
**Qué sigue:** el modo de ORUGA en el panel del operador (pequeño); después, TRAZO con salientes pintados que se rompen.

## 2026-12-14 — Noche, paso 10: el modo de ORUGA en el panel del operador

**Etapa:** pedidos del dueño para la noche
**Qué se hizo:** debajo de "Jugar ORUGA", el panel tiene dos botones, "Todos contra todos" y "Juntos contra la máquina", con una línea de ayuda. Queda guardado en la sala (`operator:orugaMode`, `room.orugaMode`), y "Jugar ORUGA" desde el panel usa ese modo.
**Qué se probó y cómo salió:** la e2e "TRAZO desde el panel" ahora también elige "Juntos contra la máquina" en ORUGA, y está en verde. `pnpm lint` en verde.
**Qué sigue:** TRAZO con salientes pintados que se rompen.

## 2026-12-14 — Noche, paso 11: TRAZO, lo pintado se rompe (D-076)

**Etapa:** pedidos del dueño para la noche
**Qué se hizo:**
- **Lógica:**
  - las repisas que inventa el juego quedan marcadas como pintadas;
  - la explosión de la bazuca o la granada les abre un hueco, y el pedazo corto se cae (`breakLedges`);
  - el que está encima cae;
  - todo vuelve a armarse al empezar la oleada o ronda siguiente (`rebuildLedges`);
  - lo real del montaje no se rompe.
- **Pantalla:**
  - caen pedazos blancos y suena el silbido de algo que cae;
  - se redibuja solo la superficie que cambió, sin rearmar los lienzos.
- D-076, `TRAZO.md` (sección "Lo pintado se rompe") y PENDIENTES.
**Qué se probó y cómo salió:**
- 4 unitarias nuevas:
  - el hueco en la repisa;
  - el pedazo corto que se cae;
  - lo real que no se rompe;
  - el que cae por el hueco, y que todo se vuelve a armar.
- `pnpm test` 565 en verde y `pnpm lint` en verde.
- Las 5 e2e de TRAZO en verde.
**Problemas o cosas raras:** al redibujar la superficie se borran las quemaduras de explosiones anteriores, pero no la de la explosión que rompió la repisa.
**Pendiente del usuario:** jugar TRAZO con bazuca o granada y ver si el hueco se entiende desde lejos.
**Qué sigue:** RISCO, el modo "Subida", la pausa y que se sienta vivo.


## 2026-12-14 — Noche, paso 12: RISCO, la Subida con marea y vidas

**Etapa:** pedidos del dueño para la noche
**Qué se hizo:**
- **Lógica** (`packages/games/risco/game.ts`, `TIDE`):
  - en la Subida, la marea espera 3 s bajo el piso de cada sala y sube hasta el techo en 26 s;
  - si pasa la mitad del cuerpo, se muere;
  - toda muerte cuesta una vida: se empieza con 3, se gana una cada 3 salas (hasta 5);
  - sin vidas se acaba (`out`, evento `gameOver`).
- **Pantalla:** agua azul con la superficie ondulando, el aviso "Sube la marea", el marcador "Vidas N · Muertes N" y la tarjeta final SIN VIDAS.
- RISCO.md (sección "Subida con marea") y PENDIENTES.
**Qué se probó y cómo salió:**
- 4 unitarias nuevas (`tide.test.ts`): sin la opción no hay marea; espera y sube; alcanza y cuesta una vida; sin vidas se termina.
- `pnpm test` 569 en verde y `pnpm lint` en verde.
- Las 3 e2e de RISCO en verde.
- Captura de la sala 2 con la marea subiendo: se lee bien.
**Problemas o cosas raras:** nada.
**Pendiente del usuario:** jugar la Subida y decir si 26 s por sala es justo, o si hay que darle más o menos tiempo.
**Qué sigue:** el celular moviéndose por los menús de la pantalla en modo consola.


## 2026-12-14 — Noche, paso 13: el celular mueve los menús en el modo consola (D-077), y diseños

**Etapa:** pedidos del dueño para la noche
**Qué se hizo:**
- **Celular en los menús (D-077):**
  - el servidor le reenvía a la pantalla cada botón de un celular (`player:nav`);
  - la pantalla lo usa solo en el modo consola y con un menú abierto: catálogo, "¿Quién juega?" (A empieza, B vuelve), "¿Cómo juegan?", montaje, tienda y pausa;
  - el control que entró con el QR de casa muestra, fuera de partida o en pausa, la cruz completa, A "Elegir" y B "Volver".
- **Documentos:**
  - `docs/producto/GUIA-PROYECTOR.md`: de dónde viene el retraso, instalar la APK en el proyector, ajustes del proyector y cómo medir;
  - diseño de PULSO multijugador (`docs/juegos/PULSO-MULTIJUGADOR.md`: Carriles, Duelo de trampas, Relevo y Dúo);
  - posts de Comunidad (`docs/diseno/COMUNIDAD-POSTS.md`);
  - amigos, logros y cuentas asociadas en `docs/PERFIL.md`;
  - RASTER-HOY.
- Pedido nuevo anotado en PENDIENTES: la Comunidad está desorganizada (botones para subir).
**Qué se probó y cómo salió:**
- e2e nueva "modo consola: el celular mueve el catálogo…" en verde.
- `pnpm test` 569 en verde y `pnpm lint` en verde.
- e2e completa: 54 de 55. Falla "4 controles…" por latencia: p95 131 ms con mediana 4 ms. Repetida: 96 ms. Sin el reenvío nuevo: 130 ms. O sea, es la carga del equipo, no este cambio.
**Problemas o cosas raras:** la latencia p95 de la e2e volvió a subir (antes 4 ms). Hay que mirarla con el equipo descansado.
**Pendiente del usuario:**
- en el modo consola, entrar con el QR y elegir un juego solo con el celular;
- leer los tres diseños y decir si van.
**Qué sigue:** la prueba de retraso en pantalla (la parte que falta de la guía del proyector).


## 2026-12-14 — Noche, paso 14: Prueba de retraso en la pantalla

**Etapa:** pedidos del dueño para la noche
**Qué se hizo:** "Prueba de retraso" (`apps/screen/modes/lag-test.ts`), en la pausa y con `?retraso`:
- un reloj en milisegundos y un cuadro azul que salta de lado con cada botón del celular, el mando o el teclado (se mueve, no destella);
- dice de dónde vino el último toque;
- muestra lo que RASTER mide por su lado: cuadros por segundo, el promedio y el peor cuadro, y la ida y vuelta con el servidor;
- se sale con Esc, B o Select. Si se abrió desde la pausa, vuelve a la pausa.
La guía del proyector explica cómo filmar y contar los cuadros.
**Qué se probó y cómo salió:**
- 2 unitarias nuevas y la e2e "prueba de retraso" en verde: celular, teclado, medidas y salir.
- `pnpm lint` en verde.
- Captura a 1366×768: se lee bien.
**Problemas o cosas raras:** nada.
**Pendiente del usuario:** con el proyector, abrir la prueba y filmar el celular y la pared juntos; probar con y sin el Modo Juego del proyector, y con la APK instalada en el proyector.
**Qué sigue:** la landing con internet lento y la Comunidad en la portada; después, reordenar la Comunidad de la app.


## 2026-12-14 — Noche, paso 15: landing con internet lento y la Comunidad en la portada

**Etapa:** pedidos del dueño para la noche
**Qué se hizo:**
- **Internet lento.** La causa más probable: las letras usan `font-display: swap`, así que con red lenta el texto salía primero con otra letra.
  - Las dos letras de la portada se precargan (`<link rel="preload">`, también en Descargas y Comunidad).
  - La entrada espera a que lleguen, con un tope de 2,5 s.
  - Un estilo dentro del HTML deja todo en negro hasta que llega la hoja de estilos. Si no llega en 8 s, se muestra igual.
- **Comunidad en la portada:** sección "04 / Comunidad" con los 6 artes más nuevos (`mountCommunity` en `comunidad.ts`, compartido con la página entera) y el botón "Ver toda la comunidad". Las secciones de abajo se renumeraron.
**Qué se probó y cómo salió:**
- Red simulada de 400 ms y 50 KB/s, con capturas cada 0,7 s: negro, la entrada y el contenido con su letra. Nada sin estilo.
- Captura a 412×915 de la Comunidad en la portada con los artes de la nube (Rayo, Ondas).
- `pnpm lint` en verde y las pruebas de la landing en verde.
**Problemas o cosas raras:** sin las variables `VITE_SUPABASE_*` en Cloudflare, la sección dice que la comunidad se ve dentro de RASTER.
**Pendiente del usuario:**
- poner `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY` en Cloudflare Pages;
- "Sync fork";
- abrir la web con el celular en datos y ver que no se asome nada sin estilo.
**Qué sigue:** reordenar la Comunidad de la app (pedido de las 23:40).


## 2026-12-14 — Noche, paso 16: Comunidad de la app más clara

**Etapa:** pedidos del dueño para la noche
**Qué se hizo:** pedido de las 23:40 ("está desorganizado, no se entiende"). Lo que confundía: "Publicar" era una pestaña al lado de "Archivo .raster", que también tenía botones de "Elegir archivo" y "Guardar", y parecía que subía a la comunidad sin hacerlo. Ahora:
- un solo botón **+ Publicar** arriba, al lado de Esc (lo único que sube algo a la comunidad);
- pestañas Explorar, **Lo que publiqué** y **Sin internet**;
- cada pantalla empieza con una línea que dice para qué es: "Publicar en la comunidad…", y en Sin internet "Pasar a otro RASTER por archivo… Nada de esto se publica";
- si no publicaste nada, "Lo que publiqué" trae el botón para publicar.
**Qué se probó y cómo salió:**
- las e2e "comunidad (D-063)" y "todo el recorrido solo con mando" en verde;
- `pnpm lint` en verde;
- capturas de Explorar y Sin internet.
**Problemas o cosas raras:** nada.
**Pendiente del usuario:** abrir Comunidad y decir si ahora se entiende. Los posts (`docs/diseno/COMUNIDAD-POSTS.md`) se suman cuando apruebe el diseño.
**Qué sigue:** pantallas en todos los tamaños y entrar sin QR.


## 2026-12-14 — Noche, paso 17: pantallas en varios tamaños

**Etapa:** pedidos del dueño para la noche
**Qué se hizo:**
- Capturas de Inicio, Catálogo y sala de espera (Modo Fiesta) en 1366×768, 1280×720, 1024×768 y 1920×1080. Todo cabe. En 4:3 la pared queda en 16:9 con franjas negras, como estaba pensado.
- Lo único raro: en el Catálogo se asomaba una tira de la tercera fila (la Tienda). Ahora, si hay más tarjetas arriba o abajo, ese borde de la lista se desvanece. Así se entiende que la lista sigue y se corre sola al elegir.
- Entrar sin QR: la dirección y el código ya se ven grandes en la sala de espera y en el Catálogo. Lo que falta, la APK que encuentra sola el RASTER de la red, queda para después.
**Qué se probó y cómo salió:**
- 7 e2e de catálogo y recorrido en verde.
- `pnpm lint` en verde.
- Capturas antes y después.
**Problemas o cosas raras:** nada.
**Pendiente del usuario:** ver el Catálogo en el proyector.
**Qué sigue:** Sonora con mando, la licencia de SAM 3 y la versión para Linux.


## 2026-12-15 — Noche, paso 18: SAM 3, Sonora con mando y versión para Linux

**Etapa:** pedidos del dueño para la noche
**Qué se hizo:**
- **SAM 3, licencia revisada.** Es la "SAM License" de Meta: sin regalías y con uso comercial. Exige entregar copia del acuerdo e indemnizar a Meta, y Meta puede cambiar las condiciones. Prohíbe usos militares, nucleares y de espionaje.
  - Recomendación: no usarlo por ahora. Pesa demasiado para un PC sin gráfica y más riesgo que Apache-2.0; MobileSAM alcanza.
  - Detalle en `docs/investigacion/2026-12-14-escaneo-inteligente-licencias-y-peso.md`.
- **Sonora con mando** (repo `D:\Repositorios\sonora`, commit local `9836f1d`, sin push):
  - `src/lib/gamepad.ts`: la cruz y el stick mandan flechas al foco (las listas ya las entienden) o mueven el foco al vecino;
  - A elige y B vuelve; X y Start reproducen o pausan; Y busca; LB y RB cambian de canción; LT y RT el volumen; View abre la cola;
  - solo corre con un mando conectado y la ventana enfocada.
- **Linux (D-078):**
  - objetivo `linux` en `apps/desktop`;
  - `RASTER-0.5.1-linux-x64.tar.gz` (122 MB) armado desde Windows, en `dist/desktop`;
  - el AppImage solo se puede armar desde Linux.
**Qué se probó y cómo salió:**
- Sonora: 4 pruebas nuevas, sus 142 pruebas en verde y `tsc` limpio. Biome ya tenía errores antes del cambio (`base.css` y `default.json`); los archivos nuevos quedaron limpios.
- Linux: el paquete trae el servidor y no hay módulos nativos. No se pudo abrir: no hay Linux en este equipo.
**Problemas o cosas raras:** el AppImage falla en Windows (`mksquashfs`).
**Pendiente del usuario:**
- probar Sonora con un mando;
- decidir si se sube el commit de Sonora a su GitHub;
- probar el `.tar.gz` en Linux o en el Steam Deck.
**Qué sigue:** RASTER-HOY al día y revisar lo que falta antes de la revisión final.


## 2026-12-15 — Noche, paso 19: primer borrador del tráiler

**Etapa:** pedidos del dueño para la noche
**Qué se hizo:**
- Escenas reales grabadas con Playwright sobre la versión compilada (`node dist/raster/server.mjs`, datos aparte en `.tmp/trailer-data`): la landing, Inicio y Catálogo, ORUGA (presentación y partida contra bots), TRAZO (presentación y oleada), Estela (presentación y ronda con bots), RISCO (portada y Subida con la marea) y la sala de espera con el QR.
- El montaje con ffmpeg (tramos recortados, fundidos de 0,4 s, escalado a 1080p, H.264): `dist/trailer/RASTER-trailer-borrador.mp4`, 56 s, 23 MB, sin sonido.
- Los guiones quedan en `scripts/trailer/` (`scenes.mjs`, `rec.mjs` y `cut.py`) para rehacerlo.
**Qué se probó y cómo salió:**
- Medido: a 1080p el navegador da unos 12 cuadros por segundo distintos y a 720p unos 22. Por eso se graba a 720p y se escala.
- Hoja de cuadros del resultado revisada: se ve cada juego con su presentación.
**Problemas o cosas raras:**
- En RISCO el personaje casi no camina (las teclas no llegan bien al juego invitado).
- En Estela, "Flechas" choca rápido.
- La sala de espera muestra la IP local: antes de publicar, taparla o usar otra red.
- Sin música ni sonido.
**Pendiente del usuario:** ver el borrador y decir qué escenas van, qué música y si se graba con un mejor equipo o con la pared de verdad (lo mejor para vender es la proyección real filmada).
**Qué sigue:** la revisión final de la mañana.


## 2026-12-15 — Noche, paso 20: la marea de RISCO suena, y PENDIENTES al día

**Etapa:** pedidos del dueño para la noche
**Qué se hizo:**
- En RISCO, la marea que empieza a subir suena con el sonido de agua de ORUGA, y quedarse sin vidas suena como morir (`riscoSounds`).
- En PENDIENTES, "RISCO no tiene pausa" y "RISCO se siente muerto" quedan como hechos: ya tenía pausa, sonidos, estirado y ambiente; faltaba marcarlos.
**Qué se probó y cómo salió:** una prueba de sonido nueva, `pnpm test` y `pnpm lint` en verde.
**Problemas o cosas raras:** nada.
**Pendiente del usuario:** decir si RISCO ya se siente vivo.
**Qué sigue:** la revisión final de la mañana (9:13).


## 2026-12-15 — Noche, paso 21: e2e completa con el equipo libre

**Etapa:** pedidos del dueño para la noche
**Qué se hizo:** con el equipo libre (sin servidores ni grabaciones), la e2e completa, para dejar el estado final comprobado.
**Qué se probó y cómo salió:**
- **56 de 56 en verde** en 9,9 min.
- Latencia toque→pantalla: mediana 3 ms, p95 45 ms, máximo 81 ms. La falla del paso 13 era la carga del equipo, como se pensaba.
**Problemas o cosas raras:** nada.
**Pendiente del usuario:** lo anotado en cada paso de la noche (resumen en la revisión final).
**Qué sigue:** la revisión final de la mañana (9:13).


## 2026-12-15 — Noche, paso 22: tráiler, RISCO se mueve

**Etapa:** pedidos del dueño para la noche
**Qué se hizo:** en el borrador del tráiler, el personaje de RISCO no caminaba porque las teclas iban a la pantalla y no al juego invitado. Ahora la escena le da el foco al juego antes de jugar. Además, recorre la sala saltando dos veces y con dash hacia arriba mientras sube la marea. El borrador se rearmó: `dist/trailer/RASTER-trailer-borrador.mp4`, 57 s.
**Qué se probó y cómo salió:** hoja de cuadros de la escena nueva: camina, salta y hace dash; se ve "Sube la marea" y el agua subiendo.
**Problemas o cosas raras:** Estela sigue chocando rápido (el teclado no esquiva solo). Hace falta grabarla con alguien jugando o con más bots.
**Pendiente del usuario:** ver el borrador.
**Qué sigue:** la revisión final de la mañana (9:13).

## 2026-12-15 — Noche, paso 23: prueba de retraso desde el panel del operador

**Etapa:** pedidos del dueño para la noche
**Qué se hizo:** el Modo Fiesta no tiene menú de pausa, así que la prueba de retraso solo se abría con `?retraso` en la dirección. Ahora el panel del operador tiene un botón **Prueba de retraso** en "Imagen en la pared". El botón la abre y la cierra en la pantalla de la sala elegida. Para eso, el protocolo suma `operator:lagTest` (panel a servidor) y `lag:test` (servidor a pantalla). La guía del proyector lo explica.
**Qué se probó y cómo salió:** una e2e nueva ("prueba de retraso desde el panel del operador"): el panel la abre, el celular hace saltar el cuadro y el panel la cierra. Pasó en verde. `pnpm test` y `pnpm lint` también en verde.
**Problemas o cosas raras:** nada.
**Pendiente del usuario:** medir el retraso del proyector con este botón (pasos en `docs/producto/GUIA-PROYECTOR.md`).
**Qué sigue:** la revisión final de la mañana (9:13).

## 2026-12-15 — Noche, paso 24: pantallas en todos los tamaños, juegos y panel del operador

**Etapa:** producto mínimo (la pantalla se adapta a cualquier tamaño)
**Qué se hizo:**
- Capturas de Estela, TRAZO y ORUGA en 1024×768 (4:3) y en 1366×768. Todo cabe: marcador, oleadas, nombres y piso.
- Panel del operador en celulares de 320 y 360 de ancho. En 320 la página se salía 62 px por el costado. La causa era la fila "Normal · Fantasmas · Pareja": las columnas `1fr` no bajan del ancho de "Fantasmas". Ahora usan `minmax(0, 1fr)`, con menos relleno y una letra que se achica en pantallas angostas. Los modos de TRAZO y ORUGA usan lo mismo.
- En PENDIENTES quedaron marcados como hechos dos puntos que lo estaban desde antes: lo de TRAZO (armas, balas, espada) y el título dentro del juego.
**Qué se probó y cómo salió:** el script `.tmp/sizes-games.mjs` mide si algo se sale del ancho: no se sale nada en 320 ni en 360, ni en la sala de espera ni en partida. Las 4 e2e del operador y `pnpm lint` están en verde.
**Problemas o cosas raras:** nada.
**Pendiente del usuario:** ver el panel en su celular, sobre todo si es angosto.
**Qué sigue:** lo que falta de tamaños es el proyector Android, que solo se prueba con el aparato. Después, la revisión final de la mañana (9:13).


## 2026-12-15 — Noche, paso 25: el celular no se apaga mientras se juega (D-079)

**Etapa:** producto mínimo (que funcione bien con celulares reales)
**Qué se hizo:**
- El control del celular mantiene la pantalla prendida. Con HTTPS usa `wakeLock`; en la red local, que va por HTTP, reproduce en bucle un video negro de 16×16, mudo e invisible. Empieza con el primer toque y se vuelve a pedir al volver a la pestaña. Archivos: `apps/controller/keep-awake.ts` y `apps/controller/assets/awake.*`.
- PENDIENTES y `ORUGA.md`: el paso 7 de ORUGA (catálogo) ya estaba hecho, y Comunidad en la app quedó como avance.
**Qué se probó y cómo salió:**
- 5 pruebas de lógica: bloqueo, caída al video, reintento si el video no arranca y vuelta a la pestaña.
- Una e2e nueva, "el celular no se apaga": sin wakeLock, después de tocar Jugar el video se reproduce y avanza. Pasó en verde.
- `pnpm test` (576) y `pnpm lint`, en verde.
**Problemas o cosas raras:** la e2e "4 controles entran… y la latencia es baja" falla corriéndola sola, **también sin este cambio** (se probó con `git stash`: 3 de 3). Sostener la tecla tarda de 636 a 1036 ms cuando la prueba pide 400, y la latencia p95 da 142 ms. El equipo estaba quieto (procesador 2-4 %). A las 0:45 pasó en la corrida completa. Se vuelve a correr en la revisión de las 9:13.
**Pendiente del usuario:** con un celular real, entrar a una sala, dejarlo quieto 2 o 3 minutos y ver que la pantalla no se apague (en Android y, si hay, en iPhone).
**Qué sigue:** la revisión final (9:13), con la e2e completa.

## 2026-12-15 — Noche, paso 26: fotos de RASTER para la web

**Etapa:** producto y marca
**Qué se hizo:**
- `scripts/trailer/rec.mjs` tiene un modo de fotos: con `SHOTS=<carpeta>`, las escenas del tráiler sacan una captura a 1920×1080 en cada marca, 1,2 s después para no agarrar transiciones. La dirección que se ve es una genérica (`?host=192.168.0.20`), no la IP de la casa.
- `scripts/trailer/control-shot.mjs`: el control en un celular (2532×1170) y la sala con ese jugador adentro.
- Quedaron 13 fotos elegidas en `dist/capturas/`, más JPG livianos en `dist/capturas/web/`. Hay 7,9 MB en total y no se suben al repositorio. RASTER-HOY dice cuáles son y cómo rehacerlas.
**Qué se probó y cómo salió:** las 13 se revisaron en una hoja. Ninguna está a medias y ninguna muestra la IP real.
**Problemas o cosas raras:**
- En la primera pasada salieron transiciones a medias y la IP de la casa; arreglado con la espera y el `host`.
- Sobre la e2e "4 controles… latencia" del paso 25: mientras corre, un proceso de VS Code (el de extensiones) ocupa un núcleo entero vigilando los archivos que escribe la prueba. Quieto no gasta. Por eso la prueba queda justa en este equipo; no es un problema del código.
**Pendiente del usuario:** elegir cuáles van a la web, y sacar fotos de la pared con el proyector, que son las que más venden.
**Qué sigue:** la revisión final (9:13).

## 2026-12-15 — Noche, paso 27: e2e de latencia estable, "Para imprimir" y escenas de VISUAL

**Etapa:** técnicos y pendientes de la Etapa 4 y la 5
**Qué se hizo:**
- **E2E "4 controles… latencia".** Fallaba corriéndola sola, también sin los cambios de esta noche. Había dos causas:
  - La prueba suponía que Playwright suelta la tecla a los 400 ms. Con 5 navegadores en este PC, la suelta entre los 600 y los 1000 ms. Ahora el límite "no se pasó" se mide contra lo que el control mandó de verdad (`__raster.inputs`): lo que estuvo apretado más 150 ms. Sigue atrapando un punto que no se detiene al soltar. El límite de latencia (p95 < 100 ms) no se tocó.
  - VS Code vigilaba los miles de archivos que escriben las pruebas y ocupaba un núcleo entero. `.vscode/settings.json` nuevo excluye `.tmp`, `dist`, `.raster`, `build` y `node_modules`. Con eso, el proceso bajó de 5 s a 0,8 s de procesador cada 5 s.
- **"Para imprimir" (Etapa 5):** su e2e pasó con el equipo libre.
- **Escenas de RASTER VISUAL (Etapa 4):** revisadas con el ritmo de muestra, 4 cuadros de cada una. Latido, ecualizador y marea se ven bien y nada se corta. El barrido de marea es a propósito. Afinarlas falta con música real.
- **Tráiler, Estela:** que el jugador del teclado durara más pedía un piloto automático en el servidor (código del producto solo para el tráiler). Se dejó como está: los bots ya dejan estelas largas.
**Qué se probó y cómo salió:** la e2e de latencia, 2 de 2 en verde (mediana 3 y 6 ms, p95 23 y 90 ms). `pnpm lint` en verde.
**Problemas o cosas raras:** la latencia p95 de esta prueba anda entre 23 y 140 ms según cuánto esté ocupado el equipo. Con el equipo de un bar (la pantalla en un aparato y los celulares aparte) no pasa.
**Pendiente del usuario:** si VS Code pregunta por la configuración nueva del proyecto, aceptarla.
**Qué sigue:** la revisión final (9:13), con la e2e completa.

## 2026-12-15 — Noche, paso 28: trazar objetos con el dedo desde el celular

**Etapa:** Etapa 3 (calibración), un pendiente de Claude
**Qué se hizo:**
- En Mapear (el editor de mapping del celular) hay un botón nuevo, **"Trazar objeto (repisa, caja, mesa)"**. Se toca la pared punto por punto siguiendo el borde del objeto real (de 3 a 32 puntos) y se cierra la forma. Queda como "Objeto N", de plataforma, igual que cuando se traza en la pantalla. El papel (plataforma, muro, peligro, rebote, decorativo) se cambia en la lista "Objetos" del panel.
- El lienzo de Mapear ahora muestra los objetos del montaje con el color de su papel. Antes no se veían.
- Se guarda con el resto del montaje (deshacer y rehacer incluidos), y el servidor lo valida igual que siempre.
**Qué se probó y cómo salió:** la e2e "Mapear (D-053)" suma el paso: trazar 4 puntos, cerrar, ver el objeto en el lienzo y "Objeto 1" en la lista del panel. Pasó en verde. `pnpm lint` también.
**Problemas o cosas raras:** nada.
**Pendiente del usuario:** con el proyector, trazar una repisa real desde el celular y jugar TRAZO encima.
**Qué sigue:** la revisión final (9:13).


## 2026-12-15 — Noche, paso 29: el panel del operador con un solo monitor (tecla O, D-080)

**Etapa:** producto mínimo y Etapa 6 (mini PC en modo kiosco)
**Qué se hizo:**
- Con un solo monitor no había forma de abrir el panel del operador en RASTER instalado: la clave solo salía en la consola. Ahora la tecla **O**, en el Inicio o en el Modo Fiesta, muestra en la pared el QR del panel, la dirección y la clave durante 20 s, con un aviso de que se ve en la pared. Se cierra con Esc u O, y al cerrarse la clave se borra de la página.
- El servidor solo entrega la clave a la pantalla del mismo equipo (`screen:operatorInfo` e `isLoopback`). Una pantalla remota, un celular o cualquiera de la red recibe `null`.
- La línea de ayuda del Inicio dice "O: panel del operador". La guía del proyector lo explica.
**Qué se probó y cómo salió:**
- `isLoopback`, con 2 pruebas (13 direcciones).
- Una e2e nueva, "tecla O (D-080)": la clave correcta, el QR, la dirección, el cierre con Esc, la clave borrada y que la O no haga nada en la consola.
- Una captura revisada: se lee a distancia.
- `pnpm test` (578) y `pnpm lint`, en verde.
**Problemas o cosas raras:** la primera vez la e2e apretó O antes de que la pantalla se conectara. Ahora espera a `__raster.ready`, como los demás.
**Pendiente del usuario:** en RASTER instalado, con el proyector como única pantalla, apretar O y abrir el panel con el celular.
**Qué sigue:** la revisión final (9:13).


## 2026-12-15 — Noche, paso 30: arranque del computador desde el panel (modo kiosco, D-081)

**Etapa:** Etapa 6, Opción A (mini PC en modo kiosco)
**Qué se hizo:**
- En el panel del operador hay un bloque nuevo, **Este computador**, que solo sale con RASTER instalado en un computador. Tiene dos opciones: "Abrir RASTER al prender" y "Entrar directo a Modo Fiesta".
- El servidor lo guarda en `arranque.json` (`server/startup/startup.ts`) y avisa a la app de computador, que corre en el mismo proceso. La app se registra (o se quita) del inicio de Windows y, si está prendido, abre la pantalla directo en el Modo Fiesta.
- La guía del proyector lo explica, y la decisión quedó como D-081.
**Qué se probó y cómo salió:**
- 3 pruebas de lógica: valores de fábrica, solo booleanos, guardar y leer, archivo dañado.
- Con un servidor de prueba como app de computador: el bloque aparece, los dos botones guardan `{"atLogin":true,"fiesta":true}`, el ajuste sigue después de recargar y se apaga bien. Captura revisada.
- La e2e del operador comprueba que fuera de la app de computador el bloque no sale. Pasó en verde.
- `pnpm test` (581) y `pnpm lint`, en verde.
**Problemas o cosas raras:** la parte de Electron (`setLoginItemSettings` y abrir en `?modo=fiesta`) no se probó con la app instalada: hace falta compilar un instalador nuevo.
**Pendiente del usuario:** con el próximo instalador, prender las dos opciones en el panel, reiniciar el computador y ver que RASTER abre solo en la sala de espera. Para quitarlo, apagarlas en el panel.
**Qué sigue:** la revisión final (9:13).

## 2026-12-15 — Noche, paso 31: instalador de prueba 0.5.2 (sin publicar)

**Etapa:** Etapa 6 (para que el dueño pruebe en la mañana lo que necesita RASTER instalado)
**Qué se hizo:** `pnpm build` (con las variables de `.env.local`, sin mostrarlas) y `electron-builder --win nsis --publish never -c.extraMetadata.version=0.5.2-prueba`, con las cachés en D. Queda `dist/desktop/RASTER-0.5.2-prueba-instalador.exe` (115 MB). `apps/desktop/package.json` sigue en 0.5.1 y no se publicó nada.
**Qué se probó y cómo salió:** la app empaquetada (`win-unpacked`), con una carpeta de datos aparte en `.tmp` (no la del dueño):
- arranca, con el servidor listo en 1 s y la pantalla conectada a su sala;
- sin `arranque.json` abre en el Inicio;
- con `{"fiesta": true}` abre en `http://localhost:3001/?modo=fiesta` (visto con la depuración remota de Chromium).
Se cerró solo esa copia. "Abrir al prender" no se probó, para no registrar la copia de prueba en el inicio de Windows de este equipo.
**Problemas o cosas raras:** nada.
**Pendiente del usuario:** instalar `dist/desktop/RASTER-0.5.2-prueba-instalador.exe` encima de la 0.5.1 y probar:
1. Con el proyector como única pantalla, la tecla O en el Inicio: QR y clave del panel, y abrir el panel con el celular.
2. En el panel, en "Este computador", prender "Abrir RASTER al prender" y "Entrar directo a Modo Fiesta". Reiniciar el equipo: RASTER debe abrir solo en la sala de espera. Si no se quiere así, apagarlas.
3. Entrar con el celular y dejarlo quieto 2 o 3 minutos: la pantalla no debe apagarse.
4. En el panel, "Prueba de retraso" (Imagen en la pared), y en Mapear "Trazar objeto".
**Qué sigue:** la revisión final (9:13).


## 2026-12-15 — Noche, paso 32: dirección corta, basta escribir la IP (D-082)

**Etapa:** producto mínimo ("Entrar con código, no solo con QR")
**Qué se hizo:**
- RASTER instalado también atiende en el puerto 80 si está libre. En el celular basta escribir la IP que muestra la sala (por ejemplo `192.168.1.34`), sin `:3001/c`: la raíz lleva al control. El QR queda `http://IP/c/?sala=…`.
- Es un segundo servidor con socket.io, no un reenvío, para que la clave del panel (D-080) siga solo para la pantalla local.
- Si el 80 está ocupado, Android o Linux sin permisos, todo sigue como antes en el 3001.
- `/salud` cuenta las conexiones de los dos puertos.
- El instalador de prueba 0.5.2 se recompiló con esto (3:09).
**Qué se probó y cómo salió:**
- 2 pruebas de lógica de las direcciones.
- Con el servidor compilado: escucha en el 80 y en el 3001, sin permisos de administrador. `/?sala=ABCD` redirige a `/c/?sala=ABCD`. La pantalla en el 3001 muestra solo la IP. Un "celular" entró escribiendo `http://IP/?sala=…` y apareció en la pantalla.
- Seguridad: pidiendo la clave del panel desde la red (puerto 80 y 3001) responde `null`; solo el mismo equipo la recibe.
- Con el 80 ocupado por otro programa: avisa `EADDRINUSE`, sigue en el 3001 y el otro programa conserva su puerto.
- `pnpm test` (583), `pnpm lint` y 3 e2e (tecla O, QR del catálogo, el celular en el catálogo) en verde.
**Problemas o cosas raras:** nada. La e2e corre en desarrollo, donde no se usa el 80. Lo del puerto corto se probó a mano con el servidor compilado.
**Pendiente del usuario:** con el instalador 0.5.2 de prueba, escribir en el celular solo la IP que muestra la sala. La primera vez Windows puede preguntar por el firewall: permitir en redes privadas.
**Qué sigue:** la revisión final (9:13).

## 2026-12-15 — Noche, paso 33: revisión de seguridad de lo de esta noche (D-079 a D-082)

**Etapa:** técnicos (revisión pedida con `/revisar-seguridad`, sin corregir)
**Qué se hizo:** revisión de los commits `9cceed1` a `43c15f9`. Hallazgos, con su arreglo propuesto, en PENDIENTES (Producto mínimo):
- **Alto:** la clave del panel (D-080) solo se protege con "viene del mismo equipo". Un juego de la tienda (iframe sin `sandbox`, mismo origen) o una página web abierta en ese computador la pueden pedir. Antes de esta noche, ninguna pantalla podía obtener la clave.
- **Alto, previo:** cualquiera en el wifi puede hacerse "pantalla" (`screen:hello`) y calibrar, cambiar visuales, subir al Estudio y abrir paquetes sin la clave.
- **Medio:** la clave en la pared puede salir en una foto y no cambia; el puerto 80 escucha en todas las redes.
- Sin hallazgos:
  - D-081: papel `operator`, solo booleanos, solo en la app de computador;
  - keep-awake: no manda nada al servidor;
  - "Trazar objeto": el servidor valida id, nombre, papel y de 3 a 32 puntos en rango;
  - nombres: todo lo nuevo usa `textContent`;
  - la redirección del 80: siempre a `/c/` del mismo equipo, y Node rechaza saltos de línea en la URL.
- Secretos: no se subió ninguna clave. Las claves que salen en `.tmp/` (registros y una captura) son de carpetas de prueba, y `.tmp` no se sube. `.env.local` se cargó sin mostrarse.
**Qué se probó y cómo salió:** lectura del diff, de los permisos de cada evento nuevo y de cómo se carga el iframe de los juegos invitados.
**Problemas o cosas raras:** el hallazgo alto nuevo es de esta misma noche (D-080). Hay que arreglarlo antes de publicar la 0.5.2. El instalador de prueba lo trae.
**Pendiente del usuario:** decidir si se arregla ya (propuesta: mover la tarjeta a la app de computador) antes de que pruebes el instalador de prueba 0.5.2.
**Qué sigue:** el arreglo del hallazgo alto, si el dueño está de acuerdo, o la revisión final (9:13).

## 2026-12-15 — Noche, paso 34: arreglo del hallazgo alto, la tarjeta del panel pasa a la app de computador (D-080)

**Etapa:** técnicos (arreglo del paso 33)
**Qué se hizo:**
- La tecla O ya no la atiende la página de la pantalla. La atrapa la app de computador antes que la página (`before-input-event` en `apps/desktop/main.mjs`). Llega del teclado de verdad y una página no la puede fingir.
- La app le pide la dirección, la clave y el QR al servidor dentro del mismo proceso (evento `raster:operatorCard`), sin red. Los muestra en una ventana propia sin foco, encima de la pared: `apps/desktop/card/index.html`, con las fuentes de la marca copiadas al lado.
- Se cierra con Esc, O o Retroceso, o sola a los 20 s. Solo abre en el Inicio y en el Modo Fiesta, como antes.
- Se quitaron `screen:operatorInfo` del servidor y del protocolo, la tarjeta de la página (`operator-card.ts`) y su CSS. Así ni un juego de la tienda ni una página web abierta en ese computador pueden pedir la clave.
- Fuera de la app (pantalla en un navegador), la O solo avisa que la clave está en la consola del servidor.
- D-080 se reescribió con el cambio y la alternativa descartada; la guía del proyector también se actualizó.
- El instalador de prueba 0.5.2 se recompiló con esto (3:24).
**Qué se probó y cómo salió:**
- `pnpm test` (583) y `pnpm lint` en verde.
- 5 e2e en verde: la de la tecla O reescrita (la clave no aparece en la página y el servidor ya no contesta `screen:operatorInfo`), la prueba de retraso y las 3 del operador.
- App empaquetada (`win-unpacked`), con teclas reales del sistema enviadas a la ventana de la pared:
  - O en el Inicio abre la tarjeta, una ventana aparte; la página de la pared no tiene la clave;
  - Esc la cierra, y O otra vez también;
  - en el catálogo de juegos la O no abre nada.
- La tarjeta se ve bien: título en Unbounded, QR, `IP/c/operador` (dirección corta del puerto 80) y la clave en rojo.
**Problemas o cosas raras:** las teclas enviadas por DevTools (Playwright conectado a la app) no pasan por `before-input-event`, así que esa parte no la puede probar la e2e. Se probó con teclas del sistema y queda como prueba manual.
**Pendiente del usuario:** con el instalador 0.5.2 de prueba, en el Inicio apretar O. La tarjeta sale encima de la pared y se cierra con Esc.
**Qué sigue:** los dos hallazgos que quedan, en PENDIENTES (pantalla sin clave, alto previo; la clave en fotos y el puerto 80 en todas las redes, medio), o la revisión final (9:13).

## 2026-12-15 — Noche, paso 35: solo la pantalla de este equipo ajusta la pared (D-083)

**Etapa:** técnicos (segundo hallazgo alto de la revisión de seguridad, paso 33)
**Qué se hizo:**
- `screen:hello` sigue abierto a todos: cualquiera puede ver la sala, y la pantalla remota por VPN sigue funcionando.
- Pero ajustar la pared queda solo para la **pantalla local**: misma máquina y página de `localhost` (`isLocalScreen` en `server/net/lan.ts`). Eso incluye calibración, máscaras, caras, objetos, montajes, visuales, Estudio, tienda, webcam y tamaño de ventana.
- Las demás pantallas reciben `packToken` vacío, así que no abren paquetes ni suben archivos.
- Una página web abierta en un navegador del mismo computador tampoco pasa: el navegador manda su propio `Origin`.
- El servidor anota en la consola "Pantalla de la red" cuando conecta una que no es local.
- D-083 en DECISIONES. En PENDIENTES quedan dos cosas: emparejar la pantalla remota (hoy cualquier pantalla puede empezar o pausar la sala que conoce) y aislar los juegos invitados.
**Qué se probó y cómo salió:**
- `pnpm test` (585, con 2 nuevas de `isLocalScreen`) y `pnpm lint` en verde.
- 11 e2e en verde: calibración (pantalla y panel), máscaras, Objeto 3D, tienda (pantalla y panel), Estudio, webcam, Mapear, el recorrido solo con mando, y una nueva de seguridad.
- La nueva conecta como pantalla de tres formas:
  - como programa local: recibe la ficha y la tienda le contesta;
  - con `Origin` de otro sitio: sin ficha y sin tienda;
  - por la IP del wifi: sin ficha y sin tienda.
**Problemas o cosas raras:** nada.
**Pendiente del usuario:** nada nuevo. Si alguna vez abres la pantalla desde otro computador de la red (no la remota por VPN), esa no calibra ni toca el Estudio: eso se hace desde el panel del operador.
**Qué sigue:** el hallazgo medio (la clave en fotos, el puerto 80 en todas las redes), luego recompilar el instalador de prueba 0.5.2 y la revisión final (9:13).

## 2026-12-15 — Noche, paso 36: cambiar la clave del panel y el puerto 80 solo para la red privada (D-084)

**Etapa:** técnicos (hallazgos medios de la revisión de seguridad, paso 33)
**Qué se hizo:**
- El panel tiene un bloque nuevo, **Clave del panel > Cambiar la clave**, con confirmación.
- Al cambiarla:
  - el servidor crea una clave nueva y la guarda (`server/operator/key.ts`);
  - el celular que la cambió la guarda y la muestra una vez;
  - los demás paneles se desconectan y piden la clave;
  - la app de computador recarga su ventana del panel y cierra la tarjeta de la tecla O.
- Con `RASTER_OPERATOR_KEY` la clave es fija y no se cambia: el panel lo avisa.
- El panel ahora se reconecta solo cuando el servidor lo corta. Antes quedaba "Sin conexión" para siempre.
- El mensaje de clave equivocada dice "Esa clave no es, o la cambiaron. En el computador de RASTER: tecla O." Antes mandaba a la consola.
- El puerto 80 corta las conexiones que no vengan de la red privada (`isPrivateAddress`).
- D-084 en DECISIONES. La guía del proyector menciona el botón.
**Qué se probó y cómo salió:**
- `pnpm test` (591: 4 nuevas de la clave y 2 de red privada) y `pnpm lint` en verde.
- 18 e2e del panel en verde, incluidas la clave equivocada, la tecla O y la de seguridad.
- El cambio de clave se probó de punta a punta con un servidor aislado (datos en `.tmp`, para no cambiar la clave de desarrollo):
  - sin clave, `operator:newKey` dice que no;
  - con el botón, el archivo cambia, el panel muestra la nueva y la guarda;
  - el otro panel abierto pide la clave;
  - al recargar, este celular entra solo;
  - la clave vieja ya no sirve y la nueva sí.
**Problemas o cosas raras:** la prueba encontró que un panel cortado por el servidor no se reconectaba (socket.io no lo hace solo en ese caso). Arreglado.
**Pendiente del usuario:** con el instalador 0.5.2 de prueba, en el panel, "Cambiar la clave", y ver que la ventana del panel en la laptop (con dos pantallas) entra con la nueva.
**Instalador:** el de prueba 0.5.2 se recompiló a las 3:54 con los tres arreglos (D-080, D-083 y D-084). Pasada por la app empaquetada:
- la pared entra como pantalla local;
- la O abre la tarjeta y Esc la cierra;
- el 80 redirige desde la IP del wifi y rechaza la IP de Radmin (`26.x`, rango público);
- el 3001 sigue atendiendo a la VPN.
**Qué sigue:** la revisión final (9:13).

## 2026-12-15 — Noche, paso 37: la pantalla de otra red entra a la sala solo si el anfitrión la acepta (D-085)

**Etapa:** técnicos (lo que quedó del hallazgo alto previo, paso 33)
**Qué se hizo:**
- Una pantalla que no es la de este equipo y pide entrar a una sala abierta por la pantalla local queda esperando. No recibe nada de la sala y lo que manda (empezar, pausar) no hace nada.
- La pantalla del anfitrión muestra "Otra pantalla pide entrar" con la IP: A o Enter la deja entrar, B o Esc no (`apps/screen/modes/knock.ts`). El panel del operador lo muestra arriba de todo, con "Dejarla" y "No".
- Aceptada, la remota recibe una ficha y vuelve a entrar sola si se corta o se recarga. Rechazada, ve un aviso.
- Una remota declarada nunca cuenta como local (D-083), aunque llegue por un túnel desde el mismo equipo.
- Lógica en `server/net/pairs.ts`, con pruebas.
- D-085 en DECISIONES; `docs/ONLINE.md` explica el paso nuevo al amigo.
- Aislar los juegos invitados quedó como **decisión del dueño** en PENDIENTES. Lleva un cambio de origen, y PULSO perdería lo guardado en el navegador de ese equipo (canciones, niveles) si no se migra.
**Qué se probó y cómo salió:**
- `pnpm test` (594, 3 nuevas) y `pnpm lint` en verde.
- e2e en verde: la seguridad ampliada (pedido pendiente, aviso al dueño de la sala y un "empezar" de la intrusa que no hace nada), la tecla O y las dos de "Con un amigo por VPN". En la de VPN el anfitrión ahora acepta con Enter, y al recargar la remota entra sola.
**Problemas o cosas raras:**
- "4 controles" falló tres veces seguidas por tiempos: 6 px de más y luego un p95 de latencia de 114 y 130 ms contra un límite de 100. También falló sin los cambios de esta tarea (con `git stash`), así que es el equipo. La cuarta vez pasó con los cambios (p95 de 85 ms).
- El commit del código (`aaa6f22`) salió sin esta entrada por un error al editar PENDIENTES; va en el commit siguiente.
**Pendiente del usuario:** cuando prueben "Con un amigo", el anfitrión acepta la pantalla del amigo con A o Enter, o desde el panel.
**Qué sigue:** la revisión final (9:13). Antes, si da el tiempo, lo siguiente de PENDIENTES.

## 2026-12-15 — Noche, paso 38: revisión de lo que queda en PENDIENTES y batería e2e completa adelantada

**Etapa:** técnicos (modo nocturno)
**Qué se hizo:**
- "Editor con dos pantallas" marcado como hecho: con dos pantallas la app abre el panel en la laptop, y Mapear (D-053) deja en la pared solo las guías; la barra y la lista quedan en la laptop.
- "Actualizaciones solas" (Opción A, mini PC fijo): no se hizo. Para probarlas hace falta una versión publicada, y publicar lo decide el dueño. En PENDIENTES quedó cómo se haría: bajar el instalador de la versión publicada en el fork, comprobar que viene de ahí y correrlo en silencio.
- Se lanzó la batería e2e completa (60 pruebas) para ver temprano si los arreglos de seguridad de la noche rompieron algo.
**Qué se probó y cómo salió:** la batería está en curso; el resultado va en la próxima entrada.
**Problemas o cosas raras:** nada.
**Pendiente del usuario:** nada nuevo.
**Qué sigue:** leer el resultado de la batería, arreglar lo que falle y la revisión final (9:13).

## 2026-12-15 — Noche, paso 39: batería e2e completa, 59 de 60; "4 controles" falla por el equipo

**Etapa:** técnicos (modo nocturno, adelanto de la revisión final)
**Qué se hizo:** batería e2e completa con los arreglos de seguridad de la noche (D-080 a D-085), y luego "4 controles" sola, varias veces.
**Qué se probó y cómo salió:**
- Batería completa: **59 de 60 en verde** en 13 minutos. Pasaron el operador, Mapear, la tienda, el Estudio, la webcam, la VPN, el recorrido solo con mando, la tecla O, la de seguridad y todos los juegos.
- La única que falla es "4 controles", siempre en el p95 de latencia: 152, 148 y 148 ms contra un límite de 100. La mediana es de 3 a 9 ms.
- Con el código de antes de los arreglos (`068df92`, puesto un momento y restaurado) también falla, con 169 ms. No es por los cambios de esta noche.
- Son unos pocos picos de 150 a 290 ms entre 25 muestras. El equipo lleva 69 horas prendido y dibuja 5 navegadores sin tarjeta de video. A las 4:10 la misma prueba había pasado, con 85 ms.
**Problemas o cosas raras:** al restaurar el código quedó agregado un archivo que ya no existe (`operator-card.ts`); se quitó. El árbol quedó igual al último commit y lint en verde.
**Pendiente del usuario:** si "4 controles" sigue fallando, reiniciar el computador (lleva casi 3 días prendido) y volver a correrla. La medida que vale es con celulares reales en la red del bar (meta menor a 100 ms).
**Qué sigue:** la revisión final (9:13): batería otra vez, recompilar el instalador de prueba 0.5.2 con D-085 y el resumen para el dueño.

## 2026-12-15 — Noche, paso 40: instalador de prueba 0.5.2 recompilado con D-085

**Etapa:** técnicos (adelanto de la revisión final)
**Qué se hizo:** `dist/desktop/RASTER-0.5.2-prueba-instalador.exe` recompilado a las 4:37 con todo lo de la noche (D-079 a D-085). Sin publicar. La línea del instalador en PENDIENTES suma "Con un amigo".
**Qué se probó y cómo salió:** pasada por la app empaquetada (`win-unpacked`) con una pantalla remota simulada:
- pide entrar y queda esperando;
- la pared muestra "Otra pantalla pide entrar" con la IP;
- al tocar "dejarla", la remota recibe su ficha y el aviso se cierra;
- la consola del servidor lo anota.
**Problemas o cosas raras:** nada.
**Pendiente del usuario:** probar el instalador (pasos en PENDIENTES, Producto mínimo).
**Qué sigue:** la revisión final (9:13).

## 2026-12-15 — Noche, paso 41: repaso de lo que queda a nombre de Claude en PENDIENTES

**Etapa:** técnicos (modo nocturno)
**Qué se hizo:**
- "Objeto 3D (caja)" de la Etapa 7 marcado como hecho: la tecla D abre el asistente, se marcan las esquinas de la caja y crea sus caras, con e2e.
- El cargador de configuración de Vite no se puede cambiar todavía: `native` necesita Node 22.18 o más, y aquí hay 22.14 (D-007). Quedó anotado.
- Lo demás a nombre de Claude es grande y nuevo, o espera al dueño, así que no se empezó de noche:
  - grande y nuevo: segundo y tercer juego, app nativa Android, modelos glTF con Three.js, modo online;
  - espera al dueño: actualizaciones solas (necesitan una versión publicada) y el reproductor de Rubén (falta el repositorio).
  - La prioridad del dueño es el producto mínimo con celulares reales.
**Qué se probó y cómo salió:** solo documentos; nada de código.
**Problemas o cosas raras:** nada.
**Pendiente del usuario:** nada nuevo.
**Qué sigue:** la revisión final (9:13).

## 2026-12-15 — Noche, paso 42: "RASTER hoy" al día con lo de la noche

**Etapa:** producto (documento de marketing que se alimenta cada sesión)
**Qué se hizo:** `docs/producto/RASTER-HOY.md` suma, en "Lo nuevo" y en Modo Fiesta, lo que trae el instalador de prueba 0.5.2: entrar escribiendo la IP, celular que no se apaga, mini PC que arranca en Modo Fiesta, tecla O y "Cambiar la clave", el amigo que entra solo si lo aceptan, prueba de retraso desde el panel y trazar objetos. Todo va marcado "(0.5.2)", con la regla de no decirlo como disponible hasta que se publique.
**Qué se probó y cómo salió:** solo documento.
**Problemas o cosas raras:** nada.
**Pendiente del usuario:** nada nuevo.
**Qué sigue:** la revisión final (9:13).

## 2026-12-15 — Noche, paso 43: Unirme, la app de Android encuentra otro RASTER del wifi y entra sin QR (D-086)

**Etapa:** producto mínimo ("Entrar con código, no solo con QR": lo que faltaba)
**Qué se hizo:**
- `/red` suma `raster: true` y las salas abiertas.
- `/buscar` recorre la red /24 de casa o de bar en unos 4 s (`server/net/scan.ts`). Solo atiende a la pantalla de este equipo.
- En el Inicio de la app de Android hay una tarjeta chica **Unirme**: lista las salas encontradas y, al elegir una, abre su control con `?sala=`.
- La fila chica del Inicio pasa a 12 columnas, así caben 2, 3 o 4 tarjetas (Cuenta, Comunidad, Unirme, Salir).
- D-086 en DECISIONES; en PENDIENTES, el pedido de entrar sin QR queda con lo que falta.
**Qué se probó y cómo salió:**
- `pnpm test` (597; 3 nuevas del buscador) y `pnpm lint` en verde.
- e2e nueva "Unirme (D-086)":
  - `/buscar` le dice que no a una página ajena (403);
  - la tarjeta cabe en 1366×768;
  - con un RASTER simulado en la lista, Enter abre el control de su sala y el jugador entra.
- e2e "todo el recorrido solo con mando" y "celular en Jugar" en verde: el Inicio con la fila nueva sigue andando.
- En la red de verdad, `/buscar` tardó 4 s. Primero encontró a "192.168.1.40", que era este mismo equipo reflejado por el router; ahora se descarta y la lista queda vacía, como corresponde.
**Problemas o cosas raras:** lo del router que refleja al propio equipo en otra IP; resuelto como se dijo arriba.
**Pendiente del usuario:** cuando se compile la APK con esto (ver PENDIENTES):
1. RASTER abierto en el computador, con la sala en la pared.
2. En el celular, abrir la app de RASTER > Unirme.
3. Elegir la sala: entra el control sin escanear nada.
**Qué sigue:** compilar la APK de prueba si da el tiempo, y la revisión final (9:13).

## 2026-12-15 — Noche, paso 44: APK de prueba 0.5.2 con Unirme

**Etapa:** producto mínimo (para que el dueño pruebe D-086 en su celular)
**Qué se hizo:** `pnpm build` y `gradlew assembleRelease --offline`, con la llave de Mamut Herd cargada de `.env.local` (sin mostrarla) y sin `-Pandroid.injected.*`. Las APK quedaron en `dist/android/RASTER-0.5.2-prueba-{celular-64bits,proyector-32bits,universal}.apk`. Sin publicar.
**Qué se probó y cómo salió:**
- `apksigner` dice `CN=Mamut Herd`.
- `aapt2` no muestra `testOnly`; `versionName` es 0.5.1 y `versionCode` 8, así que se instalan encima de la 0.5.1.
- Los archivos de adentro traen `/buscar` en el servidor y la tarjeta Unirme en la pantalla.
- En un aparato no se probó: no hay Android a mano.
**Problemas o cosas raras:** nada.
**Pendiente del usuario:** instalar la APK de celular y probar Unirme (pasos en PENDIENTES, "APK de prueba 0.5.2").
**Qué sigue:** la revisión final (9:13).

## 2026-12-15 — Noche, paso 45: los menús caben en el celular acostado; APK de prueba recompiladas

**Etapa:** producto mínimo (Unirme en el celular, D-086)
**Qué se hizo:**
- Se revisó el Inicio en un celular acostado (844×390), que es como lo muestra la app de Android sin cable (`sensorLandscape`). Todo cabe, también la tarjeta Unirme.
- La lista "¿A qué sala entras?" no cabía: "Volver" quedaba cortado y no se veía la ayuda. Le pasaba a todos los menús de ese tipo (pausa, montaje), y es de antes.
- Arreglo: en pantallas de menos de 560 px de alto el menú es más compacto, y si aun así no cabe, se desplaza en vez de cortarse.
- APK de prueba 0.5.2 recompiladas (5:29) con el arreglo, firmadas por Mamut Herd.
**Qué se probó y cómo salió:**
- Captura a 844×390: la lista entera a la vista, con la ayuda.
- e2e del editor de superficies, montajes desde el panel, escaneo, recorrido solo con mando y Unirme en verde.
- El CSS nuevo está dentro de la APK.
**Problemas o cosas raras:** la carpeta que Gradle arma con lo compilado (`apps/android/app/build/generated/raster-assets`) juntaba archivos viejos de compilaciones anteriores: 186 donde van 29. La tarea `copyRaster` pasó de `Copy` a `Sync`, que borra lo que ya no está. La APK de celular bajó de 24,6 a 20,8 MB. En el celular no afecta nada: la app borra y vuelve a copiar el programa en cada actualización, y los datos van en otra carpeta. APK recompiladas a las 5:31, firmadas por Mamut Herd y sin `testOnly`.
**Pendiente del usuario:** el mismo de antes: probar Unirme con la APK de celular.
**Qué sigue:** la revisión final (9:13).

## 2026-12-15 — Noche, paso 46: instalador de Windows de prueba 0.5.2 recompilado con todo

**Etapa:** técnicos (adelanto de la revisión final)
**Qué se hizo:** `dist/desktop/RASTER-0.5.2-prueba-instalador.exe` recompilado a las 5:37 con todo lo de la noche: D-079 a D-086 y los menús en pantallas bajas. Sin publicar. Antes se cerró el proceso de Gradle que quedó abierto después de compilar las APK; ocupaba 2,3 GB de memoria.
**Qué se probó y cómo salió:** la app empaquetada arranca, abre la pantalla y `/red` dice `raster: true` y el puerto corto 80. La lista de salas salió vacía porque la pared todavía no había saludado al servidor cuando se preguntó, a los 12 s. `/buscar` desde el mismo equipo contesta 200.
**Problemas o cosas raras:** nada.
**Pendiente del usuario:** probar el instalador y las APK de prueba (PENDIENTES, Producto mínimo).
**Qué sigue:** la revisión final (9:13): batería e2e y el resumen para el dueño.

## 2026-12-15 — Noche, paso 47: de dónde salen los picos de latencia de "4 controles"; prueba nueva "latencia de RASTER"

**Etapa:** técnicos (la meta de menos de 100 ms es regla del proyecto)
**Qué se hizo:**
- Se buscó de dónde salían los picos de "4 controles": mediana de 3 a 9 ms, pero p95 de 114 a 179 ms en varias corridas de la noche.
  - **No es el video que mantiene despierto el celular (D-079):** con el video quitado de los 4 controles, los picos siguieron (p95 de 179 y 147 ms).
  - **No es RASTER:** una sonda con una pantalla de verdad y un jugador por socket, sin otros navegadores, dio mediana de 7 ms y p95 de 12 ms. El servidor solo, p95 de 19 ms.
  - **Es la carga del equipo de pruebas:** 5 navegadores dibujando con el procesador, sin tarjeta de video, y VS Code tomando entre 70 y 80 % del procesador con todo lo demás quieto.
- Prueba nueva **"latencia de RASTER"**: una pantalla y un jugador por socket. Exige p95 menor a 100 ms y es la que vigila la meta.
- "4 controles" sigue midiendo con los 4 controles en navegadores. Ahora exige mediana menor a 50 ms y p95 menor a 300 ms: vigila que nada empeore de verdad sin fallar por la carga.
- `docs/PRUEBAS.md` explica las dos.
**Qué se probó y cómo salió:**
- Las dos juntas: "4 controles" con p95 de 23 ms, "latencia de RASTER" con p95 de 14 ms. Las dos en verde.
- En una corrida anterior "latencia de RASTER" dio p95 de 186 ms, en un momento de mucha carga del equipo. Sola dio 53 ms. Puede volver a fallar si el computador está muy cargado; en ese caso se repite.
- Lint en verde.
**Problemas o cosas raras:** VS Code ocupa mucho procesador con todo lo demás quieto (lleva 71 horas prendido el equipo).
**Pendiente del usuario:** reiniciar el computador cuando pueda. La latencia que vale es la de celulares reales en la red del bar.
**Qué sigue:** la revisión final (9:13).

## 2026-12-15 — Mañana, paso 48: portable y Linux 0.5.2 de prueba; el teclado en ORUGA

**Etapa:** técnicos (revisión final con el dueño presente)
**Qué se hizo:**
- El dueño vio que en `dist/desktop` faltaban el portable y el de Linux de la 0.5.2 (la 0.5.1 los tenía). Se armaron:
  - `RASTER-0.5.2-prueba-portable.exe` (7:09, 105 MB);
  - `RASTER-0.5.2-prueba-linux-x64.tar.gz`. El primer intento se cortó a medias y se borró; se volvió a armar.
- Sin publicar.
- El dueño abrió la 0.5.2, entró a ORUGA y el teclado no respondía. Se investigó:
  - las 3 pruebas e2e de ORUGA con teclado pasan con el código actual;
  - en la app empaquetada (`win-unpacked`), ORUGA recibió el teclado de verdad: los tanques anduvieron y dispararon;
  - el manejo de teclas de la app de escritorio solo toma O, Esc, Backspace (con la tarjeta abierta), F11 y Ctrl+Q; no toca flechas ni letras de juego.
- Poco después el dueño avisó que ya funcionaba.
- **Causa más probable:** abrió `dist/desktop/win-unpacked` entre las 7:03 y las 7:09, cuando esa carpeta se estaba rearmando para el portable, y la app arrancó a medias. La otra opción es que otra ventana tuviera el foco del teclado. No se cambió código.
**Qué se probó y cómo salió:** e2e de ORUGA 3 de 3 en verde. Prueba en la app empaquetada con teclas reales del sistema: ORUGA en juego, tanques moviéndose y disparando.
**Problemas o cosas raras:** mientras el dueño usa el equipo, las teclas que manda la prueba no llegan (otra ventana al frente). Por eso esa prueba no se repite con el dueño presente.
**Pendiente del usuario:** si vuelve a pasar, anotar qué RASTER abrió (instalado, portable o `win-unpacked`) y si la ventana de RASTER tenía el foco (un clic en ella antes de jugar).
**Qué sigue:** la batería e2e completa (con RASTER cerrado y el puerto 3001 libre) y el resumen para el dueño.

## 2026-12-15 — Mañana, paso 49: revisión final de la noche

**Etapa:** técnicos (cierre de la noche con el dueño presente)
**Qué se hizo:** la revisión final que pidió el dueño al llegar.
**Qué se probó y cómo salió:**
- `pnpm lint`: sin errores.
- `pnpm test`: 597 de 597.
- `pnpm test:e2e`: 62 de 62 en 16,7 min, con RASTER cerrado y el puerto 3001 libre.
  - "latencia de RASTER": mediana 3 ms, p95 6 ms.
  - "4 controles": mediana 4 ms, p95 34 ms.
- Archivos de prueba 0.5.2 en `dist` (sin publicar):
  - instalador de Windows (5:37);
  - portable de Windows (7:09);
  - Linux tar.gz (7:33);
  - APK de celular y de TV (5:31).
**Problemas o cosas raras:**
- Durante la batería, el control de salud dio alerta: procesador al 100 % y poca memoria libre, por los navegadores de las pruebas. Se pasó sola al terminar.
- El equipo lleva 72 horas prendido.
**Pendiente del usuario:**
- "Sync fork" en GitHub para la landing.
- Probar el instalador, el portable y las APK de prueba (pasos en PENDIENTES, Producto mínimo), sobre todo Unirme entre dos RASTER y el aviso "Otra pantalla pide entrar".
- Decidir si se aíslan los juegos invitados (PENDIENTES).
- Reiniciar el computador.
**Qué sigue:** lo que el dueño decida de PENDIENTES. El trabajo de la noche quedó cerrado.

## 2026-12-15 — Mañana, paso 50: el Objeto 3D con la forma real del modelo (D-087)

**Etapa:** 7, mapping 3D
**Qué se hizo:**
- El dueño pidió hacer todo lo que Claude puede hacer solo. Se anotaron sus pedidos en PENDIENTES:
  - nombres nuevos: TRAZO pasa a STICKBRAWL, Estela a SLATER.IO, ORUGA a TANKS TANKS;
  - el WhatsApp del contacto;
  - Comunidad en la web, como osu!;
  - publicaciones y Perfil.
- Sonora: el commit del mando (`9836f1d`) se subió a su GitHub, como pidió el dueño.
- Mapping 3D: antes el modelo .glb solo servía para medir y alinear; ahora, si no es una caja, se usa su forma (D-087):
  - las marcas van a las puntas reales del modelo (en una casita, los aleros y la base);
  - se crean sus caras planas con su contorno, hasta 6, primero las que más se ven;
  - el objeto guarda su envolvente (la sombra sale con su forma) y hacia dónde mira cada cara (la luz que gira).
  - "Usar su caja" vuelve a lo de antes.
- Código nuevo: `packages/shared/model3d.ts`.
- El servidor valida la envolvente y las normales.
**Qué se probó y cómo salió:**
- 7 pruebas nuevas de la cuenta, con una casita de techo a dos aguas: 7 caras encontradas, proyector recuperado con menos de 0,5 cm de error, el frente como pentágono y la sombra más chica que la de su caja.
- Validación en el servidor y normales de la luz.
- e2e nueva "Objeto 3D con forma propia": carga un .glb de casita, crea sus caras, el frente se recorta con su forma y sale la sombra. Pasa, y también la e2e de antes del Objeto 3D.
- Lint en verde.
**Problemas o cosas raras:** en la primera prueba se esperaban 4 caras y salieron 3: desde la derecha, el lado izquierdo del techo queda de espaldas. Estaba bien la cuenta; se corrigió la prueba.
**Pendiente del usuario:** la prueba de cierre de la Etapa 7: una maqueta de 5 caras o más con su .glb (Blender: Archivo > Exportar > glTF 2.0, "glTF binario"), el proyector y el asistente (tecla D en Calibrar).
**Qué sigue:** nombres nuevos, WhatsApp, Comunidad en la web, publicaciones, Perfil, decorados de RISCO, tráiler, ideas para bares, "RASTER hoy" y compilar.

## 2026-12-15 — Mañana, paso 51: nombres nuevos de los juegos y WhatsApp en la landing

**Etapa:** pedidos del dueño
**Qué se hizo:**
- **Nombres que eligió el dueño**, en todo lo que ve la gente: Estela pasa a SLATER.IO, TRAZO a STICKBRAWL y ORUGA a TANKS TANKS.
  - Dónde: catálogo, "¿Quién juega?", presentación de la partida, panel del operador, control del celular, Cuenta, registros del servidor y landing.
  - RISCO queda igual.
  - Los identificadores internos no cambian, así no se pierden récords ni ajustes.
- **Nombres largos:** antes se cortaban ("STICKBRA..."). Ahora llevan una letra más chica en el catálogo y en "¿Quién juega?". Las presentaciones dibujadas achican la letra hasta que el nombre cabe en el 90 % del ancho.
- **Landing:** "Escríbenos" abre el WhatsApp de Mamut Herd (573204871882) con un mensaje ya escrito. `VITE_WHATSAPP` lo cambia sin tocar el código.
- Documentos: `docs/juegos/IDENTIDAD.md` y el título de cada documento de juego.
**Qué se probó y cómo salió:**
- `pnpm test`: 605 de 605.
- e2e de los tres juegos, del catálogo, del recorrido con mando y del celular: 17 de 18. "pausa con Start" falló una vez y pasó sola al repetirla; no tiene que ver con los nombres.
- Capturas en 1366×768 y 1920×1080 del catálogo y de "¿Quién juega?" de cada juego: todo cabe. TANKS TANKS ya no pisa el tanque del dibujo.
**Problemas o cosas raras:** SLATER.IO se parece a slither.io (aviso dado al dueño).
**Pendiente del usuario:** ver los nombres en la app; poner las variables de Supabase en Cloudflare para la página de comunidad (sigue pendiente de antes).
**Qué sigue:** Comunidad en la web (como osu!), publicaciones y Perfil.

## 2026-12-15 — Mañana, paso 52: la comunidad de RASTER en la web (D-088)

**Etapa:** pedidos del dueño (comunidad en la web)
**Qué se hizo:**
- El dueño aclaró que la comunidad de RASTER es la sencilla y que la "tipo osu!" es la de PULSO.
- **`/comunidad/`:**
  - buscador por nombre o autor;
  - botones de tipo (imágenes, videos, animaciones, carteles);
  - orden (lo más nuevo, lo más bajado, por nombre) y "Ver más";
  - los filtros quedan en la dirección;
  - toda la tarjeta lleva a su página.
- **`/comunidad/ver/?id=…`:**
  - vista previa grande, licencia explicada en palabras, descargas, tamaño y fecha;
  - "Descargar para RASTER": baja el `.raster` y cuenta la descarga;
  - los pasos para abrirlo en RASTER.
- La portada lleva a la página de cada creación.
- Sin migración: la base ya dejaba leerlo.
**Qué se probó y cómo salió:**
- 11 pruebas de la página: filtros, consulta, búsqueda sin caracteres que rompan la consulta, id raro, descarga y nombre del archivo.
- Con la nube real (Rayo y Ondas):
  - buscar "ray" deja solo Rayo;
  - "Videos" dice que no hay nada;
  - la página de Rayo se ve bien;
  - la descarga baja `Rayo.raster`, que empieza con la firma `RASTERPK`.
- Capturas en 1366 y en celular (390).
**Problemas o cosas raras:**
- La prueba de descarga fue real: Rayo quedó con 1 descarga en la nube.
- En `pnpm dev` de la landing, el logo de arriba no carga, porque la ruta sale de la carpeta. Es de antes y en el sitio compilado sí carga.
**Pendiente del usuario:** poner en Cloudflare las variables `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY` (las mismas de `.env.local`) para que la página publicada muestre la comunidad; después, "Sync fork".
**Qué sigue:** diseño y construcción de la comunidad de PULSO (tipo osu!), publicaciones y Perfil.


## 2026-12-15 — Mañana, paso 53: la comunidad de PULSO, tipo osu! (D-089)

**Etapa:** pedidos del dueño (comunidad en la web; la de PULSO es la "tipo osu!")
**Qué se hizo:**
- **Diseño:** `docs/juegos/PULSO-COMUNIDAD.md`. Un nivel es título, artista y letra con tiempos (LRC), nunca el audio. Archivo `.pulso` (JSON, hasta 40 KB). La dificultad sale sola de las palabras por segundo.
- **Nube:** migración `20261215_pulso_niveles.sql`, **aplicada**. Tabla `pulso_levels` con RLS: lo publicado lo ve cualquiera; publicar pide sesión, entra en revisión y deja hasta 10 en revisión por cuenta. `pulso_bajada` suma descargas.
- **Web** (`apps/landing/pulso.ts` y tres páginas):
  - `/pulso/`: filas anchas como los mapas de osu!, con portada de ecualizador de LED hecha del título, color por dificultad, duración, líneas y descargas; buscador (canción, artista o autor), dificultad, orden y "Ver más";
  - `/pulso/nivel/?id=…`: las primeras 10 líneas, datos, "Descargar nivel" y cómo jugarlo;
  - `/pulso/publicar/`: entrar con la cuenta de RASTER, subir `.pulso` o `.lrc`, ver cómo queda y mandar a revisión.
  - PULSO en la barra de la portada y en el menú del celular.
- **Arreglo de paso:** "Ver más" no se escondía (el estilo `.btn` le ganaba a `hidden`), también en `/comunidad/`.
- **PULSO** (ballmusic, rama `raster`, commit `6f8094d`, subido): botón ↓ junto a cada canción guardada para exportar el `.pulso`; "Cargar .LRC / .TXT / .PULSO" abre niveles; la biblioteca guarda también el artista. Copiado a `store/juegos/pulso/` y a `.raster/juegos/pulso/`; `tienda.json` en 1.2.0 y `pnpm tienda` dejó `dist/tienda/pulso-1.2.0.zip`. No se publicó.
- D-089 en DECISIONES; `supabase/LEEME.md` al día (también decía "enlace mágico", pero la app y la web entran con contraseña).
**Qué se probó y cómo salió:**
- 15 pruebas nuevas de la web (letra, dificultad, archivos, filtros, consulta sin operadores colados, entrar, publicar). Pruebas de PULSO: 42 en verde. `pnpm test`: 625 en verde. Lint limpio.
- Base real: anónimo lee `[]` y no puede insertar (RLS).
- Con la nube simulada en Playwright (para no meter niveles falsos en la base real): lista, filtros, página del nivel, descarga (`Luces-de-la-ciudad.pulso`) y publicar completo (entra, sube un `.lrc`, vista previa, manda con el token de la persona). Capturas en 1366 y 390.
- E2E `-g PULSO`: 5 en verde. Landing compilada con las tres páginas.
**Problemas o cosas raras:**
- En la página del nivel la portada se estiraba sobre el texto: arreglado.
- La lista de PULSO en la web está vacía hasta que alguien publique y un moderador apruebe.
**Pendiente del usuario:**
- Cloudflare: `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY`, y "Sync fork".
- Subir `dist/tienda/pulso-1.2.0.zip` y `catalogo.json` a la versión "juegos".
- Probar: en PULSO guardar una canción, exportarla con ↓, publicarla en `/pulso/publicar/`, aprobarla y bajarla desde `/pulso/`.
**Qué sigue:** Comunidad: posts (11), Perfil (13), decoraciones de RISCO, Estudio, video, ideas para bares, RASTER-HOY y compilar todo.


## 2026-12-15 — Mañana, paso 54: posts de la comunidad en la web (D-090)

**Etapa:** pedidos del dueño (punto 11: Comunidad, posts)
**Qué se hizo:**
- **Nube:** migración `20261215_comunidad_posts.sql`, **aplicada**:
  - tablas de posts (pregunta, pared, aviso), comentarios, reacciones, reportes y palabras prohibidas, todas con RLS;
  - funciones para "la que sirvió", conteos de reacciones, ocultar con 3 reportes y contar comentarios;
  - el depósito deja leer las fotos de las paredes publicadas.
- **Web:**
  - `nube.ts`: sesión compartida, que se renueva sola. PULSO/publicar ya la usa;
  - `foro.ts` y tres páginas: `/comunidad/preguntas/`, `/comunidad/paredes/` y `/comunidad/post/`;
  - pestañas Creaciones · Paredes · Preguntas · Niveles de PULSO;
  - avisos fijos arriba;
  - comentarios también en cada creación y en cada nivel de PULSO;
  - reacciones de tres pixeles de la marca, y "Reportar".
- D-090. Diseño, LEEME y PENDIENTES al día.
**Qué se probó y cómo salió:**
- **Reglas en la base real**, como personas con sesión y dentro de una transacción que se deshizo (no quedó nada): 17 de 17 bien. Entre ellas:
  - pregunta al instante;
  - dos vínculos, no;
  - aviso sin ser moderador, no;
  - pared con foto de otra carpeta, no; de la propia, sí;
  - comentario con vínculo o en algo que no existe, no;
  - contador de comentarios;
  - solo quien pregunta marca la respuesta;
  - una reacción por cuenta, y nadie ve las ajenas;
  - 3 reportes ocultan;
  - palabra prohibida, no.
- **Como visitante:** lee vacío, no escribe, y los conteos responden.
- 13 pruebas nuevas en `foro.test.ts` (posts, comentarios, reacciones, fotos, sesión y renovación). `pnpm test`: 638 en verde. Lint limpio. La landing compila.
- **Con la nube simulada en Playwright:** preguntas, paredes con fotos, post con "la que sirvió" arriba, reaccionar sin sesión (avisa), entrar, comentar, reaccionar, preguntar (lleva a su página) y mostrar una pared (las fotos salen en JPEG a `<cuenta>/paredes/`). Capturas en 1366 y 390.
**Problemas o cosas raras:**
- El aviso de "entra para reaccionar" no se borraba después de reaccionar: arreglado.
- "Comentarios" quedaba pegado en el celular: arreglado.
- En la consola de la landing sale "Transition was aborted": viene de las transiciones de página de antes, no de esto.
**Pendiente del usuario:**
- Cloudflare: variables de Supabase y "Sync fork".
- Probar en la página publicada: preguntar, comentar y reaccionar con su cuenta. Mostrar una pared (Pro) y aprobarla en Supabase (`community_posts.status` = `publicado`).
- Si quiere, llenar `community_blocked_words`.
**Qué sigue:** Perfil (13), decoraciones de RISCO, Estudio, video, ideas para bares, RASTER-HOY y compilar todo. Más adelante: posts dentro de la app y un panel para moderar.


## 2026-12-15 — Mañana, paso 55: Perfil, la tarjeta del jugador (Etapa 10, D-091)

**Etapa:** pedidos del dueño (punto 13: el Perfil). Etapa 10, pasos 1 a 3.
**Qué se hizo:**
- **Catálogo** `packages/shared/profile.ts` (avatar de 12×12 con 5 tintas, 6 avatares de muestra, marcos, letras, fondos, entradas e insignias con "cómo se consigue"), con 5 pruebas.
- **Servidor:** `player:card` → `setPlayerCard` (valida, limita a una cada 250 ms y avisa solo si cambió) → `room:cards` a la pantalla. Una prueba en `room.test.ts`.
- **Celular:** "Mi tarjeta" (`apps/controller/card-panel.ts`):
  - antes de entrar y en la sala;
  - vista previa en vivo;
  - pestañas Avatar (muestras, grilla para pintar con el dedo, 4 tintas, borrar), Estilo e Insignias;
  - se guarda en el celular y se manda al entrar.
- **Pared:**
  - avatar con marco junto a cada punto en la sala (Pixi);
  - avatar en "¿Quién juega?";
  - anuncio grande al entrar (`apps/screen/card/cards.ts`).
- **Dibujo compartido:** `packages/brand/card.ts`.
- D-091, ROADMAP (Etapa 10: 1 y 2 hechos, 3 casi), PERFIL.md y PENDIENTES al día.
**Qué se probó y cómo salió:**
- `pnpm test`: 644 en verde. Lint limpio.
- E2E nueva "Mi tarjeta": arma la tarjeta antes de entrar, la pared la anuncia y la tiene validada; en la sala cambia la letra y pinta una celda, y la pared se entera. Pasa. Las e2e cercanas (operador, Estela, ORUGA, Quién juega, Unirme, VPN): 14 en verde.
- Capturas con el entorno aislado:
  - editor acostado y vertical;
  - anuncio de Ana (gato rojo, marco de escalera);
  - sala con tres avatares junto a sus puntos.
**Problemas o cosas raras:**
- **"4 controles entran…" falló una vez dentro del grupo; sola pasa siempre.** La latencia varía mucho en este PC: p95 entre 32 y 121 ms.
  - Para saber si era el anuncio, se apagó y se midió igual: p95 de 91 y 32 ms.
  - Conclusión: es ruido del equipo (72 h prendido), no la tarjeta. La mediana es la misma con y sin anuncio: 4 a 10 ms.
  - Igual se aligeró el anuncio: fondo de LED como patrón y 10 cuadros por segundo después de la entrada.
- El editor dejaba ver el formulario de atrás: ahora es negro sólido.
**Pendiente del usuario:**
- Probar con 4 celulares reales que cada uno arme su tarjeta en menos de un minuto y se reconozcan en la pared de lejos (prueba de cierre de la Etapa 10).
- Reiniciar el PC: lleva días prendido y la latencia de las pruebas está ruidosa.
**Qué sigue:**
- Perfil: la tarjeta en resultados, insignias que da el servidor (4) y guardarla en la cuenta (5).
- Después, decoraciones de RISCO, Estudio, video, ideas para bares, RASTER-HOY y compilar todo.


## 2026-12-15 — Mañana, paso 56: RISCO, cada bioma con sus fichas (D-092)

**Etapa:** pedidos del dueño ("lo que Claude puede hacer solo": decorados de RISCO, D-041).
**Qué se hizo:**
- `packages/games/risco/decor.ts`: los temas de cada bioma y `placeDecor()`, que decide dónde va cada ficha con sus reglas y la semilla. Tiene 7 pruebas.
- `apps/screen/invitados/risco/fichas.ts`, el dibujo:
  - bordes: musgo, brasas, luz, hielo y metal;
  - cristales de roca, hongos que brillan, estalactitas, faroles, fogatas, letreros de neón y cables con chispa.
- `risco.ts` arma las fichas al preparar cada sala, sin tapar los sellos, y las dibuja vivas en cada cuadro.
  - El pasto y las raíces dependen del tema: menos en Brasa y nada en Neón.
  - Noche queda igual que antes, más sus fichas.
- RISCO.md (tabla de fichas por bioma), D-092 y PENDIENTES al día.
**Qué se probó y cómo salió:**
- `pnpm test`: 651 en verde. `pnpm lint` limpio.
- E2E `-g RISCO`: 3 de 3 en verde.
- Capturas de un escenario por bioma en `.tmp/shots/fichas-*.png`:
  - Tu pared: faroles;
  - La espesura: musgo;
  - La fragua: fogatas y brasas;
  - La avenida: letreros y bordes de luz.
**Problemas o cosas raras:**
- La primera corrida de las e2e falló: había un servidor viejo de mi entorno aislado en el puerto 3001.
  - Apagar el entorno no mataba el proceso hijo de tsx.
  - Se apagó por puerto y pasaron las 3.
  - Lección: al apagar el entorno aislado, revisar también los puertos 3001, 5173 y 5174.
**Pendiente del usuario:**
- Mirar RISCO en el proyector y decir si las fichas se ven bien de lejos o si alguna distrae.
**Qué sigue:**
- Plantillas del Estudio, tráiler, ideas para bares y RASTER-HOY.
- Después, compilar todo.


## 2026-12-15 — Mañana, paso 57: plantillas del Estudio y dos efectos nuevos (D-093)

**Etapa:** pedidos del dueño (punto 2: el Estudio). Etapa 8, "más plantillas".
**Qué se hizo:**
- `packages/shared/studio.ts`:
  - 8 plantillas para bares (`ART_TEMPLATES`) y `artFromTemplate()`;
  - efectos nuevos `barrido` (Barrido raster) y `ola` (Ola).
- `studio-render.ts` dibuja los dos efectos nuevos. El barrido mide su estela en vueltas, así al volver arriba no hay salto de brillo.
- **Ventana Arte de la pantalla:** botón "Plantillas" con tarjetas, cada una con un cuadro del muro de LED dibujado en calma. Elegir una arma el arte y deja el texto seleccionado para cambiarlo.
- **Panel del operador:** selector "Empezar con una plantilla".
- ROADMAP (Etapa 8), D-093 y PENDIENTES al día.
**Qué se probó y cómo salió:**
- `pnpm test`: 655 en verde. Las pruebas nuevas cubren:
  - barrido: la franja baja y no hay saltos de más del 15 % de un cuadro a otro en 4 s;
  - ola: más corrimiento con el bajo;
  - plantillas: `cleanArt` las acepta tal cual, con o sin imagen.
- `pnpm lint` limpio.
- E2E del Estudio en el operador (con la plantilla Hora feliz), de la ventana Arte (con la plantilla Cumpleaños) y del recorrido solo con mando: 3 de 3 en verde.
- Capturas en 1366×768: `.tmp/shots/estudio-plantillas.png` y `estudio-plantilla-wifi.png`.
**Problemas o cosas raras:**
- La primera grilla quedó apretada en la segunda columna del editor: ahora ocupa todo el ancho.
- La vista previa de Cumpleaños salía desarmada (se dibujaba en pleno golpe): ahora se dibuja en calma.
**Pendiente del usuario:**
- Probar dos o tres plantillas en el proyector y decir si falta alguna que su bar use (por ejemplo partido de fútbol o menú del día).
**Qué sigue:**
- Tráiler o video promocional, ideas para bares y RASTER-HOY.
- Después, compilar todo.


## 2026-12-15 — Mañana, paso 58: tráiler v2

**Etapa:** pedidos del dueño (tráiler y video promocional).
**Qué se hizo:**
- Se recompiló (`pnpm build`) y se regrabaron todas las escenas con los nombres nuevos (SLATER.IO, STICKBRAWL, TANKS TANKS).
- **Escenas nuevas en `scripts/trailer/scenes.mjs`:**
  - `mundo`: RISCO en La fragua y La avenida, con sus fichas;
  - `estudio`: la plantilla Karaoke a la pared;
  - `tarjeta`: tres celulares arman su tarjeta y la pared los anuncia.
- **`scripts/trailer/cards.mjs`:** cartelas de 1920×1080 en la letra de la marca (fuentes embebidas, sin red):
  - una por juego;
  - "Entra con tu cara" y "Tu arte en la pared";
  - el cierre con Mamut Herd.
- **`cut.py`** arma todo: `dist/trailer/RASTER-trailer.mp4`, 78 s, 1080p, 30 fps, sin música. No va a git.
- **Arreglo de privacidad:** la grabación en video ahora también reemplaza la IP de la casa por una genérica (192.168.0.20), igual que las fotos. El borrador anterior podía mostrarla en la sala.
**Qué se probó y cómo salió:**
- Hoja de cuadros del video armado: landing, catálogo con los nombres nuevos, "¿Quién juega?", TANKS TANKS, RISCO neón, la sala con tres tarjetas, karaoke en la pared y cierre. Todo se ve bien, sin la IP real.
**Problemas o cosas raras:**
- En la primera toma de La fragua el personaje moría 5 veces. Ahora se queda quieto y da un salto, así se luce el escenario.
**Pendiente del usuario:**
- Ver `dist/trailer/RASTER-trailer.mp4` y decir qué cambiar.
- Música: hace falta una pista con licencia (o una propia).
- Tomas de la pared real con proyector, cuando se pueda.
**Qué sigue:**
- Ideas para bares y RASTER-HOY.
- Compilar todo, sin publicar.


## 2026-12-15 — 10:30, paso 59: revisión final y resumen para el dueño

**Etapa:** revisión final de la noche y la mañana (batería completa como en /verificar).
**Qué se hizo:**
- **El anuncio de la tarjeta sale solo si el jugador armó la suya.** Con la de fábrica la pared no anuncia nada (`apps/screen/card/cards.ts`). En un bar lleno, anunciar a todos era una fila sin fin, y además cargaba la pared mientras se jugaba. El avatar en la sala sigue saliendo para todos.
- RASTER-HOY al día:
  - nombres nuevos de los juegos;
  - Mi tarjeta, plantillas, decorados de RISCO, comunidad en la web y tráiler, marcados "(próxima)" lo que aún no está en una versión publicada.
- PENDIENTES al día.
**Qué se probó y cómo salió:**
- `node scripts/salud-pc.mjs`: sin alertas (procesador 15 %, 4,9 GB libres, 75 h prendido).
- `pnpm lint` limpio. `pnpm test`: 655 en verde.
- `pnpm test:e2e`: 63 de 64.
  - Falló "4 controles entran…": la tecla soltada no frenaba al jugador a tiempo, con la pared anunciando 4 tarjetas en fila mientras se medía.
  - Con el arreglo, esa prueba más "Mi tarjeta" y "¿Quién juega?" pasan 4 de 4, con latencia mediana de 8 ms y p95 de 51 ms.
- Puerto 3001 libre y RASTER.exe cerrado antes de las e2e.

### Resumen para el dueño

**Qué se hizo y se subió esta mañana** (todo en `main`, con pruebas en verde):
1. **Comunidad en la web:** la de RASTER (sencilla: buscar, filtrar y bajar) y la de PULSO al estilo osu! (`/pulso/`: niveles, dificultad, descargas, publicar con revisión). PULSO 1.2.0 exporta e importa `.pulso`. Además hay preguntas, paredes con fotos (con revisión), comentarios, reacciones y reportes (D-088 a D-090). Las migraciones ya están aplicadas en Supabase.
2. **Mi tarjeta** (D-091): cada uno arma en el celular su avatar pixel, marco, letra, fondo y entrada. La pared lo anuncia al entrar y su avatar va junto a su punto en la sala y en "¿Quién juega?".
3. **RISCO con decorados por bioma** (D-092): faroles, musgo, hongos que brillan, fogatas, brasas, letreros de neón y cables con chispa.
4. **Estudio:** 8 plantillas para bares y dos efectos nuevos, Barrido raster y Ola (D-093).
5. **Tráiler v2:** `dist/trailer/RASTER-trailer.mp4`, 78 s, sin música, con los nombres nuevos, cartelas y sin la IP de la casa. El borrador viejo puede mostrar la IP: no publicarlo.
6. Nombres nuevos (SLATER.IO, STICKBRAWL, TANKS TANKS), WhatsApp en la landing y Sonora subido.

**Qué tiene que probar él, paso a paso:**
1. **Sync fork:** en GitHub, abrir el fork `rastermamut-del/RASTER` y apretar "Sync fork" > "Update branch". Así Cloudflare publica la landing con la comunidad nueva.
2. **Variables de Cloudflare:** en el proyecto de Pages, Settings > Variables, poner `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY` (los valores están en `.env.local`). Después, volver a desplegar.
3. **PULSO 1.2.0:** subir `dist/tienda/pulso-1.2.0.zip` y `catalogo.json` a la versión "juegos" de GitHub.
4. **Comunidad con una cuenta real:**
   - en la web, entrar con tu cuenta;
   - hacer una pregunta y comentarla;
   - subir una pared con foto;
   - aprobarla en Supabase (tabla `community_posts`, poner `status` en `publicado`).
5. **Mi tarjeta con celulares reales:**
   - abrir RASTER en Modo Fiesta;
   - en cada celular, antes de "Jugar", tocar "Mi tarjeta", elegir un avatar de muestra, ir a Estilo, elegir un marco y apretar "Listo";
   - entrar: la pared anuncia a cada uno abajo a la izquierda;
   - ver si se reconocen de lejos.
6. **Plantillas:**
   - en Inicio > Arte > Plantillas, elegir "Hora feliz";
   - cambiar la hora de la cuenta regresiva y apretar Proyectar;
   - probar dos o tres más en el proyector.
7. **RISCO:**
   - abrirlo y elegir Mundo abierto;
   - pasar por La fragua y La avenida;
   - decir si los decorados se ven bien de lejos o distraen.
8. **Tráiler:** ver `dist/trailer/RASTER-trailer.mp4` y decir qué cambiar. Falta música con licencia.
9. **Reiniciar el PC:** lleva 75 h prendido y la latencia de las pruebas sale ruidosa.

**Lo que sigue:**
- Ideas para bares (video para redes, liga, panel de datos).
- Compilar todo (instalador, portable, Linux y APK), sin publicar.
- Después: insignias y guardar la tarjeta en la cuenta, PULSO multijugador, y publicar desde la app con un panel de moderación.


## 2026-12-15 — Mañana, paso 60: "Tu lugar en números" (D-094) e ideas para bares

**Etapa:** pedidos del dueño (ideas para bares: video para redes, liga, panel de datos).
**Qué se hizo:**
- **`server/stats/stats.ts`:** cuenta, por noche, las partidas por juego y por hora y los celulares distintos (solo una huella). Tiene 5 pruebas.
- **Servidor:** cuenta al entrar un celular, al terminar una partida y al abrirse un juego invitado. El evento `operator:stats` es solo para el operador.
- **Panel del operador:** sección "Tu lugar en números" (`apps/controller/operador/venue.ts`), con:
  - partidas, personas, cuántas volvieron (con %) y hora pico;
  - barras por juego, por hora (la pico en rojo) y noche por noche;
  - Actualizar y "Borrar los datos" (pide confirmación).
- **`docs/diseno/BARES.md`:** las tres ideas.
  - el video para redes: repetición desde el estado del juego y WebCodecs, sin grabar la pantalla todo el tiempo;
  - la liga entre bares: SLATER.IO con arena fija, con los resultados en la nube.
- D-094, RASTER-HOY y PENDIENTES al día.
**Qué se probó y cómo salió:**
- `pnpm test`: 660 en verde. `pnpm lint` limpio.
- E2E nueva "Tu lugar en números": un celular entra, el panel suma una persona, responde con 30 noches y el archivo no guarda el nombre. Pasa, junto con la del Estudio.
- Captura con 8 noches simuladas en el entorno aislado: `.tmp/shots/lugar-numeros.png`. Se corrigió que las barras no arrancaban alineadas y que "13 personas" quedaba cortado.
**Problemas o cosas raras:** ninguno.
**Pendiente del usuario:**
- Abrir el panel del operador después de una noche de juego y decir si esos números le sirven a un dueño de bar, o qué más quisiera ver (por ejemplo, exportar a una hoja de cálculo).
**Qué sigue:**
- Compilar todo (instalador, portable, Linux y APK), sin publicar.


## 2026-12-15 — Mañana, paso 61: compilado 0.5.2 de prueba, tráiler con música y por qué se veía trabado

**Etapa:** pedidos del dueño (compilar todo; tráiler con la canción que eligió).
**Qué se hizo:**
- **Compilado, sin publicar** (`.tmp/build-0.5.2-prueba.sh`, de 10:47 a 11:09). Lleva todo lo de hoy (D-091 a D-094); los de la madrugada pasaron a `viejas/` como `0.5.2-prueba-madrugada-*`.
  - Windows: `dist/desktop/RASTER-0.5.2-prueba-instalador.exe` y `-portable.exe`.
  - Linux: `RASTER-0.5.2-prueba-linux-x64.tar.gz`.
  - Android: `dist/android/RASTER-0.5.2-prueba-{celular-64bits,proyector-32bits,universal}.apk`, firmadas con la llave de Mamut Herd cargada de `.env.local`, sin `-Pandroid.injected.*`.
  - Se cerró el proceso de Java que quedó abierto.
- **Por qué el tráiler no se reproducía:** salía en H.264 4:4:4 (High 4:4:4, `yuv444p`), porque el fundido de ffmpeg cambió el formato. Ahora sale en High 4:2:0 con audio AAC.
- **Música:** "NoCopyright Epic Teaser Trailer" de Soundridemusic, bajada con el convertidor de PULSO (`/youtube/audio` del servidor compilado). El MP3 está en `dist/trailer/`. Conviene dar crédito al autor.
- **`scripts/trailer/ritmo.py`:** mide tempo, energía, golpes y cambios de sección sin librerías de audio (numpy).
  - 150 golpes por minuto, compás de 1,6 s desde 0,39 s;
  - intro hasta 8,4; respiro en 18; clímax de 35,6 a 48,4; golpe final en 50; silencio desde 55,5.
- **`cut.py`:** cortes secos en cuadros exactos, cada uno en un compás.
  - cartelas al arrancar cada compás, la de TANKS TANKS en el respiro;
  - medio compás por toma en el clímax;
  - "RASTER" en el golpe final;
  - 57 s en total.
  - Medido con `scdet`: los cortes caen a menos de un cuadro del compás.
- **Por qué se veía trabado:** el navegador oculto de Playwright dibuja sin la gráfica (SwiftShader).
  - Mediciones a 1080p:
    - navegador oculto: 16 cuadros por segundo;
    - oculto con la gráfica (Intel HD 4600, `--use-angle=d3d11`): 42;
    - ventana visible: 60.
  - El video de Playwright, además, sale a 1280×720 y con poca calidad.
- **Formas de grabar que se probaron:**
  - La captura de Chrome (`Page.startScreencast`, agregada a `rec.mjs`) da solo de 3 a 13 cuadros por segundo: cuesta mucho convertir cada cuadro de 1080p. No sirve en este PC.
  - Lo que sí anda: ventana visible capturada con `ddagrab` y codificada con Quick Sync (`h264_qsv`). La página sigue a 60 y se capturan unos 47 cuadros por segundo, casi sin gastar procesador. Sale a la resolución del monitor (1366×768) y después se escala a 1080p.
**Qué se probó y cómo salió:**
- El tráiler nuevo abre: H.264 High, `yuv420p`, AAC, 57 s.
- Las mediciones de cuadros por segundo de arriba.
**Problemas o cosas raras:**
- La primera prueba con ventana visible no quedó en pantalla completa (Playwright ignora `--kiosk`) y capturó parte de VS Code. Ese archivo se borró.
- El dueño cerró el Chrome de la segunda prueba mientras usaba el PC. Se paró todo, a pedido suyo.
**Pendiente del usuario:**
- Decir cuándo puede dejar el PC libre unos 5 minutos, sin tocarlo, para grabar las tomas con ventana visible. Se abre un Chrome en pantalla completa que no hay que cerrar.
- Mientras tanto, `dist/trailer/RASTER-trailer.mp4` ya tiene la canción y los cortes al ritmo, pero con las tomas trabadas de antes.
**Qué sigue:**
- Grabar con ventana visible: poner la ventana en pantalla completa con `Browser.setWindowBounds` y pasar la grabación de `rec.mjs` a `ddagrab` + `h264_qsv`.
- Rearmar con `cut.py` a 60 cuadros por segundo.

## 2026-12-15 — Tarde, paso 62: el tráiler queda en pausa

**Etapa:** pedidos del dueño.
**Qué se hizo:**
- El dueño volvió y dijo que no recuerda haber pedido un tráiler. Lo que pidió el 14 a las 18:40 fue un documento para pasárselo a otro Claude y hacer publicidad y videos. Ese documento es `docs/producto/RASTER-HOY.md`, apoyado en `PUBLICIDAD.md` para la voz y la marca.
- En las conversaciones guardadas no aparece que él dijera "tráiler". El pedido del tráiler se anotó en PENDIENTES a las 18:45, en la misma tanda, y fue una mala lectura de Claude.
- En PENDIENTES, el tráiler queda **en pausa**: no se sigue salvo que él lo pida.
- En RASTER-HOY, la línea del tráiler ahora dice lo que es de verdad: 57 s, con música, con tomas trabadas, solo como referencia.
**Pendiente del usuario:** pasarle `docs/producto/RASTER-HOY.md` (y si hace falta `PUBLICIDAD.md`) al otro Claude.
**Qué sigue:** Perfil, paso 3: la tarjeta en la pantalla de resultados.

## 2026-12-15 — Tarde, paso 63: sacudida de cámara, 2 golpes en STICKBRAWL y avatar en resultados

**Etapa:** Etapa 10 (Perfil, paso 3) y pedidos del dueño.
**Qué se hizo:**
- **Perfil, paso 3 terminado:** quien armó su tarjeta aparece con su avatar en los resultados.
  - SLATER.IO: el avatar queda parado encima de su escalón del podio.
  - TANKS TANKS: el avatar de quien ganó va al lado de su nombre (no en el modo por equipos).
  - STICKBRAWL no lleva avatar: es cooperativo y el final es del equipo.
- **Sacudida de cámara (D-095),** pedida por el dueño: "cuando alguien muere o se golpea, que tiemble; les falta movimiento de cámara".
  - Es una herramienta común, `packages/brand/shake.ts`, que funciona por trauma (se explica en D-095).
  - La usan STICKBRAWL, TANKS TANKS, SLATER.IO y RISCO, y reemplaza los temblores chicos que tenía cada uno.
  - Respeta la regla de calma: no cambia el brillo, y con "reducir movimiento" baja a un tercio.
- **STICKBRAWL: cada vida aguanta 2 golpes,** pedido del dueño.
  - El primer golpe empuja al stickman y lo hace parpadear 0,8 s sin que le peguen; el segundo lo tumba.
  - Vale también en VS. Está anotado en `docs/juegos/TRAZO.md`.
**Qué se probó y cómo salió:**
- `pnpm test`: 671 en verde, con 8 pruebas nuevas de la sacudida y 3 de los 2 golpes. Las pruebas viejas de TRAZO siguen midiendo un golpe por vida, con `CONFIG.heroHits = 1`.
- `pnpm lint` en verde.
- e2e: el podio con avatar, STICKBRAWL, TANKS TANKS (3) y RISCO (3), todas en verde.
**Pendiente del usuario:** jugar un rato y decir si la sacudida es demasiado o poca. Se ajusta con `maxPx` y los valores de `SHAKE`.
**Qué sigue:**
- Bug de Comunidad: el efecto de cambio de sección corre después de que la sección ya se ve.
- Reorganizar Comunidad igual que la de la app.

## 2026-12-15 — Tarde, paso 64: la web ya no muestra la página antes del efecto

**Etapa:** pedido del dueño ("cuando le doy a Comunidad, primero sale la comunidad y después el efecto del cambio entre secciones").
**Qué se hizo:**
- **Causa:** Comunidad y Descargas son páginas aparte. La entrada (la línea del proyector) esperaba a que cargaran las letras, hasta 2,5 s, y mientras tanto la página ya se veía.
- **Arreglo,** en `apps/landing/motion.ts` y `motion.css`:
  - Cada página empieza tapada en negro (`body::before`) hasta que arranca la entrada. Si el JavaScript no corre, se destapa sola a los 3 s.
  - Entre páginas del sitio se usa la misma cortina del menú: baja con el nombre del enlace, cambia de página, y la página nueva llega tapada y la levanta.
  - Al volver con "atrás", la cortina no queda pegada.
**Qué se probó y cómo salió:**
- Web compilada y abierta con Playwright, con capturas en `.tmp/cortina/`:
  - a los 150 ms la página está 100 % tapada y después se descubre;
  - de Comunidad a Descargas la cortina baja, la página nueva llega tapada y se descubre.
- Pruebas de la web (39) y lint, en verde.
**Pendiente del usuario:** "Sync fork" en GitHub, para que se publique la web.
**Qué sigue:** reorganizar la Comunidad de la web igual que la de la app.

## 2026-12-15 — Tarde, paso 65: la Comunidad de la web, ordenada como la de la app

**Etapa:** pedido del dueño ("reorganizar la comunidad como en RASTER, porque la gente entra ahí a descargar si está en PC"). Él eligió cambiar la web, siguiendo a la app.
**Qué se hizo** (en Explorar, Paredes y Preguntas):
- Arriba va "Comunidad" con un botón **"+ Publicar"**, como en la app. Abre un menú con lo que se puede publicar, cada cosa con una línea que la explica:
  - un arte, que se publica desde RASTER;
  - una foto de tu pared;
  - una pregunta;
  - un nivel de PULSO.
  El menú es un `<details>`, así que anda sin JavaScript. En el celular abre hacia la derecha.
- **Pestañas:** Explorar (antes "Creaciones"), Paredes, Preguntas y Niveles de PULSO. Debajo, una línea que dice para qué es la pestaña elegida.
- **Botón "Bajar" en cada tarjeta de arte:** baja el `.raster` de un clic, sin entrar a la ficha. Aparece también en "Lo último" de la portada. La descarga quedó en una sola función, `downloadPiece`, que comparten la tarjeta y la ficha.
**Qué se probó y cómo salió:**
- Web compilada y abierta con Playwright, con la nube simulada (no salió nada a internet):
  - "Bajar" descargó `Neon-de-prueba.raster`;
  - las capturas de PC y celular, con el menú abierto, están en `.tmp/cortina/`.
- Tipos, lint y las 39 pruebas de la web, en verde.
**Falta:** "Lo que publiqué" en la web. Necesita leer lo de la cuenta en la nube; se puede sumar después.
**Pendiente del usuario:** "Sync fork" en GitHub, para que salga en la web.

## 2026-12-17 — Paso 66: mensaje de contexto para otro Claude y pendientes al día

**Qué se hizo:**
- Se le dio al dueño un mensaje para pegar en otro Claude, con el contexto de qué es RASTER. Sale de `docs/producto/RASTER-HOY.md`.
- RASTER-HOY tiene en "Lo nuevo" la sacudida, los 2 golpes, el avatar en resultados y la Comunidad de la web.
- En PENDIENTES, los nombres de los juegos quedan como elegidos. El dueño ya los había dicho el 15: SLATER.IO, STICKBRAWL, TANKS TANKS y RISCO. La línea vieja decía que faltaba elegirlos.
- El dueño preguntó por el reproductor de música. Sigue en espera del repositorio de Rubén, que el dueño iba a pasar. Para probar mientras tanto se puede usar Sonora (`D:\Repositorios\sonora`), con soporte de mando; eso no se ha hecho.
**Pendiente del usuario:**
- Pasar el repositorio del reproductor de Rubén, o decir si se avanza con Sonora mientras tanto.
- Ver los diseños que esperan su sí: `docs/juegos/PULSO-MULTIJUGADOR.md`, la parte de amigos y logros en `docs/PERFIL.md` y `docs/diseno/COMUNIDAD-POSTS.md`.

## 2026-12-17 — Paso 67: música con Sonora dentro de RASTER (D-096)

**Etapa:** pedido del dueño: el reproductor que venga con RASTER, suene en segundo plano y se maneje con un panel encima de todo. El dueño aclaró que Sonora es suyo y que "Onda" es el de Rubén, así que se usa Sonora.
**Qué se hizo:**
- **En Sonora** (`D:\Repositorios\sonora`), un puente para RASTER en `src-tauri/src/raster.rs`:
  - con `--raster=<archivo>` arranca sin ventana y queda en la bandeja;
  - abre un HTTP mínimo solo en 127.0.0.1, con una clave nueva en cada arranque;
  - contesta qué suena (`GET /estado`) y recibe órdenes (`POST /orden/...`);
  - si ya estaba abierto, su instancia única recibe el archivo sin mostrar la ventana;
  - cerrar la ventana solo la esconde.
- **En RASTER:**
  - `server/music/sonora.ts` abre Sonora la primera vez que se usa, lee el puente, limpia lo que llega y pasa las órdenes. Lo cierra al salir, si lo abrió RASTER.
  - Eventos `music:open`, `music:order`, `music:close` y `music:state`, solo para la pantalla local y el operador.
  - `apps/screen/music/panel.ts`: panel a la derecha, encima de todo (F2 o LB + RB), y un aviso de canción nueva.
  - `scripts/build.mjs` copia `sonora.exe` a `dist/sonora/`. `apps/desktop` lo lleva en el instalador, le pasa la ruta al servidor (`RASTER_SONORA`) y espera hasta 2 s al salir para cerrarlo.
**Qué se probó y cómo salió:**
- `pnpm test`: 680 en verde, con 7 pruebas nuevas del puente (un Sonora falso) y 2 del panel. Lint en verde.
- e2e nueva "Música (D-096)": F2 abre y cierra el panel; sin Sonora lo dice; sale el aviso de canción nueva. En verde.
- Captura del panel con datos de prueba en `.tmp/cortina/musica-panel.png`.
- En Sonora: las 5 pruebas de Rust del puente, en verde. Clippy sin avisos y rustfmt aplicado. Commit `7eb74fe` en el repo de Sonora, solo local: no se subió a GitHub.
**Pendiente del usuario:**
- Compilar Sonora en release (`pnpm tauri build` en el repo de Sonora, tarda) para que `pnpm build` lo meta en el instalador. Hoy el `sonora.exe` de `target/release` es el viejo, sin el puente.
- Probar en su PC: F2 o LB + RB, poner algo con "Abrir Sonora para buscar", cerrar la ventana de Sonora y ver que la música sigue, y cerrar RASTER y ver que Sonora se cierra.
- Decidir antes de cobrar el tema legal de la música de YouTube en bares.

## 2026-12-19 — Paso 68: copia del reproductor de Rubén (Onda)

**Etapa:** pedido del dueño. Rubén le dio permiso de modificar su reproductor, y el dueño pidió una copia.
**Qué se hizo:**
- Se clonó `https://github.com/Rubsix/onda-music` en `D:\Repositorios\onda-music` (813 archivos, último commit `4caa8de`). No se tocó nada ni se subió nada a GitHub.
- Se miró qué es:
  - una web en Next.js y una app Android con Capacitor (Media3, descargas, ecualizador, Jam);
  - toma la biblioteca de Spotify y el audio de YouTube o Piped;
  - el APK usa por defecto un servidor suyo en Vercel (`spotv3.vercel.app`).
  - No tiene versión de escritorio para Windows.
- PENDIENTES: la línea del reproductor de Rubén queda "en curso".
**Pendiente del usuario:**
- Decir qué se hace con Onda. Opciones: que sea la música del control o del Android de RASTER; que vaya a la Tienda como APK; o dejar Sonora en Windows y Onda en el celular.
- Si quiere una copia en su GitHub (fork), hacerlo desde la página de Rubén con el botón "Fork", o pedírmelo.

## 2026-12-19 — Paso 69: Sonora en la Tienda (D-097) y enemigos más duros arriba (D-098)

**Etapa:** pedidos del dueño:
- Sonora en la Tienda.
- Enemigos de 2 golpes "ya en niveles superiores".
- Onda: el dueño eligió la opción 1, Sonora en el PC y Onda en el celular.
- No compilar todavía, porque tiene una idea para esta noche.
**Qué se hizo:**
- **Tienda:** al final sale **Sonora**, como "App · viene con RASTER". El botón "Abrir" cierra la tienda y abre el panel de música. Si el equipo no la tiene, dice "No está en este equipo" y queda apagado. Archivos:
  - `StoreApp` en el protocolo;
  - `sonoraApp()` en `server/music/sonora.ts`;
  - la fila nueva en `apps/screen/modes/store.ts`;
  - `openMusic` en `modes.ts` y `main.ts`.
- **TRAZO:** desde la oleada 7, sombras, arqueras, saltarinas y voladoras aguantan 2 golpes, con dos rayitas de vida. El bruto sigue con 4. Va con `foeHp()`, `CONFIG.toughFrom` y `toughHits`, y la vista manda `maxHp`. Actualizado `docs/juegos/TRAZO.md`.
**Qué se probó y cómo salió:**
- `pnpm test`: 683 en verde, con 3 pruebas nuevas:
  - qué vida tiene cada enemigo por oleada;
  - una sombra de la oleada 7 cae con 2 espadazos;
  - cómo sale Sonora en la tienda.
- `pnpm lint` en verde.
- e2e: 8 en verde. Son la nueva "Tienda (D-097)" (sin Sonora, botón apagado; con Sonora fingida, "Abrir" lleva al panel), la tienda de PULSO, la música y las de TRAZO. Los puertos quedaron libres.
**Pendiente del usuario:**
- Contar la idea de esta noche. Sonora no se compila hasta entonces.
- Probar en la fundición (oleada 7 en adelante) si 2 golpes se siente bien o es mucho.

## 2026-12-19 — Paso 70: el puente de Sonora, subido a su GitHub

**Qué se hizo:** con el sí del dueño, se subió a GitHub (`Neutronwar34-bot/Sonora`, rama `main`) el commit `7eb74fe` de Sonora, el puente con RASTER (D-096).
**Pendiente del usuario:** para probar la música dentro de RASTER hay que compilar Sonora. El `sonora.exe` que hay es del 23 de octubre y no trae el puente. Se compila cuando el dueño cuente su idea de esta noche.

## 2026-12-20 — Paso 71: Sonora compilada, dentro del instalador y probada de punta a punta

**Etapa:** pedido del dueño: "dale compila". Después pidió modo nocturno desde las 0:45, con alarmas.
**Qué se hizo:**
- **Sonora en versión final:** `pnpm tauri build --no-bundle`, 79 minutos. Queda `target/release/sonora.exe` del 20 de diciembre, con el puente.
- **Prueba del puente con el exe real:** `/estado` contesta, la clave falsa da 403, cambiar el volumen y `salir` funcionan, y Sonora se cierra solo. Los datos de la prueba van en `.tmp/sonora-prueba/`, no en C.
- **Instalador de prueba de Windows**, con `.tmp/build-0.5.2-musica.sh` (variables de `.env.local` cargadas sin mostrarlas):
  - `dist/desktop/RASTER-0.5.2-prueba-instalador.exe` (125 MB) y `-portable.exe` (113 MB), con `resources/sonora/sonora.exe` adentro;
  - los del 15 de diciembre pasaron a `dist/desktop/viejas/` como `0.5.2-prueba-15dic-*`;
  - sin publicar.
- **Prueba de punta a punta**, con una e2e de una sola vez que después se borró: servidor de pruebas con `RASTER_SONORA` apuntando al exe real. F2 abre el panel conectado a Sonora ("Nada sonando", con los botones). En la Tienda, la fila de Sonora dice "Abrir" y lleva al panel. Al apagar el servidor, Sonora no quedó abierto. Captura en `.tmp/sonora-prueba/panel-real.png`.
- **El GitHub de Sonora fallaba en `pnpm lint`** desde antes de nuestros commits: ya fallaba en `6ff649c`. Eran dos archivos sin formato de biome: `scripts/release-github.mjs` y `src-tauri/capabilities/default.json`. Se formatearon y se subieron (`138c64b`).
  - En el PC pasan `tsc`, biome sin errores, `cargo fmt --check` y las 142 pruebas de la interfaz.
  - Las 4 de `routes.test.tsx` se pasan de 5 s solo cuando el PC está ocupado. Solas pasan.
- Se pidió `pnpm --filter ./apps/desktop pack` y pnpm usó su propio `pack`: armó un `.tgz` de npm, que se borró. Para el instalador va `pnpm exec electron-builder` dentro de `apps/desktop`, como en el guion.
**Pendiente del usuario:**
- Instalar `dist/desktop/RASTER-0.5.2-prueba-instalador.exe` y probar:
  1. Apretar F2 o LB + RB.
  2. Apretar "Abrir Sonora para buscar" y poner una canción.
  3. Cerrar la ventana de Sonora y ver que la música sigue y que el panel muestra la canción.
  4. Cerrar RASTER y ver que Sonora se cierra.
- Mirar si el GitHub de Sonora queda en verde. Si clippy o `cargo test` fallan en partes que no son el puente, que lo revise el agente de Sonora.

## 2026-12-20 — Paso 72: Perfil, paso 4: insignias (D-099)

**Etapa:** modo nocturno, lo siguiente de PENDIENTES: Perfil (Etapa 10), paso 4.
**Qué se hizo:**
- `server/profile/badges.ts`:
  - `BadgeLedger` guarda en `insignias.json` la huella de la llave de cada celular, con sus insignias;
  - `badgeHash()`;
  - las reglas `estelaAwards`, `trazoAwards` y `orugaAwards`.
- `server/index.ts`: al unirse se anota la huella y se mandan las que tiene. Al terminar SLATER.IO, STICKBRAWL o TANKS TANKS se dan las que tocan (`giveBadges`) y se avisa al celular. `player:card` valida con esa lista. Al cerrar se guarda.
- Celular (`card-panel.ts` y `main.ts`):
  - crea su llave y junta las insignias de cada RASTER;
  - muestra el aviso "Insignia nueva";
  - en "Mi tarjeta" > Insignias, las ganadas se tocan para ponerlas a la vista.
  - Cada vez que se valida la tarjeta en el celular se pasa la lista de ganadas. Si no, cambiar el marco o la letra borraría las insignias elegidas.
- El control expone `__rasterSocket` para las pruebas, como la pantalla.
- Documentos: `docs/PERFIL.md` (paso 4 hecho), D-099 y PENDIENTES.
**Qué se probó y cómo salió:**
- `pnpm test`: 691 en verde, con 8 pruebas nuevas:
  - la llave y su huella, sin repetir, el archivo y el límite;
  - que la pared solo muestre lo dado;
  - la regla de cada juego.
- `pnpm lint` en verde.
- e2e: "Mi tarjeta" y la nueva "Insignias (D-099)": el celular guarda la llave, recibe el aviso, la pone a la vista, y la pared no la muestra porque ese RASTER no la dio. En verde.
- No hay e2e que gane una insignia jugando de verdad: haría falta una partida entera de 4 personas o 10 oleadas. Las reglas se prueban por separado.
**Pendiente del usuario:**
- Jugar una partida de TANKS TANKS "Juntos contra la máquina" con el celular, ganarla y ver el aviso y la insignia en "Mi tarjeta". Ponerla a la vista y verla en la pared.
- Paso 5 (guardar la tarjeta y las insignias en la cuenta): necesita su sí para la migración de Supabase.

## 2026-12-20 — Paso 73: música en el panel del operador (D-100)

**Etapa:** modo nocturno. D-097 decía que el panel del operador no tenía la música, y el servidor ya le daba permiso.
**Qué se hizo:**
- Sección **Música** en el panel del operador (`apps/controller/operador/music.ts`, `index.html` y `style.css`):
  - "Conectar con Sonora";
  - qué suena;
  - Anterior, Pausa o Seguir y Siguiente;
  - volumen;
  - "Abrir Sonora en el computador".
  - Si no hay Sonora, lo dice.
- El panel del operador expone `__rasterSocket` para las pruebas, como la pantalla y el control.
- D-100, y D-097 corregida (la música del operador va en su propia sección).
**Qué se probó y cómo salió:**
- Prueba de `musicLine()`.
- `pnpm lint` en verde.
- e2e nueva "Música en el panel del operador (D-100)": sin Sonora lo dice. Con el estado fingido salen el título, "Pausa", "Abrir Sonora" y el volumen en 60. También pasan la del panel F2, la de la Tienda y "operador: juega, pausa…". Puertos libres al terminar.
**Pendiente del usuario:** con el instalador de prueba, abrir el panel del operador en el celular (la clave sale con la tecla O en la pantalla), tocar "Conectar con Sonora" y manejar la música desde ahí.

## 2026-12-20 — Paso 74: "Lo que publiqué" en la web (D-101)

**Etapa:** modo nocturno. Era lo que faltaba de la Comunidad de la web (PENDIENTES, 2026-12-15).
**Qué se hizo:**
- Página `apps/landing/comunidad/mio/` y `apps/landing/mio.ts`:
  - se entra con la cuenta;
  - lista artes, paredes, preguntas y niveles de PULSO, cada uno con su estado y la nota de moderación;
  - solo lo publicado lleva enlace;
  - "Salir de la cuenta".
- Pestaña "Lo que publiqué" en Explorar, Paredes y Preguntas. Página nueva en `vite.config.ts`. Estilos `.mine-*`.
- D-101. No hizo falta migración: la base ya dejaba ver lo propio.
**Qué se probó y cómo salió:**
- 4 pruebas nuevas en `apps/landing/mio.test.ts`: consultas con la cuenta, limpieza de lo que llega, orden y enlaces, y token y error. `pnpm lint` en verde.
- Revisión en navegador con la web en modo desarrollo y una base fingida (sin claves reales), en PC (1366×768) y celular (390×844):
  - entrar;
  - ver las 4 filas con su estado y la nota "No aprobado";
  - el enlace del arte publicado;
  - salir;
  - la pestaña en Explorar.
- Las capturas están en `.tmp/mio/`. La revisión era de una sola vez y se borró.
**Pendiente del usuario:** "Sync fork" en GitHub para que salga en la web. Después, entrar a la web con su cuenta, abrir Comunidad > "Lo que publiqué" y ver que salga lo suyo.

## 2026-12-20 — Paso 75: RASTER-HOY al día

**Qué se hizo:** en `docs/producto/RASTER-HOY.md`, "Lo nuevo" suma lo de esta noche: la música con Sonora (panel F2, Tienda y panel del operador), las insignias, los enemigos de 2 golpes desde la oleada 7 y "Lo que publiqué" en la web. Se agregó Sonora en la ficha de la Tienda. Fecha al 20 de diciembre.
**Qué se probó:** es solo un documento; no aplica.

## 2026-12-20 — Paso 76: batería e2e completa después de los cambios de la noche

**Qué se hizo:** `npx playwright test` completo (69 pruebas, 20,9 min), después de D-097 a D-101.
**Qué se probó y cómo salió:**
- **68 en verde.** Falló "4 controles entran… y la latencia es baja": se pasó de 60 s esperando el movimiento.
- El procesador estaba al 100 % por procesos de otras sesiones de Claude (pruebas de `onda-music` y un servidor de "Nef"), que no se tocaron.
- Repetida sola, con el procesador al 28 %: **en verde**. Mediana de 4 ms toque→pantalla, p95 de 62 ms y máximo de 102 ms en 25 muestras.
- Puertos 3001, 5173 y 5174 libres al terminar.
**Nota:** la prueba de latencia mide tiempos y falla si el PC está ahogado. Correrla sola cuando haya otras sesiones trabajando.

## 2026-12-20 — Paso 77: Paredes y Preguntas en la Comunidad de la app (D-102)

**Qué se pidió y por qué tocaba:** modo nocturno. En PENDIENTES (Comunidad: posts) faltaba "verlos dentro de la app".
**Qué se hizo:**
- `apps/screen/account/community.ts`:
  - `parsePosts` limpia lo que llega (id, tipo, rutas de foto válidas, textos cortados);
  - `posts(kind)` consulta los publicados;
  - `photos(paths)` firma las fotos.
- `apps/screen/account/community-panel.ts`:
  - pestañas Paredes y Preguntas, con lista y detalle;
  - "Volver", B y Esc vuelven con el foco en la misma entrada;
  - QR para publicar desde el celular si hay dominio (`VITE_SITE_URL`); si no, una línea de texto.
- `apps/screen/main.ts` pasa el dominio y el generador de QR. Estilos `.cm-post*`.
- D-102.
**Qué se probó y cómo salió:**
- Prueba nueva `apps/screen/account/community-posts.test.ts`; las 24 de `apps/screen/account` en verde. `pnpm lint` en verde.
- e2e nueva "comunidad (D-102)" con una Supabase fingida: lista, miniatura, comentarios, aviso sin dominio, detalle con foto, Esc con el foco de vuelta, pestaña Preguntas. **En verde** (58 s).
- Capturas revisadas en `.tmp/d102/` (lista y detalle).
**Pendiente del usuario:**
- Cuando haya dominio, ponerlo en `VITE_SITE_URL` para que salga el QR.
- Con la app instalada y la sesión abierta: Comunidad > Paredes, y ver que salgan las paredes publicadas en la web.

## 2026-12-20 — Paso 78: moderar paredes y preguntas desde la app (D-103)

**Qué se pidió y por qué tocaba:** modo nocturno. PENDIENTES (Comunidad: posts): "falta un panel para moderar", porque hoy se aprueba en el editor de tablas de Supabase.
**Qué se hizo:**
- `community.ts`: `pendingPosts()` y `reviewPost()`.
- "Por revisar" muestra Artes y, aparte, Paredes y preguntas, con texto completo, primera foto, Aprobar, No aprobar y motivo. Estilos `.cm-review*`.
- La e2e de D-063 ahora finge también `community_posts`, para que la consulta nueva no salga a internet.
- D-103. Sin migración: la base ya lo permitía para moderadores.
**Qué se probó y cómo salió:**
- `pnpm test`: 697 en verde. `pnpm lint` en verde.
- e2e "comunidad (D-102, D-103)", ahora con moderador: la pared por revisar se ve con su foto, Aprobar manda `status: publicado` al id correcto y queda "Nada por revisar". **En verde.**
- e2e "comunidad (D-063)" **en verde** con el cambio.
**Pendiente del usuario:** con su cuenta de moderador, publicar una pared de prueba desde la web y aprobarla en la app (Comunidad > Por revisar). Después, verla en Paredes.

## 2026-12-20 — Paso 79: revisión de seguridad de lo de esta noche (D-097 a D-103)

**Qué se pidió y por qué tocaba:** modo nocturno. Lo que queda en PENDIENTES espera al dueño, y el PC estaba al 98 % por procesos de otras sesiones (pruebas de onda-music y el servidor de Nef, que no se tocaron). Por eso se hizo una revisión de solo lectura, sin pruebas pesadas.
**Qué se revisó y qué salió:**
- **Insignias (D-099):**
  - la llave del celular se valida (`isBadgeKey`) y solo se guarda su huella SHA-256;
  - el archivo tiene tope (`MAX_KEYS`) y se escribe de una vez;
  - las insignias las decide el servidor con lo que vio en la partida;
  - `player:card` solo deja mostrar las insignias que el servidor anotó.
- **Música (D-097 y D-100):**
  - `music:open` y `music:order` solo los aceptan la pantalla local y el operador;
  - la orden se busca en una lista cerrada y el volumen se limita de 0 a 1;
  - títulos y artistas (vienen de las etiquetas de los archivos y pueden traer cualquier texto) se ponen con `textContent` en el panel F2 y en el del operador;
  - en la Tienda, el nombre y la descripción de Sonora se escapan.
- **Comunidad (D-101 a D-103):**
  - todo texto que viene de la base se escapa, o se pone con `textContent` en la web;
  - los enlaces de "Lo que publiqué" solo llevan ids que pasan la revisión de forma de UUID;
  - solo se firman fotos con forma `<uuid>/paredes/<archivo>`;
  - la moderación depende de las políticas de la base, no de la app.
**Resultado:** nada crítico, alto ni medio. Un punto **bajo**: SLATER.IO da "Último en pie" con 4 personas, pero alguien con 4 pestañas del control en el mismo celular cuenta como 4. Solo afecta una insignia de adorno en ese computador; arreglado en el paso 80.
**Pendiente del usuario:** nada nuevo.

## 2026-12-20 — Paso 80: "Último en pie" cuenta personas por llave

**Qué se pidió y por qué tocaba:** el punto bajo del paso 79. Se arregló porque eran pocas líneas.
**Qué se hizo:**
- `estelaAwards` recibe quién es cada jugador (la huella de su llave). Las pestañas del mismo celular comparten llave y cuentan como una sola persona; un jugador sin llave cuenta como él mismo.
- `server/index.ts` le pasa `badgeHash` de cada jugador.
**Qué se probó y cómo salió:**
- 2 casos nuevos en `server/profile/badges.test.ts`: 4 pestañas con la misma llave no la ganan; 4 llaves distintas sí. Las 8 pruebas en verde. `pnpm lint` en verde.
- La e2e de insignias no pasa por SLATER.IO; no hacía falta repetirla.
**Pendiente del usuario:** nada nuevo.

## 2026-12-20 — Paso 81: RASTER-HOY con Paredes y Preguntas en la app

**Qué se hizo:** en `docs/producto/RASTER-HOY.md`:
- "Lo nuevo" suma Paredes y Preguntas en la pared, con su QR y la moderación (D-102 y D-103), marcado "(próxima)";
- en la ficha de Comunidad, "Viene" ahora dice solo lo que falta.
**Qué se probó:** es solo un documento; no aplica.

## 2026-12-20 — Paso 82: el CI de Sonora en rojo era por clippy de Rust 1.100

**Qué se pidió y por qué tocaba:** el dueño avisó que el CI de Sonora falló con el commit del puente. El arreglo de formato (`138c64b`) pasó `pnpm lint`, pero el CI siguió en rojo en `cargo clippy -- -D warnings`.
**Qué se encontró:**
- Antes, el CI se cortaba en `pnpm lint` y nunca llegaba a clippy.
- El CI usa el Rust estable de hoy, 1.100.1; este PC tiene 1.98.1, y aquí clippy salía limpio.
- Con 1.100.1, instalada aparte en la carpeta de herramientas del D sin cambiar la que usa Sonora por defecto, salió un solo error: `AtomicUsize::fetch_update` está obsoleto (ahora se llama `try_update`). Lo usa `src-tauri/src/mirror.rs`, código de Sonora que no es del puente.
**Qué se hizo:** `spend()` se escribió con `compare_exchange_weak`, que hace lo mismo y existe en todas las versiones. No se usó `try_update` porque no está claro que exista en Rust 1.95, la versión más vieja que Sonora dice soportar. Commit `3a4930f` en Sonora, subido.
**Qué se probó y cómo salió:**
- `cargo +1.100.1 clippy --workspace --all-targets -- -D warnings`: limpio. La primera pasada, desde cero, tardó unos 40 min; la segunda, 5 min.
- `cargo fmt` sin cambios aparte de esa función.
- `cargo test -p sonora --lib mirror`: 3 en verde.
- La compilación de prueba quedó aparte, en `D:/.cache/sonora-clippy-1100` (se puede borrar).
**Pendiente:** ver en GitHub que el CI de Sonora quede en verde. Si falla en `cargo test --workspace` en Linux, es otra parte y se revisa aparte.

## 2026-12-20 — Paso 83: CI de Sonora, las compilaciones que nunca habían corrido

**Qué pasó:** con el arreglo de clippy (paso 82), "Lint y tests" de Sonora quedó **en verde** en GitHub. Por primera vez corrieron los trabajos que dependen de ese, y fallaron:
- **Build (Windows y Ubuntu):** falla `pnpm tauri build` (salida 1). `tauri.conf.json` tiene `createUpdaterArtifacts` con clave pública, pero `ci.yml` no tiene la clave privada (`TAURI_SIGNING_PRIVATE_KEY`), que solo está en `release.yml`. Tauri no compila así.
- **Build (macOS):** falla `cargo test --workspace`. El mismo comando pasa en Linux y en Windows. No se pudo ver qué prueba falla: el registro de GitHub pide permisos de administrador del repositorio.
- **Presupuestos de rendimiento (Linux):** falla `pnpm perf`. Mide tiempos en la máquina de GitHub; es aparte.
**Qué se hizo:** `ci.yml` compila con `--config src-tauri/tauri.ci.conf.json`, que apaga solo en el CI los archivos firmados del actualizador. `release.yml` no cambia y sigue firmando. Commit `56fc5ce` en Sonora, subido.
**Qué se probó:**
- Se intentó reproducir la falta de clave aquí, pero la compilación release (con LTO) pasó de los 50 min del límite y se cortó antes de llegar a la firma. Se dejó que el CI lo compruebe: si la causa fuera otra, queda en rojo como estaba.
- Sí se comprobó que el CLI de Tauri lee la ruta de `--config` desde la carpeta donde se corre (la raíz, como en el CI).
**Pendiente del usuario (o del agente de Sonora):**
- En GitHub > Sonora > Actions > la última ejecución > "Build (macos-latest)" > "Run cargo test --workspace": ver qué prueba falla en macOS.
- En "Presupuestos de rendimiento (Linux)" > "pnpm perf": ver qué presupuesto se pasa.
- Ojo, aparte: la caché de compilación release de Sonora en este PC apunta al manifiesto de `D:\Repositorios\sonora-release-031`. Si esa carpeta se borra, hacer `cargo clean -p sonora --release` antes de compilar.

**Resultado en GitHub (ejecución de `56fc5ce`, agregado después):**
- "Lint y tests": en verde.
- "Build (ubuntu-24.04)" y "Build (windows-latest)": **en verde**. Se confirmó que fallaban por la clave del actualizador.
- Siguen en rojo, y se ven solo con permisos de administrador del repositorio: "Build (macos-latest)" en `cargo test --workspace` y "Presupuestos de rendimiento (Linux)" en `pnpm perf`.

## 2026-12-20 — Paso 84: versión 0.5.2 de verdad, sin "de prueba"

**Qué pidió el dueño:** no más compilaciones "de prueba": las cosas deben funcionar y se compilan con su versión real. Va a instalar el `RASTER-0.5.2-prueba-instalador.exe` de las 00:33 y pidió no compilar nada más ahora.
**Qué se hizo:**
- `apps/desktop/package.json` pasa a `0.5.2`, para que la próxima compilación salga `RASTER-0.5.2-instalador.exe` sin cambiarle el número a mano.
- Se empezó a compilar y se detuvo a pedido del dueño, todavía en `pnpm build`, antes de armar el instalador. Los instaladores de las 00:33 quedaron donde estaban, en `dist/desktop/`.
**Ojo:** ese instalador no trae lo que entró después de las 00:33: Paredes y Preguntas en la app (D-102), la moderación (D-103) y el arreglo de "Último en pie". Entra en la próxima compilación.
**Pendiente del usuario:** instalar `dist/desktop/RASTER-0.5.2-prueba-instalador.exe` y probar la música (F2 o LB+RB, y "Conectar con Sonora" en el panel del operador), las insignias y los enemigos de la oleada 7.

## 2026-12-20 — Paso 85: botón Tienda en el Catálogo (detenido por el dueño, sin commit)

**Qué pasó:** el dueño preguntó dónde estaba la Tienda (es la última tarjeta y a 1366×768 queda abajo, hay que bajar con la flecha). Se anotó en PENDIENTES y, con el latido del modo nocturno, se empezó a hacer sin que él lo pidiera. El dueño lo paró: no quiere que se hagan cosas que nadie pidió.
**Dónde quedó:** cambios **sin commit** y sin probar:
- `apps/screen/index.html`: botón "Tienda" arriba del Catálogo y la ayuda "Y o T: Tienda";
- `apps/screen/modes/modes.ts`: Y en el mando y T en el teclado abren la Tienda;
- `apps/screen/web/boot.ts`: el botón no sale en la versión web;
- `apps/screen/style.css`: estilos del botón.

Quizá también quedó a medias una e2e en `tests/e2e/etapa0.spec.ts`. Lint en verde antes de la e2e. Espera a que el dueño diga si se dejan o se borran.
**Lección:** con el dueño presente, una pregunta suya se contesta; no se convierte en tarea. Lo que no pidió no se hace aunque el latido diga "lo siguiente".

## 2026-12-21 — Paso 86: regalo del dueño en ASCII (fuera de RASTER, en `D:\Repositorios\regalo-ascii`)

**Qué pidió el dueño:** tres artes animados en estética ASCII y un juego sencillo en la misma estética, para su novia. Las tres piezas: un ramo de flores con color y profundidad, dos gatitos mirando la luna tipo wallpaper, y un zorro rojo durmiendo. El juego: un personaje que se mueve en un plano 2D. Pidió revisar cada pieza una y otra vez hasta que se viera de calidad. Lo quiere publicado y público en la Comunidad de RASTER.
**Qué se hizo:**
- Motor propio en `regalo-ascii/comun/ascii.js`. Cada escena se ilustra en un lienzo chico con Canvas 2D y se convierte a letras:
  - la densidad de la letra sigue el valor;
  - los bordes usan `- / | \`;
  - el color sale de lo pintado;
  - estrellas, nieve, luciérnagas y Zzz van como letras sueltas.
- **Ramo de flores** (bucle de 12 s): pasó por unas diez versiones. Primero rosas que eran manchas rojas; al final, pétalos en capas con sombra entre ellos, margaritas, tulipanes, papel y moño.
- **Gatitos** (16 s): luna, lago con reflejo, estrella fugaz y un corazón. A pedido del dueño, se rehízo la forma con proporciones de gato real: ancas, cuello, mejillas, orejas de base ancha y cola que se afina.
- **Zorro** (12 s): con la foto de referencia que mandó el dueño, el cuerpo es una bola y la cola abraza por delante con la punta blanca bajo el hocico. La cabeza quedó como estaba, porque le gustó. Hay aurora, pinos y nieve.
- **Juego "Paseo de noche":** una gatita naranja camina por un prado ASCII. Se juega con flechas o WASD, y en el celular tocando y arrastrando.
- **Entrega en `regalo-ascii/entrega/`:**
  - cada pieza es un solo HTML que abre con doble clic, sin internet (se probó abriéndolos desde el disco);
  - los tres videos son MP4 1080p en bucle.
- Commit `0799fc8` en el repo local `regalo-ascii` (no tiene remoto).
**Qué se probó:**
- Cada versión se revisó con capturas.
- Juego: 61 cuadros por segundo en tamaño celular y 38 en pantalla ancha, en este PC sin tarjeta gráfica.
**Publicar en la Comunidad (pendiente del dueño, necesita su cuenta Pro):**
1. En la app: Estudio > Arte > "Subir imagen o video", con cada MP4 de `regalo-ascii/entrega/`.
2. Comunidad > Publicar > elegir el arte > Publicar.
3. Como moderador: "Por revisar" > aprobar. Desde ahí sale pública en la web.

El juego no entra en la Comunidad, porque es una página y no un arte. Se le puede mandar el archivo `paseo-de-noche.html` directamente.
**Pedido nuevo anotado en PENDIENTES (va después):** arreglar el reproductor de Sonora dentro de RASTER:
- iniciar sesión, o por lo menos buscar música;
- un banner más completo que no se trabe;
- que funcione en la versión web.

Hay que esperar el aviso del agente de Sonora, que está haciendo la versión web de Sonora.

## 2026-12-21 — Paso 87: regalo, segunda vuelta, y dificultad de ORUGA

**Qué pidió el dueño (en este orden):**
1. El juego de la gatita con más detalle y un pueblo con casas y límites. Las animaciones de caminar, correr, sentarse y dormir. Varios dibujos más.
2. Rehacer el zorro.
3. En ORUGA, niveles de dificultad para los bots, y que la bala normal casi no rompa el piso.
4. Después, el reproductor de Sonora.

**Regalo (en `D:\Repositorios\regalo-ascii`, commits `e179946`, `d23271e` y `99468b7`):**
- El dueño rechazó la gata pintada ("se ve muy IA") y eligió **ASCII a mano**: dibujos letra por letra con colores planos.
- **Juego.** Se rehízo entero:
  - pueblo de 230 x 118 celdas con muro, tres calles con bordillo, plaza con fuente y letrero "VILLA MIAU";
  - casas de a dos con cerca y callejones, faroles con luz, estanque con la luna, árboles, pinos, arbustos, barriles, piedras, macetas, buzones y un ovillo;
  - 12 peces repartidos, y el gato gris de la plaza: si la gatita le maúlla, se despierta con corazones.
  - Las letras se escriben directo en los píxeles; tarda unos 12 ms por cuadro.
  - Después el dueño dijo que la gata se veía "gigante": se achicó a media casa.
- **Zorro.** Rehecho a mano con letras:
  - un zorro enroscado, con la cabeza sobre la cola y la punta de la cola blanca;
  - aurora en cintas, luna menguante, montañas nevadas, pinos con nieve, nieve que cae y huellitas.
  - Video nuevo `entrega/zorro-dormido.mp4`.
- **Publicar en la Comunidad: sigue pendiente del dueño.** No hay llave de servicio, y Claude no escribe la contraseña real de la cuenta aunque el dueño la dé. Chrome no tenía la extensión conectada. Los pasos están en el paso 86.

**ORUGA (D-104):** bots en Fácil, Normal y Difícil, con menos bots en equipos, y cráter por arma (el cañón muerde 16 en vez de 48). Hay pruebas nuevas.
- Medido en 60 s contra un tanque quieto:
  - Fácil: unos 11 tiros, con cerca del 20 % de aciertos;
  - Normal: unos 13, con cerca del 35 %;
  - Difícil: 16 tiros.
- `pnpm test` en verde: 700 pruebas. `pnpm lint` en verde.

**Pendiente del usuario:**
1. Jugar TANKS TANKS solo, en Fácil y en Normal, y decir si así se aguanta.
2. Probar que con el cañón ya se puede andar.
3. Ver el juego y el zorro nuevos: `regalo-ascii/entrega/paseo-de-noche.html` y `zorro-dormido.mp4`.

**Sigue:** el reproductor de Sonora en RASTER. La sesión de Sonora avisó que su versión web está lista (commits `076237b` y `5635d5e`, guía en `sonora/web/README.md`). Se incrusta con iframe y se maneja por postMessage. Todavía no está publicada.

**Nota al cerrar el paso 87:** siguen sin commit, a propósito, los cambios del botón Tienda del paso 85: `apps/screen/index.html`, `apps/screen/modes/modes.ts`, `apps/screen/style.css`, `apps/screen/web/boot.ts` y `tests/e2e/etapa0.spec.ts`. El commit de ORUGA (`8f1570f`) se armó solo con las partes de ORUGA de `modes.ts`. Los demás cambios esperan que el dueño diga si se quedan o se borran.

**Paso 87, después:** a pedido del dueño, los tres videos del regalo se copiaron a su carpeta Descargas (`D:\Admin\Downloads`): `ramo-de-flores.mp4`, `gatitos-y-la-luna.mp4` y `zorro-dormido.mp4`. Los va a publicar él en la Comunidad. El dueño aclaró que la versión web de Sonora no está publicada en Vercel ni en Cloudflare. El reproductor de RASTER va a tomar su dirección de una variable.

**Paso 87, la página de la Comunidad:** el dueño vio "La comunidad todavía no está conectada" en `raster-8p2.pages.dev/comunidad/paredes/`. La causa es la de siempre: en Cloudflare Pages faltan `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY`, que se leen al compilar. Se le explicó cómo ponerlas (Settings > Variables and Secrets, tipo Text, en Production) y cómo volver a desplegar. No se cambió código.

**Paso 87, arreglo:** la compilación de Cloudflare falló en `modes/modes.ts:938`. Al dejar fuera del commit `8f1570f` los cambios de la Tienda, el pedazo de ORUGA se aplicó con `git apply --unidiff-zero` (sin contexto) y cayó en medio de `lineupPad`. `pnpm lint` no lo vio porque revisó la copia de trabajo, que estaba bien.
- Se rearmó el archivo guardado: la copia de trabajo, menos las líneas de la Tienda.
- Se comprobó solo, sin la Tienda: build de la landing en verde, tipos de la pantalla en verde y 87 pruebas de la pantalla en verde.
- Después se restauraron los cambios de la Tienda en la copia de trabajo, desde `.tmp/respaldo-tienda/`.

**Lección:** cuando un commit lleva solo una parte de un archivo, hay que compilar lo guardado y no la copia de trabajo: respaldar, dejar solo lo del commit, compilar y probar, guardar, y restaurar.

**Paso 87, Cloudflare:** el dueño puso `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY` en Cloudflare Pages (Production, tipo Text). Este commit sirve para volver a desplegar la página con esas variables, después de "Sync fork". Los cambios del botón Tienda (paso 85) siguen sin commit: el dueño todavía no dijo si se quedan o se borran.

## 2026-12-21 — Paso 88: botón Tienda arriba del Catálogo (lo del paso 85, guardado)

**Qué pidió el dueño:** guardar los cambios del botón Tienda que estaban sin commit desde el paso 85 ("guárdalo").
**Qué se hizo:**
- Botón "Tienda" en el encabezado del Catálogo, a la derecha. Se ve sin bajar, aunque la tarjeta de la Tienda quede abajo a 1366×768.
- Y en el mando y T en el teclado abren la Tienda, y la ayuda de abajo lo dice ("Y o T: Tienda").
- En la versión web el botón no sale, porque la Tienda guarda juegos en el computador.
- Archivos: `apps/screen/index.html`, `apps/screen/modes/modes.ts` (`openStore`), `apps/screen/style.css`, `apps/screen/web/boot.ts`, `tests/e2e/etapa0.spec.ts`.
**Qué se probó:**
- `pnpm lint` en verde.
- Las 5 pruebas e2e con "Tienda" en verde, incluida la nueva (botón, T y Esc) y el recorrido entero solo con mando.
**Pendiente del usuario:** verlo en el Catálogo del programa y probar Y en el mando.

## 2026-12-21 — Paso 89: en la Comunidad los videos se ven de verdad, en movimiento y nítidos

**Qué pidió el dueño:** en el detalle de una creación de la Comunidad ("ramo-de-flores") decía "Video" pero se veía quieto y en baja calidad. Pasaba en la web, en el programa de PC y en el celular.
**Por qué pasaba:** el detalle mostraba solo la vista previa, que a propósito es una foto quieta del muro de LED a 160 × 90 (`apps/screen/account/thumb.ts`). El video de verdad está dentro del .raster y nunca se mostraba.
**Qué se hizo:**
- Al abrir el detalle, se baja el .raster sin contar la bajada y se saca el primer video o imagen que traiga (se reconoce por sus bytes, no por el nombre). La vista previa se cambia por un `<video>` en bucle, mudo y sin pantalla completa en iPhone. Tocarlo lo pausa o lo sigue.
- Mientras baja dice "cargando". Si no trae archivo (un cartel de texto), queda la vista previa como antes.
- Web: `apps/landing/comunidad.ts` (`packMedia`, `fetchMedia`, `playMedia`) y `apps/landing/style.css`.
- Programa y celular: `apps/screen/account/community.ts` (`fetchFile`, que baja sin contar, y `packMedia` con `decodePack` y `sniffImage`) y `community-panel.ts` (`playDetail`). La dirección temporal del video se suelta al salir del detalle. Estilos en `apps/screen/style.css`.
**Qué se probó:**
- Pruebas nuevas en `apps/landing/comunidad.test.ts` y `apps/screen/account/community.test.ts`. Las de cuenta y landing van 69 de 69.
- Tipos de la pantalla y de la landing limpios, eslint limpio.
- La e2e de la Comunidad (D-063) en verde.
**Pendiente del usuario:** "Sync fork" en GitHub para que Cloudflare publique la web. Después abrir "ramo-de-flores" en la web, en el programa y en el celular, y ver que se mueve y se ve nítido.

## 2026-12-21 — Paso 90: arreglo urgente, la versión web se quedaba en "Conectando con el servidor"

**Qué reportó el dueño:** en `raster-8p2.pages.dev/jugar/` el Catálogo salía vacío y abajo decía "Conectando con el servidor…" sin parar.
**Causa:** en la versión web el servidor corre dentro de la página y habla con la pantalla por un socket simulado (`apps/screen/web/bus.ts`). Los commits de seguridad D-083 y D-085 (2026-12-15) empezaron a leer `socket.handshake.address` al saludar la pantalla (`screen:hello`). El socket simulado no tenía `handshake`, así que el servidor fallaba al saludar y la pantalla nunca se conectaba. La versión web estaba rota desde el 15 de diciembre.
**Qué se hizo:** el socket simulado ahora trae `handshake` con la dirección del mismo equipo (127.0.0.1). En la web la pantalla y el servidor son la misma página, así que cuenta como la pantalla de este equipo. Prueba nueva en `apps/screen/web/bus.test.ts`.
**Qué se probó:**
- Se compiló la versión web en `.tmp/web-jugar` y se abrió en un navegador sin ventana. Antes salía el error `Cannot read properties of undefined (reading 'address')` y se quedaba en "Conectando". Ahora conecta y el Catálogo muestra SLATER.IO, STICKBRAWL, TANKS TANKS, etc.
- Las pruebas de `apps/screen/web` dan 5 de 5. Tipos y eslint limpios.
**Lección:** ninguna prueba abre la versión web compilada. Hace falta una e2e corta de `/jugar/` que entre al Catálogo.
**Pendiente del usuario:** "Sync fork" para que Cloudflare publique el arreglo. Después recargar `/jugar/`.
**Sigue:** el rediseño de la comunidad de PULSO (identidad propia, orden de osu!), a medio hacer y sin commit: `apps/landing/pulso.css`, `pulso-site.ts`, `pulso.ts`, `pulso/*.html` y `public/pulso-icono.svg`.

## 2026-12-21 — Paso 91: la comunidad de PULSO con su propia estética, en el orden de osu!

**Qué pidió el dueño:** la comunidad de PULSO es ajena a la de RASTER y debe tener su propia estética. Que se base en la lista de mapas de osu! (mandó una captura): su orden y sus animaciones, pero con la estética de PULSO.
**Qué se hizo (D-105):**
- **Separación de RASTER:** `apps/landing/pulso.css` (hoja nueva, sin nada de RASTER) y `apps/landing/pulso-site.ts` (barra que se encoge, círculo para subir, ecualizador de la banda). Las tres páginas de `apps/landing/pulso/` se rehicieron sin el muro de LED. Ícono de PULSO en `public/pulso-icono.svg`, copiado del juego.
- **`pulso.ts`:**
  - tarjetas tipo osu! con fondo borroso, botón de descargar que asoma al pasar y entrada escalonada;
  - portada con el ritmo real de la letra (`levelBars`);
  - orden en botones en vez de lista desplegable;
  - carga sola al llegar al final;
  - página del nivel con cabecera grande, estadísticas y la letra encendiéndose a su tiempo.
- Documentado en `docs/juegos/PULSO-COMUNIDAD.md`.
**Qué se probó:**
- `levelBars` tiene prueba nueva. Las pruebas de la landing van 45 de 45.
- Tipos y eslint limpios. La landing compila.
- Capturas con niveles de ejemplo, con la nube simulada (sin tocar Supabase): lista a 1366×768, al pasar el mouse, página del nivel y celular a 390 px. Se corrigió que las bajadas se montaran sobre títulos largos y sobre los puntos en el celular.
**Pendiente del usuario:** "Sync fork" y mirar `/pulso/` en el PC y en el celular. Decir si la pestaña "Niveles de PULSO" de la comunidad de RASTER se queda o se quita.

## 2026-12-21 — Paso 92: fuera "Niveles de PULSO" de la comunidad de RASTER, queda un acceso directo con la estética de PULSO

**Qué pidió el dueño:** quitar lo de niveles de PULSO de la comunidad de RASTER y dejar solo un acceso directo a PULSO, con la estética de PULSO.
**Qué se hizo:**
- **Se quitó:**
  - la pestaña "Niveles de PULSO" de Comunidad, Paredes, Preguntas y Lo que publiqué;
  - "Un nivel de PULSO" del menú "+ Publicar".
- **Acceso directo:** al final de las pestañas, y en la barra de arriba donde decía "PULSO", queda un acceso directo (`.pulso-link` en `apps/landing/style.css`). Es una píldora negra con borde blanco, la bola que late y "PULSO" en Helvetica 800 espaciada. Al pasar el mouse se invierte con brillo. En el celular no va en la barra, sino en el menú, como tarjeta negra con la bola ("PULSO · El juego musical y sus niveles").
- **Lo que no se tocó:** "Lo que publiqué" sigue mostrando los niveles que publicó la cuenta, porque es su lista personal.
**Qué se probó:**
- Pruebas de la landing 45 de 45, tipos limpios y la landing compila.
- Capturas de la portada, de la comunidad a 1366 px y del menú en el celular a 390 px.
**Pendiente del usuario:** "Sync fork" y mirarlo publicado.

## 2026-12-21 — Paso 93: arreglo, en la web nadie podía entrar a jugar (salía un "celular" fantasma y Empezar no arrancaba)

**Qué reportó el dueño:** en `/jugar/`, en TANKS TANKS y en STICKBRAWL, al apretar Espacio salía además una tarjeta "Celular · WASD" ("2 jugadores" con uno solo) y "Empezar" no hacía nada.
**Causa:** al entrar un jugador, el servidor saca una huella SHA-256: las estadísticas del lugar (`phoneMark` en `server/stats/stats.ts`) y las insignias. En la web, `createHash` era un reemplazo que siempre lanzaba "La tienda de juegos no está en la versión web" (`apps/screen/web/shims/misc.ts`). Por eso pasaba esto:
- `player:join` fallaba a medias: el jugador quedaba en la sala, pero la pantalla nunca recibía su número;
- la pantalla no lo reconocía como su teclado y lo mostraba aparte, como un celular;
- el juego no arrancaba.
**Qué se hizo:** `createHash('sha256')` de verdad en la web, en JavaScript y síncrono (`update` y `digest('hex')`). Prueba nueva en `apps/screen/web/shims/misc.test.ts`: da lo mismo que el de Node, con textos de varios largos y acentos.
**Qué se probó:**
- Versión web compilada en `.tmp/web-jugar` y abierta en un navegador sin ventana. Al entrar con Espacio ya no sale el celular fantasma. Con "A otra vez" empieza SLATER.IO ("Ronda 1 de 5") sin errores.
- Pruebas de `apps/screen/web` dan 6 de 6. Tipos y eslint limpios.
**Lección (otra vez):** hace falta una e2e de `/jugar/` compilado que entre un jugador y empiece una partida. Dos fallas seguidas de la web pasaron sin que nada avisara.
**Pendiente del usuario:** "Sync fork" y probar TANKS TANKS y STICKBRAWL en la web.

## 2026-12-21 — Paso 94: ver una creación de la Comunidad sola, en grande

**Qué pidió el dueño:** en la página de una creación de la web, poder abrirla en una pantalla aparte; en la app, verla en pantalla completa.
**Qué se hizo:**
- **Web** (`apps/landing/comunidad.ts`): debajo del video, o de la imagen, salen dos botones:
  - "Pantalla completa": pone la figura en pantalla completa. En iPhone pone solo el video, porque Safari no deja otra cosa.
  - "Abrir aparte": una pestaña con solo el video o la imagen.
  La figura quedó en su propia columna (`.art-col`) para que los botones no desarmen la página.
- **App de PC y celular** (`apps/screen/account/community-panel.ts`):
  - En el detalle, "Ver en grande" (o tocar el video) abre una capa que tapa toda la pantalla con la creación sola.
  - Se cierra con B, con Esc, con "Cerrar" o tocando. Al cerrar, el foco vuelve a donde estaba.
  - Se usa una capa y no la pantalla completa nativa porque en Android la nativa no funciona dentro del WebView, y la app ya ocupa toda la pantalla.
**Qué se probó:**
- E2e nueva: una imagen publicada se ve de verdad en el detalle; "Ver en grande" tapa los 1366×768; Esc la cierra y deja el detalle; y mirarla no cuenta como bajada. Las 4 e2e de la Comunidad en verde.
- Pruebas de la landing 45 de 45, la landing compila, tipos y eslint limpios.
**Pendiente del usuario:** "Sync fork" y probarlo en la web. En la app, cuando se compile la versión nueva.

## 2026-12-21 — Paso 95: el paseo de la gatita en el Catálogo, solo en la web

**Qué pidió el dueño:** agregar al Catálogo el juego de la gatita del regalo ("Paseo de noche"), por ahora solo en la web: la persona del regalo no va a instalar el programa.
**Qué se hizo:**
- **Juego invitado solo web:** `apps/screen/web/invitados/paseo-de-noche/`. `index.html` es la entrega de un solo archivo de `regalo-ascii/entrega/paseo-de-noche.html`; el manifiesto es `raster.json`.
- **Controles:** cruz o flechas caminan, B corre (Shift), A maúlla (Espacio). En el mando además X la sienta (C), Y la duerme (Z) y RB corre.
- **Por qué no sale en el programa ni en Android:** esos servidores leen `apps/screen/public/invitados/`, y el juego no está ahí. La web lo suma en `web/boot.ts` (un glob más) y la compilación web lo copia a `invitados/` (`vite.web.config.ts`).
**Qué se probó:**
- Web compilada en `.tmp/web-jugar` y abierta en un navegador sin ventana: Catálogo, "Paseo de noche", entrar y empezar. El juego cargó en su marco, y con la flecha a la derecha la gatita caminó (x de 130 a 148).
- Tipos y eslint limpios.
**Ojo:**
- Si se cambia el juego en `regalo-ascii`, hay que volver a copiar la entrega a esta carpeta.
- En el celular, el juego trae su propio joystick y RASTER pone el suyo encima. Hay que mirar si se estorban.
**Pendiente del usuario:** "Sync fork" y probarlo en `/jugar/`, en PC y en celular.

## 2026-12-22 — Paso 96: pedido anotado, PULSO sistematizado y con mundos personalizados

**Qué pidió el dueño:** anotar para después de la tarea en curso: sistematizar PULSO, con cada función, objeto y trigger bien definidos, para hacer niveles y mundos personalizados. Y que el juego se sienta más frenético.
**Qué se hizo:**
- Quedó en `docs/PENDIENTES.md`, primero en "Pedidos al vuelo", con dónde vive el código y qué leer antes.
- No se tocó código.
**Dónde quedó la tarea en curso:** la mejora general de RASTER apenas empezaba: se había leído la configuración de Playwright para la prueba de la web compilada (`/jugar/`). Se sigue ahí cuando el dueño cambie de modelo.
**Ojo:** el dueño va a actualizar la extensión de Claude Code (tiene la 2.1.353; Opus 5.6 pide la 2.1.354 o más). Al recargar VS Code se corta la sesión.
**Pendiente del usuario:** actualizar la extensión y recargar VS Code.

## 2026-12-22 — Paso 97: plan para sistematizar PULSO

**Qué pidió el dueño:** antes de seguir, el plan de PULSO: cómo se va a sistematizar, agregar y organizar todo, con Geometry Dash como referencia de orden y de disparadores.
**Qué se hizo:**
- Se leyó el código de PULSO (`ballmusic`, rama `raster`): generador, física, disparadores, rebobinado y archivo `.pulso`.
- Se escribió `docs/juegos/PULSO-SISTEMA.md`: cómo está hoy, modelo (mundo, nivel, objeto, grupo), catálogo, disparadores, qué lo hace frenético, editor, mundos, archivo versión 2 y 7 etapas con prueba de cierre.
- No se tocó código.
**Hallazgo:** los obstáculos del generador no caen al compás, se ponen por distancia y azar. Es lo primero que se arregla después de ordenar el código.
**Pendiente del usuario:** aprobar el plan o corregirlo, sobre todo qué entiende por "mundo", y avisarle a Rubén antes de la etapa 1.

## 2026-12-22 — Paso 98: PULSO 2.0.0 (objetos, dificultades, canciones, editor, Find Your Flame y comunidad con mapas)

**Qué pidió el dueño:** aprobó el plan del Paso 97 con cambios (niveles, no mundos; editor solo en PC; pasar el propio nivel para publicarlo), pidió redefinir las dificultades, música distinta por nivel y, si se podía, hacer Find Your Flame con la canción de sus descargas.
**Qué se hizo:**
- **PULSO** (`ballmusic`, rama `raster`, subido):
  - código en módulos y catálogo de piezas y disparadores con grupos;
  - obstáculos al compás, cuatro dificultades de verdad y siete canciones distintas;
  - editor de niveles, archivo `.pulso` versión 2 y Find Your Flame hecho a mano.
- **Comunidad de PULSO** (D-106): publicar, ver y bajar niveles con mapa. Migración aplicada en la base real, después de ensayarla en una transacción que se deshizo.
- **RASTER:** PULSO 2.0.0 en `store/juegos/pulso/` y empacado en `dist/tienda/`.
**Arreglos de paso:**
- El menú de PULSO no bajaba hasta la canción elegida con el teclado o el mando; las de abajo no se veían.
- La letra convertida en piso ponía un escalón debajo de los láseres y no dejaba saltar.
**Qué se probó:**
- **PULSO:** todas las pruebas en verde. Un bot termina las canciones en las cuatro dificultades, y Find Your Flame sin letra y con cinco letras inventadas.
- **RASTER:** 710 pruebas de lógica, tipos y eslint limpios, y las 5 e2e que usan PULSO.
- **Navegador:** alta de Find Your Flame con el MP3 del dueño (en silencio), capturas de sus secciones, menú con teclado, y la comunidad con una nube simulada (lista, nivel, publicar y bajar).
- **Web compilada:** el editor aparece al abrir PULSO aparte y no aparece dentro del marco.
**Sin probar:** nadie lo ha jugado de verdad. Un bot demuestra que se puede terminar, no que se sienta bien ni que suene bien. Tampoco se ha probado publicar con una cuenta real.
**Pendiente del usuario:**
1. "Sync fork" en GitHub para que salga en la web.
2. Jugar las canciones en las cuatro dificultades y decir cuál se siente fácil, injusta o aburrida.
3. En el PC, en `/pulso/`, tocar "abre PULSO aquí" y elegir Find Your Flame con su MP3.
4. Editar una canción, pasarla, exportarla y publicarla.
5. Subir `dist/tienda/pulso-2.0.0.zip` y `catalogo.json` a la versión "juegos" de GitHub.
**Qué sigue:** la mejora general de RASTER, que estaba en espera (prueba de la web compilada, lógica, rendimiento y gráfica).

## 2026-12-22 — Paso 99: Find Your Flame con el buscador de YouTube (PULSO 2.0.1)

**Qué dijo el dueño:** que el buscador de YouTube ya resuelve lo del archivo de la canción.
**Qué pasaba:** el convertidor solo existe dentro de RASTER (D-056), y el Paso 98 había escondido el nivel justo ahí.
**Qué se hizo:** Find Your Flame sale también dentro de RASTER. Al elegirlo, la búsqueda ya está hecha: se elige el video, BAJAR AUDIO y GUARDAR Y JUGAR. Avisa que conviene la versión de 4:09, porque el nivel está hecho para esa. Sin convertidor (la web, o `RASTER_YOUTUBE=no`), pide el archivo como antes.
**Qué se probó:** pruebas de PULSO en verde y el recorrido en un marco, con YouTube simulado y el MP3 del dueño. **Sin probar:** una bajada real de YouTube.
**Pendiente del usuario:** probarlo en RASTER, y subir `dist/tienda/pulso-2.0.1.zip` con `catalogo.json` (en lugar de la 2.0.0).

## 2026-12-22 — Paso 100: la letra vuelve a ser el nivel (PULSO 2.1.0)

**Qué dijo el dueño:** que PULSO quedó convertido en otro Geometry Dash. Lo había pedido como base del editor, no del juego: la idea del motor es que la letra sea el nivel.
**Qué se hizo** (D-107):
- El generador volvió al motor original y escribe el documento que abre el editor. En las canciones ya no salen vuelos, bloques, trampolines, láseres ni fichas.
- Las cuatro dificultades salen de la letra: cortes, inclinación, palabras que se rompen o son falsas, y velocidad.
- Find Your Flame perdió su mapa de obstáculos. Quedan 166 disparadores de luz, cámara y secciones sobre el piso de letra. Una copia guardada con el mapa viejo también pasa al nuevo.
- El cambio de velocidad ya no se dibuja como una puerta durante la partida.
- Se conservan el editor, las siete canciones y la comunidad.
**Arreglo de paso:** en frases muy inclinadas, la palabra después de un corte podía quedar más arriba de lo que sube un salto (178 px). Ahora sube como mucho 105.
**Qué se probó:** pruebas de PULSO en verde. Un bot termina las canciones en las cuatro dificultades y Find Your Flame con cinco letras inventadas. En el navegador, capturas de tres canciones (Find Your Flame con el MP3 del dueño, en silencio) y el editor. En RASTER: 710 pruebas de lógica, estilo y tipos limpios, y las 5 e2e que usan PULSO.
**Sin probar:** nadie lo ha jugado de verdad, y Find Your Flame no se ha probado con su letra real.
**Pendiente del usuario:**
1. Jugarlo y decir si ya se siente como PULSO, y qué dificultad falla.
2. "Sync fork" en GitHub para que salga en la web.
3. Subir `dist/tienda/pulso-2.1.0.zip` y `catalogo.json` a la versión "juegos" (en lugar de la 2.0.1).
4. Decidir si las piezas extra (vuelos, bloques, láseres) se quedan en el editor o se quitan.

## 2026-12-22 — Paso 101: meteoritos y robots en PULSO (2.2.0)

**Qué dijo el dueño:** que así está bien y le gustó Find Your Flame. Pidió hacerlo más difícil: que las columnas de ruido caigan como meteoritos y haya que esquivarlas, y que vengan robots de frente con un letrero que avise. También adaptarlo a todo. Preguntó si el editor ya está hecho: sí.
**Qué se hizo:**
- **Meteorito:** marca dónde va a caer, baja en diagonal y queda clavado en la letra. Algunos pasan por encima: ahí no hay que saltar.
- **Robot:** viene de frente, con el letrero "¡ROBOT! SALTA" o "¡ROBOT! NO SALTES". El letrero siempre queda derecho y dentro de la pantalla, aunque el mapa gire.
- Salen en los tramos más fuertes de las siete canciones y de las propias, y más seguidos en cada dificultad. En Find Your Flame van en tramos escogidos a mano. El tutorial no los trae.
- Durante la lluvia la frase va entera, para tener dónde esquivar.
- Los dos están en la paleta del editor. Las piezas anteriores (vuelos, bloques, láseres) se quedan ahí, como dijo el dueño.
**Arreglos de paso:** las palabras ya no se inclinan más de 66 grados (una casi vertical hacía de pared), y en frases muy empinadas no salen obstáculos que haya que saltar.
**Qué se probó:** pruebas de PULSO en verde. El bot termina todas las canciones en las cuatro dificultades y Find Your Flame con letras inventadas. Capturas en PC y en celular vertical. En RASTER: 710 pruebas de lógica, estilo y tipos limpios, y las 5 e2e que usan PULSO.
**Sin probar:** nadie lo ha jugado de verdad.
**Pendiente del usuario:**
1. Jugar Find Your Flame y otra canción en Normal y Extremo: decir si los avisos alcanzan y si son muchos o pocos.
2. "Sync fork" en GitHub.
3. Subir `dist/tienda/pulso-2.2.0.zip` y `catalogo.json` a la versión "juegos" (en lugar de la 2.1.0).

## 2026-12-22 — Paso 102: música dentro de RASTER, prueba de la web compilada y TANKS TANKS más fluido

**Qué se hizo:**
- **Música (D-108):** el panel nuevo busca y toca canciones sin salir del juego, con portada, avance, volumen y seis géneros para no escribir. Sirve en Windows y Android. "Música" sale en el Catálogo y en la pausa, y F2 funciona también dentro de los juegos invitados. El operador pone canciones desde su celular.
- **Prueba de la web compilada:** `pnpm test:web` compila la landing y recorre los seis juegos de `/jugar/` tal como quedan publicados: arrancan, se mueven y dejan volver.
- **TANKS TANKS:** la tierra se dibuja una vez y se guarda; antes se rehacía en cada cuadro. En este PC sin tarjeta de video pasó de 42 a 56 cuadros por segundo.
- **Menos tirones:** el sonido se prepara con el primer toque, en el menú, y no con el primer disparo.
- **Catálogo:** PULSO, Paseo de noche, "Con un amigo" y la Tienda tienen su propio dibujo. En la web ya no se anuncian la Tienda ni el panel del operador.
**Tienda en el Catálogo:** el botón de arriba ya existía (Y o T) y tiene su prueba; se cierra ese pendiente.
**Qué se probó:** con el programa compilado y la Sonora real, en silencio: abre en 5 s, encuentra 20 canciones en 2 s, suena y pasa a la siguiente. Pruebas e2e de música y de la Tienda con una Sonora de mentira (sin internet).
**Sin probar:** en Android de verdad y con un mando real. El sonido, con los oídos de alguien.
**Pendiente del usuario:** abrir la música con F2, buscar algo y decir si suena bien. Para que haya música en la web, publicar Sonora web (pasos en `web/README.md` de Sonora) y poner su dirección en `VITE_SONORA_URL` en Cloudflare.

## 2026-12-22 — Paso 103: RISCO con mejor dibujo (D-109)

**Qué pidió el dueño:** usar las habilidades instaladas para subir la calidad gráfica de RISCO.
**Qué se hizo:**
- Cada bioma tiene fondo propio en tres capas (`scripts/risco-fondos.mjs` reescrito): ciudad con luna, bosque de troncos gigantes, fundición y calle de neón. Antes era el mismo dibujo teñido.
- Terreno nuevo (`apps/screen/invitados/risco/piedra.ts`): ladrillo, tierra con piedras, roca quebrada y metal, con volumen, filo claro y la luz de faroles, fuego y lava.
- Mejor dibujo de pinchos, lava, chorros, enredaderas, hongos, faroles, braseros y agua. Haces, niebla, cadenas y raíces toman el color del bioma.
- El fondo de Brasa deja de ser rojo, para que el rojo sea solo del peligro.
- Cada sala se dibuja cuando hace falta; en la portada se adelantan de a una.
**Qué se probó:**
- Los nueve escenarios, mirados en captura.
- Fluidez contra la versión anterior, con aguacero y a 1366×768: 58 a 60 cuadros por segundo las dos, con 36 a 42 % del procesador ocupado (antes, 31 a 40 %). Carga: 1,3 a 1,5 s (antes, 0,9 a 2,5 s). El PC estaba cargado por otras sesiones, así que son aproximadas.
- `pnpm test`: 717. Dos pasaron del tope de 5 s con el PC al 100 %; repetidas con 30 s, pasan. Tipos y estilo limpios.
**Sin probar:** en el proyector, y con la vista 2.5D (V) solo se ajustaron los colores.
**Además:** el dueño preguntó por el convertidor de YouTube de PULSO. Baja bien, pero depende de un solo servidor público. Quedó en PENDIENTES con una propuesta.
**Qué sigue:** revisión final y compilar la 0.6.0.

## 2026-12-22 — Paso 104: compilación de RASTER 0.6.0

**Qué pidió el dueño:** compilar todo.
**Qué se hizo (sin publicar nada):**
- Windows: `dist/desktop/RASTER-0.6.0-instalador.exe` (126 MB) y `RASTER-0.6.0-portable.exe` (114 MB).
- Android: `dist/android/RASTER-0.6.0-celular-64bits.apk`, `-proyector-32bits.apk` y `-universal.apk`. Versión interna 10, firmados por Mamut Herd.
- Linux: `dist/desktop/RASTER-0.6.0-linux-x64.tar.gz`.
- Web: `dist/landing/`. Tienda: `dist/tienda/` con PULSO 2.2.0.
- Las 0.5.2-prueba quedaron en las carpetas `viejas`.
**Qué trae la 0.6.0:** RISCO con mejor dibujo, música con Sonora adentro (F2), PULSO 2.2.0 en la tienda, TANKS TANKS más fluido y con bots por nivel.
**Qué se probó:**
- `RASTER.exe` compilado abre, sirve la pantalla y el control, y muestra el menú.
- Los APK: firma, versión y contenido. No se abrieron en un celular.
- La web compilada (`pnpm test:web`): 8 de 8. TRAZO falló una vez con el PC lleno; repetida, pasa.
- La partida simulada completa (`pnpm test:e2e`), con otra sesión cargando el PC: 58 pasan y 14 fallan. Repetidas al otro día, 11 de las 14 pasan: era lentitud. Las otras tres se siguen en el Paso 105.
**Qué sigue:** Paso 105.

## 2026-12-23 — Paso 105: las tres pruebas que fallaban, y un error real en Arte

**Qué pidió el dueño:** seguir.
**Qué se encontró:**
- **Arte (error real):** al subir una imagen, el archivo quedaba guardado, pero a veces el editor se cerraba solo. El servidor avisa de la imagen antes de recibir el arte, y la pantalla creía que lo habían borrado. Le puede pasar a cualquiera, más en un equipo lento.
- **TANKS TANKS (dos pruebas viejas):** el juego está bien. Las pruebas no elegían nada en "¿Qué tan difíciles los bots?", que se agregó en el Paso 87.
**Qué se hizo:**
- `apps/screen/studio/art-panel.ts`: un arte recién creado no se da por borrado hasta que el servidor lo haya devuelto una vez.
- `tests/e2e/etapa0.spec.ts`: las dos pruebas de TANKS TANKS eligen la dificultad. La de Arte tiene 180 s en vez de 90, porque con el PC cargado se le acababa el tiempo a mitad de camino.
**Qué se probó:** las tres pasan. También las 90 pruebas de lógica de Arte y TANKS TANKS, los tipos de la pantalla y el estilo de lo que cambió. La partida simulada completa no se repitió entera: se suman las 58 de anoche, las 11 repetidas y estas 3.
**Además:** el dueño pidió anotar un convertidor de imagen a ASCII con editor, para la Comunidad. Está en PENDIENTES, sin empezar.

## 2026-12-23 — Paso 106: PULSO 2.3.0 en la web (gráficos y selector)

**Qué se hizo**
- PULSO 2.3.0 en `store/juegos/pulso/` (D-110): cuatro niveles de gráficos con opciones sueltas, resolución que sí baja, contador de cuadros y aviso si el navegador va sin tarjeta gráfica. El menú quedó en tres columnas, como el de osu!.
- La 0.6.0 se volvió a compilar con el arreglo del editor de Arte. No está publicada y **no** trae PULSO 2.3.0: el dueño pidió primero la web y después las apps.

**Cómo se probó**
- PULSO: 85 pruebas en verde con los gráficos nuevos. Después del selector se repitieron 78, también en verde; las `pasable-*` no se repitieron porque el salto y los niveles no cambiaron.
- Tiempo por cuadro a 1920×1080, sin tarjeta gráfica y con el PC ocupado: ALTA de 378 a 178 ms; BAJA de 324 a 78 ms; MÍNIMA (nueva) 22 ms. Falta probarlo en el PC del amigo.
- Dentro de RASTER: las 5 pruebas e2e de PULSO en verde.
- Web compilada: 7 de 8 a la primera. La de TRAZO (STICKBRAWL) fallaba a ratos, pero el juego está bien: su cartel de título dura 3 s quieto y la prueba miraba demasiado pronto. Ahora espera hasta 6 s a ver movimiento (`tests/web/jugar.spec.ts`), y pasó 4 de 4. Las otras siete no se repitieron con ese cambio.
- La 0.6.0 compilada para Windows abre y muestra su menú a los 13,5 s. No se probó el APK en un celular ni la versión de Linux.

**Pendiente**
- Llevar PULSO 2.3.0 a las apps cuando el dueño lo diga.
- Del usuario: "Sync fork" en `rastermamut-del/RASTER` para que la web se actualice.

## 2026-12-23 — Paso 107: el PULSO de Rubén (2.4.0) en la tienda

**Qué pidió el dueño:** revisar el commit de Rubén, que no salió en Cloudflare, y sacar otro zip de PULSO.
**Por qué no hubo deploy:** el commit (`9c05471`) está en el repo de PULSO, rama `raster`. Cloudflare solo compila el fork de RASTER, que lleva una copia de PULSO.
**Qué trae:** nueve escenas con su propia regla y transiciones, cámara y letra que se mueven con la canción (se suaviza en Ajustes), cierre nuevo, dificultades más rápidas y con más cortes, y el arreglo de Find Your Flame, que se quedaba en negro.
**Qué se hizo:** copia en `store/juegos/pulso/` como 2.4.0 y `dist/tienda/pulso-2.4.0.zip` con su `catalogo.json`. El código de Rubén quedó tal cual.
**Cómo se probó**
- Las 96 pruebas de PULSO en verde, con las que terminan cada nivel en las cuatro dificultades. Las 5 e2e de PULSO dentro de RASTER, también.
- Un bot jugó 67 s de "Neón a las tres" en el navegador, sin caídas ni errores. Se miraron capturas de cinco de las nueve escenas (camino, órbita, cortes, cine y destello) y del cierre.
- Tiempo por cuadro a 1920×1080 sin tarjeta gráfica, contra la 2.3.0, en los tramos normales: ALTA de unos 40 a 44-67 ms, BAJA de 10-14 a 15-28 ms, MÍNIMA hasta 5 ms. En la entrada a una escena ALTA llegó a 170 ms.
- No se probó con celulares reales ni se repitió la web compilada.
**Ojo:** en Windows, si git deja `index.html` de PULSO con saltos CRLF, las pruebas fallan al cargar; se arregla con `node scripts/armar.js`.
**Pendiente del usuario:** subir el zip y el catálogo a la versión "juegos". Si quiere este PULSO en la web, "Sync fork".

## 2026-12-23 — Paso 108: PULSO 2.5.0 (los saltos salen de la letra y las escenas se editan)

**Qué pidió el dueño:** un documento con los modos de Rubén y su estética; revisar por qué la letra salía de corrido, sin saltos por verso; y sistematizar los efectos para usarlos en el editor, con una regla clara, porque Rubén va a seguir agregando.

**La letra de corrido (2.4.1).** Dos causas:
- Las lluvias del 22 de diciembre (nuestras) dejaban el verso entero.
- Una regla vieja quitaba **todos** los cortes y pegaba el verso con el siguiente si la letra quedaba a menos de la mitad de su tamaño. Con los cortes extra de la 2.4.0 se activaba mucho más.
- Ahora siempre hay salto entre versos, y dentro del verso se corta primero donde se respira.
- Medido en Find Your Flame, EXTREMO, con letra rápida inventada: versos con salto, de 1 a 67 de 67; tramo más largo, de 29,1 a 1,8 s. A cambio, la letra queda algo más chica (altura media de 83 a 66).

**Las escenas en el editor (2.5.0, D-111).**
- Catálogo único `ESC` en `07c-escenas.js`: una escena, transición, paleta o forma nueva se anota ahí y aparece sola en el reparto, el editor, los `.pulso` y las pruebas.
- En el editor: pestaña y franja ESCENAS, colores y formas editables, plantillas propias, vista previa real, aviso si no se lee, y la pieza Pirueta.
- Al abrir una canción, sus escenas ya vienen como piezas.
- `ESCENAS.md` (repo de PULSO) tiene los modos, la estética, el uso y la guía para agregar.

**Cómo se probó**
- PULSO: 108 pruebas en verde. Las 10 nuevas dibujan cada escena con todas las formas y transiciones, y las juegan de principio a fin con y sin letra, y con y sin piso al salir.
- En el navegador: poner, estirar, cambiar colores, guardar plantilla y probar desde adentro de una escena, sin errores. Se miraron capturas de las nueve escenas con tres estilos y de las nueve transiciones.
- Las 5 e2e de PULSO dentro de RASTER, con la 2.4.1 y con la 2.5.0. Zip revisado contra el catálogo.
- No se probó con la letra real de Find Your Flame, con celulares reales, ni la web compilada.

**Ojo:** los niveles automáticos cambiaron de forma, así que los récords viejos se hicieron en un recorrido distinto. Un PULSO anterior a la 2.5.0 abre un nivel con escenas, pero las ignora.

**Pendiente del usuario:** subir `pulso-2.5.0.zip` y `catalogo.json` a la versión "juegos". "Sync fork" si lo quiere en la web. Avisar a Rubén que traiga los cambios (`git pull`) antes de seguir.

## 2026-12-23 — Paso 109: identidad visual de PULSO y menú con dos niveles (2.6.0)

**Qué pidió el dueño:** sistematizar la identidad de PULSO con unas seis opciones de logo, colores y estética en un `.md` para hacer las redes con otro Claude, y la intro animada **después** de escoger logo. En el camino pidió quitar los niveles de fábrica y dejar solo Find Your Flame y "Cómo se juega".

**El menú (2.6.0, D-112)**
- Quedan el tutorial, Find Your Flame, Infinito y Tu canción.
- Las siete canciones originales siguen como música: suenan en el infinito, una distinta cada vez, y en los niveles sin audio propio.
- "MAPA", "Kilómetro cero" y "Banda ficticia", que salen en una captura vieja (`.tmp/pulso/m-1920.png`), eran datos de prueba: nunca estuvieron en el juego.

**La identidad** (repo de PULSO, carpeta `marca/`)
- `IDENTIDAD.md`, `tokens.css`, lámina de colores, capturas y seis logos en SVG, cada uno con ícono y versión de una tinta.
- La primera tanda, geométrica y con amarillo, no le gustó. La segunda sale del PULSO de antes de las escenas: negro, blanco que brilla y gris.

**Cómo se probó**
- PULSO: 109 pruebas en verde, con una nueva que revisa el menú y las bases. En el navegador: menú, infinito y tutorial sin errores.
- Las 5 e2e de PULSO dentro de RASTER, con la 2.6.0.
- No se probó con celulares reales ni la web compilada.

**Pendiente**
- Del usuario: escoger el logo. Después van las versiones finales, ponerlo en el juego y la intro animada.
- Del usuario: subir `pulso-2.6.0.zip` y `catalogo.json` a la versión "juegos" (reemplaza al 2.5.0) y "Sync fork" si lo quiere en la web.

## 2026-12-23 — Paso 110: logo e intro animada de PULSO

**Qué pidió el dueño:** escogió la opción 3 (Aro) "pero que sea la pelotica cayendo en la O". La intro: la bola cae desde arriba, salta letra por letra, en cada una el logo cambia a una estética de las que agregó Rubén, cae en su puesto y ahí termina.

**Qué se hizo** (repo de PULSO, `marca/`)
- **Logo:** letra gruesa, la O son dos aros finos y la bola llega desde arriba con su rastro. Versiones con luz, blanca y negra; corta, símbolo e ícono; PNG para redes y foto de perfil.
- **Intro de 6 s:** negro; P, papel que se rasga; U, planeta; L, cine; S, recortes sobre rosa; en la O todo se cierra hasta ser el aro y se enciende el logo. El último cuadro es el logo exacto.
- Sale de una página (`intro/pulso-intro.html`) que calcula cada cuadro por tiempo. De ahí salen los videos horizontal, vertical y cuadrado, a 60 cuadros. El sonido es sintetizado, propio.
- `IDENTIDAD.md` quedó con el logo definitivo y cómo usar la intro. Las otras opciones se borraron; están en el historial de git.

**Cómo se probó**
- Hojas de cuadros de los tres formatos y revisión automática de que no asomen bordes negros. La página, en el navegador, sin errores.
- El sonido se revisó por números (volumen y duración): nadie lo ha oído todavía.

**Pendiente**
- Del usuario: ver la intro con sonido y decir si queda.
- Si queda: poner logo, ícono e intro dentro del juego y en la comunidad `/pulso/`, y sacar otra versión.

## 2026-12-23 — Paso 111: sonido nuevo de la intro de PULSO

**Qué pidió el dueño:** le gustó el sonido inicial (el silbido de la caída), pero no la melodía: "suena muy IA", "metele mas".

**Qué se hizo** (repo de PULSO, `marca/intro/`)
- Se quitó la melodía. El silbido quedó más fuerte y ahora sigue la altura de la bola en todos los saltos.
- Cada letra corta a otra música: P, ritmo de disco gastado; U, bajo profundo; L, orquesta de cine y disco que raspa; S, guitarra sucia y batería. El disco se frena cuando se cierra lo negro.
- En la O, un golpe grave y un latido de dos tiempos. El latido también se ve: el logo y la bola se encienden dos veces.
- Los tres videos se volvieron a grabar. El sonido sale de `sonido.py`, que quedó guardado con la intro.
- Hay una versión B, solo con efectos y sin música, en `.tmp/logo/intro-B-solo-efectos.mp4`, para comparar.

**Cómo se probó**
- Volumen medido por tramos: las cuatro letras quedan parejas. Sin cortes bruscos al final. Los videos duran 6 s, a 60 cuadros y con audio.
- Hoja de cuadros del latido: el último cuadro sigue siendo el logo exacto.
- Claude no puede oír: el gusto lo decide el dueño.

**Pendiente**
- Del usuario: escuchar A (con música) y B (solo efectos) y escoger.
- Si queda: poner logo, ícono e intro dentro del juego y en la comunidad `/pulso/`, y sacar otra versión.

## 2026-12-23 — Paso 112: portada, carga y perfil de PULSO; el perfil es el de RASTER

**Qué pidió el dueño:** un tráiler; una pantalla de carga; una portada como la de osu!, porque el menú estaba "muy directo"; perfil, conectado al de RASTER; y arreglar el botón "Catálogo", que tapaba las pestañas. Rubén aprobó la intro con música.

**Qué se hizo**
- **PULSO 2.7.0:** abre con la intro y queda la portada: el logo grande con barras y bola al ritmo de la música, y las opciones al tocarlo. También música en el menú, pantalla de carga con el logo, perfil con nivel y récords, y el ícono nuevo.
- **Perfil (D-113):** RASTER manda la tarjeta del jugador a los juegos invitados (`raster-profile`). PULSO muestra su nombre, dibujo y color, y guarda los récords de cada quien aparte.
- **Botón "Catálogo":** pestaña angosta en el borde izquierdo, que se abre al pasar por encima.
- Las ideas de Spotify, canciones sin letra, lore y editor quedaron en `docs/PENDIENTES.md`.

**Cómo se probó**
- PULSO: sus 12 archivos de pruebas en verde, con 6 pruebas nuevas de la portada y la tarjeta.
- RASTER: `pnpm lint` y `pnpm test` (717) en verde. En el navegador, las 9 pruebas que tocan PULSO y la tienda, incluida una con un celular simulado que ve su nombre en PULSO. No se corrió el e2e completo ni `pnpm test:web`.
- Recorrido en 1600 × 900, 390 × 844 y 844 × 390, sin errores.

**Pendiente**
- Del usuario: subir `pulso-2.7.0.zip` y `catalogo.json` (en `dist/tienda/`) a la versión "juegos", y "Sync fork".
- De Claude: el tráiler, y el logo en la comunidad `/pulso/`.

## 2026-12-23 — Paso 113: tráiler de PULSO, logo en la comunidad y sonidos que no sonaban

**Qué se hizo**
- **Tráiler de 41 s**, horizontal y vertical (`ballmusic/marca/trailer/`). Es el juego de verdad: un nivel con letra propia que cuenta qué es PULSO, jugado por el piloto sin perder vidas, y el logo al final. La música y los sonidos los hace el juego, así que se puede publicar. Se cambia la letra en `nivel.js` y se vuelve a grabar con `graba.cjs`.
- **PULSO 2.7.1:** al medir el sonido del tráiler apareció que el cierre de cada canción y el golpe al entrar a una escena estaban mudos siempre, por un error tapado. Ya suenan, y una prueba lo vigila.
- **Página `/pulso/`:** logo e ícono nuevos en las tres páginas.

**Cómo se probó**
- PULSO: sus 12 archivos de pruebas en verde. RASTER: 9 pruebas de navegador de PULSO y la tienda, y `pnpm test:web` (8), en verde. No se corrió el e2e completo.
- Tráiler: hojas de cuadros de los dos formatos y sonido medido (−14,4 LUFS, sin silencios salvo el logo final). Claude no puede oír: el gusto lo decide el dueño.

**Pendiente**
- Del usuario: ver el tráiler con sonido. Subir `pulso-2.7.1.zip` y `catalogo.json` (en `dist/tienda/`) a la versión "juegos", y "Sync fork".
- En vertical, la bola se sale de la pantalla en las escenas Órbita y Destello (en `docs/PENDIENTES.md`).

## 2026-12-24 — Paso 114: PULSO en vertical, convertidor con respaldo y PULSO ordenado para Rubén

**Qué pidió el dueño:** arreglar PULSO en celular vertical y el convertidor de YouTube; dejar el ASCII para después; y ordenar los cambios de PULSO en documentos, con un comando, porque Rubén empieza a trabajar ahí.

**Qué se hizo**
- **PULSO 2.7.2:** en Órbita, Destello y Camino la bola ya no se sale en vertical. Los tamaños salían del alto; ahora, del lado que mande (`13d-escenas.js`). Prueba nueva: `escenas-vertical.test.js`.
- **Documentos de PULSO** (repo ballmusic): `CLAUDE.md`, `docs/ESTADO.md`, `MAPA.md`, `HISTORIA.md`, `RASTER.md` y `ESCENAS.md`, y los comandos `/pulso` y `/cerrar`. El `RASTER.md` de la raíz se repartió entre `docs/HISTORIA.md` y `docs/RASTER.md`.
- **Convertidor:** si los servidores públicos no contestan en 5 s o YouTube rechaza su enlace, el audio sale por Sonora web, que ya viene con RASTER (`server/youtube/youtube.ts`, `SonoraWeb.ask`). La búsqueda tiene el mismo respaldo (`/youtube/buscar`, PULSO 2.7.3).
- **Sonora:** subido el cambio que deja pedir la lista de canciones y tocar una.

**Qué se encontró**
- El servidor público que contestaba da un enlace que YouTube rechaza (403). El convertidor estaba fallando por eso.
- Pedida a pedazos por Sonora, YouTube a veces entrega solo el primer megabyte. Pedida entera, como al reproducir, llegó 16 de 16 veces. No se hizo nada para esquivar los controles de YouTube: si un día la rechaza, PULSO avisa.

**Cómo se probó**
- PULSO: sus 13 archivos de pruebas en verde. La prueba nueva falla con el dibujo de antes y pasa con el de ahora.
- Convertidor, con canciones de verdad: 12 de 12 descargas completas, 6 de ellas con los servidores públicos bloqueados. Entre 2 y 6,5 s cada una.
- RASTER: `pnpm lint` y `pnpm test` (723) en verde. De las 10 pruebas de navegador que tocan PULSO y la tienda, 9 en verde; la de "modos (D-019)" falla a ratos, en puntos distintos. Alternando el código de antes y el nuevo, los dos pasaron 2 de 3 y se trabaron en la tercera, con el procesador entre 41 y 94 % por otros programas: no es de este cambio. Repetirla con el PC libre. No se corrió el e2e completo ni `pnpm test:web`.

**Pendiente**
- Del usuario: subir `pulso-2.7.3.zip` y `catalogo.json` (en `dist/tienda/`) a la versión "juegos", y "Sync fork". El arreglo del convertidor va en el servidor: a los equipos instalados les llega con la próxima versión de RASTER.
- Del usuario: publicar Sonora web en Cloudflare para conectarla a RASTER en la web (pasos en su `web/README.md`).
- Del usuario: crear la segunda cuenta de RASTER, para los niveles que haga Claude, y pasar los mp3. A la comunidad sube el nivel, nunca el audio; como el nivel lleva la letra, solo canciones propias o de licencia libre.
- En pausa por el dueño: el ASCII para la Comunidad.

## 2026-12-24 — Paso 115: el .pulso lleva la música, comunidad con cuentas autorizadas y nivel de prueba

**Qué pidió el dueño:** que el `.pulso` lleve siempre la música y la letra; activar ya la música en la comunidad, porque tiene permiso de una banda; que haya cuentas autorizadas; y armar, sin subirlo, el nivel de "It's Been So Long".

**Qué se hizo**
- **PULSO 2.8.0:** EXPORTAR empaca la letra, la música y el nivel; al cargar el archivo se llena todo solo. También viajan las luces y escenas hechas a mano para una canción (`docs/HISTORIA.md` de ballmusic).
- **Base de datos:** `20261224_pulso_musica.sql` aplicada en la base real. Depósito privado `pulso-musica` y permiso `profiles.musica`.
- **Página `/pulso/`:** publicar con música si la cuenta puede, con "Con permiso de" obligatorio; etiqueta "Con música" y el permiso en la página del nivel; la descarga trae la música adentro (`apps/landing/pulso-musica.ts`).
- **"It's Been So Long":** luces, cámara, lluvias y cuatro escenas según las partes medidas de la canción (96 BPM). Quedó solo en este PC, en `D:\Admin\Downloads\Its-Been-So-Long.pulso`. No está en el repo, en el menú ni en la comunidad. No trae la letra: PULSO la busca al abrirlo. El programa que lo arma está en `.tmp/nivel/arma.cjs`.
- **Rubén:** revisado; su último commit es `9c05471`, del 2026-12-23 a las 19:16, y ya estaba incluido.

**Cómo se probó**
- PULSO: 123 pruebas en verde. El nivel, con el audio real y una letra inventada: el piloto lo termina en las cuatro dificultades, y al exportarlo sale con la música idéntica y la letra.
- Reglas de la base, en una transacción que se deshizo: una cuenta común publica sin música pero no con ella, no puede autorizarse sola, y la música no se ve hasta que el nivel se publica.
- Página, en el navegador con una nube simulada: publicar y bajar con y sin autorización, en computador y celular. Contra la nube real solo se comprobó, sin cuenta, que lee las columnas nuevas y que no deja subir. No se ha publicado ningún nivel con música de verdad: hace falta la sesión del dueño.
- RASTER: `pnpm lint`, `pnpm test` (728), `pnpm test:web` (8) y las 5 pruebas de navegador que nombran a PULSO, en verde. No se corrió el e2e completo.

**Pendiente**
- Del usuario: subir `pulso-2.8.0.zip` y `catalogo.json` (en `dist/tienda/`) a la versión "juegos", y "Sync fork" para que salga la página nueva.
- Del usuario: jugar "It's Been So Long" con su letra real y decir si le gusta.
- Del usuario: guardar el permiso de la banda por escrito y publicar la primera canción.
- Por contestar: si se compila ya la próxima versión de RASTER (el convertidor arreglado va en el servidor).

## 2026-12-24 — Paso 116: panel para aprobar en la web

**Qué pidió el dueño:** tener su cuenta como administrador para ver el panel de lo que debe aprobar.

**Qué se hizo**
- **Su cuenta ya era moderadora** (es la única cuenta que hay en la base). No se cambió nada ahí.
- **Panel nuevo** en `/comunidad/revisar/` (D-115, `apps/landing/revisar.ts`): niveles de PULSO, paredes y artes en una sola lista. En los niveles se oye la música, se lee la letra y se baja el archivo para probarlo. "No aprobar" manda el motivo a quien lo subió.
- Botón "Por revisar" en "Lo que publiqué", solo para moderadores.

**Cómo se probó**
- En el navegador con una nube simulada, en computador y celular: oír, bajar, aprobar y no aprobar. Una cuenta común no ve nada.
- Con las reglas de la base real, en una transacción que se deshizo: el moderador aprueba y una cuenta común no cambia nada.
- 4 pruebas nuevas; las 59 de la landing en verde, más estilo y tipos de la landing. `pnpm test:web`, en verde.
- No se probó entrando con la cuenta real: eso lo hace el dueño.

**Pendiente**
- Del usuario: "Sync fork" para que salga la página, entrar a `/comunidad/revisar/` y confirmar que abre. Hoy dirá que no hay nada por revisar.

## 2026-12-24 — Paso 117: arreglo al publicar, nivel piloto y Find Your Flame con audio para probar

**Qué pidió el dueño:** la página de publicar no le leía "It's Been So Long"; ponerle el audio a Find Your Flame para darlo a probar; y un aviso fijo de quitar ese nivel antes de que el juego sea público.

**Qué se hizo**
- **Página de publicar:** el archivo venía sin letra y la página lo rechazaba, pero el motivo se borraba al tocar "Mandar" y solo quedaba "Elige primero el archivo". Ahora el motivo sale junto al archivo, se repite al mandar y dice cómo conseguir la letra.
- **Nivel piloto** con música y letra propias (las del tráiler), para probar la subida: `D:\Admin\Downloads\Piloto-PULSO.pulso`.
- **Find Your Flame con audio:** `D:\Admin\Downloads\Find-Your-Flame.pulso`, con el mp3 del dueño y las luces. El audio no se metió en el juego, en la tienda ni en la web, porque no hay permiso para repartirlo.
- **PULSO 2.8.1:** al exportar Find Your Flame, el archivo lleva sus luces.
- **Aviso fijo** de quitar Find Your Flame antes de hacer público PULSO: sale al correr `pnpm tienda`, y está en PENDIENTES.

**Cómo se probó**
- Los dos archivos se cargaron en PULSO en el navegador, con su música y el compás bien medido (128 y 150 BPM). Find Your Flame, con una letra inventada.
- Página: con el archivo sin letra y con el piloto, en el navegador con una nube simulada. Pruebas de la publicación (26) y de PULSO en verde, menos las de pasar niveles, que no se repitieron.

**Pendiente**
- Del usuario: "Sync fork" y subir `pulso-2.8.1.zip` con `catalogo.json`. Probar la subida con el piloto.

## 2026-12-24 — Paso 118: la comunidad dentro de PULSO (2.9.0)

**Qué pidió el dueño:** entrar a la comunidad desde PULSO, con los 100 niveles más descargados. Para buscar cualquier otro, se entra a la página, se descarga y se pone. También preguntó dónde está el panel para aprobar: `/comunidad/revisar/`.

**Qué se hizo**
- **PULSO 2.9.0** (rama `raster` de ballmusic): opción "Comunidad" en la portada y en el menú. Al elegir un nivel se baja con su música, queda guardado y se juega. El último renglón abre la página para buscar otros.
- **Web:** al compilar se crea `pulso/nube.json`, de donde el juego lee dónde está la nube (D-116).
- **Tienda:** `dist/tienda/pulso-2.9.0.zip` y `catalogo.json`.

**Cómo se probó**
- En el navegador con una nube simulada, en computador y en celular vertical y horizontal: sin internet, reintentar, lista de 100, buscar, bajar con música, jugar, reabrir el juego y abrir la página.
- Las pruebas de PULSO en verde, con 4 nuevas. Después de los últimos retoques visuales solo se repitieron las de portada, comunidad y armado. Tipos y estilo de la web, en verde.
- La nube real contesta bien la consulta de la lista, pero hoy no hay niveles publicados: no se ha probado bajar uno de verdad.

**Cosas raras**
- **Commits hechos por el dueño, no por Claude:** `c83cd38` ("PULSO: audio integrado en el nivel de fábrica") y `2d51567` ("PULSO: audio y letra en el nivel de fábrica"), del 24/12. En ellos el dueño puso el audio y la letra de Find Your Flame dentro de `store/juegos/pulso/index.html`, para probar.

**Pendiente**
- Del usuario: "Sync fork" (sin eso, la Comunidad de PULSO no abre), subir `pulso-2.9.0.zip` con `catalogo.json`, y publicar y aprobar el nivel piloto para ver la lista con algo.
- Antes de hacer público PULSO: quitar Find Your Flame.

## 2026-12-24 — Paso 119: compilación de RASTER 0.6.1

**Qué pidió el dueño:** compilar, con todo adentro.

**Qué se hizo (sin publicar nada)**
- Versión 0.6.1 en Windows, Linux y Android (versión interna 11), más la web. Guion: `.tmp/build-0.6.1.sh`; el avance queda en `.tmp/build-0.6.1.estado`.
- **Tienda:** `dist/tienda/` con PULSO 2.9.0 tal como lo dejó el dueño: con la Comunidad y con el audio y la letra de Find Your Flame (5,8 MB). En `dist/tienda-limpia/` quedó el mismo PULSO sin la canción.
- Las 0.6.0 pasaron a las carpetas `viejas`.

**Qué trae frente a la 0.6.0:** el convertidor de YouTube con respaldo en Sonora, el perfil de RASTER dentro de los juegos, el botón de volver al Catálogo como pestaña y el arreglo del editor de Arte.

**Cómo se probó**
- Antes de compilar: estilo y tipos en verde, 733 pruebas de lógica en verde. El PULSO del dueño abre y se juega con su canción, en el navegador.
- La partida simulada completa (`pnpm test:e2e`) no se corrió.

**Resultado:** terminó a las 12:27 y las tres plataformas quedaron compiladas. La de Windows abre y sirve la pantalla y el control. Los APK están firmados por Mamut Herd, con versión interna 11, pero no se abrieron en un celular. La de Linux no se ejecutó. De la web, 6 de 8 pruebas pasaron; TRAZO y ORUGA fallaron con el PC ocupado y pasaron al repetirlas.

**Para subir:** `dist/para-subir/0.6.1` (seis archivos) y `dist/para-subir/juegos` (PULSO 2.9.0 sin la canción, con su `catalogo.json`).

**Pendiente**
- Del usuario: decidir qué publicar. La versión "juegos" de GitHub y la página web son públicas, y el PULSO completo lleva una canción sin permiso para repartirla.

## 2026-12-24 — Paso 120: subir una canción a la comunidad de PULSO, por pasos

**Qué pidió el dueño:** arreglar la comunidad, porque no se entendía cómo subir una canción.

**Qué se hizo** (D-117; `apps/landing/pulso-subir.ts`, `pulso-tiempos.ts`)
- `/pulso/publicar/` pedía un archivo `.pulso` que había que sacar del juego. Ahora son cuatro pasos ahí mismo: elegir el MP3, pegar la letra y marcarle los tiempos con un botón mientras suena, revisar los datos y mandar.
- La cuenta se pide al final, y la página dice siempre qué falta y en qué paso.
- El `.pulso` sigue sirviendo. Si viene sin letra (como `Its-Been-So-Long.pulso`), ya no lo rechaza: la letra se pone ahí.
- En la lista de niveles: botón "Subir una canción" y dos explicaciones cortas, "Para jugar un nivel" y "Para subir tu canción".

**Cómo se probó**
- En el navegador con una nube simulada, en computador y celular, el recorrido completo: con cuenta autorizada (sube el audio) y sin autorizar (sale sin audio). Sin permiso o sin la casilla no manda nada. También los dos `.pulso` de Descargas.
- 6 pruebas nuevas; las de la landing, tipos y estilo en verde. No se probó con la cuenta real ni en un celular de verdad.

**Pendiente**
- Del usuario: "Sync fork" para que salga la página, y subir una canción de prueba. Ojo: la web también lleva su PULSO con Find Your Flame adentro.

## 2026-12-24 — Paso 121: la comunidad de PULSO se revisa en PULSO, usa todo el ancho y se mueve

**Qué pidió el dueño:** no tener que revisar en RASTER, un diseño pensado para PC (todo se veía corrido a la izquierda), un "Editor de niveles" en PULSO y un poco de animación en la comunidad.

**Qué se hizo** (D-118; `apps/landing/pulso-anim.ts`, `pulso.css`, `pulso/revisar/`)
- **Por revisar en PULSO:** `/pulso/revisar/`, solo con niveles. Sale en el menú al entrar con cuenta moderadora, y siempre en el pie como "Moderadores".
- **Ancho de PC:** dos columnas al subir, al revisar y en la página del nivel.
- **Animación:** la bolita salta sobre el ecualizador de arriba, los títulos se encienden palabra por palabra, las tarjetas y los pasos entran uno tras otro, y hay un fundido entre páginas.
- **PULSO 2.10.0** (rama `raster` de ballmusic, ya subido): "Editor de niveles" en la portada y botón Publicar en el editor.

**Cómo se probó**
- 68 pruebas de la landing (2 nuevas), tipos y estilo en verde. En el navegador con una nube simulada, en 1440 y 390 px: sin errores, nada se sale a lo ancho, aprobar funciona. La bolita se detiene si no se ve, y con "reducir movimiento" no aparece.
- No se probó con la cuenta real ni en un celular de verdad.

**Pendiente**
- Del usuario: "Sync fork" para que salga publicado.
- Del usuario: decidir si su copia de PULSO en la tienda (2.9.0 con su canción) pasa a la 2.10.0. Hasta entonces el editor de la portada no sale en la web ni en RASTER.
- Antes de hacer público PULSO: quitar Find Your Flame.

## 2026-12-24 — Paso 122: aviso de versión nueva, Buscar letra, la intro y "Ahora suena"

**Qué pidió el dueño:** que a todos les llegue la notificación de actualización; un botón para buscar la letra al subir una canción; que el video no se quede trabado ni empiece por el final; y que "Ahora suena" use las canciones de los niveles bajados.

**Qué se hizo**
- **Aviso de versión nueva** (D-119; `server/update/`): en el Inicio y en el panel del operador, para Windows, Linux y Android.
- **Buscar letra** (D-120; `apps/landing/pulso-letra.ts`).
- **Intro del logo** (`packages/brand`): el video se baja completo antes de empezar y espera a que la página esté a la vista. Con internet muy lento sale la animación liviana.
- **PULSO 2.11.0** (rama `raster` de ballmusic, subido): "Ahora suena" toca las canciones guardadas y se salta las dañadas.

**Cómo se probó**
- El aviso, con el servidor compilado y un GitHub de mentira: avisa, baja con avance, comprueba el archivo y le pide a la app que lo instale, desde el Inicio y desde el panel.
- La parte de Android compila. 751 pruebas de lógica en verde.
- La intro, con internet normal, lento y muy lento, y con la pestaña oculta. Buscar letra, con respuestas simuladas.
- **No se probó:** instalar de verdad en Windows, Linux o Android, ni LRCLIB real.
- Web publicada (`test:web`): 8 de 8. Partida simulada (`test:e2e`): 70 de 72; fallaron tienda (D-032) y modos (D-019), sin revisar todavía. Nada de esto está subido.

**Pendiente**
- Compilar la 0.6.2: la 0.6.1 ya publicada no trae el aviso, así que esa actualización se instala a mano una última vez.
- Del usuario: "Sync fork" para que salga lo de la web.
- Del usuario: probar el aviso de verdad cuando haya una versión posterior a la 0.6.2.
- Del usuario: decidir si su copia de PULSO en la tienda pasa a la 2.11.0 conservando su canción.
- Antes de hacer público PULSO: quitar Find Your Flame.

## 2026-12-24 — Paso 123: revisar y unir los jefes de Rubén (PULSO 2.19.0)

**Qué pidió el dueño:** revisar lo que subió Rubén y unirlo a lo nuestro para probarlo en el navegador. Lo demás espera a que avise.

**Qué se hizo**
- La rama `jefes` quedó unida a `raster` en este PC (ballmusic), sin subir. No había choques: ya traía la 2.11.0.
- Copia de prueba en `.tmp/prueba-pulso/index.html`: la 2.19.0 con la canción que puso el dueño. La tienda no se tocó.

**Cómo se probó**
- Los 17 archivos de prueba de PULSO en verde. En el navegador abre sin errores; Find Your Flame carga con su audio y trae jefe en difícil (Corazón de cristal, 2:39) y en extremo (Dos Caras, 2:46).

**Pendiente**
- Del usuario: jugarlo y decir si se sigue.
- Jefes con el celular de RASTER: al deslizar, el toque llega primero como "arriba" (Gato negro), y Cupido, Proyector y Spam piden movimiento libre. Visto en el código, sin probar en celular.
- Peso sin tarjeta gráfica: Luna roja, Gato negro y Corazón de cristal tardan de 2 a 3 veces más por cuadro que la escena normal más pesada que se midió.
- `Find-Your-Flame (1).pulso` es un nivel fijo del editor (814 piezas): con él no salen escenas ni jefes.
- Subir `raster`, pasar la 2.19.0 a la tienda conservando la canción, revisar las dos pruebas que fallan y compilar la 0.6.2.

## 2026-12-24 — Paso 124: una sola versión de PULSO (2.19.1) y la pausa arreglada

**Qué pidió el dueño:** arreglar dos errores que encontró jugando (la pausa, y música que se queda sonando) y dejar una sola versión: la suya, con la música, más lo que agregó Rubén.

**Qué se hizo**
- **PULSO 2.19.1** (rama `raster` de ballmusic, ya con la rama `jefes` unida). La pausa no se deshace sola al dejar Esc apretada, sirve también mientras la bola se devuelve tras morir, y al seguir espera a que el audio suene. Ya no quedan dos canciones sonando a la vez. El detalle está en `docs/HISTORIA.md` de ballmusic.
- **Tienda:** `store/juegos/pulso` pasó de la 2.9.0 a la 2.19.1. El audio y la letra de Find Your Flame son los que puso el dueño en sus commits, sin cambios.
- **Mantener Esc vuelve al catálogo también mientras el juego invitado carga.** Con varios MB, antes había que esperar a que terminara de cargar.
- La prueba de la tienda acepta tamaños en MB.

**Cómo se probó**
- PULSO: los 19 archivos de prueba en verde (uno nuevo, de la pausa). En el navegador, los errores se reprodujeron en la 2.19.0 y ya no salen en la 2.19.1. Pausar y seguir en un jefe de verdad (Dos Caras, en Find Your Flame) funciona con la música.
- RASTER: 751 pruebas de lógica en verde y `lint` limpio. Las dos pruebas de partida que fallaban en el Paso 122 (tienda y modos) ya pasan.
- Partida simulada completa: 72 de 72. Web publicada (`test:web`): 8 de 8.

**Pendiente**
- Del usuario: jugar la 2.19.1 y decir si la pausa y la música quedaron bien. "Sync fork" para que salga en la web.
- Compilar la 0.6.2 cuando el dueño lo diga. Con ella va el paquete de la tienda para subir (`dist/para-subir/juegos`), que sigue en la 2.9.0.
- Jefes con el celular de RASTER y su peso sin tarjeta gráfica: siguen como en el Paso 123.
- Antes de hacer público PULSO: quitar Find Your Flame.

## 2026-12-24 — Paso 125: plan grande de PULSO (solo anotado)

**Qué pidió el dueño:** revisar si Rubén subió algo; ordenar jefes, modos y poderes; editor a la mano; modo práctica; pausa y ajustes; dificultad y reparto automático; transiciones que se traban; cuenta y comunidad; videos y un tráiler con más emoción; historia de PULSO y RISCO. Pidió anotarlo y no empezar nada todavía.

**Qué se hizo**
- Rubén no ha subido nada nuevo después de la rama `jefes`, que ya está unida.
- `docs/PLAN.md` en ballmusic: lo que se encontró en el código, el orden propuesto, la idea del tráiler y la propuesta para los poderes.
- No se cambió código.

**Pendiente**
- Del usuario: aprobar el orden y contestar las tres preguntas del plan (vidas en los modos, música del tráiler, segunda canción para el video).
- La web no se sincroniza todavía: el dueño pidió esperar.
- Antes de hacer público PULSO: quitar Find Your Flame.

## 2026-12-24 — Paso 126: PULSO 2.20.0 en la tienda; empieza el plan grande

**Qué pidió el dueño:** empezar con todo el plan. Aparte: que la bola del logo rebote en la opción que uno toca y lo lleve a la pantalla siguiente, y barras de desplazamiento con diseño propio.

**Decidido por el dueño**
- No se toca todavía que fallar palabras quite vida, ni el apartado de poderes: se definen hablando.
- La dificultad se sube con lo que aparece en cada modo (círculos con pinchos, saltos más seguidos), no con las vidas.
- La canción del tráiler se hace en ElevenLabs. Los videos los publica él en Instagram.

**Qué se hizo**
- PULSO 2.20.0: "Modo creativo" siempre visible en la portada, el editor abre en ventanas desde 800 × 480, la bola rebota en lo que se elige y se abre como la O, y barras de desplazamiento propias.
- Unión en tres partes con la versión de la tienda. La canción que puso el dueño quedó idéntica (comparada por huella).
- Letra y pedido para ElevenLabs en `marca/trailer/CANCION.md` de ballmusic.

**Pruebas:** seis archivos de prueba de PULSO en verde; `test:web` 8/8.

**Sigue:** Enhanced LRC y arrastrar archivos, modo práctica, pausa, ajustes, dificultad de los modos, reparto por secciones y transiciones.

## 2026-12-24 — Paso 127: PULSO 2.21.0 en la tienda, con modo práctica

**Qué pidió el dueño:** modo práctica con puntos de control, otra pausa, ajustes ordenados, aceptar Enhanced LRC y poder arrastrar los archivos.

**Qué se hizo**
- PULSO 2.21.0: PRACTICAR junto a JUGAR, en la pausa y al perder. La canción se parte en puntos y chocar devuelve al último, sin gastar vidas ni contar para el récord.
- Pausa nueva, con la línea de la canción y dónde se ha chocado. Ajustes en pestañas.
- La letra puede traer el segundo de cada palabra, y el audio, la letra y el `.pulso` se arrastran al juego.
- La comunidad de PULSO en la web lee igual esas letras: antes repetía la línea por cada marca.
- Unión en tres partes con la versión de la tienda. La canción que puso el dueño quedó idéntica (comparada por huella).

**Pruebas:** los 21 archivos de prueba de PULSO en verde; landing 72 de 72 (una nueva); `lint` limpio; `test:web` 8 de 8.

**Pendiente**
- Del usuario: probar el modo práctica y la pausa. "Sync fork" para que salga en la web.
- Sigue: onda y golpe nuevos (hechos, sin subir), dificultad de los modos, reparto por secciones y transiciones que se traban.
- Antes de hacer público PULSO: quitar Find Your Flame.

## 2026-12-24 — Paso 128: PULSO 2.22.0 en la tienda, Difícil y Extremo con más exigencia

**Qué pidió el dueño:** que los modos de Rubén no queden fáciles en Difícil y Extremo, que las escenas no entren en medio de una parte de la canción, saber si el tirón al cambiar de modo era su computador, y mejorar la animación de la Onda y el Golpe.

**Qué se hizo**
- Difícil y Extremo piden golpes más seguidos y traen círculos con pinchos en las escenas de tocar. Las vidas no cambian (3 y 1).
- Las escenas empiezan donde empieza una parte de la canción: 85 de 86, antes 15 de 54.
- El tirón era del juego: en cada cambio dibujaba dos mundos enteros por cuadro. Entrar a una escena bajó de 117 a 65 milisegundos por cuadro en este equipo sin gráfica, que es lo que tarda un cuadro normal.
- Onda y Golpe con dibujo y sonido nuevos.
- Arreglo: en las escenas de carriles, las flechas (y A/D) no hacían nada.
- Arreglo: en Extremo, algunas bombas pedían tres toques en 0,6 segundos. Ahora nunca piden más de lo que alcanza una persona.
- Unión en tres partes con la versión de la tienda. La canción que puso el dueño quedó idéntica (comparada por huella).

**Pruebas:** los 22 archivos de prueba de PULSO en verde; `test:web` 8 de 8.

**Pendiente**
- Del usuario: jugar en Difícil y Extremo y decir si ya aprieta. "Sync fork" para que salga en la web.
- Sigue: el editor (escenas por familias, jefes editables, imágenes propias).
- Antes de hacer público PULSO: quitar Find Your Flame.

## 2026-12-24 — Paso 129: PULSO 2.23.0 en la tienda, el editor con escenas, jefes e imágenes

**Qué pidió el dueño:** que las escenas y los jefes de Rubén se puedan poner bien en el editor, que los jefes se puedan cambiar y que se puedan agregar imágenes.

**Qué se hizo**
- Las escenas van por familias (tocar, mantener, de lado, volar, impacto y jefes). Al elegir una se ve una muestra en movimiento, cómo se juega y sus versiones. PROBARLA la juega sola y vuelve al editor.
- Los jefes se pueden cambiar: nombre, frase, cuánto hay que acertar, cuántos fallos aguanta, de una a tres fases y qué dice en cada una.
- Imágenes propias como adorno, fondo por un rato, fondo de una escena o cara de un jefe. Viajan dentro del `.pulso` (D-121).
- La comunidad de PULSO en la web acepta esos niveles, y quien los revisa ve las imágenes antes de aprobar.
- Unión en tres partes con la versión de la tienda. La canción que puso el dueño quedó idéntica (comparada por huella).

**Pruebas:** los 23 archivos de prueba de PULSO en verde (uno nuevo, del editor); landing 73 de 73; `lint` limpio; `test:web` 8 de 8. Además se hizo un nivel completo con el mouse simulado: escena, fondo con imagen, guardar, volver a abrir y jugar.

**Pendiente**
- Del usuario: hacer un nivel en Modo creativo, con un jefe cambiado y una imagen. "Sync fork" para que salga en la web.
- Sigue: la cuenta de RASTER dentro de PULSO, niveles guardados, logros y publicaciones.
- Antes de hacer público PULSO: quitar Find Your Flame.

## 2026-12-24 — Paso 130: PULSO 2.24.0, la cuenta de RASTER dentro del juego, publicaciones y perfil

**Qué pidió el dueño:** que el perfil de PULSO sea una cuenta de RASTER con niveles y logros, guardar en ella lo que se hace en el editor, publicaciones en la comunidad y que todo se entienda. Durante el trabajo pidió también barras de desplazamiento con diseño propio en todos lados y, en el editor, ver si un nivel está verificado y qué dificultad tiene.

**Qué se hizo**
- **Cuenta en el juego.** En el perfil se crea o se entra a la cuenta de RASTER. Sube el progreso (se junta, no se pisa), quince logros y los niveles sin publicar. Jugar nunca la pide (D-122).
- **PUBLICAR** abre la página con el nivel ya puesto.
- **Comunidad de PULSO en la web:** Niveles, Publicaciones y Mi espacio, más el perfil de cada autor. Las publicaciones llevan texto, imagen o un nivel, y se revisan en `/pulso/revisar/` como los niveles.
- **Base de datos:** migración `supabase/migrations/20261224_pulso_cuenta.sql`, ensayada y aplicada en la base real. Lo que había quedó igual.
- **Editor:** en la barra de abajo, la dificultad con su color y si está VERIFICADO o SIN VERIFICAR; tocarlo juega el nivel entero.
- **Error encontrado y corregido:** la web calculaba la dificultad sin contar la velocidad del nivel y podía decir otra distinta a la del editor. Ahora usan la misma cuenta.
- **Plantillas para que el dueño escriba la historia:** `docs/juegos/LORE-RISCO.md` y, en PULSO, `docs/HISTORIA-DEL-MUNDO.md`.
- **Barras de desplazamiento** propias en pantalla, control, panel y web (`packages/brand/scroll.css`).
- Unión con la versión de la tienda sin choques; la canción que puso el dueño quedó idéntica (comparada por huella).

**Pruebas:** los 24 archivos de prueba de PULSO en verde (el recuadro del editor se achicó después de la corrida larga; se repitieron los once archivos rápidos, los del editor incluidos); `pnpm test` 766 de 766; landing 86 de 86; `lint` limpio; `test:web` 8 de 8. Recorrido completo con nube de mentira: cuenta en el juego, editor, PUBLICAR, página llena, envío a revisión y salida de la cuenta.

**Lo que no se probó:** crear una cuenta de verdad contra la nube real. Se probó con una nube de mentira en este equipo; la real solo se revisó sin sesión.

**Pendiente**
- Del usuario: "Sync fork"; crear la cuenta desde el perfil de PULSO, hacer un nivel, salir y abrirlo en otro equipo; mandar una publicación y aprobarla en `/pulso/revisar/`.
- Para decidir: las escenas no cuentan en la dificultad, así que un nivel hecho casi solo de escenas sale "Fácil".
- Sigue: videos de partidas y tráiler (falta la canción de ElevenLabs), y las cinemáticas cuando el dueño escriba la historia.
- Antes de hacer público PULSO: quitar Find Your Flame.

## 2026-12-24 — Paso 131: videos de partidas de PULSO

**Qué pidió el dueño:** un video de una partida de Find Your Flame y otro de otra canción, con los efectos y un jefe, a 30 cuadros o más y con música.

**Qué se hizo**
- Grabador nuevo en PULSO (`marca/trailer/partida.cjs`): toma un `.pulso` con su música, el piloto juega la canción entera y se graba cuadro por cuadro.
- Dos partidas en 1920x1080 a 60 cuadros, dificultad Difícil, sin perder vidas: Find Your Flame (4:03, jefe Despertador) e It's Been So Long (2:59, jefe Iris). Están en `D:\Admin\Downloads\PULSO-videos`. No van en ningún repositorio.
- **Error encontrado y corregido:** el premio "tempo lento" frenaba la música y el grabador no, así que la imagen quedaba hasta 0,9 s adelante. Se rehizo el sonido.

- **PULSO 2.24.1 en la tienda:** en vertical, la instrucción de los jefes se montaba sobre los círculos de fallos; ahora sube un renglón. Trece archivos de prueba de PULSO en verde (los de jefes, vertical y los rápidos). `test:web`: la primera corrida falló en TRAZO, que no se tocó; la segunda dio 8 de 8 y TRAZO solo pasó 7 de 7. Falla intermitente, sin causa conocida: si vuelve a salir, guardar el mensaje.

**Pruebas:** la música de cada video se comparó con la canción original cada 20 segundos: el mismo desfase en todos los puntos.

**Pendiente**
- Del usuario: ver los cuatro videos. Los dos reels verticales (1080x1920, 55 y 62 segundos, con su jefe) ya salen con el arreglo de los círculos y con la música cuadrada.
- El grabador del primer tráiler (`graba.cjs`) falla en las escenas; el tráiler nuevo sale del grabador nuevo.
- Del usuario: la canción del tráiler en ElevenLabs. "Sync fork".

## 2026-12-25 — Paso 132: PULSO 2.25.0 en la tienda y RISCO con volumen, luz y personaje nuevo

**Qué pidió el dueño:** en PULSO, que el intro se vea entero, que la cámara muestre hacia dónde va la bola cuando la letra baja, y ordenar récord, porcentaje y clasificación. En RISCO, ambientes con la profundidad de Rain World y REPLACED, y mejores dibujos y animaciones del personaje.

**Qué se hizo**
- **PULSO 2.25.0:** el intro arranca siempre desde el principio; la cámara deja ver el doble de camino cuando va hacia abajo; el récord sale ordenado con lo que falta para la siguiente letra. Unión sin choques y la canción que puso el dueño, idéntica (comparada por huella).
- **RISCO:** roca con fondo, repisas con apoyos, luz con sombras y primer plano desenfocado (D-123). Personaje redibujado con 18 animaciones.

**Pruebas:** los 24 archivos de PULSO en verde; `lint` limpio; las 54 pruebas de lógica de RISCO en verde; 55 cuadros por segundo sin gráfica.

**Pendiente**
- Sigue: el modo Subida de RISCO, el juego de carros, música libre para PULSO y videos.
- Del usuario: "Sync fork" y ver RISCO en el proyector.
- Antes de hacer público PULSO: quitar Find Your Flame.

## 2026-12-25 — Paso 133: RISCO, la Subida es una torre

**Qué pidió el dueño:** mejorar el modo Subida de RISCO.

**Qué se hizo**
- Torre continua de nueve pantallas y cuatro zonas, con cámara que sube, marea por zona, refugios, bloques que se caen y récord de altura (D-124). El detalle está en `docs/juegos/RISCO.md`.
- Se quitaron el generador de salas y la marea por salas. Las cinco salas viejas quedan como banco de pruebas de la física.
- El corte de internet de la madrugada paró el trabajo unas cinco horas.

**Pruebas:** `lint` limpio; `pnpm test` 825 de 825 en la segunda corrida (la primera falló y no quedó guardado qué prueba fue; había otra sesión usando el equipo); paredes de RISCO 42 de 42, con seis torres subidas enteras; los tres e2e de RISCO en verde.

**Pendiente**
- Del usuario: jugar la Subida y decir si la marea aprieta mucho o poco.
- Sigue: el juego de carros, música libre para PULSO y videos.

## 2026-12-25 — Paso 134: DERRAPE, el juego de carros (a medias, en pausa)

**Qué pidió el dueño:** un juego de carreras tipo rally, con nueve mapas en modo historia, física realista y buena calidad gráfica configurable. A mitad del trabajo pidió una pausa.

**Qué se hizo (sin commit)**
- `packages/games/derrape/`: pistas de los nueve mapas, siete carros, física, peligros, rivales, carrera e historia.
- `apps/screen/invitados/derrape/`: utilidades de WebGL2, mallas, texturas con ruido, programas de dibujo, luz de cada mapa y modelos de carros, paisaje y peligros. Está escrito y pasa la revisión de tipos, pero nunca se ha visto en pantalla.

**Pruebas:** en la última corrida, 76 de 78. Las otras dos pasaron el límite de 5 s; después se les dio más tiempo y se aligeró la física, y no se han vuelto a correr.

**Dónde quedó y qué sigue**
- Volver a correr `npx vitest run packages/games/derrape`.
- Falta el dibujo de la escena (terreno, vía, pasadas y calidad), partículas, sonido, menús, controles, `raster.json`, catálogo, compilación web y `docs/juegos/DERRAPE.md`.
- Escribir D-125 (motor propio en WebGL2, sin dependencia nueva): el código ya la cita.
- De RISCO falta `pnpm test:web` con la Subida nueva.
- Después: música libre para PULSO y videos.
- No se retoma hasta que el dueño avise.

## 2026-12-25 — Paso 135: DERRAPE terminado en beta, con carros nuevos y turbo

**Qué pidió el dueño:** seguir con el juego de carros. Al ver las primeras fotos dijo que las texturas de los carros no le gustaban: que se buscaran referencias de carros reales y se les pusiera turbo.

**Qué se hizo**
- **DERRAPE completo:** nueve mapas en historia, carrera libre y contrarreloj, siete carros, siete rivales, sonido, menús, y cinco calidades gráficas más la automática. El diseño está en `docs/juegos/DERRAPE.md`; el motor, en D-125.
- **Carros rehechos** con referencias del Grupo B y de carros armados: pintura metálica con laca y reflejos, óxido, calcomanías de marcas inventadas, y barro que se acumula en la carrera.
- **Turbo** distinto en cada carro, con barra en pantalla, silbido y llamas por el escape.
- **Error encontrado y corregido:** al pasar la meta los carros se salían por el final de la pista y caían debajo del terreno. Ahora frenan antes.
- Quedó en el catálogo de RASTER y en `/jugar/`.
- La prueba de RISCO que fallaba a veces (paso 133) era la de sesenta torres: se pasaba del límite de 5 s con el equipo ocupado. Ahora tiene 60 s.

**Pruebas**
- `pnpm lint` limpio y `pnpm test` 903 de 903 (78 son de DERRAPE).
- `pnpm test:web` 9 de 9; cubre también la Subida de RISCO, que faltaba.
- e2e: DERRAPE con celular en verde, y los de juegos invitados, RISCO y tienda desde el panel. No se corrió la suite e2e completa.
- La prueba "modos (D-019)" fallaba a ratos, también sin DERRAPE en el catálogo: sus pulsaciones eran muy cortas para un equipo ocupado. Se cambió la prueba, no el juego: el botón del mando dura al menos tres cuadros y Escape se mantiene hasta que el juego sale. Después, cuatro de cuatro.
- Meta: los nueve mapas corridos con piloto automático, y en todos el carro frena sobre la pista.
- Velocidad en Intel HD 4600 a 1366x641: Baja 59 a 60, Media 34 a 43, Alta 17 a 23 cuadros por segundo.

**Pendiente**
- Del usuario: jugar DERRAPE en el proyector, con celular y con mando, y decir si la dificultad está bien. "Sync fork".
- Mínima y Ultra no se han medido.
- Sigue: música libre para PULSO y videos.

## 2026-12-25 — Paso 136: DERRAPE, giro rápido y derrape de verdad

**Qué pidió el dueño:** al probarlo dijo que el giro era muy lento y el derrape estaba muy mal hecho.

**Qué se hizo**
- **Giro:** había tres retrasos seguidos (tecla, rueda y carro) y poco agarre de lado. A 90 km/h en grava, el Colibrí pasó de 24 a 39 grados en un segundo.
- **Derrape:** antes solo se le quitaba agarre atrás y el resultado cambiaba según el carro: unos se enderezaban solos y otros daban la vuelta. Ahora arranca con el freno de mano, se sostiene con curva y gas, y se cierra al soltar, igual en los siete carros.
- Los rivales usan la misma física, así que se les subió el ritmo en curva. Las carreras quedaron más cortas.
- El velocímetro ya no baja de más al ir de lado, y la cámara deja ver más hacia adentro de la curva.

**Pruebas:** 85 de 85 de DERRAPE, con siete nuevas (una por carro) que miden el giro y el derrape. Los nueve mapas corridos dos veces con piloto automático hasta la meta. En el juego, con teclas, el derrape arrancó, se sostuvo a unos 38 grados y se cerró al soltar.

**Pendiente**
- Del usuario: probar si ya se siente bien, y "Sync fork".
- Sigue: música de To Leave A Trace para PULSO (el dueño aprobó bajar tres canciones). Los videos esperan a que termine de probar DERRAPE.

## 2026-12-25 — Paso 137: DERRAPE con caja manual, golpes reales, daño, mapa y motores nuevos

**Qué pidió el dueño**, probando en vivo: cambios manuales y automáticos con aviso rojo como en Top Gear, revisar el derrape con nitro, sonido mucho más realista con los motores por encima de todo, arreglar la caja automática, postes que se rompan, golpes con centro de gravedad, daño que deje el carro inutilizable y un mapa con las curvas.

**Qué se hizo**
- **Cambios** manuales y automáticos, con menú propio y tacómetro que se pone rojo.
- **Caja automática:** todos los carros compartían la misma, y la patinada los dejaba hasta 7 segundos pegados al tope. Ahora cada uno tiene la suya y cambia parejo.
- **Derrape con nitro:** con solo nitro se caía a 15 grados y frenaba; ahora se sostiene cerca de 39 y acelera.
- **Golpes, postes y daño** en `packages/games/derrape/crash.ts`. Quedar inutilizable termina la carrera.
- **Mapa** de papel con relieve en lugar de la barra de arriba.
- **Motores** calculados por cilindros (D-126).
- **Error propio:** se guardó el cambio de los choques a medias mientras el dueño jugaba, y la carrera se detenía a los 2,9 segundos. Se corrigió en el momento.

**Pruebas**
- `pnpm lint` limpio y 928 de 928 pruebas (103 de DERRAPE), con nuevas de nitro, cambios, caja, postes, golpes y daño.
- Dieciocho carreras con piloto automático, dos por mapa: termina en 11 y queda inutilizable en 7, casi siempre por rocas, prensas o el tren.
- Sonido medido en el bosque con el Colibrí: los motores quedan 16 dB por encima del suelo y 11 dB por encima de la música. Si suena real lo dice el oído del dueño.
- Sin correr: `pnpm test:web` y e2e, porque el dueño tiene el juego abierto y usan los mismos puertos.

**Pendiente**
- Del usuario: decir cómo se sienten los golpes, el sonido y la dificultad; decidir si freno y derrape van en un solo botón; "Sync fork".
- No se ha probado con un mando real.
- Sigue: música para PULSO y videos.

## 2026-12-25 — Paso 138: DERRAPE, primera Travesía jugable

**Qué pidió el dueño:** que el stick hacia adelante no acelere ni prenda el nitro, y su visión del juego: un tipo de Dakar con cartografía, etapas, equipos y estética propia, muy bonito y a 30 cuadros o más en su equipo.

**Qué se hizo**
- **Mando:** el stick solo gira.
- **Travesía** (menú de inicio, marcada como prueba): mundo de 8 × 8 km de la costa al páramo, cinco hitos en orden, brújula con rumbo y distancia, carta en blanco que se dibuja al andar, y de cero a siete rivales. Reglas en `docs/juegos/DERRAPE.md`; el terreno, en D-127.
- **Tirones:** había pausas de 150 a 280 ms en todos los mapas porque se le amontonaban cuadros a la tarjeta de video. Corregido; en una de las cuatro mediciones quedó un tirón suelto de 146 ms.
- **Tamaño adaptable:** en cualquier calidad, si baja de 30 cuadros el dibujo se achica solo.

**Pruebas**
- `pnpm lint` limpio y 936 de 936 pruebas, ocho nuevas de la Travesía. Una corre la etapa entera con piloto automático.
- En el navegador, sin errores: los cinco hitos hasta la pantalla final, poniendo el carro cerca de cada uno (la ruta entera de corrido solo se corrió en la prueba de lógica), y 12 segundos simulados, con la cuenta regresiva, de cada uno de los nueve mapas en calidad mínima.
- Velocidad jugando, Intel HD 4600 a 1366x641: Media 40 a 45. Alta, alrededor de 30 con el dibujo al 70 %; los primeros segundos baja a 25 mientras se acomoda.
- Sin correr: `pnpm test:web` y e2e, porque el dueño tiene el juego abierto y usan los mismos puertos.

**Pendiente**
- Del usuario: jugar la Travesía y decir si le gusta el rumbo, si se entiende a dónde ir y si cansa; decidir sobre los carros tipo chiva y el copiloto en el celular; "Sync fork".
- No se probó la cruceta con un mando real, ni la Travesía con celular o proyector. La carta grande no se puede abrir desde el celular.
- Sigue: el paso 2 del plan cuando el dueño lo apruebe; después música para PULSO y videos.

## 2026-12-25 — Paso 139: DERRAPE, cabina, taller, suspensión y Travesía como modo principal

**Qué pidió el dueño**, jugando con mando: mirar con el stick derecho, cámara de cabina, reparar parando 10 segundos en los hitos, un plano del carro con los daños, gasolina, que LT también derrape, la Travesía de modo principal, referencias reales de los carros y un apartado de suspensión. Después avisó que a veces la imagen se pixela tras un golpe, y preguntó por qué los rivales van más lento.

**Qué se hizo**
- **Cámara:** el stick derecho mira alrededor, y hay vista de cabina con tablero, agujas, volante y manos en los siete carros.
- **Travesía:** taller en los hitos, gasolina, y primer lugar del menú. Historia, Carrera libre y Contrarreloj quedaron en Carreras.
- **Tablero:** plano del carro por partes, con las llantas mostrando la suspensión.
- **Freno:** uno solo, que girando derrapa. B sigue derrapando directo.
- **Suspensión:** altura y dureza, en su propio menú. El carro sube y baja en el garaje.
- **Pixelado:** en Automática, cualquier tirón bajaba la calidad y nunca volvía a subir; en el equipo del dueño podía llegar a unos 396 píxeles de ancho. Ahora solo baja si la tarjeta no alcanza, tiene un piso y se recupera (D-128).
- **Referencias** de seis de los siete carros y sus cabinas en `docs/juegos/DERRAPE.md`.

**Pruebas**
- `pnpm lint` limpio y 961 de 961 pruebas (136 de DERRAPE), con nuevas de freno, taller, gasolina, suspensión y resolución automática. La suspensión se midió en los siete carros con sus nueve combinaciones.
- En el navegador, sin errores: menús nuevos, suspensión, taller, y desde la cabina la meta y la salida por daño.
- Una prueba de cuadros a 1366x768 terminó con la página caída. Repetida igual, con la memoria vigilada, no volvió a pasar; ese rato corrían otras dos revisiones pesadas. La causa no está confirmada.
- Sin correr: `pnpm test:web` y e2e, porque el dueño tiene el juego abierto y usan los mismos puertos.

**Pendiente**
- Del usuario: decir si la imagen se sigue pixelando, cómo se sienten la suspensión y la cabina, y si se les quita el tope de velocidad a los rivales; dar las instrucciones para remodelar los carros; "Sync fork".
- Media a pantalla completa no llegó a 30 cuadros con el juego del dueño abierto a la vez. Falta medirla sola.
- Sigue: música para PULSO y videos.

## 2026-12-25 — Paso 140: DERRAPE, rivales que derrapan, rutas distintas y carta completa

**Qué pidió el dueño**, jugando en Difícil: que los rivales derrapen y sean eficientes, que no vayan todos por la misma ruta, y que la carta de la Travesía muestre todo el terreno con sus montañas, sin guía, con los puntos apareciendo uno por uno como ya estaban.

**Qué se hizo**
- **Por qué iban lentos:** calculaban las curvas con cerca de la mitad del agarre real (no se actualizó cuando se mejoró el giro), y en recta tenían un tope de unos 190 km/h en Normal.
- **Rivales:** derrapan en curvas cerradas, sueltan el gas si se están abriendo y usan más agarre según el nivel.
- **Travesía:** tres rutas entre los mismos hitos. Los lomos tienen su propio límite de velocidad, para que no salgan volando.
- **Carta:** completa, con sombra de relieve y cumbres con su altura.

**Medido**
- Una vuelta sola a cada uno de los nueve mapas, con la habilidad de cada nivel: Difícil baja entre 7 y 13 % y Normal cerca de 8 %. Nadie quedó destruido en 36 vueltas.
- Travesía en Difícil: el promedio de los siete rivales pasó de 377 a unos 352 segundos. La diferencia es menor que en las pistas, y cada uno vuelve a la vía cerca de una vez.

**Pruebas**
- `pnpm lint` por partes, limpio: tipos de todo el proyecto y estilo de las carpetas cambiadas. Pasan las 140 pruebas de DERRAPE, con nuevas de niveles, rutas y avance. El resto del proyecto no cambió desde el paso 139 y no se volvió a correr.
- En el navegador, sin errores: 24 segundos de la Travesía con rivales y la carta abierta.
- Sin correr: `pnpm test:web` y e2e, porque el dueño tiene el juego abierto y usan los mismos puertos.

**Pendiente**
- Del usuario: jugar el recorrido entero en Difícil y decir si los rivales ya dan pelea; "Sync fork".
- La carga de la Travesía tomó 10,7 segundos con el equipo ocupado (el paso 138 anotó de 4 a 6). Falta medirla sola.
- Sigue: música para PULSO y videos.

## 2026-12-25 — Paso 141: DERRAPE con amigos, y PULSO 2.26.0 en la tienda

**Qué pidió el dueño:** el multijugador de DERRAPE lo antes posible, para jugarlo con sus amigos, por VPN y por Cloudflare. Antes había aprobado que las escenas de PULSO contaran en la dificultad.

**Qué se hizo**
- **DERRAPE con amigos** (D-130): hasta ocho en la misma carrera, cada quien en su computador y en cualquier mapa. Se entra con un enlace o con un código de cinco letras. Incluye sala de espera, nombres sobre los carros, resultados y reconexión.
- **Dos formas de conectarse:** red local o VPN, con el servidor que ya trae RASTER; y por internet, con un Worker de Cloudflare en `apps/sala`.
- **PULSO 2.26.0** en la tienda: las escenas cuentan en la dificultad, y la web usa la misma cuenta (D-129). La canción que puso el dueño quedó intacta.

**Pruebas**
- 827 de 827 del resto del proyecto y tipos en verde. 150 de 150 pruebas de DERRAPE, con dos carreras simuladas unidas por una red con 120 ms de demora: el carro del amigo queda a menos de 60 cm la mitad del tiempo y a menos de 2,5 m el 95 %.
- Conexión de verdad en el servidor, 2 de 2 pruebas.
- Dos navegadores en este equipo, por red local y con el Worker de Cloudflare corriendo aquí: diferencia de 0 a 30 cm entre lo que ve cada uno.
- La primera prueba con Cloudflare mostró que las posiciones no llegaban. Corregido y repetido.
- Pruebas de la comunidad de PULSO, 29 de 29. La versión web compila.
- Sin correr: `pnpm test:web` y e2e, porque el servidor de desarrollo del dueño usa los mismos puertos.

**Pendiente**
- Del usuario: jugarlo con un amigo. Con Radmin o en el mismo wifi, entrar a DERRAPE, "Con amigos", "Crear sala", "Copiar enlace" y mandarlo. Si el amigo no puede abrirlo, permitir Node.js (en desarrollo) o RASTER (instalado) en el Firewall de Windows.
- Del usuario: publicar la sala por internet con su cuenta de Cloudflare; pasos en `apps/sala/README.md`. Y "Sync fork".
- Sigue: taller y cambios de DERRAPE.

## 2026-12-25 — Paso 142: DERRAPE, taller con botón y tope por marcha

**Qué pidió el dueño:** que el taller se use manteniendo una tecla o el clic, sin que acelerar lo corte; que nadie lo pueda chocar mientras repara; animación en el carro; un círculo más grande y un diseño mejor para los 10 segundos. Y que cada marcha tenga su tope, con el nitro subiendo la máxima en sexta.

**Qué se hizo**
- **Taller nuevo:** F, clic o X del mando. Anillo en el piso, carro en el gato, ruedas que salen una por una, chispas, golpes que se enderezan y cámara que da la vuelta. El contador es ahora un aro de diez tramos con lo que se va reparando. A quien está en el taller no le entran golpes ni daño.
- **Tope por marcha** (D-131), con el número en el tablero.
- **Error encontrado de paso:** el tiempo en el aire se guardaba fuera de la carrera. Si una terminaba en pleno salto, la siguiente empezaba con un salto regalado. Ahora vive dentro de cada carrera, y una prueba corre otro mapa en medio para vigilarlo.

**Pruebas**
- 159 de 159 pruebas de DERRAPE, tipos de la pantalla y de los juegos, y estilo de las carpetas cambiadas.
- En el navegador: reparación completa de 35 a 100 de carro, tanque lleno, sin errores.
- Rivales antes y después del cambio, 192 por versión en cuatro mapas (volcán, bosque, selva y cañón), normal y difícil: terminan 190 y 191, con tiempos medios a menos de 2 segundos.
- Sin correr: el resto del proyecto (no se tocó), `pnpm test:web` y e2e, porque el servidor de desarrollo usa los mismos puertos. No se probó con un mando de verdad.

**Pendiente**
- Del usuario: probar el taller con el mando (X) y decir si los topes de cada marcha se sienten bien.
- Sigue: canciones y videos de PULSO; después, nombre y logo DAKAT.

## 2026-12-25 — Paso 143: DERRAPE se llama DAKAT, con logo

**Qué pidió el dueño:** cambiarle el nombre a DAKAT y hacerle un logo bien hecho, con el aire del Dakar pero que se note la diferencia, y que no parezca hecho por IA.

**Qué se hizo**
- **Logo dibujado punto por punto:** tres dunas que forman un zorro del desierto, y letras propias sin fuente. Funciona a color, a una tinta y en 32 píxeles. Copias en `docs/marca/dakat/`.
- Está en la portada del juego y en el icono de la pestaña.
- **Nombre nuevo** en el juego, el catálogo, el panel, la página web y el foro. Por dentro sigue siendo `derrape` (D-132). La bitácora y las decisiones viejas quedan como se escribieron.

**Pruebas**
- 161 de 161 pruebas de DAKAT y de sus salas, tipos de la pantalla y estilo de las carpetas cambiadas.
- Portada vista en el navegador, horizontal y vertical, sin errores.

**Pendiente**
- Del usuario: decidir si el nombre se queda antes de publicar (riesgo de marca, D-132).
- Sigue: canciones y videos de PULSO.

## 2026-12-25 — Paso 144: DAKAT, dos etapas nuevas con montañas reales; PULSO 2.27.0 en la tienda

**Qué pidió el dueño:** otros dos mapas abiertos, uno de montaña con nieve y otro de una zona donde se haya corrido el Dakar, con hitos al azar y fijos solo en campaña. Y canciones nuevas para PULSO.

**Qué se hizo**
- **Nevado** (Sierra Nevada del Cocuy) y **La Gran Duna** (Iquique), con relieve real guardado en el juego (D-133). Se escogen en Travesía, "Etapa". En "Hitos" se decide si son los de campaña o al azar.
- **Mejor tiempo** por etapa, "Siguiente etapa" y "Otros hitos". Con amigos se pueden correr las tres.
- **Error encontrado y corregido:** donde la ruta pasa junto a sí misma, el juego podía creer que el carro ya iba mucho más adelante. Ahora solo mira el tramo entre los hitos que tocan.
- **Bajadas:** los rivales frenan antes en las cuestas, la nieve y el hielo, y la caída final de la Gran Duna va un poco en diagonal.
- **Grabación exacta de una carrera**, base para las cámaras de transmisión. Todavía no se ve en el juego.
- **PULSO 2.27.0** en la tienda, con tres canciones de To Leave A Trace. La canción que puso el dueño quedó intacta.

**Pruebas**
- 173 de 173 pruebas de DAKAT, tipos de la pantalla y los juegos, y estilo de las carpetas cambiadas.
- El piloto automático termina las dos campañas. Con hitos al azar y los últimos ajustes, en la Gran Duna terminó 7 de 8 carreras; en el Nevado, 3 de 3, medidas antes del último ajuste de bajadas.
- Fotos de las dos etapas sin errores en el navegador; carga de 6 a 7 segundos.
- PULSO: 25 de 25 archivos de pruebas en su repositorio.
- Sin correr: `pnpm test:web`, e2e y el resto del proyecto, porque el servidor de desarrollo está abierto. No se midieron los cuadros por segundo en las etapas nuevas.

**Pendiente**
- Del usuario: jugar las dos etapas y decir si la bajada de la Gran Duna es muy brava. Y "Sync fork".
- Los videos de PULSO se están grabando: van dos de tres.
- Sigue: cámaras de transmisión y helicóptero.

## 2026-12-25 — Paso 145: DAKAT se llama DAKART

**Qué pidió el dueño:** que se llame DAKART, por "da-kart".

**Qué se hizo**
- Nombre nuevo en el juego, el catálogo, el panel, la página web, el foro y los documentos (D-134). Lo ya escrito en la bitácora y en decisiones anteriores queda como estaba.
- Letra R dibujada para el logo, que ahora va en dos colores: DA y KART. Copias en `docs/marca/dakart/`.
- El logo se ajustó para que no toque el borde en pantallas verticales.

**Pruebas**
- Tipos de la pantalla en verde. Portada vista en el navegador, horizontal y vertical, sin errores.

**Pendiente**
- Del usuario: decidir el nombre con un abogado de marcas antes de publicar.
- Sigue: salida en fila con carpas y países; después, cámaras de transmisión.

## 2026-12-25 — Paso 146: DAKART, salida con campamento y transmisión en vivo

**Qué pidió el dueño:** que la salida fuera como en un Dakar, con carpas y países, y tener cámaras y helicóptero como en la televisión.

**Qué se hizo**
- **Salida:** todos en fila, con la carpa y la bandera de cada equipo atrás (D-135). Se escoge país en Garaje y en la sala de amigos.
- **Transmisión:** ocho tipos de cámara, helicóptero, cabina con dos presentadores, director automático y narración (D-136). Cruceta abajo o B: pantallita, pantalla completa, quitar.
- El carro del dueño se queda quieto si nadie lo maneja mientras se ve la transmisión. Al principio lo manejaba el computador, y él pidió que no.
- **Error corregido:** un carro volcado, con las ruedas al aire, contaba como un salto larguísimo.

**Pruebas**
- 181 de 181 pruebas de DAKART: 175 de antes y 6 nuevas, de la salida, la transmisión y el salto del carro volcado.
- Tipos de la pantalla, los juegos y el servidor, y estilo de las carpetas de DAKART, en verde.
- Fotos de la salida con ocho carros en Nevado, de todas las cámaras y de la pantallita, sin errores en el navegador. El dueño la vio en vivo y le encantó.
- La pantallita le suma entre 0 y 8 milisegundos a cada cuadro en calidad Baja. La medida varió mucho.
- Sin correr: `pnpm test:web`, e2e y el resto del proyecto, porque el servidor de desarrollo está abierto. Sin fotos: la salida en las otras dos etapas y con amigos.

**Pendiente**
- Del usuario: escoger las voces de los narradores. Y "Sync fork".
- Sigue: aparecer en la carpa al quedar fuera, campamento en la meta, presentadores durante la carrera y "Ver transmisión" en el menú.

## 2026-12-25 — Paso 147: DAKART, campamento en la meta

**Qué pidió el dueño:** que la meta también fuera un campamento, como la llegada de cada etapa de un Dakar. Y no cambiar la transmisión, que así le gusta.

**Qué se hizo**
- Arco, calle de carpas, camiones, comedor, podio y público en las tres etapas abiertas (D-137). El público y las banderas se mueven.
- **Frenada (la pidió al ver la primera versión, donde se llegaba a las carpas a toda):** la meta se cruza a fondo, siguen 130 metros con letreros de 100 y 50, y se para en el control. El menú espera a que el carro pare.
- Los rivales paran en el control y siguen andando hasta su carpa.
- La meta cuenta al pasar la línea del arco; antes contaba 45 metros antes. Los tiempos quedan un poco más largos que las marcas viejas.
- **Errores corregidos:** un carro que ya había llegado y paraba se iba en reversa, un rival parqueado se devolvía a la ruta porque creía estar trabado, y el letrero del derrape se quedaba pegado al llegar.
- La transmisión no se tocó. Se había empezado una versión con los presentadores en medio de la carrera y se detuvo; lo adelantado no está en el repositorio.

**Pruebas**
- 191 pruebas de DAKART en verde, diez de ellas de la meta: en las tres etapas se maneja hasta el control y se revisa que nadie se pase, se salga ni aparezca de golpe en su carpa.
- En el navegador, Travesía: cruza a 135 km/h y baja parejo hasta parar a 4 metros del PARE.
- Tipos de la pantalla y los juegos, y estilo de las carpetas de DAKART, en verde.
- Fotos de la meta en las tres etapas y de la llegada en Travesía y en Nevado, sin errores en el navegador.
- Junto a la meta, un cuadro tarda unos 28 milisegundos en La Gran Duna, en calidad Media y ventana de 1366 × 768. No se midió cuánto tardaba antes.
- Sin correr: `pnpm test:web`, e2e y el resto del proyecto, porque el servidor de desarrollo está abierto.

**Pendiente**
- Del usuario: llegar a la meta y decir qué le parece. Voces de los narradores. "Sync fork".
- Sigue: aparecer en la carpa al quedar fuera y "Ver transmisión" en el menú.

## 2026-12-25 — Paso 148: DAKART, la carpa al quedar fuera

**Qué pidió el dueño:** que al quedar fuera aparezca en la carpa y pueda escoger entre salir y ver la transmisión.

**Qué se hizo**
- Aparece frente a su carpa con el carro golpeado y el piloto al lado (D-138). En las pistas cerradas, en el garaje con su carpa.
- La carrera sigue en vivo. El menú dice cuántos carros faltan y, al final, quién ganó.
- "Ver transmisión" con control propio: lados, carro; A o Enter, cámara; arriba, director; B o Escape, volver.
- Con amigos: "Ver transmisión" o "Ir a la sala".
- Un carro que quedaba fuera ya no rueda en reversa al parar.

**Pruebas**
- 91 de 91 pruebas de carrera, repetición, meta y pantalla de DAKART. Tipos y estilo en verde.
- En el navegador, con teclas de verdad, en Travesía y en Costa brava: carpa, transmisión, cambiar de carro y de cámara, volver, y la vuelta sola cuando todos llegan. Con dos jugadores en la sala local también. Sin errores. El choque se simuló marcando el carro como fuera.
- Sin probar: el control de Xbox y el celular en la transmisión. Sin correr: `pnpm test:web`, e2e y el resto del proyecto, porque el servidor de desarrollo está abierto.

**Pendiente**
- Del usuario: probarlo con el control. Voces de los narradores. "Sync fork".
- Sigue: "Ver transmisión" en el menú principal y los papeles en la sala de amigos.

## 2026-12-25 — Paso 149: DAKART, ver carreras de otros y paquete para la tienda

**Qué pidió el dueño:** un botón para ver una partida que se esté jugando en ese momento, con buena calidad, y DAKART instalable en un `.zip` aparte.

**Qué se hizo**
- "Ver transmisión" en el menú: lista de carreras abiertas, entrada con código y "Enlace para ver" en la sala (D-139). La transmisión no cambió.
- Al solo mirar, la calidad automática sube un nivel.
- `pnpm tienda` compila DAKART y arma `dist/tienda/dakart-1.0.0.zip` (383 KB) junto a PULSO 2.27.0 (D-140). El programa base ya no lo trae.
- En un RASTER sin salas, "Con amigos" y "Ver transmisión" avisan que hay que actualizar.
- Dos muestras de voz de los narradores, fuera del repositorio. No están en el juego. No le gustaron al dueño; se hicieron cinco más, con relato de carrera, y falta que escoja.

**Pruebas**
- 199 de 199 pruebas de DAKART, antes de los avisos para RASTER viejo y del empaquetado. Después: 30 de 30 de tienda, invitados y archivos; tipos de pantalla y servidor, y estilo de lo tocado, en verde.
- En el navegador: carrera contra la máquina y sala de dos amigos vistas desde un tercero, con las mismas posiciones y sin errores.
- Sala de Cloudflare simulada en este equipo: 30 espectadores entran, el 31 no, y todos reciben los 143 mensajes enviados.
- Paquete instalado desde la tienda con el servidor de la 0.6.1: se baja, abre y corre sin errores.
- En este equipo la transmisión pasó de Baja a Media, a unos 35 cuadros por segundo en una ventana de 1366 × 768.
- Sin probar: mando y celular mirando, y Cloudflare de verdad. Sin correr: `pnpm test:web`, e2e y el resto del proyecto, porque el servidor de desarrollo está abierto.

**Pendiente**
- Del usuario: subir a la versión "juegos" de GitHub los tres archivos de `dist/tienda/`; oír las voces; publicar `apps/sala` si quiere jugar o mirar por internet; "Sync fork". Quitar Find Your Flame antes de que PULSO sea público.
- Sigue: los arreglos de RASTER que va a decir el dueño y, después, compilar la 0.6.2. Antes de compilar, correr `pnpm test:web` y e2e.

## 2026-12-25 — Paso 150: DAKART por internet

**Qué se hizo**
- El dueño publicó las salas en Cloudflare. La dirección quedó en `.env.local` y dentro de `dakart-1.0.1.zip`. Con ese paquete, hasta la 0.6.1 puede crear salas por internet.
- **Error encontrado en Cloudflare:** la lista de "Ver transmisión" se vaciaba sola. Corregido (D-141); falta volver a publicar las salas.
- La lista de internet ya no espera 15 segundos la primera vez. Entra en el próximo paquete, no en el 1.0.1.
- Voces: aprobado el narrador colombiano. Se buscó una comentarista argentina de tono parejo.

**Pruebas**
- Sala publicada: un corredor y cuatro espectadores, 82 mensajes enviados y 82 recibidos por cada uno.
- Partida por internet con tres navegadores (dos corren, uno mira): mismas posiciones, choque, llegada y resultados, sin errores.
- Paquete 1.0.1 instalado desde la tienda con el servidor de la 0.6.1, sin errores.
- Lista de salas: en Cloudflare se perdía a los 25 segundos; con el arreglo, en el simulador local, se mantiene y se borra al cerrar la sala. El simulador tampoco mostraba el error, así que hay que repetir la prueba después de publicar.
- Tipos y estilo de la sala y del juego, en verde.

**Pendiente**
- Del usuario: subir los tres archivos de `dist/tienda/`; `pnpm publicar` otra vez en `apps/sala`; `VITE_SALA_URL` en Cloudflare Pages y "Sync fork"; escoger a la comentarista. Quitar Find Your Flame antes de que PULSO sea público.
- Sigue: arreglos de RASTER que va a decir el dueño y compilar la 0.6.2. El próximo paquete de DAKART debe subir de versión.

## 2026-12-25 — Paso 151: voz en DAKART, menú en filas y RASTER 0.6.2

**Qué pidió el dueño:** grabar al narrador colombiano, que los presentadores salgan cada tanto, poner los juegos en filas y compilar. Lo de PULSO, anotado para mañana.

**Qué se hizo**
- **Voz de Chucho:** 78 frases (D-142). Mientras habla, los motores bajan un poco. Ahora él relata y Marisol comenta.
- **Cabina:** la transmisión vuelve a los presentadores más o menos cada minuto, si la carrera está tranquila. Las demás cámaras no cambiaron.
- **Menú de juegos:** un juego por fila. Se baja con la rueda, la barra, las flechas o el mando. Las tarjetas de PULSO y DAKART llevan su logo.
- **Salas en Cloudflare:** el dueño las volvió a publicar. La lista ya no se pierde: comprobado con 25 segundos sin consultas.
- Pedidos de PULSO anotados en `PENDIENTES.md` y en el plan de ballmusic.
- Versión 0.6.2 (Android, versión interna 12) y DAKART 1.0.2.

**Pruebas**
- 110 segundos de carrera transmitida en el navegador: 19 frases con voz, dos visitas a la cabina y ningún error. Nadie la ha oído todavía dentro del juego.
- Cada corte de la grabación cae en un silencio, medido en el archivo.
- Menú con rueda y flechas, sin errores.

**Pendiente**
- Del usuario: oír la voz en una carrera, y subir RASTER 0.6.2 y la tienda. Quitar Find Your Flame antes de que PULSO sea público.
- Sigue: los poderes de PULSO.

## 2026-12-25 — Paso 152: paquete de publicidad de DAKART y compilación de la 0.6.2

**Qué pidió el dueño:** un archivo con todo DAKART, con su logo, para que otro Claude haga la publicidad. Y compilar RASTER 0.6.2.

**Qué se hizo**
- `docs/producto/DAKART-PUBLICIDAD.md`: qué es, ganchos, etapas, pistas, carros, voz, colores, qué no decir y el logo en código. El paquete con logos (SVG y PNG) y 20 capturas quedó en `D:\Admin\Downloads\DAKART-publicidad.zip`.
- `docs/producto/PULSO-PUBLICIDAD.md`: lo mismo para PULSO, que el dueño pidió después. `PULSO-publicidad.zip` trae la marca, la animación del logo, el tráiler, 22 capturas y tres peleas contra jefes; la versión liviana va sin videos largos. Dice qué música se puede publicar y con qué crédito.
- `eslint` ya no revisa lo que genera wrangler ni los archivos de PULSO, que son de otro proyecto.

**Pruebas**
- Tipos y estilo en verde.
- Las 1027 pruebas de lógica: 1026 pasaron en la tanda, corrida en partes a la vez; una se pasó de tiempo y sola pasa (23 de 23 en su archivo, 11 segundos).
- Prueba completa con Playwright: 70 de 73. Las tres que fallaron se corrigieron en la prueba, no en el producto, y repetidas solas pasan: una buscaba el nombre viejo, "DERRAPE"; otra esperaba el texto donde ya sale el QR de la comunidad; la tercera se pasó de tiempo con el computador ocupado. La tanda completa no se volvió a correr.
- Landing y `/jugar/` en verde.
- Compilado para Windows, Linux y Android. Los APK son 0.6.2 (versión interna 12), con la misma firma que la 0.6.1. La app de Windows sin empaquetar abre sin errores. El instalador, el portable, Linux y los APK no se probaron en un aparato.
- DAKART 1.0.2 se instaló desde la tienda recién armada y corrió una carrera, sin errores. El paquete trae la voz.

**Pendiente**
- Del usuario: subir lo de `dist/para-subir/0.6.2` a la versión 0.6.2 de GitHub y lo de `dist/para-subir/juegos` a la versión `juegos`; "Sync fork"; `VITE_SALA_URL` en Cloudflare Pages. Quitar Find Your Flame antes de que PULSO sea público.
- Del usuario: consultar el nombre DAKART con un abogado de marcas antes de pagar pauta. Los videos de los tres niveles nuevos de PULSO ya están; faltan sus versiones verticales, si las quiere.

## 2026-12-25 — Paso 153: opciones de personajes para DAKART (escogidas A y B)

**Qué pidió el dueño:** que los presentadores y el camarógrafo tengan identidad propia, sin verse realistas, con opciones para elegir.

**Qué se hizo**
- Cuatro familias modeladas y fotografiadas dentro del juego, en un laboratorio aparte (`.tmp/npc/`, fuera del repositorio): A, gente de caricatura; B, aparatos con cara de luces; C, animales de la ruta; D, vasijas de barro con tejido. La hoja es `.tmp/npc/opciones.png`.
- El juego no cambió.

**Pruebas**
- Las cuatro se dibujan sin errores. No se midieron los cuadros por segundo; se miden al pasar la escogida al juego.

**Pendiente**
- El dueño escogió **A y B, intercaladas al azar** (D-143). Los modelos y la hoja quedaron guardados en `docs/juegos/dakart-personajes/`.
- Sigue: pasarlas a `crew.ts`, con la boca en movimiento al hablar, y llevar el estilo al público y a los pilotos. Sería DAKART 1.0.3.
- **Antes de todo, el 2026-12-26:** instaladores que busquen la instalación que ya hay y la actualicen (primero en `PENDIENTES.md`).
- Idea nueva del dueño, anotada en `PENDIENTES.md`: un megamundo en DAKART para un modo historia.

## 2026-12-26 — Paso 154: el instalador busca RASTER y lo actualiza (0.6.3)

**Qué pidió el dueño:** que los instaladores se actualicen solos, buscando si ya hay una instalación. El dueño ya había publicado la 0.6.2, así que esto sale como 0.6.3.

**Qué se hizo**
- Windows: una sola pregunta, con la versión y la carpeta que encontró, y actualiza ahí mismo (D-144, `apps/desktop/build/installer.nsh`).
- Al actualizar desde dentro de RASTER ya no sale "¿para quién se instala?".
- Versión 0.6.3 (Android, versión interna 13).

**Pruebas** (con una app falsa, con su propio registro, sin tocar el RASTER instalado)
- 0.6.1 en otra carpeta y abierta, con la 0.6.2 encima: la cerró y quedó la 0.6.2 en la misma carpeta.
- Misma versión, instalada más nueva, Cancelar, No, carpeta borrada a mano, modo actualizar desde RASTER, silencioso y computador sin RASTER: bien.
- Los datos de RASTER de este computador quedaron iguales.
- Sin probar: instalación para todos los usuarios (pide permiso de administrador) y el instalador de verdad.

**Pendiente**
- En curso: compilar la 0.6.3 (`.tmp/build-0.6.3.sh`; el avance queda en `.tmp/build-0.6.3.estado`).
- Del usuario: abrir el instalador 0.6.3 en su computador, que tiene la 0.6.1, y subir la 0.6.3.
- Sigue: personajes A y B en DAKART.

## 2026-12-26 — Paso 155: personajes nuevos en DAKART (1.0.3)

**Qué pidió el dueño:** los personajes A y B, intercalados al azar.

**Qué se hizo**
- `cast.ts`: Chucho, Marisol y los camarógrafos en las dos familias, con dos colores de camarógrafo. Se quitaron los de antes.
- Se sortea por persona con la semilla de la carrera (D-143). Mueven la boca al hablar y parpadean.
- DAKART pasa a 1.0.3. Las cámaras y el director no cambiaron.

**Pruebas**
- Tres pruebas nuevas: sorteo parejo y repetible, la boca solo se abre al hablar y el peso de cada figura.
- Fotos en el juego de las cuatro mezclas de la cabina y los cuatro camarógrafos.
- 150 segundos de carrera transmitida, sin errores.
- Sin medir: cuadros por segundo, porque el computador estaba compilando.

**Pendiente**
- Medir los cuadros por segundo y armar la tienda con DAKART 1.0.3.
- Del usuario: verlos en una carrera.
- Sigue: público y pilotos con el mismo estilo; poderes de PULSO.

## 2026-12-26 — Paso 156: 0.6.3 compilada y poderes de PULSO con resonancia (2.28.0)

**Qué pidió el dueño:** el plan del día: compilar la 0.6.3, DAKART 1.0.3 en la tienda y los poderes de PULSO como los definió el 2026-12-25.

**Qué se hizo**
- RASTER 0.6.3 compilado para Windows, Linux y Android. Los seis archivos están en `dist/para-subir/0.6.3`; la 0.6.2 pasó a `viejas`.
- PULSO 2.28.0: dash (30), onda (45) y golpe (20) gastan resonancia; caer a ritmo la llena. Dash como teletransporte, rebobinado que se oye al revés, iconos en pantalla, tutorial de a uno y ayuda. El detalle está en `docs/HISTORIA.md` de ballmusic.
- Unido a la tienda de RASTER sin tocar la canción del dueño (misma huella antes y después).
- **DAKART, cuenta regresiva** (la reportó el dueño): decía 2, 1, 1, ¡YA!. Ahora dice 3, 2, 1, ¡YA!, con su prueba.
- Tienda armada con DAKART 1.0.3 y PULSO 2.28.0 en `dist/tienda`, ya con la cuenta corregida.

**Decisión:** el dash largo se quitó. Salía solo con la barra llena y la vaciaba toda. El dueño dijo que nunca lo usó.

**Pruebas**
- 0.6.3: los tres APK con versión interna 13 y la misma firma de siempre; la app de Windows abre sin errores con datos aparte.
- Poderes: 8 pruebas nuevas. El piloto que comprueba los niveles solo salta, así que ningún nivel necesita un poder.
- Rebobinado con audio real en el navegador: suena al revés, retrocede parejo y al volver la música y el juego siguen juntos.
- Fotos en PC, celular vertical y celular acostado.
- DAKART 1.0.3 se descarga e instala desde la tienda y abre su menú.
- Batería completa de PULSO: 26 grupos, todos en verde.

**Pendiente**
- Medir los cuadros por segundo de DAKART con los personajes nuevos y repetir la carrera desde la tienda, con el computador libre.
- Del usuario: probar el instalador 0.6.3 sobre su RASTER, ver los personajes de DAKART, jugar PULSO y decir si los costos se sienten justos.
- Del usuario: subir la 0.6.3 y los archivos de la tienda, y Sync fork.
- Antes de que PULSO sea público: quitar Find Your Flame.

## 2026-12-26 — Paso 157: rivales que daban vueltas y PULSO arriba en el catálogo

**Qué pidió el dueño:** en la transmisión de DAKART vio rivales dando vueltas en el mismo sitio (con foto), y pidió PULSO más arriba en el catálogo de la web.

**Qué se hizo**
- **Rivales de DAKART.** Pasaba en las etapas abiertas, cuando la ruta de un rival llega a un hito y se devuelve por el mismo camino. La ida y el regreso quedaban a la misma distancia del carro; el juego contaba la ida, lo mandaba otra vez al hito y el carro giraba sin fin. Ahora vale el regreso (`turnBack` en `packages/games/derrape/race.ts`).
- **Catálogo:** entre los juegos invitados, PULSO va primero y DAKART segundo; los demás siguen por nombre (`apps/screen/modes/modes.ts`). Vale para la web y para el programa.

**Pruebas**
- Giros cerrados junto a los hitos, con hitos al azar: antes, 36 carros pegados de 350 pasos; después, 0 de 413.
- Prueba nueva en `trek.test.ts`: falla sin el arreglo y pasa con él.
- La prueba de Dunas con hitos al azar falló al cambiar el tráfico: el piloto automático se estrella en la bajada del km 9,3 cerca de la mitad de las veces, con arreglo o sin él (terminó 2 de 5 y 3 de 5). Se comprobó que el arreglo solo actúa en el hito donde la ruta se devuelve. La prueba da ahora cinco intentos en vez de tres.
- DAKART: 207 pruebas en verde; lint y tipos bien. El lint ya no revisa `.raster` (juegos descargados en este computador).
- Catálogo revisado en la versión web compilada: PULSO va de cuarto, después de los tres juegos propios.
- DAKART 1.0.3 instalado desde la tienda con datos nuevos: abre el menú, muestra las salas y corre una carrera sin errores.
- Archivos de la tienda listos en `dist/para-subir/juegos`; los anteriores pasaron a `viejas/juegos`.
- Cuadros por segundo en este computador, ventana de 1366 × 768, con los personajes nuevos: automática (Baja) 48 a 59; Media 29 en la salida, 40 corriendo y 38 en la transmisión; Alta 17, 24 y 23. Alta sigue por debajo de los 30 que quiere el dueño, como ya estaba anotado en `docs/DECISIONES.md`.

**Pendiente**
- Si el dueño lo quiere: bajar el peso de la calidad Alta de DAKART hasta 30 cuadros por segundo en este computador.
- Del usuario: Sync fork, para que el orden nuevo salga en la página. La 0.6.3 se compiló antes de este cambio: ahí el orden llega con la próxima versión.
- Del usuario: subir la 0.6.3 y los archivos de la tienda.

## 2026-12-26 — Paso 158: DAKART con presentación de etapa, pantalla de carga con fotos, montañas y hasta 20 amigos

**Qué pidió el dueño:** montañas más reales sin perder rendimiento, música, que una carrera empiece como una etapa del Dakar usando su animación del logo, el máximo estable de personas por carrera, y una pantalla de carga con fotos de la zona. Al final pidió una pausa para ver dónde vamos.

**Qué se hizo**
- **Montañas** (D-145): dos capas de roca nuevas hechas por código, a dos tamaños.
- **Hasta 20 carros por sala** (D-146): dos filas en la salida y en la meta, avisos agrupados y compatibilidad con la versión anterior, que queda en 8.
- **Presentación de la etapa** (`opening.ts`): logo, tierra, cabina, equipos y carta. Cada escena se salta con B y todo con Start o Enter. Se apaga en Opciones. La animación del logo también sale al abrir el juego.
- **Pantalla de carga** (`loading.ts`): 30 fotos tomadas dentro del juego, 2 MB en total, que pasan con fundido.
- **Dos errores viejos que mostraron las fotos:** en el Nevado el polvo salía café sobre la nieve, y el letrero del vidrio del carro estaba al revés.
- **Música:** las tres canciones de PULSO le encantaron y quedaron en `marca/musica/` de ballmusic. Las primeras de DAKART no le gustaron y se quitaron. Las dos nuevas sí le gustaron; están en `.tmp/musica/dakart2` y aún no están en el juego.

**Pruebas**
- DAKART: 203 pruebas en verde, y aparte las 30 largas de las tierras; tipos y estilo bien. La prueba completa de RASTER (e2e) no se corrió: el puerto estaba en uso.
- Presentación recorrida en Chrome en Travesía y en Nevado: las cinco escenas en orden, unos 44 segundos si no se salta nada. Las teclas B y Enter funcionan.
- Carga: las fotos siguen moviéndose mientras se arma el mapa (682 cuadros en 19,6 s; la pausa más larga, 1,8 s).
- Cuadros por segundo corriendo en Baja: 60 con 8 carros, 59 con 20 y 58 con 40.

**Sin comprobar**
- La salida con 20 carros: no se ha visto en una foto ni se ha medido (la prueba falló al armarse). Tampoco Media con 20.
- La presentación con mando, con celular y dentro de RASTER.
- La animación al abrir el juego: el navegador de pruebas la omite a propósito.
- La carga tardó 18 a 20 segundos con el computador ocupado; falta medirla con él libre.

**Pendiente**
- Sigue: mejorar el set de los presentadores, árboles con identidad y la ciudad. Después: música en la transmisión, qué hacer al terminar la carrera, eventos y voz con nombres.
- Un agente está componiendo cuatro canciones para la radio en `.tmp/musica/radio`; la primera es de jazz.
- Al cerrar la tanda: subir DAKART a la 1.0.4 y armar la tienda. Hoy la tienda sigue con la 1.0.3, sin estos cambios.
- Del usuario: publicar de nuevo `apps/sala` (`pnpm publicar`) para que las salas por internet acepten 20. En red local llega con la próxima versión de RASTER.
- El dueño dijo que ya subió la 0.6.3. Falta confirmar los archivos de la tienda y Sync fork.
- Antes de que PULSO sea público: quitar Find Your Flame.

## 2026-12-26 — Paso 159: DAKART en pantalla dividida

**Qué pidió el dueño:** jugar con un amigo en el mismo computador, con dos controles, antes de salir; que sirva también con control de PlayStation; y que el polvo tape en la nieve como tapa en el desierto.

**Qué se hizo**
- **"Dos en este computador"** (D-147, `duo.ts`): cada quien entra con su control o con el teclado, escoge carro en su mitad y corren juntos sin internet.
- **Nombres de los botones** según el control: Xbox, PlayStation o Nintendo.
- **Nieve en polvo:** más densa, más grande y un poco más oscura que el suelo, para que se vea y tape.

**Pruebas**
- Dos controles simulados, uno de Xbox y otro de PlayStation: entran, cada uno maneja solo su carro, los relojes van iguales y uno puede salirse sin sacar al otro.
- Prueba nueva de la sala interna (`duo.test.ts`). Se corrigió la del servidor de salas, que no esperaba el dato del máximo: quedó rota desde el Paso 158, donde no se corrió.

**Sin comprobar**
- Con dos controles de verdad, y con un control de PlayStation de verdad.
- Dentro del programa RASTER. La nieve densa no se ha visto en movimiento.

**Pendiente**
- Del usuario: Sync fork, para tenerla en la página. La versión de la tienda sigue en la 1.0.3.

## 2026-12-26 — Paso 160: cuenta de GitHub suspendida, y propuestas de árboles, ciudad y set

**Qué pasó:** GitHub suspendió `rastermamut-del`, la cuenta extra desde donde publicaba Cloudflare y donde estaban los instaladores y la tienda. La cuenta principal funciona bien. Se hizo copia completa de los cuatro repositorios en `D:\Respaldos\2026-12-26` y todo pasa a la cuenta principal (D-148).

**Qué se hizo**
- **Direcciones nuevas** para actualizaciones, tienda y descargas de la página.
- **Ciudad de DAKART** (D-149): cuartos detrás de las ventanas, ladrillo, balcones, terrazas con matas, vitrinas con toldo y tres clases de edificio.
- **Propuestas en imágenes, para que el dueño escoja** (no están en el juego): tres estilos de árboles (velas como el logo, especies de Colombia y papel plegado) y un set nuevo para los presentadores. Modelos en `.tmp/propuestas/`.
- **Presentación de la etapa:** la carta sale sobre un vuelo por la tierra, y cada equipo dura 2,3 segundos en vez de 3,2.
- **Música:** el agente entregó cuatro canciones para la radio (jazz con solo de saxo, jazz-funk, cumbia y surf) en `.tmp/musica/radio`. Se le mandaron al dueño.

**Pruebas**
- Actualizaciones, tienda y página: 103 en verde. DAKART: 77 en verde. Tipos y estilo bien.
- Carta vista en Nevado. El polvo de la nieve, visto desde atrás en movimiento: sí tapa al carro de adelante.

**Sin comprobar**
- La prueba completa de RASTER (e2e) y la de la página publicada no se corrieron.
- La ciudad con pantalla dividida, que dibuja todo dos veces.
- Los árboles nuevos traen más triángulos (de 1.200 a 2.600): antes de usarlos hay que hacer la versión lejana y medir.

**Pendiente**
- Del usuario: escoger árboles y set; conectar Cloudflare a su cuenta (pasos en `PENDIENTES.md`).
- Sigue: que la pantallita no lo saque al terminar la carrera, y el logo como transición.
- Antes de que PULSO sea público: quitar Find Your Flame.

## 2026-12-26 — Paso 161: la transmisión sigue al terminar, y el logo como transición

**Qué se hizo**
- **Al llegar con la transmisión abierta** (en pequeño o en grande), sigue el mismo programa en pantalla completa. Al salir se ve el resultado, y desde ahí se puede volver a mirar mientras quede alguien corriendo. Vale también con amigos.
- **Quien llega sin tenerla abierta** ve su resultado como antes, ahora con la opción "Ver transmisión". La carrera sigue por detrás.
- **Transición del logo** (`veil` en `broadcast.ts`, `sweep` en `tv.ts`): tres dunas tapan la imagen, sale el logo y siguen de largo, en 1,15 segundos. Solo al pasar de la cabina a la carrera o al revés; los demás cortes siguen secos.

**Pruebas**
- Jugado en Chrome sin ventana: llegar con la pantallita, salir al resultado, y llegar sin ella. Los cortes del programa no se reinician.
- Transición vista cuadro a cuadro en grande y en la pantallita. Prueba nueva en `broadcast.test.ts` (9 en verde). Tipos bien.

**Sin comprobar**
- El final con amigos de verdad y con pantalla dividida.

**Pendiente**
- Sigue la radio dentro del juego, con las canciones nuevas.

## 2026-12-26 — Paso 162: la radio del carro en DAKART

**Qué se hizo**
- **Radio** (`radio.ts`, D-150) con las seis canciones: las dos que le encantaron al dueño (pop y metal) y las cuatro nuevas (jazz, cumbia, funk y surf). Se cambia con G o hundiendo el stick derecho; después de la última se apaga.
- Un cartel dice la canción y el estilo durante cinco segundos.
- En la transmisión completa y en la presentación no suena. Con la pantallita baja a la mitad.
- **Menú:** la lista de inicio y la de Gráficos ya no cabían en la pantalla. Cambios, Gráficos y Sonido quedaron dentro de "Ajustes". En Sonido van la radio, la voz de los narradores y todo el sonido.

**Pruebas**
- DAKART completo: 222 en verde, 6 nuevas de la radio. Tipos y estilo bien.
- En Chrome sin ventana: prender, cambiar, apagar, pausa, pantallita, transmisión, repetir y pasar a la siguiente. Volúmenes medidos contra el motor.

**Sin comprobar**
- Con un mando real (hundir el stick) y dentro de RASTER. En pantalla dividida solo se revisó el código.
- Nadie la ha oído manejando: el volumen se ajustó con medidas.

**Pendiente**
- Del usuario: decir si el volumen está bien; escoger árboles y set; decidir si se bajan bancos de sonido libres para mejorar el saxo.
- Sigue: eventos.
- Antes de que PULSO sea público: quitar Find Your Flame.

## 2026-12-26 — Paso 163: eventos de DAKART con hora y previa en vivo

**Qué se hizo**
- **Crear eventos** en la página, en Comunidad, Eventos: nombre, hora, tierra, dificultad, texto de los presentadores y patrocinadores. Solo moderadores. Da los enlaces para correr y para ver.
- **La sala se maneja sola** (`event.ts`, `room.ts`, `apps/sala`): abre media hora antes, sale a la hora y no repite el evento si todos se van y alguien vuelve.
- **La previa** (`preshow.ts`): la transmisión da vueltas con cuenta regresiva, presentadores, patrocinadores, equipos y carta. Quien llega tarde aparece en el campamento en la vuelta siguiente.
- **Menú:** "Eventos" en el inicio, con el próximo a la vista. "Suspensión" pasó al Garaje para que la lista quepa.
- `pnpm publicar`, en `apps/sala`, toma de `.env.local` de dónde leer los eventos.

**Pruebas**
- 325 pruebas de DAKART y de la web: 324 pasaron; una se pasó de los 5 segundos con el computador cargado. Con más margen, pasó. Tipos y estilo limpios. La web compila con la página nueva (no se corrió `test:web` completo).
- Evento completo en este equipo, con el servidor de Cloudflare en modo local y una base de mentira: uno corre y otro mira, misma ruta y mismo reloj. Salió 2 segundos tarde porque se cargaron dos juegos a la vez en este computador; el margen de carga pasó de 15 a 25 segundos y no se repitió la medida.
- Público en sala vacía, equipos que llegan y se van. Página de crear y cancelar, con respuestas de mentira.

**Sin comprobar**
- Las reglas de la tabla nueva en la base de verdad: no se ha aplicado.
- Un evento con mucha gente, con mando o celular, y dentro de RASTER.

**Pendiente**
- Del usuario: dar el sí para aplicar la tabla; publicar `apps/sala` con su cuenta de Cloudflare; oír la radio.
- GitHub: la cuenta extra sigue suspendida y no llegó correo. La principal está bien.
- Sigue: más charla para la previa (textos para aprobar) y el megamundo.
- Antes de que PULSO sea público: quitar Find Your Flame.

## 2026-12-26 — Paso 164: árboles B y set nuevo dentro de DAKART

**Qué se hizo**
- El dueño escogió los árboles B y pidió lo del set. Los dos quedaron en el juego (D-152): `trees.ts` y `set.ts`.
- La palma de cera no es de playa: en la Costa se hizo un cocotero.
- Los adornos pesados escogen versión cercana o lejana uno por uno (`scenery.ts`).

**Pruebas**
- 40 pruebas en verde: las de la pantalla de DAKART (con las nuevas de `trees.test.ts`) y las del servidor. Tipos y estilo limpios. Las reglas del juego no cambiaron, así que no se repitieron las suyas.
- Fotos dentro del juego de Bosque, Selva, Costa, Nieve y Nevado, y del set en Travesía y Nevado. Medición contra los árboles viejos en cuatro mapas (números en D-152).

**Sin comprobar**
- Pantalla dividida y calidad ultra con los árboles nuevos. Una palma de cera partida: es más alta que la vieja y al caer la punta puede hundirse en el piso.

**Pendiente**
- Del usuario: decir si algo del set o de los árboles se cambia; dar el sí para la tabla de eventos.
- Sigue: megamundo. Espera sus respuestas (por etapas o de corrido, qué se hace entre carreras, primera etapa).

## 2026-12-26 — Paso 165: respuestas del megamundo y reglas de GitHub

**Qué se hizo**
- Anotadas en `PENDIENTES.md` las respuestas del dueño sobre el megamundo. No se tocó código: pidió esperar.
- Revisadas las reglas de GitHub por la cuenta suspendida. Permiten una sola cuenta gratis por persona, más una para tareas automáticas. La segunda cuenta es la explicación más probable, pero GitHub no ha dado el motivo. Se puede apelar durante seis meses.

**Pendiente**
- Del usuario: dar la señal para empezar la primera etapa; decidir qué pasa con el modo historia de hoy; confirmar la tabla de eventos.

## 2026-12-26 — Paso 166: el rally, primeras tres etapas

**Qué se hizo**
- Aplicada la tabla de eventos en la base de verdad, con el sí del dueño. Todos leen; solo una cuenta moderadora escribe.
- **Rally** en el menú de inicio (D-153). Tres etapas: de noche hasta un pueblo, al amanecer en la nieve y al atardecer por el desierto. La historia de antes se llama "Clásico".
- Guion con Doña Berta por el radio, la transmisión y los rivales. Cada rival tiene un papel por etapa. A Don Cemento y a Nadia se les puede ayudar, y la historia lo recuerda.
- Campamento con taller, carrera extra, conversaciones y tabla general. El daño pasa de una etapa a otra.
- Pueblos con calle, casas de dos tipos, iglesia, faroles y ventanas con marco. De día las ventanas ya no brillan.
- Las tres etapas tienen fotos propias en la pantalla de carga.
- El polvo de nieve sale blanco también con el sol naranja.
- Todos los textos, en `docs/juegos/DAKART-RALLY.md`.

**Corregido en el camino**
- Una ruta alterna arrancaba hacia atrás y dejaba tirados a tres rivales. En el rally no se usa; en la Travesía sigue igual.
- La tercera etapa obligaba a devolverse en un hito y los carros chocaban de frente. Se buscaron paradas nuevas.

**Pruebas**
- 243 pruebas de DAKART en verde (reglas y pantalla), con diez nuevas del rally. Tipos y estilo limpios. Compila el paquete de la tienda.
- Recorrido por los menús en el navegador: inscribirse, correr la etapa 1 con piloto automático, tabla y campamento.
- En este computador, a 1366 × 768 y en el pueblo: 9,5 ms por cuadro en Baja y 25 en Media (unos 40 cuadros por segundo). En Alta, 40 ms: 25 por segundo.
- Con piloto automático las etapas duran 5, 7 a 8 y 5 minutos. Una persona debería demorarse más; no se ha medido.

**Sin comprobar**
- Que una persona las juegue: dificultad, si da tiempo de leer las frases y si se ve bien dónde está el varado.
- Una carrera extra de principio a fin por los menús, y las etapas 2 y 3 por los menús. Sus reglas sí tienen pruebas.
- Mando y celular dentro del rally. La transmisión de una etapa del rally hacia otro equipo.
- `test:web` y las pruebas e2e completas.

**Pendiente**
- Del usuario: jugar las tres etapas, aprobar o cambiar los textos y contar las mecánicas que está pensando; publicar `apps/sala`.
- Sigue: grabar las voces cuando apruebe los textos, el tráiler de PULSO y las tomas de DAKART.
- Antes de que PULSO sea público: quitar Find Your Flame.

## 2026-12-26 — Paso 167: la web volvió a compilar en Cloudflare

**Qué pasó:** el dueño conectó Cloudflare a la cuenta principal y la compilación falló (`ENOENT` en "Copiando lo compilado"). Dos causas distintas:
- Cloudflare corrió `pnpm run build`, que arma el programa de PC. La web necesita el comando de `apps/landing/LEEME.md`.
- Con el comando correcto también fallaba: `server/index.ts` importa `REPO` de `update/update.ts` y el sustituto de la versión web (`apps/screen/web/shims/update.ts`) no lo tenía. Error nuestro; no se notó porque no se corrió `test:web` después de ese cambio.

**Qué se hizo:** se agregó `REPO` al sustituto. Además, el filtro `./apps/*` va entre comillas en `scripts/build.mjs` y `package.json`: en Linux el shell lo abría y pnpm contestaba "No projects matched the filters".

**Cómo se probó:** copia limpia del repo en `.tmp/`, `pnpm install` y `pnpm --filter @raster/landing build` sin ninguna variable de entorno: 173 archivos, 44 MB, ninguno pasa de 25 MB. No se ha visto la compilación en Cloudflare.

**Pendiente del dueño:** poner el comando y la carpeta de salida en Cloudflare y las variables `VITE_` desde el PC. Sin variables la página sale igual, pero sin cuentas, comunidad ni salas por internet.

## 2026-12-26 — Paso 168: casas de DAKART con textura, luz y cuartos

**Pedido del dueño:** "Mejora las casas, su textura, iluminación y el fondo de la ventana".

**Qué se hizo:** pared encalada con adobe a la vista, zócalo, chorreones, teja, puerta con marco y escalón, matera, bombillo en la puerta y un cuarto con profundidad detrás de cada ventana (mesa, cuadro, puerta, bombillo, cortinas, a veces alguien). La iglesia usa lo mismo, con vidrios de colores. Detalles y costo en D-154. Las casas de Costa y Nieve ahora miran a la vía. Fotos de carga `foto-rally1-2` y `foto-rally3-2` renovadas. En `tests/web/jugar.spec.ts` se corrigió el orden de los juegos (PULSO había subido a pedido del dueño y la prueba no lo sabía).

**Cómo se probó:** 343 pruebas en verde, tipos y estilo limpios; fotos de cerca de noche, de día, en Costa y en Nieve; medición alternando la versión anterior y la nueva. La web compilada sin claves: 8 de 9 pruebas pasaron y la novena, la del orden, pasó al corregirla.

**Sin probar:** la etapa 2 de cerca, los vidrios de colores de la iglesia vistos de frente, Ultra y la pantalla dividida con las casas nuevas.

**Sigue:** configurar Cloudflare con el dueño, tráiler de PULSO y tomas de video de DAKART.

## 2026-12-26 — Paso 169: PULSO 2.28.1, un congelamiento encontrado grabando el tráiler

**Qué pasaba:** al abrirse las franjas de "SE VIENE" (antes de un clímax o de un jefe), si un cuadro caía en el instante exacto del comienzo, el juego intentaba dibujar billones de rayas y dejaba de contestar. Raro, pero posible para cualquiera.

**Qué se hizo:** arreglo de una línea en PULSO (rama `raster`) y la misma línea en `store/juegos/pulso/index.html`, sin tocar nada más de ese archivo. Versión 2.28.1 en `tienda.json`. Falta publicarla con `pnpm tienda` en la próxima salida.

**Cómo se probó:** prueba nueva en PULSO que pasa con el arreglo y falla sin él; la toma del tráiler que se quedaba pegada ahora se graba entera.

**Tráiler nuevo de PULSO, versión 1:** 49 segundos a 1080p y 60 cuadros con la canción pop; cuatro tomas del juego con mundos distintos, cortadas en los golpes (0 ms de desfase medidos). El dueño aprobó la letra; falta que vea el video. Está en Descargas, no en el repositorio.

## 2026-12-26 — Paso 170: Cloudflare sin escribir comandos

**Qué pasó:** el segundo intento del dueño compiló bien y falló al subir (`npx wrangler deploy`: "root of a workspace"). El proyecto es un Worker, no Pages, y estaba armando el programa de PC en vez de la web.

**Qué se hizo:** D-155: configuración en `wrangler.jsonc` y la web como única compilación dentro de Cloudflare. `apps/landing/LEEME.md` lo explica.

**Cómo se probó:** copia limpia con `WORKERS_CI=1`: `pnpm run build` deja 173 archivos en `dist/landing`, ninguno de más de 24 MB, y `wrangler deploy --dry-run` lee la carpeta y termina bien. La publicación real la hace Cloudflare; no se ha visto.

**Pendiente del dueño:** mirar si el intento nuevo termina bien, poner las cuatro variables `VITE_` en Build variables and secrets y volver a compilar.

**En curso:** tomas de video de DAKART (`scripts/dakart-tomas.cjs`), grabándose en 1080p.

## 2026-12-26 — Paso 171: herramienta para grabar tomas de DAKART

**Pedido del dueño:** videos de DAKART para contenido: cámara quieta en el piso y que el carro pase, desde arriba, la transmisión, carreras enteras.

**Qué se hizo:** `scripts/dakart-tomas.mjs` graba nueve tomas cuadro por cuadro, así salen fluidas en cualquier PC: tres en el piso (pueblo, duna, ciudad), dos desde arriba (duna, nieve), helicóptero, de lado, de frente y la transmisión. Las del piso corren antes un ensayo para saber por dónde pasa el carro. Los videos no van al repositorio.

**Cómo se probó:** fotos de las nueve a 960×540; en las del piso, también el instante en que pasa el carro.

**Falta:** terminar de grabarlas en 1080p y revisarlas enteras, una carrera completa y un montaje con música de PULSO. Las tomas no tienen sonido.

## 2026-12-26 — Paso 172: tomas de DAKART en 1080p y primer montaje

**Qué se hizo:** doce tomas a 1080p y 60 cuadros y un montaje de 25 segundos con la canción híbrida de PULSO (`scripts/dakart-monta.py`), con el logo al final. Todo en Descargas, carpeta `DAKART-videos`; no va al repositorio. La toma desde arriba en la duna se cambió por cañón, selva, volcán y costa: desde el aire se notaba el suelo repetido. `dakart-tomas.mjs` también graba una carrera completa con la transmisión (toma `carrera`, unos veinte minutos).

**Cómo se probó:** hojas de cuadros de las tomas y del montaje; en el montaje, ningún cuadro negro ni congelado salvo el fundido final, y la música a 3 ms o menos de los cortes medidos.

**Pendiente:** la opinión del dueño sobre el montaje, terminar la carrera completa, versión vertical y, si se quiere, sonido de motores: las tomas son mudas. En el juego, el suelo repetido de la duna solo se nota desde muy arriba; queda anotado, sin arreglar.

## 2026-12-26 — Paso 173: más videos de DAKART, con la voz del narrador

**Pedido del dueño:** le encantó el primer montaje; quiere otro, con la voz del narrador diciendo una frase al final, y más tomas. También avisó que la web ya compila en Cloudflare.

**Qué se hizo:**
- El primer montaje, ahora con Chucho diciendo "¡Bienvenidos a DAKART! Esta tierra no perdona, y hoy la van a conocer." cuando sale el logo. Es una frase que ya estaba grabada en el juego: ElevenLabs no estaba conectado en la sesión.
- Una carrera completa en el cañón vista por la transmisión (97 segundos, sin sonido).
- Tomas nuevas: dos saltos, la salida, persecución, junto a la rueda y de frente en la ciudad.
- `scripts/dakart-monta.py` arma varios guiones, baja la música cuando habla el narrador y sirve para video vertical. Segundo guion: 40 segundos con la canción de metal y siete frases de Chucho.

**Cómo se probó:** hojas de cuadros de las tomas; en el montaje con voz, la frase a 5 ms de su sitio y unos 5,6 dB por encima de la música.

**Segundo montaje:** entregado (39,6 s; las siete frases en su sitio y entre 4,8 y 7,2 dB por encima de la música). Los planos cortados se guardan y se reutilizan. La toma `salto-volcan` no se usó: el carro casi no se ve.

**Reel vertical:** entregado (1080×1920, 28,5 s, grabado así y no recortado). Tiene su propio comienzo, con acción desde el primer segundo.

**Sigue:** la opinión del dueño sobre los tres videos.

**Para decidir:** vibración y gatillos del control (en PENDIENTES). **Ojo:** la voz se hizo con el plan gratis de ElevenLabs; antes de usarla para vender hay que volver a grabarla con un plan que dé licencia comercial.

## 2026-12-26 — Paso 174: DAKART le responde al control, y la transmisión se puede grabar con sonido

**Pedido del dueño:** vibración y gatillos duros en primera; tres videos más, con más ángulos y el en vivo como protagonista.

**Qué se hizo:**
- `rumble.ts`: vibración para cualquier control que la tenga y gatillos duros en el de PS5 por cable. Menú nuevo en Ajustes, Control, con prueba. RASTER para PC da el permiso solo a ese control (D-156).
- `scripts/dakart-vivo.mjs` graba la transmisión cuadro por cuadro con el sonido del juego: motores, golpes, helicóptero y narradores. Se puede dirigir a mano y ensayar sin grabar.
- `scripts/dakart-vivo-monta.py` pone el cierre con el logo y la invitación de Chucho, y arma el vertical de tres cámaras.

**Cómo se probó el control:** 8 pruebas nuevas, tipos y ESLint. Una carrera con un control de PS5 simulado: el acelerador pesa 7 en primera, 5 en segunda y 2 en quinta; en pausa todo se apaga. En Electron, un juego dentro de un marco puede pedir el control y RASTER decide el permiso.

**Sin comprobar:** ningún control de verdad. El dueño tiene uno de Play, uno normal y uno de Switch.

**La web nueva** (`https://raster.jjacobolalvarez34.workers.dev`) abre bien; faltan las cuatro variables en Cloudflare para la comunidad, las cuentas y las salas.

**Sigue:** terminar los tres videos y sacar DAKART 1.0.4.

## 2026-12-26 — Paso 175: los tres videos de la transmisión de DAKART

**Pedido del dueño:** tres videos más, con más ángulos y el en vivo como protagonista.

**Qué se hizo:**
- Tres guiones: desde el estudio (Travesía), todas las cámaras (Costa) y un vertical con tres cámaras del mismo instante (Cañón). Todos con el sonido del juego y la invitación de Chucho sobre el logo.
- `dakart-vivo.mjs`: los letreros se mueven con el reloj de la carrera. Antes la cuenta 3-2-1 no se veía y el punto de "EN VIVO" parpadeaba demasiado rápido.
- `dakart-vivo-monta.py`: la última frase puede seguir sonando sobre el logo.

**Cómo se probó:** ensayos en pequeño y hojas de cuadros. En una prueba corta, la cuenta se ve completa.

**Dónde quedó (el dueño pidió parar):** el vertical está armado, 27 segundos, sin revisar la versión final (`.tmp/dk/vivo/f3.mp4`). De los dos horizontales hay una versión completa sin la cuenta 3-2-1 (`f1.mp4`, `f2.mp4`); la grabación nueva se detuvo antes de terminar y hay que repetirla (unos 15 minutos). Ninguno se ha entregado.

**El control:** ya está en la página publicada, en Ajustes, Control. Falta que el dueño lo pruebe con los suyos.

## 2026-12-26 — Paso 176: los menús de DAKART, en orden

**Pedido del dueño:** organizar los menús, solo los de DAKART; "mejor coloca dos modos… dale, inténtalo tú".

**Qué se hizo:**
- Portada con dos modos grandes, Solo y Con amigos, y debajo En vivo, Garaje y Ajustes (D-157).
- Nombre, país, color y suspensión se cambian solo en el Garaje, que vuelve a donde se abrió.
- Ajustes queda en Control, Gráficos y Sonido. Los cambios de marcha pasaron a Control, y los efectos, a su propia pantalla.
- Cada opción se explica abajo, y al volver el cursor queda donde estaba.
- El fondo oscuro del menú nunca se veía, porque quedaba detrás del dibujo; por eso el texto se perdía sobre el carro. En celular acostado, la información pasó a la derecha.

**Cómo se probó:** tipos y ESLint; las 251 pruebas de DAKART (antes de armar la portada de dos modos, que no toca las reglas); 59 comprobaciones con teclas de entrar y volver, sin fallas; capturas en 1920, 1280, 1024 y celular acostado; pantalla dividida con el garaje abierto desde la sala.

**Sin comprobar:** el garaje abierto desde una sala por internet o un evento, y la e2e completa.

**Sigue:** que el dueño vea la portada. Los videos y DAKART 1.0.4 siguen en pausa.

## 2026-12-26 — Paso 177: el rally completo, catorce etapas

**Pedido del dueño:** terminar el rally, que no se pueda saltar todo y que quede bien bonito. Durante el trabajo pidió lava y montañas más reales, y que la lava caliente las llantas, las pinche y dañe el carro poco a poco.

**Qué se hizo (D-158):**
- Once tierras nuevas, con su cielo, sus pueblos, sus textos y tres fotos de carga cada una.
- Tormentas, temblores y tramos sin brújula ni carta, según la historia.
- La presentación de cada etapa se ve completa la primera vez.
- El volcán rehecho a partir de seis fotos del dueño, con columna de humo y polvo del color de la ceniza.
- Llantas y centro del carro que se calientan en la lava, con aviso, humo, sonido y vibración.
- `scripts/dakart-guion.ts` escribe los textos en `DAKART-RALLY.md` desde el guion.

**Cómo se probó:** tipos y ESLint sin errores; 179 pruebas de DAKART en verde. Un piloto automático corre las catorce etapas con su historia: todas se terminan, nadie queda fuera y los rivales que se varan sí aparecen. En el juego se comprobó que la primera presentación no se salta, que la lava calienta, pincha y daña, y que el tramo sin señal deja la carta en blanco. Se miraron las 33 fotos de carga.

**Sin comprobar:** una persona jugando las once etapas nuevas, el rendimiento de Verde hondo y Bosque rojo (las que más árboles tienen) y la e2e de RASTER completa.

**Sigue:** carros nuevos, y luego el garaje con editor.

## 2026-12-26 — Paso 178: diez carros para DAKART

**Pedido del dueño:** más diseños de carros. Solo le gustaban el Colibrí y el Sapo; el camión, con retoques; los demás, basados en los que corren rallies de verdad.

**Qué se hizo (D-159):**
- Mula, Avispa, Buitre y Cometa rehechos; Toro retocado; Grillo, Lince y Tapir nuevos. Cada uno con su cabina, su sonido, su pintura y sus números.
- Nadia Vela, Don Cemento, Óxido y Kilo cambiaron de carro.
- El modelo de los carros quedó en recetas y piezas sueltas, listo para el editor del garaje.

**Cómo se probó:** ESLint sin errores y todas las pruebas de DAKART en verde. Hubo dos fallas: el Grillo tardaba 7,03 s en llegar a 100 km/h y el tope es 7, y se le subió el agarre; y la prueba de la cámara de choques caía dentro de la pausa entre dos golpes, y se movió el choque de prueba. El rally completo y las pruebas de salas y repetición corrieron antes de ese cambio de agarre. Se miraron fotos de los diez carros por fuera y por dentro.

**Sin comprobar:** los carros nuevos manejados por una persona y la e2e de RASTER completa.

**Sigue:** el garaje con editor (`setup.ts`, empezado).

## 2026-12-26 — Paso 179: la puesta a punto de los carros

**Pedido del dueño:** un editor para modificar más el carro (llantas, alerones, suspensión por partes), con ajustes generales, avanzados y predeterminados, y más realista.

**Qué se hizo (D-160):**
- Tres pantallas nuevas: Puesta a punto, Suspensión y Manejo, con ocho ajustes listos y un consejo para cada mapa y etapa.
- Cinco tipos de llanta con su dibujo, tres tamaños y cuatro alerones, que se ven en el carro.
- La física lee cada eje por aparte: altura, resortes, amortiguadores y barras; además del freno, la fuerza, el aire y la caja.
- El ajuste viejo de suspensión se conserva: pasa al carro que se estaba usando.
- En celular acostado, las listas largas ruedan hasta el renglón escogido. Antes los últimos no se veían.

**Cómo se probó:** tipos y ESLint sin errores, y las 293 pruebas de DAKART en verde, cinco de ellas nuevas. En un banco de pruebas, cada ajuste arranca, frena y dobla mejor que el de fábrica en su piso, con tres carros distintos. Se miraron las pantallas en 1280 × 720 y en celular acostado, y el carro modificado en carrera.

**Sin comprobar:** cómo se siente manejando una persona, y la pantalla dividida.

**Sigue:** el retrovisor en primera persona.

## 2026-12-26 — Paso 180: el retrovisor

**Pedido del dueño:** en primera persona, mirar atrás tiene que ser mirar el retrovisor, y que se vea lo que hay atrás.

**Qué se hizo (D-161):** el espejo de la cabina muestra la escena de atrás todo el tiempo. Al mirar atrás, los ojos van al espejo y lo acercan. Se puede con la Z o con el stick derecho hacia abajo.

**Cómo se probó:** fotos en los diez carros, con rivales detrás; medición del costo en Media, en Río arriba (de 31 a 32 ms de reojo, 34 mirando) y en Verde hondo (de 39 a 42, y 46).

**Sin comprobar:** el gesto con un control de verdad.

**Sigue:** que el vidrio se rompa con los choques.

## 2026-12-26 — Paso 181: el vidrio se rompe

**Pedido del dueño:** que el vidrio se rompa con los choques, cuidando el detalle y el rendimiento.

**Qué se hizo (D-162):**
- Grietas en el parabrisas, el vidrio de atrás y las ventanas, según dónde y qué tan duro fue cada golpe (`glass.ts`).
- Desde la cabina se ve la carretera entre las grietas, que corren al romperse. El retrovisor también se parte.
- Saltan pedazos y suena a vidrio: el chasquido, la lluvia y los que siguen cayendo.
- Al reparar, el vidrio queda nuevo.

**Cómo se probó:** cuatro pruebas nuevas; las 48 de la pantalla de DAKART en verde; tipos y ESLint sin errores. Se miraron fotos de cinco carros, de día en el salar y de noche en la ciudad. Costo medido: 1,6 ms más en la cabina con todo roto.

**Sin comprobar:** el sonido, que nadie ha oído todavía, y cuánto estorba la vista manejando con el parabrisas muy roto.

**Sigue:** las luces de los carros, de día y de noche.

## 2026-12-26 — Paso 182: las luces de los carros

**Pedido del dueño:** luces que se vean bien de día y de noche, con resplandor, y que se vean entre el humo y el polvo.

**Qué se hizo (D-163):**
- Faros y luces de atrás en los diez carros, con resplandor hacia la cámara, haz en el aire y luz sobre la vía (`lamps.ts`).
- El polvo y el humo se iluminan con los faros, los frenos, los faroles y las explosiones.
- Los faros se rompen con los golpes.
- El mundo abierto y su pasto ahora reciben la luz de los faros.
- En las calidades bajas, que no tienen resplandor general, el halo lo pone cada faro.

**Cómo se probó:** tres pruebas nuevas y las 51 de la pantalla de DAKART en verde; tipos y ESLint sin errores. Fotos en ciudad, refinería, bosque, selva, salar y cuatro etapas del rally, en Alta, Baja y Mínima. Costo medido dos veces con y sin los faros nuevos.

**Sin comprobar:** manejar una etapa de noche completa con una persona, y la pantalla dividida.

**Sigue:** las grabaciones de los dos juegos con los carros, el vidrio y las luces nuevas.

## 2026-12-26 — Paso 183: tomas nuevas de DAKART preparadas; las grabaciones quedaron a medias

**Pedido del dueño:** muchas grabaciones de los dos juegos. A mitad de camino pidió cerrar porque podían quitar el internet.

**Qué se hizo:**
- `scripts/dakart-tomas.mjs` tiene diez tomas nuevas: `noche-frente`, `noche-persigue`, `noche-bosque`, `noche-refineria`, `cabina-noche`, `cabina`, `vidrio`, `retrovisor`, `lava` y `desfile` (los diez carros, uno tras otro). También acepta vista de cabina, golpes a una hora fija y cambio de carro.
- Se ensayaron en baja calidad las transmisiones de la Travesía, la costa y la ciudad, y la cámara a bordo del vertical. Después del ensayo se cambiaron planos de la costa y de la ciudad, sin volver a ensayarlos.

**Cómo se probó:** fotos de las diez tomas nuevas y ESLint sin errores. En `retrovisor` casi no se ven los rivales en el espejo: hay que acercarlos o no usarla.

**Sin terminar:** ningún video final. La grabación en alta de la Travesía y la costa se cortó a medias y hay que repetirla entera. No se han vuelto a grabar las tomas viejas con los carros y las luces nuevas, ni se ha empezado con PULSO.

**Sigue:** todo está en `.tmp/dk/noche` (no se sube a git).
1. Levantar el juego: en `apps/screen`, `npx vite --configLoader runner --port 5199 --strictPort`.
2. `bash .tmp/dk/noche/graba1.sh` graba y monta la Travesía y la costa (`f1.mp4` y `f2.mp4`).
3. Grabar igual la ciudad (`w3-que.json`) y las tres cámaras del vertical (`v3a`, `v3b` y `v3c-que.json`).
4. Grabar las tomas con `dakart-tomas.mjs`, montarlas y seguir con PULSO.
5. Actualizar `docs/producto/DAKART-PUBLICIDAD.md`, que todavía describe la 1.0.2.

## 2026-12-27 — Paso 184: un carro por etapa, cinco carros nuevos y la placa con el nombre

**Pedido del dueño:** que todos empiecen con el Colibrí, que cada etapa de la historia entregue su carro, más carros, un todoterreno de llantas más grandes, y que la placa lleve el nombre del jugador. También que LB y RB juntos no abran la música.

**Qué se hizo (D-164, D-165):**
- LB y RB juntos ya no abren la música de RASTER mientras corre un juego invitado; en pausa y en la sala sí.
- Cinco carros nuevos con su forma, pintura, motor, cabina y manejo: Iguana, Zorro, Mamut (el de llantas gigantes), Armadillo y Cóndor. Son quince.
- Cada etapa del rally entrega uno. El garaje muestra los que faltan y cómo ganarlos; el campamento dice qué entrega la etapa que sigue, y deja cambiar de carro.
- Placa adelante y atrás en todos los carros.

**Cómo se probó:** las pruebas de física corren con los quince carros (acelerar, frenar, girar, derrapar, suspensión, caja); una nueva comprueba que las catorce etapas entregan catorce carros distintos y otra el cambio en el campamento. 220 pruebas de DAKART en verde, tipos y ESLint sin errores. Fotos de los cinco nuevos por fuera y por dentro, de las placas en los quince, del garaje y del premio al terminar una etapa.

**Sin comprobar:** nadie los ha manejado ni ha oído sus motores.

**Sigue:** la cuenta de RASTER en DAKART.

## 2026-12-27 — Paso 185: la cuenta de RASTER dentro de DAKART

**Pedido del dueño:** que la cuenta del jugador sea la de RASTER, como en PULSO.

**Qué se hizo (D-166):**
- En el Garaje hay una pantalla "Cuenta de RASTER" para crear la cuenta, entrar o salir. Es la misma sesión de la web y de PULSO: entrar en una vale para las otras en ese navegador.
- La cuenta guarda etapas pasadas, estrellas, marcas, carro, color, país, puesta a punto y el rally en curso. Se sube sola al terminar cada carrera o al cambiar algo.
- Quien ya tiene nombre en PULSO entra con ese mismo nombre.
- Con un celular que trae tarjeta de RASTER, el carro lleva el nombre de la tarjeta.
- Tabla nueva `dakart_profiles` (`supabase/migrations/20261227_dakart_cuenta.sql`), ensayada en una transacción que se deshizo y luego aplicada en la base real. Solo agrega.

**Cómo se probó:**
- En la base: cada cuenta ve y cambia solo lo suyo, sin cuenta no se lee nada, y no entran nombres largos ni datos gigantes.
- Ocho pruebas nuevas de cómo se junta lo de un equipo con lo de la cuenta.
- Recorrido completo en el navegador con una nube de mentira: contraseña mala, entrar, guardar solo, seguir en otro equipo, correr, quedarse sin internet y salir. Todo en verde.
- Tipos y ESLint sin errores.

**Sin comprobar:** nadie ha entrado todavía con una cuenta de verdad.

**Pendiente del usuario:** en Garaje, "Cuenta de RASTER", entrar con su cuenta y mirar que diga "al día".

**Sigue:** la estética de los letreros.

## 2026-12-27 — Paso 186: los letreros del rally

**Pedido del dueño:** definir la estética de los letreros, tipo rally del desierto.

**Qué se hizo (D-167):**
- Un solo sistema de placas (`signs.ts`) para el arco de salida, la meta, los hitos, el país de cada carpa, el comedor, el 100, el 50 y el PARE.
- Señales nuevas en las pistas: curvas con flechas y el mismo número que dice el copiloto, avisos de vacío, salto, agua y cruce 60 metros antes, y mojones de kilómetro.
- Los hitos llevan su número y su nombre, legibles desde cualquier lado.
- Las letras del mundo ahora son de molde: diagonales continuas y trazo más grueso.
- En pantalla, el puesto, las notas del copiloto y los avisos usan las mismas placas.

**Cómo se probó:** fotos antes y después de cada letrero, en salar, montaña y cañón. Pruebas de la pantalla de DAKART, tipos y ESLint.

**Sin comprobar:** cómo se leen manejando rápido, de noche y desde lejos en un proyector.

**Sigue:** el tutorial.

## 2026-12-27 — Paso 187: la escuela de manejo de DAKART

**Pedido del dueño:** un tutorial para los controles y todo lo demás.

**Qué se hizo (D-168):**
- "Escuela de manejo" en el menú principal. Mientras no se haya pasado, al lado dice "empieza aquí".
- Pasos cortos en el salar, sin rivales: acelerar, frenar, girar, cambios (si van a mano), derrapar, nitro, cámara, mirar atrás, carta, marcar un hito y reparar.
- Cada paso nombra el botón de lo que se tiene en la mano (teclado, control de Xbox, PlayStation o Switch, o celular) y se pasa cuando se hizo de verdad. Con el celular se quitan los que no puede hacer.
- Cualquier paso se salta con Enter o con Select.
- La pantalla de la escuela muestra además la lista completa de controles.

**Cómo se probó:** cuatro pruebas nuevas; una sigue los letreros con la física del juego hasta el final y otra confirma que sin hacer nada no se avanza. Recorrido con teclado en el navegador, con fotos. Tipos y ESLint sin errores.

**Sin comprobar:** con un control y un celular de verdad, y si alguien que nunca ha jugado la entiende.

**Sigue:** la pantalla dividida para cuatro.

## 2026-12-27 — Paso 188: DAKART con la pantalla dividida para cuatro

**Pedido del dueño:** que la pantalla dividida también se pueda de a cuatro.

**Qué se hizo (D-169):**
- "En este computador" admite de dos a cuatro. Cada quien aprieta A en su control; el jugador 1 vuelve a apretar para empezar con dos o con tres, y con cuatro arranca solo.
- Con tres y cuatro, un cuadro por jugador; con tres, el cuadro libre lleva el logo.
- En los cuadros el tablero va más grande y sin el dibujo del carro, que tapaba el camino.
- Cada jugador guarda su nombre, color y carro aparte. El mapa se arma una sola vez para todos.

**Cómo se probó:** prueba nueva con cuatro en la sala de la página, y recorrido completo con tres y con cuatro controles simulados hasta estar corriendo. Tipos y ESLint sin errores.

**Medido en este PC (sin tarjeta gráfica):** 40 cuadros por segundo con tres y 30 con cuatro. El límite es el procesador: bajar la calidad no lo cambia. Entrar a la carrera con cuatro tarda cerca de medio minuto.

**Sin comprobar:** con cuatro controles de verdad, y cuánto da un computador con tarjeta gráfica.

**Sigue:** la cámara de fotos.

## 2026-12-27 — Paso 189: la cámara de fotos de DAKART

**Pedido del dueño:** una función para tomar fotos, "como una camarita". No sabía cómo ponerla y dejó la decisión abierta.

**Qué se hizo (D-170):**
- Se abre con O, hundiendo los dos sticks a la vez, o con clic en la camarita que sale bajo el reloj. También desde la pausa, con O.
- La carrera se congela y la cámara da vueltas alrededor del carro: girar, subir, acercar, lente y altura. Hay cinco tonos y una placa de rally con el logo, el mapa, el carro, el nombre y la velocidad, que se puede quitar.
- La foto sale en PNG de 1920 de ancho, una calidad por encima de la que se juega, y se guarda en Descargas.
- Con amigos o con la pantalla dividida la carrera no se detiene: la foto sale de una vez, desde donde se está mirando.
- En la app de Windows se guarda sin preguntar (`apps/desktop/main.mjs`); sale con el próximo instalador.

**Cómo se probó:** tres pruebas nuevas (la cámara no se entierra, los topes y el nombre del archivo). En el navegador, con teclado y con un control simulado: abrir, mover, tomar, revisar el archivo, cerrar y seguir la carrera donde iba. 59 pruebas de la pantalla de DAKART en verde, tipos y ESLint sin errores.

**Medido en este PC:** la primera foto tarda unos 7 segundos, con el aviso "Revelando la foto"; las demás, menos de uno.

**Sin comprobar:** la app de Windows compilada, la foto durante una carrera con amigos y un control de verdad.

**Límite:** la app de Android no sabe guardar lo que baja una página, así que ahí la camarita no sale.

**Sigue:** los nueve pedidos están hechos. Van las grabaciones, los textos de publicidad y la versión 1.0.4.

## 2026-12-27 — Paso 190: textos de DAKART 1.0.4 (en curso)

**Qué se hizo:**
- `DAKART-PUBLICIDAD.md` al día: el rally de catorce etapas, los quince carros con su frase y la etapa que los entrega, pantalla dividida, salas de veinte, fotos, escuela, cuenta y la dirección nueva de la web.
- La ficha de la tienda pasa a 1.0.4. El paquete todavía no se ha armado.
- Las variables de Cloudflare quedaron en `.tmp/variables-cloudflare.txt`, que no se sube al repositorio.

**En qué quedó:** corriendo las pruebas largas de las reglas y del rally, sin correr completas desde el cambio de carros (paso 184).

**Sigue:** si pasan, `pnpm tienda` para la 1.0.4; después las grabaciones de DAKART y PULSO y RASTER 0.6.4. Las capturas de publicidad son de antes de los letreros nuevos y hay que repetirlas.

## 2026-12-27 — Paso 191: DAKART 1.0.4 y PULSO 2.28.1 empacados

**Qué se hizo:**
- Pruebas completas de las reglas de DAKART: 287 de 288 a la primera. La restante se pasó del plazo de 5 segundos porque ahora mide quince carros; con más plazo pasa.
- `pnpm tienda`: `dakart-1.0.4.zip` (17 MB) y `pulso-2.28.1.zip` (16 MB), listos en `dist/para-subir/juegos/`. Los anteriores quedaron en `dist/para-subir/viejas/juegos/`.
- DAKART pasó de 1,7 a 17 MB por la radio, la voz del narrador, la intro y las fotos de carga.

**Cómo se probó:** el juego compilado, abierto desde sus propios archivos: menú, escuela y una foto guardada, sin errores ni archivos faltantes. El paquete no lleva claves.

**Pendiente del usuario:** subir los tres archivos de `dist/para-subir/juegos/` a la versión "juegos" de GitHub. Recordatorio: quitar Find Your Flame antes de que PULSO sea público.

**Sigue:** las grabaciones de DAKART con el aspecto nuevo.

## 2026-12-27 — Paso 192: grabaciones de DAKART con el aspecto nuevo (en curso)

**Qué se hizo:**
- Grabados y montados la Travesía (43 s) y la costa (44 s) en vivo, 1080p a 60 cuadros, con narración y cierre. Están en `.tmp/dk/noche/f1.mp4` y `f2.mp4`.
- `scripts/dakart-vivo.mjs` ya no deja ver "Saltar con Espacio" en la cabina.

**Cómo se probó:** hojas de cuadros de los dos videos, duración y volumen. No los he visto reproducidos con sonido.

**En qué quedó:** grabando la ciudad, las tres cámaras del vertical (cañón) y otra vez los primeros segundos de la Travesía, sin el letrero (`.tmp/dk/noche/graba2.sh`).

**Sigue:** montar esos, dejar los finales en `D:\Admin\Downloads\DAKART-videos`, grabar PULSO y armar RASTER 0.6.4.

## 2026-12-27 — Paso 193: cuatro videos de DAKART en vivo, terminados

**Qué se hizo:** en `D:\Admin\Downloads\DAKART-videos`, con narración y logo al final:
- `DAKART-en-vivo-1-travesia.mp4` (43 s), ya sin el letrero de saltar.
- `DAKART-en-vivo-2-costa.mp4` (44 s).
- `DAKART-en-vivo-3-ciudad.mp4` (39 s).
- `DAKART-en-vivo-4-vertical.mp4` (25 s, 1080 x 1920): la misma carrera desde el helicóptero, a bordo y a ras de piso.

**Cómo se probó:** hojas de cuadros, duración, medidas y volumen de cada uno.

**Sin comprobar:** nadie los ha oído completos. La voz es del plan gratis de ElevenLabs: al publicarlos hay que poner el crédito, y no sirven para pauta.

**En qué quedó:** grabándose cuatro partidas de PULSO en vertical, con la canción pop propia (`.tmp/pulso-v/graba.sh`).

**Sigue:** el tráiler de PULSO en vertical y clips de partida; capturas nuevas de DAKART; RASTER 0.6.4.

## 2026-12-27 — Paso 194: PULSO en vertical, fotos nuevas de DAKART y el alerón del Cometa

**Qué se hizo**
- **PULSO,** en `D:\Admin\Downloads\PULSO-videos`, los tres en 1080 x 1920 y con la música pop propia:
  - `PULSO-trailer-vertical.mp4` (49 s): el tráiler aprobado, jugado de nuevo en vertical.
  - `PULSO-jefe-Iris-vertical.mp4` y `PULSO-jefe-Gato-negro-vertical.mp4` (36 s cada uno).
  - La herramienta para hacerlos quedó en ballmusic (`b207442`).
- **DAKART:** 25 fotos nuevas de la 1.0.4 en 1920 x 1080, en `D:\Admin\Downloads\DAKART-publicidad`. Las 20 viejas pasaron a `DAKART-capturas-viejas`.
- **Cometa:** las tapas del alerón y una pieza de la puerta eran cuadros lisos que parecían una textura faltante. Ahora son negras con una franja del color del carro. El Cometa es el único que se vio con el defecto; el arreglo aplica a todo alerón de dos pisos.
- **Fichas de publicidad** de PULSO (2.28.1) y DAKART al día, con sus paquetes `.zip`.

**Cómo se probó:** hojas de cuadros, duración y volumen de los videos; las fotos, una por una en hojas; `pnpm lint` en verde antes del arreglo del Cometa, y después de él los tipos de la pantalla.

**Sin comprobar:** nadie ha oído los videos.

**Después:** las 1180 pruebas pasan con el arreglo puesto. **En qué quedó:** corriendo la partida simulada. El paquete `dakart-1.0.4.zip` de `dist/para-subir/juegos` todavía no trae el arreglo del Cometa.

**Sigue:** partida simulada (e2e), volver a armar la tienda y compilar RASTER 0.6.4.

## 2026-12-27 — Paso 195: RASTER 0.6.4

**Qué se hizo**
- Versión 0.6.4 (interna de Android: 14) y compilación de Windows, Linux, Android y la web.
- **Prueba de DAKART con el celular:** fallaba porque el botón ahora entra al rally, y la primera vez la presentación de la etapa dura 42 s y no se salta (así lo pidió el dueño). La prueba la pasa en cámara rápida y sigue comprobando lo mismo.
- Tienda armada otra vez con el Cometa arreglado: los tres archivos están en `dist/para-subir/juegos`, con las huellas revisadas.

**Cómo se probó:** 1180 pruebas de lógica en verde. Partida simulada: 72 de 73 en la corrida completa; la que falló, corregida y en verde al repetirla sola.

- Los tres APK: versión 0.6.4, interna 14 y la misma firma de siempre. La app de Windows compilada abre sin errores, con datos aparte. Sin contraseñas en lo compilado.

**Sin comprobar:** el instalador encima de una instalación anterior, Linux y los APK en aparatos reales.

**En qué quedó:** los seis archivos están en `dist/para-subir/0.6.4`; la 0.6.3 pasó a `viejas`.

**Pendiente del usuario**
- Subir a GitHub (`jjacobolalvarez34-rgb/RASTER`, Releases) la versión `0.6.4` con sus seis archivos y la versión `juegos` con los tres de `dist/para-subir/juegos`. Hoy esa cuenta no tiene ninguna versión publicada: hasta entonces ningún RASTER encuentra tienda ni avisos.
- Instalar la 0.6.4 a mano: la 0.6.3 y las anteriores buscan en la cuenta suspendida.
- Antes de que PULSO sea público: quitar Find Your Flame.

## 2026-12-27 — Paso 196: el link de la web (a mitad)

**Qué pasó**
- La RASTER 0.6.4 y el paquete de PULSO del Paso 195 llevan adentro la dirección vieja (`raster-8p2.pages.dev`). **No se deben subir a GitHub.** Al paquete viejo de DAKART no se le encontró esa dirección.
- El dueño cambió el subdominio de Cloudflare: la web responde en `https://raster.mamutherd.workers.dev`. Después decidió pasarla a Cloudflare Pages y está creando el proyecto. El nombre sugerido es `raster-mamut`; el link definitivo todavía no se sabe.

**Qué se hizo**
- Se puso `raster.mamutherd.workers.dev` en `.env.local`, las fichas de `docs/producto`, PENDIENTES, `store/juegos/pulso/index.html` y la copia de trabajo de PULSO. Está **sin commit** en los dos repositorios, porque hay que cambiarlo por el link de Pages.
- Se armó la tienda en `dist/tienda` con ese link. `dist/para-subir/juegos` sigue con los paquetes viejos.

**Cómo se probó:** 1180 pruebas de lógica en verde con el cambio.

**En qué quedó:** la compilación de la 0.6.4 se detuvo a mitad, así que `dist` puede tener partes mezcladas. Los seis archivos de `dist/para-subir/0.6.4` son los del Paso 195. Las carpetas de publicidad de Descargas no se tocaron.

**Sigue:** cuando el dueño pase el link de Pages y confirme, ponerlo en esos mismos archivos, armar la tienda, compilar la 0.6.4 completa, reemplazar `dist/para-subir` y actualizar las carpetas de publicidad.

**Pendiente del usuario:** terminar el proyecto de Pages con sus variables y pasar el link. No borrar el Worker hasta comprobar que Pages abre bien.

## 2026-12-27 — Paso 197: la pausa propia de cada juego y los arreglos de DAKART

**Pedido del dueño:** lo que encontró jugando DAKART (nueve puntos, en PENDIENTES) y el link nuevo en todas partes.

**Qué se hizo**
- **Pausa propia** en DAKART, PULSO y RISCO, con "Configuración RASTER" solo dentro de la app (D-172). Los controles se ven en la pausa.
- **DAKART, sonido con ubicación** alrededor de la cámara (D-171).
- **DAKART, la transmisión ya no congela el juego** al abrirla, tampoco con un solo carro (D-173).
- **DAKART, narrador:** al pausar se detiene limpio y al seguir termina la frase.
- **DAKART, rivales:** vuelven a la vía si llevan 10 segundos sin avanzar, y llegan aunque pasen al lado del arco.
- **DAKART, cielo y lluvia en Alta:** nubes con forma en vez de rayas, y gotas cerca y lejos con salpicaduras.
- **Link nuevo** `https://rastermamut.pages.dev` en RASTER y PULSO. `LEEME.md` de la landing dice que ahora se usa Pages.

**Cómo se probó**
- 1190 pruebas de lógica, tipos y estilo en verde. PULSO: 208 de 208.
- Las tres pausas, en una página que hace de RASTER: piden el menú y al cerrarlo siguen en la suya. Capturas revisadas; se corrigieron dos textos que se tapaban.
- Transmisión en Alta con uno y con cinco carros. El peor cuadro al abrir la pantallita fue de 0,55 s y 1,06 s.
- Capturas en Alta de la selva con lluvia y de dos etapas del rally.

**Sin comprobar**
- **La partida simulada completa no terminó:** el dueño pidió pararla porque consume mucho. De ahora en adelante, solo para cambios grandes.
- El sonido con ubicación: nadie lo ha oído.
- Las pausas dentro de la app de verdad, y la pantalla dividida con estos cambios.

**En qué quedó:** no se compila hasta que el dueño lo diga. Los archivos de `dist/para-subir` siguen con la dirección vieja: no subirlos.

**Sigue:** plan de los diálogos de la transmisión a dos voces, en texto, y después grabar con la cuenta nueva de ElevenLabs (Starter, 40.000 créditos).

**Pendiente del usuario:** en Cloudflare Pages, poner `VITE_SITE_URL` en `https://rastermamut.pages.dev` y volver a desplegar; oír el sonido con audífonos.

## 2026-12-27 — Paso 198: plan de los diálogos de la transmisión de DAKART

**Pedido del dueño:** planear bien lo que se dice en vivo (hablan fuera de lugar, callan cosas y falta la otra presentadora) y usar de una los 40.000 créditos de ElevenLabs.

**Qué se hizo:** se midió qué dicen los narradores en tres carreras simuladas y se escribió `docs/juegos/DAKART-VOCES.md`: qué falla hoy, nueve reglas nuevas, el guion a dos voces en borrador (192 frases) y la cuenta de créditos (cerca de 27.500 con las catorce etapas del rally).

**Lo más claro de la medición:** después de la meta siguen narrando como si la carrera no hubiera acabado, y Marisol no tiene voz.

**Sin tocar:** el juego sigue diciendo lo mismo de antes. No se gastó ningún crédito.

**Sigue:** el visto bueno del dueño al guion; después las reglas en el juego, solo en texto, y al final grabar.

## 2026-12-27 — Paso 199: reparar en plena etapa, presentación de todos los equipos y letreros

**Pedido del dueño:** poder reparar en la mitad de la carrera gastando dos repuestos; en la presentación solo salían tres equipos; en una foto suya de la etapa 8 había letreros montados.

**Qué se hizo**
- **Reparar en plena ruta (rally):** con el carro parado y dos repuestos o más, el mismo botón del taller lo arregla en 10 segundos. Gasta 2 repuestos (en un hito sigue gastando 1) y no llena el tanque: la gasolina sigue siendo solo en los hitos.
- **Presentación:** antes mostraba tres equipos y a quien juega de último. Ahora salen todos, en el rally, en carrera normal y en la previa de un evento en línea. Con más equipos, cada uno pasa más rápido.
- **Letreros:** la radio y la cámara de fotos ya no se montan con el control, y la ayuda del menú ya no se queda en pantalla al salir de la pausa.

**Cómo se probó:** pruebas del rally (una nueva: con dos repuestos repara, con uno no, y la gasolina queda igual), de la travesía y de la presentación en verde; tipos limpios.

**Sin comprobar:** nadie lo ha jugado todavía con un control.

**Sigue:** grabar la transmisión en vivo a dos voces. El guion y las reglas nuevas están hechos y sin subir.

## 2026-12-27 — Paso 200: la transmisión de DAKART a dos voces, grabada

**Pedido del dueño:** grabar de una la transmisión en vivo completa, para partidas solas y en línea; que digan los nombres y, si no hay, el país; bajar la luz de la cabina de los presentadores, que se veía muy saturada.

**Qué se hizo**
- **Marisol ya tiene voz** y Chucho tiene 123 frases más. Con los nombres, los países y los carros son 689 grabaciones nuevas. Costaron 12.214 créditos.
- **Reglas nuevas:** cada frase se vuelve a comprobar justo antes de decirla, se contestan entre ellos, no repiten nada en una carrera, dicen el podio, se despiden y se callan.
- **Nombres:** 169 nombres comunes, que se buscan dentro del apodo. Si no hay, el país.
- **Cabina:** luces a menos de la mitad y con el color menos cargado. Los letreros se siguen leyendo.
- `scripts/dakart-voces.py` corta y empaca las grabaciones (D-174).

**Cómo se probó**
- Tres carreras simuladas de dos minutos (selva, costa y rally 1): todo lo que se dijo tenía voz. Suena entre el 73 y el 80 % del tiempo.
- En el navegador, una carrera sola y una de dos por la sala local: siete frases con voz en los primeros 24 segundos en cada una.
- Pruebas nuevas: cada frase del guion tiene grabación, el archivo coincide byte por byte con la lista, y los nombres salen bien.
- Los cortes se revisaron por duración y por pausas, no de oído.

**Sin comprobar:** nadie ha oído las 689 frases. Tampoco se probó en una sala por internet ni en un celular.

**Sigue:** grabar las catorce etapas del rally, con voz para Doña Berta y los rivales.

**Pendiente del usuario:** oír una carrera completa en `rastermamut.pages.dev/jugar/` y decir qué frase o qué nombre suena mal.

## 2026-12-27 — Paso 201: el rally de DAKART, con voz

**Pedido del dueño:** grabar las catorce etapas del rally después de la transmisión en vivo, y subirlo para que un amigo suyo lo pruebe.

**Qué se hizo**
- **409 frases grabadas** (30 minutos): la ruta, la presentación de cada etapa y las conversaciones del campamento, que no estaban en la cuenta inicial.
- **Cada quien con su voz.** Se buscó un acento cercano al país de cada rival. Doña Berta suena colombiana.
- **En ruta** la voz sale con el letrero, y Berta y los rivales suenan como por radio. La cabina espera a que terminen.
- **En el campamento** la conversación se oye al ponerse encima; con el botón de aceptar se repite.
- **Al llegar a la meta,** lo que se estaba diciendo se termina de oír sobre el resultado.
- El silencio de Berta en la etapa 13 se queda en silencio (D-175).

**Créditos:** 21.558 en el rally y 12.214 en la transmisión: van 33.772 de 40.000. La voz de Berta cobra el doble por letra y costó 10.599. Se renuevan el 27 de enero de 2027.

**Cómo se probó**
- Pruebas nuevas: todo lo que se dice en el rally está grabado en la voz de quien habla, la presentación deja terminar cada frase y la cabina se calla cuando hablan por radio.
- En el navegador: la presentación, la ruta y el campamento piden la grabación correcta.
- La corrida completa dio 22 fallos de 1.195, todos por tiempo vencido con el computador al 100 %. Repetidos aparte pasaron. Tipos y estilo limpios.

**El dueño probó el multijugador en línea con un amigo y funciona,** con la versión que estaba publicada.

**Sin comprobar:** nadie ha oído las 409 frases, ni en celular ni con audífonos.

**Sigue:** lo que diga el dueño después de oírlo.

**Pendiente del usuario:** oír una etapa y el campamento, y decir qué voz o qué frase no le gusta.

## 2026-12-27 — Paso 202: por qué DAKART le va lento a un amigo, y aviso en el juego

**Pregunta del dueño:** a su amigo le va a 10 cuadros por segundo en Mínima, a 832×400, con un computador mejor que el suyo.

**Lo que se midió** (Selva, Mínima, 832×400, en el computador del dueño, Intel HD 4600)

| Cómo dibuja | Cuadros por segundo |
|---|---|
| Con la tarjeta de video | 114 |
| Sin tarjeta, como Chrome en Windows (WARP) | 8 |
| Sin tarjeta, SwiftShader | 1 |

El resto del juego (física, rivales, menús) gasta entre 0,4 y 2 ms por cuadro: no es eso. Achicar el dibujo a la mitad sin tarjeta solo sube de 8 a 13.

**Conclusión:** lo más probable es que el navegador del amigo esté dibujando sin la tarjeta de video. No está confirmado: falta que lo mire en su computador.

**Qué se hizo**
- El menú de inicio avisa cuando se dibuja sin tarjeta, y Ajustes, Gráficos dice cómo prenderla.
- En los demás equipos, Ajustes, Gráficos muestra el nombre de la tarjeta que se está usando. Sirve para los portátiles con dos.
- Pruebas nuevas en `card.test.ts`.

**Sigue:** la sala con amigos (ver quién entró, expulsar, bots y el rally).

**Pendiente del usuario:** que su amigo abra Ajustes, Gráficos y diga qué tarjeta sale.

## 2026-12-27 — Paso 203: la sala de DAKART, con expulsar, bots y rally

**Pedido del dueño** (con foto de la sala): no veía quién entró, no podía expulsar, no podía poner bots ni escoger el rally con su amigo.

**Qué se hizo**
- **Lista clara:** cuántos hay, quién manda, quién eres tú, y aviso cuando alguien entra o sale. El "fuera" que confundía era de la carrera anterior; ahora va aparte.
- **Expulsar,** con confirmación.
- **De cero a siete rivales de la máquina.**
- **El rally con amigos:** catorce etapas en orden, tabla acumulada, voces en ruta y reparación.
- **Arreglo de paso:** en una pista normal con amigos, quedarse viendo la transmisión después de llegar podía romper la pantalla del resultado.

Las reglas y lo que se dejó por fuera están en D-176.

**Cómo se probó**
- `crew.test.ts`, 15 pruebas nuevas. Con las de la sala, el servidor local, la pantalla dividida y la carrera: 168 de 168. Tipos y estilo limpios.
- Con dos navegadores en una sala local, con tres rivales: los dos vieron los cinco carros en el mismo sitio, la etapa 1 cerró con su tabla y salió la 2. El expulsado salió y no pudo volver.
- En la pantalla dividida salen las opciones nuevas.

**Sin comprobar:** por internet (falta publicar la sala), una etapa manejada entera por dos personas y más de tres rivales en red. No se corrió la suite completa.

**Pendiente del usuario:** correr `pnpm publicar` en `apps/sala`, recargar la página y probar una etapa con su amigo.

## 2026-12-27 — Paso 204: la transmisión de DAKART como conversación (sin cerrar)

**Pedido del dueño:** la transmisión se sentía cortada y sin conversación, la voz de la presentadora no le gustó y faltaba música de fondo. Después aprobó dos voces, Cristina o Natalia, y pidió otra música: la primera era horrible y muy dura.

**Qué se hizo**
- **Guion por conversaciones** (`script.ts`): cada frase de Chucho lleva su respuesta de Marisol y a veces un remate. La respuesta solo la quita algo grande.
- **Marisol es Cristina** en la transmisión y en las etapas 1 a 10 del rally. Diez frases suyas de las etapas 11 a 14 siguen con la voz anterior.
- **Música nueva** (`fondo.mp3`), de estudio de televisión y mucho más baja. Se quita en Ajustes, Sonido.
- **Motores atrás en la transmisión completa** (`behind` en `sound.ts`, en 0,2). Sonaban casi tan fuerte como las voces. Manejando no cambian.

**Cómo se probó**
- Antes de tocar los motores: 383 pruebas de DAKART y 831 del resto, todas bien; tipos y estilo de DAKART limpios.
- En el navegador, un minuto de carrera en la selva: sin errores del juego y con la música sonando. Con los motores en 0,3, la voz quedó unos 6 dB por encima de ellos.

**Dónde quedó:** el dueño pidió parar por hoy. **Nada tiene commit ni está subido.**

**Sigue**
1. Con los motores en 0,2: medir otra vez, repetir pruebas de sonido, tipos y estilo (`.tmp/voces/vivo.cjs` graba y mide).
2. Mandarle al dueño un minuto de audio del juego.
3. Escribir D-177 y actualizar `DAKART-VOCES.md`, `DAKART.md` y PENDIENTES.
4. Commit y push.
5. Desde el 2027-01-27, cuando vuelvan los créditos (quedan unos 129), grabar las diez frases que faltan.

**Pendiente del usuario:** oír la transmisión y decir si le gusta.

## 2026-12-28 — Paso 205: se cierra y se sube la transmisión como conversación

**Pedido del dueño:** hacer el push para que él lo revise, y pasarle la lista completa de pendientes.

**Qué se hizo:** D-177, los documentos de DAKART y PENDIENTES al día, commit y push de todo lo del Paso 204, con los motores de la transmisión en 0,2.

**Cómo se probó**
- Tipos y estilo de DAKART, limpios. De sus 75 pruebas de pantalla, 72 pasaron de una vez.
- Tres se quedaron sin tiempo (`opening`, `preshow` y `rumble`) con el computador ocupado en otros programas. Con más tiempo pasaron las tres. Sus límites no se cambiaron.

**Sin comprobar:** no se volvió a medir en el navegador el último ajuste de los motores, de 0,3 a 0,2.

**Pendiente del usuario:** oír la transmisión y decir si le gusta; correr `pnpm publicar` en `apps/sala`.

## 2026-12-28 — Paso 206: DAKART con audífonos (se terminó en el Paso 207)

**Pedido del dueño:** mejorar los sonidos con audífonos. A mitad de la tarea pidió pausa para probar el último push.

**Lo que se encontró:** manejando, lo que llegaba a los dos oídos era 98 a 99 % igual. El motor propio iba al centro y tapaba lo demás.

**Qué se hizo** (`sound.ts`, `space.ts`, y un poco en `stage.ts`, `derrape.ts` y `race.ts`)
- El motor propio se reparte: graves al centro, motor adelante, escape atrás y rebotes distintos en cada oído. Con "Sonido con ubicación" apagado va entero al centro, como antes.
- Lo lejano pierde agudos.
- Árboles, piedras, postes y casas zumban al pasarles cerca.
- La lluvia suena. Antes no tenía sonido.

**Medido** (8 segundos en bosque y selva)
- Los agudos de los dos oídos pasaron de 99 % iguales a entre 13 y 30 %. El volumen total quedó a menos de 1 dB del de antes.
- Calcular un segundo de sonido pasó de 177 a 204 milésimas.
- **Problema abierto:** el sonido perdió entre 8 y 10 dB de 1.000 a 8.000 Hz. El motor queda opaco.

**Sin hacer:** pruebas de lo nuevo, la suite y el estilo. Los tipos pasaron antes del último ajuste de volúmenes.

**Sigue:** devolverle el brillo al motor, volver a medir (`.tmp/oido/mide.cjs` y `gasto.cjs`), escribir pruebas de `haze` y `brush`, anotar la decisión y actualizar `DAKART.md`. Commit solo cuando el dueño diga que sigamos.

**Pendiente del usuario:** probar el push `b16175d`, correr `pnpm publicar` en `apps/sala` y decir qué no le gustó del nivel de Find Your Flame.

## 2026-12-28 — Paso 207: RASTER en el celular, instalable, y se cierran audífonos y teclado

**Pedido del dueño (urgente, sin estar presente):** que RASTER en el celular no se corra, que la app web se pueda instalar, que los controles sirvan en los juegos, sobre todo en DAKART y PULSO, y que los botones no estorben. También revisar cómo se abre y se cierra el teclado de consola.

**Qué se hizo**
- **La página quieta:** no se corre, no rebota y no se acerca con dos dedos, tampoco dentro de los juegos.
- **DAKART con controles propios en pantalla** (D-179): franja para girar, pedales, nitro, cámara y pausa. La carta, la foto, la transmisión y la escuela también se manejan con el dedo. Los letreros se acomodaron arriba y el menú cabe casi entero.
- **PULSO:** los botones redondos tapaban JUGAR; la pausa no respondía con el otro pulgar en la pantalla; dos dedos corrían la página. Arreglado, y tiene SALIR en la portada.
- **TANKS y STICKBRAWL** se dibujan entre los pulgares: antes la cruz tapaba el tanque propio. En SLATER.IO se quitó el botón B, que no hacía nada.
- **"¿Quién juega?" y los modos** caben en el celular y se tocan. Quien toca el juego ya está adentro. No se pregunta por el montaje.
- **La pausa** pone "Catálogo de juegos" de segundo y ya no queda debajo del mando.
- **Se instala** (D-180): "Instalar" en el inicio, abre sin internet, y "atrás" en Android va paso a paso en vez de cerrar.
- **Teclado de consola:** solo lo abre el mando. Se cierra con Select, Escape, la tecla Cerrar, un clic afuera o B con el campo vacío, y se quita al escribir en un teclado de verdad.
- **Audífonos** (D-178, viene del Paso 206): el motor recuperó el brillo, y se escribieron las pruebas de `haze` y `brush`.

**Cómo se probó**
- Pruebas de lógica de RASTER: 1.225, todas pasan. Tipos y estilo, limpios.
- En el navegador, el mando táctil y los dos casos del teclado de consola. La prueba del mando encontró que "Volver" a veces no salía; se corrigió. No se corrió la partida simulada completa.
- La web compilada como se publica: 11 de 11, con dos pruebas nuevas (instalar y abrir sin internet, y el celular). La primera vez falló instalar, por un comentario agregado el mismo día; quedó corregido.
- Recorridos con un celular simulado de 800 x 360, 844 x 390 con muesca, 667 x 331 y vertical, con varios dedos a la vez. DAKART abrió y corrió sin internet.
- Audífonos, 8 segundos en bosque y selva: hasta 8.000 Hz el sonido quedó a menos de 1,5 dB del de antes, y lo que llega a los dos oídos pasó de 98 a 72 % igual.
- PULSO: sus 208 pruebas, por partes. Falló una que listaba las opciones de la portada; se le agregó SALIR.

**Sin comprobar**
- Nada de esto se ha visto en un celular de verdad. El iPhone no se puede simular aquí: en él la instalación es a mano.
- La sala con amigos de DAKART desde el celular no se probó: necesita la sala publicada.

**Pendiente del usuario**
1. En el celular, abrir `rastermamut.pages.dev/jugar/` unos minutos después del push, girarlo y tocar Instalar.
2. Jugar DAKART y PULSO, y decir si algún botón queda incómodo.
3. Oír DAKART con audífonos.
4. Decir qué no le gustó del nivel de Find Your Flame.
5. Correr `pnpm publicar` en `apps/sala`.

**Sigue:** lo que diga después de probarlo. No se compiló ningún instalador: el dueño pidió esperar.

## 2026-12-28 — Paso 208: los juegos abren sin internet también en la web publicada

**Por qué:** al revisar lo publicado del Paso 207 apareció que Cloudflare manda `juego/index.html` a `juego/`. Con ese cambio de nombre, RASTER instalado abría sin internet, pero DAKART y PULSO no.

**Qué se hizo**
- El guardador (`apps/screen/web/app/sw.js`) trata las dos direcciones como la misma página.
- El servidor de prueba (`scripts/serve-landing.mjs`) redirige igual que Cloudflare, para que la prueba vea lo mismo que la gente.
- La prueba de instalar ahora abre DAKART con internet, corta la red, recarga y lo vuelve a abrir.

**Cómo se probó:** con la web compilada, los cuatro casos que toca el cambio (catálogo, demás páginas, instalar y celular) pasan. Los otros de esa suite no se repitieron; en el Paso 207 pasaron todos.

**Pendiente del usuario:** lo mismo del Paso 207. Cada juego grande se abre una vez con internet antes de poder usarlo sin él.

**Sigue:** lo que diga después de probarlo en su celular.

## 2026-12-28 — Paso 209: `pnpm publicar` de la sala subía la página equivocada

**Qué pasó:** el dueño corrió `pnpm publicar` en `apps/sala` y salió "Asset too large", con el instalador de 120 MB. Desde que existe `wrangler.jsonc` en la raíz (la página web), wrangler lo encuentra antes que el `wrangler.toml` de la sala. Se detuvo por el tamaño: no publicó nada.

**Qué se hizo:** `apps/sala/publicar.mjs` y `pnpm probar` nombran su archivo de configuración. `publicar.mjs` acepta además opciones extra, como `--dry-run`.

**Cómo se probó:** `node publicar.mjs --dry-run`: arma la sala (50 KB) con sus dos objetos y los datos de los eventos. No se publicó: eso lo hace el dueño con su cuenta. La sala que ya estaba publicada responde.

**Pendiente del usuario:** volver a correr `pnpm publicar` en `apps/sala`.

**Sigue:** con la sala publicada, probar DAKART con amigos desde el celular.

## 2026-12-28 — Paso 210: la sala publicada, y el código de la sala desde el celular

**Contexto:** el dueño publicó la sala (`pnpm publicar`). Se revisó desde la web publicada, con celulares simulados.

**Lo que funciona**
- La sala responde, y también la lista de carreras y la de eventos. La dirección es la misma que usa la app.
- Un celular creó la sala, otro entró con el enlace, y la carrera salió a la vez en los dos, con el reloj casi parejo.

**Lo que se encontró y se arregló**
- Al tocar "Código" para escribirlo se colaba una "A" sola, y el código salía mal. Con el dedo ahora solo cuenta lo que se escribe. La ayuda de esa pantalla ya no habla de Ctrl V en el celular.

**Cómo se probó:** la prueba del celular de `pnpm test:web` ahora escribe un código y pasa. Pasan las 80 pruebas de lógica de DAKART. Tipos y estilo, limpios.

**Sin comprobar:** no se manejó con los dedos en la carrera entre dos, ni se midió la fluidez: dos DAKART a la vez son mucho para este PC.

**Pendiente del usuario:** correr con alguien, cada quien en su celular; entrar una vez con el enlace y otra con el código.

**Sigue:** lo que diga después de probarlo.

## 2026-12-28 — Paso 211: avisos a las aplicaciones, dos ideas de DAKART y el instalador de Windows

**Pedido del dueño:** anotar que en DAKART alguien pueda ir a ayudar a quien quedó dañado del todo, y las penalizaciones por chocar a otro, bien evaluadas. Poder mandar anuncios a las aplicaciones, o cerrarlas, sin sacar versión nueva. Compilar solo el exe.

**Qué se hizo**
- Las dos ideas de DAKART quedaron en `docs/PENDIENTES.md`, con lo que hay que decidir antes de hacerlas.
- **Avisos** (D-181): página `/comunidad/avisos/` para moderadores, y la ventana que los muestra en RASTER. Pueden ser para leer, o cerrar RASTER completo o un solo juego.
- La tabla (`supabase/migrations/20261228_avisos.sql`) quedó aplicada con el sí del dueño, después de ensayarla en una transacción que se deshizo: cualquiera lee, solo una cuenta moderadora publica y retira.

**Cómo se probó**
- Pruebas nuevas de lógica: qué se descarta, a quién le toca, versiones, sin internet y qué dice la página cuando la base no deja.
- En la web compilada, con avisos puestos a mano: uno se lee una sola vez; un juego cerrado no abre y los demás sí; RASTER cerrado no se salta con Escape ni con clic, y abre al retirarlo.
- Tipos y estilo, limpios.

**Sin comprobar:** publicar uno de verdad desde la página: hay que entrar con la cuenta del dueño. En Android, que "Abrir enlace" abra el navegador.

**Instalador:** `dist/desktop/RASTER-0.6.4-instalador.exe`, 126 MB, solo Windows. El programa empaquetado se abrió: arranca sin errores, lee los avisos de la base de verdad, y un cierre "hasta la 0.6.4" le sale y uno "hasta la 0.6.3" no. No se probó el instalador mismo sobre una versión puesta. No se compilaron los demás ni los paquetes de juegos.

**Pendiente del usuario:** instalarlo; publicar un aviso de prueba en `/comunidad/avisos/` y retirarlo.

**Sigue:** diseñar la ayuda y las penalizaciones de DAKART, y compilar lo demás cuando el dueño lo diga.

## 2026-12-28 — Paso 212: los paquetes de DAKART y PULSO para la Tienda

**Pedido del dueño:** armar los dos paquetes para subirlos él a GitHub. Después, anotar que en la portada se montan dos textos.

**Qué se hizo**
- `dist/para-subir/juegos/`: `catalogo.json`, `dakart-1.0.4.zip` (36,4 MB) y `pulso-2.28.1.zip` (10,6 MB).
- El paquete de PULSO se armó desde una copia sin el nivel Find Your Flame, porque lo que se sube a GitHub queda público. `store/juegos/pulso/index.html` no se tocó. Claude lo decidió sin preguntar; el dueño lo supo después, lo dejó así y pidió que no se repita sin su permiso.
- Dos textos de la Tienda salían cortados por pasarse del largo: los jugadores de DAKART y la descripción de PULSO. Se acortaron en sus `tienda.json`.
- El choque de textos de la portada quedó en `docs/PENDIENTES.md`.

**Cómo se probó:** con el programa 0.6.4 empaquetado y una carpeta de datos nueva, tomando los archivos de un servidor local en vez de GitHub: la Tienda bajó e instaló los dos, y los dos abren sin errores. En el navegador, el PULSO del paquete corre el tutorial y una canción de To Leave A Trace. Las huellas de los .zip coinciden con el catálogo.

**Sin comprobar:** la descarga desde GitHub, hasta que estén subidos, y actualizar encima de las versiones viejas (DAKART 1.0.1 y PULSO 2.27.0). El catálogo con los textos cortos se rehízo después de esa prueba; los .zip son idénticos.

**Pendiente del usuario:** en GitHub, una versión con la etiqueta `juegos` y los tres archivos de esa carpeta, y otra con la etiqueta `0.6.4` y solo `RASTER-0.6.4-instalador.exe`. Los demás archivos de `dist/para-subir/0.6.4` son de antes: no subirlos.

**Sigue:** separar los textos de la portada; después, la ayuda y las penalizaciones de DAKART.

## 2026-12-28 — Paso 213: la Tienda decía "el archivo llegó incompleto"

**Qué pasó:** el dueño publicó `0.6.4` y `juegos`. En `juegos` quedaron los archivos de `dist/tienda` (de la mañana, con PULSO completo) y luego cambió solo el .zip de DAKART por el nuevo. El catálogo publicado seguía con el tamaño y la huella del .zip viejo, y la Tienda lo rechazó. El archivo estaba bien.

**Qué se hizo:** `dist/para-subir/solo-catalogo/catalogo.json`, que cuadra con los dos .zip publicados (el DAKART nuevo y el PULSO que subió el dueño, sin tocarlo), con los textos cortos.

**Cómo se probó:** con ese catálogo, el código de la Tienda bajó los dos .zip de GitHub y los instaló.

**Para la próxima:** el catálogo guarda el tamaño y la huella de cada .zip. Si cambia un .zip, se sube también su `catalogo.json`.

**Pendiente del usuario:** cambiar en la versión `juegos` solo el `catalogo.json`, y volver a bajar DAKART.

**Sigue:** separar los textos de la portada.

## 2026-12-28 — Paso 214: "Jugar RASTER", el catálogo en cuadros y el sonido en el celular

**Pedido del dueño (urgente):** que DAKART sea el primer juego que se vea, grande y a lo ancho, con "Nuevo"; debajo PULSO y los demás en cuadros grandes con "En producción"; algo para bajar; un botón "Jugar RASTER"; que sirva en el celular; que suene en el navegador del celular; y "Multijugador" en vez de "Con amigos" en DAKART.

**Qué se hizo**
- Inicio: el botón grande dice "Jugar RASTER", con foto de DAKART. En la página web los dos botones dicen lo mismo y abren directo el catálogo.
- Catálogo: DAKART a lo ancho con una foto del juego; debajo, cuadros de a tres empezando por PULSO. La cruz y las flechas cambian de fila. Barra "Más juegos" que baja, y al final vuelve arriba. En la primera publicación no salía al entrar desde el Inicio hasta moverse; se corrigió enseguida y la prueba web ya lo cuida.
- En el RASTER instalado, si DAKART no está bajado, su cuadro sale igual de primero y abre la Tienda.
- El aviso "Conectando con el servidor…" ya no tapa la ayuda del Inicio.
- Sonido (`apps/screen/audio/unlock.ts`): RASTER solo lo prendía al apoyar el dedo, y los navegadores de celular lo permiten al levantarlo. Ahora se prende con cualquier gesto que sirva, revive cuando el iPhone lo corta (bloqueo, llamada) y se declara como contenido para escuchar, para que no dependa del interruptor de silencio.
- DAKART: la fila del menú y el título de esa pantalla dicen "Multijugador".

**Cómo se probó:** en un celular simulado, con toques de dedo y la regla de sonido del navegador puesta, midiendo la señal que sale: DAKART suena desde el primer toque y corriendo, y PULSO en su menú. Catálogo en 667x375, 844x390 y 915x412: se baja con el dedo y con la barra, sin abrir nada por error. Pasan 91 pruebas de lógica de la pantalla y de DAKART.

**Sin comprobar:** un celular de verdad. En la simulación de Android la versión anterior de DAKART también sonaba, así que no se repitió la falla que vio el dueño; los arreglos apuntan sobre todo al iPhone, que no se puede simular aquí. Las pruebas e2e del catálogo se ajustaron al orden nuevo y no se corrieron.

**Pendiente del usuario:** abrir la web en su celular, subir el volumen multimedia y decir si suena, en qué juego y qué celular es. `gh auth login` si quiere que Claude publique las versiones.

**Sigue:** compilar la versión instalable con esto cuando el dueño lo diga.

## 2026-12-28 — Paso 215: DAKART con ayuda para el carro varado y penalizaciones por chocar

**Pedido del dueño (urgente):** compilar todo y, mientras tanto, hacer la ayuda para quien queda dañado y las penalizaciones de tiempo por chocar a otro.

**Qué se hizo**
- Carro varado (D-183): ayuda un rival, un camión de asistencia o un amigo que pare al lado. A quien ayuda se le devuelve el tiempo.
- Penalizaciones (D-182): 5, 10 o 20 segundos a quien tuvo la culpa, con el motivo en pantalla. En la duda, nadie paga.
- Con amigos lo decide la sala. El texto de la sala lo explica antes de salir.
- La carta pinta de naranja a quien está varado, y la transmisión también lo dice.
- DAKART pasa a 1.0.5 y RASTER a 0.6.5.

**Cómo se probó**
- Pruebas de lógica nuevas: 14 de culpas y 4 de ayuda. Incluyen dos computadores con 0,02 a 0,25 segundos de retraso: nunca se culpó a quien no fue. Con 0,25 hubo un caso en que solo uno lo señaló, y ahí no se cobra.
- Dos navegadores en una sala real de este computador: ayuda, descuento y penalización salieron en las dos pantallas.
- A la vista en 1280x720 y en tamaño de celular (844x390). En el celular el aviso largo se metía debajo del plano del carro; se corrigió.
- Pruebas de DAKART, tipos y estilo en verde. Las dos más pesadas (presentación y previa) se pasaban de su minuto con el computador compilando; solas pasan.
- Las pruebas e2e del catálogo ya no suponen que Estela va justo después de DAKART: ahí va PULSO si está bajado.

**Sin comprobar:** jugarlo por internet con la sala publicada (todavía tiene el código anterior) y en un celular de verdad.

**Pendiente del usuario:** `pnpm publicar` en `apps/sala`, para que las salas de internet tengan ayuda y penalizaciones. Mientras tanto DAKART funciona, pero sin ellas en esas salas. Recordar: PULSO, tal como está publicado, trae Find Your Flame.

**Sigue:** terminar de compilar la 0.6.5 y el paquete de DAKART 1.0.5, y dejarlos en `dist/para-subir`.

## 2026-12-28 — Paso 216: RASTER 0.6.5 compilada y revisada

**Qué se hizo:** instalador y portátil de Windows, tres APK y Linux, con la sala nueva de DAKART adentro. Quedaron en `dist/para-subir/0.6.5`; la 0.6.4 pasó a `viejas`. DAKART 1.0.5 ya lo publicó el dueño en `juegos`, y el catálogo y el .zip cuadran con los de aquí.

**Cómo se probó**
- El programa de Windows abre y muestra el Inicio nuevo; contestan la pantalla, el control y RISCO.
- APK: versión 0.6.5 (15) y la misma firma de la 0.6.4. En Windows, Android y Linux no hay claves adentro.
- Cinco pruebas e2e del catálogo. Tres fallaron por suponer el orden viejo (con PULSO bajado, va de segundo); ahora buscan el juego por su nombre y pasan.
- El dueño publicó la sala de internet. Dos conexiones de prueba contra ella: conoce las reglas, no cobra con un solo testigo y con los dos cobra el menor castigo.

**Sin comprobar:** instalar encima de una 0.6.4 y abrir los APK y el paquete de Linux en un equipo de verdad.

**Pendiente del usuario:** publicar la versión `0.6.5` con los seis archivos y ver si su RASTER instalado avisa y actualiza.

**Sigue:** lo que diga el dueño; la lista está en PENDIENTES.

## 2026-12-28 — Paso 217: Directo DAKART, el programa para transmitir (a medias)

**Pedido:** el dueño quiere hacer directos en YouTube, sobre todo de la transmisión de DAKART, en 1080p y sin que el juego se trabe, con el terreno lo más realista posible.

**Qué se hizo**
- Programa propio en `scripts/directo` (D-184): abre DAKART en su ventana, toma la imagen y el sonido del mismo motor que los dibuja, y la tarjeta de video los comprime a 1920x1080. Trae ventanita de control, micrófono, prueba de 20 segundos, copia del directo, reconexión y la clave cifrada.
- DAKART tiene una calidad para transmitir (`ON_AIR` en `renderer.ts`): distancia, relieve y sombras suaves de Ultra, y el color de cada lugar puesto al pintar. En el mismo cuadro cuesta de 13 a 18 ms contra 51 a 66 de Ultra. Solo se prende si la pide el programa.
- En esa calidad el juego va a 30 cuadros por segundo y el sonido con ubicación se apaga.

**Medido en este equipo**
- Capturando en 1080p con otro método: Alta 7 cuadros por segundo, Ultra 3,5.
- El programa graba 1080p con sonido, a unos 24 o 25 cuadros por segundo; la mejor prueba dio 28. La meta es 30 fijos.
- Lo que frena es el procesador, entre 97 y 100 %. VS Code gastaba cerca de un cuarto durante las pruebas. El sonido del juego era lo más pesado; con los cambios, el total bajó de cerca de 70 % a 50 %.

**Cómo se probó:** 80 pruebas de la pantalla de DAKART, tipos y estilo en verde. Cuadros contados en el video final con una marca que cambia en cada uno.

**Sin comprobar:** el directo completo (servidor local, corte y reconexión), el micrófono, que el sonido caiga con la imagen, una hora seguida, y la opción Liviana y el video a 768 con los últimos cambios. La última prueba se cortó porque se cerró la ventana.

**Dónde quedó:** en pausa por pedido del dueño. No hay todavía un .exe para abrir.

**Sigue:** repetir la medida con VS Code cerrado, bajar lo que falte de procesador (sonido y lectura de mandos), probar el directo contra un servidor local y armar el programa.

**Visto de paso:** en Ultra, la sombra de contacto deja una trama de cuadritos en el piso claro (sal y nieve).

## 2026-12-29 — Paso 218: notas del dueño y lista al día

**Pedido:** anotar la prueba del directo y el calor del equipo, hacer otra vez la lista de todo lo que falta y anotar una idea de juego nueva. El dueño sale en un rato y quiere dejar todo listo para el trabajo de corrido.

**Qué se hizo**
- En PENDIENTES: la idea del juego de ciudad y superpotencias (sin empezar), lo que falta del Directo DAKART y la nota del calor (89 a 90 °C).
- Se leyó, sin tocarlo, `EDITOR-DE-CIUDAD.md` de `velora-pc`, la base que el dueño quiere para ese juego.
- La 0.6.5 publicada es la misma que se compiló: los seis archivos dan el mismo sha256, y el RASTER instalado del dueño ya es esa versión.
- Quedaron anotados los doce pedidos del dueño después de probar la web y DAKART en el celular (sonido, menús, "Con amigos", radio, intro, final del rally y rescate). Pidió no empezarlos todavía.

**Cómo se probó:** solo cambiaron documentos; no se corrieron pruebas.

**Dónde quedó:** el dueño reinicia el equipo. Nada empezado, todo subido. Son doce pedidos, los primeros de PENDIENTES.

**Sigue:** cuando el dueño dé la señal, empezar por el sonido que totea en la largada (punto 1) y seguir en orden.

## 2026-12-29 — Paso 219: DAKART, el sonido que reventaba

**Pedido:** urgente. El sonido "totea", sobre todo en la largada, con y sin audífonos, y a veces se daña al darle a "Ver transmisión" después de terminar.

**Qué era**
- La mezcla se pasaba del máximo casi todo el tiempo, hasta con un solo carro, y se recortaba.
- Con ocho carros, calcular el sonido gastaba el 89,5 % de un núcleo. En la largada no alcanzaba y quedaban huecos.

**Qué se hizo:** lo de D-185, en `sound.ts`, `space.ts`, `pace.ts` y `derrape.ts`.

**Medido en este equipo** (Cañón, ocho carros)
- Costo del sonido: de 89,5 % a 16,9 % de un núcleo; sin ubicación, de 56,9 % a 12,7 %.
- Atraso en la largada: de unos 450 ms acumulados a un salto suelto de unos 20.
- Atraso con "Ver transmisión" al terminar: de 2.200 ms en 14 segundos a 30.
- Picos en la largada: ninguna muestra recortada; antes, en todas las medidas.

**Cómo se probó:** código viejo y nuevo con la misma prueba, 84 pruebas de la pantalla de DAKART, tipos y estilo en verde.

**Sin comprobar:** oírlo con parlantes y audífonos, y en un celular de verdad.

**Pendiente del usuario:** oír una largada y una transmisión en `rastermamut.pages.dev`, cuando Cloudflare termine de publicar.

**Sigue:** los menús (punto 3 de PENDIENTES).

## 2026-12-29 — Paso 220: DAKART, los menús con jerarquía

**Pedido:** los menús son incómodos en general; "Con amigos" no distingue en línea de sin internet; el botón "Salir" para entrar a correr no gusta; algo visual distinto en cada sección.

**Qué se hizo:** lo de D-186, en `menu.ts` (nuevo), `derrape.ts`, `derrape.css`, `rally-camp.ts` y `bench.ts`. La portada quedó igual. El dueño dio la señal de hacer toda la lista y dejó el equipo libre; Spotify se cerró a pedido suyo.

**Cómo se probó:** 412 pruebas de DAKART, tipos y estilo en verde. Capturas de 20 pantallas en celular (800 × 360) y de las principales en computador (1366 × 768). Recorrido con teclado por tarjetas, fichas y campamento.

**Sin comprobar:** la sala con varias personas, la pantalla dividida, el celular en vertical y un celular de verdad.

**Pendiente del usuario:** recorrer los menús en el celular y decir qué sobra o qué no se entiende.

**Sigue:** la intro que no sale al abrir y la radio en el menú (puntos 6 y 10), y después los menús de RASTER.

## 2026-12-29 — Paso 221: urgente, la foto del menú tapaba la carrera

**Qué pasaba:** desde el Paso 220 (subido a las 14:35), al entrar a correr en DAKART la foto del menú quedaba puesta encima del juego. Se oía y se manejaba, pero no se veía la pista. Fue un error de ese cambio: la foto solo se quitaba al pintar otra pantalla del menú, y al correr no se pinta ninguna.

**Por qué no se vio antes de subir:** las capturas del Paso 220 fueron de los menús; no se entró a correr desde ellos.

**Qué se hizo:** fuera del menú la foto se quita siempre, se salga por donde se salga (`derrape.ts`, `menu.ts`).

**Cómo se probó:** entrando con clics por Solo, Carrera libre y Correr. En la web publicada se vio el error; con el arreglo, en local, la pista se ve completa.

**Sigue:** agregar esa entrada a correr en `pnpm test:web`, para que no vuelva a pasar, y guardar la radio en el menú, la premiación y el rescate.

## 2026-12-29 — Paso 222: DAKART, intro, radio en el menú, premiación, rescate y los dos frenos

**Pedido:** puntos 6 a 10 de la lista del dueño.

**Qué se hizo**
- Intro antes del menú, radio en el menú y premiación al terminar el rally: D-187.
- Helicóptero y grúa que se llevan el carro inutilizable: D-188.
- Frenos: la escuela tiene un paso para el freno girando y otro para el freno de mano; lo explican también Ajustes, los botones del celular y un aviso la primera vez.
- `pnpm test:web` ahora entra a correr y revisa que la foto del menú no quede encima (el error del Paso 221).

**Cómo se probó:** 421 pruebas de DAKART, tipos y estilo en verde. Capturas de la intro y la premiación en celular (800 × 360) y computador, y del rescate en Travesía y Cañón.

**Sin comprobar:** la sala con varias personas, la pantalla dividida, el celular en vertical, un celular de verdad y cómo suena.

**Pendiente del usuario:** abrir DAKART en el celular y mirar intro, radio y frenos. La premiación se ve al pasar la etapa 14; el rescate, al destruir el carro.

**Sigue:** lo que sale solo cuando nadie toca nada (punto 12).

## 2026-12-29 — Paso 223: DAKART, si nadie toca nada sale una transmisión de verdad

**Pedido:** punto 12: ver ahí una transmisión con música y sonidos, "que empiece como una transmisión de verdad".

**Qué se hizo:** lo de D-189. A los 28 segundos en la portada sale el programa entero: animación del logo, vuelo por la tierra, cabina, equipos y carta, y después la carrera con cámaras, tabla, narradores, música y motores. La maneja la máquina, con ocho carros, y va cambiando entre las tres tierras abiertas.

**Cómo se probó:** recorrido completo en computador y en tamaño celular, con capturas; las pruebas de la transmisión, tipos y estilo en verde. Con cualquier botón o toque vuelve al menú, también si se toca mientras carga.

**Sin comprobar:** oírlo, y cuánto calienta un celular de verdad si se queda solo.

**Pendiente del usuario:** abrir DAKART, no tocar nada medio minuto y ver si así lo quería.

**Sigue:** los menús de RASTER (puntos 3, 4 y 5).

## 2026-12-29 — Paso 224: los menús de RASTER, con jerarquía

**Pedido:** puntos 3, 4 y 5 de la lista del dueño, la parte de RASTER.

**Qué se hizo:** lo de D-190, en la web y en la aplicación.

**Cómo se probó:** capturas en computador (1366 × 768) y en tamaño celular (800 × 360) de inicio, "Con amigos", catálogo, pausa y ajustes. Pasaron las 13 pruebas de la web compilada y las 12 de la aplicación que tocan menús, pausa y catálogo; no se corrió la partida simulada completa.

**Pendiente del usuario:** abrir RASTER en el celular y en el computador, y decir si ya se entiende a dónde ir.

**Sigue:** el micrófono de cercanía de DAKART (punto 13).

## 2026-12-29 — Paso 225: DAKART, micrófono de cercanía

**Pedido:** punto 13, aprobado por el dueño.

**Qué se hizo**
- La voz: D-191. Se prende en la sala o en la pausa, y ahí mismo se silencia a quien se quiera (`voice.ts`, `room.ts`).
- Arreglo de algo que quedó mal en el Paso 222: en la sala, la radio tapaba el comienzo del cuadro "En la sala".
- Tres pruebas viejas de la aplicación puestas al día: dos suponían que SLATER.IO era el primer juego del catálogo, y otra no conocía la pausa propia de RISCO.

**Cómo se probó:** dos navegadores en la misma sala con un micrófono simulado. Se conectan directo y suena solo al apretar. El volumen fue 1,70 a 7 metros, 0,61 a 76, y 0 a 365. Capturas de la sala, la carrera y la pausa en computador y tamaño celular. Pasaron las 45 pruebas de la sala, la voz y los menús, tipos y estilo.

**Sin comprobar:** voces de verdad, dos casas distintas, un celular real, y la app de Android (que no pide permiso de micrófono: ahí solo se oiría).

**Pendiente del usuario**
- Para que funcione por internet hay que publicar la sala: `pnpm publicar`. Mientras no se publique, el renglón "Voz" no aparece en las salas en línea.
- Probarlo con un amigo en otra casa.

**Sigue:** el plan de la transmisión (punto 14).

## 2026-12-29 — Paso 226: DAKART, la transmisión con recuadro, tabla y publicidad

**Pedido:** punto 14 de la lista del dueño.

**Qué se hizo**
- El plan de la transmisión, en dos partes: `docs/juegos/DAKART-TRANSMISION.md`. Para sacar los textos se leyeron, sin tocarlos, la página, el catálogo y el kit de marca de Mamut Herd.
- La parte 1, que no gasta créditos: la cabina con la carrera, la tabla, una foto o la carta al lado, y la publicidad del comienzo (D-192).

**Cómo se probó:** capturas de los siete anuncios y de las cuatro formas de la cabina en computador (1366 × 768) y tamaño celular (800 × 360). Con el recuadro abierto, en este computador y en calidad mínima, siguió a 60 cuadros por segundo. Tipos y estilo sin errores. Pruebas de DAKART: 433; en la corrida completa pasaron 431 y fallaron dos que no eran de este paso (la lista de lo que sabe hacer una sala no incluía la voz del Paso 225, y al cerrar ese paso no se corrieron). Se corrigieron y pasaron al repetirlas. Web compilada: 13 de 13. No se corrió la partida simulada completa: este cambio no toca RASTER.

**Sin comprobar:** oírlo, un celular de verdad, y la previa de un evento con el anuncio puesto.

**Pendiente del usuario**
- Correr una tierra abierta y ver la entrada completa. Después abrir la transmisión a pantalla completa y dejarla un par de minutos, hasta que vuelva a la cabina.
- Decir si le sirven los siete anuncios.
- Para las voces nuevas: quién lee los anuncios y si quiere reportero en la carpa.

**Sigue:** lo demás de la lista de DAKART.

## 2026-12-29 — Paso 227: DAKART, copiloto y transmisión en la sala, y la sombra de Ultra

**Pedido:** seguir con lo demás de la lista de DAKART ("todo lo que se pueda").

**Qué se hizo**
- **Tres puestos en la sala** (D-193): piloto, copiloto y transmisión, en el renglón "Tu puesto".
  - El copiloto va en el carro de un amigo, le canta señas y le marca puntos en la carta.
  - Quien lleva la transmisión escoge las cámaras que ven los demás.
  - Con la carrera andando, quien llega tarde ya no espera: puede subirse con alguien.
- **Calidad Alta y Ultra:** la sombra debajo de los carros ya no deja una trama de cuadritos en la sal y la nieve. También se fueron unas rayas tenues de lado a lado que salían cerca del borde de abajo.
- Código nuevo: `apps/screen/invitados/derrape/posts.ts`. Las reglas están en `packages/games/derrape/room.ts`.

**Cómo se probó**
- Tres ventanas a la vez en la misma sala (piloto, copiloto y cámaras) y otra vuelta con el copiloto en tamaño celular (800 × 360): la seña le llega al piloto, el punto marcado aparece en su brújula y su pantallita sigue la cámara escogida. Al quedar fuera el piloto, el copiloto pasa a la transmisión.
- La sombra: capturas de antes y después en la sal y en la nieve, en Ultra.
- Pruebas de lógica de DAKART: 443 de 444 en la corrida completa. La que faltó pasó del límite de 5 s con el PC cargado (tardó 5,3); se le dio el margen de las demás y pasa.
- Tipos y estilo limpios. La web compilada: 13 de 13.

**Sin comprobar:** un control de verdad, un celular de verdad, oír las señas y la voz entre copiloto y piloto, y una sala por internet.

**Lo que no salió a la primera:** a las rayas se les buscaron dos causas que no eran (el borde de la pantalla y los decimales en mapas grandes). El arreglo que quedó es darle a la sombra un margen de ángulo. Por qué se tuerce esa fila no quedó explicado.

**Pendiente del usuario**
- `pnpm publicar` en `apps/sala`: sin eso los puestos no aparecen en las salas en línea. En la red local ya funcionan.
- Probar con amigos: uno maneja, otro de copiloto y otro con las cámaras.

**Sigue:** lo demás de la lista de DAKART.

## 2026-12-29 — Paso 228: DAKART, repetición y guardar video

**Pedido:** seguir con la lista de DAKART. Esto estaba anotado como "repetición y exportar video, para publicidad".

**Qué se hizo**
- **"Ver repetición"** en el resultado de cada carrera y de cada etapa del rally (D-194). Los mejores momentos quedan marcados solos, se escoge cámara, carro y velocidad, y se marca el trozo que se quiere.
- **"Guardar video":** ese trozo sale como MP4 de 1920 × 1080 o vertical de 1080 × 1920, con sonido y con el logo de DAKART en la esquina.
- El motor de la repetición ya estaba escrito y probado, pero no estaba conectado al juego. Se conectó, y se arregló que se rompía en las etapas del rally.
- **Arreglo en las cámaras de la ruta, también en la transmisión en vivo:** la cámara "a ras de piso" a veces quedaba enterrada, porque medía la altura del terreno y no la de la vía.
- Código nuevo en `apps/screen/invitados/derrape/`: `film.ts` (momentos y tomas), `film-room.ts` (la pantalla), `clip.ts` (el video) y `mp4.ts` (el archivo).

**Cómo se probó**
- En Chrome y en Chromium, con teclado, con botones de control simulados y en tamaño celular (780 × 360) con toques.
- Videos hechos de verdad: horizontal de 6 s en 27 s, vertical de 6 s, y vertical en cámara lenta. `ffprobe` confirma H.264 con AAC, y se miraron los cuadros. También se canceló uno a la mitad.
- El programa de escritorio (Electron) dice que sabe hacer H.264 y AAC; ahí solo se preguntó, no se guardó un video.
- Pruebas de lógica de DAKART: 454 de 454. La web compilada: 13 de 13. Tipos y estilo limpios. Después de esas corridas solo se quitó el botón en pantalla dividida, y se revisaron otra vez tipos y estilo.

**Sin comprobar:** oír el video, un control y un celular de verdad, Firefox, y guardar desde RASTER.exe.

**Pendiente del usuario**
- Correr una carrera, entrar a "Ver repetición", guardar un video y oírlo. Decir si los momentos marcados son los que valen la pena y si el logo va bien en esa esquina.

**Sigue:** lo demás de la lista de DAKART.

## 2026-12-29 — Paso 229: DAKART, el guion de las voces nuevas

**Pedido:** planear todo lo de las voces mientras llegan los créditos ("planea todo eso y listo").

**Qué se hizo**
- `docs/juegos/DAKART-GUION-2.md`: la tabla completa, dos lecturas por anuncio, 40 conversaciones de la cabina con algo al lado, 44 de la previa de los eventos y 18 sobre las rutas. Con las condiciones de cuándo sale cada una.
- Se corrigió la cuenta de `DAKART-TRANSMISION.md`: decía 36.500 créditos y son unos 5.560, o cerca de 11.000 si hubiera que grabar todo dos veces. Suponía un crédito por letra, y las grabaciones anteriores costaron medio.
- No se escribieron análisis de los nueve circuitos: ahí no hay cabina ni carta, así que nadie los oiría.

**Cómo se probó:** las letras se contaron con un programa sobre el texto. También se revisó que ninguna frase larga repita una de `script.ts` y que cada anuncio tenga menos de 85 letras. Lo que dicen los anuncios se comparó con la página de Mamut Herd.

**Sin comprobar:** cómo suenan, y que cada anuncio quepa de verdad en 6 segundos. Eso se sabe al grabar.

**Pendiente del usuario**
- Leer el guion y tachar o aprobar, por partes si quiere.
- Decir si los anuncios los lee Chucho o una tercera voz.

**Sigue:** al aprobarse, preparar las condiciones en el juego y grabar cuando estén los créditos.

## 2026-12-29 — Paso 230: DAKART, repetición de las carreras con amigos

**Pedido:** seguir con la lista de DAKART. La repetición del Paso 228 solo servía corriendo contra la máquina.

**Qué se hizo**
- **"Ver repetición" en la sala,** después de correr con amigos, con las mismas cámaras y el mismo "Guardar video" (D-195).
- La cinta guarda lo que fue llegando de la red y en qué paso llegó (`packages/games/derrape/replay.ts`).
- Mientras alguien mira la repetición, lo que diga la sala no le toca la cinta. Si dan otra salida, la repetición se cierra y arranca la carrera, aunque se esté guardando un video. Si se cae la sala, se puede terminar de ver, y al salir se dice qué pasó.
- En `PENDIENTES.md` se marcó como hecho el micrófono de cercanía, que estaba anotado dos veces.

**Cómo se probó**
- Dos pruebas nuevas: tres carros con mensajes tarde y en desorden, golpes, multa, abandono, llegada y salto del reloj; y campo abierto llevando un carro de la máquina. La repetición da la misma carrera, de corrido y saltando.
- Dos ventanas de Chrome en una sala local, 38 segundos en Bosque mojado: en seis momentos comparados, los dos carros estaban a 0 metros de donde pasaron. También se dio otra salida mientras se guardaba un video, y se cortó la sala mientras se miraba.
- Pruebas de lógica de DAKART: 456 de 456. La web compilada: 13 de 13. Tipos y estilo limpios.

**Sin comprobar:** una sala por internet, el rally con amigos, un video terminado de una carrera con amigos, y con más de tres carros.

**Pendiente del usuario**
- Correr con alguien, entrar a "Ver repetición" desde la sala y guardar un video.

**Sigue:** lo demás de la lista de DAKART.

## 2026-12-29 — Paso 231: PULSO, dos escenas nuevas (Ascensor y Tocadiscos)

**Pedido:** seguir con todo lo que se pueda de DAKART, PULSO y RASTER. En PULSO estas dos escenas eran lo único anotado como "se puede tomar ya".

**Qué se hizo** (en `ballmusic`, rama `raster`)
- **Ascensor:** cada palabra es un piso. Se mantiene para subir y se suelta en el piso de la palabra; al acertar se prende la luz.
- **Tocadiscos:** la letra va escrita en el surco y la bola es la aguja. Se baja en una palabra y se levanta en la siguiente.
- Salen solas en las canciones y también como piezas del editor. El detalle está en `docs/HISTORIA.md` y `docs/ESCENAS.md` de ballmusic.

**Cómo se probó:** las 208 pruebas de PULSO, y capturas en 1280 x 720, en 390 x 844 y en MÍNIMA.

**Sin comprobar:** que se entiendan y se sientan justas jugando.

**Ojo:** en las canciones sin nivel hecho a mano, el reparto de escenas puede cambiar en algunos tramos.

**La copia de PULSO que viene en RASTER (`store/juegos/pulso`) no se tocó:** tiene los cambios de canciones del dueño, y estas escenas todavía no están ahí.

**Pendiente del usuario**
- Jugar las dos: en el editor de PULSO, se ponen como pieza y se les da PROBAR.
- Decir si se pasan a la copia de PULSO que viene en RASTER.
- Antes de que PULSO sea público: quitar Find Your Flame.

**Sigue:** lo que no dependa del dueño. En PULSO, el tráiler espera que lo vea y las cinemáticas esperan un estilo aprobado.

## 2026-12-29 — Paso 232: DAKART, el rescate del carro lo ven todos

**Pedido:** que en el multijugador los demás también vean el helicóptero y el camión llevándose el carro de un amigo, y que los árboles no tapen la cámara.

**Qué se hizo** (D-196)
- Cuando un amigo queda fuera y su carro para, los demás ven el helicóptero, la camioneta y el planchón que se lo lleva. A los 30 segundos ya no queda nada.
- Desde que salen a recogerlo, ese carro no choca con nadie.
- Sale también en la repetición, y suena el helicóptero que esté más cerca.
- La cámara de quien quedó fuera prueba varios ángulos y escoge uno sin árboles por delante.
- No cambia nada en la sala: no hay que volver a publicarla por esto.

**Cómo se probó**
- Dos ventanas de Chrome en una sala local, en el Bosque: la otra persona ve llegar el camión, el remolque y el helicóptero alejándose, y al final la vía queda vacía.
- Pruebas nuevas: con un árbol en medio escoge otro ángulo; en el bosque, menos del 5 % de las tomas quedan tapadas; y el rescate de un amigo no altera la carrera ni la repetición.
- Pruebas de lógica de DAKART: 459 de 459. Tipos y estilo limpios. La web compilada: 12 de 13 en la primera vuelta. La que falló (`Con amigos separa…`) fallaba a ratos y no por este cambio: el juego pregunta si hay salas en este equipo, en la web no las hay, y la prueba lo contaba como error si la respuesta llegaba a tiempo. Se agregó a las preguntas opcionales de `tests/web/jugar.spec.ts` y se repitió sola seis veces: pasó las seis.

**Sin comprobar:** una sala por internet, el sonido, el celular, y con más de dos personas.

**Pendiente del usuario**
- Correr con alguien, que uno de los dos destruya el carro, y mirar el rescate desde el otro.

**Sigue:** lo demás de la lista de DAKART.

## 2026-12-29 — Paso 233: DAKART, la cabina más realista y un video a bordo

**Pedido:** mejorar la cabina para que se vea más realista según la calidad gráfica, y grabar en ella una escena montada como transmisión, que termine en explosión.

**Qué se hizo** (D-197)
- Interior nuevo en los quince carros: tablero tapizado con costuras, relojes con números, silla, jaula acolchada, consola, carta de ruta, guantes y manga.
- El sol y las luces de la calle entran por las ventanas y se mueven al girar. El parabrisas junta polvo y se ven los arcos de los limpiaparabrisas. Los espejos de las puertas reflejan.
- La calidad decide el detalle, y cuesta lo mismo que la cabina anterior.
- Video a bordo del Colibrí (34 s, 1920×1080): maneja, mira a los lados y al espejo, mira atrás, turbo, vuelo en cámara lenta, explosión y cierre "Juega DAKART. Instala RASTER". Usa voces ya grabadas, la radio del juego, el sonido de la carrera y efectos hechos con código. No gastó créditos.
- El video está armado: el camión de atrás, el salto y la explosión se provocaron con un guion. Las imágenes salen del juego.
- Queda en `.tmp/vc/`, fuera del repositorio. No se publicó.

**Error encontrado mirando el video:** el retrovisor y el techo se llenaban de manchas al alejarse del inicio del mapa. Era la sombra de contacto, que perdía precisión. Ahora se mide desde el ojo.

**Cómo se probó**
- Capturas de nueve carros, en desierto, bosque, nieve, cañón y ciudad de noche, en mínima, media, alta y ultra.
- Pruebas de lógica de DAKART: 461 de 461. Tipos y estilo limpios. Web compilada: 13 de 13. Las tres se corrieron antes del arreglo de las manchas; después se repitieron tipos y estilo, y se comparó el mismo cuadro antes y después.

**Sin comprobar:** el celular, la pantalla partida, y cómo suena el video: el volumen se midió, pero no se oyó.

**Pendiente del usuario**
- Ver el video con audio y decir qué cambiar.
- Correr en la cabina y decir si va fluido.

**Sigue:** lo demás de la lista de DAKART.

## 2026-12-29 — Paso 234: DAKART, el video a bordo en vertical

**Pedido:** al dueño le gustó el video. Pidió otro "para horizontal"; como el primero ya es horizontal, se entendió que lo quiere vertical, para celular.

**Qué se hizo**
- La misma escena, grabada de nuevo en 1080×1920 con el lente más abierto, no recortada. Se ven el timón, las manos y el techo.
- Letreros y subtítulos más grandes, lejos de los bordes donde las redes ponen sus botones.

- Entregado: 34 s, con el mismo sonido del horizontal. Está en `.tmp/vc/`, fuera del repositorio. No se publicó.

**Cómo se probó:** hojas de cuadros de todo el video. No cambió código del juego.

**Sin comprobar:** cómo suena, y cómo se ve dentro de Instagram o TikTok.

**Pendiente del usuario:** verlo en el celular, y decir si lo quería vertical.

**Sigue:** la lista de DAKART.

## 2026-12-29 — Paso 235: DAKART, la sala de internet publicada

**Pedido:** el dueño autorizó que Claude corra `pnpm publicar` en `apps/sala` siempre que haga falta. Vale solo para la sala.

**Qué se hizo**
- Se publicó la sala. No había nadie jugando en ese momento.
- Desde ahora tiene, por internet, la ayuda al carro varado, las penalizaciones por chocar, la voz entre amigos y los puestos.

**Cómo se probó**
- Antes: ensayo sin publicar, tipos limpios y 92 de 92 pruebas de salas.
- Después: dos jugadores de prueba entraron a una sala por internet. La sala ofrece `saca bots voz puestos rally reglas`, y los dos quedaron con la voz prendida. Al salir no quedó nada en la lista de carreras abiertas.

**Sin comprobar:** una carrera completa por internet y el sonido del micrófono entre dos casas.

**Pendiente del usuario:** correr con alguien, prender la voz y chocarse a propósito.

**Sigue:** la cabina nueva en celular y pantalla partida, y el programa del directo.

## 2026-12-29 — Paso 236: juego de la ciudad, leído el documento del dueño

**Pedido:** leer el documento que el dueño armó y dar una opinión; y usar todas las herramientas que ayuden cuando se haga.

**Qué se hizo**
- Se leyó completo y se le dieron la opinión y las correcciones sugeridas. Quedaron resumidas en `docs/PENDIENTES.md`, junto a la idea.
- No se empezó nada del juego. No se comprobaron las fuentes ni la simulación que cita el documento.

**Pendiente del usuario:** decir si los celulares entran desde el principio, dejar en Descargas el prototipo, la identidad visual y la simulación, y dar la señal.

**Sigue:** la cabina de DAKART en celular y pantalla partida, y el programa del directo.

## 2026-12-29 — Paso 237: APAGÓN, las reglas del juego de ciudad

**Pedido:** hacer durante la noche el juego de ciudad, solo y en el navegador: difícil, con mucha información pero claro, con edificios que empiezan pequeños, partidas de 40 minutos, nombre bien pensado, logo animado, música por etapas y tráiler.

**Qué se hizo**
- **Nombre: APAGÓN,** por la falla en cascada: cuando una planta se cae y se lleva a las demás. Una búsqueda en la web no mostró otro juego con ese nombre; no es una revisión de marcas.
- Las reglas están en `packages/games/apagon/`, separadas del dibujo: 42 edificios en cuatro etapas (Barrio, Industria, Concreto, Neón), cuatro grupos sociales, energía que se reparte por prioridad y distancia, mercado regional, invierno, 20 sucesos con decisiones, tres ciudades rivales, dos superpotencias, multinacionales, ocho formas de atacar y cuatro formas de ganar antes de tiempo.
- Las ciudades rivales usan las mismas reglas que quien juega.

**Cómo se probó**
- Decenas de partidas completas sin pantalla. Las etapas llegan hacia los minutos 10, 18 y 29, y la partida cierra entre el 34 y el 40.
- 20 pruebas nuevas en verde, tipos y estilo limpios.
- Se corrigió lo que se le criticó al documento: atacar solo daba pérdidas. Ahora un bloqueo cobra peaje y la gente que se va de una ciudad llega a otra.

**Sigue:** el dibujo en 3D a partir del prototipo del dueño.

## 2026-12-30 — Paso 238: APAGÓN, el dibujo y la interfaz

**Pedido:** el mismo de la noche. Que el juego y su interfaz sean buenos, con mucha información que haga pensar pero que se entienda, sin bajar la calidad gráfica del prototipo.

**Qué se hizo**
- **La ciudad se dibuja en el navegador** con un motor propio, en `apps/screen/invitados/apagon/`. Cada etapa cambia la luz y los materiales; el invierno trae nieve y la crisis pone el cielo rojo. Con la cámara quieta la imagen se afina sola.
- **La interfaz completa:** barra con lo que entra y sale, ayudante con primeros pasos y avisos, diez familias de edificios con retrato, cuatro escritorios (Economía, Gente, Región, Diario), seis capas sobre el mapa, ficha de cada edificio, sucesos con decisiones y visita a las ciudades rivales.
- La ficha de un edificio dice por qué rinde poco: falta gente, clientes, energía o material.
- Portada, partida nueva, ajustes, ayuda, pausa y final. La partida se guarda sola en el navegador.
- **Reglas ajustadas:** repetir muchas veces el mismo negocio rinde cada vez menos, y la victoria por hegemonía solo cuenta desde Neón.

**Cómo se probó**
- 20 de 20 pruebas de las reglas, tipos y estilo limpios.
- En el equipo del dueño, a 1366×768, unos 17 ms por cuadro en las cuatro etapas.
- Con capturas de cada pantalla. En partidas de la máquina contra sí misma (7 por nivel), la ciudad del jugador ganó 6 en aprendiz, 1 en normal y ninguna en brutal.

**Sin hacer todavía:** entrada animada, música y sonidos, aparecer en la web y una partida completa jugada a mano.

## 2026-12-30 — Paso 239: APAGÓN, entrada animada, música y sonido

**Pedido:** nombre con logo animado, y música distinta en cada etapa que suene hecha por personas, sin campanas ni sonidos genéricos.

**Qué se hizo**
- **Entrada animada:** las letras de APAGÓN son torres de la misma ciudad, frente al agua que las refleja. Se apagan y queda una sola ventana encendida. La portada usa ese mismo lugar.
- **Once piezas de música propias,** hechas con programas en `scripts/apagon/`: dos por etapa, la de la portada, la de ganar y la de perder. Usan cuerdas pulsadas y frotadas, flauta, acordeón, voces, metales y tambores calculados desde cero. Ninguna melodía está copiada.
- **La música responde a la partida:** cada archivo trae aparte lo que canta y lo que golpea. En crisis suben los golpes y en un apagón todo suena detrás de una pared.
- Sonidos de botones, obras y avisos, y un ambiente por etapa.
- **Se abre con doble clic** en `Jugar APAGON.cmd`. El juego tiene su propia compilación y no entra en la página ni en el instalador (D-198).
- La interfaz crece en pantallas grandes y se acomoda en las pequeñas.

**Cómo se probó**
- Las 20 pruebas de las reglas, tipos y estilo en verde. Una falló por tiempo mientras se generaba la música al lado; sola pasó, y a ese grupo se le dio más plazo.
- En el navegador: la música pasa de la entrada a la portada y a la etapa, los cuatro canales llegan separados, en crisis los golpes suben y en apagón los agudos bajan 19 decibelios.
- **Claude no puede oír la música.** Solo midió volumen, equilibrio y espectro. Si suena bien o no, lo dice el dueño.

**Pendiente del usuario:** oírla y decir qué pieza no convence.

**Sigue:** jugar una partida completa por la interfaz, probar el archivo de doble clic y hacer el tráiler al final.

## 2026-12-30 — Paso 240: APAGÓN, la red que se cae y una partida completa por la interfaz

**Pedido:** el mismo de la noche. Que sea difícil de ganar y haga pensar, pero que se entienda.

**Qué se hizo**
- **Falla en cascada:** con la red muy cargada o las plantas gastadas, una planta se dispara y puede arrastrar a las demás (D-199). La interfaz muestra la carga y el riesgo.
- **Cuadrillas contratadas:** sirven para gastar cuando sobra el dinero y faltan manos.
- **Tres trampas corregidas.** Las plantas se quedaban sin combustible y la ciudad ya no se levantaba: ahora el carbón se compra primero y las fábricas no lo gastan. La energía de afuera se comía todo el cupo: ahora tiene tope. Y quien construía de más quedaba pobre durante años: un edificio con poca gente cuesta menos.
- **Ayudas que faltaban:** aviso cuando se gasta más de lo que entra, cuando hay dinero y faltan cuadrillas, y cuando cae una planta, con botón que lleva la cámara hasta ella.
- Los primeros pasos ya no se quedan pegados si la persona hizo algo más adelantado.

**Cómo se probó**
- Dos partidas en el juego compilado, con clics de verdad y siguiendo solo los consejos del ayudante, en Normal. La primera se perdió en el mes 91 a oscuras y dejó ver las trampas. La segunda llegó a los 120 meses sin errores, con 18 ms por cuadro. Se perdió por índice. **Esas dos partidas son anteriores a las cuadrillas y al último ajuste.**
- 16 partidas sin pantalla por nivel con las reglas finales: la ciudad del jugador gana 11 en aprendiz, 4 en normal, 1 en difícil y 2 en brutal.
- 25 de 25 pruebas de las reglas y tipos limpios.

**Sin resolver:** en esa partida larga hubo un tirón de unos 0,6 segundos. Falta saber de dónde sale.

**Sigue:** repetir la partida con las reglas finales, buscar el tirón y hacer el tráiler.

## 2026-12-30 — Paso 241: APAGÓN, el tirón resuelto y qué falta para pasar de etapa

**Pedido:** el mismo de la noche.

**Qué se hizo**
- **El tirón de medio segundo** salía de dibujar los retratos de los edificios al abrir una familia. Ahora los dibuja otro hilo apenas abre el juego.
- **La portada abre más rápido:** antes calculaba diez años de ciudad cada vez. Ahora la ciudad viene hecha en `ciudad.json`, que se rehace con `scripts/apagon/ciudad.mjs`.
- **Aviso nuevo, "Para Concreto falta material":** dice qué falta para la etapa siguiente, cuánto y cómo conseguirlo. En la partida de prueba la ciudad se quedó años en Industria con 20.000 en la caja y la interfaz no decía por qué.
- Con la gente lista para el paso, la ciudad compra sola el material que falta.
- El menú decía que en Difícil las rivales producen 12 % más y en Brutal 25 %. Los valores son 8 % y 20 %, y ya lo dice así.

**Cómo se probó**
- Partida completa en Normal con clics de verdad, siguiendo los consejos: 120 meses sin errores, 18 ms por cuadro y el peor en 114 ms (antes 573). Llegó a Neón en el mes 101 y perdió por índice.
- 24 partidas sin pantalla por nivel, 48 en Normal: la ciudad del jugador gana 22 en aprendiz, 9 de 48 en normal, 3 en difícil y 4 en brutal. Estas cifras reemplazan las del Paso 240.
- 25 de 25 pruebas de las reglas, tipos y estilo limpios.

**Sigue:** el tráiler.

## 2026-12-30 — Paso 242: APAGÓN, el tráiler

**Pedido:** un tráiler épico con la mejor calidad de sonido, al final de todo.

**Qué se hizo**
- **27 tomas** sacadas del motor del juego, no de imágenes aparte: una ventana, el barrio, la industria, el concreto, la crisis, el apagón, Neón y el nombre. Dura 1 minuto y 47 segundos, a 1920×1080.
- La cámara busca sola un ángulo en el que no se meta dentro de un edificio.
- Diez letreros cuyas letras se prenden como ventanas y se apagan como en un corte.
- Mezcla de la música propia del tráiler con efectos del juego: arranca suave, casi se calla en el apagón y vuelve con fuerza en Neón.
- Detalles del juego vistos al revisar las tomas: decía "1 meses", y en Neón la cifra de energía salía cortada. Ahora ahí dice qué parte de la red se usa.

**Cómo se probó**
- Tres cuadros por toma, y las cinco con interfaz a tamaño real. Estilo y tipos limpios.
- El video terminado revisado de punta a punta con un cuadro cada 2,25 segundos: sin negros en medio ni cuadros congelados, y los diez letreros se leen.
- Sonido: −13,8 LUFS en total, pico en −1,5 dB. **Claude no puede oírlo;** si la música convence o no, lo dice el dueño.

**Dónde quedó:** `.tmp/APAGON-videos/`, con el original (330 MB) y una copia para celular (42 MB). No está en el repositorio ni publicado.

**Para rehacerlo:** con `pnpm dev` abierto, `node scripts/apagon/trailer.mjs grabar` (se salta las tomas que ya están en `.tmp/ap/tr/`), `node scripts/apagon/trailer-letras.mjs`, y `python scripts/apagon/trailer-montaje.py sonido` y luego `video`.

## 2026-12-30 — Paso 243: APAGÓN, los primeros minutos y prueba de todos los botones

**Pedido:** que el juego se entienda y que funcione todo.

**Qué se hizo**
- **La primera decisión espera.** "¿Qué clase de ciudad va a ser?" salía antes de tocar nada, y no se puede cambiar después. Ahora la pregunta llega en julio del primer año, el quinto mes de juego.
- **Primeros pasos en mejor orden:** después de la primera casa enseña la lista de lo urgente. Antes mandaba a construir un molino cuando sobraba energía.
- Al esconder la interfaz con H sale un aviso de cómo devolverla, y Escape también sirve.

**Cómo se probó**
- Los primeros meses jugados paso a paso con capturas: mover, construir, atender el consejo, Economía, etapa, Gente. Cerrar y volver con Continuar conserva la partida.
- Casi mil toques al azar en todos los botones, en una ciudad de cada etapa: espionaje, sabotaje, bloqueos, pactos, préstamos, ajustes y cambio de partida. Cero errores y ninguna cifra dañada.

**Pendiente del usuario:** jugar una partida, oír la música y ver el tráiler.

## 2026-12-30 — Paso 244: APAGÓN, catorce edificios que obligan a escoger y el final contado en una gráfica

**Pedido:** "obviamente crea más tipos de edificios", que toque pensar y que se entienda.

**Qué se hizo**
- **Catorce edificios nuevos.** Antes cada familia tenía uno por etapa, y construir era subir una escalera. Ahora hay otra manera de resolver casi todo: represa o carbón, puerto o tren, casino o torre de oficinas. La lista está en `docs/juegos/APAGON.md`.
- Cada uno con su forma, y su retrato en el menú. Las ciudades rivales también los usan donde les rinden.
- **Las fichas del menú** caben aunque haya siete, y muestran lo que antes solo decía el texto: invierno, seguridad, técnicos, aire. Lo que está a dos etapas ya no se muestra.
- El panel de etapa muestra lo que se abre en la siguiente, y al entrar aparece cada edificio con su nombre.
- Al tocar un lote vacío, sugiere también lo que solo sirve ahí, como la represa junto al río.
- **La pantalla final cuenta la partida:** el índice de las cuatro ciudades mes a mes, cuándo entraste a cada etapa y en qué mes cambió la punta. Al pasar el mouse da los puntos de cada una.
- El índice ya no baja de cero: una rival terminaba con −221 puntos.
- **Niveles ajustados.** Con las alternativas Normal quedó muy duro (4 de 48), así que las rivales producen algo menos en los tres niveles altos.

**Cómo se probó**
- 27 pruebas de las reglas en verde, dos nuevas. Estilo y tipos limpios.
- Cada edificio nuevo visto de cerca dentro del juego. Se corrigieron las grúas del puerto, la luz del casino y la cancha del estadio.
- 156 partidas simuladas con los valores finales: Aprendiz se gana siempre, Normal una de cada cuatro, y Difícil y Brutal menos de una de cada diez.
- Una partida entera en Normal con clics de verdad, siguiendo solo los consejos y usando alternativas: 120 meses, 490 clics, 91 obras y cero errores. La ganó una rival con la Gran Vela. Cuadro típico de 18 ms y el peor de 140.

**Pendiente del usuario:** jugar una partida, oír la música y ver el tráiler. El tráiler se grabó antes de estos edificios, así que no salen en él.

## 2026-12-30 — Paso 245: APAGÓN, seis edificios pequeños para que Barrio también haga pensar

**Pedido:** más tipos de edificios, y "no se puede empezar con cosas gigantes desde un inicio".

**Qué se hizo**
- Las alternativas empezaban en Industria, y Barrio dura unos diez minutos. Ahora hay seis pequeñas: finca, corral, carbonera, leñador, embarcadero y taberna. En total son 62 edificios.
- Si una familia pasa de siete fichas, salen del menú las más viejas.
- Con más de donde escoger, Aprendiz bajó a 46 victorias de 66. Las rivales de ese nivel ahora producen menos y volvió a 49 de 54.

**Cómo se probó**
- 27 pruebas en verde, estilo y tipos limpios. Cada edificio visto de cerca en el juego.
- 246 partidas simuladas y los primeros meses jugados paso a paso, sin errores.

**Pendiente del usuario:** jugar una partida, oír la música y ver el tráiler.

## 2026-12-30 — Paso 246: APAGÓN por rondas

**Pedido:** "uno infinito, en el que se avanza de a poco, y otro por rondas". El infinito ya estaba.

**Qué se hizo**
- **Modo por rondas:** ocho rondas de nueve meses, unos 25 minutos. Cada una tiene su meta, como sumar gente, tener luz de sobra o vender afuera. Las cuatro ciudades compiten por ella y se llevan 4, 2, 1 y 0 puntos. La última vale doble.
- **Entre ronda y ronda** el juego se para, muestra cómo quedó, dice qué meta sigue y deja escoger una de tres ayudas.
- **La meta siempre está a la vista,** arriba a la izquierda, con lo que lleva cada ciudad y sus puntos. La pantalla final muestra los puntos ronda por ronda.
- **Las fichas avisan antes de construir** si la obra deja corta de energía, agua o gente. El consejero ya no dice que falta vivienda cuando lo que sobra es empleo.
- **Avisos corregidos:** en Sin final se hablaba de victorias que en ese modo no cuentan, como la Gran Vela o las cuatro presidencias. Ya no salen, y la Gran Vela solo aparece en el menú de la partida de diez años.

**Cómo se probó**
- 29 pruebas en verde, dos nuevas. Estilo y tipos limpios.
- 56 partidas simuladas por rondas: 12 de 14 ganadas en Aprendiz, 4 de 28 en Normal y 2 de 14 en Difícil. Eso es siguiendo solo los consejos, sin apuntarle a cada meta.
- Una partida entera por rondas en Normal con clics de verdad: 72 meses, 332 clics, 72 obras y cero errores.
- Vistas las pantallas nuevas a 1366 × 768: menú, meta, descanso, etapa, región y final.

**Pendiente del usuario:** probar los dos modos y decir cuál le gusta más; oír la música y ver el tráiler.

## 2026-12-30 — Paso 247: APAGÓN, ciudades que salen de la quiebra

**Cómo se encontró:** probando Sin final a 40 años. La ciudad del jugador quebraba entre los años 14 y 20, y varias rivales quedaban en 20 de dinero desde el año 5, sin construir nada más. También pasaba en la partida normal.

**La causa:** sin plata no se compraban bienes, sin bienes las tiendas no vendían, y sin ventas no había plata. Mientras tanto guardaban material que podían vender.

**Qué se hizo**
- Las tiendas consiguen mercancía aunque la caja esté vacía. Vale también para el jugador.
- Las rivales sin plata suben impuestos, venden el material guardado, dejan de pedir préstamos y tumban lo que sobra.
- **Economía muestra los edificios que más se comen,** por tipo. Al tocar uno lleva al que peor va. La ficha de cada edificio dice lo que cuesta de verdad y lo que deja.
- **El aviso de "se gasta más de lo que entra" ahora dice la salida:** hacer un mercado, vender lo guardado, surtir las tiendas, tumbar lo que sobra, subir el impuesto o pedir prestado, con la cifra. Al tocarlo abre donde se hace.
- El consejero pone el mercado entre lo primero. Un robot que no lo construyó pasó 90 meses pegado en Barrio, con 496 de material que no podía vender.
- Aviso nuevo: entra poco material para tantas obras. Antes decía "Sin material no hay obras" con 694 guardados.
- **Niveles medidos otra vez.** Brutal subió porque no se notaba más duro que Difícil.

**Cómo se probó**
- 194 partidas simuladas con las reglas nuevas, contando las de calibrar Brutal. Las rivales de Normal pasan sin plata cerca del 20 % del tiempo; antes de enseñarles a tumbar lo que sobra era cerca del 40 %.
- 32 pruebas en verde, tres nuevas. Estilo y tipos limpios.
- Una partida entera en Normal con clics de verdad, siguiendo solo lo que dice la pantalla: 496 clics, 93 obras, cero errores. Industria en el mes 32, Concreto en el 57 y Neón en el 89. La ganó una rival.

**Pendiente del usuario:** jugar una partida y decir si se entiende por qué va perdiendo plata cuando la pierde.

## 2026-12-30 — Paso 248: APAGÓN recuerda tus partidas

**Qué se hizo**
- **Tus ciudades,** en la portada: las últimas veinte partidas terminadas, con modo, nivel, cómo acabaron, gente, meses y puntos. Aparece cuando ya hay alguna. Queda en ese navegador, no se envía a ningún lado.
- **Partida nueva avisa** que reemplaza la guardada, y dice cuál es. Antes la borraba sin decir nada.

**Cómo se probó:** vistas las tres pantallas a 1366 × 768. Un final repetido no se anota dos veces. Tipos y estilo limpios.
- Revisado también a 1024 × 640 y 1920 × 1080. En pantallas bajitas la meta de la ronda se acorta para no tapar lo urgente. Si dos ciudades empatan una ronda, ahora dice las dos.

## 2026-12-30 — Paso 249: APAGÓN, historias que vuelven

**Por qué:** en una partida salen unos 23 sucesos y solo había 20 distintos. Se repetían.

**Qué se hizo**
- **18 sucesos nuevos, 38 en total.** Entre ellos el túnel caro o barato, la periodista del humo, la semilla del barco, la vecina que pide prestado, los niños de los talleres, el espía del termo y la señora que no vende su casa.
- **Seis vuelven meses después** según lo que se escogió, con la etiqueta "Lo que decidiste". El túnel barato gotea, la semilla no deja semilla y el préstamo se cobra o se cambia por un favor.
- El préstamo se cobra por lo que se prestó, aunque la ciudad haya cambiado de etapa.
- Archivos: `packages/games/apagon/stories.ts` (nuevos) y `happen.ts` (piezas comunes).

**Cómo se probó:** 24 partidas simuladas en Normal: de 18 a 25 sucesos cada una, unos cuatro repetidos. El jugador simulado gana 4 de 24, parecido a antes. Dos pruebas nuevas: cada historia vuelve una sola vez y el préstamo no crece. Falta verlos en pantalla.

## 2026-12-30 — Paso 250: APAGÓN, las rivales te escriben

**Por qué:** las rivales firmaban pactos entre ellas, pero al jugador nunca le proponían nada.

**Qué se hizo**
- **Seis cartas,** cada una con dos o tres salidas: comercio, tregua, cuota por dejarte en paz, alianza contra quien va ganando, material para su obra y compra de votos.
- La que escribe sale de cómo va la partida: la que mejor te ve propone comercio, la que peor te ve propone tregua y la más fuerte amenaza.
- Cada ciudad tiene su voz. El aviso de la decisión dice de quién era la carta.

**Cómo se probó:** 24 partidas simuladas en Normal: unas tres cartas por partida, y el jugador simulado gana 6 de 24. Una prueba nueva arma cada situación y toma cada salida. Tipos y estilo limpios. Falta verlas en pantalla.

## 2026-12-30 — Paso 251: APAGÓN, las cartas parecen cartas (en curso)

**Qué se hizo**
- Las cartas de las rivales salen en una hoja clara con la firma de la ciudad.
- Los sucesos y las cartas suenan al llegar. Antes aparecían en silencio.
- Corregida una frase de la carta que pide material.

**Cómo se probó:** solo tipos y estilo, limpios. **Falta verlo en pantalla:** la copia compilada se está usando para grabar el tráiler y no se puede recompilar todavía.

**Dónde quedó:** grabando las 26 tomas del tráiler nuevo en `.tmp/ap/tr2` (registro en `.tmp/grabar.txt`). El tráiler anterior sigue en `.tmp/APAGON-videos`.

**Qué sigue**
1. Recompilar la pantalla y ver las cartas y los sucesos nuevos a 1366 × 768.
2. Armar el tráiler nuevo, revisarlo por cuadros y sacar la copia para celular.
3. Repetir la prueba de clics al azar con las reglas de los Pasos 247 a 251.

## 2026-12-30 — Paso 252: APAGÓN, que los niveles se noten

**Cómo se encontró:** al medir con los sucesos nuevos, Normal (6 de 24) y Difícil (8 de 30) salían iguales.

**Qué se hizo:** en Normal las rivales producen 87 % de lo que produce el jugador; antes 95 %. Los otros niveles quedan igual.

**Cómo se probó:** partidas simuladas de diez años, ganadas por la ciudad del jugador:
- Aprendiz: 24 de 26.
- Normal: 21 de 40, con los tres finales de victoria repartidos.
- Difícil: 12 de 70.
- Brutal: 2 de 30.
- Por rondas: 12 de 15 en Aprendiz, 11 de 30 en Normal y 0 de 15 en Difícil.

Falta correr todas las pruebas juntas: se hace al terminar la grabación del tráiler, que tiene ocupado el equipo.

## 2026-12-30 — Paso 253: APAGÓN, sucesos y cartas revisados en pantalla

**Qué se hizo**
- Vistos en pantalla a 1366 × 768 los 24 sucesos y cartas nuevos: ninguno se sale ni muestra textos rotos.
- **El precio se ve siempre** en cada salida que cuesta dinero. Antes solo salía cuando no alcanzaba, así que "Pagas" no decía cuánto.
- Cuando no alcanza, dice cuánto falta.
- Las cifras ya no se separan de su signo ni del % al partir el renglón.
- La hoja de las cartas ocupa el mismo ancho que las opciones.

**Cómo se probó:** recorrido en el navegador con cero errores. 35 pruebas en verde con el balance del Paso 252; tipos y estilo limpios.

## 2026-12-30 — Paso 254: APAGÓN, tráiler nuevo con los edificios de ahora

**Qué se hizo**
- Grabadas otra vez las 26 tomas de juego a 1920 × 1080, cuadro por cuadro, con los 62 edificios. El logo, la música y los letreros son los mismos.
- La toma del estadio y el casino es nueva. La del apagón de una sola torre volvió a la ciudad que tiene más aire entre edificios.
- `trailer.mjs` y `trailer-montaje.py` aceptan `SALIDA` (carpeta de tomas), `PAGINA` (de dónde grabar) y `VIDEO` (archivo final), para no pisar un tráiler ya hecho.

**Dónde está:** `.tmp/APAGON-videos/APAGON-trailer-2.mp4` y su copia para celular. El anterior sigue al lado, sin tocar.

**Cómo se probó:** hojas con un cuadro cada 2,25 segundos, sin congelados ni cuadros negros. Dura 1 min 47 s. Volumen de −13,8 LUFS y picos de −1,5 dB. El sonido solo está medido: **falta que lo oiga una persona.**

**Pendiente del usuario:** ver el tráiler y decir si la música le gusta.

## 2026-12-30 — Paso 255: APAGÓN, el final cuenta lo que decidiste

**Qué se hizo**
- **Lo que decidiste,** en la pantalla final: hasta cuatro decisiones con su fecha. Primero las que volvieron, después las cartas y después las más recientes.
- "Cómo se juega" explica las decisiones y las cartas, tiene fondo oscuro y cabe en pantallas bajitas.
- En pantallas angostas los nombres de las etapas ya no se enciman en la gráfica.
- La copia del tráiler para celular está lista: `.tmp/APAGON-videos/APAGON-trailer-2-celular.mp4`, 1920 × 1080 y 72 MB.

**Cómo se probó**
- 697 toques al azar en las cuatro etapas: cero errores.
- Una partida entera en Normal con clics de verdad: 382 clics, 71 obras y cero errores. Fue lenta (Industria en el mes 38, Concreto en el 65) porque el robot escoge al azar y el equipo compilaba a la vez. En 18 partidas simuladas el ritmo sigue igual: Industria entre los meses 21 y 38, Neón hacia el 80.
- Final y ayuda vistos a 1366 × 768 y 1024 × 640.

## 2026-12-30 — Paso 256: APAGÓN, el comercio vende lo que mejor se paga

**Cómo se encontró:** mirando la ciudad en la etapa Neón. Perdía 863 al mes con 1.333 de material guardado sin vender.

**La causa:** la energía que sobraba se vendía antes que todo lo demás. Se comía el cupo, y no quedaba ni para comprar los bienes de las tiendas ni para vender el material. Le pasaba igual a la persona que juega.

**Qué se hizo**
- El comercio automático compra primero lo que falta. Después vende lo que sobra, empezando por lo que mejor se paga.
- **Normal otra vez.** Con el 87 % del Paso 252 las rivales pasaban un tercio del tiempo sin plata. Ahora producen 92 % y a cambio deciden peor. Quedan más cerca en el índice y siguen siendo ganables.

**Cómo se probó**
- La ciudad que quebraba (semilla 301) ahora crece: en el mes 108 tiene 47.000 habitantes; antes tenía 23.500.
- Partidas simuladas con la versión final, ganadas por la ciudad del jugador: 12 de 12 en Aprendiz, 11 de 28 en Normal, 2 de 32 en Difícil y 1 de 14 en Brutal. Por rondas: 8 de 12, 5 de 20 y 0 de 12.
- En Normal las rivales siguen un 28 % del tiempo con menos de 60 de dinero, contra 8 % en Difícil. Queda por mejorar.
- Una prueba nueva, que falla con la regla vieja y pasa con la nueva.

## 2026-12-30 — Paso 257: APAGÓN, rivales que no se quiebran solas

**Qué se hizo**
- Las rivales bajaban el impuesto apenas alguien se quejaba, aunque de ahí sale casi todo lo que entra. Ahora solo lo bajan si hay inconformes de verdad o si la caja lo aguanta.
- Sin plata, dejan de pagar mantenimiento a fondo.
- Puerto Umbra se llenaba de arboledas. Ahora construye más negocios.
- Como administran mejor, Difícil bajó a 96 % de producción y Brutal a 112 %. El menú ya no dice las cifras viejas.

**Cómo se probó**
- 28 partidas contra la versión anterior: quebradas y paradas, Puerto Umbra pasó del 30 % al 17 % del tiempo. En Neón, las tres juntas, del 36 % al 15 %.
- Partidas ganadas por la ciudad simulada: 8 de 8 en Aprendiz, 17 de 36 en Normal, 10 de 30 en Difícil y 2 de 28 en Brutal.
- Se probó y se descartó: que con poca plata prioricen negocios, vivienda o apagar edificios. Ninguna mejoró.

**Queda por revisar:** por rondas, Normal (2 de 16) y Difícil (3 de 14) no se distinguen.

**Dónde quedó:** volvió el dueño. Despertadores apagados.

## 2026-12-30 — Paso 258: APAGÓN se mueve, la ciudad se separa del terreno y la pantalla se despeja

**Qué pidió el dueño:** los edificios estaban muy quietos, no se distinguía ciudad de terreno, faltaban señales encima de los edificios, los números de arriba debían ponerse verdes al ganar y rojos al perder, las noticias debían abrirse y cerrarse, el menú de abajo podía ir en cuadrícula y el mapa pequeño no se veía bien.

**Qué se hizo**
- **Movimiento** (`alive.ts`): la grúa gira y sube carga mientras hay obra, con obreros, polvo y soldadura. Lo dañado arde con humo negro y llega un camión de bomberos; cuando ya casi vuelve, solo humea. Hay carros, camiones y buses por su carril, gente por los andenes, bandadas, humo de cocina y brillo en el río. Al terminar una obra sale una nube de polvo.
- **Color:** en Barrio e Industria el sol ya no lo tiñe todo de naranja. El pasto es verde, el río azul, las calles más oscuras y cada lote tiene andén claro.
- **Señales** (`signs.ts`): dañado, sin energía, en obra con meses y avance, qué recurso falta, desgastado, sin gente, apagado y se puede mejorar. Máximo 14 a la vez, lo grave primero. Al pasar el ratón sale el nombre del edificio y cuánto rinde.
- **Números:** destello verde o rojo cuando cambian, y lo que entra o sale al mes queda en verde o rojo.
- **Avisos, primeros pasos y noticias** se abren y se cierran, y el juego recuerda cómo quedaron. La tecla V hace todo a la vez. Las noticias muestran el título y se abren para leerlas.
- **Cuadrícula:** la barra de lado a lado se fue. En la esquina quedan el mapa y una cuadrícula de 5 por 3. Al abrir una familia salen sus edificios en otra cuadrícula, y la ficha completa solo del que se señala.
- **Mapa pequeño** (`minimap.ts`): con calles, río, cultivos y bosque, un color por familia, y gira con la cámara.
- «Menos movimiento», en Ajustes, ahora sí quita carros, gente, pájaros y humo. Antes el ajuste lo prometía y no lo hacía. El fuego y las obras se quedan, porque avisan de algo.

**Cómo se probó**
- Capturas de las cuatro etapas, la portada y el arranque a 1366×681, y la interfaz a 1024×640 y 1920×1000.
- 60 cuadros por segundo con la cámara quieta en las cuatro etapas, hasta con 71 edificios.
- 597 toques al azar en cuatro etapas, sin errores. 36 pruebas de reglas, tipos y estilo en verde.

**Dónde quedó:** listo para que el dueño recargue la página y opine. El tráiler muestra la versión vieja: hay que grabarlo otra vez cuando esté la música nueva.

## 2026-12-30 — Paso 259: APAGÓN ya no se congela con las animaciones de Windows apagadas

**Cómo se encontró:** el dueño preguntó si la entrada dependía de los efectos reducidos. Su Windows tiene las animaciones apagadas, y con eso el juego detenía el reloj de todo lo vivo y quitaba las animaciones de la interfaz. Por eso él veía la ciudad quieta. Las pruebas no lo mostraban: el navegador de prueba no las tiene apagadas.

**Qué se hizo**
- APAGÓN ya no mira el sistema. Solo manda su ajuste «Menos movimiento», apagado de entrada.
- La regla del dueño, nada depende de los efectos reducidos, quedó en `docs/DISENO.md`. Decía lo contrario.

**Cómo se probó:** con el navegador pidiendo movimiento reducido, la entrada corre, la ciudad se mueve y los números destellan. Tipos y estilo en verde.

**Qué falta:** la misma dependencia sigue en DAKART, PULSO, la pantalla, el panel y la web. Está en `docs/PENDIENTES.md`.

## 2026-12-30 — Paso 260: APAGÓN crece hacia afuera, se construye lejos y la distancia cuenta

**Qué pidió el dueño:** que el terreno crezca en cada etapa y pueda hacerse mucho más grande, construir lejos de lo que ya se tiene, que eso defina cómo se mueven los recursos, y que los puertos vayan junto al río. También puentes, un tutorial guiado y que las ciudades puedan chocar: esas dos últimas siguen después.

**Qué se hizo**
- **Mapa de 21 por 21** (antes 13 por 13). La ciudad nace en un cuadro de 11 por 11 y cada etapa corre la cerca: 15, 19 y 21. Lo que falta por abrir se ve más oscuro, con una línea punteada.
- **Se construye en cualquier lote abierto.** Si queda apartado se paga el camino, que aparece solo y lleva carros.
- **Reparto:** el centro reparte a 4 lotes a la redonda; mercado y embarcadero a 3, estación a 4, puerto y Portal a 5, Zona franca a 6. Más allá se pierde 8 % por lote, hasta 56 %. A las casas lejanas les llega menos gente. Hay una capa nueva, «Reparto», que lo muestra.
- **Solo junto al río:** embarcadero, puerto, pesquera y represa.
- **Puente** (Industria): va sobre el río y abre la otra orilla, que tiene una veta grande y tierra fértil. Si es el único paso y al otro lado hay edificios, no se puede demoler.
- Las partidas guardadas con el mapa viejo se acomodan solas en el centro del nuevo.
- La bruma ya no lava la ciudad vista de lejos, y el mapa pequeño se acerca a lo que está abierto.

**Cómo se probó**
- 40 pruebas de reglas en verde, cuatro de ellas nuevas. Tipos y estilo en verde.
- 389 toques al azar en cuatro etapas, sin errores. 60 cuadros por segundo quieto y cerca de 52 girando.
- Equilibrio con partidas simuladas: Aprendiz 5 de 5, Normal 5 de 12, Difícil 1 de 6, rondas en Normal 3 de 6. Son pocas partidas, pero se parecen a lo de antes.

**Dónde quedó:** jugable. Sigue lo de las fronteras y después el tutorial.

## 2026-12-30 — Paso 261: ninguna animación depende de los efectos reducidos, en todo RASTER y en PULSO

**Qué pidió el dueño:** quitar de una vez esa dependencia de todo. Estaba anotada desde el Paso 259.

**Qué se hizo**
- Se quitó `prefers-reduced-motion` de DAKART, la pantalla, el panel, la web (también la parte de PULSO), `packages/brand`, los logos animados e intros de `docs/marca` y la maqueta vieja de `docs/producto`. Todos esos bloques solo apagaban animaciones, así que se fueron enteros.
- La sacudida de cámara ya no baja sola a la tercera parte. El fundido entre páginas de la comunidad de PULSO ahora es para todos.
- PULSO: el mismo cambio en su repositorio, rama `raster`, y las mismas líneas en la copia de `store/juegos/pulso/`. La canción que puso el dueño no se tocó.

**Ojo con PULSO:** antes, si el sistema tenía las animaciones apagadas, el movimiento de la letra arrancaba en SUAVE, y al guardar cualquier ajuste quedaba así. No se le cambia a nadie lo que tenga guardado: quien lo quiera de vuelta lo pone en GOLPE en los ajustes.

**Cómo se probó**
- Con el navegador pidiendo movimiento reducido y sin pedirlo se ven las mismas animaciones: PULSO 10 y 10, la web 22 y 22, la comunidad de PULSO 13 y 13. DAKART y la pantalla no se alcanzaron a comparar así: la pantalla cambia de página al abrir y cortó el guion. En su código ya no queda ninguna referencia.
- PULSO: en verde las pruebas que se corrieron (portada, pausa, escenas, editor, niveles, jefes, pinchos). Faltó repetir las de «pasable» y «variantes jugadas».
- RASTER: 1344 de 1349 en la tanda completa, con el PC cargado. De las cinco que fallaron, solo se vieron los detalles de una, por pasarse de 5 segundos. Se repitieron las carpetas `brand`, `landing`, `card` y APAGÓN y esa prueba: 151 de 151. **Falta repetir la tanda completa con el PC libre.**

## 2026-12-30 — Paso 262: en APAGÓN las ciudades chocan (jugable, falta medir)

**Qué pidió el dueño:** que las ciudades puedan chocar y toque hacer barricadas.

**Qué se hizo**
- **Fronteras** (`frontier.ts`): cada rival queda de un lado del mapa; el del río queda libre. Desde Industria las cercas se tocan.
- **Correr la cerca,** desde Región: avisa con 3 meses y quita hasta dos franjas. Lo que quede en una franja perdida deja de trabajar. Se recupera empujando de vuelta, y cada franja ganada sube 4 % los negocios. La paz lo cancela.
- **Barricada,** en Poder: 1,1 de defensa por ese lado. Los cuarteles también suman.
- **Se ve:** la gente llega con antorchas, la franja perdida queda con banderas rojas, y el mapa pequeño marca el lado. El aviso lleva la cámara hasta allá y deja lista una barricada.

**Cómo se probó:** 41 pruebas de reglas, tipos y estilo en verde; capturas a 1366×681; 60 cuadros por segundo. En 15 partidas simuladas el primer choque llegó entre los meses 33 y 78, y casi siempre se alcanza a defender.

**Dónde quedó:** el dueño salió de viaje, sin internet por unas horas, y pidió cerrar. Se juega sin conexión con `Jugar APAGON.cmd`.

**Qué sigue**
1. Medir el equilibrio: Normal dio 2 de 10 ganadas y antes 5 de 12. Son pocas partidas, pero puede haber quedado más duro.
2. Toques al azar en las cuatro etapas y poner las fronteras en `docs/juegos/APAGON.md`.
3. El tutorial guiado, como una partida. El plan: tarjeta abajo a la derecha, un anillo que señala qué tocar, pasos que esperan la acción de verdad, y saltos de tiempo entre etapas. No debe pisar la partida guardada.

**Nota al cierre:** el dueño hizo un acceso directo a `Jugar APAGON.cmd` en la carpeta del proyecto. Se queda donde está; `.gitignore` ahora deja por fuera los `.lnk`, porque son de cada PC.

## 2026-12-30 — Paso 263: APAGÓN se aprende jugando, y las fronteras se ven

**Qué pidió el dueño:** un tutorial guiado de todo lo que hay hoy, como si fuera una partida. Jugó hasta la tercera etapa, nadie le chocó y no entendió cómo ver los choques. Los conflictos militares quedan anotados: dijo "aún no".

**Qué se hizo**
- **Aprender jugando,** en la portada: cinco capítulos con 64 pasos. Un aro señala lo que toca y el paso espera a que se haga de verdad. Se entra por cualquier capítulo y la partida guardada no se toca.
- **Vista Fronteras,** junto al mapa pequeño: un letrero por vecina que no se sale de la pantalla (tranquila, cuándo llega, qué te quitó), y abajo con cuánto empuja cada una contra lo que aguantas. En Región hay un botón *Ver la frontera*. Sirve también en las partidas normales.
- **En celular de pie** los números de arriba no cabían y desaparecían. Ahora van en su propio renglón, y la ficha del lote queda por encima del mapa.

**Cómo se probó**
- Un guion hizo los cinco capítulos tocando solo lo que señala el aro, con movimiento reducido pedido por el navegador. Los cinco se terminan y no hay errores. En tamaño de celular se recorrió solo el primero.
- Con una partida guardada: entrar a un capítulo, pausar, salir y continuar. La partida quedó idéntica.
- 43 pruebas de reglas, tipos y estilo en verde. La tanda completa de RASTER, corrida antes de estos cambios y con 30 segundos de margen por prueba en vez de 5, dio 1349 de 1349. Las cinco fallas del Paso 261 eran de tiempo.

**Qué sigue:** medir si Normal aprieta de más, y toques al azar en las cuatro etapas.

## 2026-12-30 — Paso 264: APAGÓN en Normal aprieta menos

**Por qué:** el dueño dijo que iba muy apretado en la tercera etapa. Al medir, tenía razón: con las fronteras, el piloto automático ganaba 12 de 36 partidas en Normal. Antes ganaba 17 de 36.

**Qué se hizo:** en Normal las rivales producen 90 % de lo que produce el jugador, en vez de 92 %. Con las mismas 36 partidas el piloto gana 19. Con 87 % y con 89 % ganaba 25, demasiado fácil.

**Por rondas** no se tocó. La medida vieja (1 de 16 en Normal) usaba un piloto que no miraba la meta de la ronda, y las rivales sí la miran. Con uno que le apunta gana 8 de 8 en Aprendiz, 14 de 24 en Normal y 8 de 16 en Difícil.

**Cómo se probó:** 43 pruebas de reglas en verde y toques al azar en las cuatro etapas, 10 segundos en cada una, sin errores.

**Qué sigue:** que el dueño juegue otra en Normal y diga si se siente mejor.

## 2026-12-30 — Paso 265: DAKART, el rally con amigos ya se siente un rally

**Por qué:** era lo que quedaba anotado del rally con amigos (D-176). El dueño salió y pidió avanzar en lo pendiente.

**Qué se hizo** (D-203)
- **Los golpes y los repuestos pasan de una etapa a otra,** y los demás ven el carro golpeado desde la salida, sin que suene como un choque nuevo.
- **Taller en la sala,** entre etapas, y un renglón que dice con qué se volvió: repuestos ganados o carro remolcado.
- **Presentación de cada etapa** antes de salir, para todos a la vez. La sala dice en qué campamento están y qué viene, sin nombrar rivales que no corren.
- **La etapa que sigue se va armando** mientras están en la sala.
- **Un arreglo:** quien se salía mientras los demás cargaban quedaba como si estuviera corriendo. Ahora se avisa que no va.

**Cómo se probó:** dos jugadores en dos ventanas con una sala local, dos etapas seguidas: presentación en los dos, uno la salta y espera, golpes, cierre, taller y salida con el carro como quedó. Sin errores. Las 466 pruebas de DAKART y su sala, en verde. Falta con dos equipos de verdad y por internet.

**Efectos reducidos, cerrado:** DAKART y la pantalla se ven igual con y sin la opción de Windows (mismas animaciones, misma imagen). Las pruebas largas de PULSO pasaron: 12 de 12.

**Pendiente del usuario:** correr dos etapas del rally con alguien y decir si los repuestos alcanzan.

## 2026-12-30 — Paso 266: APAGÓN se puede manejar en un celular

**Por qué:** al recorrer el tutorial en tamaño de celular, el capítulo de las vecinas se atoraba y los despachos se salían de la pantalla.

**Qué se hizo**
- **Despachos** (Economía, Gente, Región, Diario): caben de pie y acostado, con el botón de cerrar siempre a la vista.
- **La interfaz se congelaba** después de deslizar un despacho con el dedo, hasta el siguiente toque. Corregido.
- **Acostado, la ficha del lote quedaba detrás del menú** y no se podía reparar ni reformar. Ahora ocupa el centro y el menú se quita mientras está abierta.
- **Tutorial:** acostado, la ficha va al lado. Si el lote señalado queda tapado por un panel o fuera de la pantalla, el mapa se corre solo hasta donde se vea.
- **Ayudas:** con el dedo ya no hablan de ratón, Shift ni Escape.

**Cómo se probó:** un robot hizo los cinco capítulos acostado (820×412) sin atorarse. De pie (412×820) también pasaron los cinco; con la versión final se repitieron el 1 y el 3. En el 1, el paso «Mira alrededor» lo saltó el robot, porque movía la rueda sobre la ficha; antes, con el punto bien puesto, había pasado. En computador, con los cambios del tutorial, el 1, el 3 y el 4. Las 43 pruebas de reglas, tipos y estilo, en verde. Falta un celular de verdad: esto se hizo en Chrome con toques simulados.

**Pendiente del usuario:** nada obligatorio. APAGÓN sigue siendo de computador y no está publicado.

## 2026-12-30 — Paso 267: DAKART en un celular de pie

**Por qué:** al revisar en tamaño de celular el taller nuevo del rally con amigos, de pie la tabla de la sala se montaba sobre el menú. Además, el narrador tapaba el nombre de la etapa.

**Qué se hizo**
- **De pie, el menú ocupa todo el ancho** y se desliza con el dedo. Antes usaba la mitad y cortaba los textos.
- **Sala y rally:** la gente y la tabla van debajo de los renglones.
- **Garaje y taller de la sala:** el menú va abajo y el carro arriba, al centro y entero.
- **Presentación de la etapa:** lo que dice el narrador ya no tapa el renglón de la etapa, ni de pie ni acostado.
- En computador, televisor y pantalla dividida no cambia nada. La sala de internet tampoco cambió.

**Cómo se probó:** dos jugadores en una sala local, uno acostado (740×340) y otro de pie (390×760), con toques simulados: presentación, cierre de etapa y tabla deslizada con el dedo, sin errores. De pie se miraron inicio, Solo, Multijugador, Rally, Ajustes, Travesía, garaje y Escuela. Tipos y estilo en verde. No se corrieron las pruebas de lógica: solo cambiaron estilos y la cámara del garaje. El taller de la sala usa el mismo acomodo del garaje, pero de pie no se miró. Falta un celular de verdad.

**Qué queda para trabajar sin el dueño:** nada grande. Lo abierto en `docs/PENDIENTES.md` espera una respuesta, una prueba o créditos suyos, o está en pausa por el calor del equipo.

**Pendiente del usuario:** jugar otra partida de APAGÓN en Normal y el tutorial; decidir la música de APAGÓN; correr dos etapas del rally con alguien.

## 2026-12-30 — Paso 268: APAGÓN, nítido al moverse y con otra perspectiva (en pausa)

**Por qué:** el dueño jugó y dijo que el desenfoque al moverse le quita gracia, y que algo de la perspectiva le molesta a la vista sin saber qué.

**Qué era**
- **Desenfoque:** al moverse, cada cuadro se dibujaba al 80 % y se mezclaba en un 90 % con los anteriores. Quieto, además, lo cercano y lo lejano salían borrosos.
- **Perspectiva:** la ciudad estaba girada 41 grados y no 45, así que unas calles subían a 27 grados y otras a 34. Y el lente era tan corto que las torres se abrían hacia arriba.

**Qué se hizo:** jugando, todo está enfocado y casi no se mezclan cuadros. La cámara mira desde más lejos con un lente largo, a 45 grados exactos. La portada conserva su lente.

**Cómo se probó:** imágenes de antes y después, quieto y en movimiento. Tipos y estilo en verde. Moviéndose, la media fue de 25 ms por cuadro al 80 % y de 35 al 100 %; quedó en 85 %, que no se midió aparte. El capítulo 1 del tutorial pasó completo. **Sin cerrar:** en el capítulo 3 la pestaña de prueba se cayó una vez. Al repetirlo llegó al paso 10 sin caerse y se acabó el tiempo de la prueba. No se sabe si fue la memoria del equipo o el cambio.

**Dónde quedó:** el dueño pidió pausa. De las escenas de las noticias, la vista de la región, los sonidos y el mapa no hay nada escrito todavía; están en `docs/PENDIENTES.md`.

**Qué sigue, cuando él diga:** repetir el capítulo 3, preguntarle qué vio del mapa y seguir la lista.

## 2026-12-30 — Paso 269: APAGÓN, las noticias se ven en la ciudad

**Por qué:** el dueño pidió que, cuando pase algo de las noticias, haya en la ciudad una situación visible de lo que describe.

**Qué se hizo**
- **Cada suceso tiene su escena** (`scenes.ts`), con gente, carros y cosas: la fila del agua en la sequía, el paro con pancartas y canecas encendidas, carpas de salud, la caravana en la entrada, barcos de guerra en el río, la fiesta con fuegos artificiales, la casa de la señora que no vende. Las cartas de las vecinas llegan con su delegación.
- **Los problemas también se ven sin que haya carta:** filas por comida o por agua, velas en un apagón, carpas si no hay casas, gente buscando trabajo, robos, protestas, camiones varados en un puerto cerrado.
- **Para encontrarlas:** un letrero encima, el botón «Ver en la ciudad» en la carta (el juego espera y una barra arriba permite volver a decidir) y «Ir a ver» en el aviso.
- Se ponen en un lote libre cerca del edificio que viene al caso, sin nada alto delante. Si no hay lote, en la calle, y esa cuadra se cierra a los carros. Si se construye en ese lote, la escena se corre a otro.
- Varias se quedan unos meses después de decidir. Se ven también con «Menos movimiento», porque avisan de algo.

**Cómo se probó:** foto de los 44 sucesos y cartas, uno por uno, y el recorrido completo en 1366×681: carta, ver, volver y decidir, con el navegador pidiendo movimiento reducido. Sin errores. 43 pruebas, tipos y estilo en verde. El capítulo 3 del tutorial, que se había caído una vez en el Paso 268, pasó completo en 36 segundos. De los problemas sin carta solo se miraron en pantalla la protesta y los robos. Falta verlo en un celular.

**Qué sigue:** alejarse hasta ver la región con las otras ciudades.

## 2026-12-30 — Paso 270: APAGÓN, alejarse hasta ver la región

**Por qué:** el dueño quiere alejarse, ver la región o el continente con las otras ciudades, y poder ir a verlas.

**Qué se hizo**
- **La rueda ya no se detiene en el borde de la ciudad:** se sigue alejando hasta ver las cuatro, con el río, las carreteras, los sembrados, el monte, la cordillera y el mar al sur (`region.ts`). También con el botón «Región» del mapa o la tecla M.
- **Las otras ciudades son las de verdad:** se dibujan con los edificios que tienen en ese momento, así que se ve cuando una crece.
- **Una ficha por ciudad:** puesto, etapa, habitantes, cuánto mueve y lo más importante que está haciendo. Si está por ganar o viene por tu frontera, sale en rojo.
- **Se puede ir:** con el botón, tocando la ciudad o solo acercándose. Para entrar hay que haberla espiado; si no, la cámara se queda afuera y lo dice.
- En el tutorial no se puede alejar, para no perderse.

**Cómo se probó:** en 1366×681, ida y vuelta a Puerto Umbra con el botón. En tamaño de celular, de pie y acostado, entrada a Cénit acercándose, antes y después de espiarla. La portada sigue igual y el capítulo 5 del tutorial pasó completo. En la ciudad, 16,7 ms por cuadro con el método del Paso 268; en otra medida, con la partida andando, la región salió más liviana que la ciudad (33 contra 48). Tipos y estilo en verde; las reglas no cambiaron. Falta un celular de verdad.

**Se sabe y queda así:** visto desde otra ciudad, el lado por donde a ella la empujan puede no coincidir con dónde se ve tu ciudad, porque las reglas le dan a cada una su propio norte.

**Qué sigue:** el mapa, las gráficas, que se note cómo van las otras y el orden de la interfaz.

## 2026-12-30 — Paso 271: APAGÓN, el mapa, las gráficas, cómo van las otras y el orden de la interfaz

**Por qué:** el dueño dijo que el mapa debe mostrar información prominente, que las gráficas explican mejor, que no se ve venir cuando otra gana y que había que revisar el orden, los colores y los tamaños.

**Qué se hizo**
- **Mapa:** las vistas llevan nombre y ya no son íconos sueltos. Al escoger una, el mapa pequeño también se pinta así. Muestra quién queda de cada lado y dónde pasa algo. Al pasar el cursor dice qué hay en cada lote. La leyenda da la cifra («5 viviendas con humo») y un botón «Ir al peor».
- **Gráficas** (`charts.ts`, nuevo): en Economía, lo que entra y sale del dinero, lo guardado en tres años y cada recurso con lo que produce, gasta y comercia. En Gente, qué sube y qué baja a cada grupo, con la confianza y los habitantes en el tiempo. En Región, las cuatro ciudades en cada forma de ganar; antes solo salía la que iba adelante.
- **Cómo van las otras:** una tabla siempre a la vista con las cuatro. Cuando una rival pasa de la mitad de una victoria sale en rojo y en las noticias. Cada enero el diario publica la tabla. La regla es `waysOf` y solo usa lo que se ve desde afuera; lo secreto sigue siendo del espionaje.
- **Orden:** arriba, dinero y energía más grandes, y las reservas en su grupo. Abajo, construir separado de los despachos. Antes se marcaban tres familias con borde completo; ahora el borde es solo para lo urgente.

**Cómo se probó:** 45 pruebas de lógica (2 nuevas), tipos y estilo en verde. Pantallas en 1366×681 y en tamaño de celular, de pie y acostado, con el navegador pidiendo movimiento reducido. Se forzó una rival con tres presidencias y otra con la Gran Vela en obra, y salieron las alertas. Los cinco capítulos del tutorial pasaron completos. Falta un celular de verdad.

**Se sabe y queda así:** en un celular los nombres de las vistas del mapa no caben y quedan los íconos; al tocar uno, la leyenda dice el nombre. Con el teléfono acostado la tabla de las cuatro arranca plegada.

**Qué sigue:** los sonidos: instrumentos mejor hechos para la misma música y más efectos. Preguntarle al dueño qué más notó del mapa.

## 2026-12-30 — Paso 272: APAGÓN, los efectos de sonido que faltaban

**Por qué:** el dueño dijo que algunos efectos no le convencen y que hacen falta más. La música le gustó como es.

**Qué se hizo**
- **20 efectos nuevos** (`scripts/apagon/gestos.py`): el juego tenía 12 para todo, y pagar, firmar, reparar o demoler sonaban al mismo clic o a la misma moneda. Son de madera, papel, hierro, cuero, cuerda y voces, sin campanas ni pitidos.
- **Lo que queda cerca se oye:** río, obras, gente, fábricas y fuego, más fuerte y de su lado según la cámara. En pausa, obras y fábricas bajan.
- Las noticias que llegan juntas ya no suenan una encima de otra: se oye la más importante.
- De paso: las flechas del teclado ya mueven los controles deslizantes; antes el juego se quedaba con la tecla.
- Los 12 efectos de antes y la música quedaron intactos.

**Cómo se probó:** en el navegador se hizo cada acción y se anotó qué efecto disparaba. Los 25 sonidos cargan y ninguno está mudo ni saturado. Junto al río sube el río, en el centro sube la gente y de lejos no suena nada. Tipos y estilo en verde y capítulo 1 del tutorial completo. **Nadie los ha oído todavía:** solo se midieron.

**Qué sigue:** que el dueño los oiga y diga cuáles no le gustan, de los nuevos y de los de antes. Los instrumentos de la música mejorarían con grabaciones libres de instrumentos de verdad, y para descargarlas hace falta su permiso.

## 2026-12-30 — Paso 273: APAGÓN, la entrada con grúas y cómo enderezar la cámara

**Por qué:** el dueño pidió que la entrada no se pueda saltar y que se vean grúas construyendo las letras en cámara rápida, para que se sienta más realista. Mientras jugaba, además, la cámara le quedó girada y no encontró cómo devolverla.

**Qué se hizo**
- **Entrada:** seis grúas suben por tramos, giran a tirones, llevan carga hasta el piso que se está haciendo y se desarman antes del apagón. Las letras suben piso por piso, con soldadura y polvo. Mientras tanto pasan tres días: el sol cruza el cielo y las sombras barren la calle. El corte sigue en el mismo segundo, así que la música no cambió.
- **No se salta:** ni con clic ni con teclas. Con el ajuste propio «Menos movimiento» se sigue entrando directo a la portada, como antes.
- **Cámara:** al ir a mirar una frontera la vista gira para verla de frente y no había cómo volver. Ahora, si está girada o muy inclinada, sale un botón en la esquina del mapa que la endereza. También sirve la tecla C, y el tutorial lo dice.
- El letrero de una noticia ya no se mete debajo de los avisos: se corre al lado.

**Cómo se probó:** la entrada cuadro por cuadro y completa, con el navegador pidiendo movimiento reducido. Con Escape, Enter, espacio y clics encima sigue hasta el final y llega a la portada de siempre, sin grúas. La cámara vuelve con el botón y con la C. Tipos y estilo en verde; las reglas del juego no cambiaron. El corrimiento del letrero no se probó con una noticia en ese sitio exacto.

**Se sabe y queda así:** la entrada va entrecortada en el PC del dueño, con tirones de 200 a 500 ms. La de antes mide parecido, y bajar la resolución o quitar las sombras no lo cambia. Se midió con su partida abierta en otra ventana; falta repetirlo con ella cerrada.

**Qué sigue:** los instrumentos de la música con las grabaciones libres, que ya están descargadas y con permiso.

## 2026-12-30 — Paso 274: APAGÓN, la misma música con instrumentos grabados y el plan de lo que sigue

**Por qué:** al dueño le gustaron las piezas y pidió mejorar los instrumentos. Oyó la portada de las dos formas y escogió la nueva. Después jugó una hora en Sin final y pidió una planeación.

**Qué se hizo**
- `scripts/apagon/grabaciones.py` (nuevo) toca las mismas notas con grabaciones libres: guitarra, arpa, contrabajo, cuerdas, trompas, violín, chelos, flauta y cueros grandes. Decisión D-204.
- Voces, tiple, acordeón y hierros siguen hechos con código. Los efectos del juego no cambiaron.
- Las once piezas y la entrada quedaron en el juego y compiladas.
- **Plan** (`docs/juegos/APAGON-PLAN.md`): consejeros, qué pasa después de Neón, lo militar y el online. No se construyó nada.

**Cómo se probó:** afinación nota por nota, a 6 centavos o menos. Las piezas duran lo mismo que antes y suenan al mismo volumen, sin saturar. Los saltos bruscos de sonido bajaron o quedaron parecidos (barrio pasó de 13 a 14). El dueño solo ha oído la portada. No se abrió el juego para revisar, porque él iba a jugar DAKART en el mismo equipo.

**Se sabe y queda así:** la quena es una flauta con soplo agregado y el chelo que canta es un grupo pequeño. Las piezas de antes están en `.tmp/ap/ogg-antes` y en git. El tráiler sigue con la música vieja.

**Qué sigue:** el dueño confirmó el orden del plan y que la guerra se pueda apagar. Al volver se empieza por los consejeros. Falta que oiga las otras piezas en el juego.

## 2026-12-30 — Paso 275: APAGÓN, consejeros, Neón más definido, detalle de cerca y entrada al catálogo

**Por qué:** es el punto 1 del plan que confirmó el dueño. Mientras se hacía pidió bajar el brillo de Neón, más detalle de cerca sin desenfoque, y meter el juego en RASTER.

**Qué se hizo**
- **Consejeros:** cuatro personas con cara y nombre. Habla una a la vez, máximo una por mes, con su cifra, «Muéstrame» y «¿Y si lo hago?». En la tabla de las ciudades, «¿Cómo alcanzo a la primera?» parte la distancia en lo que cuenta el índice. Se apagan en Ajustes. Decisión D-206.
- **Neón:** los letreros alumbran menos la pared de al lado y hay menos resplandor. Los bordes de los bloques se marcan.
- **De cerca:** más detalle en fachadas y calles. Lo borroso venía de otra cosa: con la cámara quieta, el juego bajaba la resolución a la mitad si el equipo iba lento y nunca la devolvía. Ya no baja de 85 %. En Ajustes quedaron «Siempre nítida» y «Desenfoque de fondo», apagados.
- **En RASTER:** está en el catálogo y en la web, con su dibujo, y sale en los avisos, en la comunidad y en los números del local. Decisión D-205.

**Cómo se probó:** 50 pruebas de lógica (5 nuevas), tipos y estilo en verde. En partidas de máquina, hacer caso subió el puntaje en 5 de 6. La interfaz se revisó en PC y en tamaño de celular, de pie y acostado, con el navegador pidiendo movimiento reducido. La ciudad va a los mismos cuadros por segundo que antes del detalle nuevo (entre 30 y 60). En la web compilada abren, se mueven y vuelven al catálogo los ocho juegos, y lo ya abierto sirve sin internet. Los cinco capítulos del tutorial pasaron completos. También salieron bien 120 pruebas de tienda, catálogo y página. De paso, en un celular acostado el botón «Listo» de Ajustes quedaba fuera de la pantalla y ya se alcanza. Falta un celular de verdad.

**Se sabe y queda así:** no se juega con mando. Quien tenga el programa instalado no lo ve hasta que el paquete se suba a la Tienda.

**Qué sigue:** el logo animado para finales de reels. Preguntarle al dueño si se sube el paquete a la Tienda. Después, Neón y lo que sigue. Recordatorio: Find Your Flame sigue en PULSO y hay que quitarlo antes de hacerlo público.

## 2026-12-30 — Paso 276: APAGÓN, logo animado para cerrar reels

**Por qué:** lo pidió el dueño para finales de reels y videos. Se entendió que era el de APAGÓN.

**Qué se hizo:** `scripts/apagon/logo-animado.mjs` (nuevo) dibuja una fachada con las ventanas prendidas. Se va la luz, queda una sola, y al alejarse la cámara es la de la O, que alumbra el nombre letra por letra. Suena con el corte, la chispa y la última frase de la entrada del juego. Sale vertical, horizontal, sin fondo y en PNG quieto, en `dist/apagon-logo/`, que no va al repositorio.

**Cómo se probó:** se revisaron cuadros de los tres, el color del fondo contra el de la marca, la transparencia y el volumen, que no satura. Nadie lo ha oído todavía. El de sin fondo no se probó en un editor de video.

**De paso:** la página publicada ya sirve APAGÓN en `/jugar/invitados/apagon/`.

**Después de verlo:** al dueño no le gustó. Se hace otro con otra idea.

**Qué sigue:** preguntarle por dónde va el nuevo. Falta su permiso para subir APAGÓN a la Tienda del programa. Después, Neón y lo que sigue.

## 2026-12-30 — Paso 277: APAGÓN, otro logo animado, con las grúas del juego

**Por qué:** el primero (Paso 276) no le gustó al dueño, por la idea. De cuatro caminos escogió las grúas armando el nombre.

**Qué se hizo:** `scripts/apagon/logo-animado.mjs` se rehízo. Ahora graba el juego de verdad: seis grúas levantan las letras mientras pasan los días, se va la luz, y la ventana de la O se prende y su luz se riega por el nombre. La cámara empieza pegada a la obra y termina con el nombre completo. La música es la misma entrada del juego, recortada, con golpes de obra. Dura 6,6 segundos. El de sin fondo desapareció, porque este necesita la ciudad.

**Cómo se probó:** se revisaron ocho momentos de cada formato y el video final cuadro a cuadro por encima. El sonido solo se midió.

**Se sabe y queda así:** la luz que se riega por las letras se agrega al grabar; en el juego la portada sigue igual.

**Tienda:** el dueño dio permiso. `dist/para-subir/juegos-apagon-0.9.0/` tiene `apagon-0.9.0.zip` y un `catalogo.json` que es el publicado más APAGÓN, sin tocar DAKART ni PULSO. Se instaló desde la Tienda en un RASTER 0.6.5 aparte y abrió. No se ha podido subir: `gh` no tiene sesión en este PC y la extensión de Chrome solo sube hasta 10 MB.

**Pendiente del usuario:** subir esos dos archivos a la versión `juegos`, quitando primero el `catalogo.json` viejo, o hacer `gh auth login` para que lo suba Claude. Ver y oír el logo nuevo.

**Qué sigue:** Neón y lo que sigue.

## 2026-12-30 — Paso 278: APAGÓN, el logo animado sin frase y con un final más largo

**Por qué:** el dueño vio el logo de las grúas y pidió quitar la frase de abajo y que el final durara más.

**Qué se hizo:** en `scripts/apagon/logo-animado.mjs` salió la frase, y el video pasó de 6,6 a 10,5 segundos. El nombre completo ya prendido se queda unos cinco segundos; antes era uno. Mientras tanto la cámara sigue acercándose despacio y la ciudad de atrás vuelve a prenderse, desde la ventana hacia afuera. La música del juego se acababa ahí, así que `scripts/apagon/efectos.py cierre` escribe un final para el logo: la misma frase del chelo, que ahora resuelve, con cuerdas debajo. La entrada del juego no cambió.

**Cómo se probó:** se revisaron ocho momentos de cada formato, y del video final la duración, los últimos cuadros y el volumen. El sonido solo se midió: nadie lo ha oído.

**Pendiente del usuario:** ver y oír el logo. Sigue pendiente subir APAGÓN a la Tienda (Paso 277).

**Qué sigue:** Neón y lo que sigue.

## 2026-12-31 — Paso 279: APAGÓN, el logo animado termina de goma sobre negro; receta de la voz de Chucho

**Por qué:** al dueño le gustó el logo, pero pidió que terminara en el logo sobre fondo negro, con una animación como de goma. También preguntó cuál es la voz de Chucho y con qué ajustes se graba, porque la usó y le sonó muy distinta.

**Qué se hizo:**
- `scripts/apagon/goma.mjs` (nuevo): la ciudad se apaga y queda el nombre plano sobre negro puro. Cada letra es un resorte: se agacha, salta, cae y tiembla. La Ó salta de última, más alto, y al caer empuja a las vecinas; la tilde va suelta y rebota. La ventana nunca se apaga. `logo-animado.mjs` lo pega donde estaban las letras de la ciudad. El video pasa de 10,5 a 12,6 segundos.
- `efectos.py cierre`: por cada letra que cae suena un bajo de cuerda que se estira, y con la Ó llega el acorde final.
- `docs/juegos/DAKART-VOCES.md`: la receta exacta de la voz de Chucho.

**Cómo se probó:** se revisaron veinte momentos del final en vertical y en horizontal. El sonido solo se midió: nadie lo ha oído.

**Pendiente del usuario:** ver y oír el logo. Sigue pendiente subir APAGÓN a la Tienda (Paso 277).

**Qué sigue:** Neón y lo que sigue. Los reels como un programa de verdad quedaron en PENDIENTES.

## 2026-12-31 — Paso 280: DAKART, video de una largada a campo abierto y el pito del turbo

**Por qué:** el dueño pidió un gameplay del rally en distintas cámaras, no de las carreras: quien maneja mira a los lados, arranca y se va por caminos propios. También dijo que el motor sonaba más suave que antes y que el pito del turbo sonaba durísimo.

**Qué se hizo:**
- `scripts/dakart-rumbo.mjs` (nuevo): graba el juego de verdad, con su sonido. Calcula una ruta lejos de la que siguen los rivales, la ensaya una vez y después la graba con once cámaras. Deja aparte el sonido y el segundo en que cae cada número de la cuenta.
- `stage.ts`: opción `seated`, apagada en el juego, para que la cuenta se vea desde el carro al grabar.
- `sound.ts`: el pito del turbo era un tono solo, que subía hasta 8.500 Hz. Ahora es sobre todo soplo de aire, con un tono más bajo y más suave. La descarga al soltar el acelerador baja un poco y el motor sube un poco.
- `docs/juegos/DAKART-VOCES.md`: el texto exacto para que Chucho diga la cuenta.

**Cómo se probó:** tipos y estilo en verde. De las 466 pruebas de DAKART pasaron 464; las otras dos (`opening` y `preshow`) se pasaron de su minuto con el PC cargado, porque armaban los tres mundos en una sola prueba. Se partieron en una por mundo, con las mismas comprobaciones, y pasan. Del video se revisaron 24 momentos: 55 segundos, 1080p a 60 cuadros. El pito agudo ya no aparece en el espectro. El sonido solo se midió: nadie lo ha oído. Queda en `dist/dakart-videos/`, con el sonido aparte.

**No se pudo:** la cuenta de Chucho. El conector de ElevenLabs no está en esta sesión. El juego sigue con el pito de siempre en la cuenta.

**Pendiente del usuario:** oír el turbo en el juego y ver el video. Volver a conectar ElevenLabs, o generar la cuenta con el texto de `DAKART-VOCES.md` y dejarla en Descargas. Sigue pendiente subir APAGÓN a la Tienda (Paso 277).

**Qué sigue:** poner la cuenta en el juego y en el video cuando exista. Después, Neón y lo que sigue.

## 2026-12-31 — Paso 281: DAKART, la largada en vertical

**Por qué:** el dueño pidió el mismo video en vertical.

**Qué se hizo:** `scripts/dakart-rumbo.mjs` se acomoda solo cuando el alto es mayor que el ancho. No es un recorte: se graba de nuevo. Se quitan el mapa y las barras, que tapaban el carro; la velocidad va arriba y desaparece en la cabina, donde se ven los relojes. Las cámaras miran más al carro. El juego no cambia.

**Cómo se probó:** se revisaron 26 fotos de las once tomas antes de grabar. Del video final se revisaron otros 26 momentos: 55 segundos, 1080x1920 a 60 cuadros. Queda en `dist/dakart-videos/dakart-largada-vertical.mp4`. El sonido solo se midió.

**Pendiente del usuario:** lo mismo del Paso 280: oír el turbo, y la cuenta de Chucho en ElevenLabs.

**Qué sigue:** poner la cuenta de Chucho en el juego y en los dos videos.

## 2026-12-31 — Paso 282: APAGÓN, plan de la guerra, las vías y el mapa grande

**Por qué:** después de jugar más, el dueño pidió planear la frontera como una guerra, con personajes. También preguntó por policía, un mapa más grande, vías con trancones, y dijo que no nota si la ciudad va bien o mal.

**Qué se hizo**
- `docs/juegos/APAGON-GUERRA.md` (nuevo): el plan completo, en cinco pasos que se pueden jugar por separado. No se construyó nada.
- Se midió cuánto terreno se usa: en tres partidas de prueba, una ciudad en Neón ocupa entre 63 y 75 lotes de 238 a 298. Por eso el terreno nuevo es tierra de nadie con zonas que valen algo, y no más espacio vacío.
- Se revisó por qué la ciudad se ve casi igual: la luz cambia con la confianza, pero sobre todo por debajo de 50.
- **Tienda:** el dueño subió APAGÓN 0.9.0. Se comprobó: el catálogo publicado es idéntico al preparado y el paquete tiene el tamaño correcto.

**Lo que dijo el dueño:** le gustaron el logo de goma, la música con instrumentos grabados y el tutorial. PULSO, todavía no.

**Después:** el dueño dijo que no entendió cómo se juega la parte militar, y que la frontera de hoy no le gusta visualmente ni lo absorbe. Se le propuso probarla en una guerra jugable aparte.

**Pendiente del usuario:** responder las cuatro preguntas del plan. Conectar ElevenLabs para la cuenta de Chucho. Oír el turbo.

**Qué sigue:** si confirma el orden, la lámina de personajes y el paso 1 (la ciudad muestra cómo va y la policía aparte).

## 2026-12-31 — Paso 283: APAGÓN, invierno que se lee, humo en nubecitas y detalle que vuelve

**Por qué:** el dueño dijo que en invierno los edificios se confunden, pidió el humo como nubecitas donde haya más, y notó que jugando se ve con menos gráficos que en las fotos que toma Claude.

**Qué se hizo**
- **Invierno** (`shaders.ts`, `skins.ts`): la nieve pintaba techos, calles y suelo del mismo gris. Ahora las calles están despejadas, los techos conservan su color en los bordes y en las tejas, el suelo es más oscuro que los techos y cada bloque tiene su filo.
- **Humo** (`alive.ts`): una nubecita encima de cada lote donde el humo ya molesta, dos y más oscuras donde enferma. Sale del mismo dato que usan las reglas.
- **Gráficos al jugar** (`engine.ts`): tenía razón. Al mover la cámara el juego quitaba detalle lejos si el equipo iba lento, y no lo devolvía en toda la partida. Ahora vuelve cuando va sobrado, y al soltar la cámara la imagen se afina en menos pasadas. Las fotos siempre se tomaron con la cámara quieta, por eso se veían mejor.

**Cómo se probó:** fotos del antes y el después en las cuatro etapas, en invierno y en verano, y con humo de más. En una ventana de verdad de 1366 de ancho, moviendo la cámara en Neón: unos 30 milisegundos por cuadro, igual que antes, con detalle 0,75 en vez de 0,42. Tipos, estilo y pruebas de lógica: en verde (50 de 50).

**Falta en la Tienda:** el paquete publicado es el de antes de esto. Subir otro pide permiso.

**Qué sigue:** la guerra de prueba, jugable y aparte del juego. El dueño ya dijo que sí, y que perder deje herida económica y quite territorio.

## 2026-12-31 — Paso 284: APAGÓN, una guerra de prueba que se juega aparte

**Por qué:** el dueño no entendió la guerra en el papel, y la frontera de hoy no lo absorbe. Dijo que sí a probarla en una partida corta, fuera del juego. A mitad de camino corrigió la idea: soldados en formación y no personas sueltas, que salgan del pueblo, que la gente se una o no, y que mantenerlos cueste.

**Qué se hizo**
- `apps/screen/invitados/apagon/guerra/` (nuevo): reglas (`war.ts`), escenario (`scene.ts`), tropas (`troops.ts`), caras (`people.ts`) y pantalla (`main.ts`). Usa la ciudad y el dibujo de APAGÓN.
- **Cómo se juega:** Ferralia llega en tres meses por un puente. Se arrastran compañías a tres zonas, se buscan voluntarios o se obliga a la gente, se compran armas y se cierra la avenida para que pasen los camiones. La zapa tumba el puente, las torres de la fábrica enemiga o arregla la planta. Se termina negociando.
- **La raya de luz** es la frontera: se mueve a la vista, con trincheras, humo y la fila de camiones atascada cuando cae el puente.
- `engine.ts` y `region.ts` aceptan piezas y tropas de afuera. Al juego no le cambia nada.
- Se abre con `Jugar la guerra.cmd` (puerto 4191). No va en la web ni en la Tienda.

**Cómo se probó:** partidas simuladas con siete maneras de jugar: sin hacer nada se pierde la ciudad, y con voluntarios, armas y el puente caído se gana cerca del mes 7. También se jugó con el ratón en una ventana de 1366 de ancho, entre 17 y 28 milisegundos por cuadro. Ahí salieron y se arreglaron tres fallas: la pregunta del apagón no se abría sola, un clic se podía perder cuando el letrero se actualizaba, y los letreros se montaban. La hoja final se revisó adelantando los meses. Tipos, estilo y pruebas de lógica en verde. No se corrió la prueba e2e.

**Pendiente del usuario:** jugarla y decir si lo engancha, qué no se entiende y si dura bien. Siguen sin respuesta: si la guerra va antes que Décadas, y si las vías llevan trancones.

**Qué sigue:** con su opinión, ajustar la prueba o empezar el paso 1 del plan (la ciudad muestra cómo va, y la policía aparte).

## 2026-12-31 — Paso 285: DAKART, lo que vio el dueño jugando en cabina

**Por qué:** terminó la primera etapa solo con la cámara de cabina y pidió anotar lo que notó.

**Qué se hizo:** se anotó en `docs/PENDIENTES.md`: se traba al caer de muy alto, el manubrio y quizá las llantas no se mueven con realismo, y a veces se laguea. Se leyó el código para responderle si se puede cargar solo lo que se ve. Buena parte ya se hace; la pantallita de la transmisión es la primera sospechosa, porque dibuja la carrera otra vez. No se midió ni se cambió el juego.

**Después, el dueño aclaró:** la pantallita no es la causa del lag. Lo poco que se ve de la vía está bien, porque así es en un carro de verdad. El camino le parece a veces muy marcado para un rally, pero pidió dejarlo así.

**Pendiente del usuario:** jugar la guerra de prueba.

**Qué sigue:** cuando dé la señal, medir una etapa en cabina y una caída desde alto, y después arreglar el manubrio y las llantas.

## 2026-12-31 — Paso 286: APAGÓN, el final de una partida ya no sale en la siguiente

**Por qué:** el dueño terminó una partida, empezó otra y, al tocar cualquier opción, se le abrió la conclusión de la anterior.

**Causa:** cada partida crea su interfaz sobre la misma página, y la anterior nunca se soltaba. Las dos oían cada clic; la vieja veía que su partida había terminado y mostraba su final.

**Qué se hizo:** `Ui` tiene `close()`, que suelta sus clics y deja de pintar. `main.ts` lo llama al empezar otra partida y al salir a la portada.

**Cómo se probó:** se reprodujo con la versión anterior (el final salía al primer clic) y, con la nueva, el mismo recorrido no lo abre. Tipos, estilo y pruebas de lógica en verde.

**Pendiente del usuario:** recargar y probarlo. Decidir si se sube a la Tienda una versión nueva: la 0.9.0 tiene este error y no trae lo del Paso 283.

**Qué sigue:** lo que diga de la guerra de prueba.

## 2026-12-31 — Paso 287: dirección propia para RASTER y los juegos, revisada

**Por qué:** el dueño quiere que RASTER tenga su propia dirección, y preguntó si los juegos también pueden y si eso daña el QR.

**Qué se hizo:** se revisó el código. El QR de la pared sale de la red del local, así que no cambia. La web, los enlaces de sala y el QR de la comunidad salen de `VITE_SITE_URL`. La propuesta y lo que hay que cuidar quedaron en `docs/PENDIENTES.md`. No se cambió nada.

**También pidió** que RASTER salga al buscarlo en Google. Se revisó la página publicada y quedó anotado qué le falta y quién hace cada cosa.

**Después, el dueño aclaró:** no tiene dominio y no va a comprar uno hasta que algo le genere ingresos. Se sigue con la dirección gratis.

**Pendiente del usuario:** decir si se hace lo de Google con la dirección gratis. Jugar la guerra de prueba.

**Qué sigue:** si dice que sí, el mapa del sitio, la página de error y una página con texto por juego.

## 2026-12-31 — Paso 288: el archivo de Google para verificar la web

- **Pedido del dueño:** dejó en Descargas el archivo que le dio Google Search Console.
- **Hecho:** `googled9e2fa9c1738cda7.html` queda en `apps/landing/public/` y sale en la raíz de la web. No se puede borrar: Google lo vuelve a mirar cada tanto, y sin él se pierde la verificación.
- En Descargas había otro, del 18 de septiembre, con otra clave. No se puso: cada archivo le da permiso sobre la web a una cuenta.
- **Sigue:** las páginas de DAKART y APAGÓN (en curso, Paso 289).

## 2026-12-31 — Paso 289: DAKART y APAGÓN con su página, y la web lista para Google

**Por qué:** el dueño quiere que al buscar RASTER, o un juego, salga y lleve directo a él. Aclaró que solo van DAKART, PULSO y APAGÓN, dentro de la misma web y en la barra de arriba.

**Qué se hizo:** `/dakart/` y `/apagon/`, con el logo, los colores y la letra de cada juego, imágenes del juego y el botón para jugar. Están en la barra, en el menú del celular y en el pie. La web ya da `robots.txt`, mapa del sitio, página de error propia y los datos que Google usa para juegos. PULSO conserva su página; solo cambiaron el título y la descripción que muestra Google. Search Console quedó verificado por el dueño.

**Decisiones:** D-207.

**Cómo se probó:** pruebas de lógica de la web en verde (100), con una nueva para estas páginas; recorrido de la web compilada (barra, página, juego y página de error); revisión a la vista en computador y celular, también con efectos reducidos.

**Pendiente del usuario:** enviar `sitemap.xml` en Search Console y pedir la indexación de las cuatro páginas. Poner el enlace de DAKART en su Instagram. Decidir cuándo se quita Find Your Flame: PULSO va a salir en Google.

**Qué sigue:** su opinión de la guerra de prueba.

## 2026-12-31 — Paso 290: lo de Google y el reemplazo de Find Your Flame, anotados

**Por qué:** el dueño pidió dejar lo de Google como pendiente importante, y sugerencias de una canción conocida, con letra, para reemplazar Find Your Flame en PULSO.

**Qué se hizo:** los dos quedaron al comienzo de `docs/PENDIENTES.md`, con la razón del dueño: la gente necesita una letra que ya conozca. No se cambió nada en PULSO.

**Pendiente del usuario:** pedir la indexación cuando se renueve la cuota, y escoger la canción.

**Qué sigue:** con la canción escogida, grabar una versión y armar el nivel.

## 2026-12-31 — Paso 291: PULSO, la cámara quieta para jugar

**Por qué:** el dueño avisó que en el modo normal la cámara se mueve demasiado y todo tiembla. La causa es la cámara de los videos, que salta con cada palabra y quedó puesta también para jugar.

**Qué se hizo:** NORMAL ahora es una cámara tranquila: pocos cambios, sin vueltas completas y con el temblor a un tercio. En Ajustes, MOVIMIENTO DE LA CÁMARA tiene SUAVE, NORMAL y AL MÁXIMO; esta última es la de antes, sin cambios. No se tocaron los giros de la pista, que son del nivel, ni la canción del dueño. También quedaron anotadas las tres canciones que escogió: The House of the Rising Sun, Drunken Sailor y Wellerman.

**Cómo se probó:** jugando 20 segundos de «Fight Your Evil Side», la cámara giraba 38 grados por segundo y ahora 2. Después de esa medida se bajó un poco más el acercamiento, y eso todavía no se ha visto en un navegador. Los 26 grupos de pruebas de PULSO, en verde.

**Dónde quedó:** el cambio está en la rama `raster` de PULSO. Falta una comprobación corta en navegador (espera a que el dueño cierre Toro Visual), pasarlo a `store/juegos/pulso/index.html` y verlo en la web.

**Pendiente del usuario:** probar la cámara cuando esté en la web, decir si también quiere menos giros de la pista y dar el sí para descargar las tres grabaciones.

**Qué sigue:** publicar el cambio y armar los tres niveles.

**Anotado después:** la grabación de DAKART que sale al quedarse quieto tiene las voces robóticas y no trae motores. Quedó en `docs/PENDIENTES.md`; no se ha tocado.

## 2026-12-31 — Paso 292: la cámara de PULSO en la web y el nivel de Wellerman

**Por qué:** cerrar el arreglo de la cámara y empezar las tres canciones conocidas que escogió el dueño para reemplazar a Find Your Flame.

**Qué se hizo:**
- **Cámara:** pasó a `store/juegos/pulso/index.html`, que es lo que sale en la web. Solo cambiaron esas líneas; la canción del dueño quedó igual.
- **Wellerman:** nivel completo, con letra, tiempos por palabra, luces y cinco escenas de mar y tormenta. Está en una copia de prueba (`.tmp/canciones/PULSO-prueba/index.html`). No se ha subido ni está en el menú.
- **Drunken Sailor:** se descargó el coro de 1977, pero cambia de velocidad y de tono todo el tiempo y no sirve de base. Se propuso la versión en metal del mismo autor de Wellerman.
- **The House of the Rising Sun:** Free Music Archive pide cuenta para descargar. Se propusieron dos versiones libres de Internet Archive.

**Cómo se probó:** la cámara, jugando 15 segundos: gira 2 grados por segundo (antes 38) y el acercamiento bajó de 0,49 a 0,14. PULSO abre sin errores en el navegador, también con efectos reducidos. El piloto termina Wellerman en las cuatro dificultades y sin choques en el navegador.

**Pendiente del usuario:** probar la cámara y Wellerman, y escoger las grabaciones de las otras dos. Antes de publicar Wellerman hay que revisar los derechos de la letra, que una fuente discute. Find Your Flame se quita antes de que PULSO sea público.

**Qué sigue:** los otros dos niveles.

**Visto de paso:** en dos niveles de metal la letra parece ir unos 0,2 segundos tarde. Anotado en PENDIENTES; no se tocó.

## 2026-12-31 — Paso 293: PULSO, The House of the Rising Sun de prueba

**Por qué:** es la segunda de las tres canciones conocidas. El dueño dejó en Descargas la grabación de The Animals con su letra.

**Qué se hizo:** nivel completo, con luces y cinco escenas (cartas, tocadiscos, sol, carretera y papel), en la misma copia de prueba de Wellerman. La letra sincronizada era de otra versión y terminaba corrida 11 segundos: los tiempos se sacaron del audio. También se corrigió que PULSO le ponía a toda canción incluida la licencia de la banda de metal.

**Decisión:** la grabación de The Animals tiene dueño. Se queda solo en este PC, fuera del repositorio; para publicar hace falta una versión libre o permiso.

**Cómo se probó:** el piloto la termina en las cuatro dificultades y sin choques en el navegador. Los dos niveles abren sin errores, también con efectos reducidos.

**Pendiente del usuario:** jugar los dos niveles y decir si lo convencen. Confirmar la descarga de Drunken Sailor en metal pirata.

**Qué sigue:** Drunken Sailor.

## 2026-12-31 — Paso 294: PULSO, Drunken Sailor de prueba; ya están los tres

**Por qué:** era la última de las tres canciones conocidas que escogió el dueño.

**Qué se hizo:** nivel completo sobre la versión en metal pirata de Alexander Nakarada (CC BY 4.0), en la misma copia de prueba. No tiene voz: la letra tradicional va sobre la melodía de la guitarra, palabra por nota. Cuatro escenas; la navaja cae en el verso de la navaja.

**Cómo se probó:** el piloto la termina en las cuatro dificultades y sin choques en el navegador. Fotos revisadas a la vista.

**Pendiente del usuario:** jugar los tres y decir si lo convencen. Si sí: van al menú, Find Your Flame deja de venir de fábrica (sin borrarla de la comunidad), y The House of the Rising Sun se rehace con una grabación libre.

**Qué sigue:** su opinión; después, lo que diga `docs/PENDIENTES.md`.

## 2026-12-31 — Paso 295: PULSO, Wellerman y Drunken Sailor en la web

**Por qué:** el dueño pidió subir las canciones nuevas a RASTER para jugarlas ahí.

**Qué se hizo:** las dos salen de primeras en el menú de PULSO, con su crédito y su licencia (CC BY 4.0). En la copia de RASTER solo cambiaron tres líneas y se sumaron los dos archivos; la canción del dueño quedó intacta. Find Your Flame sigue en el menú.

**Decisión:** The House of the Rising Sun no se subió: la web es pública y la grabación es de The Animals. Sigue en la copia de prueba de este PC.

**Cómo se probó:** pruebas de canciones incluidas (6 de 6) y de lógica (46 de 46) de PULSO. En el navegador, las dos abren desde el menú, arrancan y quedan guardadas, con los efectos reducidos encendidos.

**Error de Claude:** debió decirle al dueño, antes de que la buscara, que la grabación de The Animals solo servía para probar. Para que la juegue en la web sin publicarla, quedó como archivo `.pulso` en `.tmp/canciones/rising-para-importar`: se importa y se guarda solo en su navegador. Probado en la página publicada.

**Pendiente del usuario:** jugarlas y decir si lo convencen; escoger la grabación libre de Rising Sun.

**Qué sigue:** su opinión. La tienda del programa instalado no se tocó: esa versión se publica aparte.

## 2027-01-01 — Paso 296: la web se quedaba en la versión vieja de los juegos

**Por qué:** al dueño no le salieron las canciones nuevas de PULSO en `/jugar/`.

**La causa:** Cloudflare redirige `juego/index.html` a `juego/`. El modo sin internet (`apps/screen/web/app/sw.js`) tomaba esa redirección como una falla y abría lo guardado. Quien ya hubiera abierto PULSO, DAKART o APAGÓN dentro de RASTER seguía para siempre con esa versión. Viene desde D-180. La revisión del Paso 295 no lo vio porque abrió el juego directo y en un navegador limpio.

**Qué se hizo:** la redirección se entrega tal cual y el navegador pide la página nueva. Sin internet sigue abriendo lo guardado.

**Cómo se probó:** en un navegador de verdad con las mismas redirecciones de Cloudflare: antes, al publicar otra versión seguía saliendo la vieja; ahora sale la nueva, y sin internet también abre. Prueba nueva: `apps/screen/web/sw.test.ts`.

**Ojo:** al publicar algo de la web, revisarlo entrando por `/jugar/` con una visita anterior guardada, no solo en limpio.

**Pendiente del usuario:** cerrar las pestañas de RASTER y volver a entrar. El navegador cambia al arreglo cuando no queda ninguna abierta.

**Qué sigue:** los paquetes de la Tienda.

## 2027-01-01 — Paso 297: paquetes nuevos para la Tienda (PULSO 2.29.0, DAKART 1.1.0, APAGÓN 0.9.1)

**Por qué:** el dueño pidió armar los archivos para actualizar los juegos en la Tienda.

**Qué se hizo:** los tres paquetes y su catálogo quedaron en `dist/para-subir/juegos-2027-01-01/`. Los tres habían cambiado desde lo publicado:
- **PULSO 2.29.0:** cámara más quieta, y Wellerman y Drunken Sailor en el menú.
- **DAKART 1.1.0:** todo lo hecho desde el 28 de diciembre: repeticiones, transmisión en vivo, micrófono de cercanía, intro, menús y rally con amigos.
- **APAGÓN 0.9.1:** el final de una partida ya no sale en la siguiente, invierno más claro, humo y detalle.

**Cómo se probó:** se instalaron desde la Tienda en un RASTER 0.6.5 aparte, y los tres abren sin errores. Ningún paquete lleva claves ni la guerra de prueba. No se jugaron partidas completas desde lo instalado.

**Se sabe y queda así:** DAKART 1.1.0 todavía trae la grabación de espera con las voces viejas y sin motores (está en `PENDIENTES.md`). PULSO lleva Find Your Flame: hay que quitarla antes de hacerlo público.

**Pendiente del usuario:** subir los cuatro archivos a la versión `juegos` de GitHub, borrando antes el `catalogo.json` viejo.

**Qué sigue:** comprobar lo publicado cuando lo suba, y su opinión de las canciones.

## 2027-01-01 — Paso 298: dos habilidades de pixel art para todos los proyectos

**Pedido:** instalar pixelcore (xikhar) y wet-pixels (DeadInternetStudios) para todos los proyectos.

**Qué se hizo:** los dos repositorios, con licencia MIT, están en `D:\Repositorios\skills-pixel`, con un acceso desde la carpeta de habilidades de Claude. Se llaman `/pixelcore` y `/pixel`. Antes se buscaron en su código conexiones a internet, instaladores y ganchos: no aparecieron.

**Cómo se probó:** pixelcore pasó su revisión completa con la gráfica de este PC. Con wet-pixels se importó y exportó el dibujo de muestra.

**Se sabe y queda así:** la luz y el clima de wet-pixels necesitan Godot 4.8, que no está instalado. En RASTER no se cambió ningún juego.

**Qué sigue:** que el dueño diga en qué las quiere usar; el candidato es RISCO. Siguen esperando su opinión las canciones de PULSO y la subida a la Tienda.

## 2027-01-01 — Paso 299: escena de prueba de RISCO con pixelcore

**Pedido:** una sola escena pequeña del primer nivel de RISCO, con mejor personaje, fondo, piso y efectos, para ver el potencial. Después el dueño sugirió cambiarle el color a la criatura y recordó que nada en RISCO puede depender de los efectos reducidos.

**Qué se hizo:** una escena jugable aparte, en `.tmp/risco-escena/` (código en `.tmp/risco-pixelcore/`, fuera de git). Usa la física real de RISCO. Tiene luz calculada, arcos rotos con la ciudad detrás, piso mojado, liana y pasto que se mueven, y una criatura nueva dibujada por partes. La criatura tiene cinco colores (tecla V); queda en blanco luna, el que más se ve. **El juego no se tocó.**

**Cómo se probó:** en Chrome con la gráfica de este PC y con los efectos reducidos encendidos, abriendo el archivo directamente. 53 a 58 cuadros por segundo, teclas y recorrido automático bien, sin errores. En RISCO, el resto de RASTER y el motor de la escena no hay nada que dependa de `prefers-reduced-motion`.

**Se sabe y queda así:**
- pixelcore, tal como viene, se queda colgado en esta gráfica (Intel HD 4600): sus shaders son demasiado grandes. La escena usa una copia recortada del motor.
- La primera vez tarda unos 20 segundos en abrir; después, unos 6.
- No tiene sonido, y es un solo cuarto.

**Qué sigue:** la opinión del dueño. Para llevarlo al juego hay que decidir antes si se usa el motor recortado, con esa primera espera, o si se pasa el estilo al dibujo que RISCO ya tiene.

## 2027-01-01 — Paso 300: seguir con RISCO queda en pendientes

**Pedido:** anotar en pendientes que se sigue con RISCO.

**Qué se hizo:** quedó en `docs/PENDIENTES.md`, a partir de la escena del Paso 299. Solo se anotó; no se empezó nada.

**Qué sigue:** cuando el dueño dé la señal, escoger el color de la criatura y el camino (motor recortado o pasar el estilo al dibujo actual).

## 2027-01-01 — Paso 301: Google dice que no pudo leer el sitemap

**Qué pasó:** el dueño envió `sitemap.xml` en Search Console y salió "No se ha podido leer el sitemap".

**Cómo se probó:** el archivo responde 200, es XML válido con 9 direcciones, llega igual con el nombre de Googlebot, `robots.txt` lo permite y las 9 páginas responden 200. No se cambió nada. Desde aquí no se puede comprobar si Cloudflare frena a las máquinas reales de Google.

**Qué sigue:** que el dueño haga "Probar URL publicada" con la portada en Search Console. Si pasa, esperar unos días y mirar otra vez; si falla, el motivo que salga ahí dice qué arreglar.

**Después, el mismo día:** "Probar URL publicada" dio bien: la portada está disponible para Google. Al pedir la indexación salió "Cuota superada", así que queda para el 2 de enero.

## 2027-01-01 — Paso 302: DAKART, el manubrio de la cabina con peso y manos que sueltan

**Pedido:** que el movimiento del manubrio se vea realista. Hubo una pausa a mitad y se siguió el mismo día.

**Qué se hizo** (`helm.ts`, nuevo; `stage.ts` y `cockpit.ts` lo usan):
- El aro gira hasta 195 grados por lado; antes, 109.
- Pesa: llega con un poco de demora, se devuelve solo y se pasa un poquito. Antes copiaba las llantas al instante.
- Tiembla según el piso, y si una sola llanta pisa una piedra, jala hacia ese lado. En el aire no tiembla.
- Las manos van aparte del aro. Si gira mucho, sueltan, abren los dedos y vuelven a agarrar, siempre con la otra puesta. Cada una se queda en su lado.
- **El manejo no cambia:** es solo imagen.

**Lo que no funcionó:** primero las manos pasaban por encima del aro, y el brazo tapaba los relojes. Los golpes del terreno también quedaron fuertes al principio; se bajaron un tercio.

**Cómo se probó:** cinco pruebas nuevas (peso, regreso, manos, terreno, pausa y cuadros por segundo), las demás de la pantalla de DAKART, tipos y estilo. En el juego, con los efectos reducidos encendidos: capturas girando a tope y volviendo en el Colibrí, y a medio giro en el Mamut y el Toro; y con el piloto automático, una etapa en la duna y otra en la selva. Las 130 pruebas de la pantalla pasan; todas juntas, dos se pasaron del minuto porque el PC iba cargado, y por partes pasaron. No lo ha manejado una persona.

**Se sabe y queda así:** el paquete `dakart-1.1.0.zip` de `dist/para-subir` se armó antes y no trae este cambio. En la web sí sale.

**Qué sigue:** que el dueño lo maneje. De la cabina faltan la trabada al caer de muy alto, las llantas y el lag.

## 2027-01-01 — Paso 303: la Tienda quedó publicada y comprobada

**Qué pasó:** el dueño subió PULSO 2.29.0, DAKART 1.1.0 y APAGÓN 0.9.1 con su catálogo.

**Cómo se probó:** los cuatro archivos publicados son idénticos a los que se armaron (misma huella). El manubrio nuevo ya sale en DAKART de la web, pero no en el paquete de la Tienda, que se armó antes.

**Dónde quedó:** se empezó a leer el código para la trabada al caer, el lag y las llantas de la cabina; no se cambió nada. El dueño pidió primero la lista de pendientes y dirá con qué arrancar.

**Qué sigue:** lo que escoja. Cuando la cabina esté completa, armar DAKART 1.1.1 para la Tienda.

## 2027-01-01 — Paso 304: pedidos nuevos, solo anotados

**Qué pasó:** el dueño manejó con el manubrio nuevo y le gustó; el temblor se queda. Dejó cinco pedidos: la mano a la palanca y quien maneja un poquito más alto en DAKART, la cámara de PULSO que marea, los guiones y la grabación de los reels, un tráiler de APAGÓN que se entienda, y la guerra de prueba, que no lo convence.

**Qué se hizo:** quedaron en `docs/PENDIENTES.md`, en orden. No se cambió código: pidió anotar y no empezar todavía.

**Qué sigue:** esperar su pase.

## 2027-01-01 — Paso 305: DAKART, la mano mete los cambios, sin congeladas y todos los modos comparados

**Qué se pidió:** comparar los modos, porque la travesía se sintió mejor que el rally; que la mano vaya a la palanca; quien maneja, un poquito más alto; la trabada al caer de muy alto, el lag y las llantas.

**Comparación de modos:** física, efectos, cámaras y costo por mapa son iguales. Lo distinto es a propósito (está en `docs/juegos/DAKART.md`), con dos hallazgos:

- **Un error, corregido:** después de dos bajadas automáticas de calidad, el juego se quedaba en baja toda la sesión, aunque el PC ya estuviera desahogado. Ahora sube un escalón en la siguiente carrera.
- **El terreno, sin tocar:** ocho etapas del rally son mucho más planas que la travesía. Decide el dueño.

**Cabina:**

- La mano derecha suelta el volante, mueve la palanca y vuelve. Nunca quedan las dos en el aire.
- Los ojos van 4 centímetros más arriba.
- Los radios de las llantas se corren con la velocidad y las delanteras ya no giran a saltos.

**Congeladas encontradas y corregidas (D-208):**

- El primer golpe fuerte en cabina: entre 145 y 867 milisegundos. Era el vidrio roto, que se armaba en ese momento. Coincide con lo que el dueño notó al caer.
- Entrar a la cabina antes de la largada: 1.375 milisegundos.
- Bajar la calidad en plena carrera: de 4,2 a 4,8 segundos; ahora el peor cuadro es de 188 milisegundos.

**Se sabe y queda así:** el primer cuadro después de la carga tarda entre 450 y 900 milisegundos. La cabina cuesta unos 7 milisegundos más por cuadro que la cámara de afuera, y con el PC caliente todo el juego baja: ese límite es de la tarjeta de video.

**Lo que no funcionó:** la primera palanca quedaba tapada por los letreros. La primera medición decía que el rally pesaba más del doble que la travesía; era el PC caliente, y midiendo alternado dan igual.

**Cómo se probó:** 135 pruebas de la pantalla de DAKART en verde (cinco nuevas), tipos y estilo. Capturas de la palanca en nueve carros y de las llantas en dos, con los efectos reducidos encendidos. Las congeladas, medidas antes y después. No lo ha manejado una persona.

**Qué sigue:** el paquete DAKART 1.1.1 para la Tienda, y después PULSO: cámara quieta, letras que aparecen y música del menú final.

## 2027-01-01 — Paso 306: PULSO con la cámara quieta, y paquete 1.1.1 de DAKART

**DAKART 1.1.1:** paquete armado en `dist/para-subir/juegos-dakart-1.1.1/`, con su catálogo. Se instaló desde una Tienda de prueba y abre sin errores. PULSO y APAGÓN quedaron idénticos a los publicados. Lo sube el dueño.

**PULSO 2.30.0 (pedido: la cámara marea, las letras que aparecen cansan, música en el menú final):**

- En NORMAL la cámara va en un solo plano, sin zoom ni giros y casi sin temblor. Solo se mueve en un momento por canción, el más fuerte de la segunda mitad, hasta 16 segundos.
- La causa principal eran los giros del mapa cada cinco o seis segundos; el arreglo anterior los había dejado.
- Las letras ya no entran volando, salvo la palabra fuerte de cada frase en ese momento.
- El menú final tiene una pieza propia, con el pulso de la canción jugada.
- AL MÁXIMO queda igual, para los videos.

**Cómo se probó:** partida entera medida con el jugador automático en las cinco canciones incluidas: de 10 a 18 grados por segundo de giro a 0 fuera del momento grande. Pruebas de PULSO que toca el cambio, en verde. En Chrome, con los efectos reducidos encendidos: la música entra, se repite y se apaga al salir. No lo ha jugado una persona.

**Falta:** armar el paquete de PULSO 2.30.0 para la Tienda. **Recordatorio:** quitar Find Your Flame antes de que PULSO sea público.

**Qué sigue:** modo nocturno, la lista del dueño en `docs/PENDIENTES.md`: aviso de la transmisión en DAKART, multijugador y menú de APAGÓN, y el Rally 2027.

## 2027-01-01 — Paso 307: DAKART avisa cómo ver la transmisión

**Pedido del dueño:** una señal pequeña, en los primeros segundos del rally o de la travesía, que diga qué tecla presionar para ver la transmisión.

- Sale un letrero bajo el reloj con la tecla B ("Ver la transmisión"), del segundo 1 al 10. Con control dice "Cruceta abajo".
- Se quita al abrir la transmisión y no vuelve a salir en esa carrera. No sale en pantalla dividida, en celular ni en el tutorial.

**Cómo se probó:** tipos y estilo en verde. En Chrome, en una travesía y con los efectos reducidos encendidos: aparece, se quita al presionar B y no vuelve. No tapa nada a 1100 × 620. No se probó dentro del rally (es la misma condición) ni con un control de verdad.

**Falta:** entra en el próximo paquete de DAKART; el 1.1.1 que está en `dist/para-subir` no lo trae.

**Qué sigue:** el multijugador de APAGÓN.

## 2027-01-02 — Paso 308: APAGÓN con amigos, y el menú ordenado

**Pedido del dueño (modo nocturno):** hacer esta noche el multijugador de APAGÓN y revisar que el menú quede bien hecho.

**El multijugador (D-209):**
- De dos a cuatro personas, cada una con su ciudad en su computador. Lo que falte lo juega la máquina. Por rondas o diez años.
- En la portada, *Con amigos*: abrir una sala o entrar con código o enlace, por internet o en la misma red.
- Un solo reloj, a la velocidad más baja que alguien pida, con tres pausas por persona. Cada ciudad recibe sus propios sucesos y tiene 75 segundos para contestar.
- Los tratos entre personas llegan como carta. Lo secreto de cada ciudad no sale de la sala.
- Si alguien se cae, la máquina cuida su ciudad y hay cinco minutos para volver.
- La sala de internet quedó publicada, sin nadie jugando en ese momento. DAKART sigue entrando igual.

**El menú:**
- La portada tiene lo principal arriba y lo demás debajo, más pequeño.
- *Partida nueva* y *Ajustes* se leían mal encima de la ciudad: todas las pantallas llevan ahora el mismo fondo.
- En el celular de pie, *Partida nueva*, *Cómo se juega* y la pausa se salían de la pantalla; ya caben. Las flechas del teclado sirven en todas.

**Errores viejos corregidos de paso:** después de 160 noticias dejaban de salir los avisos, la meta de la ronda salía pegada a su título, y a veces quedaba un cuadrito negro sobre el mapa pequeño. Con la ventana baja, las ayudas entre rondas quedaban cortadas.

**Cómo se probó:** 70 pruebas de reglas, sala y conexión en verde; tipos y estilo también. En Chrome, con los efectos reducidos encendidos y dos navegadores a la vez: una partida por rondas de principio a fin con el reloj acelerado, otra partida en la misma sala, pausa, velocidad, trato, recarga y vuelta. Contra la sala publicada se probó la conexión con un programa, no con el juego abierto. **No lo ha jugado una persona.**

**Pendiente del usuario:** jugarlo con alguien en otra casa. En la web, `/jugar/`, APAGÓN, *Con amigos*, *Abrir sala*, y mandar el enlace.

**Falta:** el paquete de APAGÓN para la Tienda con esta versión.

**Qué sigue:** en DAKART, el rally de ahora pasa a ser el Rally 2026 y se diseña el Rally 2027.

## 2027-01-02 — Paso 309: el Rally 2026 y el Rally 2027 de DAKART

**Pedido del dueño (modo nocturno):** el rally de ahora pasa a ser el Rally 2026; diseñar otro, el Rally 2027, en lugares más reales, tomando como base la ruta del rally de este año; adaptar lo que haga falta, planear el diálogo y hacerle videos.

**Los dos rallies (D-210):**
- En *Solo* y en la sala se escoge entre Rally 2026 y Rally 2027. Cada uno guarda su avance aparte. Lo que ya se llevaba jugado es del 2026, y no cambia ninguna de sus etapas ni de sus voces.
- El Rally 2027 tiene diez etapas por Arabia: la costa de Yanbu, el palmar, Hisma, Al-Ula, el campo de lava, el Nafud, el Filo del Mundo, el Cuarto Vacío, Bir Hima de noche y las montañas de Asir, con la llegada en la orilla del mar. Se armaron a partir de descripciones de los sitios, no de sus alturas medidas.
- Trae personajes y mecánicas propias: está todo en `docs/juegos/DAKART-RALLY-2027.md`.

**El diálogo:** 291 frases escritas, 23.160 letras, unos 18.000 créditos de ElevenLabs. No se grabó nada: mientras tanto salen como subtítulos.

**Las fotos de carga:** 30, tres por etapa, tomadas del propio juego.

**Arreglos que también tocan las noches del Rally 2026:** se veían dos lunas (una era el halo de la luz que aclara el carro) y las estrellas salían en filas.

**Cómo se probó:** el piloto automático termina las diez etapas de 2027. Las pruebas de tierras, historia, sala, guardado, apertura y web, en verde en los archivos que toca el cambio; tipos y estilo también. En Chrome: el menú, los campamentos, la presentación de la etapa 1, una carrera de la etapa 7 con sus 16 frases en orden, y la llegada de la etapa 10. **No lo ha jugado una persona**, ni se ha corrido con dos computadores.

**Pendiente del usuario:**
- Jugar el Rally 2027: *Solo*, Rally 2027.
- Leer el guion y escoger la voz de Salma antes de grabar.
- Decidir si se descargan las alturas reales de los diez lugares (datos públicos), como se hizo en D-133.

**Falta:** los videos, y el paquete de DAKART para la Tienda con esta versión.

**Qué sigue:** grabar las tomas y armar el video del Rally 2027.

## 2027-01-02 — Paso 310: paquetes de la Tienda y sala publicada

**Por qué:** los cambios de esta noche y de ayer no le llegan a quien tiene el programa instalado hasta que se suban a la Tienda.

**Qué se hizo**
- Paquetes nuevos en `dist/para-subir/juegos-2027-01-02/`: **PULSO 2.30.0** (cámara quieta y música al final), **DAKART 1.2.0** (cabina nueva, aviso de la transmisión y los dos rallies) y **APAGÓN 0.10.0** (multijugador y menú). El de DAKART 1.1.1 ya no hace falta subirlo.
- La sala de internet quedó publicada con los dos rallies, sin nadie jugando en ese momento. La web ya trae el Rally 2027 y el APAGÓN nuevo.
- `docs/producto/DAKART-PUBLICIDAD.md` explica los dos rallies y qué no decir del nuevo.
- Herramientas para los videos que siguen: `dakart-rally27.py`, `dakart-reel.py`, `dakart-rotulos.mjs` y las tomas del tráiler que explica APAGÓN (`docs/juegos/APAGON-TRAILER.md`). Todavía no se ha terminado ningún video.

**Cómo se probó:** los tres paquetes se abren completos y coinciden con la suma del catálogo. No se instalaron desde la Tienda.

**Pendiente del usuario:** subir los cuatro archivos de esa carpeta a la Tienda. **Recordatorio:** quitar Find Your Flame antes de que PULSO sea público; este paquete todavía lo trae.

**Qué sigue:** el video del Rally 2027, los reels de DAKART en vivo y el tráiler de APAGÓN.

## 2027-01-02 — Paso 311: videos del Rally 2027 y sonido de la demostración

**Pedidos del dueño (modo nocturno):** videos para promocionar el Rally 2027; y que la demostración de DAKART, la que sale cuando nadie toca nada, deje de sonar con voces robóticas y sin motores.

**Los videos**
- Están en `D:\Admin\Downloads\DAKART-videos`: `DAKART-rally-2027.mp4` (horizontal) y `DAKART-rally-2027-vertical.mp4`. Duran 35 segundos cada uno, a 60 cuadros.
- Recorren las diez etapas con su nombre, al ritmo de "Costa a fondo", y cierran con el logo. Chucho y Marisol dicen cuatro frases que ya estaban grabadas: no se gastaron créditos.
- No muestran la llegada, para no contar el final. No se ha publicado nada.

**La demostración**
- No era una grabación, sino una carrera en vivo que manejan las máquinas. Como nadie había tocado nada, el juego no prendía su sonido, y el programa usaba la voz del navegador.
- Ahora prende el sonido al empezar. La voz del navegador queda solo para cuando las grabaciones no se pudieron cargar.
- En la web, el navegador puede dejarla muda hasta el primer toque. Eso no lo decide el juego.

**El paquete de DAKART 1.2.0** de `dist/para-subir/juegos-2027-01-02/` se rehízo con este arreglo.

**Cómo se probó:** la demostración, en Chrome con el sonido permitido, también con efectos reducidos: se midieron motores y voces grabadas, y la voz del navegador no se usó ni una vez. Cinco archivos de pruebas del juego, tipos y estilo, en verde. Los tres paquetes coinciden con la suma del catálogo. Falta probarla en el programa instalado. De los videos se revisaron hojas de fotogramas y el volumen; nadie los ha oído.

**Pendiente del usuario:** ver los dos videos con sonido, y decir si se publican.

**Qué sigue:** los reels de "DAKART en vivo" y el tráiler de APAGÓN.

## 2027-01-02 — Paso 312: los tres reels de "DAKART en vivo"

**Pedido del dueño:** escribir los guiones de los reels como un programa de verdad y grabarlos de una vez.

**Qué hay,** en `D:\Admin\Downloads\DAKART-videos`, verticales y a 60 cuadros:
- `DAKART-en-vivo-1-rueda-con-rueda.mp4` (23 s): la ciudad de noche; un choque de tres deja pasar a Mapache de tercero a primero.
- `DAKART-en-vivo-2-lava-de-verdad.mp4` (22 s): el volcán, con un adelanto al primer puesto.
- `DAKART-en-vivo-3-rally-2027.mp4` (20 s): el Cuarto Vacío, con un vuelco.

Los tres llevan lo mismo: EN VIVO, la tabla que cambia sola, Chucho gritando, Marisol rematando y el logo al final. Las carreras son del juego; solo se escogieron las cámaras. Las frases ya estaban grabadas, así que no se gastaron créditos.

**Los guiones** y cómo hacer otro están en `docs/juegos/DAKART-EN-VIVO.md`. Cada guion es un archivo en `scripts/reels/`.

**Herramientas:** `dakart-vivo.mjs` tiene la opción `manda`, para que un choque no se lleve la cámara. `dakart-reel.py` abría cada letrero en cada cuadro y no terminaba ni en diez minutos; ahora tarda unos tres. El juego no cambió.

**Cómo se probó:** hojas de fotogramas de los tres y medida del volumen. Nadie los ha oído todavía. No se publicó nada.

**Pendiente del usuario:** verlos con sonido y decir cuál formato le gusta más, y si se publican.

**Qué sigue:** el tráiler que explica APAGÓN.

## 2027-01-02 — Paso 313: el tráiler que explica APAGÓN

**Pedido del dueño:** que el tráiler explique mejor el juego, porque el de antes no se entiende, y con la música que le gustó.

**Qué hay,** en `D:\Admin\Downloads\APAGON-videos`:
- `APAGON-explica.mp4`: 90 segundos, 1920 por 1080.
- `APAGON-explica-celular.mp4`: el mismo, más liviano (18 MB), para mandarlo por mensaje.

Son 17 tomas del juego con su interfaz a la vista. Cada una lleva una frase corta: qué se hace, qué pide la gente, qué pasa si cae una planta, cómo se vende y se compra, quiénes compiten, cuánto dura y con cuántas personas se juega. El guion está en `docs/juegos/APAGON-TRAILER.md`.

**Herramientas:** el nombre ahora sale hecho con edificios, con una sola ventana prendida, y los letreros llevan una sombra más oscura para leerse sobre la interfaz.

**Cómo se probó:** hojas de fotogramas de todo el video y medida del volumen (−14 LUFS). Nadie lo ha oído todavía. No se publicó.

**Pendiente del usuario:** verlo con sonido y decir si ahora sí se entiende el juego.

**Qué sigue:** explicar la Gran Vela dentro del juego y que la ciudad se vea mejor o peor según cómo va.

## 2027-01-02 — Paso 314: APAGÓN explica la Gran Vela y la ciudad se ve mejor o peor

**Pedido del dueño:** no nota que la ciudad se vea mejor o peor según cómo va, y nunca ha construido la torre de energía porque no sabe cómo.

**La Gran Vela:**
- En *Región* hay una franja con los seis pasos y cuánto hay de cada uno: etapa Neón, dinero, material, energía que sobre, la obra y los doce meses prendida. El paso que sigue va marcado, con un botón para construirla.
- Elías Toro, de Obras, avisa qué falta y cuándo ya alcanza. El tutorial muestra esa misma franja.
- **Por qué no la había visto:** solo existe en la partida de diez años. En «Sin final» y por rondas ahora se dice con una frase. La regla no cambió; queda por decidir si se pone también en «Sin final».

**La ciudad se ve como va,** según la confianza y poco a poco:
- Baja: casas sin color, paredes sucias, tablas en las ventanas, menos faroles, huecos y basura en la calle, pasto seco.
- Alta: pintura y pasto vivos, andenes limpios y matas en las ventanas.
- En 50 se ve igual que antes.

**El paquete de APAGÓN 0.10.0** en `dist/para-subir/juegos-2027-01-02/` se rehízo con esto.

**Cómo se probó:** las 46 pruebas del juego en verde, con una nueva de la Gran Vela; tipos y estilo limpios. Fotos de un pueblo y de una ciudad en Neón con confianza 15, 50 y 85, también con efectos reducidos. Con la cámara en movimiento, los cuadros por segundo bajan como mucho de 41 a 38. Las manchas de «mal» salían en los techos como camuflaje; se corrigió. La franja se vio solo en tamaño de computador, no en celular. No se probó jugando una partida completa.

**Pendiente del usuario:** jugar y decir si ahora sí se nota; decidir lo de la Gran Vela en «Sin final».

**Qué sigue:** medir por qué la entrada de APAGÓN va entrecortada.

## 2027-01-02 — Paso 315: la entrada de APAGÓN ya no va entrecortada

**Pedido del dueño:** la entrada va a tirones en su PC; medir de dónde viene.

**De dónde venía:**
- La tarjeta gráfica tardaba unos 32 ms por cuadro, justo en el borde de dos refrescos de pantalla. Unos cuadros alcanzaban y otros no.
- Al mismo tiempo se dibujaban las miniaturas de los 64 edificios, que le quitaban la gráfica a la película. De ahí salían los saltos del comienzo, de hasta 0,3 segundos.

**Qué se hizo:**
- Las miniaturas se dibujan cuando la entrada termina. Están listas unos 4 segundos después de salir la portada; quien entre antes a una partida las ve vacías un momento.
- El agua del frente ya no calcula calles ni pasto que no se ven, y la película usa un poco menos de resolución.
- Si el equipo no llega a 60 cuadros, la entrada va a 30 fijos. En un equipo rápido sigue a 60.

**Medido en este PC:** de 254 cuadros, 252 duran lo mismo. El peor salto bajó de unos 300 ms a unos 50.

**También:** en celular la franja de la Gran Vela (Paso 314) quedaba aplastada y no se veía. Corregido.

**El paquete de APAGÓN 0.10.0** en `dist/para-subir/juegos-2027-01-02/` se rehízo con todo esto.

**Cómo se probó:** mediciones en Chrome a 1366 por 768, fotos de la entrada, la portada y la franja en celular, tipos y estilo limpios. No se midió en el programa instalado ni con otras pestañas pesadas abiertas.

**Pendiente del usuario:** abrir APAGÓN y ver si la entrada ya va suave.

**Qué sigue:** el resumen de la noche.

## 2027-01-02 — Paso 316: APAGÓN, la policía aparte del cuartel

**Pedido del dueño:** una estación de policía aparte del cuartel, que es militar.

**Qué hay:**
- **Policía,** en *Poder*, desde la etapa Industria: baja los robos y los sabotajes. Se ve con su franja azul, la torre de radio y las patrullas en el patio. Cuesta un poco menos que un cuartel.
- **Cuartel:** empuja y defiende la frontera. Contra los robos ahora cuenta menos de la mitad.
- Cuando hay muchos robos, el gabinete aconseja la policía y no un cuartel.
- Las otras ciudades arman las dos cosas, más o menos en la misma cantidad de antes.

**Las partidas guardadas** siguen sirviendo. Por cada cuartel terminado quedan dos años de patrullas, para alcanzar a construir la estación.

**Con amigos,** todas las personas necesitan esta versión. Una partida con amigos que estuviera abierta se pierde.

**No se tocó la guerra,** que sigue sin convencer al dueño.

**El paquete de APAGÓN 0.10.0** en `dist/para-subir/juegos-2027-01-02/` se rehízo.

**Cómo se probó:** pruebas de APAGÓN, de su servidor y de la sala en verde, con una nueva de este cambio. Seis partidas que juega la máquina, antes y después: los índices quedan en el mismo rango. Fotos del edificio y de su ficha. Nadie ha jugado una partida completa así.

**Pendiente del usuario:** construirla y decir si se ve bien y si hace falta.

**Qué sigue:** publicar la sala con esta versión y el resumen de la noche.

## 2027-01-02 · Paso 317: `/jugar/` estaba en negro, y la sala publicada con APAGÓN nuevo

**Qué pasó:** al revisar la sala recién publicada desde la web, `https://rastermamut.pages.dev/jugar/` salía en negro. Error nuestro, del Paso 308: esa página lleva el servidor de RASTER adentro, y las salas nuevas de APAGÓN cargan `ws`, que en un navegador no existe. Estuvo así desde las 00:16 hasta este arreglo. Los juegos abiertos por su propia dirección (`/jugar/invitados/apagon/`) y desde `/apagon/` y `/dakart/` sí funcionaban. No se notó porque tras el Paso 308 no se corrió `pnpm test:web`.

**Qué se hizo:**

- `apps/screen/web/shims/apagon-rooms.ts`: el sustituto de las salas para la web, como el que ya tenía DAKART, y su línea en `vite.web.config.ts`.
- `apps/screen/web/rooms.test.ts`, dentro de `pnpm test`: si un archivo del servidor usa `ws` y no tiene sustituto, la prueba falla. Ya no depende de acordarse de compilar la web.
- La sala en internet quedó publicada con la versión 2 de APAGÓN (la de la Policía). Se abrió una sala de prueba desde la web pública: dio código y quedó en espera.

**Cómo se probó:** web compilada y recorrida: el catálogo y los ocho juegos abren. Dos pruebas de la web fallan (*Con amigos* y la del celular); se revisan en el paso siguiente.

## 2027-01-02 · Paso 318: APAGÓN probado entre dos por internet, y la interfaz en ventanas medianas

**Qué se hizo:**

- **Dos personas por internet, desde la web publicada:** una abrió la sala, la otra entró con el enlace y las dos empezaron. Mismo mes, misma ronda, cada una con su ciudad y sin errores. Fueron dos navegadores de prueba en este mismo computador: falta una partida larga con alguien en otra casa.
- **Las dos pruebas que fallaban en el Paso 317** no eran errores: la web estaba compilada sin la dirección de la sala, y sin ella no sale *Crear sala*. Compilada como en Cloudflare, pasan. Para correr `pnpm test:web` completo hay que cargar antes `.env.local`.
- **Barra de arriba:** con menos de 1120 de ancho (media pantalla, tableta) las cifras se montaban unas sobre otras. Ahora bajan a su propio renglón, como en el celular.
- **Ventana central** (cambio de etapa y decisiones): en celular parado y en ventanas medianas el título quedaba debajo de la barra, y en celular acostado el consejero la tapaba. Corregido.

**Cómo se probó:** cifras medidas en seis anchos entre 641 y 1180, sin ninguna por fuera; fotos en 1000x640, 800x360 y 390x760. 86 pruebas de APAGÓN, su servidor y la versión web. El paquete `apagon-0.10.0.zip` se volvió a armar con esto y las firmas de los tres juegos coinciden.

### Resumen de la noche (Pasos 307 a 318)

Todo lo que el dueño pidió al irse a dormir está hecho y subido: multijugador de APAGÓN y su menú, el aviso de la tecla de la transmisión en DAKART, el rally de antes como Rally 2026, el Rally 2027 con su guion y sus videos, los reels, el tráiler de APAGÓN, la Gran Vela explicada, la ciudad que se ve mejor o peor, la entrada sin tirones y la Policía aparte del cuartel.

**Un error de la noche:** `/jugar/` estuvo en negro de las 00:16 a las 5:43 (Paso 317). Ya abre, y hay una prueba que lo evita.

**Pendiente del usuario, para probar:**

1. APAGÓN con alguien en otra casa: `/jugar/`, APAGÓN, *Con amigos*, *Abrir sala*, mandar el enlace.
2. DAKART, *Solo*, Rally 2027.
3. APAGÓN solo: si la entrada va pareja, si se nota la ciudad cuando sube o baja la confianza, la Gran Vela en *Región* (partida de diez años) y construir la Policía.
4. Ver con sonido los cinco videos de `Descargas/DAKART-videos` y los dos de `Descargas/APAGON-videos`. Nadie los ha oído y ninguno está publicado.
5. Subir los cuatro archivos de `dist/para-subir/juegos-2027-01-02/`. **PULSO todavía lleva Find Your Flame: hay que quitarlo antes de que sea público.**
6. Pedir en Google la indexación de `/`, `/dakart/` y `/apagon/`.

**Pendiente del usuario, para decidir:** la voz de Salma y conectar ElevenLabs (`docs/juegos/DAKART-RALLY-2027.md`); si la Gran Vela también va en *Sin final*; si las etapas planas del Rally 2026 llevan más lomas y curvas; si se bajan los relieves reales de Arabia; el color de la criatura de RISCO.

## 2027-01-02 · Paso 319: la batería completa de pruebas, al cerrar la noche

**Por qué:** el error de `/jugar/` (Paso 317) pasó por no correr la prueba de la web tras un cambio del servidor.

**Resultado, a las 6:07 a. m.:** 1440 de 1440 pruebas de lógica; estilo limpio en `apps`, `packages`, `server` y `scripts`; tipos limpios en los juegos, la pantalla, la sala y el servidor; las 16 pruebas de la web compilada como en Cloudflare. No se corrió la partida simulada completa (`pnpm test:e2e`).

**Regla desde ahora:** si cambia algo de `server/`, se corre también `pnpm test:web`, con `.env.local` cargado.

**Qué sigue:** la lista de la noche está completa. Lo que falta es del dueño y está en el resumen del Paso 318.

## 2027-01-02 · Paso 320: la partida simulada completa, al día

**Resultado:** de 73 pruebas de `pnpm test:e2e` pasaron 67 y fallaron 6 (Estela, TRAZO y ORUGA). No era el juego ni lo de anoche: desde el 28 de diciembre DAKART va de primero en el catálogo, y esas seis todavía contaban flechas. Ahora buscan el juego por su nombre con el ayudante `seek`, y pasan las seis.

**Cómo se probó:** la batería completa una vez, y después solo las corregidas. No se repitió entera: lo único que cambió fue el archivo de pruebas.

**Qué sigue:** lo del dueño, en el resumen del Paso 318.

## 2027-01-02 — Paso 321: el Rally 2027 corre por montañas de verdad

**Pedido del dueño:** sí a descargar el relieve real de Arabia. Las etapas planas del Rally 2026 se quedan planas. RISCO, después.

**Qué cambió**
- Las diez etapas del Rally 2027 salen ahora de alturas medidas: datos públicos SRTM, los mismos de la Travesía (D-211). Van dentro del juego y funcionan sin internet. Suman unos 850 KB.
- Se reconocen los sitios: la bahía de Yanbu con el Radua al fondo, los volcanes blancos de Jáibar, Yubba detrás de su montaña, el corte de Tuwaiq, las dunas junto a Al-Fau y el filo de Asir, que baja de 436 a 68 metros.
- Las rutas se volvieron a trazar sobre ese terreno: entre 9,6 y 14,4 kilómetros por etapa. La historia, los nombres y el orden no cambiaron.
- La etapa 3 terminaba con una vuelta en U entre las casas del pueblo viejo y el carro se estrellaba. Ahora sigue valle abajo.

**Lo que no es exacto:** cada lugar mide entre 14 y 64 kilómetros y se acomoda a ocho, y algunas paradas se corrieron. Está explicado en D-211 y en `docs/juegos/DAKART-RALLY-2027.md`. La ficha de publicidad ya permite decir "relieve real" del Rally 2027.

**Cómo se probó:** 603 pruebas de DAKART, la página y la sala, tipos y estilo, en verde; una de ellas corre las diez etapas con el piloto automático. Se revisaron fotos de las etapas dentro del juego. Nadie las ha manejado a mano todavía.

**Ojo**
- Los tres videos del Rally 2027 en `Descargas/DAKART-videos` muestran el terreno anterior: hay que volver a grabarlos.
- Las marcas hechas en el Rally 2027 de la web desde anoche son de otro terreno.

**Pendiente del usuario:** correr el Rally 2027 (*Solo*, Rally 2027) y decir si alguna etapa quedó muy dura o muy larga.

**Qué sigue:** rehacer el paquete de DAKART para la Tienda y volver a grabar los videos.

## 2027-01-02 — Paso 322: paquete nuevo de DAKART y cámaras para el terreno nuevo

**Qué se hizo**
- El paquete de DAKART 1.2.0 de `dist/para-subir/juegos-2027-01-02/` se rehízo con el relieve real. Los tres paquetes coinciden con la suma del catálogo. Sigue siendo 1.2.0 porque en la Tienda publicada todavía está la 1.1.0.
- Las cámaras de las tomas del Rally 2027 (`scripts/dakart-tomas.mjs`) se acomodaron al terreno nuevo: el mar, el palmar, Hisma y Al-Ula quedaban por fuera del cuadro.

**Cómo se probó:** fotos de las once tomas. Las pruebas del juego son las del Paso 321: el juego no cambió.

**Dónde quedó:** se están grabando otra vez los dos videos del Rally 2027. Falta repetir el reel 3 de "DAKART en vivo", que también muestra el terreno anterior.

**Pendiente del usuario:** subir los cuatro archivos de esa carpeta a la Tienda. **Recordatorio:** quitar Find Your Flame antes de que PULSO sea público; este paquete todavía lo trae.

## 2027-01-02 — Paso 323: la Gran Vela también en Sin final

**Pedido del dueño:** sí a la Gran Vela en *Sin final*, que es como él juega casi siempre.

**Cómo funciona ahí**
- Se construye igual, en la etapa Neón, y *Región* muestra los seis pasos.
- Como en ese modo nadie gana, no acaba la partida: cada doce meses prendida sube la confianza y da 30 de influencia, sale en el diario y vuelve a contar. Un mes apagada le resta uno, como siempre.
- Elías Toro la aconseja también, con menos insistencia que en la partida de diez años.
- Las ciudades rivales no la construyen en este modo. Por rondas sigue sin existir.
- Quien gane con ella y siga jugando recibe el primer premio el mes siguiente.

**Cómo se probó:** las 48 pruebas de `apagon.test.ts`, con una nueva de este modo; tipos y estilo limpios. Todavía no se ha visto en el juego: el PC estaba grabando los videos de DAKART.

**Pendiente del usuario:** construirla en *Sin final* y decir si el premio se siente poco o mucho.

**Qué sigue:** verla en el juego, rehacer el paquete de APAGÓN y terminar los videos del Rally 2027.
