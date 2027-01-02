# RASTER — Decisiones

Registro de decisiones importantes de arquitectura y diseño. Una por entrada, la más nueva al final. Nunca se borran: si una decisión cambia, se agrega una nueva que diga cuál reemplaza.

## Plantilla

```
## D-00X — Título
**Fecha:** AAAA-MM-DD
**Decisión:** ...
**Por qué:** ...
**Alternativas que se descartaron:** ...
```

---

## D-001 — Todo es web
**Fecha:** 2026-12-01
**Decisión:** pantalla, control y servidor en TypeScript con tecnologías web (Vite, PixiJS, Node, Socket.IO).
**Por qué:** el control tiene que abrir en cualquier celular sin instalar nada; la pantalla corre en cualquier computador con navegador; y el mismo código se puede empaquetar después como consola (mini PC en modo kiosco) o app Android.
**Alternativas que se descartaron:** Unity (más pesado para el control en celular y para iterar rápido al inicio; se puede reconsiderar para juegos más complejos).

## D-002 — El servidor manda
**Fecha:** 2026-12-01
**Decisión:** la lógica del juego corre en el servidor; los celulares solo mandan intenciones y la pantalla solo dibuja.
**Por qué:** evita trampas, mantiene a todos sincronizados y permite probar la lógica sin pantalla.
**Alternativas que se descartaron:** que la pantalla calcule el juego (más simple al inicio, pero mezcla dibujo y lógica).

## D-003 — Red local, sin internet
**Fecha:** 2026-12-01
**Decisión:** el servidor corre en el mismo computador que proyecta; los celulares se conectan por la red local.
**Por qué:** el wifi o el internet de un bar no es confiable, y la latencia en red local es mucho menor.
**Alternativas que se descartaron:** servidor en la nube.

## D-004 — Una sola capa de salida para el mapping
**Fecha:** 2026-12-01
**Decisión:** todo el contenido (juegos y visuales) se dibuja sin saber cómo está el proyector, y una capa de salida aplica la deformación: un plano (3a), varios planos con máscaras (3b), malla curva (3c) o 3D con modelo y matriz de proyección (7).
**Por qué:** así cualquier juego o visual funciona en cualquier superficie sin reescribirlo, y se puede avanzar de nivel sin tocar el contenido.
**Alternativas que se descartaron:** que cada juego maneje su propia deformación.

## D-005 — Primer juego: Estela
**Fecha:** 2026-12-01
**Decisión:** el primer juego es Estela (líneas de luz que dejan rastro, dos botones). Diseño en `docs/juegos/ESTELA.md`.
**Por qué:** se entiende en 5 segundos, se ve muy bien proyectado sobre negro (es la estética de RASTER), funciona de 2 a 6 mesas y es razonable de programar para una demo.
**Alternativas que se descartaron:** juegos con más controles o con texto (más difíciles en un bar).

## D-006 — Desarrollar sin proyector
**Fecha:** 2026-12-01
**Decisión:** todavía no hay proyector. Las etapas 0, 1, 2 y 4 se desarrollan en un monitor o un televisor. Se agregan dos herramientas de vista previa: un **simulador de proyección** en la pantalla (Etapa 1) y la **calibración sobre una foto** (Etapa 3). Las pruebas de cierre de la Etapa 3 y el piloto (Etapa 5) sí requieren un proyector real.
**Por qué:** lo que más falla al proyectar (textos que no se leen, colores de equipo que se confunden, negros que no son negros) se puede revisar desde el principio sin proyector; y la calibración se puede construir con una foto, dejando solo la verificación final para el equipo real.
**Alternativas que se descartaron:** comprar proyector antes de empezar (no hace falta hasta la Etapa 3); esperar a tener proyector para pensar en legibilidad (se descubrirían los problemas tarde).

## D-007 — Herramientas de la Etapa 0
**Fecha:** 2026-12-01
**Decisión:** monorepo con pnpm workspaces. TypeScript 6.0 estricto (fijado en `~6.0` porque typescript-eslint aún no soporta TypeScript 7). Vite 8 para pantalla y control, PixiJS 8 en la pantalla, Socket.IO 4 (solo websocket, sin long-polling) en servidor y clientes, `uqr` para el QR (sin dependencias, genera SVG), tsx para correr el servidor en TypeScript, Vitest para la lógica, Playwright para las pruebas de punta a punta usando el **Chrome instalado** (no descarga navegadores) y ESLint con typescript-eslint.
**Por qué:** todo liviano y web (D-001). Solo websocket baja la latencia. `uqr` evita una dependencia más pesada para algo simple. Usar el Chrome instalado ahorra ~150 MB de descargas.
**Alternativas que se descartaron:** `qrcode` (más pesado), Playwright con sus propios navegadores, un framework en el control (no hace falta para unos botones).
**Notas:** las fuentes de pantalla y control salen de `docs/marca/tokens.css` (que carga `docs/marca/fuentes/`), sin copias. Los temporales de Playwright van a `.tmp/` y tsx corre sin caché, para no escribir en el disco C. Vite carga su configuración con `--configLoader runner` porque importa los puertos de `packages/shared` (TypeScript); ese modo queda obsoleto en Vite 9: cuando se use Node ≥ 22.18 se puede cambiar a `native`.

## D-008 — Bucle a paso fijo y foto inmediata al recibir una intención
**Fecha:** 2026-12-01
**Decisión:** el bucle del servidor avanza en pasos exactos de 1/60 s con acumulador (hace los pasos que tocan cada vez que despierta, máximo 10 de golpe). Además, cuando llega una intención, el servidor manda la foto a la pantalla en ese mismo momento. La pantalla anticipa el movimiento entre fotos con la velocidad de cada jugador (máx. 100 ms).
**Por qué:** medido en este Windows, `setInterval` pedido a 16,7 ms despierta en promedio cada 36 ms (~28 por segundo), con p95 de 83 ms y picos de 256 ms. Con el bucle simple, la latencia toque→pantalla medida fue mediana 10 ms / p95 35 ms; con este cambio, mediana 1 ms / p95 3–5 ms (mismo computador). Y el paso fijo deja la simulación determinista, que Estela necesita para los choques.
**Alternativas que se descartaron:** esperar al próximo tick para mandar la foto (agrega hasta un tick de retraso); un temporizador que gira en espera activa para ser puntual (gasta CPU); interpolar en la pantalla entre dos fotos (agrega retraso).

## D-009 — Cómo se recupera un jugador
**Fecha:** 2026-12-01
**Decisión:** el control guarda su `playerId` en `sessionStorage` (la pestaña) y en `localStorage` (el celular). Al entrar manda el id y si viene de la misma pestaña (`sameTab`). Misma pestaña: siempre recupera el jugador (recarga, reconexión) y reemplaza la conexión vieja. Otra pestaña: solo lo recupera si ese jugador está desconectado; si sigue conectado, entra como jugador nuevo.
**Por qué:** la prueba de cierre de la Etapa 0 usa "4 celulares o 4 pestañas". Con solo `localStorage`, 4 pestañas del mismo navegador serían el mismo jugador. Con solo `sessionStorage`, un celular que cierra la pestaña y vuelve a escanear perdería su jugador.
**Alternativas que se descartaron:** solo `localStorage`; solo `sessionStorage`; pedir un PIN o registro (contra "entrar en menos de 10 segundos").

## D-010 — La app de RASTER ONE es nativa
**Fecha:** 2026-12-01
**Decisión:** la app para proyectores y televisores con Android (Etapa 6, opción B) será **nativa**, no Capacitor ni otro envoltorio de la web. Ajusta D-001: pantalla, control y servidor siguen siendo web; el control en los celulares sigue siendo web por QR.
**Por qué:** decisión del dueño del producto (2026-12-01).
**Pendiente antes de la Etapa 6:** definir si la app nativa trae su propio servidor y dibujo (y cómo reutiliza la lógica de los juegos, hoy en TypeScript) o si se conecta a un servidor RASTER en la red. La lógica de juegos pura y determinista (`packages/games`) y el protocolo (`packages/shared/protocol.ts`) son la referencia para cualquier versión nativa.
**Alternativas que se descartaron:** Capacitor o envoltorios web para la app.

## D-011 — Los artes los pueden diseñar otros
**Fecha:** 2026-12-01
**Decisión:** las escenas de RASTER VISUAL se construyen como **datos** (plantilla de efecto + recursos + parámetros), no como código suelto por escena. Se agrega la Etapa 8, RASTER Estudio, para que bares, marcas y artistas diseñen y suban sus propias artes sin programar.
**Por qué:** las personas deben poder diseñar sus artes para usarlas; si las escenas se hacen como datos desde la Etapa 4, el Estudio luego es solo un editor encima, sin reescribir nada.
**Alternativas que se descartaron:** escenas programadas una por una (cada arte nuevo necesitaría un programador).

## D-012 — Cerrar la Etapa 1 con pendientes
**Fecha:** 2026-12-02
**Decisión:** la Etapa 1 se cierra con Estela básica jugable, sin poderes, modos, sonidos ni simulador de proyección, y sin la prueba con amigos. Esos puntos quedan como pendientes de Estela en el ROADMAP. Se pasa a la Etapa 2.
**Por qué:** decisión del dueño del producto: el juego básico ya funciona y prefiere avanzar en lo que hace falta para llevar RASTER a un bar.
**Alternativas que se descartaron:** terminar todos los puntos de la Etapa 1 antes de seguir.

## D-013 — Panel del operador y la intro que siempre se reproduce
**Fecha:** 2026-12-02
**Decisión:**
- El panel del operador vive en `apps/controller/operador/` y se sirve en el mismo puerto que el control (`:5174/operador/`), en vez de una app aparte en otro puerto.
- Se entra con una clave de 6 caracteres que el servidor genera, guarda en `.raster/operator-key` (ignorado por git) y muestra en su consola con un QR. Se puede fijar con `RASTER_OPERATOR_KEY`. No se muestra en la pantalla proyectada.
- La intro del logo se reproduce siempre al entrar (pantalla, control y panel), aunque el sistema pida "reducir movimiento" o esté en ahorro de batería: el SVG de la intro se usa sin su regla `prefers-reduced-motion`, como imagen aislada (blob). Igual con el logo "glitch". Paquete `packages/brand`. En pruebas automáticas (`navigator.webdriver`) se salta.
**Por qué:** otro puerto obligaba a tocar el firewall de Windows otra vez; una clave evita que cualquiera en el wifi del bar controle RASTER; la intro es parte de la marca y el dueño pidió que se vea siempre.
**Alternativas que se descartaron:** `apps/operator` en el puerto 5175; PIN visible en la pantalla proyectada (lo vería todo el bar); respetar "reducir movimiento" en la intro.
**Pendiente:** en RASTER ONE (sin consola visible) habrá que mostrar la clave de otra forma.

## D-014 — Torneo por llaves
**Fecha:** 2026-12-02
**Decisión:** el torneo es de eliminación directa 1 contra 1, con las mesas conectadas al armarlo (mínimo 3, por sorteo). Si no son potencia de 2, algunas pasan directo (nunca dos pases en la misma llave). Cada llave es una partida de Estela entre esas dos mesas, al mejor de 3; la final, al mejor de 5. El operador arma el torneo, juega cada llave, puede dar una llave por ganada si una mesa no está, y cancelarlo. Si se corta una llave a mitad, no cuenta. Entre llaves la pantalla muestra el cuadro; al terminar una llave vuelve sola al cuadro a los 6 s. Los resultados también suman a la tabla de la noche.
**Por qué:** es lo más fácil de entender en un bar ("ganas y pasas"), cabe en una noche con hasta 8 mesas y no necesita que todas jueguen a la vez.
**Alternativas que se descartaron:** todos contra todos (demasiadas partidas); llaves con varias mesas por partida (difícil de seguir en la pared).

## D-015 — Estética retro-moderna
**Fecha:** 2026-12-03
**Decisión:** la interfaz (pantalla, control, panel y landing) toma un lenguaje retro de arcade y monitor viejo, moderno en su orden: líneas de barrido (CRT), texto con los tres canales RGB desplazados y glitch ocasional, marcos de esquina tipo HUD, fondo de muro de LED con tramado y barrido raster (ver abajo), cartel corrido, botones de arcade con sombra dura que se hunden. Los efectos viven en `packages/brand/retro.css`. Las tipografías y colores siguen siendo los de la marca (Unbounded + IBM Plex Mono, tokens.css): lo retro llega por efectos, no por fuentes nuevas.
**Por qué:** el dueño pidió una interfaz más animada, menos vacía y retro sin perder lo moderno. La skill ui-ux-pro-max sugirió "Pixel Art" con fuentes pixeladas; se tomó su espíritu sin romper la regla "la marca no se inventa".
**Reglas:** el QR queda siempre por encima de las líneas de monitor (debe escanearse); en partida el fondo animado casi se apaga (la atención va al juego); en los celulares los adornos respetan "reducir movimiento"; la pantalla proyectada no (espacio público, la animación es parte del espectáculo) y la intro del logo se ve siempre (D-013).
**Alternativas que se descartaron:** fuentes pixeladas (Press Start 2P, VT323) y paleta nueva; fondos animados durante la partida.
**Cambio (2026-12-03):** el sol de rayas y el piso de cuadrícula (synthwave) se quitaron: el dueño los vio "quemados" (demasiado usados). El fondo ahora es propio de RASTER: un muro de LED de 160×90 celdas con tramado ordenado (Bayer) en rojo, azul y magenta, un haz que barre de arriba abajo dejando estela (como se dibuja una imagen raster) y marcas de registro de proyector en las esquinas (`apps/screen/scenes/backdrop.ts`). Se dibuja a 30 cuadros por segundo en un lienzo diminuto y se detiene en partida.

## D-016 — Juegos invitados
**Fecha:** 2026-12-03
**Decisión:** RASTER puede mostrar juegos web de otras personas sin modificarlos. Se copian en `apps/screen/public/invitados/<id>/` con un `raster.json` (nombre, autor, archivo de entrada, cuántos celulares, y qué tecla aprieta cada botón). El operador los lanza desde el panel; la pantalla los muestra en un marco del mismo origen, a pantalla completa (se deforma con la calibración), y convierte cada toque del celular en el evento de teclado que el juego espera (con `key`, `code` y el `keyCode` clásico). El celular muestra solo los botones del juego, con su nombre.
**Por qué:** el dueño quiere sumar el juego de un amigo (PULSO). Copiar los archivos (con permiso del autor) en vez de mostrar su página de internet cumple "todo funciona sin internet" y permite mandar teclas al juego (un marco de otro sitio no deja hacerlo).
**Alternativas que se descartaron:** mostrar la página publicada del juego en un marco (necesita internet y no deja mandarle teclas); pedirle al autor que integre una librería de RASTER (más trabajo para él).

## D-017 — RASTER ONE: un núcleo, varias cáscaras (reemplaza a D-010)
**Fecha:** 2026-12-03
**Decisión:** RASTER ONE es la forma de llevar RASTER a cualquier aparato. El núcleo es el mismo para todos (servidor + pantalla + control + panel, en TypeScript/web) y cada plataforma tiene una "cáscara" que lo instala y lo arranca:
1. **Computador** (Windows primero): programa instalable que arranca el servidor y abre la pantalla completa. Funciona sin internet.
2. **Android** (proyectores con Android, Android TV, TV box y celulares): app que lleva el servidor adentro y muestra la pantalla; en un celular conectado a un monitor o TV, la imagen va a la pantalla externa y el celular queda como panel del operador. Funciona sin internet.
3. **Web**: versión publicada en internet para jugar sin instalar nada (necesita internet).
Todas sirven el control a los celulares por la red local con el mismo QR. Base común: un solo puerto (`pnpm start`) que sirve pantalla, control y panel ya compilados.
**Por qué:** el dueño aclaró que "no importa si es app nativa, página o TV, ni si son varios archivos: lo importante es que funcione" en proyectores, celulares conectados a monitores y computadores, con o sin internet. Inspiración: Wall War (Maybros Studio), juego de proyección que se instala en el teléfono. Reemplaza a D-010 ("app nativa sin envoltorios web"): se permite mostrar el núcleo web dentro de la app.
**Alternativas que se descartaron:** reescribir todo en Kotlin para Android (dos códigos que mantener); solo versión web (no funciona sin internet en un proyector).

## D-018 — Gratis sin internet, modo online de pago; todo listo para publicar
**Fecha:** 2026-12-03
**Decisión:**
1. **Sin internet (gratis, núcleo):** todo lo que existe hoy. Pantalla, control y panel en la red local, sin cuentas. Nunca depende de un servicio externo para jugar.
2. **Modo online (versión paga / suscripción):** se suma encima del núcleo y nunca lo reemplaza. Planeado con **Supabase** para cuentas (operadores y bares), suscripción y licencia, tabla de la noche y récords guardados en la nube, lugares y calibraciones sincronizados entre aparatos, catálogo de juegos y artes descargables, y jugar desde fuera de la red local (celulares con datos móviles).
3. **El tráfico de la partida no pasa por Supabase:** las intenciones del celular siguen yendo al servidor de RASTER (local, o uno publicado en la nube para el modo online). Supabase guarda cuentas y datos; no corre la partida.
4. **Todo listo para publicar:** la landing es un sitio estático del repo que se compila y se sube tal cual; tiene página de descargas (ejecutables de Windows y APK de Android) y la URL del sitio está en una sola variable de configuración (el dominio no se inventa).
**Por qué:** el dueño pidió un modo online "como parte de la versión paga o suscripción" y que todo quede diseñado como si ya hubiera página web, para "solo publicar y listo". La regla del proyecto exige que se pueda jugar sin internet; por eso lo online va como capa aparte.
**Alternativas que se descartaron:** Supabase Realtime para la partida (agrega un salto por internet y rompe la meta de < 100 ms); exigir cuenta para jugar (rompe "funciona sin internet").
**Pendiente del dueño:** crear el proyecto en Supabase y elegir el proveedor de pagos cuando toque construir esta parte.
**Cómo quedó (2026-12-04):** esquema listo y apagado. `supabase/migrations/20261204000000_inicial.sql` (perfiles con plan gratis/pro, lugares con calibración, resultados por lugar, suscripción que solo escribe el servidor; RLS en todo, el plan no se puede subir a mano). `packages/shared/online.ts` lee RASTER_SUPABASE_URL / RASTER_SUPABASE_ANON_KEY (o VITE_...) y sin ellas todo queda apagado. Sin dependencias nuevas: cuando se construya el cliente se evaluará supabase-js frente a fetch directo. Pasos para el dueño en `supabase/LEEME.md`.

## D-019 — Cada modo es una experiencia distinta (consola y Modo Fiesta)
**Fecha:** 2026-12-03
**Decisión:** RASTER no arranca directo en el afiche del bar. Al abrir la app hay una pantalla de inicio para elegir modo:
1. **Modo consola / juego** (casa, amigos): catálogo de juegos, cuenta (en línea, D-018), se juega con mandos (Xbox, PlayStation, Nintendo, genéricos, con o sin cable), con teclado y mouse, o con celulares.
2. **Modo bar / eventos** (lugares): lo que existe hoy: afiche con QR, mesas, panel del operador, torneo, tabla de la noche, calibración.
Cada modo es específico; no se mezclan sus pantallas. Todas las apps llevan botón para salir.
**Por qué:** el dueño: "esa es como el modo bar, el modo experiencia de un lugar, mas no un modo consola o juego, donde haya catálogo, cuenta, todo eso".
**Cómo quedó (2026-12-03):**
- `apps/screen/modes/modes.ts`: inicio (Jugar, Bar y eventos, Cuenta "pronto", Salir solo dentro de la app), consola (catálogo con Estela y los juegos invitados) y bar (lo de siempre). `?modo=bar` o `?modo=consola` entran directo (un bar deja su pantalla así; las pruebas usan `?modo=bar`).
- Mandos con la API de gamepad del navegador (`apps/screen/input/pads.ts`): distribución "standard" (Xbox, PlayStation, Nintendo) y genéricos (cruz en ejes 6/7 o sombrero en el eje 9; cualquiera de los 4 botones principales sirve de A).
- En consola, cada mando y el teclado (flechas + Enter, y WASD + Espacio: dos jugadores) abren su propia conexión al servidor como si fueran un celular: el servidor sigue mandando (D-002). El teclado entra solo cuando alguien lo toca (si no, sería un jugador fantasma).
- Juegos invitados en consola: el teclado y el mouse le llegan directo (el marco recibe el foco); los mandos se traducen a las teclas del juego. Salir: Select del mando o mantener Esc 0,7 s (un toque corto de Esc sigue siendo del juego).
- El puntero se ve en inicio y consola (se esconde tras 3 s quieto); en el bar sigue oculto.
- Salir: Electron cierra la ventana (y la app); Android expone `RasterApp.quit()` y cierra el proceso (Node no puede arrancar dos veces en el mismo proceso).
**Cambio (2026-12-04):** el modo bar se llama **Modo Fiesta** (el dueño pidió un nombre más comercial). Al elegirlo se escoge **local** (la red del lugar, como siempre) u **online** (con "Próximamente" hasta que exista el servidor publicado y la cuenta, D-018). `?modo=fiesta` entra directo; `?modo=bar` sigue funcionando por compatibilidad.
- La pantalla solo manda órdenes al servidor después de saludarlo. Si la conexión se corta (en Chrome, Esc mientras carga un juego corta todo), la orden de volver al catálogo queda pendiente y sale apenas reconecta; lanzar un juego sin conexión avisa "Reconectando".

## D-020 — Bots en Estela solo para completar (modo solitario)
**Fecha:** 2026-12-04
**Decisión:** Estela tiene bots que juegan como un celular más (solo deciden izquierda o derecha, en el servidor). Entran solo cuando hay **una** persona: la partida se completa con 2 bots. No entran al torneo ni a la tabla de la noche (la tabla es de personas).
**Por qué:** el dueño pidió un modo solitario "para probar el juego sin más gente". Con 2 o más personas no hacen falta, y meterlos sin pedirlo le quitaría protagonismo a la gente del bar.
**Cómo quedó:** `packages/games/estela/bot.ts` (puro, determinista, con pruebas), `startEstela(room, seed, { bots })` en el servidor, `screen:start` acepta `{ bots }`, la pantalla y el panel los piden solos cuando hay una persona. En pantalla, el nombre dice "· bot" al inicio de la ronda.

## D-021 — Varias caras: una homografía por superficie, y los juegos de volumen dibujan por cara
**Fecha:** 2026-12-04
**Decisión:** la calibración guarda, además de la pared (las 4 esquinas de siempre), una lista de **caras** con nombre y sus propias 4 esquinas (hasta 6). Al calibrar, cada cara muestra su patrón de prueba con su nombre, y las esquinas que quedan cerca de otra se pegan (así dos caras de una caja comparten la arista exacta). El contenido de siempre (afiche, Estela, juegos invitados) sigue en la pared y las caras quedan en negro. Los juegos de volumen (TRAZO) reciben las caras: el servidor arma con ellas el mundo del juego y la pantalla dibuja un lienzo por cara, deformado con su homografía, escondiendo el escenario normal mientras dura la partida.
**Por qué:** un elemento de la página solo puede tener una deformación, así que no se puede "recortar" el escenario en varias caras sin duplicarlo. Dibujar por cara es simple, nítido (cada cara a su resolución) y barato (la deformación la hace la tarjeta de video). Que las caras extra queden en negro con el contenido normal evita luz por fuera de la pared, que es la prueba de cierre de la 3b.
**Ajuste (2026-12-14):** en los menús (inicio, catálogo de la consola y sus ventanas: cuenta, comunidad) las caras ya no van en negro. Una caja delante de la pared tapaba "Jugar" y el resto del menú (el dueño lo llamó "la mancha"). Lo que se lee para manejar RASTER pesa más que la luz sobre la caja. En la sala del bar, con arte y en los juegos sigue igual.
**Alternativas que se descartaron:** copiar regiones del lienzo del juego a cada cara en cada cuadro (gasto de copiar y pierde lo que no es lienzo, como el QR); repetir la misma imagen en todas las caras (se ve raro en una caja y no sirve para juegos); una sola malla WebGL para todo (es la Etapa 3c, más pesada de calibrar).

## D-022 — TRAZO con escenario pintado (no solo líneas sobre negro)
**Fecha:** 2026-12-04
**Decisión:** en TRAZO la pared lleva un escenario pintado propio: cielo oscuro de tarde, un foco grande, textura de LED con tramado Bayer, una ciudad en silueta en dos capas con ventanas y neblina, y viñeta. Las caras de las cajas son bloques oscuros lisos. Las plataformas son losas sólidas con borde de luz. Cada golpe salpica tinta del color de quien lo recibe, y la tinta queda pegada en el piso y las plataformas hasta la partida siguiente. Además: luz del color de cada héroe a su alrededor, temblor de cámara al morir alguien y stickmen de trazo más grueso.
**Por qué:** el dueño pidió "mejorar el motor gráfico" con *Stick Fight: The Game* de referencia, y autorizó salir del negro: "puede que el fondo de la pared sea blanco, entonces sería como desperdiciar un color". La regla de "fondo negro siempre" (docs/DISENO.md) sigue para el resto; en los juegos se puede pintar el fondo si es oscuro y poco saturado, para que lo que se juega resalte.
**Cómo quedó:** `apps/screen/scenes/trazo-look.ts` (escenario, losas, piso, tinta, luz, barrido). Se pinta una vez por superficie en el fondo fijo; la tinta se pinta sobre ese mismo fondo, así que no cuesta nada por cuadro. 60 cuadros por segundo en el computador de desarrollo. Escenario propio (ciudad, foco de LED): no se copia nada del arte de Stick Fight.
**Alternativas que se descartaron:** seguir con líneas sobre negro (se veía vacío); copiar el estilo de Stick Fight tal cual (cadenas, pinchos, fondo pintado a mano): no es nuestro y no se puede usar.

## D-023 — TRAZO se arma trazando los objetos reales; estilo neón con resplandor y LED
**Fecha:** 2026-12-04
**Decisión:** el nivel de TRAZO sale de lo que hay en la pared real: el operador traza los objetos (repisas, cuadros, barra, televisor, la caja) y les da un tipo (plataforma, muro sólido o trepable, peligro, rebote, marco decorativo, máscara). Las caras calibradas siguen como superficies (D-021). Los mapas inventados (Torres, Repisas, D-022) quedan solo como respaldo para paredes vacías y se redibujarán como estructuras de luz, no como edificios pintados. Estilo visual: neón vectorial con resplandor y "pantalla LED" en pixel art; antes de programar se muestran maquetas de los dos y de una mezcla. Se instalaron skills de desarrollo de juegos en `.claude/skills/` (gamedev-skills, Apache-2.0; codixel, MIT).
**Por qué:** el dueño vio que las estructuras pintadas "se ven terrible" y que no tiene sentido inventarlas si el juego lo dicta el plano 3D frente al proyector. En mapping, lo real es el nivel (así lo hacen Wall War, Nug of War y Beam). Investigación completa: `docs/investigacion/2026-12-04-arte-mapping-y-skills.md`.
**Alternativas que se descartaron:** seguir con mapas inventados (chocan con lo real); fondo pintado tipo Stick Fight (le quita protagonismo al lugar); skills de sprites que dependen de servicios pagos en internet (RASTER funciona sin internet).
**Qué cambia de D-022:** el escenario pintado (cielo, luna, ciudad) se reemplazará en el motor nuevo; mientras tanto queda como está.
**Estilo elegido (2026-12-04):** el dueño eligió el **neón** con las maquetas (`docs/juegos/TRAZO-arte.md`): contornos de luz por fuera de los objetos reales, bordes que se pisan en blanco, personajes de neón con resplandor y un velo azul noche. Le gustaron los stickmen de la maqueta y pidió más poses para más fluidez.

## D-024 — La visión de RASTER queda escrita en `docs/VISION.md`
**Fecha:** 2026-12-04
**Decisión:** el dueño escribió `docs/VISION.md`: RASTER es una plataforma de "juegos para espacios" (realidad aumentada proyectada), no un juego ni un proyector con juegos. Define la categoría y cómo se nombra según el público, qué nos diferencia (el paquete completo, no la mecánica), ocho principios de producto en orden de prioridad, el camino en cinco fases (Lugares, Casa, Plataforma, RASTER ONE como aparato propio, Espacios completos), riesgos y cinco preguntas para decidir antes de construir algo. Se lee justo después de la bitácora (CLAUDE.md y `/empezar`). Cuando una decisión no esté clara, se decide a favor de la visión; si la visión cambia, se registra aquí.
**Por qué:** hasta ahora el rumbo estaba repartido entre el ROADMAP, la ficha comercial y la investigación. Con la visión escrita, cada tarea se puede medir contra los mismos principios (por ejemplo, "lo real es el nivel", D-023).
**Contradicciones encontradas con ROADMAP y PENDIENTES:** ver la entrada de la bitácora del 2026-12-04 "Visión de RASTER". La principal: el nombre RASTER ONE. En la visión es el aparato propio con un fabricante (fase 4, "solo cuando haya catálogo y gente que lo pida"); en el ROADMAP, la Etapa 6 "RASTER ONE" son los instaladores de computador y Android, que la visión ubica en la fase 2 (Casa).

## D-025 — `pixi-filters` para el resplandor de la pantalla
**Fecha:** 2026-12-04
**Decisión:** se agrega `pixi-filters` 6.1.5 a `apps/screen` (los filtros oficiales de la comunidad de PixiJS 8, MIT). Por ahora lo usan solo las maquetas de arte de TRAZO (`AdvancedBloomFilter`); el motor nuevo de TRAZO (fase 3 de D-023) lo usará para el neón.
**Por qué:** el resplandor (bloom) es lo que hace que el neón se vea como luz y no como líneas de colores. Hacerlo a mano en Canvas2D (con `shadowBlur`) es lento con muchas líneas; en PixiJS es un shader en la tarjeta de video. Es liviano (se importa solo lo que se usa), no necesita internet y ya se usa PixiJS en Estela y en la sala.
**Alternativas que se descartaron:** escribir el shader de bloom nosotros (más trabajo, mismo resultado); `shadowBlur` de Canvas2D (lento con decenas de trazos por cuadro).
**Resuelto (2026-12-04):** el dueño pidió poner la visión al día con lo que hay. RASTER ONE es la línea "RASTER en cualquier aparato" (D-017): la app (fase 2, Etapa 6, ya adelantada) y después la caja propia (fase 4). La tabla del camino ahora dice qué etapas del ROADMAP corresponden a cada fase y cómo van; se aclara que adelantar la fase 2 no cambia la prioridad (el piloto en un bar). El ROADMAP enlaza la visión, la Etapa 6 pasa a llamarse "App RASTER ONE" y la Etapa 7 incluye los espacios completos. PENDIENTES quedó al día (Etapa 6 en curso, app decidida, empaquetado hecho, contacto repetido quitado).

