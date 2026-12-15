# Modo nocturno

Instrucciones del dueño para trabajar de corrido mientras él no está (2026-12-13, 22:00). Cada alarma vuelve a este documento.

## Reglas

- **Seguir de corrido, sin pedirle nada.** Si algo necesita al dueño (probar con proyector, con celulares reales, decidir algo de dinero o publicar), se anota como **pendiente del usuario** en la bitácora con pasos exactos y se pasa a lo siguiente.
- **Adelantar lo más que se pueda.** Commits pequeños en español, `git push origin main` después de cada uno, entrada en `docs/BITACORA.md` por cada tarea.
- **Cuidar el PC.** No tiene tarjeta de video: todo se dibuja con el procesador.
  - En cada alarma, correr `node scripts/salud-pc.mjs`. Si dice ALERTA, primero bajar la carga: cerrar navegadores de pruebas colgados, no abrir más de un Playwright a la vez, apagar `pnpm dev` si no se está usando.
  - Para apagar un servidor de prueba (`scripts/dev-e2e.mjs`), matar su árbol no alcanza: el `pnpm -r --parallel ... run dev` de adentro queda vivo, con los puertos 3001, 5173 y 5174.
    - Buscarlo con `Get-CimInstance Win32_Process` (línea de comando `*--parallel*run dev*`).
    - Confirmar por la hora de creación que es el de uno, no un `pnpm dev` del dueño.
    - Matarlo con `taskkill /T /F`.
  - Un solo navegador de pruebas a la vez. Las pruebas largas (e2e completas, prueba larga) de a una.
  - Nada en el disco C: temporales en `.tmp/` del repo.
- **Red:** se comprobó el 2026-12-13 que un `curl` a un sitio externo no pide permiso (el aviso de red ya no está activo). Igual, nada de credenciales en comandos ni en commits.
- **Las reglas de siempre** siguen: CLAUDE.md, marca solo de `docs/marca/tokens.css`, sin emojis, todo en español, el servidor manda.

## Alarmas

Desde el 2026-12-14 los tokens se renuevan a las 21:10 (y después cada 5 horas). Las alarmas están guardadas en `.claude/scheduled_tasks.json` (sobreviven a reinicios):

- Noche del 14 al 15 de diciembre: 21:11, 21:16, 21:21 → 2:11, 2:16, 2:21 → 7:11, 7:16, 7:21.
- Respaldo (pedido del dueño, 21:17): 22:41, 0:11, 3:41, 5:11 y 8:41.
- **9:13: revisión final** antes de que llegue el dueño (hacia las 10:00 o 10:30): batería completa, documentos al día, commit y push, y el resumen para él en la bitácora.
- Latido entre sesiones: cada 30 minutos (a las :17 y :47), por si acaso.
- Latido de 10 minutos (a las :03, :13, :23...), pedido del dueño el 2026-12-14 a las 22:35 antes de dormir: si hay algo en curso se sigue con eso; si no, lo siguiente de PENDIENTES, sin pausar entre tareas.

Una alarma solo entra cuando Claude Code está quieto. Si llega mientras se trabaja, espera; si no hay tokens, la siguiente lo vuelve a intentar.

**Qué hacer al sonar una alarma:**
1. `node scripts/salud-pc.mjs` (y bajar la carga si hay ALERTA).
2. Mirar la última entrada de `docs/BITACORA.md` y `git log --oneline -5`.
3. Seguir con lo siguiente de la lista de abajo, donde quedó.

## Lista de trabajo (en este orden)

**Desde el 2026-12-14, 7:00 (el dueño salió y pidió alarmas):** la lista que manda es la sección **"Pedidos al vuelo" de `docs/PENDIENTES.md`**, de arriba abajo, saltando los `[hecho]`. Lo de abajo ya está hecho casi todo y queda como referencia.

1. **Parte 2 del plan (calma visual)**, en `docs/PLAN-MAPEO.md`, desde el paso 4:
   - capturas del "antes" a `docs/diseno/antes-despues/` (pocas, en JPG; `node scripts/capturas.mjs <carpeta> --tamaños 1366x768 --jpg`);
   - fondo casi negro fuera de los juegos (token nuevo + decisión);
   - muro LED más tenue y lento;
   - un acento a la vez (70/20/10);
   - respirar (movimiento más lento);
   - script de presupuesto de brillo;
   - script de destellos (WCAG 2.3.1, no más de 3 por segundo) y bajar el destello blanco de RISCO si falla;
   - el control del celular más calmado (y la entrada con el celular acostado sin scroll);
   - "Reglas de calma" en `docs/DISENO.md` con capturas del después.
2. **RISCO, con libertad.** El dueño pide basarse en el **tipo de fluidez y de detalle de Rain World**: animación procedural fluida (cuerpo que se estira, cuelga, trepa con peso), fondos de varias capas con mucha profundidad y atmósfera (niebla, lluvia, luz que cambia, estructuras en ruinas al fondo), todo con mucho detalle. **Ojo:** es inspiración en la fluidez y la atmósfera, no una copia: personajes, nombres, arte y niveles son propios de RASTER. Ver `docs/juegos/RISCO.md` y actualizarlo con lo que cambie.
3. **Paridad de juegos:** `docs/juegos/PARIDAD.md` con lo que todo juego debe tener (mando, pausa, salir al catálogo, sonido sí o no, controles del celular, ayuda de controles…) y qué le falta a cada uno (Estela, TRAZO, PULSO, RISCO, Salto); arreglarlo en los juegos.
4. **Teclado en pantalla para el mando:** para escribir con la cruz y A/B en cualquier campo de texto de RASTER y de los juegos.
5. **Convertidor de YouTube en PULSO** (decidido por el dueño el 2026-12-13): buscar la canción y bajar el MP3 dentro de PULSO. Aparte y fácil de apagar: **se quita cuando RASTER se empiece a cobrar** y se usa un catálogo propio. PULSO vive en la rama `raster` de `feps345/ballmusic`.
6. **Etapa 8** (lo que falta: importar modelos glTF para el mapping 3D) y **Etapa 9** (cámara USB; escaneo inteligente después de revisar licencias y peso).
7. Lo demás del plan general (pausa y sonido de RISCO, modo online, modo liviano al final).
8. **Al final de todo: compilar la versión 0.5.0** (pedido del dueño, 2026-12-13): el APK del celular firmado con la clave de `.env.local` (cargarla con `set -a; . ./.env.local; set +a`; nunca usar `-Pandroid.injected.*` y revisar que el manifiesto no tenga `testOnly`) y el instalador `.exe`. Es 0.5 y no 1.0 porque faltan las pruebas del dueño. **Compilar, no publicar:** la release de GitHub necesita su sí.
- La pantalla tiene que funcionar también en resoluciones altas (2K, 4K y ultra ancha); `scripts/capturas.mjs` ya las revisa.

## Al volver el dueño

Decirle en pocas líneas dónde quedó todo, qué se subió y qué tiene que probar él (con pasos exactos), y recordarle el "Sync fork" de GitHub.
