# RASTER — Todo lo que falta

Lista completa, por etapa. Se actualiza cada vez que algo se termina (y la bitácora lo anota).
**Leyenda:** [Claude] lo puede hacer Claude solo · [Dueño] lo tiene que hacer o probar el dueño · [Equipo] necesita equipo (proyector, mini PC, Android) · [Decidir] necesita una decisión del dueño.

## Pedidos al vuelo (anotados en el momento, se hacen en orden después de la tarea en curso)

- [hecho 2026-12-14] (6:17) **La web se ve rota en `raster-8p2.pages.dev/jugar/`:** sale el HTML de la landing sin estilos (textos azules subrayados, imagen rota, sin el juego). El dueño preguntó si se actualizó la web y si RISCO se ve ahí. Revisar qué publica Cloudflare en `/jugar/` (¿la landing en vez de la versión web?, ¿rutas de CSS/JS relativas que fallan en la subcarpeta?), reconstruir `dist/landing` con la versión web al día (RISCO incluido si va) y pedir "Sync fork".
- [hecho 2026-12-14] (6:30) **"Calibración" de controles para jugar en un solo aparato:** cuando hay varios mandos conectados, o uno juega con mando y otro con teclado, una pantalla para decir quién es quién (cada jugador aprieta un botón en su mando o una tecla y queda asignado, con su color y su nombre), antes de empezar. Dueño: "anoche me faltó". Revisar cómo el modo consola reparte hoy mandos y teclado (`apps/screen/modes/modes.ts`, `input/pads.ts`) y el caso de dos jugadores en el mismo teclado.
- [hecho 2026-12-14] (6:55) **La interfaz del editor de calibración a veces estorba** (captura del dueño, 1366 × 768, Objeto 3D abierto): el panel derecho del Objeto 3D tapa las marcas 2, 3, 6 y 7 de la caja que se está marcando; el panel izquierdo (montaje y superficies) y la barra de arriba (herramientas, Patrón, Guardar) tapan los bordes de la pared, y el pie de ayuda tapa abajo. Ideas: paneles que se pueden plegar o mover, que se hagan transparentes o se corran cuando el puntero o la marca activa quedan debajo, una tecla para esconder todo menos la marca activa (ya existe "Esconder H": revisar qué esconde), y que en pantallas chicas el panel del Objeto 3D sea más angosto o vaya abajo.
- [hecho 2026-12-14] (6:58) **"Lo de la mancha" también en los objetos 3D** (captura del dueño, inicio de RASTER 0.5.0 proyectado con un montaje que tiene una caja del Objeto 3D): sobre el menú de inicio sale una mancha negra con la forma de la caja (frente y costado) que tapa "Jugar", "Modo Fiesta", "Cuenta" y "Salir". Las caras de la caja cortan o tapan lo que hay detrás aunque no se esté jugando. Revisar cómo se dibujan las caras (`solids`, `faces`) fuera de los juegos: en el inicio y los menús, las caras no deberían tapar (o deberían mostrar lo mismo que la pared), y confirmar con el dueño qué era "la mancha" de antes.
- [hecho 2026-12-14] (6:58) **Esferas puestas en el mapa no salen en TRAZO:** el dueño puso esferas (óvalos o globos) en el mapa para jugar TRAZO y no aparecieron en el juego. Revisar cómo TRAZO lee los objetos del montaje (mapa del espacio, D-033): si toma los óvalos y globos como plataformas o los ignora, si usa el montaje activo y si hace falta guardar antes de jugar.
- [hecho 2026-12-14] (7:00) **Landing: la sección "¿Tienes un bar o un evento?" es muy de nicho** (captura del dueño, `raster-8p2.pages.dev/#demo`, el bloque rojo con "Llevamos RASTER a tu pared" y "Muy pronto"): "no es la generalidad de lo que somos". Reescribir la landing para que diga qué es RASTER en general (juegos y arte proyectados en cualquier pared: casa, bar, evento, sala), no solo bares; el bloque de bares puede quedar como un caso entre varios. Pedir "Sync fork" al terminar.
- [hecho 2026-12-14] (7:00) **RASTER Arte (Estudio): falta el botón para subir imágenes, con su editor**, y hacer arte de prueba "yo solito" (varias piezas de ejemplo hechas por Claude, para probar el Estudio y la comunidad). Revisar dónde se entra al Estudio desde la pantalla y el panel, y qué falta para subir una imagen y editarla.
- [hecho 2026-12-14] (7:00) **RISCO: más niveles, más cosas, más mecánicas, más biomas**: "como escenas o mapa de un mundo abierto 2D que pueda transmutar a 2.5D", para probar los objetos 3D. Leer `docs/juegos/RISCO.md` antes de tocarlo y actualizarlo.
- [hecho 2026-12-14] (7:00) **Objetos 3D: el numerito dentro del círculo de cada vértice tiene que moverse con su vértice** (hoy se queda atrás al arrastrar). Y revisar que editar las figuras 3D sea fácil: **el dueño lo va a usar "ahorita"**.
- [hecho 2026-12-14] (7:00) **PULSO: al empezar la partida no puede haber obstáculos** cerca: al dueño le apareció uno en la cara apenas empezó y el juego se trabó ahí. Va en la rama `raster` de ballmusic; después, PULSO 1.1.1 en `dist/tienda/` (subirlo es del dueño).
- [hecho 2026-12-14: Etapa 10, `docs/PERFIL.md`, D-067; era `calibra-proyecto`] (7:10) **Fases (ROADMAP): personalización de perfil**, al estilo de Discord (avatar, marco, color, banner, insignias…). Referente: el motor de personalización de **Prodigia** (`D:\Repositorios\Prodigia`, el dueño dijo "la carpeta de cálbra proyecto"; confirmar cuál es si no se encuentra). Primero va como fase en el ROADMAP; leer ese motor antes de diseñar.
- [Claude] (2026-12-14, pregunta del dueño) **Jugar con un amigo por VPN** (Tailscale, ZeroTier o Radmin): hoy el amigo ya puede ser jugador. Entra al control con la IP de la VPN de quien hace de anfitrión, y la partida la ve por Discord u otra transmisión. Para que la vea en su propia pantalla falta una "segunda pantalla" que se una a una sala que ya existe. El servidor ya lo permite por dentro (`screen:hello` con `roomCode`), pero falta la opción en la pantalla y probarlo. Es el paso intermedio antes del relé de D-068.
- [hecho 2026-12-14: `docs/ONLINE.md`, `packages/shared/netplay.ts`, D-068; apagado] (7:10) **Estructura para el multijugador online**, aunque todavía no se pueda usar (dejar armadas las piezas y la decisión).
- [hecho 2026-12-14: D-069, D-070, D-071; falta que el dueño lo juegue] (2026-12-14, 7:10) **TRAZO (los stickmen), versión grande:**
  - [hecho 2026-12-14] Quitar todas las armas menos la **espada** y el **arco**.
  - [hecho 2026-12-14] Sumar **pistolas** y **bazucas**, y muchas armas más (escopeta, subfusil, granadas), con buenas animaciones.
  - [hecho 2026-12-14] **Diseñar bien las balas y las explosiones** ("bien bien diseñaditas", dentro de las reglas de calma D-054: nada de destellos).
  - [hecho 2026-12-14] **Posición base mirando hacia el frente** (ya lo estaba: piernas en A y el arma adelante; se revisó en captura).
  - [hecho 2026-12-14] **Que salten un poquito más.**
  - [hecho 2026-12-14] **Que las balas no salgan uniformes:** los brazos se mueven de forma algo aleatoria y eso cambia el disparo.
  - [hecho 2026-12-14, D-070] **Cosas de biomas** y **NPC diferentes.**
  - [hecho 2026-12-14, D-071] **Modo VS** (jugadores contra jugadores).
  - [hecho 2026-12-14, D-070] **Cosas en el mundo que estorben y haya que esquivar.**
  - [hecho 2026-12-14] (a mitad de la tarea) **Explosión sin el círculo de alcance a la vista, con mejores gráficos, y fuego amigo**: si algo explota cerca de un héroe (también el propio cohete o granada), muere.
  - [hecho 2026-12-14] (a mitad de la tarea) **Armas "reales"**: que no se vean de palitos.
  - [hecho 2026-12-14, D-069] (a mitad de la tarea) **Apuntar, pero "raro de manejar"**: que se pueda apuntar, aunque no con precisión. Y **arreglar saltar y disparar en el teclado y en el mando**, que "no están muy bien hechos".
  - [hecho] Leer `docs/juegos/TRAZO.md` y actualizarlo.