## D-026 — La landing anima siempre, también con "reducir movimiento"
**Fecha:** 2026-12-04
**Decisión:** las animaciones de la landing (`apps/landing/motion.ts`, `motion.css`, `style.css`) se ven aunque el aparato pida "reducir movimiento". El lenguaje de las animaciones es el de RASTER:
- la línea del proyector que se abre;
- la imagen que se dibuja por franjas, como el barrido de una pantalla;
- rojo y azul que se separan y se juntan;
- la señal que parpadea al entrar;
- líneas de barrido, cintas de texto gigante y transición por franjas entre páginas.

No se usan efectos de cine genéricos (letras al azar, grano de película, giros 3D).
**Por qué:** el dueño vio la página publicada quieta, y casi todos los que la abrieron tienen apagados los "efectos de animación" de Windows, con lo que el navegador pide reducir movimiento. Pidió que se vea "wosh, casi cinematográfico" y "como de RASTER", sin importar ese ajuste.
**Costo:** quien activó ese ajuste porque el movimiento lo marea va a ver las animaciones. Para que moleste lo menos posible: nada de parallax fuerte ni giros, la entrada dura menos de 2 s y no hay parpadeos rápidos de pantalla completa.
**Alternativas que se descartaron:** respetar el ajuste del todo (la página se veía muerta) o una versión suave solo con fundidos (el dueño la quería con todo).

## D-027 — Cuentas con Supabase, hablando directo con su API
**Fecha:** 2026-12-04
**Decisión:** la pantalla tiene un inicio de sesión sencillo (Inicio > Cuenta): entrar, crear cuenta, ver el plan (Gratis o Pro) y el tipo de cuenta (personal, lugar o evento), y cerrar sesión. Se usa Supabase Auth llamando directo a su API (`apps/screen/account/auth.ts`), sin la librería `supabase-js`. El plan vive en la tabla `public.profiles` (`supabase/migrations/20261204_perfiles.sql`): se crea sola al registrarse (gratis y personal), cada quien solo puede leer la suya y nadie la puede cambiar desde la app. Hasta que haya pagos, el plan se cambia a mano en el panel de Supabase (Table Editor > profiles > plan = pro).
**Por qué:** el dueño pidió ver ya el estado de la cuenta (si es premium o no, qué tipo de cuenta). Son cinco llamadas; la librería sumaba peso a la pantalla sin necesidad. La cuenta es opcional y sin internet RASTER funciona igual (D-018): la sesión se guarda y, sin conexión, se conserva.
**Seguridad:** en la app solo van la URL y la clave pública (hechas para ir en el cliente); lo que protege los datos son las reglas de la base. La contraseña de la base solo está en `.env.local` (fuera de git) y se usa solo para aplicar migraciones.
**Alternativas que se descartaron:** `supabase-js` (más peso, mismo resultado); dejar que la app escriba el plan (cualquiera se haría Pro).

## D-028 — El programa de computador abre con una ventana de carga
**Fecha:** 2026-12-04
**Decisión:** `apps/desktop/main.mjs` muestra al instante una ventana pequeña sin bordes con el logo de RASTER y una línea que barre (`apps/desktop/splash/`), mientras arranca el servidor y la pantalla carga escondida. Cuando la pantalla pintó su primer cuadro, se muestra y la ventana de carga se cierra (se ve al menos 1,2 s). La pantalla abre con el encendido del proyector y la intro del logo (`playIntro({ powerOn: true })`). El instalador solo trae los idiomas de Chromium en español e inglés. `RASTER_TRACE=1` imprime cuánto tarda cada paso.
**Por qué:** el dueño pidió que el .exe "inicie rápido" y que mientras carga se vea el logo, después el encendido y el logo, y luego la app. Antes no se veía nada hasta que todo estaba listo y la pantalla salía de golpe.
**Medido en el PC del dueño:** ventana de carga en ~1 s y pantalla en ~1,6 s (la meta del dueño: menos de 5 s). La primera vez que se abre un .exe recién instalado, Windows lo revisa (~7 s antes de que corra); pasa solo esa vez. El instalador abre más rápido que el portable (el portable se descomprime cada vez).

## D-029 — Editor de superficies y montajes con nombre
**Fecha:** 2026-12-04
**Decisión:** la calibración se guarda **por lugar y por montaje**, no por juego. Un lugar tiene uno o más montajes con nombre (por ejemplo, "Pared del fondo" o "Tarima del viernes"); cada montaje guarda:
- la pared (4 esquinas);
- las caras (pantallas extra, planas o de una caja);
- lo tapado (zonas en negro);
- los objetos reales.

Todos los juegos usan el montaje activo. Los objetos son rectángulos o formas libres con un papel para los juegos (D-023): plataforma, muro, peligro, rebote o decorativo. TRAZO ya usa las plataformas y los muros; si hay alguno trazado, no inventa repisas ni torres. Peligro y rebote quedan para después.

El archivo del lugar pasa a `{venue, effects, active, montajes[]}`. El formato de antes se convierte solo en "Montaje 1" sin perder nada.

El editor (`apps/screen/calibration/editor.ts`) se ve sobre la pared mientras se proyecta, como los editores de hoy:
- barra de herramientas arriba: Mover, + Pantalla, + Objeto, + Objeto libre, + Tapar, + Tapar libre;
- capas a la izquierda: montaje, lista de superficies, papel de cada objeto, renombrar y borrar;
- una línea de ayuda abajo;
- modo "puntos" o "transformar" (caja con manijas para mover, escalar y girar);
- deshacer y rehacer;
- Guardar, o Salir sin guardar (vuelve a como estaba al entrar).

Se maneja con mouse, dedo, teclado o mando; el mando mueve un cursor propio: A agarra, LT da precisión y RT velocidad. Mientras se arrastra, el editor manda todo el montaje al servidor (como mucho 20 veces por segundo, `calibration:layout`). El servidor lo guarda solo si todo es válido.

`output.ts` quedó solo para dibujar (deformar el escenario, lo tapado y los patrones).
**Por qué:** el dueño pidió un editor "como se haga hoy en día", con soporte para mouse, celular y mando, que distinga pantallas de obstáculos y que deje claro cómo se guardan las superficies. Guardarlas por juego obligaría a calibrar varias veces la misma pared; por montaje, se calibra una vez y todos los juegos la usan. Los nombres los pone cada quien, porque cada lugar es distinto.
**Alternativas que se descartaron:**
- calibrar antes de cada juego (lento en un bar);
- guardar por juego (repetido);
- un editor solo en el panel del celular (no se ve qué se toca en la pared).

El panel del operador sigue con su editor táctil de esquinas y caras, que va sobre el mismo montaje activo.

**Segunda parte (2026-12-04, lo que faltaba del plan):**
- **Mira en vez de lupa:** dos líneas finas cruzan toda la pared por el punto que se mueve. En un proyector, una lupa agranda la imagen, no la pared real; la mira deja ver exacto dónde cae el punto contra el borde real.
- Mientras se arrastra, la barra y la lista casi desaparecen.
- Al elegir una superficie en la lista, parpadea en la pared.
- "Salir sin guardar" pregunta si hay cambios ("¿Salir? Se pierden N cambios"); la segunda vez sale.
- **Mando:** el stick mueve el cursor (más rápido mientras más se inclina; LT preciso, RT rápido). La cruz mueve el punto elegido de a 1 px, como las flechas (RT: de a 10). Y abre un menú circular con las 6 herramientas.
- Íconos en las herramientas.
- **Panel del operador:** elegir el montaje y crear uno nuevo; lista de objetos y zonas tapadas para cambiar el papel de cada objeto o quitarlo. Los objetos y lo tapado se ven en la miniatura de la pared. Trazar objetos sigue siendo en la pantalla.

**Queda para después:** con dos pantallas (laptop y proyector), la barra y la lista solo en la laptop y en la pared solo las líneas.

## D-030 — RASTER se firma como Mamut Herd

**Android:** las APK de entrega se firman con una llave propia de Mamut Herd (RSA 4096, válida unos 27 años, `CN=Mamut Herd, OU=RASTER, O=Mamut Herd, L=Bogota, C=CO`). La llave vive fuera del repositorio (`D:/.keys/raster-mamut-release.jks`) y su contraseña solo en `.env.local`. Gradle la usa si están las variables; si no, firma con la de depuración. Se eligió firmar ya (versión 0.1.1) porque Android solo deja actualizar una app con la misma firma: mientras antes se cambie, menos aparatos hay que reinstalar. La 0.1.0 quedó firmada con la clave de depuración, así que hay que desinstalarla una vez.

**Windows:** el programa dice "Mamut Herd" como autor y empresa, pero el .exe no tiene firma digital. Una firma que Windows acepte (sin el aviso de "editor desconocido") necesita un certificado comprado a nombre de la empresa; uno hecho en casa no sirve. electron-builder firma solo si encuentra `CSC_LINK` y `CSC_KEY_PASSWORD`, así que cuando se compre no hay que tocar el código. Lo decide el dueño (cuesta dinero cada año).

## D-031 — Malla curva con un filtro SVG de desplazamiento (Etapa 3c)
**Fecha:** 2026-12-04
**Decisión:** la malla curva (8×8 puntos) afina la pared encima de la homografía. Se guarda en el montaje en coordenadas del escenario (0–1) y cada punto se mueve como mucho un 15 % de la pared. Entre los puntos la imagen se curva con interpolación de Catmull-Rom (pasa exacto por cada punto, sin quiebres), en `packages/shared/geometry/mesh.ts`. En la pantalla, el escenario usa un filtro SVG (`feDisplacementMap`) con un mapa de desplazamiento de 240×135 que se arma con la malla.
**Por qué:** lo que se proyecta es casi todo HTML (sala, QR, textos, juegos invitados en un marco), no un solo lienzo. Un filtro sobre el escenario curva todo igual, sin rehacer cada pantalla en WebGL. Con la malla plana no hay filtro y no cuesta nada.
**Límites:** el mapa tiene 8 bits por eje, así que cada paso es de unos 2 px del escenario (no se nota de lejos). TRAZO no usa la malla: dibuja sus superficies planas con su propia homografía. Si en un computador lento el filtro pesa, se ve en la prueba con proyector; la salida sería hacer la curva con WebGL solo para los juegos.
**Alternativas descartadas:** WebGL para todo (habría que dibujar el HTML en un lienzo: no se puede con los juegos invitados); cortar la imagen en mosaicos con su propia homografía (quiebres visibles y duplicar el HTML).

## D-032 — Tienda de juegos: se bajan de GitHub y viven en los datos de RASTER (versión 0.2)
**Fecha:** 2026-12-04
**Decisión:** RASTER trae solo sus juegos propios (Estela, TRAZO y el juego de prueba). Los demás se bajan desde la tarjeta "Tienda" del catálogo, una vez, con internet; después se juegan sin internet.
- **Dónde quedan:** en la carpeta de datos de RASTER, `juegos/<id>/`, junto a la calibración y los montajes. En Windows es `%APPDATA%\@raster\desktop\datos\juegos`; en Android, la memoria de la app; en desarrollo, `.raster/juegos`. El servidor los sirve en `/juegos/<id>/` (en desarrollo, Vite los pasa al servidor). Actualizar el programa no los borra. "Instalar en limpio" pregunta aparte si borrarlos.
- **De dónde salen:** de una versión de GitHub con la etiqueta `juegos` en `rastermamut-del/RASTER`, que tiene un `catalogo.json` y un `.zip` por juego. La dirección va en una sola variable (`RASTER_STORE_URL`). En desarrollo se usa `dist/tienda/`, que arma `pnpm tienda` desde `store/juegos/<id>/` (cada juego con su `raster.json` y un `tienda.json` con versión, descripción y jugadores).
- **Seguridad:** antes de instalar se revisan el tamaño y la huella SHA-256 del catálogo, que el .zip no tenga rutas raras (nada fuera de la carpeta, máximo 5000 archivos y 600 MB), que el `raster.json` sea válido y que exista el archivo de entrada. Se arma en una carpeta aparte (`juegos-tmp`) y se cambia de una vez: si algo falla, el juego que había sigue igual. Los juegos corren en el mismo marco (iframe) que los juegos invitados (D-016).
- **PULSO sale del programa y pasa a la tienda** (versión 1.0.0). Para actualizarlo: copiar el build de la rama `raster` de ballmusic a `store/juegos/pulso/`, subir la versión en su `tienda.json`, `pnpm tienda` y subir lo de `dist/tienda/` a la versión `juegos` de GitHub.
- No se quita un juego mientras se está jugando. Si un juego bajado tiene el mismo id que uno incluido, gana el bajado.

**Por qué:** el instalador no crece con cada juego, los juegos se actualizan sin sacar otra versión de RASTER, y la regla de "todo funciona sin internet" se cumple para jugar (bajar es lo único que necesita conexión). GitHub ya aloja las descargas de RASTER y no cuesta.
**Sin dependencias nuevas:** el .zip se lee con `node:zlib` (`server/store/zip.ts`).
**Alternativas descartadas:** guardar los juegos junto al programa (se borran al actualizar y en Windows puede no tener permiso de escritura); un servidor propio o Supabase para el catálogo (más que mantener, sin ventaja por ahora); dejar PULSO incluido (el dueño prefirió que pase a la tienda).

## D-033 — Mapa del espacio: un formato común para todos los juegos
**Fecha:** 2026-12-05
**Decisión:** las superficies, sus bordes compartidos, su orientación (vertical u horizontal), los objetos con su clase y la escala en centímetros se guardan en un formato neutro, el **mapa del espacio**, junto al montaje. Todos los juegos lo leen. El montaje de hoy (D-029) se convierte a ese formato; se puede llenar a mano (trazado) o con escaneo (D-037). Se suma la forma círculo/óvalo al trazado. Detalle y ejemplo en `docs/diseno/ESCANEO-Y-GENERACION.md`.
**Por qué:** cada pared es distinta; si cada juego lee lo mismo, un escaneo o un trazado sirve para todos.

## D-034 — Cada juego genera su nivel desde el mapa (empieza RISCO)
**Fecha:** 2026-12-05
**Decisión:** cada juego con volumen trae `generar(mapa, tema, semilla) → nivel`, determinista, con prueba de alcanzabilidad (con las medidas reales del salto en cm) y botón "otro nivel". Si falla, otra semilla; si la pared está vacía, niveles de respaldo (amplía D-023). **El primero es RISCO** (pedido del dueño), no TRAZO. Cada generador se prueba contra un **simulador de paredes** (paredes reales y raras).

## D-035 — El arte va en temas, aparte del nivel; la comunidad sube datos, nunca código
**Fecha:** 2026-12-05
**Decisión:** el generador decide la forma del nivel y el **tema** decide cómo se ve. Formatos aceptados para temas de la comunidad: PNG/WebP con JSON de sprites (Aseprite o TexturePacker), SVG, Tiled (.tmj), Lottie, OGG/MP3/WAV, MP4/WebM, glTF/GLB y WOFF2, con un `tema.json`. Se comparten **recetas** (reglas declarativas que se adaptan a cualquier pared), lugares y temas. Con límites de tamaño, revisión antes de publicar y licencia declarada por el autor. Va con la Etapa 8 y el modo online.

## D-036 — Solo modelos de IA con pesos de uso comercial
**Fecha:** 2026-12-05
**Decisión:** se usan OpenCV, SAM 1 y SAM 2 (Apache-2.0) y Depth Anything V2 **Small** (Apache-2.0). Prohibido Depth Anything V2 Base, Large y Giant (no comercial). SAM 3 solo después de revisar su licencia. Cada modelo nuevo entra con su decisión aquí. Investigación: `docs/investigacion/2026-12-05-escaneo-y-generacion-procedural.md`.

## D-037 — Escaneo inteligente como función Pro; jugar nunca necesita internet
**Fecha:** 2026-12-05
**Decisión:** gratis y sin internet: trazado a mano, generadores básicos, temas incluidos y visión clásica (OpenCV) en el computador. Pro: escaneo inteligente (segmentación y profundidad: foto → nivel en segundos), recetas y temas de la comunidad, lugares en la nube. Lo pesado corre en el computador si alcanza o en la nube. Coherente con D-018.

## D-038 — El mundo plegado es un modo de RISCO
**Fecha:** 2026-12-05
**Decisión:** el personaje pasa de la pared (vista de lado, con gravedad) a la mesa (vista desde arriba) por el borde real que las une, y la vista y la gravedad cambian con el plano. Se hace como **modo de RISCO** (decisión del dueño), después de su generador. Lo que hay que leer para jugar va pegado a la superficie (se ve bien desde cualquier lugar). Diseño: `docs/juegos/MUNDO-PLEGADO.md`.

## D-039 — La caja RASTER ONE se justifica con la cámara
**Fecha:** 2026-12-05
**Decisión:** el diferencial de una consola propia sería **calibrar y armar el nivel solo con una cámara**. No se diseña hardware hasta que eso funcione bien en software (Etapa 9). Complementa D-017. Los intentos de hardware para el hogar sin esa "magia" fracasaron (Lightform, Sony Xperia Touch).

## D-040 — RISCO a 640×360, ampliable: en una pared más grande cabe más mundo
**Fecha:** 2026-12-05
**Decisión:** el dueño eligió **640×360** como base (bloques de 16×16, ampliado ×3 a 1080p). La regla para que sea ampliable: **un bloque mide siempre lo mismo en la pared** (en cm, con la escala del mapa del espacio, D-033). En una superficie más grande, o con varios proyectores, no se agrandan los bloques: **cabe más mundo** (más bloques, más fichas, más caminos). Con un proyector 4K cada píxel del juego se dibuja con más píxeles reales (×6) y se ve igual de nítido. El personaje se dibuja una vez en un lienzo de **32×32** (cuerpo de unos 14-16 × 22-24 px) y sirve en cualquier pared.
**Por qué:** Celeste se dibuja a 320×180 y se ve bien porque es pixel nítido; lo que el dueño busca de Rain World es la profundidad (capas, niebla, luz), no más píxeles. 640×360 da el detalle para las fichas sin perder el pixel.

## D-041 — Todo el arte de RISCO son fichas cambiables
**Fecha:** 2026-12-05
**Decisión:** el mundo no se dibuja fijo: cada tipo de lugar se llena con una **ficha** que se puede cambiar por otra (idea del dueño). Lugares y fichas de la primera maqueta (`.tmp/risco/maqueta.html`):
- huecos del piso: agua, lava, ácido o vacío;
- **cuadros de la pared** (los cuadros reales trazados en el montaje): **agua para meterse a nadar** o **lava que quema** (o uno de cada), **portal** entre dos cuadros, ventana a otro cielo o solo el marco (idea del dueño);
- debajo de los bloques: enredaderas, cadenas, raíces o estalactitas;
- encima de los bloques: pasto y flores, hongos que brillan o cristales de roca;
- luces: fogatas o faroles;
- bordes de las repisas: cascada;
- ambiente: partículas del estilo y niebla baja;
- fondo: con niebla y haces de luz, o limpio.
Cada ficha sabe dónde puede ir **y dónde no** (por ejemplo, nada de pasto bajo el agua) y su forma sale de la semilla. Las que cambian el juego (nadar, portal, lava, ácido) tienen reglas que pone RISCO, no la ficha. Amplía D-035 (un tema = paleta + fichas).

## D-042 — RASTER VISUAL v0: escenas en código, el servidor decide, el horario actúa al pasar por la hora
**Fecha:** 2026-12-05
**Decisión:** las 3 primeras escenas se escriben en código dentro de `apps/screen/visual/` (y no en `packages/visuals/` como datos): pasarlas a plantilla + recursos + parámetros (D-011) se hace cuando llegue el Estudio (Etapa 8), con estas escenas como primeras plantillas. Prender, escena, rotación y horario los decide y guarda el servidor (`.raster/visual.json`), igual que todo lo demás. El horario solo actúa al pasar por su hora: si el operador cambia algo a mano en medio, se respeta. Las visuales nunca tapan una partida: si llega la hora durante un juego, aparecen al volver a la sala. Sin micrófono se usa un ritmo de muestra para que la pared nunca quede quieta. Ninguna dependencia nueva (Web Audio y canvas del navegador).
**Por qué:** hacer las escenas como datos antes de tener el editor es trabajo sin uso todavía; así se prueba primero si a la gente le gusta. Que el servidor decida mantiene la regla de siempre y deja que el panel y la pantalla vean lo mismo.

## D-043 — Tarjetas de mesa con QR sin código de sala
**Fecha:** 2026-12-05
**Decisión:** las tarjetas impresas para las mesas llevan al control **sin** el código de sala (el código cambia cada vez que se abre RASTER): el celular pide escribir el código que se ve en la pared. La dirección sale de la red local del computador (`/red` del servidor), nunca "localhost". Papel blanco y tinta negra con acentos rojos (no se gasta un cartucho en fondo negro). El control suma `uqr` (la misma librería mínima de QR que ya usan la pantalla y el servidor, sin dependencias).
**Por qué:** una tarjeta con el código pegado dejaría de servir al día siguiente; la dirección del computador cambia menos (y la página avisa que hay que reimprimir si cambia de red).

## D-044 — Versión web: el servidor de RASTER corre dentro de la página
**Fecha:** 2026-12-05
**Decisión:** el dueño eligió la opción A (demo en el navegador, un solo aparato, sin celulares, gratis). Se hace compilando la pantalla con el servidor de siempre adentro: Socket.IO se cambia por uno en memoria (`apps/screen/web/bus.ts`) y lo de Node por reemplazos mínimos (`web/shims/`), solo en esa compilación. Sin dependencias nuevas. Se publica en la landing en `/jugar/`. Sin Modo Fiesta, Cuenta ni Tienda; un aviso en el inicio lleva a descargar RASTER.
**Por qué:** reescribir los juegos para el navegador duplicaría todo y se desfasaría; así la demo es exactamente el mismo RASTER, y la regla "el servidor manda" se cumple igual (solo que el servidor vive en la pestaña). La opción B (celulares por internet) necesita un servidor en la nube y va con el modo online (D-018).

## D-045 — RISCO beta como juego invitado que viene con RASTER
**Fecha:** 2026-12-05
**Decisión:** la beta de RISCO entra como juego invitado (D-016) escrito en TypeScript: su página vive en `apps/screen/invitados/risco/` y es una entrada más de Vite (en la compilación normal y en la web); su `raster.json` queda en `public/invitados/risco/`. En desarrollo, el servidor también busca la página en esa carpeta (`loadGuests(..., sourceDirs)`). Los botones del celular llegan como teclas del teclado numérico (Numpad4, 6, 8, 2 y 0), así el juego sabe que vienen del celular y activa sus ayudas: dos toques seguidos en una flecha = dash; mantener contra la pared = agarre. El mando llega completo con `padEvents`. Un jugador.
**Por qué:** así se puede jugar hoy desde el panel, con celular y mando, sin tocar el protocolo ni el control (que son de todos los juegos). El RISCO de varios jugadores con el servidor mandando (R5) se hace después; la física y las reglas ya son puras y sirven para eso.

## D-046 — Generador de RISCO: grafo de alcanzabilidad para armar, física de verdad para probar
**Fecha:** 2026-12-06
**Decisión:** el generador (`packages/games/risco/generate.ts`) arma cada sala con un grafo de alcanzabilidad por tramos de piso, con medidas del salto con margen (`REACH`: subir hasta 4 bloques; en subidas de 3 o 4, una columna libre al lado; escalones con 3 filas libres debajo para que la cabeza no choque). Lo trazado en la pared manda (papel del operador, o la clase si es decorativo). Si una semilla no da, prueba otras fijas; si nada da, salas de respaldo. La prueba con la física real (`solver.ts`, búsqueda A* guiada en línea recta y, si no alcanza, por el aire) va aparte en `pnpm test:paredes` porque tarda minutos.
**Por qué:** el grafo arma un nivel en décimas de segundo (sirve en el momento, en el aparato del bar) y el simulador demuestra que el grafo no promete saltos imposibles. Dos veces el simulador encontró reglas demasiado optimistas (escalones apilados, subidas en esquina) y se corrigieron.

## D-047 — Objeto 3D: el modelo medido produce caras normales de calibración
**Fecha:** 2026-12-06
**Decisión:** el primer paso visible de la Etapa 7 es un asistente en el editor de calibración (tecla D): el operador mide una caja real (ancho × alto × fondo en cm), lleva 6 a 8 marcas a sus esquinas y RASTER calcula la matriz del proyector (DLT, `projector3d.ts`) y crea las caras que se ven como **caras normales de la Etapa 3b** (`CalibrationFace`, Arriba como horizontal), con el nombre "Objeto · Frente", "Objeto · Derecha"… Sin Three.js ni otra dependencia. El modelo y la matriz no se guardan todavía: solo las caras.
**Por qué:** así lo que ya existe (juegos de volumen, visuales, el mapa del espacio de RISCO) funciona sobre objetos 3D desde hoy, sin una segunda forma de dibujar. Marcar 6 esquinas y escribir 3 medidas es más rápido y más exacto que trazar cada cara a mano, y las caras ocultas no se crean. Guardar el modelo y la matriz (para sombras falsas y relieve, que necesitan saber dónde está el proyector) se suma cuando se haga el render 3D; ahí se decide si vale Three.js.


## D-048 — El montaje guarda los objetos 3D (caja y matriz del proyector), sin Three.js
**Fecha:** 2026-12-06
**Decisión:** además de sus caras, el asistente Objeto 3D guarda en el montaje el objeto medido: `CalibrationSolid { name, w, h, d, P }` (medidas en cm y la matriz 3×4 que lleva el modelo a la ventana, 0–1), hasta 3 por montaje (`solids`). El servidor lo valida (`isValidSolids`) y lo borra al reiniciar la pared; el editor quita un objeto cuando ya no queda ninguna cara que empiece con su nombre. Con eso la pantalla dibuja la sombra que la caja echa sobre la pared (`boxShadow`: la luz lejana proyecta las 8 esquinas sobre el plano del fondo, envolvente convexa, recorte en el apoyo y de vuelta a la imagen con P). Se sigue sin Three.js: la sombra es un polígono en un lienzo de LED gruesos (1 de cada 8 píxeles), tramado como el resto.
**Por qué:** las sombras y el relieve necesitan saber dónde está el proyector respecto del objeto, y eso solo lo da P. Guardar las medidas y P (12 números) es chico, se puede validar y no obliga a los clientes viejos (el campo es opcional). Un motor 3D completo sería más peso para dibujar polígonos que ya salen con dos cuentas; se vuelve a evaluar si llegan modelos con muchas caras o escaneados.

## D-049 — RASTER Estudio v0: el arte es datos, las imágenes se suben por HTTP al servidor local
**Fecha:** 2026-12-06
**Decisión:** el primer paso de la Etapa 8 apunta a su prueba de cierre (alguien que no programa proyecta su logo en menos de 15 minutos). Un arte es solo datos (`StudioArt`: imagen + efecto + color + tamaño + intensidad + fondo, D-011) y se guarda en `.raster/estudio/` junto a las imágenes. Las imágenes se suben desde el panel con `POST /estudio/subir` (cuerpo = la imagen, clave del panel en la cabecera) y se sirven en `GET /estudio/<id>`. Solo PNG, JPEG, GIF y WebP, reconocidos por sus primeros bytes; **SVG no** (puede llevar código); hasta 3 MB y 24 imágenes; el nombre del archivo lo pone el servidor y se sirve con su tipo y `nosniff`. Las visuales ganan `art` (id del arte que se muestra en vez de la escena). La cuenta del dibujo (`studio-render.ts`) es compartida: la pantalla y la vista previa del panel dibujan igual. Lo muy oscuro del logo se muestra en blanco (en un proyector el negro es luz apagada) y un fondo liso (logo sobre blanco) se quita solo. Sin dependencias nuevas.
**Por qué:** HTTP en vez del socket para no subir el límite de mensajes de Socket.IO (que protege la latencia de los juegos) y para mandar el archivo tal cual. Todo queda en la red local (regla de no depender de internet). Hacer el arte como datos permite después sumar plantillas, horario por arte y artes de la comunidad sin rehacer nada.
**Ampliación (2026-12-06, videos y GIF):** también se aceptan videos MP4 y WebM (reconocidos por sus bytes, hasta 40 MB, sin sonido) y GIF animados. Se sirven por partes (Range) porque así los piden los navegadores. Se dibujan cuadro a cuadro con lo que ya trae el navegador (`<video>` e `ImageDecoder`), sin dependencias nuevas; `@raster/brand` (código de navegador compartido por pantalla y panel) pasa a depender de `@raster/shared`. Un video se dibuja como foto (lo negro apagado, sin buscar fondo), para que no parpadee cuando cambian sus esquinas.

## D-050 — Animaciones Lottie con un lector propio (sin lottie-web)
**Fecha:** 2026-12-06
**Decisión:** el Estudio acepta animaciones Lottie (el JSON que exporta After Effects con Bodymovin) y las dibuja con un lector propio (`packages/shared/lottie.ts`) que entiende la parte de Lottie que usan los logos animados: capas de formas, sólidos, nulas (padres) y precomposiciones; grupos, trazados, rectángulos, elipses, rellenos, contornos (los degradados, con su color promedio); posición, escala, giro, ancla y opacidad con fotogramas clave y suavizado. Lo que no entiende (máscaras, mates, texto, imágenes, efectos, recorte de trazados, repetidores) se avisa en el panel con la sugerencia de exportar como video. El servidor lo reconoce leyendo el JSON (no por el nombre), hasta 3 MB.
**Por qué:** `lottie-web` pesa unos 250 KB y su versión completa ejecuta las "expresiones" de After Effects con `eval`: con archivos que sube cualquiera, eso es código ajeno corriendo en la pantalla del bar. Además, instalarlo necesita internet. En el muro de 160 × 90 celdas no hace falta toda la fidelidad, y para lo que el lector no entiende ya existe el camino del video (D-049). Sin dependencias nuevas.

## D-051 — Escaneo, paso 1: marcas verdes y la foto se revisa en el celular
**Fecha:** 2026-12-06
**Decisión:** para la captura de la Etapa 9, la pantalla muestra 4 cuadrados del verde de la marca sobre negro, en posiciones fijas de la ventana del proyector (no del escenario calibrado: se busca la perspectiva del proyector). El operador toma la foto desde el panel (`capture="environment"`) y el mismo celular busca las marcas (`packages/shared/scan.ts`: manchas verdes, sin OpenCV), calcula la homografía foto → ventana y endereza la foto. La foto no se sube a ningún lado en este paso. Al encontrarlas, las marcas se apagan solas.
**Por qué:** las marcas verdes saturadas sobre negro se separan bien del resto de una pared con una cuenta simple y no hace falta cargar OpenCV (varios MB) en el celular para este paso; OpenCV se decide cuando llegue la visión clásica (paso 2). Revisar en el celular evita mandar fotos del lugar por la red y responde al instante. El orden de las marcas se saca de su posición (la foto se toma derecha); si sale mal, el panel dice qué hacer.

