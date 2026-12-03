# Juegos invitados

Juegos web hechos por otras personas que RASTER muestra en la pared y controla con los celulares (D-016). **El juego no necesita cambios**: RASTER convierte cada botón del celular en la tecla que el juego ya espera.

## Cómo sumar uno

1. Pedirle al autor los **archivos del juego ya armado** (la carpeta que sube a Vercel/Netlify: `index.html`, `assets/`…) y su **permiso** para mostrarlo en RASTER.
2. Copiarlos en `apps/screen/public/invitados/<id>/` (el `<id>` en minúsculas y guiones, ej. `pulso`).
3. Agregar ahí un `raster.json` (ver abajo).
4. Reiniciar `pnpm dev`. La consola dice `Juegos invitados: …` (o explica qué está mal en el `raster.json`).
5. En el panel del operador aparece en **Juegos invitados** → **Jugar**. **Volver a la sala** lo cierra.
6. Probarlo **sin internet** (desconectar el wifi del computador): si el juego carga fuentes o librerías de internet, hay que pedirle al autor una versión que las traiga incluidas.

## raster.json

```json
{
  "name": "Nombre que se ve en el panel",
  "author": "Quién lo hizo",
  "entry": "index.html",
  "players": 1,
  "buttons": [
    { "action": "a", "code": "Space", "key": " ", "label": "Saltar" },
    { "action": "left", "code": "ArrowLeft", "key": "ArrowLeft", "label": "Izquierda" }
  ]
}
```

- `players`: cuántos celulares lo controlan (los primeros en entrar); el resto espera.
- `buttons`: hasta 5 (`action`: `up`, `down`, `left`, `right` o `a`). `code` y `key` son los de la tecla (`KeyboardEvent.code` / `.key`); `label` es lo que se lee en el botón del celular (máx. 16 letras).
- El juego se ve a pantalla completa y se deforma con la calibración, como todo lo proyectado.

## PULSO (juego musical de un amigo)

PULSO es un juego musical de plataformas de una persona: la letra de la canción es el mapa. Repositorio privado `feps345/ballmusic` (el dueño es colaborador). La rama **`raster`** lo prepara para RASTER sin cambiar cómo se juega en su página: trae su `raster.json`, cierra ayuda y ajustes con teclado, Espacio vuelve a jugar en resultados y la ayuda no se abre sola dentro de un marco. Detalle en su `RASTER.md`.

Botones (en `raster.json` de esa rama):

| Celular | Tecla | Menú | Jugando |
|---|---|---|---|
| A | Espacio | elegir canción | saltar |
| Arriba | Flecha arriba | subir | saltar |
| Abajo | Flecha abajo | bajar | caer rápido |
| Derecha | X | — | impulso |
| Izquierda | R | — | rebobinar |

Probado (2026-12-03) en producción: el operador lo lanza, se abre en la pared sin ayuda, el celular mueve el menú y "Saltar" empieza la canción (tarda unos 10 s porque PULSO analiza la música primero). Sin errores. Prueba: `.tmp/tools/pulso-check.mjs`.

Para sumarlo a RASTER: en la rama `raster` de ballmusic, `npm run build`, y copiar `public/*` a `apps/screen/public/invitados/pulso/`. **No se ha copiado al repo de RASTER todavía**: falta que el autor confirme que se puede incluir en los instaladores.

Notas:
- Es de una persona: en un bar sirve como "reto" por turnos.
- La onda (C) y el golpe (Z) no tienen botón: RASTER da cinco por celular. Si hacen falta, sumar un botón B al control.
- Audio: en las apps de RASTER (computador y Android) suena solo; en un navegador común, Chrome puede pedir un toque o tecla en la pantalla antes.
- Hay un juego de prueba en `apps/screen/public/invitados/demo-salto/` para ver cómo funciona todo sin PULSO.