- [hecho 2026-12-14: queda solo para las pruebas con `"soloPruebas": true`] (2026-12-14, 7:10) **Quitar el demo "Salto" del catálogo** (el dueño lo ve inútil). Ojo: las e2e lo usan para probar invitados; dejarlo solo para las pruebas o cambiarlas a otro invitado.
- [Claude; documento hecho 2026-12-14: `docs/juegos/ORUGA.md`, D-072; pasos 1 a 5 hechos (lógica, sala, pantalla, catálogo, armas, cajas y poderes); faltan los pasos 6 y 7 de su "Orden de trabajo"] (2026-12-14, 7:10) **Juego nuevo: tanques 2D** sobre las superficies (como TRAZO, sobre el montaje): dispararse entre sí, con armas y poderes distintos. Documento nuevo en `docs/juegos/` antes de programar.
- [Claude] (2026-12-14, 7:10) **El reproductor de música de Rubén, a la tienda** de RASTER. **No es** `D:\Repositorios\Reproductor musica`: es otro repositorio que el dueño pasa después (esperar). Hace falta el permiso de Rubén, como con PULSO.
- [hecho 2026-12-14: `dist/desktop/RASTER-0.5.1-prueba-instalador.exe`, sin publicar] (7:00) **Instalador de prueba** con la comunidad, para que el dueño la vea en la app (no publicar sin su sí).
- [hecho 2026-12-14] (2026-12-14, 14:32) **TRAZO: balas más realistas y aviso de 2 s antes de los obstáculos** (pedido del dueño). Las balas de las armas de fuego (`drawShot` en `apps/screen/scenes/trazo-fx.ts`) deben verse más reales: casquillo y punta, trazadora corta, chispa al pegar. Antes de que caiga un escombro, ruede un tronco o salga el fuego, una señal clara 2 s antes; hoy el aviso es de 1 a 1,1 s (`OBSTACLE.*.warn` en `packages/games/trazo/logic.ts`, dibujo en `trazo-world.ts`). Hay que subir `warn` a 2 s y hacer la señal más visible: un ícono de peligro ámbar que titila lento en el lugar o en el borde por donde entra. Va después de lo de ORUGA (apuntar y salto).
- [Claude] (2026-12-14, 14:34) **TRAZO: que las armas deformen el entorno, "no todo, algo lógico"** (pedido del dueño; él mismo cree que es más difícil). Se entiende que es para TRAZO, porque ORUGA ya rompe la tierra; confirmarlo con él. Idea: lo pintado del juego se rompe y lo real del montaje nunca, porque son cosas de verdad (como en ORUGA). Las explosiones (granada, bazuca) arrancan pedazos de las repisas y las torres del juego: un hueco con bordes rotos, y si una repisa queda muy corta se cae. Las balas dejan marcas y chispas en los muros. Las repisas y torres rotas vuelven a armarse en el respiro entre oleadas o rondas. Escribirlo primero en `docs/juegos/TRAZO.md` (con D-nnn), con pruebas de la lógica. Va después del aviso de 2 s y las balas.
- [hecho 2026-12-14, D-073] (2026-12-14, 14:28) **ORUGA: apuntar aparte y sin salto** (el dueño lo probó en `raster-8p2.pages.dev/jugar/`, con mando y WASD). Pidió: el cañón se apunta con el **stick derecho** del mando y con el **mouse** en el computador, y con teclas propias en el teclado, no con las mismas flechas de andar. Que no sea "aleatorio": sacar el resorte que se pasa y vuelve. Y "un tanque no salta": cambiar B por algo lógico. Plan: una intención nueva, "apuntar a este ángulo", que manda la pantalla (el servidor sigue mandando). Con el mando, el stick izquierdo anda y el derecho apunta. En el computador, el mouse apunta y el clic dispara. En el teclado, teclas aparte para subir y bajar el cañón. En el celular quedan las flechas, porque no hay otra cosa. B usa el poder, y sin poder cambia entre el cañón y el arma de caja. El poder "salto" pasa a "turbo". Para no quedar atrapado en un cráter, las pendientes empinadas se suben despacio en vez de saltar. Va después del arreglo de la portada de la landing.
- [Claude] (2026-12-14, 15:10) **Instalador de prueba 0.5.1, lo que vio el dueño** (captura a 1366×768 del Inicio):
  - [hecho 2026-12-14: el video pasaba el límite de 2 s y salía la animación muda; ahora 4 s] **No suena la intro** al abrir RASTER instalado.
  - [hecho 2026-12-14: tres grandes y una fila chica] **Los botones del Inicio se salen del margen**: Jugar, Arte, Modo Fiesta, Cuenta y Comunidad no caben, y Comunidad queda cortada abajo. Reorganizarlos mejor (más compactos, quizá en dos columnas o con menos texto) para que todo quepa en 1366×768.
  - [hecho 2026-12-14: `supabase/migrations/20261214_comunidad_arreglo.sql`, aplicada y probada] **Error al usar Comunidad**: "No se pudo: infinite recursion detected in policy for relation "community_items"". Es una política de Supabase (RLS) que se consulta a sí misma; arreglarla con una migración nueva (la aplica el dueño o con su sí).
  - [hecho 2026-12-14: página `/comunidad/` en la landing y vínculos; falta poner las variables en Cloudflare] **Comunidad la pensaba más para la página principal** (la landing): que haya un vínculo que lleve allí.
  - [Claude] **Mejorar el diseño de Comunidad dentro de la app** (la "consola"): el dueño dice que ahí también está bien, pero el diseño toca mejorarlo. Va después de la prueba con mando.