## D-052 — Escaneo, paso 2: visión clásica propia, en el celular, y el humano decide
**Fecha:** 2026-12-06
**Decisión:** la búsqueda de cosas en la foto enderezada (`packages/shared/wall-vision.ts`) es propia y corre en el celular del operador: el color de la pared es la mediana; lo que se aparta (sobre todo en color, la mitad en brillo, para que las sombras suaves no cuenten) se limpia, se junta en manchas y cada mancha se mide en su propia inclinación (momentos de segundo orden) y se clasifica por forma: repisa (larga, delgada, casi acostada), globo (redondo), cuadro (rectángulo lleno) u otro. Nada entra al montaje sin que el operador lo vea: la lista permite cambiar qué es o quitarlo, y "Agregar al montaje" lo suma a los objetos trazados (papel "plataforma", como el trazado a mano). La pantalla de marcas no lleva texto (saldría en la foto).
**Por qué:** OpenCV en el celular son varios MB para algo que, con la foto ya enderezada y la pared como fondo, se resuelve con cuentas simples y probadas. La detección se mide y mejora con fotos reales (paso 5 del ROADMAP); si ahí no alcanza, se reconsidera OpenCV o el escaneo inteligente (D-037).


## D-053 — El mapping sigue el flujo de las apps de celular: capas, esquinas, recortes; la malla es opcional
**Fecha:** 2026-12-13
**Decisión:** el mapping se hace desde el celular del operador (botón **Mapear desde el celular**), como en Lazy Lighting, Visomapper o HappyMapper. Cada cara pasa a ser una **capa** con una forma de la biblioteca (rectángulo, círculo, triángulo, rombo o libre a toques) metida en 4 esquinas que la deforman con la misma homografía de la pared; las caras ya guardadas quedan como rectángulos. Cada capa elige su **contenido**: como siempre (`auto`: negro, la luz de RASTER VISUAL y el dibujo de TRAZO), negro, visuales o un arte del Estudio. Los **recortes** son las mismas formas en modo tapar luz; las máscaras viejas siguen funcionando. La pantalla avisa su forma (`calibration:viewport`) y el lienzo del celular la copia, para que el dedo caiga en el mismo lugar de la pared. Mientras se arrastra, el celular manda una **vista previa** (`calibration:preview`, una por cuadro) que el servidor valida y reenvía a las pantallas sin guardar; al soltar se guarda el montaje entero (`calibration:layout`), y eso mismo da deshacer y rehacer en el celular. Mientras se mapea (`calibration:mapping`), la pared muestra bordes, puntos y la capa elegida, y al salir (o si el celular se desconecta) todo eso desaparece. **Curvar** está apagado por defecto: el celular mueve una cuadrícula de 4×4 y la pantalla la pasa a su malla de 8×8. El mapa del espacio lleva la forma, el borde real y el contenido de cada capa, y los recortes. Las cuentas están en `packages/shared/layers.ts`; el editor, en `apps/controller/operador/mapear.ts`. Sin dependencias nuevas.
**Por qué:** el editor de teclado en la pantalla obliga a estar en el computador y no se parece a nada que el operador conozca; las apps de mapping del celular ya enseñaron el flujo (capas, esquinas, recortes). Guardar en cada movimiento escribía el disco decenas de veces por segundo; la vista previa deja la pared en vivo (meta < 100 ms) y guarda una sola vez. La malla queda opcional porque casi ninguna pared la necesita y confunde a quien empieza. El servidor sigue mandando: el celular solo propone el dibujo, y todo pasa por la misma validación que lo guardado.


## D-054 — Calma visual: casi negro fuera de los juegos y un muro LED de fondo, no de protagonista
**Fecha:** 2026-12-13
**Decisión:** fuera de los juegos (sala de espera, Inicio, Catálogo) el fondo es un casi negro con un poco de azul, token nuevo `--raster-ink: #05060A` en `docs/marca/tokens.css`; dentro de los juegos se sigue usando `--raster-black`. El muro LED se queda (le gusta al dueño), pero tenue y lento: celdas a 140 y 46 de 255 de luz (antes 235 y 95), ondas a la mitad de velocidad, un barrido cada 16 s (antes 6,5 s), estela y haz más suaves y 20 cuadros por segundo (antes 30, que además alivia el procesador). La cinta de abajo deja de ser una franja roja entera: fondo casi negro, texto gris, una línea roja arriba y la mitad de velocidad. El código de sala se sacude cada 14 s (antes 5,5 s).
**Por qué:** la pantalla se proyecta horas en un bar. Lo que estaba en primer plano era el fondo (colores saturados en casi toda la pared y un haz que barría cada 6 s) y competía con lo que sí hay que leer: el QR, la dirección y el código. Las reglas de los otros productos de Mamut (Tino, Portal, Antesala, Prodigia) coinciden: el color de marca en poco espacio, un solo protagonista, nada que se mueva rápido detrás de lo que se lee. **Ojo en el proyector:** un casi negro emite un poco de luz y puede marcar el borde de la imagen como un rectángulo tenue; si se nota en la pared, se vuelve a `--raster-black` (una línea en `apps/screen/style.css`, `.fx-bg`).

## D-055 — RISCO: ambiente con clima y física barata, inspirado en la sensación y no en el arte de otro juego
**Fecha:** 2026-12-14
**Decisión:** RISCO suma una capa de ambiente aparte (`apps/screen/invitados/risco/ambiente.ts`): lluvia que va y viene en un ciclo de unos 2,5 minutos, raíces y cadenas con física verlet que el personaje aparta, superficie del agua con resortes, goteras, polillas que huyen, haces de luz, fondo vivo (cadenas gigantes, luces lejanas, caídas de agua, una bandada) y un cuerpo que se estira y se aplasta con un resorte. Todo se dibuja con rectángulos lisos (sin mezcla "lighter" ni imágenes a pantalla completa) y nada de primer plano tapa el piso ni los peligros. Sin relámpagos.
**Por qué:** el dueño pidió la fluidez y el detalle de los fondos de Rain World. Se toma la sensación (mundo húmedo, cosas con peso, luz lenta), con arte, formas y nombres propios de RASTER, sin copiar personajes ni niveles. El PC del bar puede no tener gráfica: con la primera versión (haces con mezcla "lighter", viñeta y oscurecido a pantalla completa) el juego bajó de 44 a 21 cuadros por segundo en la prueba sin gráfica; con rellenos lisos quedó en 42 con aguacero. Las reglas de calma (D-054) prohíben destellos, por eso la lluvia no trae relámpagos.

## D-056 — Convertidor de YouTube en PULSO: temporal, aparte y apagable, por el servidor de RASTER
**Fecha:** 2026-12-14
**Decisión:** dentro de RASTER, PULSO puede bajar el audio de la canción elegida en YouTube (botón BAJAR AUDIO en "tu canción"). Lo baja el servidor de RASTER (`server/youtube/youtube.ts`, rutas `/youtube/estado` y `/youtube/audio?id=`) usando un servidor público de Invidious para conocer los formatos y bajando de YouTube en pedazos de 1 MB. Sale en M4A (o WebM) sin recomprimir: PULSO lo decodifica igual que un MP3, así que no se suma un codificador. Se apaga con `RASTER_YOUTUBE=no` (o `YOUTUBE_ON`) en RASTER, o `YT_DESCARGA=false` en PULSO; se quita borrando la carpeta, su línea en `server/index.ts`, el proxy `/youtube/` de Vite y el bloque `<youtube-descarga>` de PULSO.
**Por qué:** lo pidió el dueño (2026-12-13) mientras RASTER no se cobre; **cuando se cobre se quita** y se usa un catálogo propio de música (bajar audio de YouTube va contra sus condiciones de uso; con RASTER gratis y en prueba el dueño lo acepta, cobrando no). El navegador no puede bajar de YouTube directo (no deja leer el audio desde otra página), por eso va por el servidor. Es la única función que necesita internet: sin internet el botón avisa y PULSO sigue con el audio cargado a mano, como siempre. Seguridad: el servidor solo recibe un id de video de 11 letras (nunca una dirección), solo baja de `*.googlevideo.com` por https, con tope de 60 MB y una descarga a la vez.

## D-057 — Modelos glTF en el Objeto 3D: lector propio, solo la forma, para medir y alinear
**Fecha:** 2026-12-14
**Decisión:** el Objeto 3D acepta un modelo glTF 2.0 (`.glb`, o `.gltf` con los datos dentro). `packages/shared/gltf.ts` lo lee sin librerías: posiciones y triángulos con las transformaciones de los nodos (materiales, texturas y animaciones se ignoran). El modelo pone las medidas de su caja (glTF va en metros: ×100 a cm) y el nombre, y se dibuja proyectado con la matriz del proyector como un solo trazo de "aristas de forma" (bordes y quiebres de más de 35°, como mucho 3000), en magenta, para alinear las marcas a ojo. No se guarda en el montaje: las caras que se crean siguen siendo las de la caja.
**Por qué:** la Etapa 8 pide importar de Blender para el 3D de la Etapa 7, y ya se decidió no usar Three.js (D-048); leer glTF es poco código y se prueba con un cubo armado a mano. Un `.gltf` con su `.bin` aparte se rechaza con un aviso (el navegador recibe un solo archivo). Topes (30 MB, 200 mil triángulos) por el PC sin gráfica. Guardar el modelo en el montaje (para sombras y relieve con la forma real) queda para cuando haga falta: hoy la caja alcanza y el montaje se mantiene liviano.

## D-058 — Escaneo con la webcam de la pantalla: la foto se endereza en la pantalla y viaja ya chica
**Fecha:** 2026-12-14
**Decisión:** el panel pide `scan:webcam`; el servidor prende las marcas y manda `scan:capture` a las pantallas; la pantalla abre la webcam de su equipo (`apps/screen/calibration/webcam.ts`), espera 1,5 s a que ajuste la luz, saca un cuadro, busca las marcas y endereza con el mismo `scan.ts` del celular, y devuelve solo la foto enderezada (320 × 180, 230 KB) con `scan:webcam-result`. El servidor revisa el tamaño exacto (`server/calibration/webcam.ts`), se la pasa al panel que la pidió y apaga las marcas. Un escaneo a la vez, con 30 s de espera como mucho. Si hay varias cámaras se prueban (hasta 4) hasta que una vea las marcas.
**Por qué:** la webcam USB va conectada al PC del proyector, no al celular, y la foto entera no tiene por qué viajar: se endereza donde se saca. Sin dependencias nuevas. La cámara se apaga apenas termina (nada queda grabando). En el APK de Android el WebView solo concede el micrófono: dar la cámara (y las webcams USB en Android, que dependen del equipo) queda para cuando haga falta.

## D-059 — Escaneo inteligente: revisado, pero todavía no se suma
**Fecha:** 2026-12-14
**Decisión:** la IA del escaneo (paso 4 de la Etapa 9) queda definida pero sin construir. Cuando se haga: Depth Anything V2 **Small** int8 (27 MB, Apache-2.0) para la profundidad y **MobileSAM** fp16 (31 MB, pesos Apache-2.0) para separar objetos, con ONNX Runtime Web (MIT), corriendo en la pantalla y no en el celular, como paquete de unos 70 a 80 MB que se baja una vez desde la tienda (nunca dentro del APK ni del `.exe`). SlimSAM queda fuera hasta confirmar su licencia; SAM 2.1 tiny pesa el doble sin hacer falta.
**Por qué:** la prioridad es que lo que hay funcione con equipos reales (producto mínimo) y el escaneo clásico todavía no se probó con una pared de verdad: las fotos donde se equivoque (paso 5) dirán si la IA hace falta y para qué. Es una dependencia pesada, y por regla entra explicada y con el sí del dueño. Detalle y fuentes: `docs/investigacion/2026-12-14-escaneo-inteligente-licencias-y-peso.md`.

## D-060 — Lugar en la nube: la pantalla sube el lugar entero con la cuenta; la base decide quién puede
**Fecha:** 2026-12-14
**Decisión:** primer dato del modo online después de la cuenta. El servidor de RASTER entrega el lugar entero como lo guarda (`calibration:export`: efectos, montaje activo y montajes) y lo reemplaza por uno bajado (`calibration:import`, validado parte por parte igual que el archivo, sin tocar nada si no trae montajes que sirvan). La pantalla, que es la que tiene la sesión, habla con Supabase directo por su API (`apps/screen/account/venues.ts`, sin `supabase-js`, como D-027): tabla `venues` (dueño, nombre, `data` jsonb de hasta 1 MB, único por dueño y nombre). Reglas de la base (`20261214_lugares.sql`): cada quien ve y borra lo suyo; guardar y cambiar solo con plan Pro (`public.es_pro()`). En el panel de la cuenta, solo con Pro: "Guardar este lugar" y "Traer de la nube" (traer pide confirmar, porque reemplaza lo de este equipo).
**Por qué:** es lo segundo de la lista del modo online y lo que más sirve a un bar con varios equipos o que cambia de equipo. La tabla `venues` de `20261204000000_inicial.sql` (que nunca se aplicó) se reemplaza por esta, alineada con la tabla `profiles` que sí está aplicada. El servidor no habla con Supabase: así no guarda sesiones ni claves de nadie, y sin internet todo sigue igual. **La migración no se aplicó a la base real** (es tocar la base del dueño): queda pendiente de su sí.

## D-061 — Resultados en la nube: los sube la pantalla de la sala, con cola sin internet
**Fecha:** 2026-12-14
**Decisión:** al terminar una partida de Estela o TRAZO, el servidor manda `match:result` (juego, hora y jugadores con puntos, rondas y si ganó) solo a la pantalla de esa sala, así no se sube dos veces. Si la cuenta de esa pantalla es Pro, se guarda en una cola local (hasta 300 partidas) y se sube por la API de la base en tandas de 50 (`apps/screen/account/results.ts`); sin internet queda en la cola y se reintenta en la próxima partida, cada 5 minutos y al abrir los récords. Sin internet se usa el último plan conocido de esa cuenta. La tabla `match_results` (`20261214_resultados.sql`) guarda el lugar por nombre; cada quien ve y borra lo suyo, anotar solo con Pro. En Cuenta, "Ver récords" muestra los 5 mejores puntajes (uno por persona y juego) de las últimas 500 partidas.
**Por qué:** es lo tercero del modo online y no necesita al dueño para construirse. Los nombres que suben son los apodos de las mesas, a la cuenta del mismo lugar donde se jugó. El servidor sigue sin hablar con Supabase (D-060) y la tabla de la noche local no cambia. **La migración no se aplicó a la base real**: pendiente del sí del dueño, después de la de lugares (usa `public.es_pro()`).

## D-062 — Modo liviano: por equipo, solo o a mano, y quita adornos, no juego
**Fecha:** 2026-12-14
**Decisión:** la pantalla tiene un modo liviano para aparatos débiles (`apps/screen/lite.ts`). Quita lo que solo adorna (fondo de muro LED, barrido CRT, cintas, animaciones de CSS: lo mismo que "efectos apagados"), dibuja el campo de los juegos a tres cuartos de resolución (nunca más de 1 pixel por pixel de pantalla), baja las visuales de ~30 a ~20 cuadros por segundo y avisa a los invitados con `raster-lite` (RISCO: menos lluvia, sin haces de luz ni polillas). Se guarda en el equipo (`localStorage["raster-liviano"]`), no en el lugar. Si nadie lo eligió, se prende solo en equipos de 2 núcleos o 2 GB, o si los primeros 8 s van a menos de 30 cuadros por segundo (mediana), con un aviso corto; se cambia en la pausa ("Modo liviano") o con `?liviano`. En pruebas automáticas no se prende solo.
**Por qué:** lo pidió el dueño para el final (2026-12-05), pensando en el proyector Android y el PC sin tarjeta de video. Es por equipo porque en un mismo bar puede haber uno fuerte y uno débil; "efectos apagados" (desde el panel) sigue siendo del lugar. No cambia reglas ni tiempos de los juegos: el servidor manda igual y la latencia no cambia; solo se dibuja menos.

## D-063 — Comunidad y archivo .raster: se comparten datos, se publica con Pro y todo pasa por moderación
**Fecha:** 2026-12-14
**Decisión:** pedido del dueño ("el apartado de la comunidad… un tipo de archivo que capture las cosas"). Dos partes:
- **Archivo `.raster`** (`packages/shared/pack.ts`): una creación entera en un solo archivo: `RASTERPK` + versión + manifiesto JSON (tipo, nombre, autor, fecha, datos) + los archivos que usa. Por ahora dos tipos: **arte** del Estudio (con su imagen, video o Lottie; el horario no viaja) y **lugar** (todos los montajes). Solo datos, nunca código (D-035): al abrirlo, cada archivo se reconoce por sus bytes y el arte se limpia como el que sube el panel; un lugar pide confirmar porque reemplaza la calibración. Hasta 45 MB. El servidor lo arma (`GET /paquete/arte/<id>`, `GET /paquete/lugar`) y lo abre (`POST /paquete/abrir`, con la clave del panel o la ficha que la pantalla recibe al saludar). Funciona sin internet: se pasa por USB o por mensaje.
- **Comunidad** (Inicio > Comunidad, `apps/screen/account/community*.ts`): Explorar (tarjetas con vista previa dibujada como muro de LED, filtro por tipo y búsqueda), Traer a mi RASTER (baja el `.raster` y lo abre en el Estudio de ese equipo), Publicar (un arte del Estudio con nombre, firma, descripción, licencia CC BY, CC0 o "solo RASTER", y la declaración de que es propio), Lo mío (estado y motivo si no se aprobó), Por revisar (solo moderadores) y Archivo .raster. Se maneja con mouse, teclado o mando. En Supabase (`20261214_comunidad.sql`): tabla `community_items` y depósito privado `comunidad` con una carpeta por cuenta. Ver lo publicado: cualquiera, con o sin cuenta. Publicar: Pro, siempre "en revisión", hasta 10 en revisión a la vez. Sale al público solo si un moderador lo aprueba (`profiles.moderador`, que solo se cambia desde la base). Las descargas se cuentan con una función de la base.
**Por qué:** la comunidad estaba anotada como idea para después del producto mínimo (PENDIENTES); el dueño la pidió ahora. Se empieza por los artes del Estudio porque ya existen y son datos; los niveles de PULSO, las recetas de RISCO y los temas usan el mismo archivo cuando lleguen (se suma un tipo). Lugares no se publican en la comunidad: la calibración de una pared no le sirve a otra, pero sí se pasan en archivo. Explorar sin cuenta ayuda a vender (y sirve después para una galería en la web); publicar con Pro sigue D-036. La moderación previa es lo mínimo para un producto que se proyecta en lugares públicos. El servidor sigue sin hablar con Supabase (D-060): lo hace la pantalla con su sesión.

## D-064 — Consola: se juega solo si se entra en "¿Quién juega?"
**Fecha:** 2026-12-14
**Decisión:** pedido del dueño ("una calibración para cuando haya varios controles conectados, o se juegue uno en control y otro en teclado"). En modo consola, antes de Estela o TRAZO sale **"¿Quién juega?"** (`apps/screen/modes/lineup.ts`):
- Hay una tarjeta por cada mando conectado y por cada mitad del teclado (flechas y WASD). Las del teclado solo salen en equipos con mouse o si ya se usó el teclado.
- Los celulares que entraron con el QR se listan solos.
- El aparato que eligió el juego ya entra.
- Los demás entran con su A: A en el mando, Enter en las flechas, Espacio en WASD.
- Se sale con B en el mando, Retroceso en las flechas y Q en WASD.
- Si alguien que ya está adentro aprieta A, la partida empieza. Si alguien recién entró, se espera a que el servidor lo tenga, hasta 3 s.
- Mientras se aprieta algo en un aparato, su tarjeta se marca: así se sabe cuál de dos mandos iguales es cuál.
- Los que entran siguen adentro entre partidas hasta salir de la consola. Los juegos invitados no cambian.

**Por qué:** antes cada mando conectado entraba solo, y el teclado entraba con solo moverse por el menú. Así quedaban jugadores fantasma: un mando en la mesa o "Flechas" en Estela. Y no había forma de saber qué mando era cuál. Es el "aprieta A para unirte" de las consolas: un botón más para quien juega solo, a cambio de que nunca entre nadie que no quiere.

## D-065 — Arte en la pantalla: el Estudio se maneja sin celular, y trae arte de muestra
**Fecha:** 2026-12-14
**Decisión:** pedido del dueño ("has como arte de raster, falta ese botón, con el editor y todo, para subir imágenes"). El inicio de la pantalla tiene **Arte** (`apps/screen/studio/art-panel.ts`): subir imagen, video o animación, escribir un cartel, editar nombre, texto, efecto, color, tamaño y cuánto sigue la música con una vista previa como muro de LED, borrar (con confirmación), publicar en la comunidad y proyectar (pasa a Modo Fiesta con el arte en la pared). Se maneja con mouse, teclado o mando.
- La pantalla ya era de confianza para calibrar (`canCalibrate`): ahora también puede editar el Estudio (`studio:art`, `studio:delete`, `visual:set`) y subir a `POST /estudio/subir` con la ficha que recibe al saludar (`x-raster-pantalla`), sin la clave del panel. Los celulares de los jugadores siguen sin poder.
- **Arte de muestra:** seis imágenes dibujadas en código (`scripts/arte-muestra.mjs`: ondas, rayo, corazón, ecualizador, estrella, ojo) y dos carteles, en `apps/screen/public/muestras/`. Un botón las sube al Estudio; las que ya están (por nombre) no se repiten.
- En la versión web (`/jugar/`) Arte no sale, como la comunidad.
**Por qué:** en casa o en un bar chico no siempre está el celular del operador a mano, y el PC conectado al proyector ya tiene mouse. La pantalla es la que proyecta: no gana permisos que no tuviera ya al calibrar. El arte de muestra sirve para probar el Estudio y la comunidad sin tener que diseñar nada, y como ejemplo de lo que se puede subir.

## D-066 — RISCO: mundo abierto de nueve escenas y vista 2.5D con la perspectiva de la caja real
**Fecha:** 2026-12-14
**Decisión:** pedido del dueño ("más niveles, más mecánicas, más biomas… escenas o mapa de un mundo abierto 2D que pueda transmutar a 2.5D, para probar los objetos 3D"). RISCO tiene dos juegos que se eligen en la portada: **Mundo abierto** (nuevo, el que sale primero) y **Subida** (la de siempre, hecha con la pared).
- **El mundo** (`packages/games/risco/world.ts`): 3 × 3 escenas del tamaño de la pantalla, conectadas por los lados, por huecos del techo y del piso. Se pasa a la vecina con el mismo impulso. "Tu pared" es el centro. La Selva (Espesura y Copa), la Brasa (Fragua y Horno) y el Neón (Avenida y Azotea) guardan un sello cada una; con los tres se abre la puerta de La cumbre, donde está la bandera. Al morir se reaparece en el último piso seguro que se pisó, aunque sea en otra escena. Hay un mapa chico de 3 × 3 en la esquina.
- **Mecánicas nuevas** (en la física, probadas): hongo o resorte (despide unos 5 bloques y devuelve el doble salto y el dash), enredadera (se trepa con arriba o agarrar, sin cansarse), corriente de aire o de calor (sube sola y devuelve el dash), lava (mata) y chorros de fuego (se prenden y se apagan, y avisan antes de prenderse). Los bordes de una sala pueden quedar abiertos (`Room.open`).
- **Biomas:** cada uno tiñe el fondo y los bloques con un color de la marca, más oscuro que el azul para que se lea lo que se pisa. El peligro sigue rojo, el fragmento ámbar y el cristal magenta. El sello es un anillo blanco con centro azul, para que no se confunda con ellos.
- **La pared real y la caja 3D:** el mapa del espacio trae ahora las cajas del Objeto 3D (`solidos`, con sus 8 esquinas). En "Tu pared", lo trazado y cada caja entran como bloques con un fragmento encima. Nunca tapan el pasillo del piso ni la enredadera, así la escena siempre se cruza.
- **Vista 2.5D** (V en el teclado, Select en el mando): los bloques ganan tapa y costado, corridos 10 px hacia donde va el fondo. Si hay una caja del Objeto 3D, esa dirección sale de la caja: de sus esquinas de adelante a las de atrás, ya en la pared enderezada. Así lo dibujado tiene la misma perspectiva que la caja real. Pasa de una vista a la otra en 0,6 s y se recuerda en el equipo.
**Por qué:** la subida en línea se agotaba rápido. Un mundo con ramas da más para explorar sin hacer el juego más difícil para quien recién empieza: cada rama enseña su mecánica. Las escenas son a mano, porque un nivel diseñado se siente mejor que uno armado al azar. El comprobador con la física de verdad garantiza que todo se puede recorrer (`pnpm test:paredes`). La vista 2.5D es la forma más barata de "probar los objetos 3D" en un juego: no necesita un motor 3D, son siluetas corridas. Con la perspectiva tomada de la caja medida, el mundo dibujado y la caja real se ven como una sola cosa desde el lugar del proyector. Lo plegado de verdad (pasar de la pared a la mesa) sigue siendo R6 (D-038).

## D-067 — Perfil del jugador: una tarjeta hecha de piezas de RASTER, como la Placa de Prodigia
**Fecha:** 2026-12-14
**Decisión:** pedido del dueño ("personalización de perfil al estilo de Discord", tomando el motor de Prodigia). Se diseña como la **Etapa 10** del ROADMAP (`docs/PERFIL.md`):
- La tarjeta tiene avatar de píxeles (8×8 o 12×12), marco, color de la marca, letra del nombre, banner, hasta 3 insignias y una entrada a la sala.
- Como en la Placa de Prodigia (`calibra-proyecto`), el perfil guarda **slugs**, no estilos. Hay un catálogo único en código, y el editor es lógica pura que dice qué tienes y cómo se consigue lo que no.
- El celular manda la tarjeta al unirse y **el servidor la valida contra el catálogo**. Lo que no cuadra vuelve al valor de base.
- Sin cuenta, la tarjeta se guarda en el celular. Con cuenta, en `profiles`. Las insignias solo las da el servidor.
- Por ahora no hay monedas, rarezas con precio ni tienda de cosméticos.
**Por qué:** la pared es de todos. Si cada quien pudiera poner colores o imágenes libres, se rompería la marca y la regla de calma (D-054). Con piezas hechas por RASTER se puede personalizar sin ese riesgo. Validar en el servidor sigue "el servidor manda". La tarjeta viaja una sola vez, al unirse, y pesa unos 100 bytes, así que no toca la latencia. La economía de Prodigia necesita un producto con mucha gente jugando todos los días, y eso no es RASTER hoy.

## D-068 — Multijugador en línea: anfitrión que manda, relé que solo pasa mensajes, piezas apagadas
**Fecha:** 2026-12-14
**Decisión:** pedido del dueño: "la estructura para el multijugador online, aunque todavía no se pueda usar". Se diseña en `docs/ONLINE.md` y se dejan apagadas las piezas que no dependen de la red, en `packages/shared/netplay.ts`, con pruebas:
- **Topología:** el servidor de RASTER de un lugar es el **anfitrión** y corre la partida (D-002). El otro lugar, o un celular con datos móviles, se conecta a través de un **relé**: el mismo servidor de RASTER publicado en la nube con `RASTER_ROLE=relay`. El relé solo pasa mensajes.
- **Qué viaja:** hacia el anfitrión, solo intenciones; de vuelta, fotos de la partida. Todo mensaje pasa por `readEnvelope` antes de usarse.
- **Supabase** solo guarda la sala publicada (D-018).
- **Para unirse:** un código de 6 letras que se leen de lejos.
- **Encendido:** solo con `RASTER_NETPLAY=1`, un relé y el plan Pro.
**Por qué:** un anfitrión que manda mantiene la regla de siempre y deja la red local intacta. El relé evita pelear con el NAT de cada lugar, que es lo que más falla con WebRTC entre bares. Además es el mismo programa, así que no suma ninguna dependencia.
**Alternativas que se descartaron:**
- WebRTC directo entre lugares: necesita servidores STUN/TURN y falla detrás de routers de bar.
- Supabase Realtime para la partida: suma saltos y ya se descartó en D-018.
- Lockstep, donde los dos simulan: cualquier diferencia de cálculo separa las partidas, y obliga a esperar al más lento.
**Falta (necesita el sí del dueño):**
- publicar el relé en la nube;
- aplicar la tabla `online_rooms`.

## D-069 — Un sexto botón: B (en TRAZO, saltar) para que arriba y abajo apunten
**Fecha:** 2026-12-14
**Decisión:** las acciones del control pasan a ser `up`, `down`, `left`, `right`, `a` y **`b`**. Cada juego dice cuáles usa (`buttons` en el estado del jugador), así que los demás juegos no cambian: el celular solo muestra B si el juego la pide.
- En TRAZO, B salta y A ataca; ↑ y ↓ apuntan; ↓ + B baja de la plataforma.
- **Celular:** un segundo botón redondo.
- **Mando:** A o LB saltan; X, B, RB o RT atacan.
- **Teclado:** TRAZO tiene su propio mapa (`TRAZO_KEYS` en `apps/screen/input/pads.ts`). Flechas + Z salta y X ataca; WASD + Espacio salta y J ataca.
**Por qué:** el dueño pidió apuntar y dijo que saltar y disparar no estaban bien hechos en el teclado ni en el mando. Con ↑ para saltar no se podía apuntar arriba sin saltar, y en el teclado saltar y atacar caían en la misma mano. Un botón más es el cambio más chico que lo arregla. El servidor sigue recibiendo solo intenciones (D-002).
**Alternativas que se descartaron:**
- Apuntar con el stick derecho del mando: el celular y el teclado no lo tienen.
- Mantener A para apuntar: se confunde con disparar.

## D-070 — TRAZO: un lugar por tramo de oleadas, cada uno con lo suyo que estorba
**Fecha:** 2026-12-14
**Decisión:** la partida de TRAZO pasa por tres lugares (biomas): ciudad (oleadas 1–3), bosque (4–6) y fundición (7–10). Cada lugar cambia el fondo pintado y trae una cosa que estorba: escombros que caen, troncos que ruedan y chorros de fuego. El bosque suma la saltarina y la fundición la voladora.
- El bioma sale de la oleada (`biomeOf` en la lógica). No es una elección del operador ni depende del montaje.
- Lo que estorba es lógica del servidor, determinista como el resto (D-002). La pantalla solo lo dibuja (`apps/screen/scenes/trazo-world.ts`).
- Sale solo en la pared y cerca de algún héroe. Siempre avisa antes, sin destellos (D-054). Quita vidas a los héroes y no a las sombras, como los peligros del montaje.
**Por qué:** el dueño pidió biomas, NPC diferentes y cosas que estorben. Atarlos a los tramos de oleadas hace que la partida avance de lugar sin menús nuevos: cada 3 oleadas cambia algo que se nota en la pared del bar. El aviso antes de cada golpe mantiene la regla de que todo lo que pega se ve venir.
**Alternativas que se descartaron:**
- Elegir el bioma al empezar: un paso más antes de jugar, y la partida se vería igual de principio a fin.
- Obstáculos en todas las superficies: en las caras de la caja hay poco lugar y se volverían injustos. Queda en pendiente.
- Que también maten sombras: tienta, pero confunde quién sumó los puntos.

