# Comunidad de PULSO: niveles, como los mapas de osu!

Pedido del dueño (2026-12-15): la comunidad de RASTER es la sencilla; la que es como osu! es la de PULSO. Decisión D-089.

## Qué es un nivel

En PULSO, un nivel propio sale de tres cosas: el **título**, la **letra con sus tiempos** (formato LRC: `[00:12.50] una línea`) y el **audio**. El juego arma las plataformas, las trampas y los poderes solo, a partir de eso. Lo que da trabajo, y lo que hace bueno un nivel, es la letra bien sincronizada: es el "mapa".

**Con música (D-114, 2026-12-24):** un nivel puede llevar la música adentro. Quien lo baja lo abre y juega, sin buscar nada. Solo la suben las cuentas autorizadas y con permiso de quien tiene los derechos; ver "Música con permiso".

En las demás cuentas se comparte el mapa, **sin el audio** (por derechos de autor):

- Quien lo baja puede jugarlo al instante con la **base generada** que PULSO ya hace cuando no hay audio.
- O puede cargar el audio de la canción (el suyo, o el que baje con el convertidor) y juega con la canción de verdad, con la misma sincronía.

## Archivo `.pulso`

JSON. Sin contar la música, hasta 700 KB; con ella, hasta 15 MB de audio:

```json
{ "formato": "pulso-nivel", "version": 1, "titulo": "…", "artista": "…", "autor": "…", "letra": "[00:12.50] …", "duracion": 214 }
```

- `letra`: LRC, hasta 20 000 caracteres y 400 líneas con tiempo. Sin tiempos no se publica (sería la letra sola, no un mapa).
- `duracion`: segundos, opcional (si se conoce el audio).
- `nivel` y `base` (versión 2): el mapa hecho con el editor y la canción de fábrica con la que suena.
- `audio` (versión 3): `{ "tipo": "audio/mpeg", "nombre": "…", "datos": "<base64>" }`. PULSO lo pone siempre al exportar una canción con audio propio.
- `luces` (versión 3): `{ "bpm": 96, "lluvias": […], "objs": […] }`. Color, cámara, velocidad y escenas hechas a mano para una canción cuyo piso es la letra.

## Música con permiso

- **Quién:** moderadores y cuentas con `profiles.musica = true`. Se autoriza desde la base (en `supabase/LEEME.md`), nunca desde la web.
- **Al publicar:** el formulario pide "Con permiso de" y confirmar que el permiso está por escrito. Sin eso no se manda. En una cuenta sin autorizar, el nivel se publica sin la música y la página lo dice.
- **En la página del nivel:** etiqueta "Con música" y "Música compartida con permiso de …".
- **El permiso debería decir:** qué canciones, que se descargan dentro del nivel, y que cubre la grabación y la letra.
- **Dónde queda:** depósito privado `pulso-musica`, hasta 15 MB por canción (MP3, M4A, OGG o WEBM). Solo se puede bajar si el nivel está publicado. Un audio publicado no se puede cambiar ni borrar sin quitar antes el nivel.
- **Revisar:** en `/pulso/revisar/` (D-118), o junto con lo demás de RASTER en `/comunidad/revisar/` (D-115), con cuenta de moderador. Se oye la música, se baja el nivel para probarlo, y se aprueba o no con un motivo.
- **Para quitar una canción:** borrar el nivel en `pulso_levels` y después su archivo en el depósito.

## Subir una canción (D-117)

En `/pulso/publicar/`, sin abrir el juego (`apps/landing/pulso-subir.ts` y `pulso-tiempos.ts`):

1. **La canción:** MP3, M4A, OGG o WEBM, hasta 15 MB. O un nivel ya hecho (`.pulso`) o una letra con tiempos (`.lrc`).
2. **La letra y sus tiempos:** un verso por renglón. La canción suena y se toca el botón, o la barra espaciadora, cuando empieza cada verso. Se puede deshacer, ir más despacio y correr un verso 0,1 s. Corregir una palabra no borra los tiempos; agregar o quitar versos, sí. "Buscar letra" la trae de LRCLIB con el título y el artista (D-120).
3. **Los datos:** nombre, quién la canta y quién hizo el nivel, con la vista previa.
4. **Mandar:** aquí se pide la cuenta. La página dice qué falta y en qué paso.

## Las cuatro partes de la página (D-122)

| Parte | Dirección | Qué tiene |
|---|---|---|
| Niveles | `/pulso/` | la lista y la página de cada nivel |
| Publicaciones | `/pulso/publicaciones/` | lo que cuenta la gente: texto, una imagen o un nivel ya publicado. Cada una con comentarios, reacciones y reporte |
| Subir canción | `/pulso/publicar/` | los cuatro pasos |
| Mi espacio | `/pulso/mi-espacio/` | perfil, logros, niveles mandados con su estado, niveles guardados y publicaciones propias |

- El nombre de quien hizo un nivel o una publicación lleva a su perfil público (`/pulso/perfil/?id=`).
- Entrar y crear la cuenta se hace ahí mismo, y sirve también dentro del juego.
- "PUBLICAR", en el editor del juego, abre "Subir canción" y le pasa el nivel ya lleno. Nada se manda hasta que la persona toca el botón.
- Los moderadores revisan niveles y publicaciones con imagen en `/pulso/revisar/`.
- Código: `apps/landing/pulso-gente.ts` y `pulso-logros.ts` (los logros se comparan con los del juego en la prueba).