- [hecho 2026-12-14: prueba e2e "todo el recorrido solo con mando"; encontró que Cuenta no se cerraba con mando, arreglado] (2026-12-14, 15:20) **Prueba de todo el recorrido con mando** (pedido del dueño): una prueba e2e en la que todo se hace solo con un mando simulado (sin teclado ni mouse): Inicio > Jugar > catálogo > elegir juego > jugar > pausa > volver > Arte, Modo Fiesta, Cuenta, Comunidad y Salir. Si algún paso no se puede hacer con el mando, la prueba falla y dice cuál. Simular el mando en Playwright reemplazando `navigator.getGamepads` (botones y ejes), sin hardware. Va después de lo del instalador 0.5.1.
- [hecho 2026-12-14] (2026-12-14, 17:15, urgente) **El QR del catálogo pedía la mesa** (debe entrar como jugador normal, en casa) y **Modo Fiesta abría el último arte proyectado ("hola" con ondas) en vez de la sala de espera**, sin forma clara de salir. El dueño también preguntó por "jugar LAN u online": hoy es LAN; online es D-068 (apagado) y el paso intermedio es la "segunda pantalla" por VPN.
- [Dueño: falta el número; la línea y el botón ya están hechos] (2026-12-14, 14:26) **Landing: contacto en "Enciende tu pared"** (captura del dueño): el botón "Muy pronto" debe llevar al contacto, y la línea "¿Un bar, un evento o una marca?" debe decirse más general (bares, salones de eventos, fiestas, marcas). El botón usa `VITE_CONTACT_URL` (`apps/landing/site.ts`); el dueño eligió **WhatsApp** (2026-12-14); falta el número, con código de país. Se hace junto con el arreglo de la portada.
- [hecho 2026-12-14] (2026-12-14, 14:25) **Landing: textos y botones de la portada se montan** (con dos capturas del dueño en `raster-8p2.pages.dev`). No es intencional. Al cargar, "Gratis · Funciona sin internet…" queda encima de los botones; al bajar, el texto se cruza con la nota y los botones quedan sobre la cinta "LA PARED ES EL JUEGO". Causa: la profundidad al hacer scroll (`apps/landing/motion.ts`, `depth`) baja el título, el texto y los botones a distinto ritmo, pero la nota de abajo y la cinta no se mueven, así que se les montan encima. Arreglo: recortar la portada (`overflow: hidden`), sumar la nota a `depth` con el ritmo más alto y revisar con una pantalla baja (1366×768 con barras). Va después del paso 5 de ORUGA; después, "Sync fork".