## D-071 — TRAZO todos contra todos: rondas de una vida, el primero a 3, armas del cielo
**Fecha:** 2026-12-14
**Decisión:** TRAZO tiene un segundo modo, `vs`, además del cooperativo. Se elige en la pantalla en un segundo paso ("¿Cómo juegan?") cuando hay 2 o más jugadores.
- La lógica es la misma, con el modo en el estado: `createState(..., mode)`. Con menos de 2 jugadores el modo vuelve solo a `coop`.
- Las fases se reusan: `wave` es la ronda en juego y `rest` el respiro entre rondas.
- Cada ronda: una vida por jugador; gana el último en pie; empate si caen todos a la vez; la partida la gana el primero en ganar 3.
- No hay sombras: las armas caen del cielo. Los golpes, balas y explosiones de un jugador tumban a los otros. Lo que uno dispara no le pega a él, menos la explosión (fuego amigo, D-069).
- El lugar rota en cada ronda (ciudad, bosque, fundición, D-070).
- `screen:start` lleva `vs: true`; el panel del operador sigue empezando el cooperativo.
**Por qué:** el dueño lo pidió, y es el corazón de la referencia (Stick Fight). Rondas cortas a "el último en pie" funcionan en un bar: cada ronda dura segundos, se entiende sin explicar y el que pierde vuelve enseguida. Reusar las fases evita otro bucle de juego y mantiene todo determinista y en el servidor (D-002).
**Alternativas que se descartaron:**
- Vidas compartidas o puntos por tiempo: más difícil de leer desde lejos.
- Equipos 2 contra 2: queda para después, cuando se pruebe el VS simple con gente.
- Un botón en el panel del operador para el VS: por ahora la elección está donde se elige el montaje, en la pantalla.

## D-072 — ORUGA (tanques 2D): artillería en tiempo real sobre el montaje, con tierra que se rompe
**Fecha:** 2026-12-14
**Decisión:** el juego de tanques que pidió el dueño se diseña así (`docs/juegos/ORUGA.md`; el nombre es provisorio):
- **Tiempo real, no por turnos.** Todos se mueven y disparan a la vez. Se apunta con ↑ ↓ (el cañón tiene inercia) y la fuerza es una barra que sube y baja sola mientras se mantiene A.
- **Por rondas**, como TRAZO todos contra todos (D-071): gana el último en pie y la partida el primero en ganar 3.
- Corre **sobre las superficies del montaje**, con la geometría de TRAZO, que se mueve a un módulo compartido antes de empezar.
- **La tierra se rompe:** lomas por columna en el piso de la pared, más los huecos del taladro. Los objetos reales del montaje no se rompen.
- El cráter viaja como evento, no en cada cuadro.
**Por qué:** en un bar nadie quiere esperar su turno mirando, y una partida de 4 por turnos dura demasiado. Reusar la geometría y el lenguaje visual de TRAZO hace que el segundo juego de volumen cueste la mitad. No romper los objetos reales mantiene la proyección calzada sobre ellos.
**Alternativas que se descartaron:**
- Por turnos: puede volver después como modo.
- Terreno de píxeles: demasiado pesado sin tarjeta gráfica.
- Romper los objetos del montaje.
- Viento.

## D-073 — ORUGA: apuntar aparte de andar (stick derecho o mouse), sin resorte y sin salto
**Fecha:** 2026-12-14
**Decisión:** después de probarlo con mando y teclado, el dueño pidió que el cañón se apunte aparte y que el tanque no salte. Queda así:
- **Intención nueva `player:aim`:** un ángulo en la pared. La manda la pantalla, desde el stick derecho de un mando o el mouse; el servidor decide la elevación y hacia dónde mira el tanque.
  - Es una intención como "izquierda" o "A", no una posición ni un resultado, así que se respeta "el servidor manda".
  - El celular no la usa: apunta con ↑ ↓.
- **Mando:** el stick izquierdo y la cruz solo andan.
- **Teclado:** ↑ ↓ siguen apuntando, porque son teclas aparte de ← →.
- **El cañón sigue al objetivo suave y sin pasarse:** se sacó el resorte que se pasaba y volvía (D-072).
- **B sin poder cambia entre el cañón y el arma de caja**, y la otra queda guardada.
- **El poder "salto" pasa a "turbo":** más rápido y trepa más empinado.
- **Para no quedar atrapado en un cráter** sin saltar, las cuestas empinadas (hasta 3,2 de alto por 1 de ancho) se suben despacio; un escalón más alto no.
**Por qué:** apuntar con la misma palanca con que se anda movía el cañón sin querer, y el resorte lo hacía impredecible. Además, "un tanque no salta".
**Alternativas que se descartaron:**
- **Teclas raras para apuntar en el teclado:** ↑ ↓ ya están separadas de ← →.
- **B sin poder no hace nada:** un botón muerto confunde.
- **Túneles para salir de un cráter:** más complejo que trepar despacio.

## D-074 — Jugar con un amigo por VPN: la pantalla del otro entra a la sala del anfitrión
**Fecha:** 2026-12-14
**Decisión:** antes del relé en la nube (D-068), el online va **por una VPN** que ya tengan los dos: Tailscale, ZeroTier, Radmin, Hamachi o WireGuard.
- **Cómo funciona:**
  - Uno es el anfitrión y su servidor corre la partida, como siempre.
  - La pantalla del amigo se conecta a ese servidor por la dirección de la VPN y entra a la sala que ya existe, con su código.
  - Los mandos y el teclado del amigo juegan como jugadores más: solo mandan intenciones (D-002).
  - Los celulares de la casa del amigo entran si también tienen la VPN; si no, juegan con mando.
- **Cómo se abre:**
  - desde su RASTER: Catálogo > **Con un amigo** > dirección y sala (queda `?servidor=IP:puerto&sala=ABCD`). La página sale de su equipo y solo la conexión va al anfitrión;
  - desde un navegador, sin instalar nada: `http://IP:puerto/?sala=ABCD&remota=1`.
- **La pantalla remota:**
  - no toma las esquinas, recortes ni máscaras de la pared del anfitrión (son de allá). Sí toma las caras y los objetos, que son el mapa del juego;
  - no manda el tamaño de su ventana ni guarda la sala;
  - muestra arriba "Conectado a IP · 42 ms", con borde verde hasta 80 ms, ámbar hasta 150 y rojo más.
  - Si la sala no existe, avisa y no crea otra.
- **El servidor:**
  - detecta la dirección de la VPN (por el nombre del adaptador o por su rango: 100.64/10 de Tailscale, 26/8 de Radmin, 25/8 de Hamachi) y la da en el saludo;
  - contesta `net:ping`;
  - al llegar una pantalla, vuelve a mandar todo (la estela, la tierra de ORUGA).
- **Red medida** (`scripts/medir-red.mjs`, 4 jugadores):
  - una pantalla recibe unos 50 mensajes por segundo y 0,65 a 0,9 Mbit/s;
  - con compresión de los mensajes de más de 1 kB (`perMessageDeflate`, encendida en el servidor) baja a 0,25 a 0,3 Mbit/s;
  - los mensajes al celular son chicos y no se comprimen.
**Por qué:** el dueño quiere "dejar el online por VPN funcionando" antes de comprar un servidor. Con una VPN, los dos equipos se ven directo: no hace falta relé ni nube, y no cambia nada de la red local.
**Alternativas que se descartaron:**
- **Esperar el relé de D-068:** necesita un servidor pagado.
- **Que la pantalla del amigo corra su propia partida y se sincronice:** dos servidores que mandan rompen D-002.
- **Comprimir todo:** lo chico no gana y suma trabajo.

## D-075 — Identidad de los juegos propios: dibujo SVG, "¿Quién juega?" como pantalla principal y nombres a elección del dueño

**Fecha:** 2026-12-14
**Contexto:** el dueño dijo que Estela, TRAZO, ORUGA y RISCO "se ven genéricos": en el catálogo solo tenían una letra grande sobre un degradado, y al elegirlos se pasaba directo a "¿Quién juega?".
**Decisión:**
- Cada juego propio tiene un dibujo en SVG dentro del código (`apps/screen/modes/game-art.ts`). Es liviano, se ve nítido en cualquier pared, no hay archivos que cargar y no se usa ninguna dependencia.
- "¿Quién juega?" funciona como la pantalla principal del juego: dibujo, nombre con la letra propia del juego y una frase.
- La intro es corta y en CSS (menos de un segundo, sin destellos, D-054). Sale al abrir esa pantalla y no dentro del juego, para no tapar la cuenta ni "RONDA 1", que manda el servidor.
- Los nombres nuevos quedan propuestos en `docs/juegos/IDENTIDAD.md`. Cambiar un nombre es una decisión de marca del dueño.
**Alternativas descartadas:** imágenes PNG o video por juego (pesan y se ven borrosos en paredes grandes); una intro de varios segundos al empezar la partida (choca con las fases del servidor y demora a quien ya quiere jugar).

## D-076 — TRAZO: las explosiones rompen solo lo pintado

**Fecha:** 2026-12-14
**Contexto:** el dueño pidió que las armas de TRAZO deformen el entorno, "no todo, algo lógico".
**Decisión:**
- Las explosiones abren huecos en las repisas que pinta el juego (marca `painted`), y los pedazos cortos se caen.
- Lo real del montaje nunca se rompe: es un objeto de verdad, y si se "rompiera" en la imagen la proyección dejaría de calzar con el objeto.
- Todo vuelve a armarse en cada oleada o ronda, para que el nivel no quede sin repisas.
- La lógica vive en el servidor (`breakLedges` y `rebuildLedges`). La pantalla solo redibuja la superficie que cambió.
**Alternativas descartadas:** romper también las torres (cambia mucho el nivel y es más difícil de leer de lejos; queda para después); destrucción permanente (se quedaría sin dónde pararse).


## D-077 — Modo consola: el celular también mueve los menús de la pantalla

**Fecha:** 2026-12-14
**Contexto:** en el modo consola, los menús de la pantalla ("¿Quién juega?", "¿Cómo juegan?", montaje, tienda, pausa y el catálogo) solo se movían con mando, teclado o mouse. Quien juega con el celular dependía de otro aparato para elegir.
**Decisión:**
- El servidor le reenvía a la pantalla cada botón de un celular conectado (`player:nav`), además de llevarlo al juego como siempre. La pantalla lo usa **solo en el modo consola y con un menú abierto**. En partida lo ignora, y en el Modo Fiesta también (ahí manda el panel del operador).
- Cualquier celular de la sala puede mover el menú, igual que cualquier mando.
- El control que entró con el QR de casa (`casa=1`) muestra, fuera de partida o en pausa, la cruz completa, A ("Elegir") y B ("Volver").
- Dentro de "¿Quién juega?" el celular ya está adentro: A empieza y B vuelve al catálogo.
**Alternativas descartadas:** que solo el jugador 1 maneje el menú (con varios celulares, cualquiera puede querer elegir, como con los mandos); que el servidor decida si la pantalla está en un menú (no lo sabe: los menús son de la pantalla).


## D-078 — Versión para Linux: tar.gz desde Windows, AppImage desde Linux

**Fecha:** 2026-12-15
**Contexto:** el dueño confirmó preparar la versión para Linux (Steam Deck como caja de RASTER y, más adelante, Steam).
**Decisión:**
- La misma app de Electron (`apps/desktop`) con objetivo `linux`: `RASTER-<versión>-linux-x64.tar.gz` (se arma desde Windows con `pnpm --filter ./apps/desktop run pack:linux`, después de `pnpm build`) y AppImage (solo desde Linux: `electron-builder --linux AppImage`; en Windows falta `mksquashfs`).
- El servidor es JavaScript puro, sin módulos nativos, así que corre igual en Linux.
- No se publica todavía: se prueba primero en un Linux o en el Steam Deck (pendiente del dueño). La landing no muestra la descarga hasta que exista en una versión publicada.
**Alternativas descartadas:**
- solo el `.exe` con Proton en el Steam Deck (sirve para probar, pero agrega una capa más y no da una versión para mini PC con Linux);
- apagar el sandbox de Chromium para que arranque en cualquier Linux: baja la seguridad, y los juegos invitados son código web de otros.


## D-079 — Que el celular no se apague: wakeLock con HTTPS, video mudo sin HTTPS

**Fecha:** 2026-12-15
**Contexto:** mientras se juega, la pantalla del celular se apaga sola (a los 30 s o al minuto, según el celular) porque nadie toca el vidrio durante un rato: esperando en la sala, mirando la pared. El bloqueo de pantalla del navegador (`navigator.wakeLock`) solo existe en páginas seguras (HTTPS), y en la red local RASTER va por HTTP.
**Decisión:**
- `apps/controller/keep-awake.ts`: si hay `wakeLock`, se usa ese. Si no hay o el navegador lo niega, se reproduce en bucle un video negro de 16×16, mudo, de 2 s (`apps/controller/assets/awake.webm` y `.mp4`, menos de 2 KB y dentro del código). Mientras un video se reproduce, el navegador no apaga la pantalla. Es la técnica de NoSleep.js, sin la dependencia.
- El video es mudo para no quitarle el audio a la música del celular. Está en la página, con 1 px y casi transparente, porque uno escondido no cuenta.
- Empieza con el primer toque (los navegadores solo dejan reproducir dentro de uno) y se vuelve a pedir al volver a la pestaña.
**Alternativas descartadas:**
- HTTPS en la red local: hace falta un certificado que el celular acepte sin avisos, y hoy no lo hay;
- la dependencia NoSleep.js: son 30 líneas y dos videos chicos.
**Riesgo:** algunos celulares podrían no respetar el video mudo. Se confirma con celulares reales (pendiente del dueño).


## D-080 — La clave del panel en la pared con la tecla O, en una ventana de la app de computador

**Fecha:** 2026-12-15
**Contexto:** con un solo monitor (un mini PC o la laptop conectada al proyector en "duplicar"), la dirección y la clave del panel del operador solo salían en la consola, y RASTER instalado no la muestra. Sin el panel, el Modo Fiesta no se maneja. Android ya lo resolvía con el botón de menú del control remoto (20 s en la pantalla).
**Decisión:**
- La tecla **O**, en el Inicio o en el Modo Fiesta, muestra en la pared una tarjeta con el QR del panel, la dirección corta y la clave durante 20 s. Se cierra con Esc, O o Retroceso. En el catálogo de consola la O no hace nada, porque es de los juegos.
- **La tarjeta no es parte de la página de la pantalla** (cambio del mismo día, tras la revisión de seguridad). La primera versión la pedía con `screen:operatorInfo` y el servidor solo contestaba a conexiones de `127.0.0.1`. Eso no bastaba: un juego de la tienda corre dentro de la pantalla, con el mismo origen, y una página web abierta en un navegador de ese computador también conecta desde `127.0.0.1`. Los dos podían pedir la clave.
- Ahora la tecla la atrapa la app de computador (`before-input-event` en `apps/desktop/main.mjs`), que llega del teclado de verdad y una página no puede fingir. La app le pide los datos al servidor por el evento interno del proceso `raster:operatorCard` (corren en el mismo proceso, sin red) y los muestra en una ventana propia (`apps/desktop/card/index.html`), sin foco y encima de la pared. La página de la pantalla nunca recibe la clave. `screen:operatorInfo` ya no existe.
- Fuera de la app (pantalla abierta en un navegador, desarrollo) la O solo avisa dónde está la clave: en la consola del servidor.
- La tarjeta avisa que se ve en la pared, igual que el diálogo de Android.
**Alternativas descartadas:**
- mandar la clave a toda pantalla al conectarse: cualquiera en la red que abriera la pantalla la tendría;
- mostrarla siempre en la sala de espera: la vería todo el bar;
- una clave fija impresa: no se puede cambiar si se filtra;
- pedirla por socket desde la página solo a `127.0.0.1` (la primera versión): los juegos invitados y cualquier página del mismo equipo la alcanzaban.
**Riesgo:** quien tenga el teclado del equipo puede ver la clave. Es el mismo acceso físico que ya da la consola o el control remoto en Android.


## D-081 — Arranque del computador desde el panel: abrir al prender y entrar a Modo Fiesta

**Fecha:** 2026-12-15
**Contexto:** Opción A de la Etapa 6, un mini PC fijo en el bar que arranca directo en RASTER, sin teclado. Hoy RASTER abre en el Inicio y solo si alguien lo abre.
**Decisión:**
- El panel del operador tiene un bloque **Este computador** con dos opciones: "Abrir RASTER al prender" y "Entrar directo a Modo Fiesta". Solo aparece cuando el servidor corre dentro de la app de computador (`RASTER_DESKTOP=1`, lo pone `apps/desktop/main.mjs`). En Android, en la web o en desarrollo no se muestra.
- El servidor lo guarda en `<datos>/arranque.json` (`server/startup/startup.ts`, que solo acepta los dos booleanos). Como la app de computador corre el servidor en su mismo proceso, se lo avisa con el evento `raster:startup` del proceso. No hace falta otro canal.
- La app de computador lo aplica: `app.setLoginItemSettings({ openAtLogin })` en Windows y macOS, solo instalada (en desarrollo no registra el Electron del repositorio). Al abrir, carga la pantalla con `?modo=fiesta` si está prendido.
**Alternativas descartadas:**
- una opción del instalador: no se puede cambiar después sin reinstalar;
- un acceso directo en la carpeta de inicio de Windows hecho a mano: es lo mismo que hace `setLoginItemSettings`, pero frágil;
- el modo kiosco del sistema (Windows "acceso asignado"): bloquea todo el equipo y es para otra etapa.
**Pendiente:** en Linux, abrir al prender lo hace el sistema (autostart). Las actualizaciones solas, para después.


## D-082 — Dirección corta: RASTER instalado también atiende en el puerto 80

**Fecha:** 2026-12-15
**Contexto:** en el proyector los celulares casi no leen el QR, y escribir `192.168.1.34:3001/c` en un celular es largo y fácil de equivocar ("Entrar con código, no solo con QR", producto mínimo).
**Decisión:**
- Con RASTER instalado (`PROD`), el servidor también intenta escuchar en el puerto 80. En Windows no hace falta ser administrador. Si lo logra, los celulares usan ese puerto, y ahí `/` redirige a `/c/` (con su `?sala=`). En la sala se lee solo la IP y el QR queda `http://IP/c/?sala=…`.
- Es un segundo servidor HTTP con socket.io enganchado al mismo `io` (`io.attach`), **no un reenvío**. Con un reenvío todos los celulares llegarían como `127.0.0.1`, y la clave del panel (D-080) quedaría expuesta. Se comprobó: por la red, en el 80 o en el 3001, `screen:operatorInfo` daba `null` (después ese evento se quitó del todo, ver D-080).
- Si el 80 está ocupado o no se puede (Android, Linux sin permisos), avisa en la consola y todo queda como antes, en el puerto 3001. La pantalla sigue en `localhost:3001`. En desarrollo no cambia nada. `RASTER_SHORT_PORT=0` lo apaga.
- `controllerBase` y `controllerTyped` (`packages/shared/config.ts`) arman la dirección del QR y la que se escribe a mano.
**Alternativas descartadas:**
- un reenvío TCP del 80 al 3001: rompe D-080, como se explicó arriba;
- mover todo RASTER al 80: si está ocupado no arrancaría, y la pantalla y la tienda dependen del 3001;
- un nombre local (`raster.local`, mDNS): Android no siempre lo resuelve, y suma una dependencia.


## D-083 — Solo la pantalla de este equipo ajusta la pared; las demás pantallas solo ven

**Fecha:** 2026-12-15
**Contexto:** revisión de seguridad de la noche (hallazgo alto, previo). `screen:hello` no pedía nada. Cualquiera en el wifi del bar que abriera `http://IP:3001/` quedaba como "pantalla". Así podía mover las esquinas, las máscaras y los montajes, cambiar los visuales, guardar artes en el Estudio, instalar o quitar juegos de la tienda y recibir la ficha `packToken`, que abre paquetes y sube archivos. Todo eso sin la clave del panel.
**Decisión:**
- Cualquiera puede seguir abriendo la pantalla y entrar a una sala. La pantalla remota por VPN (D-074) lo necesita.
- Ajustar es solo de la **pantalla local**: la conexión viene del mismo equipo (`127.0.0.1`) y la página también es local (`Origin` `localhost`, `127.x` o `[::1]`, cualquier puerto). Ajustar abarca calibración, máscaras, caras, objetos, montajes, visuales, Estudio, tienda, webcam y tamaño de la ventana. Lo revisa `isLocalScreen` en `server/net/lan.ts` y queda en `socket.data.local` al saludar.
- Una página web cualquiera abierta en un navegador de ese computador conecta desde `127.0.0.1`, pero el navegador manda su propio `Origin`, así que no pasa. Sin `Origin` (un programa, no un navegador) basta el mismo equipo: quien corre programas ahí ya puede leer la carpeta de datos.
- La app de computador, Android (WebView en `localhost`) y el desarrollo (`localhost:5173`) son pantallas locales y no cambian.
- A las demás pantallas `screen:hello` les da `packToken` vacío. Desde la red, todo eso se hace desde el panel del operador, con su clave.
**Alternativas descartadas:**
- pedir la clave del panel para abrir la pantalla: la pantalla de la pared no tiene teclado a mano y la remota por VPN dejaría de ser simple;
- solo mirar la dirección (`127.0.0.1`): las páginas web del mismo computador pasarían, como pasó con D-080.
**Pendiente:**
- una pantalla de la red (o una remota) todavía puede empezar, pausar o volver a la sala de espera en la sala que conoce, porque la remota por VPN lo usa. El arreglo es emparejar la remota desde el panel.
- Los juegos invitados corren dentro de la pantalla local (iframe del mismo origen, sin `sandbox`), así que tienen sus permisos. El arreglo es darles su propio origen o `sandbox`.


## D-084 — La clave del panel se puede cambiar, y el puerto 80 solo atiende a la red privada

**Fecha:** 2026-12-15
**Contexto:** revisión de seguridad de la noche (hallazgos medios). Con la tecla O (D-080) la clave sale en la pared y puede quedar en una foto, pero no se podía cambiar sin borrar el archivo a mano. El puerto corto 80 (D-082) escuchaba en todas las redes. Si el equipo queda con una IP pública (un módem en modo puente, un hotspot raro), quedaba abierto a internet.
**Decisión:**
- El panel tiene el bloque **Clave del panel > Cambiar la clave**, con confirmación (`operator:newKey`, solo papel `operator`).
- El servidor crea una clave nueva (`server/operator/key.ts`, 6 caracteres sin O/0/I/1/L) y la guarda en `<datos>/operator-key`.
- El celular que la cambió la guarda y la muestra una vez. Los demás paneles abiertos se desconectan y, al reconectarse, piden la clave.
- La app de computador recarga su ventana del panel con la nueva y cierra la tarjeta de la tecla O si estaba abierta. Android lee el archivo cada vez, así que ya muestra la nueva.
- Con `RASTER_OPERATOR_KEY` la clave es fija y no se cambia: el panel lo avisa.
- El puerto 80 corta en el acto toda conexión que no venga de la red privada (`isPrivateAddress` en `server/net/lan.ts`). La red privada es: mismo equipo, `10/8`, `172.16/12`, `192.168/16`, `100.64/10` e IPv6 local. El 3001 no cambia: la remota por VPN (D-074) puede venir de rangos públicos como los de Radmin o Hamachi.
**Alternativas descartadas:**
- un código de un solo uso en la pared, que el panel cambia por la clave: es más seguro, pero suma un paso cada vez que alguien abre el panel. Queda para cuando haya varios operadores;
- abrir el 80 solo mientras haya una sala abierta: casi siempre hay una, así que no agrega nada.


## D-085 — Una pantalla de otra red entra a la sala del anfitrión solo si él la acepta

**Fecha:** 2026-12-15
**Contexto:** después de D-083, una pantalla de la red ya no ajustaba la pared, pero todavía podía entrar a la sala del bar (el código está en la pared) y empezar, pausar o volver a la sala de espera. La pantalla remota por VPN (D-074) necesita justamente eso, así que no se podía quitar sin más.
**Decisión:**
- Las salas abiertas por la pantalla de este equipo son "del anfitrión". Una pantalla que no es la de este equipo (otra IP, otra página o una remota declarada) y quiere entrar a una de esas salas, queda **esperando**: no recibe nada de la sala y no puede mandar nada (`pending` en `screen:hello`).
- La pantalla del anfitrión muestra **"Otra pantalla pide entrar"** con la IP, encima de todo: A o Enter la deja entrar, B o Esc no. El panel del operador muestra lo mismo arriba de todo, con "Dejarla" y "No" (en el bar no suele haber teclado en el equipo).
- Aceptada, recibe una ficha (`pairToken`, en el `sessionStorage` de su página) para volver a entrar sola si se corta o se recarga, mientras el servidor siga prendido. Rechazada, ve "El anfitrión no dejó entrar esta pantalla".
- Una remota declarada (`remote: true`) nunca cuenta como local, aunque llegue por un túnel desde el mismo equipo.
- Una pantalla de la red que abre su propia sala no pide permiso: es suya y no sale en ninguna pared.
- A lo sumo 8 pedidos esperando y 8 fichas por sala (`server/net/pairs.ts`).
**Alternativas descartadas:**
- pedir la clave del panel en la pantalla remota: el amigo no la tiene y no debería tenerla;
- dejar a la remota solo mirando: el amigo no podría elegir juego desde su casa, que es lo que D-074 prometió.


## D-086 — Unirme: la app de Android busca otro RASTER del wifi y entra sin QR

**Fecha:** 2026-12-15
**Contexto:** el celular del dueño nunca pudo leer el QR del proyector (PENDIENTES, "Entrar con código"). Escribir la IP ya es corto (D-082), pero igual hay que leerla en la pared y escribirla. La APK de celular arranca su propio RASTER, así que sabe en qué red está.
**Decisión:**
- `/red` ahora dice `raster: true` y las salas con pantalla abierta.
- `/buscar` (solo para la pantalla de este equipo, D-083) pregunta `/red` en el puerto 3001 a todo el resto de la red /24 de casa o de bar donde está el equipo (`server/net/scan.ts`).
  - Hace 64 preguntas a la vez, con 0,9 s de espera cada una; tarda unos 4 s.
  - Solo busca en redes 10/8, 172.16/12 y 192.168/16, a lo sumo dos.
  - Una búsqueda a la vez; el resultado sirve 5 s.
  - Descarta a un RASTER que dice tener una dirección propia: el router de la casa del dueño refleja a este mismo equipo en otra IP.
- En el Inicio de la app de Android hay una tarjeta chica **Unirme**. Muestra "¿A qué sala entras?" con cada sala encontrada y su IP, más "Buscar otra vez" y "Volver"; se elige con el dedo, el mando o el teclado.
- Al elegir, el WebView abre el control de ese RASTER con `?sala=`, como si se hubiera escaneado el QR.
- Fuera de Android la tarjeta no sale (con `?unirse` sí, para las pruebas).
**Alternativas descartadas:**
- mDNS o `raster.local`: Android no siempre lo resuelve y suma una dependencia;
- difusión UDP: necesita código nativo en los dos lados y permisos de red múltiple;
- buscar desde la página del control en el navegador: una página web no sabe en qué red está, ni puede preguntar a otras direcciones sin CORS.

## D-087 — El Objeto 3D usa la forma real del modelo, no solo su caja
**Fecha:** 2026-12-15
**Decisión:** si el modelo glTF cargado en el Objeto 3D no es una caja (una casita con techo, un mueble en L), el asistente trabaja con su forma (`packages/shared/model3d.ts`):
- **Puntas para marcar:** por cada esquina de su caja envolvente, el vértice del modelo más cercano. En una casita son los aleros y las esquinas de la base. Si dos esquinas dan el mismo vértice, esa marca no existe. Hacen falta 6 que no estén en un plano.
- **Caras:** se juntan los triángulos vecinos que miran hacia el mismo lado (menos de 10°) y están en el mismo plano. De cada cara sale su contorno.
- **Caras que se crean:** las que miran al proyector (su centro sale de la matriz P), hasta 6, primero las que más se ven. Se llaman `Objeto · Cara 1`, `Cara 2`...
  - Cada una es una cara de calibración normal: las 4 esquinas del rectángulo que la envuelve en su plano, más su contorno como forma libre (D-053), hasta 32 puntos.
  - "Arriba" del rectángulo va hacia arriba del mundo; en las caras acostadas, hacia el fondo, como "Arriba" en la caja.
  - Si la cara llena su rectángulo, va sin contorno.
- **Lo que guarda el objeto:** su envolvente (hasta 64 puntos, `hull`), para que la sombra en la pared tenga su forma, y hacia dónde mira cada cara (`normales`), para la luz que gira.
- **Lo que no tiene:** el túnel del relieve, que se abre en el frente de una caja, no se usa en estos objetos.
- **Si el modelo es una caja,** todo sigue como antes (Frente, Derecha, Arriba). Un botón "Usar su caja" vuelve a lo de antes con cualquier modelo.
**Por qué:** la prueba de cierre de la Etapa 7 pide mapear un objeto de al menos 5 caras con su modelo 3D, y una caja vista desde un proyector muestra 3. Sigue sin Three.js (D-048, D-057): todo se dibuja con las caras de la Etapa 3 deformadas, que ya andan en un PC sin gráfica.
**Límites:**
- Un objeto con menos de 6 puntas distintas (una pirámide de base cuadrada tiene 5) no alcanza para calcular el proyector; se usa su caja.
- Las superficies curvas salen como muchas caras chicas, y solo se crean las 6 que más se ven.
- El servidor valida la envolvente (hasta 64 puntos de 3 números) y las normales (hasta 6, entre −1 y 1).

## D-088 — La comunidad de RASTER se ve y se baja desde la web; la de PULSO será la "tipo osu!"
**Fecha:** 2026-12-15
**Decisión:** el apartado principal de la comunidad está en la web (pedido del dueño). La comunidad de RASTER es la sencilla:
- `/comunidad/`: buscador (nombre o autor), tipo (imagen, video, animación, cartel), orden (lo más nuevo, lo más bajado, por nombre) y "Ver más". Los filtros quedan en la dirección (`?q=&tipo=&orden=`), así una búsqueda se puede compartir.
- `/comunidad/ver/?id=…`: una página por creación, con vista previa grande, licencia explicada, descargas, tamaño, fecha y "Descargar para RASTER". El botón baja el `.raster` firmado del depósito y suma la descarga con `comunidad_bajada`. Abajo, cómo abrirlo en RASTER (Comunidad > Sin internet > Elegir archivo).
- No hizo falta migración: la base ya dejaba leer lo publicado y sus archivos como visitante.
- Publicar sigue siendo desde la app, con cuenta Pro y revisión (D-063).
La comunidad "tipo osu!" (lista de niveles con canción, artista, dificultad y descargas, y la página de cada nivel) es la de **PULSO**; se diseña y se construye aparte.
**Por qué:** en la web se descubre y se comparte con un vínculo; la app solo tiene que abrir el archivo. Sin internet sigue funcionando todo: el archivo se pasa como sea.

