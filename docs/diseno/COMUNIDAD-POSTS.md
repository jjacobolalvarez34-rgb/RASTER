# Comunidad: posts (entradas), no solo archivos

Pedido del dueño (2026-12-14): que en la Comunidad "se puedan publicar entradas, no solo archivos", en la de RASTER y en la de PULSO (niveles). Parte de D-063 (Comunidad y archivo `.raster`). **Construido en la web el 2026-12-15 (D-090)**, con dos cambios: las creaciones siguen siendo `community_items` (no se envolvieron en posts) y los niveles de PULSO son `pulso_levels` (D-089); los comentarios y reacciones apuntan a cualquiera de los tres. Dentro de la app todavía no se ven.

## Qué es un post

Una entrada con **texto** y, si quiere, **una creación adjunta** (un arte, un nivel de PULSO, una receta de RISCO) o **fotos** de cómo quedó en su pared. Ejemplos:

- "Así quedó TRAZO en mi bar" con 3 fotos.
- "Nivel nuevo de PULSO: Lluvia de neón (difícil)" con el nivel adjunto.
- "¿Cómo calzo el proyector en una pared con columna?" (pregunta, sin adjunto).

Hoy la Comunidad solo tiene **creaciones** (`community_items`): un archivo `.raster` con nombre y descripción corta. Los posts las envuelven: toda creación nueva se publica como un post con su adjunto, y las que ya están se muestran como posts sin texto extra.

## Tipos de post

| Tipo | Lleva | Dónde sale |
|---|---|---|
| **Creación** | Un adjunto (arte, nivel, receta) + texto | Explorar, filtrado por tipo de adjunto. "Traer a mi RASTER" como hoy. |
| **Mi pared** | De 1 a 4 fotos + texto, y qué juego o arte era | Explorar > Paredes. Es lo que vende: se puede mostrar en la landing. |
| **Pregunta** | Solo texto (hasta 1000 caracteres) | Explorar > Preguntas. Se puede marcar una respuesta como "La que sirvió". |
| **Aviso** | Texto, solo de Mamut Herd | Arriba de todo, fijo (novedades, versiones). |

## Comentarios y reacciones

- **Reacciones** en vez de "me gusta": tres, con la marca (un pixel rojo, verde o azul). Una por cuenta y por post. Se cuentan con una función de la base, como las descargas.
- **Comentarios** cortos (hasta 280 caracteres), sin hilos dentro de hilos. Necesitan cuenta (no Pro). Hasta 20 por hora por cuenta.

## Moderación (lo mismo que D-063, extendido)

- Publicar posts de **Creación** y **Mi pared** sigue siendo Pro y pasa por revisión antes de salir (son cosas que se proyectan en lugares públicos).
- **Preguntas y comentarios:** cualquier cuenta. Salen al instante, pero se pueden **reportar**. Con 3 reportes de cuentas distintas se ocultan hasta que un moderador mira.
- Las fotos de **Mi pared** se revisan siempre (pueden mostrar caras o el nombre de un local).
- Filtro simple de palabras antes de publicar (lista en la base), y límite de vínculos: ninguno en comentarios, uno en posts.

## Base (Supabase)

- `community_posts`: `id`, `owner`, `kind` (creacion, pared, pregunta, aviso), `body` (hasta 1000), `item_id` (opcional, a `community_items`), `photos` (hasta 4 rutas en el depósito `comunidad`), `game` (opcional), `status` (revision, publicado, oculto, rechazado), `answer_id` (en preguntas), fechas.
- `community_comments`: `id`, `post_id`, `owner`, `body` (hasta 280), `status`, fecha.
- `community_reactions`: `post_id`, `owner`, `color` (r, g, b); clave única por post y cuenta.
- `community_reports`: `target` (post o comentario), `owner`, `reason`; una por cuenta y objeto.
- RLS: leer lo publicado, cualquiera; escribir lo propio, con cuenta (y Pro donde dice arriba); moderar, `es_moderador()`. Los contadores (reacciones, reportes) los cambia solo una función de la base.

## Pantallas

- **En la app** (Inicio > Comunidad): pestañas Explorar (todo, con filtro por tipo y por juego), Paredes, Preguntas, Lo mío. Cada post es una tarjeta con su vista previa como muro de LED. Se maneja con mando, teclado o mouse, como hoy. Escribir texto largo con el mando es incómodo: "Publicar" en la pared muestra un QR que abre el formulario en el celular.
- **En la landing** (`/comunidad/`): las mismas listas, de solo lectura sin cuenta. Publicar y comentar, con cuenta.
- **En PULSO:** la pestaña "Niveles" de su comunidad son posts de tipo Creación con un nivel adjunto. El nivel se juega directo desde el post (lo trae a PULSO). Comentarios para decir "muy difícil el segundo coro".

## Orden

1. `community_posts` y que las creaciones nuevas salgan como posts (sin cambiar lo que ya funciona).
2. Preguntas y comentarios, con reportes.
3. Mi pared con fotos.
4. Reacciones.
5. PULSO: niveles como posts.

Cada paso necesita una migración nueva: la aplica el dueño, o se aplica con su sí.