## Producto mínimo (prioridad del dueño, 2026-12-04)
- [Dueño] **RASTER 0.5.1 compilado, sin publicar** (2026-12-14): `dist/desktop/RASTER-0.5.1-instalador.exe` y `-portable.exe`, y en `dist/android/` las tres APK 0.5.1 (firmadas por Mamut Herd). Instalar encima y probar: intro con sonido, Inicio, QR del catálogo (sin mesas), Modo Fiesta (sala; B o Esc apagan el arte), Comunidad y Cuenta con mando. Si le parece, publicar en el fork una release `0.5.1` **sobre el último commit de `main`** con los 2 .exe y las 3 APK (la landing baja "la última versión").
- [hecho 2026-12-14] **Versión 0.5.0 publicada** por el dueño en el fork (`rastermamut-del/RASTER`, release `0.5.0` con el instalador, el portable y las tres APK); la web baja de "la última versión", así que ya ofrece la 0.5.0. Detalle: la etiqueta `0.5.0` apunta a un commit viejo (`24fd0bc`, el mismo de `juegos`); los instaladores están bien (se compilaron del código nuevo), solo el zip de "código fuente" de GitHub queda viejo. Para la próxima: crear la etiqueta sobre el último commit de `main`.
- [hecho 2026-12-14] **Migraciones de la nube aplicadas** (con el sí del dueño): `20261214_lugares.sql`, `20261214_resultados.sql` y `20261214_comunidad.sql`. La cuenta del dueño (la única) quedó con plan **Pro** y **moderador**, para probar.
- [Dueño] **Subir PULSO 1.1.1 a la tienda** (trae el convertidor de YouTube, "BAJAR AUDIO", y desde la 1.1.1 no hay obstáculos al empezar): la versión "juegos" del fork todavía tiene `pulso-1.0.0.zip` (del 2026-12-06), así que RASTER instalado baja el PULSO viejo, sin convertidor. En GitHub, fork `rastermamut-del/RASTER` > Releases > "juegos" > Edit: subir `dist/tienda/pulso-1.1.1.zip` y reemplazar `catalogo.json` por el de `dist/tienda/` (se pueden dejar o borrar el zip viejo). Después, en RASTER: Tienda > PULSO > actualizar (o quitarlo y bajarlo otra vez).
- [Reemplazado 2026-12-14 por la 0.5.1, ver arriba] **Probar la comunidad (D-063)** con el instalador de prueba `dist/desktop/RASTER-0.5.1-prueba-instalador.exe` (la 0.5.0 no la trae; instalarlo encima de la 0.5.0 no borra lugares ni juegos). No está publicado: Inicio > Comunidad. (1) Publicar: un arte del Estudio, firma, licencia y "Es mío". (2) En "Por revisar", aprobarlo. (3) En otro equipo (o el mismo), Explorar > tarjeta > "Traer a mi RASTER" y verlo en el Estudio del panel. (4) Archivo .raster: guardar "Este lugar" y abrirlo en otro equipo. Avisar si algo no se entiende o se ve raro en el proyector.
El dueño quiere que RASTER "ya quede funcionando como producto mínimo". Antes de sumar cosas nuevas, esto tiene que andar bien con celulares reales:
- [Claude; avance 2026-12-14: el Inicio ya cabe a 1366×768 y en la captura del dueño del Catálogo (17:15) ya se ven las dos filas y el QR; falta revisar el resto de pantallas y el 4:3] **La pantalla no se adapta al tamaño de cada aparato** (el dueño, 2026-12-06, "se ve terrible, incompleto", en todos los dispositivos). Captura del dueño a 1366×768, Catálogo de consola: la segunda fila de tarjetas (RISCO, Salto, Tienda) queda cortada abajo, sin texto, y el QR del panel "Jugadores" sale cortado; no se puede bajar. Hay que revisar todas las pantallas (sala de espera, Inicio, Catálogo, juegos, panel) en 1366×768, 1280×720, 1920×1080, 4:3 y la pantalla del proyector Android, y que todo quepa sin cortarse. **El dueño pidió no arreglarlo todavía.**
- [Claude; avance: el Catálogo ya muestra "Sin QR, abre <dirección>" y el código de sala; falta la APK que encuentre sola el RASTER de la red] **Entrar con código, no solo con QR** (el dueño, 2026-12-06): en el proyector su celular nunca ha podido leer el QR, seguro por la calidad de la imagen. Hoy el control ya acepta escribir el código de sala, pero para llegar al control hay que abrir la dirección (IP y puerto), y esa dirección solo se ve en la sala de espera del modo bar ("o abre ..."); en el Catálogo de consola solo están el QR y el código. Falta: mostrar siempre la dirección corta y el código grandes, legibles a distancia, y pensar una forma más fácil de entrar sin QR (por ejemplo, la APK de celular con un campo para el código que encuentre sola el RASTER de la red). **El dueño pidió no arreglarlo todavía.**
- [Dueño] **Gestos del control en el celular** (PULSO): el dueño reportó que no los reconocía bien. Arreglado el 2026-12-04 (`apps/controller/gestures.ts`: sin límite de tiempo, mantener y luego deslizar funciona, se revisa también al soltar, deslizar ya no deja un salto completo). Falta probarlo en el celular: tocar salta, deslizar a la derecha da impulso, deslizar abajo cae rápido.
- [Dueño] **PULSO al morir se devuelve** (rebobina unos 2,4 s, cuenta "SIGUES EN 2, 1" y sigue en sincronía con la música). Falta probarlo con parlantes: si la cuenta se siente corta o larga y si devolverse 2,4 s está bien.
- [x] **Versión web de RASTER**: el dueño eligió la opción A (2026-12-05, D-044); hecha, en la landing en `/jugar/`. Texto original: RASTER necesita su servidor para conectar los celulares y Cloudflare Pages solo sirve páginas fijas. Opciones: (A) demo en el navegador para un solo aparato, con teclado o mandos, sin celulares; (B) RASTER completo en la nube, con un servidor pagado (unos 5 dólares al mes) o rehecho para Cloudflare. Cuando exista, botón "Probar en la web" en la landing.
- [Dueño] **Cuenta** (D-027): Inicio > Cuenta > Crear cuenta con un correo real, confirmar el correo, entrar y ver "Plan: Gratis". Para probar Pro: en Supabase, Table Editor > profiles > cambiar `plan` a `pro` y volver a abrir la ventana.
- [Viejo: ya salió la 0.5.0 y está compilada la 0.5.1] **Versión 0.1.1** (2026-12-04, con el editor nuevo; APK firmadas por Mamut Herd): subir a GitHub una versión nueva `0.1.1` con `dist/desktop/RASTER-0.1.1-instalador.exe`, `RASTER-0.1.1-portable.exe` y las tres APK de `dist/android/` (la landing ya apunta a "la última versión", no hay que cambiarla). En los Android que tengan la 0.1.0: **desinstalarla primero** (la firma cambió y no deja actualizar encima).
- [Dueño] **Copia de la llave de Android:** guardar `D:/.keys/raster-mamut-release.jks` y la línea `RASTER_ANDROID_KEY_PASSWORD` de `.env.local` en un lugar seguro fuera del computador (USB o gestor de contraseñas). Si se pierden, ninguna APK futura podrá actualizar a las instaladas.
- [Decidir] **Firma del .exe de Windows:** hoy sale sin firmar (Windows muestra "editor desconocido"). Quitar el aviso necesita comprar un certificado de firma de código a nombre de Mamut Herd (OV, unos 200 a 400 dólares al año, o Azure Trusted Signing si la empresa cumple los requisitos). Con el certificado, basta poner `CSC_LINK` y `CSC_KEY_PASSWORD` y compilar: no hay que tocar el código.
- [Dueño] Las pruebas que ya estaban pendientes: proyector (3a y 3b), 4 horas, Estela con amigos, APK en un aparato Android.