## Dentro del juego (D-116, PULSO 2.9.0)

- "Comunidad", en la portada y en el menú: los 100 niveles más descargados. Al elegir uno se baja con su música, queda en "Mis canciones", suma la descarga y se juega.
- Para cualquier otro: "Buscar en la comunidad" abre `/pulso/`; se descarga el `.pulso` y se carga en "+ Tu canción".
- El juego lee dónde está la nube de `/pulso/nube.json`, que se crea al compilar la web (`apps/landing/vite.config.ts`).

## Dificultad

Sale de la letra, no la elige el autor: palabras por segundo entre la primera y la última línea.

| Palabras por segundo | Dificultad |
|---|---|
| menos de 1,2 | Fácil |
| 1,2 a 1,8 | Normal |
| 1,8 a 2,5 | Difícil |
| 2,5 o más | Extremo |

## En la nube (Supabase)

Tabla `pulso_levels`:

- Datos: `title`, `artist`, `author`, `lyrics`, `lines`, `words`, `duration_s` y `difficulty`.
- Estado y contadores: `status` (en revisión, publicado o rechazado), `downloads`, y las fechas.

Reglas:

- **Ver lo publicado:** cualquiera, sin cuenta (la web).
- **Publicar:** cualquier cuenta de RASTER (no hace falta Pro). Entra en revisión, como en la comunidad de RASTER: lo aprueba un moderador. Hasta 10 en revisión por cuenta.
- **Lo propio:** cada quien ve y borra lo suyo.
- **Descargas:** las suma una función de la base, como en la comunidad de RASTER.

Tablas de la cuenta (`supabase/migrations/20261224_pulso_cuenta.sql`, D-122): `pulso_profiles` (perfil; en público solo lo que devuelve `pulso_perfil`) y `pulso_drafts` (niveles guardados, privados). Las publicaciones son `community_posts` con `kind = 'pulso'`.

## En la web (`/pulso/`)

**Identidad propia (D-105, 2026-12-21):** la comunidad de PULSO es ajena a la de RASTER y se ve como el juego, no como RASTER:
- negro y blanco que brilla, títulos enormes en Helvetica 800 en mayúsculas, textos chicos en mono muy espaciados;
- botones en píldora que se invierten al pasar;
- la bola y los ecualizadores;
- dificultades con los acentos del juego: Fácil cian, Normal violeta, Difícil ámbar y Extremo rosado.

No usa el muro de LED ni las fuentes ni los colores de RASTER. Estilos en `apps/landing/pulso.css` y arranque en `apps/landing/pulso-site.ts`.

El orden sigue la lista de mapas de osu!:
- barra fija arriba que se encoge al bajar;
- banda con un ecualizador que respira;
- franja de título "NIVELES";
- buscador con filtros en filas (Dificultad y Ordenar);
- tarjetas en dos columnas que entran una tras otra;
- al llegar al final cargan más solas;
- círculo para volver arriba.

En cada tarjeta:
- **Portada:** el ritmo real de la letra, es decir, cuántas palabras se cantan en cada tramo de la canción, con la bola encima.
- **Fondo:** la misma portada, estirada y borrosa.
- **Datos:** etiqueta de dificultad y de 1 a 4 puntos; bajadas y duración abajo a la derecha.
- **Al pasar el mouse:** sube, brilla, las barras bailan, la bola rueda y asoma por la derecha el botón de descargar. En el celular ese botón siempre se ve.

En la página del nivel:
- **Cabecera grande:** portada animada, título enorme, artista y estadísticas (duración, líneas, palabras por segundo y bajadas).
- **"Así empieza":** las primeras líneas se encienden una por una a su tiempo real, como el menú de PULSO.

Se mueve siempre, tenga como tenga las animaciones el sistema (regla 11 de `docs/DISENO.md`).

Lo que tenía hasta el 2026-12-15:

- **Lista:**
  - buscador (canción, artista o autor del nivel);
  - dificultad en botones;
  - orden: lo más nuevo, lo más bajado, por canción o por duración;
  - cada nivel es una fila ancha con una portada hecha del título (sin imágenes que subir), canción, artista, "nivel de …", duración, líneas, dificultad y descargas, con su botón de descargar a la vista.
- **Página del nivel (`/pulso/nivel/?id=…`):**
  - la cabecera grande y las primeras líneas de la letra con sus tiempos;
  - "Descargar nivel";
  - cómo jugarlo en PULSO.
- **Publicar (`/pulso/publicar/`):**
  - se entra con la cuenta de RASTER;
  - se elige el `.pulso` exportado desde PULSO (o un `.lrc` más título y artista);
  - se ve cómo queda y se manda a revisión.

## En PULSO

- **Exportar nivel:** cada canción guardada tiene un botón que baja su `.pulso`.
- **Importar nivel:** en "Tu canción", "Cargar .LRC / .TXT / .PULSO" acepta el archivo: llena título y letra. Si el archivo trae la música, también la carga; si no, el audio se pone aparte.

## Después

- Jugar desde la web directo en PULSO (abrir el nivel con un vínculo).
- Tabla de récords por nivel. Antes habría que comprobar los puntajes en el servidor: hoy los manda el juego.