## D-089 — Comunidad de PULSO en la web, tipo osu!: niveles sin audio
**Fecha:** 2026-12-15
**Decisión:** la comunidad "tipo osu!" es la de PULSO (aclaración del dueño). Un **nivel** es el título, el artista y la letra con sus tiempos (LRC). **Nunca el audio:** cada quien pone su copia de la canción, o juega con la base que arma PULSO. Así se evitan los derechos de autor de la música.
- **Archivo `.pulso`:** JSON `{ formato: 'pulso-nivel', version: 1, titulo, artista, autor, letra, duracion }`, hasta 40 KB. PULSO lo exporta desde la biblioteca (botón ↓ junto a cada canción guardada) y lo abre con "Cargar .LRC / .TXT / .PULSO".
- **Dificultad:** se calcula sola, por palabras por segundo entre la primera y la última línea: menos de 1,2 fácil; hasta 1,8 normal; hasta 2,5 difícil; desde ahí extremo. Cada una con un color de la marca (verde, azul, ámbar, rojo).
- **Web:**
  - `/pulso/`: lista en filas anchas, con portada hecha del título (un ecualizador de LED, sin imágenes), dificultad, duración, líneas y descargas. Busca por canción, artista o autor, filtra por dificultad y ordena (nuevo, bajado, canción, duración). Los filtros quedan en la dirección.
  - `/pulso/nivel/?id=…`: las primeras 10 líneas de la letra, los datos y "Descargar nivel". El archivo se arma en el navegador con la fila y la descarga se suma con `pulso_bajada`.
  - `/pulso/publicar/`: se entra con la cuenta de RASTER (correo y contraseña, como en la app), se sube el `.pulso` o un `.lrc`, se ve cómo va a quedar y se manda a revisión. No pide Pro.
- **Nube:** tabla `pulso_levels` (`supabase/migrations/20261215_pulso_niveles.sql`, aplicada). Lo publicado lo ve cualquiera; publicar pide sesión y entra siempre en revisión, hasta 10 en revisión por cuenta; aprueba un moderador.
**Por qué:** osu! funciona porque los mapas son livianos, se descubren fácil y cada uno tiene su página. Los niveles de PULSO ya eran solo texto (la letra es el mapa), así que caben en una fila de la base, sin depósito de archivos.
**Límites:**
- La dificultad es una estimación: no mira la velocidad real de la canción.
- No hay puntajes en línea ni comentarios todavía (van con los posts, `docs/diseno/COMUNIDAD-POSTS.md`).
- Dentro de RASTER el botón de exportar baja el archivo como lo deje el navegador de la app.

## D-090 — Posts de la comunidad en la web: preguntas, paredes, avisos, comentarios, reacciones y reportes
**Fecha:** 2026-12-15
**Decisión:** se construye `docs/diseno/COMUNIDAD-POSTS.md` en la web (punto 11 del dueño), con estos ajustes:
- **No se envolvieron las creaciones en posts.** `community_items` (D-063) y `pulso_levels` (D-089) siguen igual. Los comentarios y las reacciones apuntan a un post, una creación o un nivel (`target_kind` + `target_id`).
- **Tipos de post** (`community_posts`):
  - pregunta: cualquier cuenta, sale al instante, hasta 5 por hora; quien pregunta marca "la que sirvió" con `comunidad_respuesta`;
  - pared: de 1 a 4 fotos, con Pro, siempre en revisión, hasta 5 en revisión. Las fotos se pasan a JPEG de hasta 1600 px en el navegador (pesan menos y pierden los datos de ubicación) y van a `<cuenta>/paredes/` en el depósito `comunidad`;
  - aviso: solo moderadores; sale fijo arriba en Creaciones, Paredes y Preguntas.
- **Comentarios:** cualquier cuenta, hasta 280 caracteres, sin vínculos, hasta 20 por hora.
- **Reacciones:** un pixel rojo, verde o azul, uno por cuenta. Los conteos salen de `comunidad_reacciones`; nadie ve de quién es cada reacción.
- **Reportes:** uno por cuenta. Con 3, el post o comentario se oculta solo (los avisos no).
- **Palabras prohibidas:** tabla `community_blocked_words`, vacía; la llenan los moderadores desde Supabase.
- **Web:** pestañas Creaciones · Paredes · Preguntas · Niveles de PULSO; `/comunidad/preguntas/`, `/comunidad/paredes/` y `/comunidad/post/?id=`; comentarios en `/comunidad/ver/` y `/pulso/nivel/`. La sesión de la web (`apps/landing/nube.ts`) se renueva sola y se cierra con la pestaña.
**Por qué:** el dueño quiere la comunidad en la web, y Preguntas y Paredes son lo que la hace comunidad y no solo una tienda. Lo que se proyecta en lugares públicos (fotos) se revisa antes; lo que es charla sale al instante y se controla con reportes.
**Límites:**
- Dentro de la app (Inicio > Comunidad) todavía no se ven los posts.
- No hay panel de moderación: se aprueba cambiando `status` en el editor de tablas de Supabase.
- Las fotos de una pared rechazada quedan en el depósito hasta que alguien las borre.

## D-091 — La tarjeta del jugador viaja aparte de la foto de la sala
**Fecha:** 2026-12-15
**Decisión:** primera parte del Perfil (Etapa 10, D-067):
- **Catálogo:** `packages/shared/profile.ts`, con `validateCard()`, `cardOptions()` y `choosePiece()`. El avatar es de 12×12 con 5 tintas: vacío, el color de la mesa, blanco, gris y sombra. Así siempre dice de quién es y no trae colores fuera de la marca. Hay 6 avatares de muestra, 5 marcos, 3 letras, 3 fondos, 3 entradas y 7 insignias, cada una con "cómo se consigue".
- **Viaje:** el celular manda `player:card` al entrar y al cambiar. El servidor la valida (`setPlayerCard`): ignora envíos a menos de 250 ms y no avisa si no cambió. Le manda a la pantalla `room:cards` con todas las tarjetas. **No va en `RoomSnapshot`**: la foto sale en cada tick y la tarjeta pesa unos 200 bytes por jugador.
- **En la pared:**
  - avatar con marco al lado de cada punto de la sala; el punto sigue con su forma, por los daltónicos;
  - avatar en "¿Quién juega?";
  - anuncio grande abajo a la izquierda al entrar, 3,6 s, con su entrada. Va una vez por jugador y en cola. No sale en partida, ni para quienes ya estaban al abrir la pantalla.
- **Dibujo:** `packages/brand/card.ts`, en canvas 2D y compartido por el celular y la pared. El anuncio se redibuja a 10 por segundo después de la entrada.
**Por qué:** es lo más visible del Perfil y funciona sin cuenta ni internet. Pasar todo por el catálogo y el servidor cumple "el servidor manda" y la regla de calma.
**Límites:**
- Las insignias todavía no se ganan: se ven apagadas con "cómo se consigue".
- No está en la pantalla de resultados.
- No se guarda en la cuenta.

## D-092 — Cada bioma de RISCO viste sus salas con su juego de fichas
**Fecha:** 2026-12-15
**Decisión:** las fichas de D-041 pasan de la maqueta al juego: un **tema** es una paleta más su juego de fichas (D-035), y los cuatro biomas son los primeros temas.
- **Dónde va cada ficha:** lo decide `placeDecor()` en `packages/games/risco/decor.ts`, una función pura, con la semilla y con las reglas de dónde sí y dónde no. Está probada.
- **Dibujo:** `apps/screen/invitados/risco/fichas.ts`. Lo quieto se pinta una vez con la sala; lo vivo (llamas, luces que respiran, chispa, luz que corre) se dibuja en cada cuadro.
- **Ninguna ficha cambia el juego.**
- **Colores:**
  - rojo, solo para el peligro;
  - magenta, solo para el cristal que se usa;
  - las luces respiran lento, sin destellos (D-054).
**Por qué:** los biomas se veían iguales salvo por el color. Ahora cada uno tiene su carácter sin tocar las reglas. La colocación es pura, así sirve igual para las salas que nacen del lugar y para los temas de la comunidad (datos, nunca código).

## D-093 — Plantillas del Estudio para bares y dos efectos nuevos
**Fecha:** 2026-12-15
**Decisión:**
- **Plantillas.** El Estudio suma 8 plantillas listas (`ART_TEMPLATES` en `packages/shared/studio.ts`): bienvenida, hora feliz (con cuenta regresiva), promo, cumpleaños, cuenta regresiva, karaoke, última ronda y wifi.
  - Una plantilla es un arte ya armado (texto, efecto, color, tamaño, fondo y cuenta) que se ajusta después. Son datos, como cualquier arte, y pasan por `cleanArt` sin cambios.
  - En la pantalla, la ventana Arte tiene "Plantillas": tarjetas con un cuadro del muro de LED, que se maneja con mouse, teclado o mando.
  - En el panel del operador, un selector "Empezar con una plantilla".
- **Efectos nuevos:**
  - **Barrido raster:** una franja blanca baja por el logo y deja una estela que se apaga de a poco. Es la estética aprobada del muro de LED, sin saltos de brillo, ni siquiera al volver arriba (D-054, con prueba).
  - **Ola:** los renglones se corren de lado siguiendo una onda que crece con el bajo.
**Por qué:** "RASTER Estudio" era para que un bar sin diseñador ponga algo en la pared en un minuto, y empezar de una hoja en blanco era el paso más difícil. Las plantillas cubren lo que un bar anuncia cada semana.
**Límite:** un arte con barrido u ola no lo abre una versión anterior de RASTER (su `cleanArt` no conoce esos efectos). En la comunidad conviene que todos actualicen.

## D-094 — "Tu lugar en números": datos del bar, locales y sin nombres
**Fecha:** 2026-12-15
**Decisión:** la primera de las ideas para bares (`docs/diseno/BARES.md`) es un panel de datos para el dueño.
- **Qué cuenta:** el servidor lleva, por noche (cambia a las 6 a. m.):
  - las partidas por juego: al terminar en los juegos propios y al abrirse en los invitados;
  - las partidas por hora;
  - una huella de cada celular que entra: los 12 primeros caracteres del SHA-256 de su id con una sal fija.
- **Dónde:** `server/stats/stats.ts`. Se guarda en `estadisticas.json` en la carpeta de datos, unas 90 noches.
- **En el panel del operador:** "Tu lugar en números" muestra, de 7 o 30 noches, partidas, personas, cuántas volvieron, hora pico, barras por juego, por hora y por noche. El evento `operator:stats` es solo para el operador; con `clear` borra todo.
**Por qué:**
- Contesta lo que un dueño de bar se pregunta (cuándo se llena, qué gusta, si vuelve la gente) sin internet ni cuentas.
- La huella en vez del nombre o el id: alcanza para contar personas y visitas que vuelven y no identifica a nadie. La sal evita cruzarla con el id que guarda el celular.
**Fuera por ahora:** el video para redes y la liga entre bares quedan diseñados en `docs/diseno/BARES.md`. El video necesita medir el costo en un PC sin tarjeta de video; la liga necesita el modo online y bares que la quieran.

## D-095 — Sacudida de cámara común para los juegos

**Fecha:** 2026-12-15
**Qué:** los juegos se sacuden con una sola herramienta, `packages/brand/shake.ts` (clase `Shake`).
- **Cómo funciona:** cada golpe suma "trauma", de 0 a 1, que baja solo en menos de un segundo. La cámara se corre (y en STICKBRAWL y TANKS TANKS también gira y se acerca un poco) según el cuadrado del trauma. El movimiento sale de ondas suaves, no de un número al azar en cada cuadro, y el golpe empuja hacia el lado de donde vino.
- **Cuánto suma cada cosa:** `SHAKE.tap` (un toque), `hit` (un golpe que duele), `big` (alguien cae, una explosión) y `huge` (el bruto cae, un tanque revienta).
- **Dónde:**
  - STICKBRAWL: golpes, muertes, explosiones y escombros.
  - TANKS TANKS: cráteres, impactos, tanques que revientan y rayos.
  - SLATER.IO: cada choque.
  - RISCO: dash y morir, sin giro, para no romper el píxel.
**Por qué:** el dueño sintió que a los juegos les faltaba movimiento de cámara. Cada juego tenía su propio temblor, chico y corto, hecho con un número al azar en cada cuadro: se veía como un salto de imagen y no como una cámara.
**Calma (D-054):** la sacudida solo mueve la imagen, nunca cambia el brillo. Con "reducir movimiento" del sistema baja a un tercio. Cuesta una transformación por cuadro: no afecta el rendimiento ni la latencia.

## D-096 — Música con Sonora, encima de todo

**Fecha:** 2026-12-17
**Qué:** el reproductor de música de RASTER es **Sonora**, la app de escritorio del dueño (Tauri, en `D:\Repositorios\sonora`). "Onda", el de Rubén, todavía no está.
- **Viene preinstalado:** `scripts/build.mjs` copia `sonora.exe` a `dist/sonora/`, y el instalador de Windows lo lleva en sus recursos. Si no está, el instalador sale igual, sin música.
- **Arranca solo cuando hace falta:** la primera vez que alguien abre el panel, el servidor abre Sonora con `--raster=<archivo>`.
  - Sonora queda en la bandeja, sin ventana, y abre un puente HTTP solo en 127.0.0.1, con una clave que cambia en cada arranque (`src-tauri/src/raster.rs` en Sonora).
  - Escribe el puerto y la clave en el archivo. RASTER le pregunta qué suena y le manda órdenes: pausa, siguiente, anterior, volumen, mostrar y esconder.
  - Si Sonora ya estaba abierto, su instancia única recibe el archivo y no se cruza la ventana.
  - Al cerrar RASTER, el Sonora que abrió RASTER se cierra con él.
- **El panel:** encima de todo, a la derecha, como el de Steam (`apps/screen/music/panel.ts`). Se abre con **F2** o **LB + RB juntos** en el mando, también en medio de un juego.
  - Muestra la portada, el título, el artista, la barra de avance, anterior, pausa y siguiente, el volumen (con LB y RB) y "Abrir Sonora para buscar", que muestra la ventana completa (Sonora ya se maneja con mando).
  - Cuando cambia la canción, sale un aviso chico abajo.
- **Quién puede:** solo la pantalla de este equipo y el panel del operador (`music:open`, `music:order`). Los celulares de los jugadores, no.
**Por qué:**
- Lo pidió el dueño: un reproductor que venga con RASTER, suene en segundo plano y se maneje con un panel encima de todo.
- Abrir Sonora solo al usarlo cuida el PC sin tarjeta de video: si nadie pone música, no gasta nada.
- El puente es `std::net` y un HTTP mínimo, sin dependencias nuevas en ninguno de los dos repos.
**Peso:** unos 27 MB más en el instalador de Windows (`sonora.exe`).
**Riesgo legal:** Sonora saca la música de YouTube sin anuncios. En casa no es problema; en un bar que paga por RASTER puede serlo (derechos de reproducción pública y términos de YouTube).
- Se apaga con `RASTER_MUSICA=0`.
- Igual que el convertidor de PULSO, **se revisa antes de empezar a cobrar**.
**Fuera por ahora:**
- En Android no hay Sonora.
- Con un juego invitado (PULSO, RISCO) en primer plano, F2 lo recibe el juego; el mando (LB + RB) sí abre el panel.


## D-097 — Sonora en la Tienda, como app que viene con RASTER

**Fecha:** 2026-12-19
**Qué:** la Tienda muestra, después de los juegos, una fila **Sonora** marcada "App · viene con RASTER".
- No se baja ni se quita: viene con el instalador de Windows (D-096). Su botón es **Abrir**, que cierra la tienda y abre el panel de música.
- Si este equipo no tiene `sonora.exe` (la web, Android o un instalador sin Sonora), el botón dice "No está en este equipo" y queda apagado.
- El servidor la suma a la respuesta de `store:list` (`apps`, con `sonoraApp()` de `server/music/sonora.ts`). El panel del operador no la muestra en su Tienda: tiene su propia sección Música (D-100).
**Por qué:** el dueño pidió tener Sonora en la Tienda. Bajarla desde la tienda significaría bajar y ejecutar un `.exe`, que es otro riesgo (firma, antivirus) y no hace falta mientras venga en el instalador.
**Después:** si Sonora se quita del instalador para que pese menos, la misma fila puede pasar a "Descargar" con huella SHA-256, como los juegos.
**Onda (el de Rubén):** el dueño eligió dejar Sonora en el PC y Onda para el celular o Android. Copia en `D:\Repositorios\onda-music`, sin cambios todavía.

## D-098 — En TRAZO, los enemigos comunes aguantan 2 golpes desde la oleada 7

**Fecha:** 2026-12-19
**Qué:**
- Desde la oleada 7 (la fundición), sombras, arqueras, saltarinas y voladoras aguantan 2 golpes. El bruto sigue con 4.
- Cada enemigo con más de un golpe lleva rayitas de vida sobre la cabeza. La vista manda `maxHp`.
- Se ajusta con `CONFIG.toughFrom` (7) y `CONFIG.toughHits` (2).
**Por qué:** el dueño pidió que aguanten dos golpes, "pero ya en niveles superiores". Las primeras oleadas siguen fáciles, para quien recién aprende.

## D-099 — Insignias: las da el servidor y se anotan con una llave del celular

**Fecha:** 2026-12-20
**Qué:** paso 4 de `docs/PERFIL.md`.
- **Llave:** cada celular crea una llave al azar de 32 hexadecimales (`raster.badgeKey`) y la manda al unirse (`JoinRequest.badgeKey`).
- **Registro:** el servidor guarda en `<datos>/insignias.json` la huella SHA-256 de la llave, nunca la llave, con las insignias ganadas en ese RASTER. Son como mucho 5000 celulares; sale el más viejo. El archivo se escribe aparte y se cambia de una vez, y se guarda también al cerrar.
- **Quién da:** las da el servidor con lo que vio en la partida (`server/profile/badges.ts`):
  - SLATER.IO, "Último en pie": ganar una ronda en una partida de 4 personas o más; los bots no cuentan;
  - STICKBRAWL, "Oleada 10": terminar el cooperativo;
  - TANKS TANKS, "Juntos contra la máquina": ganar por equipos contra los bots.
- **Al celular:** le llega `player:badges` al entrar y cada vez que gana una. Sale un aviso y en "Mi tarjeta" se tocan para ponerlas a la vista (hasta 3).
- **En la pared:** la tarjeta se valida con la lista de ese RASTER. Si un celular dice tener una que ese RASTER no le dio, no sale.
**Por qué:** el diseño dice "las da el servidor, nunca el celular". El id del jugador cambia en cada sala, así que hacía falta algo fijo del celular. La huella evita que quien lea el archivo pueda hacerse pasar por ese celular.
**Límites:**
- Sin cuenta, una insignia vale en el RASTER donde se ganó. El celular las recuerda todas, pero otro RASTER solo muestra las suyas. Con cuenta (paso 5) viajarán en la nube.
- RISCO y PULSO no dan insignias todavía: son juegos invitados y el servidor no ve cómo terminan.
- Borrar los datos del navegador del celular hace perder la llave y, con ella, las insignias de ese celular.

## D-100 — Música en el panel del operador

**Fecha:** 2026-12-20
**Qué:** el panel del operador (celular de quien atiende) tiene una sección **Música**, entre Visuales y Estudio (`apps/controller/operador/music.ts`). Muestra:
- qué suena (título y artista);
- Anterior, Pausa o Seguir, Siguiente;
- el volumen, con una barra;
- "Abrir Sonora en el computador", que muestra la ventana de Sonora allá para buscar canciones.
**Cómo funciona:**
- "Conectar con Sonora" usa `music:open`, el mismo del panel F2: abre Sonora si no estaba.
- Después el estado llega solo por `music:state`.
- El servidor ya permitía al operador (`canMusic`); los jugadores siguen sin poder.
- Sin Sonora en el computador, lo dice y no muestra botones.
**Por qué:** en un bar, quien maneja la música es quien atiende, desde su celular, sin ir al computador ni tapar la pared con el panel de F2.

## D-101 — "Lo que publiqué" en la web

**Fecha:** 2026-12-20
**Qué:** página `comunidad/mio/` y pestaña "Lo que publiqué" en Explorar, Paredes y Preguntas.
- Se entra con la cuenta de RASTER, con el mismo formulario de comentar y publicar en la web.
- Lista en una sola columna, lo más nuevo primero:
  - artes (`community_items`);
  - paredes y preguntas (`community_posts`);
  - niveles de PULSO (`pulso_levels`).
- Cada fila dice su estado (En revisión, Publicado, No aprobado u Oculto por reportes) y la nota de moderación. Solo lo publicado lleva enlace.
- "Salir de la cuenta" borra la sesión de la pestaña.
**Seguridad:** la consulta filtra por la cuenta y la base igual solo deja ver lo propio (RLS "ver lo propio" en las tres tablas). La página lleva `noindex`. No se agregó ninguna migración.
**Por qué:** quien publica desde la web (paredes, preguntas, niveles) no tenía cómo saber si lo suyo seguía en revisión o por qué no salió. En la app ya existía.
**Fuera por ahora:** quitar desde la web. Hoy se quita desde la app.


## D-102 — Paredes y Preguntas dentro de la Comunidad de la app

**Fecha:** 2026-12-20
**Qué:** dos pestañas nuevas en la Comunidad de la pantalla (F de "Comunidad" en el inicio): **Paredes** y **Preguntas**, entre Explorar y Lo que publiqué.
- Leen `community_posts` publicados del tipo, lo más nuevo primero, hasta 30.
- Cada entrada muestra título, autor, juego, fecha y cuántos comentarios tiene. Las paredes llevan su primera foto como miniatura.
- Al abrir una entrada se ven todas las fotos y el texto completo. "Volver", B o Esc regresan a la lista con el foco en la misma entrada.
- Las fotos salen del bucket privado `comunidad` con URL firmadas, igual que las vistas previas de Explorar. Solo se firman rutas con forma `<uuid>/paredes/<archivo>`.
**Publicar y comentar siguen en la web.** Arriba de la lista sale un QR a `<sitio>/comunidad/{paredes|preguntas}/#forum-compose` cuando `VITE_SITE_URL` está puesto. Sin dominio, sale una línea que dice dónde se publica.
**Por qué:** en el bar la gente mira la pared, no el celular. Ver qué hicieron otros bares y qué se pregunta da ideas y anima a publicar. Escribir con el mando en la pared sería lento e incómodo; para eso está el celular.
**Seguridad:** solo lectura, con la sesión que ya existía. La base solo entrega lo publicado (RLS). Los textos se escapan antes de pintarse. No hay migración.

## D-103 — Moderar paredes y preguntas desde la app

**Fecha:** 2026-12-20
**Qué:** "Por revisar" (solo moderadores) suma una sección **Paredes y preguntas** debajo de Artes.
- Cada entrada muestra el texto completo, el autor, el juego, cuántas fotos trae y la primera foto en miniatura.
- Aprobar la publica (la base pone la fecha). "No aprobar" la deja como `rechazado` con el motivo, que quien la subió ve en "Lo que publiqué".
**Sin migración:** la base ya dejaba a los moderadores leer lo que está en revisión ("Posts: ver lo propio"), cambiarlo ("Posts: revisar") y ver sus fotos ("Comunidad: leer archivos").
**Por qué:** hasta ahora las paredes y preguntas se aprobaban a mano en el editor de tablas de Supabase. Lo pedía PENDIENTES (Comunidad: posts).
**Fuera por ahora:** ver todas las fotos de una pared antes de aprobarla (solo la primera) y moderar comentarios, que se publican solos y se ocultan con reportes.

## D-104 — ORUGA: dificultad de los bots y cráteres por arma

**Fecha:** 2026-12-21
**Qué:**
- **Dificultad de los bots:** Fácil, Normal y Difícil, en `BOT_LEVELS` de `packages/games/oruga/logic.ts`. La pantalla la pregunta después del modo, solo si va a haber bots. Normal es lo que viene marcado; Difícil es como eran los bots hasta hoy.
- En Fácil y Normal los bots también yerran el ángulo, piensan más entre tiro y tiro y, en todos contra todos, a veces le apuntan a otro bot en vez de a una persona.
- **Juntos contra la máquina:** la cantidad de bots depende de la dificultad (tantos como personas, uno más, o completar 4).
- **Cráteres:** el hoyo en la tierra se separa de la explosión: `WEAPON[arma].crater`. El cañón muerde 16 en vez de 48; las armas de caja, de 13 a 48.
**Por qué:** el dueño: con bots, "los 3 tanques van en contra mía… no aguanto nada, y tienen rebuena puntería"; y "una bala abre un hueco gigante en el piso y no puedo moverme".
**Protocolo:** `screen:start` suma `level` (opcional; si no viene, Normal). El panel del operador sigue arrancando en Normal.

## D-105 — La comunidad de PULSO tiene la identidad de PULSO, no la de RASTER
**Fecha:** 2026-12-21
**Decisión:** las páginas `/pulso/`, `/pulso/nivel/` y `/pulso/publicar/` dejan la marca de RASTER (muro de LED, Unbounded, IBM Plex Mono, rojo, verde y azul) y usan la del juego:
- negro y blanco que brilla, Helvetica 800 y mono del sistema;
- píldoras, la bola y ecualizadores;
- acentos cian, violeta, ámbar y rosado para las dificultades.

El orden y las animaciones siguen la lista de mapas de osu!, que el dueño mostró como referencia. Hoja propia `apps/landing/pulso.css` y arranque propio `pulso-site.ts`. Ya no cargan `site.ts` ni `style.css`.
**Por qué:** el dueño lo pidió así: "la comunidad de pulso es ajena a la de raster", con su propia estética, y le gusta la de osu!. Es una excepción explícita a la regla de "la marca sale de `docs/marca/tokens.css`": esa regla sigue para todo lo que es de RASTER.
**Límites:**
- Se entra con la cuenta de RASTER y los comentarios son los mismos (D-090).
- En la barra queda un vínculo chico, "PULSO corre en RASTER".
- La pestaña "Niveles de PULSO" de la comunidad de RASTER se quitó el mismo día, a pedido del dueño. Queda un acceso directo, "PULSO", con la estética del juego: al final de las pestañas, en la barra de arriba y en el menú del celular.

## D-106 — PULSO por objetos, con editor, y niveles con mapa en la comunidad
**Fecha:** 2026-12-22
**Decisión:**
- **Un nivel es un documento** de piezas y disparadores colocados en golpes de la canción. El generador también produce ese documento, así que todo nivel se puede editar.
- **El editor va dentro de PULSO y solo en PC.** Dentro de RASTER el juego corre en un marco y el editor no aparece; en la web se abre PULSO solo, desde `/pulso/`.
- **Para publicar un nivel con mapa hay que haberlo pasado completo.** La marca la pone el juego al terminarlo y viaja en el archivo. Alguien que edite el archivo a mano puede falsearla: es una ayuda para quien revisa, no una garantía.
- **Las canciones con derechos no se incluyen.** Find Your Flame trae solo el mapa: el audio lo pone quien juega y la letra se busca al importarla.
- **Migración `20261222_pulso_mapas.sql`** (aplicada): columnas `map`, `base` y `pieces` en `pulso_levels`; con mapa, la letra es opcional.
**Por qué:** el dueño pidió sistematizar PULSO con el orden de Geometry Dash. Se toma el orden y la idea de los disparadores, no su aspecto, nombres, íconos ni niveles.

## D-107 — En PULSO la letra es el nivel; Geometry Dash solo es referencia del editor
**Fecha:** 2026-12-22
**Decisión:**
- **El generador vuelve a la idea original:** cada palabra es piso y se salta entre palabras. Los obstáculos son pocos.
- **Las canciones no traen vuelos, bloques, trampolines, láseres ni fichas.** Quedan en la paleta del editor, para quien quiera ponerlas. Una prueba lo vigila.
- **La dificultad sale de la letra:** cortes, inclinación, palabras que se rompen o son falsas, y velocidad.
- **Find Your Flame** conserva a mano solo las luces, la cámara y las secciones.
**Por qué:** el dueño aclaró que pidió basarse en Geometry Dash para el editor, no para el juego. La 2.0 se había alejado de lo que hace único a PULSO.
**Reemplaza:** de D-106, el mapa de obstáculos de Find Your Flame. Lo demás de D-106 sigue.

## D-108 — La música suena dentro de RASTER con Sonora web; la app de Sonora queda como opción
**Fecha:** 2026-12-22
**Decisión:**
- RASTER trae la versión de navegador de Sonora (`dist/raster/sonora/`, 2 MB) y la sirve en este mismo equipo, en un puerto aparte (3087) y solo para él (`server/music/web.ts`). La pantalla la abre en un marco escondido y le habla con mensajes (`apps/screen/music/embed.ts`).
- El panel (F2, LB + RB, "Música" en el Catálogo y en la pausa) busca y toca canciones ahí mismo. "Ver Sonora completa" la muestra entera, con su biblioteca.
- El operador la enciende, la maneja y pone canciones desde su celular. La pantalla le cuenta al servidor qué suena (`music:here`) y el servidor le pasa las órdenes (`music:do`).
- La app `sonora.exe` (D-096) sigue: si está, el panel ofrece "Usar la app Sonora", para quien la tiene con su cuenta. Nunca suenan las dos.
- En la versión web de RASTER no hay servidor. Se usa la dirección que se ponga al publicar en `VITE_SONORA_URL`; sin ella, el panel dice que ahí no hay música.
- `RASTER_MUSICA=0` apaga las dos.
**Por qué:** el dueño dijo que el reproductor no cargaba, que se trababa y que por lo menos dejara buscar. Dependía de abrir otro programa, y el panel se rehacía entero cada segundo. Así sirve también en Android.
**Seguridad:** otro puerto es otro origen: la página de Sonora no ve nada de RASTER. El servidor de música solo escucha en 127.0.0.1, revisa el nombre pedido y no contesta a otras páginas abiertas en el navegador. Los mensajes se revisan antes de usarse, y solo valen los del marco.
**Límite:** necesita internet, y usa YouTube por fuera de sus condiciones (igual que D-056): cuando RASTER se cobre, se apaga.
**Reemplaza:** de D-096 y D-097, que la música dependa de la app y solo exista en Windows.

## D-109 — En RISCO cada bioma tiene su propio fondo y su propio terreno
**Fecha:** 2026-12-22
**Decisión:**
- Los cuatro biomas dejan de ser el mismo dibujo repintado: cada uno tiene tres capas propias y su material.
- El terreno se pinta por código, punto por punto, con la luz de la sala ya incluida. Al jugar es una sola imagen.
- El fondo de Brasa pasa de rojo a naranja quemado (mezcla de rojo, ámbar y negro), porque el rojo es del peligro.
- Las salas se dibujan cuando hacen falta, no todas al abrir.
**Por qué:** el dueño pidió subir la calidad gráfica de RISCO con las habilidades instaladas. Se usó `codixel` (rampas que cambian de tono, bandas planas con tramado, materiales con relieve).
**Se mantiene:** el personaje, los colores de peligro, fragmento y cristal, las reglas de calma y la física.
**Reemplaza:** los fondos únicos de la beta y `bloques.png`.