## RISCO y el nivel que nace del lugar (2026-12-05)
- [Claude] **RISCO no tiene pausa** (el dueño lo probó en la 0.4.0, 2026-12-06): Esc no hace nada; con el juego en pantalla las teclas van al juego y RISCO no escucha Esc. Arreglo pensado: Esc o P en el teclado y Start en el mando pausan (la física y el tiempo se detienen, tarjeta "PAUSA"), y al seguir lo apretado no cuenta como salto. Falta ver cómo pausar desde el celular (hoy solo manda flechas y saltar). **El dueño pidió no arreglarlo todavía.**
- [Claude] **RISCO "se siente muerto"** (el dueño, 2026-12-06: "sí parece un Celeste", pero no se siente vivo). Lo que falta, visto en el código: no tiene **ningún sonido** (ni música ni efectos: salto, dash, aterrizaje, agarre, muerte, fragmento, cumbre), el personaje no se estira al saltar ni se aplasta al caer, no hay un instante de pausa ni sacudida fuerte al morir o al hacer dash, y el polvo al aterrizar es poco. Antes de tocarlo, preguntarle al dueño qué es lo que más le falta. **El dueño pidió no arreglarlo todavía.**
- [Dueño] Probar RISCO desde el celular (todavía no logra conectar el computador al proyector): control, salto, dash con dos toques, agarre contra la pared.
- [Dueño] Boceto del personaje de RISCO (y, si quiere, de un bloque, una repisa y un pincho): foto en `.tmp/shots/`.
- ~~[Dueño] Decidir la resolución de RISCO.~~ 640×360, ampliable (D-040). Le gustaron los 4 estilos.
- [Dueño] Personaje en un lienzo de 32×32 (cuerpo de unos 14-16 × 22-24 px).
- [Claude] Fichas anotadas para después (D-041): bordes de bloques como ficha (fuego, futurista, hielo, musgo, metal), letreros de neón, cables con chispas. Va con RISCO R2.
- [Equipo] [Dueño] Juntar **20 fotos de paredes reales** (casa, amigos, bares) para el simulador de paredes y para medir el escaneo.
- [Decidir] SAM 3: revisar su licencia antes de usarlo (D-036).
- [Claude] Ideas de Valo Motion para lugares: **video automático para redes** al final de cada partida, **liga entre bares** (con el modo online), **panel de datos para el dueño del bar** (partidas, horas pico). Van con la Etapa 5 y el modo online.

