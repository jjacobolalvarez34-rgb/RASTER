# Comunidad de PULSO: niveles, como los mapas de osu!

Pedido del dueño (2026-12-15): la comunidad de RASTER es la sencilla; la que es como osu! es la de PULSO. Decisión D-089.

## Qué es un nivel

En PULSO, un nivel propio sale de tres cosas: el **título**, la **letra con sus tiempos** (formato LRC: `[00:12.50] una línea`) y el **audio**. El juego arma las plataformas, las trampas y los poderes solo, a partir de eso. Lo que da trabajo, y lo que hace bueno un nivel, es la letra bien sincronizada: es el "mapa".

Lo que se comparte es el mapa, **sin el audio** (por derechos de autor):

- Quien lo baja puede jugarlo al instante con la **base generada** que PULSO ya hace cuando no hay audio.
- O puede cargar el audio de la canción (el suyo, o el que baje con el convertidor) y juega con la canción de verdad, con la misma sincronía.

## Archivo `.pulso`

JSON, hasta 40 KB:

```json
{ "formato": "pulso-nivel", "version": 1, "titulo": "…", "artista": "…", "autor": "…", "letra": "[00:12.50] …", "duracion": 214 }
```

- `letra`: LRC, hasta 20 000 caracteres y 400 líneas con tiempo. Sin tiempos no se publica (sería la letra sola, no un mapa).
- `duracion`: segundos, opcional (si se conoce el audio).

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

## En la web (`/pulso/`)

Como la lista de mapas de osu!:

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
- **Importar nivel:** en "Tu canción", "Cargar .LRC / .TXT / .PULSO" acepta el archivo: llena título y letra. El audio, si se quiere, se carga aparte.

## Después

- Jugar desde la web directo en PULSO (abrir el nivel con un vínculo).
- Récords por nivel (los de cada uno, con cuenta).
- Comentarios y estrellas (con las publicaciones de la comunidad).