## D-110 — PULSO: gráficos por niveles y selector de canciones como el de osu!
**Fecha:** 2026-12-23
**Decisión:**
- Cuatro niveles de gráficos (alta, media, baja, mínima) con tope de resolución, más opciones sueltas. La calidad automática baja por pasos y avisa si la causa no son los efectos.
- El menú pasa a tres columnas: índice con buscador a la izquierda, tarjetas al centro y ficha a la derecha. Un toque elige y otro abre.
**Por qué:** a un amigo del dueño le iba lento, y la calidad BAJA no bajaba la resolución en monitores normales. Y con muchos niveles costaba encontrar uno; el dueño pidió un índice a la izquierda, como osu!.
**Se mantiene:** cómo se ve en ALTA, los controles y las reglas del juego.

## D-111 — PULSO: las escenas salen de un catálogo y se editan
**Fecha:** 2026-12-23
**Decisión:**
- Todo lo de las escenas (fichas, transiciones, paletas, fondos, garabatos, letras, chispas y composiciones) se anota en un solo lugar, `07c-escenas.js`. El editor, el reparto automático y las pruebas leen de ahí.
- La escena es una pieza más del nivel. Las automáticas y las puestas a mano se arman con la misma función.
- No se editan la forma del peligro ni el tiempo mínimo para cambiar de carril.
- La dificultad de una escena puesta a mano va en la pieza, no en el menú: el nivel es igual para todos.
**Por qué:** el dueño pidió que se pudieran editar y que quedara la regla, porque Rubén sigue agregando modos.
**Se mantiene:** la letra es el nivel (D-107), y cómo se ven los modos de Rubén en automático.

## D-112 — PULSO: la marca es negro, blanco que brilla y gris; de fábrica trae dos niveles
**Fecha:** 2026-12-23
**Decisión:**
- La identidad de PULSO queda escrita en su repo, `marca/IDENTIDAD.md`. Sale del PULSO de antes de las escenas: negro, lo encendido en blanco y lo que falta en gris. Los colores de las escenas son momentos del juego, no la marca. Los de dificultad solo sirven para decir la dificultad.
- El menú trae de fábrica solo el tutorial y Find Your Flame. Los demás niveles los pone la gente en la comunidad.
- Las siete canciones originales siguen en el código como música (`BASES`): suenan en el infinito y en los niveles sin audio propio. No se borran ni cambian de `id`, porque un nivel publicado puede usarlas.
**Por qué:** el dueño lo pidió. La primera tanda de logos usaba los colores de las escenas y la descartó: "la estética de PULSO es antes de todos los efectos que agregó Rubén, con ese gris con negro".
**Completa a:** D-105.

## D-113 — PULSO: portada, y el perfil de RASTER llega a los juegos invitados
**Fecha:** 2026-12-23
**Decisión:**
- PULSO abre con una portada: el logo grande se mueve con la música, y al tocarlo salen las opciones (jugar, infinito, tu canción, cómo se juega, ajustes). La lista de canciones queda detrás.
- RASTER manda a los juegos invitados un evento nuevo, `raster-profile`, con el nombre, el dibujo y el color de la tarjeta de quien juega. Es de quien entró primero con tarjeta, mientras siga conectado.
- En PULSO, ese perfil reemplaza al local, y los récords se guardan aparte para cada nombre. Sin celular conectado se usa el perfil guardado en el equipo.
- El botón para volver al catálogo es una pestaña angosta en el borde izquierdo, a media altura.
**Por qué:** al dueño el menú le parecía "muy directo" y pidió algo como la portada de osu!, con perfil, y que ese perfil fuera el de RASTER. El botón "Catálogo" tapaba las pestañas de los juegos.
**Límite conocido:** los récords se separan por nombre; dos personas con el mismo nombre comparten récords en ese equipo.
**Se mantiene:** el servidor sigue validando la tarjeta (D-067), y PULSO la revisa otra vez antes de mostrarla.

## D-114 — PULSO: el nivel lleva la música adentro, y en la comunidad solo la suben cuentas autorizadas
**Fecha:** 2026-12-24
**Decisión:**
- El `.pulso` lleva la letra, la música y el nivel (versión 3 del formato). Vale para cualquier canción, no solo para las de la comunidad.
- En la comunidad, la música solo la suben los moderadores y las cuentas que el dueño autorice (`profiles.musica`). El nivel dice quién dio el permiso. Las demás cuentas publican igual que antes, sin audio.
- La base es la que decide, no la página: sin autorización rechaza el archivo y el nivel. Un audio ya publicado no se puede cambiar.
- Todo sigue pasando por revisión.
**Por qué:** el dueño quiere que sea como osu!: se baja el nivel y se juega con la música incluida. Tiene permiso de una banda colombiana, a cambio de publicidad mutua, y quiere que haya cuentas autorizadas.
**Límite conocido:** la página no puede comprobar un permiso; solo lo pide y lo muestra. Los permisos por escrito los guarda el dueño.
**Cambia a:** D-089 (niveles sin audio), solo para las cuentas autorizadas.

## D-115 — Un solo panel para aprobar todo, en la web
**Fecha:** 2026-12-24
**Decisión:** `/comunidad/revisar/` junta lo que espera aprobación: niveles de PULSO, paredes y artes, más los posts ocultos por reportes. Solo lo abre una cuenta moderadora. La base es la que decide; la página comprueba que el cambio quedó hecho. En "Lo que publiqué" sale el botón "Por revisar" si la cuenta es moderadora.
**Por qué:** el dueño lo pidió. La app solo revisa artes, y los niveles y las paredes se aprobaban a mano en Supabase.
**Límite conocido:** quitar algo ya publicado todavía se hace en Supabase, y los artes se ven con su vista previa quieta (en movimiento, en la app).

## D-116 — La comunidad de PULSO, dentro del juego
**Fecha:** 2026-12-24
**Decisión:** PULSO muestra los 100 niveles más descargados y los baja ahí mismo, con su música. Para buscar cualquier otro se entra a la página, se descarga el `.pulso` y se carga en el juego.
- El juego no lleva escrita la dirección de la nube ni su clave pública: las lee de `pulso/nube.json`, que se crea al compilar la web. Nunca se escribe ahí una clave secreta.
- El juego entra como visitante: solo ve lo publicado y no puede cambiar nada, aparte de sumar la descarga.
**Por qué:** lo pidió el dueño. El repo de PULSO es de Rubén y no debe llevar datos de la nube de RASTER.
**Límite conocido:** la lista necesita internet. Jugar lo ya bajado, no.

## D-117 — Subir una canción sin pasar por el juego
**Fecha:** 2026-12-24
**Decisión:** `/pulso/publicar/` pasa de pedir un archivo `.pulso` a cuatro pasos en la misma página: elegir el MP3, pegar la letra y marcarle los tiempos tocando un botón mientras suena, revisar los datos y mandar. La cuenta se pide solo al final. El `.pulso` y el `.lrc` siguen sirviendo, y si vienen sin letra o sin tiempos se completan ahí.
**Por qué:** el dueño dijo que no se entendía cómo subir una canción. Quien llegaba con un MP3 no tenía por dónde entrar.
**Lo que no cambia:** la música sale solo desde cuentas autorizadas y con permiso (D-114), y todo pasa por revisión. La página no busca letras por su cuenta: las pone quien sube.

## D-118 — La comunidad de PULSO se revisa en PULSO, y se ve pensada para PC
**Fecha:** 2026-12-24
**Decisión:**
- Los niveles se aprueban en `/pulso/revisar/`, con la identidad de PULSO. "Por revisar" sale en el menú de quien puede aprobar. `/comunidad/revisar/` sigue juntando todo.
- En pantallas anchas, subir, revisar y la página del nivel usan dos columnas.
- "Editor de niveles" está en la portada de PULSO (2.10.0), también dentro de RASTER si hay mouse. Desde el editor se pasa a publicar.
- El movimiento sale del juego: la bolita salta sobre el ecualizador y los títulos se encienden palabra por palabra. Sin librerías, y quieto si el sistema pide reducir movimiento.
**Por qué:** el dueño no entendía por qué se revisaba en RASTER, veía todo corrido a la izquierda y esperaba un editor en PULSO.
**Cambia a:** D-106 en lo de "dentro de RASTER el editor no aparece".

## D-119 — RASTER avisa cuando sale una versión nueva y la instala si se lo piden
**Fecha:** 2026-12-24
**Decisión:** en Windows, Linux, celular y proyector, el servidor de RASTER mira las versiones publicadas en GitHub al abrir y cada 6 horas. Si hay una más nueva sale "Actualizar" en el Inicio y "Versión nueva" en el panel del operador. Se baja sin interrumpir el juego.
- Nunca se instala solo: siempre lo pide alguien, desde el aparato de la pared o con la clave del operador. No sale encima de una partida ni del Modo Fiesta.
- Lo bajado se compara con el tamaño y la huella (sha256) que publica GitHub. Si no coinciden, se borra.
- Windows con instalador: abre el instalador sin preguntar "instalar en limpio". Portátil: baja el nuevo al lado y lo abre. Linux: lo deja en Descargas. Android: abre el permiso del sistema para instalar.
**Por qué:** lo pidió el dueño. No se usó la librería de actualización de Electron: no sirve para Android ni para el portátil, y así es una sola pieza para todos.
**Sin internet:** no pasa nada, RASTER sigue igual y no muestra error.
**Límite conocido:** solo avisa a quien ya tenga una versión con este aviso (de la 0.6.2 en adelante). Los archivos deben subirse con su nombre exacto en una versión normal, no preliminar.

## D-120 — Buscar la letra desde la página, solo si se pide
**Fecha:** 2026-12-24
**Decisión:** el paso 2 de `/pulso/publicar/` tiene un botón "Buscar letra". Manda el título y el artista a LRCLIB, solo al tocarlo. Si la letra trae tiempos, los pone; si ya había algo escrito, pregunta antes de cambiarlo. Se puede ver otra versión.
**Por qué:** lo pidió el dueño; escribir y sincronizar a mano es lo más largo de subir una canción.
**Cambia a:** D-117 en lo de "la página no busca letras por su cuenta". Que la letra aparezca ahí no da permiso para publicarla: sigue pasando por la casilla del permiso y por revisión.

## D-121 — Las imágenes de un nivel de PULSO viajan dentro del nivel
**Fecha:** 2026-12-24
**Decisión:** un nivel puede llevar hasta diez imágenes (PNG, JPG o WEBP). El editor las achica a 640 px y las guarda adentro del mapa, no en un depósito aparte. En la web se comprueba que de verdad sean imágenes y que el mapa entero no pase de 440 KB. Quien revisa las ve en la lista antes de aprobar.
**Por qué:** el nivel sigue siendo un solo archivo que se abre sin internet, y no hubo que cambiar la base de datos.
**Límite conocido:** no sirven para fotos en gran detalle. Una versión de PULSO anterior a la 2.23.0 abre el nivel sin las imágenes.

## D-122 — La cuenta de PULSO es la de RASTER, y la sesión es una sola en el juego y en la página
**Fecha:** 2026-12-24
**Decisión:** el perfil de PULSO se guarda en la cuenta de RASTER, gratis y sin Pro. Jugar nunca pide cuenta.
- **Perfil:** nombre, dibujo, puntos, partidas y logros. Cualquiera puede ver eso en `/pulso/perfil/`; nunca el correo ni los récords de cada canción.
- **Los puntos los manda el juego de cada quien,** así que alguien podría inflarlos. Sirven para el nivel del perfil; no se usan para una tabla de ganadores.
- **Niveles guardados:** privados, hasta 40 por cuenta, sin la música.
- **Publicaciones** (`/pulso/publicaciones/`): con texto o con un nivel ya aprobado salen al instante, hasta 5 por hora. Con imagen esperan revisión. Tres reportes ocultan una publicación, como en la comunidad de RASTER.
- **La sesión queda guardada en el navegador** (`localStorage`) hasta salir de la cuenta. Antes se cerraba con la pestaña. Así se entra una vez y sirve en el juego abierto desde la web y en todas las páginas.
**Por qué:** lo pidió el dueño: la cuenta de PULSO debe ser la de RASTER, y ahí van el nivel, los logros y lo que se hace en el editor.
**Costo conocido:** en un computador compartido hay que tocar "Salir de la cuenta". Además, los juegos invitados de la web comparten origen con la página: uno malicioso podría leer la sesión. Hoy son todos de confianza; si se aceptan juegos de otros, primero hay que aislarlos (está anotado en PENDIENTES).
**Cambia a:** D-090, donde la sesión de la web se cerraba con la pestaña.

## D-123 — RISCO: la profundidad y la luz se hornean por sala
**Fecha:** 2026-12-25
**Decisión:** el volumen de la roca, los apoyos de las repisas y la luz con sombras se calculan una vez, al dibujar la sala, y quedan como imágenes. En cada cuadro solo se mueven dos planos y un primer plano recortado.
**Por qué:** el dueño pidió la profundidad de Rain World y REPLACED, y RISCO tiene que andar en equipos sin tarjeta gráfica. La primera versión dibujaba demasiadas capas a pantalla completa y bajaba a 30 cuadros por segundo; así quedó en 55 en la prueba sin gráfica.
**Límite conocido:** la luz de la roca no cambia mientras se juega; lo que se mueve (agua, faroles, clima) va encima.

## D-124 — La Subida de RISCO es una torre continua, no salas sueltas
**Fecha:** 2026-12-25
**Decisión:** la Subida se arma como una torre de nueve pantallas con cuatro zonas, y la cámara sube con el personaje. El camino se construye con jugadas fijas (saltar, trepar, rebotar...), cada una comprobada con la física real.
**Por qué:** el dueño pidió mejorar este modo, y su idea original era que la cámara subiera sola. Con salas sueltas el ritmo se cortaba en cada techo.
**Cambia a:** D-034 en la Subida: los objetos de la pared real entran solo en la primera pantalla, porque al subir la cámara ya no coinciden con la pared. El Mundo abierto no cambia.
**Límite conocido:** en la torre no llueve. Sin tarjeta gráfica va a unos 40 cuadros por segundo; el Mundo, a unos 55.

## D-125 — DERRAPE lleva su propio motor 3D, sin librería nueva
**Fecha:** 2026-12-25
**Decisión:** el juego de carros se dibuja con un motor propio en WebGL2 (`apps/screen/invitados/derrape/`), y las texturas, la pintura de los carros y los sonidos se calculan por código. La física y las reglas van aparte, en `packages/games/derrape/`, y se prueban sin pantalla.
**Por qué:** el dueño pidió muchos efectos juntos y a la vez que anduviera rápido con calidad configurable. Con motor propio cada efecto se prende o se apaga por separado, no hay archivos pesados que bajar y funciona sin internet.
**Costo conocido:** todo cambio de dibujo se hace a mano, sin las ayudas de una librería como Three.js.
**Límite conocido:** en una Intel HD 4600 la calidad Alta va a unos 20 cuadros por segundo; en esos equipos arranca en Baja, que va a 60.

## D-126 — DERRAPE: el sonido de los motores se calcula por cilindros al cargar
**Fecha:** 2026-12-25
**Decisión:** cada motor se calcula al cargar la carrera: golpes de escape en su orden de encendido, eco de los tubos y soplido, a siete revoluciones, con y sin acelerador. Al jugar solo se mezclan esos trozos según las vueltas.
**Por qué:** el dueño pidió un sonido mucho más realista, y los cuatro osciladores de antes sonaban a juguete. No se usan grabaciones: habría que bajarlas, pesan y traen licencia.
**Descartado:** calcularlo en vivo con AudioWorklet. El navegador solo lo permite en páginas seguras, y en un local la pantalla puede abrirse por http.
**Costo conocido:** cerca de un segundo más de carga la primera vez que corre cada grupo de carros.

## D-127 — La Travesía de DERRAPE: un mundo de 8 × 8 km que la tarjeta dibuja con una sola malla
**Fecha:** 2026-12-25
**Decisión:** el mundo sale de una semilla y se guarda como una cuadrícula de alturas, un punto cada 4 m. De ella salen a la vez el dibujo y lo que pisan las ruedas. El terreno es una malla pequeña que se repite, más gruesa cuanto más lejos. El sol y la sombra de los cerros se calculan una vez al cargar.
**Por qué:** el dueño quiere mapas enormes y bonitos a 30 cuadros por segundo en un equipo sin tarjeta gráfica. Así, quitar todo el terreno solo ahorra unos 2 ms por cuadro en Media: lo que pesa es la cantidad de píxeles, no el tamaño del mapa.
**También:** el juego espera a que la tarjeta termine antes de mandarle más cuadros, y achica el dibujo si baja de 30. Se amontonaban y causaban tirones de 150 a 280 ms en todos los mapas; el peor 1 % quedó entre 35 y 76 ms.
**Costo conocido:** entre 4 y 6 segundos de carga. La hora del día es fija, porque la luz viene calculada.

## D-128 — DERRAPE: la resolución automática solo baja si la tarjeta no alcanza, y se recupera
**Fecha:** 2026-12-25
**Decisión:** el dibujo se achica cuando va a menos de 33 cuadros y además el juego estuvo esperando a la tarjeta. Los tirones sueltos no cuentan. Vuelve a crecer cuando hay alivio, y si se cae recién subido espera cada vez más antes de reintentar. En Automática no baja del 55 % de la pantalla.
**Por qué:** antes bastaban unos segundos lentos por cualquier motivo, y la bajada era para siempre: la imagen quedaba pixelada el resto de la partida. Si lo lento es el procesador, achicar el dibujo no ayuda.
**Costo conocido:** en un equipo muy justo puede haber momentos por debajo de 30 cuadros antes de ver cuadritos.

## D-129 — PULSO: las escenas cuentan en la dificultad
**Fecha:** 2026-12-25
**Decisión:** cada golpe de una escena suma a la dificultad del nivel, y vale más cuanto más difícil es la escena (de 0,2 en Paseo a 1,25 en Extremo). La cuenta es la misma en el juego y en la web.
**Por qué:** lo aprobó el dueño. Antes un nivel hecho casi solo de escenas salía "Fácil".
**Límite conocido:** los niveles ya publicados conservan la etiqueta con la que se subieron.

## D-130 — DERRAPE con amigos: cada computador maneja su carro y la sala solo reparte
**Fecha:** 2026-12-25
**Decisión:** cada quien calcula su propio carro y cuenta dónde va 15 veces por segundo. Los demás lo mueven con la misma física entre un mensaje y otro. La sala dice quién manda, da la salida a la misma hora para todos y pone la hora de llegada. Las reglas están una sola vez (`packages/games/derrape/room.ts`) y corren en dos lugares: el servidor de RASTER, para red local y VPN, y un Worker de Cloudflare (`apps/sala`), para jugar por internet.
**Por qué:** el dueño quiere jugar ya con sus amigos. Si el servidor calculara todos los carros, cada giro esperaría la ida y vuelta por la red, y en un juego de derrapar eso se nota. Además, el plan gratis de Cloudflare no da para calcular la física.
**La regla "el servidor manda" sigue igual para los celulares:** mandan intenciones. Esta excepción es solo entre computadores.
**Dependencia nueva:** `ws` en el servidor. Ya venía con socket.io; ahora se usa directamente, porque los mensajes de los carros son binarios y muy seguidos.
**Costo conocido:** alguien que modifique su juego podría hacer trampa con la posición de su carro. Entre amigos se acepta; no sirve para torneos. En los choques cada quien siente el golpe en su propia pantalla, así que con mucha demora los dos pueden verlo un poco distinto.

## D-131 — DERRAPE: cada marcha tiene un tope, y el nitro solo lo sube de verdad en la última
**Fecha:** 2026-12-25
**Decisión:** el motor pierde fuerza al acercarse a la velocidad máxima de cada marcha. Con nitro empuja casi hasta el final de ese tope, así que llega antes, pero no se salta marchas. En sexta, el nitro sube la máxima entre un 8 % y un 31 % según el carro.
**Por qué:** lo pidió el dueño, con Top Gear de Super Nintendo como referencia. Antes el nitro en primera llevaba el Colibrí a 181 km/h; ahora se queda en 59 y obliga a cambiar.
**Lo que no cambió:** la aceleración sin nitro (0 a 100 en 3,9 segundos, 0 a 200 en 11,7).

## D-132 — DERRAPE pasa a llamarse DAKAT, con logo original
**Fecha:** 2026-12-25
**Decisión:** el juego se llama DAKAT en todo lo que se ve. El logo es un zorro del desierto hecho con tres dunas, con letras propias. Por dentro, carpetas, direcciones y datos guardados siguen como `derrape`, para no perder el avance de quien ya jugó ni romper enlaces.
**Por qué:** lo pidió el dueño. Quería un logo muy parecido al del Dakar pero que se notara la diferencia. Se tomó la misma idea general (pocos trazos, desierto) y se dibujó otra figura, porque el nombre y el logo del Dakar son marcas registradas y esa carrera ya tiene videojuegos propios.
**Riesgo que decide el dueño antes de publicar:** el nombre queda a una letra de esa marca, en el mismo tipo de juego. El logo no copia nada, pero el nombre solo podría traer un reclamo. Conviene consultarlo con un abogado de marcas o tener un nombre de reserva.

## D-133 — DAKAT: etapas nuevas con relieve real, guardado dentro del juego
**Fecha:** 2026-12-25
**Decisión:** Nevado usa las alturas de la Sierra Nevada del Cocuy y La Gran Duna las de Iquique, de los datos públicos SRTM (NASA y USGS), bajados una sola vez y guardados en el juego (277 KB entre los dos). Encima, el juego agrega detalle, desgaste, superficies y rutas. Los hitos son fijos en campaña y al azar cuando el jugador quiere.
**Por qué:** el dueño pidió un mapa fiel a montañas con nieve y otro donde se haya corrido el Dakar. El relieve real da montañas que no parecen inventadas, y guardarlo en el juego lo deja funcionando sin internet.
**Qué no es exacto:** cada zona se acomodó a 8 × 8 km. Sirve para jugar, no como mapa.
**Regla para las rutas:** en nieve, en hielo y cuesta abajo los rivales frenan antes, y las rutas rodean lo que un carro no aguanta. En los hitos al azar puede salir una etapa brava: es parte del modo.

## D-134 — DAKAT pasa a llamarse DAKART
**Fecha:** 2026-12-25
**Decisión:** el juego se llama DAKART en todo lo que se ve. El logo es el mismo zorro, con DA en claro y KART en arcilla. Por dentro sigue siendo `derrape` (D-132).
**Por qué:** idea del dueño: da-kart. El juego de palabras le da un sentido propio, que DAKAT no tenía.
**Riesgo que decide el dueño antes de publicar:** el nombre contiene completa la palabra Dakar, que es marca registrada y tiene videojuegos. Los dos colores ayudan a leerlo de otra forma, pero no quitan el riesgo. Conviene consultarlo con un abogado de marcas.

## D-135 — DAKART: la salida es una fila con campamento
**Fecha:** 2026-12-25
**Decisión:** en las etapas abiertas todos salen en una sola fila, con su carpa y su bandera detrás. El terreno de la salida se aplana para que nadie quede de lado. En las pistas cerradas sigue la parrilla de siempre, porque la vía no da el ancho.
**Por qué:** lo pidió el dueño; en un rally del desierto nadie sale en parrilla de circuito.

## D-136 — DAKART: la transmisión se arma sola con reglas, sin inteligencia artificial
**Fecha:** 2026-12-25
**Decisión:** un director escoge cámara y carro según lo que pasa, y los narradores arman frases con los datos de la carrera. Es la idea de los juegos de fútbol: frases preparadas con huecos para nombres y números. La pantallita dibuja la escena una segunda vez, más pequeña y a unos 20 cuadros por segundo, sin tocar la cámara de quien juega.
**Por qué:** funciona sin internet, cuesta poco y nunca dice algo que no pasó. Entrenar o llamar un modelo sería más lento, necesitaría red o un equipo grande y podría inventar.
**Voces:** hoy solo se usa la voz en español del equipo, si está instalada en él. Las voces grabadas vendrán después y serán inventadas o de personas que den permiso.

## D-137 — DAKART: campamento en la meta, y la transmisión se queda como está
**Fecha:** 2026-12-25
**Decisión:** la meta de las etapas abiertas tiene un arco que se cruza a fondo, 130 metros para frenar, un control donde se para y el campamento. El piso se empareja desde el arco (se une con lo de antes en unos 13 metros), con el rumbo y la pendiente que menos cambian el terreno. La cabina de la transmisión sigue solo en la salida.
**Por qué:** el dueño pidió que la llegada fuera otro campamento y, al ver que se llegaba rapidísimo, un final para ir frenando, como en un Dakar. Además, la bajada de La Gran Duna le encanta, así que no podía cambiar. También pidió no modificar la transmisión, porque así le gusta: cualquier idea nueva para ella va primero como opción aparte y apagada.

## D-138 — DAKART: quien queda fuera espera en su carpa y la carrera sigue
**Fecha:** 2026-12-25
**Decisión:** al quedar fuera, el jugador aparece en su carpa y la carrera se sigue calculando detrás del menú. Desde ahí puede ver la transmisión, repetir o salir. Con amigos ya no vuelve de una vez a la sala: vuelve cuando la carrera termina o cuando él quiera.
**Por qué:** lo pidió el dueño. Antes la carrera se congelaba al quedar fuera y no había nada en vivo que mostrar. El director, las cámaras y los narradores son los mismos: solo cambia el letrero de ayuda.

## D-139 — DAKART: la transmisión de otros viaja en posiciones, no en video
**Fecha:** 2026-12-25
**Decisión:** quien mira recibe las posiciones de los carros y su equipo dibuja la carrera, con el mismo director y los mismos narradores. Se ven salas de amigos y carreras contra la máquina, hasta 30 personas por carrera. Las de uno solo salen por defecto en la red local; por internet, solo si quien corre lo escoge.
**Por qué:** el dueño quiere ver partidas que se estén jugando de verdad en ese momento. Mandar video costaría mucho más y gastaría el equipo de quien juega. Cloudflare no cobra los mensajes que salen, así que un espectador casi no cuesta, y una carrera contra la máquina solo manda datos mientras alguien la mira.

## D-140 — DAKART se baja de la tienda y sale del programa
**Fecha:** 2026-12-25
**Decisión:** DAKART va en `dakart-<versión>.zip`, como PULSO. El programa de escritorio y el de Android ya no lo traen; la web `/jugar/` y el modo de desarrollo sí. Las salas siguen en el servidor de RASTER, porque un juego de la tienda no puede abrir puertos. El identificador sigue siendo `derrape`, para conservar el avance.
**Por qué:** lo pidió el dueño. Así se actualiza sin recompilar RASTER.
**Consecuencia:** la 0.6.1 lo instala y lo corre, pero no trae las salas: jugar con amigos y ver carreras en red local necesita la siguiente versión. El juego lo avisa. Si cambia el formato de los mensajes (`VERSION` en `wire.ts`), hay que sacar juntos el juego y RASTER.

## D-141 — Salas por internet publicadas, con la lista guardada en Cloudflare
**Fecha:** 2026-12-25
**Decisión:** el dueño publicó `apps/sala` en su cuenta de Cloudflare. La dirección va en `VITE_SALA_URL` (`.env.local` para la app y el paquete de la tienda; variables de Pages para la web). La lista de salas abiertas se guarda en el disco del objeto, no en memoria.
**Por qué:** en la primera versión publicada la lista se vaciaba a los pocos segundos sin consultas, porque Cloudflare apaga los objetos quietos. En el simulador local no se notaba.

## D-142 — La voz de quien relata va grabada dentro de DAKART
**Fecha:** 2026-12-25
**Decisión:** 78 frases hechas con ElevenLabs van en un solo archivo de 1,3 MB (`narrador.mp3`), y `narrator.ts` dice dónde empieza cada una. Cuando la voz está activa, lo escrito es lo que se oye. Los nombres de los rivales están grabados aparte y se pegan adelante.
**Por qué:** funciona sin internet y sin gastar en cada partida. Una frase con cifras o con nombres de amigos no se puede grabar de antemano; por eso esas quedan para la tabla y las letras.
**Licencia:** se hizo con el plan gratis, que solo permite uso no comercial y pide dar crédito (está en Gráficos y en la ficha de la tienda). Antes de cobrar por DAKART hay que volver a grabarlas con un plan pago.

## D-143 — Los personajes de DAKART salen de dos familias, al azar
**Fecha:** 2026-12-25
**Decisión:** el dueño escogió la A (gente de caricatura) y la B (aparatos con cara de luces), intercaladas al azar. Nada realista. Los modelos están en `docs/juegos/dakart-personajes/`.
**Cómo quedó (DAKART 1.0.3, 2026-12-26):** se sortea por persona y sale de la semilla de la carrera, así que las familias se mezclan en la misma cabina y todos los de una sala ven a los mismos. Los camarógrafos cambian de un hito a otro. Código en `cast.ts`.

## D-144 — El instalador de Windows busca la instalación que ya hay y la actualiza
**Fecha:** 2026-12-26
**Decisión:** al abrirlo, lee en el registro si RASTER ya está (primero para este usuario, después para todos). Si está, dice versión y carpeta, y pregunta una sola vez: actualizar ahí mismo, instalar a mano o cancelar. Al decir que sí se vuelve a abrir en modo actualizar: no pregunta carpeta, cierra RASTER si está abierto y conserva los datos. También distingue si es la misma versión (reparar) o si la instalada es más nueva.
**Por qué:** lo pidió el dueño. Antes encontraba la carpeta, pero hacía pasar por todas las páginas y por la pregunta de "instalar en limpio".
**Los demás:** Android ya actualiza encima. El portátil y Linux no se instalan: los actualiza el aviso de RASTER (D-119).
**Límite conocido:** solo encuentra lo instalado con el instalador, no copias del portátil.

## D-145 — Las montañas de DAKART ganan detalle con textura, no con más geometría
**Fecha:** 2026-12-26
**Decisión:** dos capas nuevas de roca hechas por código ("risco" para lo empinado y "ladera" para lo tendido), puestas a dos tamaños a la vez: uno de 118 m, que se ve de lejos, y otro de 21 m, que se ve de cerca.
**Por qué:** el dueño quería montañas más reales sin perder rendimiento, para que se pueda jugar en computadores modestos. Más triángulos le habrían costado a todos los equipos.
**Costo medido** (Intel HD 4600, 1366 × 768): en Baja casi nada; en Media, 1,6 ms por cuadro.

## D-146 — Una carrera de DAKART con amigos admite hasta 20 carros
**Fecha:** 2026-12-26
**Decisión:** el tope pasa de 8 a 20. El dueño pidió calcular el máximo estable entre 10, 20 y 40.
**Medido en este computador** (4 núcleos, Intel HD 4600, 1366 × 768, calidad Baja, corriendo por red):