## Etapa 1 — Estela (cerrada por decisión, con pendientes)
- ~~[Claude] Poderes (orbes): turbo, fantasma, borrón.~~ Hecho (2026-12-04).
- ~~[Claude] Modo solitario con bots.~~ Hecho (2026-12-04, D-020).
- ~~[Claude] Modos: pareja (dos celulares por mesa) y fantasmas (los eliminados sueltan orbes).~~ Hecho (2026-12-04).
- ~~[Claude] Sonidos cortos de arcade (cuenta, choque, orbe, ganador).~~ Hecho (2026-12-04; se apagan con la M, sin volumen en el panel).
- ~~[Claude] Simulador de proyección (ver la pantalla como se vería en una pared con luz).~~ Hecho (2026-12-04, tecla V).
- ~~[Claude] Mejorar lo visual del juego: brillo en las estelas, partículas en los choques, pantalla de ganador.~~ Hecho (2026-12-04).
- ~~[Claude] **La pared es el nivel**: los objetos trazados son obstáculos de la estela.~~ Hecho (2026-12-04): chocan, y los de rebote la hacen rebotar (ver ESTELA.md).
- ~~[Claude] Opcional: mandos Bluetooth leídos por la pantalla~~ Hecho en el modo consola (D-019).
- [Dueño] Prueba de cierre: jugarlo con amigos ("¿piden otra?").

## Etapa 2 — Modo bar (construida)
- [Dueño] Prueba de cierre: 4 horas (`pnpm dev` + `pnpm test:soak`).

## Etapa 3 — Calibración y mapping
- [Equipo] [Dueño] 3a: prueba con proyector (cuadrícula derecha en < 2 min).
- ~~[Claude] 3b: **varias caras** (barra, caja, fondo del DJ), cada una con sus 4 esquinas y su parte del contenido.~~ Hecho (2026-12-04, D-021; lo usa TRAZO).
- [Equipo] [Dueño] 3b: prueba con proyector sobre una caja (2–3 caras, sin luz por fuera).
- ~~[Claude] Editor de superficies nuevo y montajes con nombre (pared, caras, objetos reales, tapar; mouse, dedo, teclado y mando).~~ Hecho (2026-12-04, D-029).
- [Equipo] [Dueño] Probar el editor nuevo con el proyector: crear un montaje con nombre, trazar una repisa como objeto (plataforma) y jugar TRAZO encima; probarlo con mando (cruz para el cursor, A agarra, LT fino).
- ~~[Claude] Papeles "peligro" y "rebote" en TRAZO; que Estela use los objetos.~~ Hecho (2026-12-04).
- ~~[Claude] "Elige el montaje" al abrir un juego de volumen.~~ Hecho (2026-12-04) en el catálogo (TRAZO). Desde el panel del operador se elige el montaje en Calibrar.
- [Equipo] [Dueño] Probar con proyector: un objeto de peligro y uno de rebote en TRAZO; un cuadro como muro en Estela.
- ~~[Claude] Montajes y objetos en el panel del operador.~~ Hecho (2026-12-04): elegir y crear montaje, papel de cada objeto, quitar objetos y zonas tapadas.
- [Claude] Editor con dos pantallas (laptop + proyector): barra y lista solo en la laptop; en la pared, solo líneas y esquinas.
- [Claude] Trazar objetos con el dedo desde el panel del operador (hoy se trazan en la pantalla).
- ~~[Claude] 3c: malla curva (8×8 puntos movibles) para globos, carpas y columnas, con interpolación suave.~~ Hecho (2026-12-04, D-031: filtro SVG de desplazamiento). TRAZO no usa la malla (sus superficies son planas).
- [Equipo] [Dueño] 3c: prueba sobre un objeto curvo.

