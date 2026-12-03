---
description: Corre todas las comprobaciones de RASTER y reporta con evidencia
---

Corre y reporta en una tabla (comprobación · resultado · evidencia · qué arreglaste):

1. `pnpm lint` (tipos y estilo) sin errores.
2. `pnpm test` (lógica) en verde: anota cuántas pruebas.
3. Levanta `pnpm dev` en segundo plano (si no está corriendo) y corre `pnpm test:e2e`: anota cuántas pasan y la línea de latencia (`latencia toque→pantalla: …`). Meta: p95 < 100 ms.
4. Prueba larga corta: `SOAK_MINUTES=5 pnpm test:soak` debe decir **PASÓ**; anota memoria y mayor espera entre fotos.
5. Capturas de lo que cambió (pantalla a 1920×1080, celular a 390×844 y 844×390), guardadas en `.tmp/shots/`. Míralas: nada cortado, nada encimado, el QR limpio.
6. Reglas de CLAUDE.md y DISENO.md: fondo negro, colores de `docs/marca/tokens.css`, tamaños mínimos en la pantalla, botones ≥ 96 px en el control, todo funciona sin internet (nada nuevo que cargue de afuera en `apps/`).
7. Lo que pide la etapa actual en `docs/ROADMAP.md`: marca cada punto como hecho, falta, o **pendiente de prueba del usuario** (proyector, celulares reales, 4 horas…) con los pasos exactos.

Si algo falla, arréglalo y vuelve a correr todo. No digas "listo" con algo en rojo. Al final, escribe la entrada de la bitácora.

Ojo con el control de red del usuario: no escribas en la terminal textos que lo disparen (descargas HTTP que no sean a localhost, rutas de claves). Los textos largos van por el editor de archivos.

$ARGUMENTS