| Carros | Cuadros por segundo | Física por cuadro (a 30 por segundo) | Horas de carrera llena al día en Cloudflare gratis |
|---|---|---|---|
| 8 | 60 | 0,7 ms | unas 4,6 |
| 20 | 59 | 1,7 ms | unas 2,7 |
| 40 | 58 | 3,3 ms | unas 1,4 |

**Por qué 20 y no 40:** el computador aguanta 40, pero el servicio gratis de Cloudflare se gasta en la mitad del tiempo. En una red local no hay ese límite. Las horas son una cuenta con los precios publicados, no una medición.
**Cómo se logra:** con más de 8 corriendo, cada carro avisa 10 veces por segundo en vez de 15, y el servidor junta los avisos cada 60 ms. La salida y la meta usan dos filas desde el carro 11.
**Quien tenga la versión anterior** puede entrar, pero su sala queda en 8: el programa viejo no sabe leer más.

## D-147 — Pantalla dividida: dos DAKART completos en una página, unidos por una sala interna
**Fecha:** 2026-12-26
**Decisión:** "Dos en este computador" abre el juego dos veces, cada uno en su marco, y los conecta con la misma sala de los amigos, que ahí vive en la página. Cada mitad recibe solo su control.
**Por qué:** el juego entero está hecho alrededor de un jugador (cámara, tablero, reparaciones, carta). Así cada quien tiene todo eso sin rehacer nada, y funciona sin internet, instalado o en el navegador.
**Medido** (Intel HD 4600, 1366 × 768, Baja): unos 57 cuadros por segundo en Costa y 59 en Travesía, arriba y abajo.
**Límites:** la carga tarda más, porque se arman dos mundos (34 segundos en Travesía con el computador ocupado). No hay rivales de la máquina, igual que en las salas de amigos. Solo cabe una persona con teclado.

## D-148 — Todo se publica desde la cuenta principal de GitHub
**Fecha:** 2026-12-26
**Decisión:** la página, los instaladores y la tienda pasan a `jjacobolalvarez34-rgb/RASTER`. En el servidor el nombre queda en un solo lugar (`REPO`, en `server/update/update.ts`); en la página, `VITE_RELEASE_REPO` lo puede cambiar.
**Por qué:** GitHub suspendió la cuenta extra `rastermamut-del`, que tenía la copia desde donde publicaba Cloudflare. No sabemos la razón exacta. El dueño decidió no usar otra cuenta extra.
**Consecuencia:** quien tenga RASTER 0.6.3 o anterior no recibirá avisos ni verá la tienda hasta instalar a mano la versión siguiente.

## D-149 — Las ventanas de la ciudad de DAKART tienen un cuarto calculado, no construido
**Fecha:** 2026-12-26
**Decisión:** el sombreado calcula dónde pegaría la mirada dentro de una caja detrás de cada vidrio: paredes, puerta, cuadro, cortina, televisor o alguien de pie. No hay geometría adentro. Las paredes llevan ladrillo hecho por código, y hay tres modelos de edificio en vez de uno.
**Por qué:** el dueño pidió que la ciudad no se viera falsa, cuidando mucho los recursos.
**Costo medido** (Intel HD 4600, 1366 × 768, la misma toma): en Baja, de 9,8 a 14,2 ms por cuadro; en Media, de 30,2 a 34,5. La primera versión costaba 23 y 53: se bajó con menos triángulos, un programa de dibujo solo para edificios y dibujando primero lo cercano.
**Límites:** en calidad Mínima las ventanas quedan planas, y más allá de 120 metros solo se ve el color de la luz.

## D-150 — La radio de DAKART son archivos del juego, y solo suena al volante
**Fecha:** 2026-12-26
**Decisión:** las seis canciones van junto al juego, en mp3 de 96 kbps (8,3 MB en total), y cada una se abre cuando le toca. Mientras suena la radio, descansa la música que el juego arma por código. En la transmisión completa y en la presentación no suena.
**Por qué:** el dueño dijo que esta música es demasiado movida para la transmisión y que quedaba mejor en una radio de fondo. Con archivos propios funciona sin internet y sin permisos de emisoras.
**Costo:** el juego pesa 8,3 MB más para bajar. No demora la carga de la carrera.
**Volumen:** en media quedó al nivel de la música anterior, unos 15 dB por debajo de los motores.

## D-151 — Los eventos de DAKART los crea un moderador en la web y los corre la sala sola
**Fecha:** 2026-12-26
**Decisión:** la tabla `dakart_events` guarda nombre, hora, tierra, dificultad, texto y patrocinadores. Solo escribe una cuenta moderadora (lo decide la base). El servidor de salas la lee con la clave pública, abre la sala media hora antes y da la salida. El juego solo le pregunta al servidor de salas: no conoce la dirección de la base.
**Por qué:** el dueño pidió crearlos con su cuenta de moderador. Sin nadie que mande, un evento no depende de que él esté conectado a esa hora.
**La ruta sale del código del evento,** así la previa muestra la misma que se va a correr y la carga antes de la salida es corta.
**Descartado:** guardar los eventos en Cloudflare (habría que hacer otra forma de probar quién es moderador) y permitir pistas cerradas (no tienen campamento ni cabina).
**Falta para usarlos:** publicar `apps/sala` (la tabla se aplicó el 2026-12-26), que ahora pasa sola los datos de la base desde `.env.local`.

## D-152 — Árboles de especies de acá y set nuevo para los presentadores de DAKART
**Fecha:** 2026-12-26
**Decisión:** el dueño escogió la propuesta B. `trees.ts` tiene pino pátula, ceiba, yarumo, guayacán, palma de cera, cocotero (solo en la Costa) y frailejón. Donde antes salía el roble ahora sale ceiba (60 %), yarumo (27 %) o guayacán (13 %). `set.ts` reemplaza la cabina: mesa curva, pared de pantallas, monitores, techo de velas y tres luces propias. Las cámaras son las mismas.
**Rendimiento:** un árbol de cerca pesa hasta cinco veces más que antes. Para que no se note, los adornos pesados escogen su versión uno por uno y no por tramos de 40 metros. Medido en este computador contra los viejos: en baja, cerca de 1 ms más por cuadro; en alta, entre 2 y 8 % según el mapa.

## D-153 — El rally de catorce etapas: guion como dato y carro que no se arregla solo
**Fecha:** 2026-12-26
**Decisión:** la historia principal de DAKART es un rally de 14 etapas, cada una en su propio mundo abierto. Están las tres primeras. La historia de las nueve pistas queda como "Clásico".
**El guion es una lista de señales** (cuándo pasa algo, quién habla, qué hace cada rival) y lo que se recuerda son marcas de texto. Así una mecánica nueva del dueño es una condición o una acción más, sin tocar la física ni el dibujo.
**Los rivales tienen papeles:** cada uno intenta ir a cierta distancia del jugador. Si la historia necesita a alguien varado en un hito y viene atrasado, se le adelanta cuando el jugador está a más de 350 metros. Es una trampa a propósito: sin ella, a veces la escena no ocurría.
**Los repuestos** pagan todo: arreglar en el campamento, el taller de un hito y ayudar a otro. Por eso ayudar cuesta.
**Carga:** la próxima etapa se arma en otro hilo durante el campamento. Un mundo toma unos 4 segundos en este equipo y pasarlo de un hilo a otro, 0,15. Si no se puede abrir otro hilo, se arma al salir.
**Las tierras se reutilizan:** las tres etapas usan el terreno de Travesía, Nevado y La Gran Duna con otra ruta, otra hora y pueblos. Las once que faltan piden tierras nuevas.

## D-154 — Las casas de DAKART se dibujan con su propio sombreado
**Fecha:** 2026-12-26
**Decisión:** casas e iglesias van en una pasada aparte (`HOUSE` en `shaders.ts`, `drawHomes` en `scenery.ts`), con tres materiales: `cal`, `teja` y `cuarto`. El desgaste, el color del zócalo, las cortinas, la gente y las luces salen de un número al azar por casa, sin imágenes nuevas.
**Por qué:** el dueño pidió mejor textura, luz y fondo de ventana. En una pasada aparte solo las casas pagan ese cálculo.
**El bombillo de la puerta** no es una luz de la escena (hay pocas y cuestan en todo el dibujo): cada pared calcula el suyo.
**Costo medido** en la plaza de San Brandón, Intel HD 4600, 1366×768: Baja 10,7 ms, Media 27,1, Alta entre 45 y 50; la versión anterior, medida en la misma tanda, dio 42 a 43 en Alta.
**De paso:** en las pistas cerradas las casas miraban a la loma; ahora miran a la vía.

## D-155 — La web en Cloudflare se configura desde el repositorio (2026-12-26)

**Qué:** `wrangler.jsonc` en la raíz dice qué carpeta se sube (`dist/landing`), y `scripts/build.mjs` arma solo la web cuando Cloudflare compila (`WORKERS_CI=1`).

**Por qué:** el proyecto que creó el dueño quedó como Worker con los comandos que Cloudflare propone (`pnpm run build` y `npx wrangler deploy`). Con esto esos comandos sirven tal cual y no hay que escribir otros en el panel. En el PC, `pnpm build` sigue armando el programa de siempre.

**Límite:** el nombre del archivo (`raster`) puede no coincidir con el del proyecto en Cloudflare; si el registro lo reclama, se cambia ahí. Las variables `VITE_` van en Settings > Build > Build variables and secrets, no en las del Worker.

## D-156 — DAKART le responde al control: vibración para todos y gatillos duros en el de PS5 (2026-12-26)

**Qué:** `rumble.ts` convierte lo que le pasa al carro en vibración (`vibrationActuator`, de la página) y en resistencia de los gatillos del DualSense (WebHID, informe 0x02 por cable). Sin dependencias nuevas.

**Por qué:** lo pidió el dueño, por la pregunta de quien lo prueba con mando: que en primera los gatillos se sientan duros.

**Límites:** el navegador no deja endurecer gatillos de otra forma, y Firefox y Safari no tienen WebHID. Por Bluetooth no se hace, porque el control cambia de modo y el juego puede dejar de leerlo. Al control solo se le mandan los permisos de los gatillos, así no se tocan ni sus luces ni su vibración.

**En la app de PC** RASTER da el permiso solo a ese control (`054c:0ce6` y `0df2`) y solo a sus propias páginas.

**Sin comprobar:** está probado con un control simulado. Falta uno de verdad.

## D-157 — La portada de DAKART tiene dos modos: Solo y Con amigos (2026-12-26)

**Qué:** la portada pasa de nueve opciones a cinco, con dos grandes. El rally y las carreras van en Solo; los eventos, en En vivo. Los datos del piloto se cambian solo en el Garaje.

**Por qué:** el dueño vio el menú muy desorganizado y propuso dos modos. Había opciones repetidas en cuatro pantallas y otras que no servían en la calidad escogida.

**Costo:** el rally queda a un paso más de la portada. Por eso es lo primero dentro de Solo, y la portada dice en qué etapa va.

## D-158 — El rally completo: once tierras nuevas y la lava que calienta (2026-12-26)

**Qué:** las etapas 4 a 14, cada una con su propia tierra (`rally-lands.ts`), su cielo y su parte de la historia (`rally-acts.ts`). La primera vez, la presentación de cada etapa no se puede saltar; después sí.

**Por qué:** el dueño pidió terminar el rally, que no se pueda saltar todo y que quede bien bonito. Se bloquea solo la primera vez para que quien repite una etapa no tenga que verla otra vez.

**La lava calienta, no quema:** lo pidió el dueño. Las llantas se recalientan con aviso y, si no se enfrían, se pinchan. El centro del carro se daña poco a poco. Los rivales no quedan fuera por la lava, porque un rival solo queda fuera si lo saca el jugador.

**El volcán** se rehizo a partir de fotos reales que mandó el dueño: corteza negra en cuerdas, escombros, ríos delgados y conos de ceniza con óxido. Las fotos solo se miraron; no están en el juego.

**Los rivales que se varan:** antes podían quedarse atrás y el jugador nunca los encontraba. Ahora el que tiene cita con la historia se mantiene adelante.

**Costo:** el campo de lava toma unos 32 ms por cuadro en este computador, contra 26 del punto más pesado del desierto (calidad Media).

## D-159 — Diez carros, con diseños propios basados en rallies de verdad (2026-12-26)

**Qué:** se rehicieron la Mula, la Avispa, el Buitre y el Cometa; el Toro se limpió y quedó como camión de rally; y entraron tres nuevos: Grillo, Lince y Tapir. El Colibrí y el Sapo no se tocaron.

**Por qué:** al dueño solo le gustaban el Colibrí y el Sapo, y pidió buscar qué carros corren de verdad para hacer diseños con esa base. Los carros anteriores salían de películas de desierto; estos salen de rallies.

**Límite:** de los carros reales se toman proporciones y tipo de carro. Nunca marcas, logos ni nombres.

**Código:** cada carro es una receta (`car-designs.ts`) hecha con piezas comunes (`car-kit.ts`). El alerón va aparte del casco, para que el garaje lo pueda cambiar.

**Rivales:** cuatro cambiaron de carro. Kilo, el debutante, corre en el más chiquito.

## D-160 — La puesta a punto: ajustes listos, generales y por partes (2026-12-26)

**Qué:** el ajuste viejo de suspensión (altura y dureza, tres pasos cada una, igual para todos los carros) se cambió por una puesta a punto completa, guardada por carro.

**Por qué:** el dueño pidió un editor más realista, con ajustes predeterminados para quien no sabe, generales y avanzados.

**Cómo:** todo va en pasos enteros de -3 a 3, y 0 es de fábrica. `tuned()` los convierte en los números que usa la física; sin ajustes devuelve la misma ficha, así que los rivales y las repeticiones no cambian.

**Los consejos por mapa** salen de contar los pisos de cada recorrido y ver qué llanta agarra más. No se pusieron a ojo.

**Límite:** por la red no viajan las piezas. Los demás ven el carro de fábrica.

## D-161 — El retrovisor muestra de verdad lo que hay atrás (2026-12-26)

**Qué:** la cabina lleva un cristal con la escena dibujada hacia atrás. Mirar atrás en primera persona ya no gira la cabeza a un lado: lleva los ojos al espejo y lo acerca. El teclado ahora también puede mirar atrás, con la Z.

**Costo:** la imagen es pequeña (768 × 195) y usa los mismos programas de la escena, así que no hay que compilar nada nuevo salvo el cristal y el polvo. De reojo se dibuja uno de cada tres cuadros; mirándola, todos. En este computador, en Media, suma de 1 a 3 ms de reojo y de 3 a 7 ms mirándola.

**Una trampa a propósito:** la vista sale del centro de la cabina y no del cristal, que está más cerca de quien maneja. Desde el cristal, la silla tapaba media imagen.

## D-162 — El vidrio roto sale de las abolladuras (2026-12-26)

**Qué:** las grietas no se guardan aparte. Se calculan de cada abolladura: dónde cayó y qué tan honda es. Por eso viajan en línea, pasan de una etapa a otra y desaparecen al reparar, sin tocar las reglas ni el servidor.

**Cómo se ve:** cada golpe rompe el vidrio que tiene enfrente. El parabrisas y el de atrás se agrietan en forma de araña, con el centro molido. Los de los lados son templados, así que con un golpe duro se desgranan y queda el hueco. Desde la cabina, la grieta salta de golpe y sigue corriendo un rato; con golpes muy duros también se parte el retrovisor.

**Costo:** el dibujo es matemático, sin imágenes. En este computador, en Media y en la selva, la cabina pasa de 31,7 a 33,3 ms con todos los carros rotos; por fuera no se nota.

**De paso:** la lata y el empaque de las ventanas ahora son marcos. Antes había lata detrás del vidrio y, al abollarse la puerta, se asomaba y tapaba la ventana.

## D-163 — Las luces de los carros alumbran de verdad (2026-12-26)

**Qué:** cada carro lleva sus faros y sus luces de atrás, de día suaves y de noche a plena fuerza. Antes solo alumbraba el carro propio, y en las etapas de mundo abierto ni siquiera ese llegaba al piso.

**Cómo:**
- El lugar de cada faro sale de la malla del carro, no de una lista aparte. Si se cambia un diseño, las luces lo siguen.
- El polvo, el humo, la lluvia y la nieve atrapan la luz. A contraluz se encienden más, así que un carro se ve venir entre el polvo antes que su silueta.
- Con humo de por medio, el faro pierde el centro y gana un halo del color del polvo.
- Un golpe hondo encima de un faro lo apaga, y el carro alumbra menos.
- El haz se dibuja en el aire según el clima.

**Límites:** alumbran la vía cuatro carros en Alta y Ultra, dos en Media y uno, el propio, en Baja. En Mínima ninguno: solo se ven los resplandores. La luz de un carro atraviesa a los demás, porque darle sombra a cada faro costaría demasiado.

**Costo:** en este computador, de 1 a 3 ms en Media y medio milisegundo en Baja, comparado con el mismo juego sin los faros nuevos.

## D-164 — Los carros de DAKART se ganan en el rally (2026-12-27)

**Qué:** todos empiezan con el Colibrí, y cada una de las catorce etapas entrega un carro. Valen en todos los modos. Se hicieron cinco nuevos para completar: Iguana, Zorro, Mamut, Armadillo y Cóndor.

**Por qué:** lo pidió el dueño. El orden no es por potencia: cada carro ayuda en la etapa que sigue. El Mamut se gana justo antes de la selva y el Zorro antes del salar.

**Cómo:**
- Se guarda hasta qué etapa se ha llegado alguna vez, aparte del rally en curso. Empezar otro rally no quita carros.
- Lo que ya se había ganado en Clásico o en un rally empezado se respeta.
- En el campamento se cambia de carro. Antes se corría con uno solo de principio a fin; con premios por etapa eso los volvía inútiles hasta terminar. Cada carro conserva sus golpes, así que cambiar da un respiro pero no repara nada.

**Límite:** antes, en carrera libre se podía usar cualquiera. Ahora no.

## D-165 — La placa con el nombre (2026-12-27)

**Qué:** cada carro lleva adelante y atrás una placa crema con la bandera y el nombre de quien maneja, también los rivales y los amigos.

**Cómo:** no hay una posición a mano por carro, solo la altura. El resto lo busca el programa apoyando la placa contra la lata, y se abolla con ella. De lejos (45 m) no se dibuja.

## D-166 — La cuenta de RASTER en DAKART (2026-12-27)

**Qué:** DAKART usa la misma cuenta de RASTER que la web y PULSO. Jugar nunca la pide.

**Por qué:** lo pidió el dueño. Sirve para seguir el rally y conservar los carros en otro equipo.

**Cómo se junta:**
- De etapas, estrellas y marcas queda siempre lo mejor de los dos lados.
- Del rally en curso vale el que se siguió jugando; si se siguió en los dos equipos, el que va más lejos.
- Al entrar con otra cuenta, lo de la anterior no se le pega.
- Durante una carrera no se cambia nada: se guarda al volver al menú.

**De dónde sale la dirección de la nube:** la que publica la web, la misma que lee PULSO. El paquete de la tienda no lleva claves.

**Límites:** la partida para dos en el mismo computador no usa la cuenta. El progreso lo manda el juego de cada quien, así que no sirve para una tabla de ganadores.

## D-167 — Los letreros de DAKART (2026-12-27)

**Qué:** todo lo que se lee en el desierto y en el tablero usa la misma placa: crema con borde negro, etiqueta arcilla cortada en diagonal, cinta de peligro abajo y letras de molde inclinadas.

**Colores con significado:** crema informa, ámbar avisa y arcilla manda parar.

**Por qué:** lo pidió el dueño. Antes cada letrero tenía su propio estilo, y los de neón no parecían de un rally. La identidad es propia: no usa logos, nombres ni formas de un rally real.

**Las señales de curva** muestran el mismo número que las notas del copiloto, de 1 (cerrada) a 6 (abierta).

## D-168 — La escuela de manejo de DAKART (2026-12-27)

**Qué:** un tutorial que se maneja, con un paso a la vez. No se avanza por leer sino por hacer, y todo paso se puede saltar.

**Por qué en el salar:** es plano y abierto, así que nadie se estrella mientras aprende, y el primer hito queda cerca para enseñar la brújula y el taller.

**No es obligatorio:** el menú lo señala, pero quien ya sabe entra directo a correr. En un bar nadie espera a que otro termine un tutorial.

**Límites:** no enseña transmisión, radio ni volver a la vía; esos van en la lista de controles.

## D-169 — De dos a cuatro en la misma pantalla (2026-12-27)

**Qué:** la pantalla dividida de D-147 crece hasta cuatro con el mismo mecanismo: un juego completo por cuadro y una sala que vive en la página.

**Por qué así:** ya estaba probado con dos y no toca las reglas ni la red. La alternativa, un solo juego con cuatro cámaras, rendiría mejor, pero obligaba a rehacer el tablero, el sonido y la entrada.

**Límites:** cada cuadro repite el trabajo del procesador. Con tres o cuatro, la calidad automática baja un escalón y la carta se dibuja menos veces por segundo. Hay un solo teclado y un solo celular, así que para cuatro hacen falta al menos dos controles.

## D-170 — La cámara de fotos de DAKART (2026-12-27)

**Qué:** un modo aparte que congela la carrera y deja componer la foto alrededor del carro propio.

**Por qué con los dos sticks:** es lo que ya usan muchos juegos para esto, no quita ningún botón de manejar y casi no se hunden los dos por accidente.

**Por qué alrededor del carro y no libre del todo:** así siempre hay algo en el cuadro, y nadie se pierde ni ve el mapa por debajo.

**Por qué una calidad más y no Alta directo:** en un equipo sin tarjeta gráfica, preparar Alta congelaba el juego 13 segundos.

**Privacidad:** la foto se guarda en el equipo y no se envía a ningún lado.

## D-171 — El sonido de DAKART sale de donde está cada cosa (2026-12-27)

**Qué:** motores, golpes y demás sonidos del mundo se ubican alrededor de la cámara: a los lados, adelante, atrás, arriba y abajo. Lo de atrás y lo de abajo suena más opaco.

**Por qué con lo que trae el navegador:** su filtro de oído (HRTF) no pesa en la descarga y funciona sin internet.

**Qué no se ubica:** el carro propio, la música y los narradores, que no están en un lugar de la pista.

**Límite:** arriba y abajo se notan sobre todo con audífonos. Con los parlantes de un bar queda izquierda y derecha.

## D-172 — Cada juego tiene su propia pausa (2026-12-27)

**Qué:** Start o Escape abre la pausa del juego, con su propio diseño. Ahí hay un botón "Configuración RASTER" que abre el menú de RASTER; al cerrarlo se vuelve a la pausa del juego.

**Por qué:** el dueño quiere que cada juego se sienta completo por su cuenta. La pausa de RASTER tapaba lo que cada juego sí sabe mostrar, como sus controles.

**Cómo:** el juego le manda a RASTER `{raster:'pausa', menu:true}` y RASTER le avisa con `raster-pause` cuando abre y cierra. Fuera de la app, el botón no sale.

## D-173 — DAKART prepara el dibujo sin detener el juego (2026-12-27)

**Qué:** los programas de la tarjeta gráfica se piden sin esperar. Mientras faltan, la transmisión dice "Sintonizando" y se sigue viendo la carrera.

**Por qué:** la primera vez que se abría la transmisión, el juego se quedaba quieto hasta compilarlos todos, y el sonido seguía. La primera defensa dejaba por fuera las partidas de un solo carro.

## D-174 — Las voces en vivo de DAKART van en un solo archivo de frases sueltas (2026-12-27)

**Qué:** `envivo.mp3` son 689 mp3 pequeños pegados. `takes.ts` dice en qué byte empieza cada uno, y el juego prepara solo la frase que va a sonar. Quedan en memoria las últimas 30.

**Por qué:** abrir entero un audio de 17 minutos ocuparía unos 180 MB de memoria, demasiado para un celular. Con un archivo por frase habría que pedir 689. Así pesa 7,5 MB y se baja una sola vez.

**Los nombres:** se graban los 169 más comunes y, para los demás, el país. Generar cualquier apodo al momento necesita internet, y DAKART tiene que funcionar sin él.

## D-175 — Las voces del rally van en su propio archivo (2026-12-27)

**Qué:** `rally.mp3` tiene las 409 frases de Chucho, Marisol, Doña Berta y los siete rivales, con el mismo sistema de D-174. Se baja solo al entrar al rally. Si no ha llegado, todo sigue en letras.

**Por qué:** pesa 12,7 MB. Quien solo juega carreras sueltas no tiene que bajarlos.

**Quién suena cómo:** Doña Berta y los rivales, en plena ruta, pasan por un filtro de radio. En el campamento y en la presentación suenan limpios. Mientras hablan, la cabina se calla.

## D-176 — Expulsar, rivales de la máquina y rally en la sala de DAKART (2026-12-27)

**Por qué:** el dueño creó una sala y no pudo sacar a nadie, poner bots ni correr el rally con su amigo.

**Decisión**
- **La sala dice lo que sabe hacer** (`can`), y el juego solo ofrece eso. Así el juego nuevo funciona con la sala de Cloudflare vieja, y no hubo que cambiar la versión del protocolo.
- **Los rivales los calcula el computador de quien manda,** igual que cuando uno solo deja ver su carrera. Viajan en el mismo mensaje que su carro, así que no gastan más mensajes en Cloudflare.
- **La carrera termina cuando llega la gente.** A los rivales que siguen se les calcula la hora de llegada.
- **La tabla del rally la lleva la sala,** no cada jugador.
- **Expulsar** bloquea un número al azar guardado en ese equipo, que solo conoce la sala. No es infalible: quien borre los datos del navegador puede volver.
- **Quien no termina una etapa suma cinco minutos sobre el último,** y no los quince del rally de uno: con amigos, quince sacarían a cualquiera de la pelea en el primer choque.

**Se dejó por fuera:** los golpes de una etapa a otra, los campamentos con sus conversaciones, la presentación de cada etapa y los carros varados. Están pensados para uno solo.

## D-177 — La transmisión de DAKART se escribe por conversaciones (2026-12-28)

**Por qué:** al dueño le sonaba cortada y sin conversación, no le gustó la voz de la presentadora y pidió música de fondo.

**Decisión**
- **La unidad del guion es la conversación,** no la frase: lo que dice Chucho, lo que contesta Marisol y a veces un remate. Antes la respuesta se sorteaba aparte y podía no tener que ver.
- **La respuesta siempre va,** salvo que pase algo grande. El remate sí le deja el turno a una noticia.
- **Marisol es Cristina,** de la biblioteca de ElevenLabs. El dueño aprobó Cristina o Natalia.
- **La música es de estudio de televisión, muy baja,** en una sola pista que da la vuelta. La primera, hecha por código, le pareció horrible y muy dura.
- **En la transmisión completa los motores quedan detrás de las voces.** Sonaban casi igual de fuerte. Manejando no cambian.

## D-178 — El carro propio de DAKART se oye alrededor de quien maneja (2026-12-28)

**Por qué:** el dueño pidió mejorar el sonido con audífonos. Manejando, los dos oídos recibían casi lo mismo (98 a 99 % igual): el motor propio iba entero al centro y tapaba lo que sí tenía lugar.

**Decisión**
- **El motor propio se reparte:** graves al centro, motor adelante, escape atrás y rebotes distintos en cada oído. Cambia lo que decía D-171, que lo dejaba quieto en el centro.
- **Lo lejano pierde agudos** y lo que pasa cerca (árboles, postes, casas) zumba. Así la distancia se nota sin subir el volumen.
- **"Sonido con ubicación" apagado** lo deja todo al centro, como antes. Sirve para el parlante de un bar.

## D-179 — Los controles en la pantalla del celular (2026-12-28)

**Por qué:** el dueño pidió con urgencia que RASTER en el celular no se corra, que los controles sirvan en los juegos, sobre todo en DAKART y PULSO, y que los botones no estorben.

**Decisión**
- **Un juego puede dibujar sus propios controles:** lo dice con `"touch": true` en su `raster.json`, y RASTER quita los suyos. DAKART y PULSO lo usan. Una cruz con A y B no alcanza para manejar un carro.
- **DAKART: franja para girar a la izquierda, pedales a la derecha.** La franja gira poco o mucho según dónde esté el dedo. Un solo pulgar sostiene el acelerador y se desliza al nitro o al freno de mano.
- **PULSO sigue con sus gestos** (tocar, deslizar, dos dedos). Solo se le quitó lo que tapaba y se le puso una salida.
- **El juego va entre los pulgares.** TANKS y STICKBRAWL se dibujan en el hueco que deja el mando, con su forma. Se ven más chicos, pero nada queda debajo de un botón.
- **Los menús se tocan.** El mando solo sale jugando. En "¿Quién juega?", quien toca el juego ya está adentro.
- **La página no se corre ni se acerca con dos dedos.** RASTER se lo impide también a los juegos invitados.

**Se dejó por fuera:** mover o agrandar los botones a gusto, y girar inclinando el celular.

## D-180 — RASTER se instala desde la página (2026-12-28)

**Por qué:** el dueño pidió poder instalar la versión web como aplicación.

**Decisión**
- **Es la misma página,** con un manifiesto y un guardador propio (`apps/screen/web/app/sw.js`), sin dependencias nuevas. Abre a pantalla completa y acostada, con su ícono.
- **Con internet manda lo publicado;** sin internet, lo guardado. Nadie se queda en una versión vieja.
- **Al instalar se guarda lo básico.** Cada juego grande se guarda al abrirlo la primera vez: juntos son decenas de megas.
- **En iPhone se instala a mano** (Compartir, Agregar a inicio), porque Apple no deja ofrecer un botón. RASTER muestra los pasos.
- **"Atrás" en Android** va del juego a la pausa, al catálogo, al inicio y ahí sí sale. Antes cerraba la partida.

**Límite:** el iPhone puede borrar lo guardado si pasan semanas sin abrirla. Las salas con amigos necesitan internet.

## D-181 — Avisos a las aplicaciones sin sacar versión nueva (2026-12-28)

**Por qué:** el dueño quiere poder mandar anuncios, o cerrar la aplicación si algo sale mal, sin esperar a que la gente actualice.

**Decisión**
- **Se escriben en la web,** en `/comunidad/avisos/`, con una cuenta moderadora. No hay una contraseña aparte: una clave compartida se filtra y no dice quién la usó. Quien decide es la base (tabla `app_notices`).
- **Dos clases.** Un aviso se lee una vez y se cierra. Un cierre no deja entrar hasta que se retira.
- **A quién:** todo RASTER o un solo juego; en todas partes, solo instalado o solo en la web; y, si se quiere, solo hasta cierta versión.
- **Cuándo se ve:** RASTER mira al abrir, cada 15 minutos y al volver el internet. Sale en el Inicio, o al abrir el juego cerrado. Nunca encima de una partida ni del Modo Fiesta.
- **Sin internet no pasa nada:** RASTER abre y se juega igual. Un aviso que llega mal escrito se ignora, para no cerrar nada por accidente.