## Etapa 4 — RASTER VISUAL (en construcción, 2026-12-05)
- [x] Leer el micrófono del computador y analizar bajos y agudos (Web Audio).
- [x] 3 escenas que reaccionan a la música (latido, ecualizador, marea). Por ahora son código; pasarlas a **datos** (plantilla + recursos + parámetros, D-011) queda para el Estudio (Etapa 8), ver D-042.
- [x] Servidor: prendidas, escena, rotación y horario (ej. juegos hasta las 11 pm, visuales después).
- [x] Que usen la misma calibración (van dentro del escenario calibrado).
- [x] Botones en el panel del operador: prender o apagar, escena, rotar, horario.
- [x] Permiso de micrófono en Android (RECORD_AUDIO y `onPermissionRequest`); Electron lo da solo.
- [x] e2e "RASTER VISUAL (Etapa 4)".
- [Claude] Mirar las escenas en el navegador y afinarlas; e2e completa con el computador libre.
- [Equipo] [Dueño] Probar el micrófono en el aparato real (computador y Android).
- [Dueño] Prueba de cierre: poner música y que se note el ritmo en la pared sin tocar nada.

## Etapa 5 — Piloto en un bar
- [Dueño] [Equipo] Conseguir el bar, montar, una noche real.
- [x] Lista de montaje imprimible, QR para las mesas, guía rápida para el personal del bar (2026-12-05: panel del operador, "Para imprimir"). Falta correr su e2e con el computador libre.
- [Dueño] Imprimir una hoja y probar: escanear una tarjeta con un celular, escribir el código de la pared y entrar.
- [Dueño] Grabar video para el portafolio y anotar qué falló.

## Etapa 6 — App RASTER ONE (en curso)
- ~~[Decidir] Cómo es la app nativa~~ Decidido en D-017: un núcleo, varias cáscaras. App de Windows hecha; app de Android (Kotlin + nodejs-mobile) construida.
- ~~[Claude] Instalar en limpio: el instalador pregunta si borrar los datos guardados (calibración, montajes, cuenta).~~ Hecho (2026-12-04).
- [Equipo] [Dueño] Probar el instalador nuevo encima del viejo: decir "Sí" a instalar en limpio y ver que arranca sin zonas tapadas ni calibración.
- [Equipo] [Dueño] Probar el APK en un aparato Android (proyector, TV box o celular con televisor).
- [x] Versión web para jugar sin instalar nada (opción A, D-044). La B (con celulares, servidor en la nube) va con el modo online.
- [Dueño] Ver la demo publicada: tras "Sync fork", Cloudflare la compila sola; abrir la landing y "Probar en el navegador".
- [Claude] Opción A — mini PC en modo kiosco: arranca directo en RASTER, sin teclado ni pantalla de Windows/Linux; actualizaciones; la clave del operador sin consola (hoy sale en la consola).
- [Claude] Opción B — app nativa Android (sin Capacitor): proyecto, pantalla, servidor o conexión, QR, calibración.
- [Equipo] [Dueño] Probarlo en el equipo real.
- [Claude] Segundo y tercer juego (ideas: carrera de relevos, trivia rápida, "pinta la pared" por equipos).
- [Decidido 2026-12-05: va, con ese nombre; ver ROADMAP, Etapa 6] **RISCO** (idea del dueño, 2026-12-04), plataformas de precisión en pixel art (dash, doble salto, agarrarse a la pared con cansancio) donde el mapa se arma con lo que hay donde apunta el proyector, se guarda y después se comparte en la comunidad. Diseño en `docs/juegos/RISCO.md` (movimiento, estilos y colores, riesgos y fases). Va después del producto mínimo; antes hay que medir la latencia con celulares reales.
- ~~[Claude] "Elige el montaje" al abrir un juego de volumen.~~ Hecho para TRAZO (ver Etapa 3); RISCO lo usará igual.
- [Decidir] **Idea del dueño: comunidad de PULSO** (2026-12-04). Que cada quien haga sus niveles con la música que quiera, con un editor de niveles con disparadores (cambios de color, cámara, velocidad y efectos al golpe de la música), y un apartado de la comunidad para compartirlos y jugar los de otros. Va con las cuentas (D-027) y Supabase (niveles y puntajes en la nube). Antes de construirlo: (1) la música que sube la gente tiene derechos de autor: compartir el nivel sin el audio (cada quien pone su copia de la canción) o con música libre evita el problema; (2) moderar lo que se sube; (3) es trabajo de PULSO (repositorio ballmusic) y va después del producto mínimo.
- ~~[Dueño] Sumar PULSO como juego invitado.~~ Hecho; desde la 0.2 está en la tienda (D-032).
- [hecho: la versión "juegos" existe; falta subir PULSO 1.1.1, ver Producto mínimo] **Publicar la tienda:** en GitHub, crear una versión con la etiqueta `juegos` (título "Juegos de la tienda") y subirle los archivos de `dist/tienda/` (`catalogo.json` y `pulso-1.0.0.zip`). Sin eso, la tienda del programa instalado dice "No se pudo leer el catálogo". Cada vez que cambie un juego: `pnpm tienda` y reemplazar los archivos.
- [Equipo] [Dueño] Probar la tienda en el programa instalado y en Android: abrir "Tienda", bajar PULSO, jugarlo sin internet, quitarlo. E instalar en limpio diciendo "No" a borrar los juegos: PULSO debe seguir ahí.
- [x] Tienda en el panel del operador (2026-12-05: sección "Tienda de juegos": ver la lista, Bajar, Actualizar y Quitar, con el avance).

