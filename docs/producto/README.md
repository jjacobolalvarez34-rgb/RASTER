# RASTER — Paquete de producto

**Un producto de Mamut Herd.**
Experiencias de luz y juego proyectadas, para la noche.

Material para presentar RASTER (por ejemplo, en la página de Mamut Herd). No es parte del software: es la ficha comercial y los textos.

## Qué hay

| Archivo | Contenido |
|---|---|
| `RASTER-HOY.md` | **Qué hace RASTER hoy**, cosa por cosa, para grabar contenido y redes: lo nuevo, lo que engancha de cada cosa, cómo dejarla lista para la cámara y qué no decir todavía. Se actualiza en cada sesión. |
| `DAKART-PUBLICIDAD.md` | **Todo DAKART para hacerle publicidad:** ganchos, etapas, carros, voz, colores, logo, capturas y qué no decir. El paquete con logos y capturas está en `DAKART-publicidad.zip`, fuera del repositorio. |
| `PULSO-PUBLICIDAD.md` | **Todo PULSO para hacerle publicidad:** ganchos, escenas, jefes, qué música se puede usar, frases y qué no decir. El paquete con logo, intro, tráiler y capturas está en `PULSO-publicidad.zip`, fuera del repositorio. |
| `RASTER.md` | Ficha completa del producto: qué es, líneas, modelo de negocio, mercado, estado y próximos pasos. |
| `textos-web.md` | Textos listos para pegar en la web de Mamut: tarjeta corta, sección completa y llamado a la acción. |
| `raster-seccion.html` | La sección de RASTER ya maquetada en HTML/CSS, lista para adaptar a la web de Mamut. Usa `../marca/tokens.css`. |

La identidad visual (manual, tokens, logos fijos y animados, intros en HTML) está en `docs/marca/`, compartida con el software:

| Ruta | Contenido |
|---|---|
| `docs/marca/manual.md` | Colores, tipografías, submarcas y reglas de uso. |
| `docs/marca/tokens.css` / `tokens.json` | Colores y fuentes como variables. |
| `docs/marca/*.svg` | Wordmark, símbolo R e ícono de app, en color y en un solo color. |
| `docs/marca/animados/` | Logo e ícono animados: "encendido", "glitch" e "intro" (se reproduce una vez, 2,6 s, y queda quieto). |
| `docs/marca/intro/` | Intro del logo (16:9, con "Todo es pantalla.") y del ícono en HTML: pantalla completa (F11), click o barra espaciadora para repetir. |
| `docs/marca/intro/raster-intro-logo.mp4` | La intro del logo en video **con sonido** (2026-12-05): 1920×1080, 60 fps, 5,6 s. Es la que suena al abrir la pantalla, el control y el panel. |
| `docs/marca/intro/raster-intro-logo-vertical.mp4` | La misma, vertical (1080×1920): la que sale en los celulares. |
| `docs/marca/intro/raster-intro-icono.mp4` | La intro del ícono con sonido, 1920×1080; también `-vertical` (1080×1920) y `-cuadrado` (1080×1080). |
| `docs/marca/fuentes/` | Unbounded e IBM Plex Mono en woff2, con licencia (SIL OFL). |

## Usarlo en la web de Mamut

1. Copia `docs/producto/` y `docs/marca/` al proyecto de la web (por ejemplo en `public/productos/raster/`), manteniendo la relación entre carpetas o ajustando la ruta de `tokens.css`.
2. Pídele a Claude Code algo como:
   > "Agrega RASTER como producto en la página. Usa los textos de `textos-web.md`, la maqueta de `raster-seccion.html` como referencia de diseño y los logos de `marca/`. Respeta los colores de `marca/tokens.css`."

## Nota sobre las fuentes de los logos

Los logos SVG (fijos y animados) tienen el texto convertido a curvas: no dependen de ninguna fuente ni de internet. Se ven igual como `<img>`, en Illustrator o impresos.
Las intros HTML y `tokens.css` cargan las fuentes desde `docs/marca/fuentes/`, también sin internet.

Versión 0.1 · diciembre 2026