**Límites**
- Un cierre no es una protección: sin internet no llega, y quien sepa puede saltárselo. Sirve para emergencias y para pedir que actualicen.
- Solo funciona desde la 0.6.4 en adelante. Los paquetes sueltos de DAKART y PULSO no lo tienen.
- En DAKART y PULSO abiertos con enlace directo tampoco sale: el aviso lo muestra RASTER.

## D-182 — DAKART: penalizaciones de tiempo por chocar (2026-12-28)

**Por qué:** el dueño las pidió "por tiempo" y "bien evaluadas".

**Decisión**
- Se compara cómo venía cada carro 0,6 segundos antes del golpe. Paga quien se acercó más rápido; de lado, quien se le echó encima al otro.
- En la duda no se castiga a nadie. Es mejor dejar pasar un golpe que castigar a quien no fue.
- Corriendo solo, en Travesía y rally; en las pistas cerradas empujar es parte del juego. Con amigos, en cualquier mapa.
- Con amigos cada computador ve los carros con algo de retraso. Por eso la sala cobra solo si los dos señalan a la misma persona, y cobra lo menor.

**Límite:** el computador de cada quien juzga sus propios choques. Alguien con el programa modificado puede callar los suyos, y entonces no paga. No puede hacer pagar a otro.

## D-183 — DAKART: carro varado y ayuda (2026-12-28)

**Por qué:** el dueño quiere que se pueda ayudar a quien quede dañado del todo, con amigos y corriendo solo.

**Decisión**
- Dañarse del todo deja el carro varado. Corriendo solo ayuda un rival cercano o un camión de asistencia; con amigos, quien pare al lado.
- Ayudar no pide botón: basta parar cerca. Funciona igual en celular, mando y teclado.
- A quien ayuda se le devuelve el tiempo más 6 segundos, medido por la sala y una vez por pareja.
- El camión llega una sola vez por carrera, para que cuidar el carro siga importando.

## D-184 — Programa propio para transmitir DAKART (2026-12-28)

**Por qué:** en el equipo del dueño (dos núcleos, Intel HD 4600), OBS deja el juego entre 16 y 29 cuadros por segundo, según el tamaño y la forma de capturar.

**Decisión**
- Un programa aparte (`scripts/directo`) con Electron, que ya usa RASTER, y ffmpeg solo para enviar. No se agrega ninguna dependencia al repositorio.
- La imagen se pide al motor que dibuja el juego, al tamaño de la ventana, y la amplía el codificador de la tarjeta. Pedirla ya en 1080p obliga a dibujar la página entera más grande.
- La calidad para transmitir vive en DAKART y no cambia ninguna de las otras.
- La clave de YouTube la pega el dueño en el programa; se guarda cifrada con su cuenta de Windows y se borra de los registros.

## D-185 — DAKART: el sonido no puede costar más de lo que el equipo aguanta (2026-12-29)

**Por qué:** el dueño oía reventar el sonido en la largada y al abrir la transmisión. Eran dos cosas: la mezcla se pasaba de 1 y se recortaba, y con ocho carros el sonido gastaba cerca del 90 % de un núcleo, así que no alcanzaba a entregarse a tiempo.

**Decisión**
- Lo que está en silencio se desconecta: calla y no cuesta.
- Los filtros leen sus perillas cada 3 milésimas, no en cada muestra, y a ninguna perilla se le pide lo mismo dos veces.
- Se oyen los tres rivales más cercanos, no los siete.
- Al final de la mezcla hay un tope suave: nada pasa de 1.
- El sonido se prepara con 40 milésimas de margen en vez de 10.
- Si aun así se atrasa tres segundos seguidos, se aligera solo: un rival, sin eco ni ubicación.

**Costo:** el sonido llega unas 30 milésimas después que antes, y la mezcla quedó un poco más baja.

## D-186 — DAKART: cada pantalla del menú con una sola cosa importante y su propia cara (2026-12-29)

**Por qué:** el dueño encontró los menús incómodos en general, no solo en el celular: muchos botones del mismo tamaño, sin jerarquía, y siempre el mismo carro a la derecha. La portada le gusta y se queda.

**Decisión**
- Cada pantalla tiene una sola opción grande, en ámbar: la que lleva a correr. Lo demás va más chico y agrupado con un título ("La carrera", "Tu carro", "En el campamento").
- El botón para entrar a una carrera dice "Correr", nunca "Salir".
- Lo que se ve al lado depende de dónde se está: el lugar que se va a correr, un televisor en "En vivo", tarjetas con foto en Solo. El carro sale solo cuando se está escogiendo el carro.
- Multijugador separa "En línea" de "Sin internet". Lo que en un celular no se puede hacer queda visible, apagado y con la razón.
- Ajustes son tres fichas (Controles, Gráficos, Sonido), no tres pantallas distintas.
- Flechas y mando se mueven hacia donde está el botón, no por orden de lista: con tarjetas al lado, la lista no servía.

**Costo:** cuando la foto tapa todo, el 3D de atrás no se dibuja: esas pantallas calientan menos que antes.

## D-187 — DAKART: abre con su intro, el menú suena a radio y el rally termina con premiación (2026-12-29)

**Por qué:** el dueño dijo que el juego empezaba "muy de golpe", que la música del menú no le gustaba y que el final del rally era muy seco.

**Decisión**
- **Intro:** sale siempre antes del menú. Antes se rendía si el video no cargaba en 2,5 segundos, y con datos de celular no se veía nunca; ahora espera hasta 8 con el logo puesto.
- **Radio:** el menú pone la misma radio del carro, desde una emisora al azar. Se cambia o se apaga arriba a la derecha, o con G. La música generada queda solo para la carrera.
- **Premiación:** cinco escenas en el campamento de la última meta, con las frases ya grabadas de los rivales. Se usa el podio y el público que ya existían.
- Las frases nuevas salen en letras. No se graban hasta que haya créditos.

**Costo:** la intro pide un toque al empezar, porque el navegador no deja sonar nada sin él.

## D-188 — DAKART: por el carro inutilizable vienen y se lo llevan (2026-12-29)

**Por qué:** quedar fuera era un corte seco al campamento. El dueño pidió un helicóptero y otros carros que vengan por él.

**Decisión**
- Tres tomas, 12 segundos: helicóptero, llegada de la camioneta y el planchón, y salida con el carro amarrado.
- La carrera no se detiene: los rivales siguen y el resultado no cambia.
- Se salta con cualquier botón. Si el carro cayó lejos de la vía, no sale.
- Es solo de quien juega: por los rivales destruidos no va nadie, para no gastar equipo.

## D-189 — DAKART: cuando nadie toca nada sale la transmisión completa, no un video (2026-12-29)

**Por qué:** antes arrancaba una carrera muda, sin narradores, por 45 segundos. El dueño aprobó una transmisión de verdad.

**Decisión**
- Se usa lo mismo que ve quien corre: la presentación de la etapa y el director de la transmisión, sobre una carrera que maneja la máquina. Un video pesaría más y siempre sería el mismo.
- Solo en las tres tierras abiertas, porque ahí hay cabina. Rota entre ellas; no se muestran las etapas del rally.
- Dura la presentación más dos minutos y medio de carrera, y vuelve al menú.
- El carro que sería del jugador lo lleva alguien con nombre grabado, para que los narradores no digan "Tú".
- Mientras está al aire, un letrero fijo dice cómo entrar a jugar.

**Costo:** carga una tierra completa, así que tarda más en salir y calienta más que antes.

## D-190 — Los menús de RASTER: una cosa grande por pantalla, y lo demás adentro (2026-12-29)

**Por qué:** el dueño, probando en el celular, los encontró incómodos: muchos botones iguales, sin jerarquía, y no se entendía qué era con internet y qué sin internet.

**Decisión**
- **Inicio:** "Jugar" grande, "Con amigos" debajo, Modo Fiesta y Arte medianos, y Cuenta, Comunidad y lo demás chicos.
- **"Con amigos"** tiene dos caminos con su etiqueta: "En línea" (con internet) abre DAKART directo en sus salas; "En este dispositivo" (sin internet) deja solo los juegos de varios en la misma pantalla. La conexión por VPN queda ahí, chica, y sigue también en el catálogo.
- **Pausa:** cinco opciones en vez de nueve. Sonido, música, modo liviano, proyección y retraso pasan a "Ajustes". B o Esc devuelve de los ajustes a la pausa.
- **Catálogo en la web:** sin el cuadro de jugadores, que ahí quedaba vacío. DAKART ocupa cuatro cuadros y se ven cinco juegos sin bajar.
- **Celular:** los menús usan toda la pantalla a lo ancho y las letras son más grandes. Si solo está quien tocó, no se pregunta "¿Quién juega?" (en TANKS TANKS sí, porque ahí se arma el tanque).
- El botón para entrar a la partida dice "Jugar".

**Costo:** quien ya sabía de memoria dónde estaban sonido o proyección en la pausa tiene un paso más.

## D-191 — DAKART: micrófono de cercanía, directo entre los jugadores (2026-12-29)

**Por qué:** el dueño lo aprobó: hablar con quien va cerca, apagado de entrada, apretando para hablar, y solo entre amigos.

**Decisión**
- **La voz va directo** de un equipo a otro (WebRTC, que ya trae el navegador: no se agrega ninguna dependencia). La sala solo pasa el mensaje con el que se encuentran, y solo entre dos que prendieron la voz.
- **Sin servidor que la retransmita.** Si la red de alguien no deja, el juego lo dice y se sigue sin voz con esa persona.
- **Se transmite solo mientras se aprieta:** H en el teclado, el stick izquierdo hundido en el control, o el botón Hablar en el celular.
- **Distancia:** hasta 14 metros se oye de lleno, desde 170 no se oye, y suena del lado donde va el otro carro. En la sala y después de llegar se oyen todos los que tampoco corren. Mientras alguien habla, el juego baja a la mitad.
- **Hasta ocho con la voz prendida** por sala: cada uno le habla directo a los demás, y con más se ahoga una conexión de casa.
- No hay en los eventos, ni para el público, ni en la carrera de uno solo.
- Sin micrófono o sin permiso, igual se oye a los demás.

**Costo**
- Al ir directo, cada uno podría ver la dirección de internet del otro. El juego lo dice antes de prenderla.
- Para encontrarse por internet cada equipo le pregunta su dirección a Cloudflare, donde ya están las salas. Por ahí no pasa la voz. En red local no se usa.
- Las redes muy cerradas (algunas de datos de celular o de oficina) no van a dejar.
- El navegador solo da el micrófono en páginas seguras: en la red local por `http`, los demás equipos oyen pero no hablan.

## D-192 — DAKART: la cabina muestra algo al lado, y la presentación abre con publicidad de Mamut Herd

**Fecha:** 2026-12-29. Lo pidió el dueño ("que empiece como una transmisión de verdad"). El plan completo está en `docs/juegos/DAKART-TRANSMISION.md`.

**La cabina**
- A pantalla completa, cada visita rota: la carrera, la tabla, una foto y la carta. En la pantallita no cabe nada y sigue igual.
- Las cámaras de la carrera no se tocaron. El recuadro tiene su propio director, que nunca corta a la cabina, y se dibuja con lo mismo de la pantallita.
- Mientras hablan de lo que se ve, el plano espera, máximo 14 segundos.

**La publicidad**
- Solo lo que la página de Mamut Herd da por disponible o en beta, con sus mismas frases, letras y colores. Sin precios, cifras ni clientes.
- PULSO no se anuncia mientras tenga Find Your Flame. Hay una prueba que lo cuida.
- En el rally no hay, para no cortar la historia.
- Las letras van en trazos y no en fuentes: pesan menos y no hay que esperar a que carguen. Salen de `scripts/dakart-pauta.py`, que lee la página de Mamut Herd del computador del dueño.
- No se mide nada ni se abre ninguna página. Funciona sin internet.

## D-193 — DAKART: en la sala hay tres puestos: piloto, copiloto y transmisión

**Fecha:** 2026-12-29. Lo había pedido el dueño para la sala de amigos.

**Decisión**
- **El copiloto y quien transmite son gente de la sala que no corre.** Ocupan puesto, pero no salen en la fila, no suman tiempo y nadie los espera para la salida.
- **El copiloto va dentro del carro de otro.** En su equipo ese carro queda de primero en la lista: así la cámara, la brújula, la carta y el tablero son los mismos del piloto, sin escribir otra pantalla.
- **La sala decide quién le habla a quién.** Las señas y la marca le llegan solo a su piloto, y solo si las manda su copiloto. Hay cinco señas fijas, sin texto libre, y máximo cuatro por segundo.
- **Las cámaras viajan como una orden** (cuál cámara y sobre qué carro), no como video: cada equipo dibuja la suya. Quien mira puede escoger otra por su cuenta y volver con "arriba".
- **Un copiloto por piloto y una sola persona en las cámaras.** Si se va el piloto, su copiloto pasa a otro que vaya solo; si no hay, vuelve a manejar.

**Costo**
- Del carro del piloto solo viaja lo que ya viajaba: al copiloto no le salen gasolina, turbo ni nitro.
- Una sala publicada antes de esto no ofrece los puestos. Un juego de antes puede estar en la misma sala, pero no ve las señas ni sigue las cámaras.

## D-194 — DAKART: el video de la repetición se dibuja de nuevo, no se graba la pantalla

**Fecha:** 2026-12-29. El dueño había pedido repetición y exportar video, para publicidad.

**Decisión**
- **La repetición es la carrera corrida otra vez.** Se guarda lo que hizo el jugador en cada paso, y con la misma semilla sale idéntica. Pesa muy poco y permite cualquier cámara.
- **El video se arma cuadro por cuadro** desde esa carrera: primero el sonido, después la imagen, con los mismos cortes. Por eso un PC lento entrega un video fluido.
- **Lo codifica el navegador** (WebCodecs, H.264 y AAC, que es lo que reciben WhatsApp e Instagram), y el archivo MP4 lo arma código propio (`mp4.ts`, unas cien líneas). Ninguna dependencia nueva, y funciona sin internet.
- **Nada sale del equipo:** el video queda en Descargas.

**Costo**
- Guardar toma varias veces lo que dura el trozo: en el ThinkPad del dueño, unos 27 segundos para 6 de video.
- Con amigos no había repetición en esta versión. Desde D-195 sí.
- La voz de quienes narran y la radio no salen en el video. La radio además es música aparte; la que suena la arma el juego.

## D-195 — DAKART: la repetición con amigos guarda lo que llegó de la red

**Fecha:** 2026-12-29. Completa D-194, que dejaba por fuera las carreras con amigos.

**Decisión**
- La cinta guarda, además de lo que hizo quien juega, **todo lo que la sala le cambió a la carrera y en qué paso exacto llegó:** posiciones, golpes, multas, llegadas, abandonos y ajustes del reloj. Al volver a correrla, vuelve a llegar igual.
- Se descartó guardar por dónde pasó cada carro: pesa más, y se pierden las llantas, la suspensión, el polvo y los golpes.
- **Toda novedad de la sala entra por un solo lugar** (`befall` en `derrape.ts`). Si más adelante la sala le cambia algo nuevo a la carrera, tiene que pasar por ahí, o la repetición sale distinta.

**Costo**
- Cada equipo tiene su propia versión: los carros de los demás se ven como llegaron por esa red, con sus tirones si los hubo.
- Memoria, calculada: cerca de 9 MB en una carrera de ocho y quince minutos, y unos 16 MB con veinte. Al servidor no le cuesta nada.

## D-196 — DAKART: el rescate del carro lo ven todos, sin mandar nada nuevo por la red

**Fecha:** 2026-12-29. Lo pidió el dueño. Completa D-188, donde solo lo veía quien quedaba fuera.

**Decisión**
- **Cada equipo arma el rescate por su cuenta.** La sala ya avisa quién quedó fuera; cuando ese carro para, cada carrera apunta la hora (`haul`) y con eso dibuja todo. No hay mensajes nuevos ni hay que publicar la sala otra vez.
- **Se mueve una copia del carro, no el carro.** La carrera queda igual, y por eso la repetición también sale igual y muestra el rescate.
- **Desde que salen por él, el carro no choca con nadie.** Si no, alguien se estrellaría contra un carro que en su pantalla ya se llevaron.
- **La cámara escoge el ángulo al empezar cada toma,** probando varios y descartando los que tengan un árbol o una roca por delante.

**Costo**
- Dos personas pueden verlo con una fracción de segundo de diferencia.
- El carro inutilizable de un amigo deja de ser un obstáculo a los pocos segundos.

## D-197 — DAKART: la cabina se alumbra por las ventanas, con cálculo y sin mapas de sombra

**Fecha:** 2026-12-29. Lo pidió el dueño: la cabina más realista, según la calidad gráfica.

**Decisión**
- **La luz se calcula, no se guarda en una imagen.** Para cada punto del interior se pregunta si la línea hacia el sol sale por una ventana. Con eso salen las manchas de sol y los reflejos, sin un mapa de sombras más.
- **La cabina tiene su propio programa de dibujo** y se dibuja primero. Lo que tapa ya no se pinta detrás.
- **Los materiales son fórmulas** (cuero, tela, carbono, plástico), sin imágenes nuevas que descargar.
- **La sombra de contacto se mide desde el ojo.** Con las coordenadas del mapa, a varios cientos de metros del origen se perdían milímetros y la cabina y el retrovisor se llenaban de manchas.
- **La calidad decide el detalle:** relieve fino en alta y ultra, grano pintado en media, forma con luz sencilla en mínima y baja.

**Costo**
- En el equipo del dueño, a 1366×768, ir en la cabina cuesta unos 9 ms más por cuadro que la vista de afuera en calidad media. Es lo mismo que costaba la cabina anterior.
- La sombra de las piezas entre sí es aproximada: una mano no deja su sombra en el tablero.

## D-198: APAGÓN es un juego aparte, en el navegador y con motor propio

**Fecha:** 2026-12-30. El dueño pidió un juego de ciudad solo, en el navegador, y dejar los eventos con RASTER para después.

**Decisión**
- (Cambiado por D-205: ya está en el catálogo y en la web.) **No entra al catálogo de RASTER ni al instalador.** Tiene su propia compilación (`vite.apagon.config.ts`) y se abre con `Jugar APAGON.cmd`. Tampoco se publica en la página hasta que el dueño lo diga.
- **Las reglas van aparte del dibujo,** en `packages/games/apagon/`, sin nada del navegador. Así se prueban partidas completas en segundos, y un servidor podría usarlas si un día hay multijugador.
- **El dibujo es WebGL2 propio,** a partir del prototipo del dueño, sin librería 3D. Una ciudad de cubos repetidos no necesita más, y así se controla la calidad en su equipo.
- **La música se fabrica con código.** No hay instrumentos grabados en el equipo, y bajar otros necesita permiso. Los archivos quedan en el repositorio con el programa que los hizo.
- **El nombre, APAGÓN,** sale de la falla en cascada. No es una revisión de marcas.

**Costo**
- La música pesa unos megas y los instrumentos imitan a los de verdad, pero no lo son. Con grabaciones libres sonaría mejor.
- El motor solo sabe dibujar esta ciudad.

## D-199: en APAGÓN la red eléctrica se cae por carga, no por azar puro

**Fecha:** 2026-12-30.

**Decisión:** el riesgo de que una planta se dispare depende de la carga de la red y del desgaste de la planta, y la caída de una puede arrastrar a las demás. La interfaz muestra la carga, lo que hay de sobra y el riesgo de cada planta.

**Por qué:** el juego se llama por la falla en cascada y antes casi no ocurría. Así el apagón se puede prever y evitar, y es una decisión: gastar en plantas de sobra o arriesgarse.

**Qué implica:** en Aprendiz el riesgo es la mitad. Las reglas están en `packages/games/apagon/grid.ts`.

## D-200: en APAGÓN la interfaz vive en las esquinas y cada edificio dice lo suyo

**Fecha:** 2026-12-30.

**Decisión:** la barra de abajo se cambia por una cuadrícula en la esquina, junto al mapa. Los avisos y las noticias se pliegan. El estado de cada edificio se muestra con una señal encima de él. El verde se usa solo para lo que sube o se gana.

**Por qué:** el dueño vio la pantalla muy llena y la ciudad muy quieta. En una pantalla de 1366×681 la barra y las fichas tapaban media ciudad.

**Qué implica:** lo que se mueve se dibuja en la capa viva (`alive.ts`), encima de la imagen quieta que se afina sola. Nada animado debe entrar en la ciudad quieta: obligaría a dibujarla completa en cada cuadro.

## D-201: en APAGÓN se construye donde se quiera, y la distancia es la que cobra

**Fecha:** 2026-12-30.

**Decisión:** se quita la regla de construir pegado a la ciudad. El límite es el terreno abierto, que crece con cada etapa. Lo que queda lejos paga camino y pierde parte de lo que produce, salvo que haya cerca algo que reparta: mercado, estación, puerto o el centro.

**Por qué:** el dueño pidió más libertad y que el lugar definiera cómo se mueven los recursos. Trazar calles a mano sería trabajo sin decisión, así que los caminos salen solos.

**Qué implica:** el camino y el reparto no se guardan en la partida, se calculan de dónde está cada edificio (`roadsOf` y `haul`). El tamaño del mapa está en `SIDE`; nada debe escribir el número a mano.

## D-202: ningún producto mira los efectos reducidos del sistema

**Fecha:** 2026-12-30.

**Decisión:** `prefers-reduced-motion` no se usa en ninguna parte, ni en CSS ni en código. Reemplaza lo que decían las decisiones anteriores sobre bajar o apagar animaciones con «reducir movimiento» (la sacudida de cámara y la comunidad de PULSO, entre otras).

**Por qué:** lo pidió el dueño. Mucha gente apaga las animaciones de Windows para aligerar el equipo, no porque le molesten, y veía los juegos quietos o a medias. Las pruebas tampoco lo mostraban.

**Qué implica:** quien quiera menos movimiento lo pide en los ajustes de cada juego, donde los haya: «Menos movimiento» en APAGÓN y «Movimiento de la letra» en PULSO, apagados de entrada. Al revisar una animación se prueba también con el navegador pidiendo movimiento reducido: debe verse igual.

## D-203: en el rally con amigos cada computador guarda su propio carro

**Fecha:** 2026-12-30.

**Decisión:** los golpes y los repuestos que pasan de una etapa a otra los guarda el equipo de cada jugador, atados al código de la sala. La sala sigue llevando los tiempos y la tabla, y no cambió. El carro solo cuenta como corrido cuando la sala cierra la etapa: si nadie llega, se repite con el carro como salió.

**Por qué:** cada computador ya calcula su propio carro, así que la sala no podría comprobar el daño. Guardarlo ahí sería más mensajes y otra versión de la sala para no ganar nada. Funciona con la sala que ya está publicada y con quien tenga una versión anterior del juego, que corre siempre con el carro entero.

**Los premios van al revés que en el rally de uno:** quien gana recibe 2 repuestos y los demás 3. Con amigos, un mal día no debe sacar a nadie de la pelea.

## D-204: la música de APAGÓN se toca con grabaciones libres de instrumentos de verdad

**Fecha:** 2026-12-30.

**Decisión:** las piezas siguen siendo las mismas, nota por nota, pero guitarra, arpa, contrabajo, cuerdas, trompas, violín, chelos, flauta y cueros grandes salen de grabaciones de músicos. Son dos bancos de dominio público (CC0): VSCO 2 Community Edition y la guitarra española de FreePats. El dueño dio permiso para descargarlos.

**Lo que sigue hecho con código:** voces, tiple, acordeón, maracas, palmas y hierros, porque esos bancos no los traen. La quena se toca con una flauta grabada y un poco de soplo agregado: es lo más cercano que hay libre, pero no es una quena. El chelo que canta es una fila pequeña, no un solista.

**Dónde queda:** las grabaciones (unos 690 MB) no van al repositorio ni al juego; solo van las piezas ya mezcladas, que pesan lo mismo que antes. Para rehacer la música hay que tener los bancos en `.tmp/grab`; `scripts/apagon/grabaciones.py` dice de dónde bajarlos. Sin ellos se toca con los instrumentos imitados y el programa lo avisa.

## D-205: APAGÓN entra al catálogo de RASTER

**Fecha:** 2026-12-30. Lo pidió el dueño: «así como está, ya puedes meterlo en raster». Cambia esa parte de D-198.

**Decisión:** va igual que DAKART (D-140). En la web viene incluido, y en el programa se baja de la Tienda. Así se actualiza sin reinstalar RASTER, y el instalador no carga sus 25 MB, que son casi todos de música.

**Cómo se porta dentro:** se detiene cuando RASTER abre su menú, respeta el botón de sonido y trae «Volver a RASTER» en la portada. Como al llegar ya se tocó la pantalla, la entrada arranca sola, sin la puerta.

**Se presenta como beta y de una persona, con mouse y teclado o con los dedos.** No simula el mouse con un mando: es un juego de señalar lotes y leer gráficas, y a medias se jugaría mal.

`Jugar APAGON.cmd` y `pnpm apagon` siguen abriéndolo suelto.

## D-206: los consejos de APAGÓN salen de las mismas reglas y se prueban en una copia de la ciudad

**Fecha:** 2026-12-30.

**Decisión:** cada consejo es una orden que hoy se puede dar, con la cifra que lo sostiene. Nadie aconseja lo que no se puede pagar. «¿Y si…?» juega los meses que siguen en dos copias, con la orden y sin ella y con el mismo azar, así que la diferencia es de la orden.

**Por qué así y no con frases fijas:** el juego cambia de reglas seguido, y un texto escrito a mano se vuelve mentira sin que nadie lo note. Una prueba automática da cada consejo en ciudades de ejemplo y falla si alguno es imposible.

**Costo:** la cuenta toma cerca de medio segundo, y por eso corre aparte para no trabar la ciudad. Es una estimación, porque no adivina sucesos ni rivales, y el juego lo dice.

## D-207: DAKART y APAGÓN tienen página propia dentro de la web de RASTER

**Decisión:** `/dakart/` y `/apagon/`, cada una con la identidad de su juego y su enlace en la barra, como PULSO. Los demás juegos no llevan página (lo pidió el dueño). No se abren sitios ni dominios aparte.

**Por qué:** quien busca el juego debe llegar directo a él, y un solo sitio suma para todos. Tampoco cuesta nada.

**Cómo:** los textos viven en `apps/landing/games.ts` y la página sale escrita al compilar, sin JavaScript, para que Google y la gente lean lo mismo.

## D-208: en DAKART nada se arma por primera vez durante la carrera

**Fecha:** 2027-01-01.

**Decisión:** los programas de la tarjeta de video que usa la cabina, con el vidrio roto incluido, se arman detrás de la pantalla de carga. Cuando la calidad automática baja, la nueva se prepara por detrás, de a un programa, y entra cuando está completa; mientras tanto se sigue dibujando con la de antes.

**Por qué:** armarlos en el momento congelaba el juego: 1,4 segundos al sentarse en la cabina, hasta 0,9 en el primer golpe y 4,2 al bajar de calidad.

**Costo:** la primera carga de cada sesión tarda un poco más, y el cambio de calidad, unos diez segundos en entrar.

**Regla:** un efecto nuevo que solo aparece a veces también se dibuja una vez en la carga (`stage.warm`).

## D-209: APAGÓN con amigos, y la partida la lleva la sala

**Fecha:** 2027-01-02.

**Decisión:** la partida entera corre en la sala, con las mismas reglas del juego de una persona. Cada quien manda solo lo que quiere hacer y recibe una copia del mundo en la que su ciudad es la primera y sin los secretos de las demás. Solo viajan los cambios. Lo propio se adelanta en pantalla para que el toque se sienta y la sala lo confirma.

**Por qué:** nadie puede inventarse plata ni ver lo ajeno abriendo el navegador. Como cada copia pone a su dueño de primero, la interfaz casi no cambió.

**El reloj** es uno solo y va a la velocidad más baja que alguien pida. Con pausas libres, cualquiera congelaba la partida; por eso son tres y se acaban.

**Dónde corre:** el servidor de RASTER para la misma red y, por internet, el mismo programa de las salas de DAKART, que ahora tiene otra clase de sala (`Ciudad`). No se abrió ninguna cuenta ni servicio nuevo.

**Costo:** unos 2 MB por persona en una partida de diez años. Por internet, el mundo se guarda cada minuto mientras se juega, para seguir si Cloudflare reinicia la sala; al terminar se borra.

**Lo que no tiene:** la partida sin final, que pediría guardar mundos durante días.

## D-210: DAKART tiene un rally por año, y cada uno es una partida aparte

**Fecha:** 2027-01-02.

**Decisión:** el rally que había pasa a llamarse Rally 2026, sin cambiarle nada, y se agrega el Rally 2027: diez etapas por lugares reales de Arabia, con otra historia. Un rally es un paquete de datos (etapas, textos y final); el campamento, la tabla, la premiación y las salas son los mismos para los dos.

**Por qué aparte:** quien va por la mitad del 2026 no pierde nada, y se puede empezar el 2027 sin haber terminado el otro.

**La partida guardada** de antes es la del 2026. En la cuenta, la del 2027 va dentro del mismo campo, y así no se cambió la base. Un juego viejo que guarde con la misma cuenta borra de la nube la del 2027; la del equipo se queda.

**Con amigos,** cada juego dice cuáles rallys trae. El 2027 solo se ofrece si todos lo tienen.

**Las rutas alternas se amarran a la principal** donde se encuentran (`tied`), para que no haya escalones entre una y otra. Solo en las tierras nuevas: en las viejas habría movido el terreno y las marcas de la gente.

**Las alturas no eran medidas** en la primera versión: cada tierra salía de fórmulas que imitaban la geología de su sitio. Desde D-211 son relieve real.

## D-211: las tierras del Rally 2027 salen de alturas medidas

**Fecha:** 2027-01-02. El dueño dijo que sí a descargar los datos.

**Decisión:** las montañas, los valles, los cráteres y la costa de las diez etapas son los de verdad, de los datos públicos SRTM (NASA y USGS), por AWS Terrain Tiles, igual que en D-133. Se bajaron una vez y van dentro del juego: 85 KB por etapa, unos 850 KB en total. Encima, el juego pone lo que una altura cada 32 metros no alcanza a ver: lomas, médanos, filos de piedra, terrazas y el tipo de piso.

**Qué no es exacto:** cada lugar mide entre 14 y 64 kilómetros y se lleva a 8, con las alturas bajadas casi en la misma proporción para que las cuestas se parezcan a las de verdad. Algunas paradas se corrieron para que la ruta se pueda correr: Ríyal Alma queda arriba de la bajada y no abajo, y Hegra, más cerca del pueblo viejo.

**Las marcas** que alguien haya hecho en el Rally 2027 de la web desde la noche anterior son de otro terreno. No salió en ningún instalable.

**Para rehacerlo:** `python scripts/relieve/relieve.py`, o con el nombre de una sola tierra.