## Etapa 7 — Mapping 3D (empezada 2026-12-05)
- [x] La cuenta del proyector como cámara (DLT con ≥ 6 puntos, caja medida, caras visibles): `packages/shared/projector3d.ts`.
- [Claude] En el editor de calibración: elegir "objeto 3D" (caja de ancho × alto × fondo), marcar sus esquinas en la pared y que cada cara visible quede como una cara de la Etapa 3b.
- [Claude] Cargar el modelo 3D del objeto (glTF), cámara virtual del proyector, calibración con ≥ 6 puntos (DLT/PnP), render con Three.js.
- [Claude] Efectos 3D: relieve falso, sombras, ilusiones.
- [Equipo] [Dueño] Prueba: maqueta de 5 caras con error de borde < 1 cm.

## Etapa 8 — RASTER Estudio (no empezada)
- [Claude] Editor para que bares, marcas y artistas armen sus artes sin programar: subir logos/imágenes/video, elegir plantilla de efecto, ajustar parámetros, vista previa, programar horario.

## Producto y marca
- [Decidir] **Idea del dueño: apartado de comunidad** (2026-12-05, anotada para después). Un lugar de RASTER (en la app y en la web) donde la gente comparta lo que hace y juegue lo de otros: niveles de PULSO (ver arriba), mapas y recetas de RISCO (R7), temas (D-035), lugares y visuales. Necesita las cuentas (D-027) y Supabase. Antes de construirlo: decidir qué se comparte primero, cómo se modera y los derechos de la música. Va después del producto mínimo.
- [Decidir] **Idea del dueño: Steam** (2026-12-04, para después). (1) Steam Deck como caja de RASTER: salida al proyector por USB-C, wifi para los celulares y mando incluido; se prueba gratis con el .exe como "juego que no es de Steam" (Proton), y si falla se saca versión para Linux. (2) Publicar en la tienda de Steam: 100 USD por app, Steam se queda el 30 %, revisión de Valve; tiene sentido con varios juegos propios pulidos. Va después del producto mínimo.
- [x] **Landing nueva** (2026-12-04): `apps/landing`, muro de LED vivo, secciones que se proyectan al bajar, página de descargas, lista para publicar (ver `apps/landing/LEEME.md`). La vieja en `docs/producto/landing/` queda como referencia.
- [Dueño] Dominio y contacto real para "Quiero una demo" (`VITE_SITE_URL` y `VITE_CONTACT_URL` en `apps/landing/.env`).
- [Claude] **Modo online (versión paga, D-018):** cuentas, suscripción, récords y lugares en la nube, catálogo descargable, jugar fuera de la red local. Con Supabase para cuentas y datos; la partida sigue en el servidor de RASTER.
- [x] Proyecto de Supabase creado por el dueño; tabla de perfiles aplicada (D-027).
- [Dueño] Elegir el proveedor de pagos (cuando toque el modo online).
- [Claude] Video promocional con las intros y capturas reales (hay skills de video instaladas).
- [Claude] Fotos/capturas de RASTER funcionando para la web de Mamut Herd.

## Técnicos
- [hecho: `apps/screen/lite.ts`, se prende solo o en la pausa] [Para el final, pedido del dueño 2026-12-05] **Modo liviano** para aparatos débiles (proyectores Android baratos): intro más simple (sin video), fondo quieto, menos efectos; que se active solo si el aparato va lento o a mano. Contexto: en un proyector chino sin modelo la APK llegó a la pantalla del QR y "no avanzó" (puede que solo esperara jugadores: falta probar escaneando con un celular).
- [Dueño] En el proyector Android: escanear el QR con un celular y ver si el punto aparece (para saber si estaba trabado o esperando).
- [x] Que Playwright levante `pnpm dev` solo (2026-12-04, con `scripts/dev-e2e.mjs`). Si ya está levantado, lo reutiliza.
- [Claude] Cambiar el cargador de configuración de Vite antes de Vite 9 (hoy `--configLoader runner`).
- [Claude] Que el celular no se apague mientras se juega (necesita HTTPS en la red local).
- ~~[Claude] Empaquetar para producción~~ Hecho: `pnpm build` y `pnpm start` (ROADMAP, Etapa 6).
