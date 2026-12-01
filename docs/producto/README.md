# RASTER — Paquete de producto

**Un producto de Mamut Herd.**
Experiencias de luz y juego proyectadas, para la noche.

Material para presentar RASTER (por ejemplo, en la página de Mamut Herd). No es parte del software: es la ficha comercial y los textos.

## Qué hay

| Archivo | Contenido |
|---|---|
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
| `docs/marca/intro/` | Intro del logo (16:9, con "Todo es pantalla.") y del ícono en HTML, para grabar video: pantalla completa (F11), grabar, click o barra espaciadora para repetir. |

## Usarlo en la web de Mamut

1. Copia `docs/producto/` y `docs/marca/` al proyecto de la web (por ejemplo en `public/productos/raster/`), manteniendo la relación entre carpetas o ajustando la ruta de `tokens.css`.
2. Pídele a Claude Code algo como:
   > "Agrega RASTER como producto en la página. Usa los textos de `textos-web.md`, la maqueta de `raster-seccion.html` como referencia de diseño y los logos de `marca/`. Respeta los colores de `marca/tokens.css`."

## Nota sobre las fuentes de los logos

Los SVG usan la tipografía **Unbounded** (Google Fonts) y la cargan solos desde internet. En la web se ven perfectos.
Si los vas a imprimir o abrir sin conexión (por ejemplo en Illustrator), primero convierte el texto a curvas (en Figma o Inkscape: "Convertir a contornos") con la fuente Unbounded instalada.

> Ojo para el software: la pantalla y el control funcionan **sin internet** (ver `CLAUDE.md`). Cuando se usen las fuentes o los logos en `apps/`, hay que servir Unbounded e IBM Plex Mono localmente, no desde Google Fonts.

Versión 0.1 · diciembre 2026
