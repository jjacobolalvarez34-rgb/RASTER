# RASTER — Manual de marca (v0.1)

## Concepto
Cada píxel de una pantalla está hecho de tres luces: rojo, verde y azul. El logo de RASTER muestra esos tres canales un poco desalineados, como un proyector antes de calibrarse. Donde se cruzan, aparece el blanco.

## Logo
- **Wordmark:** "RASTER" en Unbounded Black (900), con tres capas (rojo, verde, azul) desplazadas unos píxeles y mezcladas en modo *screen* (aclarar).
- **Símbolo:** la letra R con el mismo efecto. Se usa en el ícono de la app, la foto de perfil y la pantalla de encendido.
- **Versión de un color:** R o wordmark en negro sobre blanco o en blanco sobre negro, para sellos, stickers y estampados.

El efecto RGB solo funciona sobre fondo negro. Sobre fondo claro, usa siempre la versión de un color.

## Colores

| Nombre | Hex | Uso |
|---|---|---|
| Negro | `#000000` | Fondo de todo |
| Blanco | `#F2F2F2` | Texto principal |
| Gris | `#9A9A9A` | Texto secundario y etiquetas |
| Superficie | `#0B0B0C` | Tarjetas |
| Línea | `#1F1F22` | Bordes |
| Rojo R | `#FF2D55` | RASTER PLAY |
| Verde G | `#00FF85` | RASTER ONE |
| Azul B | `#2E6BFF` | RASTER VISUAL (para texto azul sobre negro usa `#5C8BFF`, que se lee mejor) |

## Tipografías (gratis, licencia SIL OFL)
Los archivos están en `docs/marca/fuentes/` y se cargan con `tokens.css`, sin internet.
- **Unbounded** (700 y 900): logo y títulos.
- **IBM Plex Mono** (400 y 700): textos, etiquetas, marcadores y datos.

## Submarcas
"RASTER" en blanco más el nombre de la línea en su color, con una rayita vertical del mismo color a la izquierda:
- RASTER **PLAY** (rojo)
- RASTER **ONE** (verde)
- RASTER **VISUAL** (azul)

## Reglas
1. Fondo negro siempre que se pueda: la proyección vive en lo oscuro.
2. Una pieza, un color de submarca. El RGB completo es solo para el logo y el símbolo.
3. Nada de degradados ni brillos adicionales: el efecto RGB es el único "truco".
