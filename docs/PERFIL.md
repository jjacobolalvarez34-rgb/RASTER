# Perfil del jugador: la tarjeta de RASTER

Diseño de la Etapa 10 (D-067). Pedido del dueño (2026-12-14): personalizar el perfil "al estilo de Discord", tomando como referencia el motor de personalización de Prodigia.

## De dónde sale: la Placa de Prodigia

En Prodigia (`D:\Repositorios\Prodigia\calibra-proyecto`) la personalización se llama **la Placa**. Es la tarjeta de identidad del jugador y funciona así:

- **Datos:** son columnas de `profiles` (`marco_perfil`, `fuente_nombre`, `animacion_nombre`, `color_nombre`, `fondo_perfil`, `titulo_activo`…). Cada una guarda un **slug** (un nombre corto), no la imagen ni el estilo.
- **Catálogo:** uno solo, compartido por la web y la app (`src/lib/recompensas/catalogo.ts`). Cada pieza tiene `item`, `categoria`, `valor`, `nombre`, `rareza` y si se vende. El dibujo de cada slug vive en el código.
- **Editor** (`src/lib/placa/editorPlaca.ts`): es lógica pura. Para cada sección (fondo, marco, fuente, animación, título, estela, efecto, sonido…) lista las opciones, si el jugador ya las tiene y, si no, **cómo se consiguen** (tienda, Pro o nivel). Lo de eventos que no se vende solo aparece si ya es tuyo.
- **Tamaños:** la misma Placa se dibuja en cuatro tamaños: completa, tarjeta, fila y mini.
- **Seguridad:** la compra la valida la base (`comprar_item_tienda`) con el precio del catálogo de la base, nunca el del cliente.

Lo que se toma: slugs en el perfil, un catálogo en código, el editor como lógica pura con "cómo se consigue", y varios tamaños de la misma tarjeta.

Lo que **no** se toma, por ahora: monedas, rarezas con precio, cápsulas ni tienda de cosméticos. RASTER todavía no tiene economía, y el producto mínimo va primero.

## Qué es en RASTER

La **tarjeta** es cómo te ve la pared. Hoy un jugador tiene un nombre y un `Look` (color de la marca y forma). La tarjeta suma, por secciones:

| Sección | Qué es | Dónde se ve |
|---|---|---|
| Avatar | Un dibujo de píxeles 8×8 o 12×12, hecho en el celular con una grilla, o uno de los de muestra. | Sala de espera, "¿Quién juega?", resultados. |
| Marco | Un borde alrededor del avatar: liso, doble, esquinas, punteado, escalera. Siempre en el color del jugador. | Igual que el avatar. |
| Color | El de siempre: uno de los 6 de la marca. Lo elige el jugador si está libre en la sala. | En todo, también dentro del juego. |
| Letra del nombre | Unbounded, IBM Plex Mono o la letra de píxeles 5×7 del Estudio. | Sala de espera, resultados. |
| Banner | Una franja detrás de la tarjeta: muro de LED liso, tramado, barrido. Oscuro, como el fondo. | Solo en la tarjeta grande (al entrar a la sala y en resultados). |
| Insignias | Hasta 3 a la vista: logros de los juegos (la cumbre de RISCO, una partida limpia de PULSO), "Pionero", "Moderador". Se ganan; no se eligen libremente. | Tarjeta grande y fila de resultados. |
| Entrada | Cómo aparece la tarjeta al unirse: barrido, armado por píxeles, caída. Dentro de la regla de calma (D-054): sin destellos. | Al unirse a la sala. |

La pared **siempre** respeta la marca (D-054 y `docs/marca/tokens.css`): un acento a la vez, colores de la marca y fondo negro. Nada de lo que elige el jugador puede romper eso. Por eso el catálogo son piezas hechas por RASTER, no colores libres.

## Cómo funciona

- **Sin cuenta, igual se puede:** la tarjeta se guarda en el celular (`localStorage`), como el nombre hoy. Funciona sin internet (regla del producto).
- **Con cuenta (D-027):** la tarjeta se guarda también en `profiles` (columnas `avatar_px`, `frame`, `name_font`, `banner`, `entrance`, `badges_shown`) y viaja entre celulares. Las insignias ganadas van en una tabla aparte (`profile_badges`), que solo escribe el servidor o una función de la base.
- **El servidor manda:** el celular manda la tarjeta al unirse (`join`). El servidor la **valida contra el catálogo**: slugs que existen, un avatar del tamaño justo con colores de la paleta, y solo insignias que el jugador tiene. Si algo no cuadra, lo cambia por el valor de base. La pantalla nunca recibe nada sin validar.
- **Paquete chico:** un avatar 12×12 con 6 colores ocupa unos 100 bytes. Viaja solo al unirse, nunca en cada tick, así que no toca la latencia.
- **Editor en el celular:** es una pantalla nueva del control, "Mi tarjeta", con vista previa en vivo y secciones como en Prodigia. Lo que no tienes aparece con "Cómo se consigue" (por ejemplo, "Llega a la cumbre en RISCO").

## Partes del código (cuando se construya)

- `packages/shared/profile.ts`: tipos `PlayerCard` y `CardPiece`, el catálogo (`CARD_CATALOG`), `validateCard()` y `cardOptions()` (la lógica del editor, como `editorPlaca.ts`). Con pruebas.
- `server/`: `join` acepta `card?` y la pasa por `validateCard`. `PlayerView` gana `card`.
- `apps/controller/card/`: el editor "Mi tarjeta" y la grilla del avatar.
- `apps/screen/card/`: dibuja la tarjeta en cuatro tamaños (grande, fila, mini y dentro del juego), con canvas y la letra de píxeles que ya existe.
- `supabase/migrations/`: columnas nuevas en `profiles` y la tabla `profile_badges`, con RLS: cada quien edita su tarjeta y lee las de otros solo a través de lo que publica la comunidad.

## Orden

1. Catálogo, validación y tipos, con pruebas.
2. "Mi tarjeta" en el celular, guardada en el celular.
3. La tarjeta en la sala de espera, en "¿Quién juega?" y en resultados.
4. Insignias de los juegos (las da el servidor al terminar la partida).
5. Guardarla en la cuenta (necesita migración y el sí del dueño para aplicarla).

**Prueba de cierre:** cuatro personas arman su tarjeta en el celular en menos de un minuto cada una, se unen y se reconocen en la pared de lejos. Ninguna tarjeta rompe la regla de calma ni sube la latencia.
