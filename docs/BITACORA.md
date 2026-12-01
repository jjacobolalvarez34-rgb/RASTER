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
