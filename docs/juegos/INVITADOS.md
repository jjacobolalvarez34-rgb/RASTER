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

## Ejemplo: PULSO (juego musical de un amigo)

PULSO es un juego musical de plataformas de una persona, con teclado: la letra de la canción es el mapa. Propuesta de botones para el celular (a confirmar jugándolo):

```json
{
  "name": "PULSO",
  "author": "(nombre del amigo)",
  "entry": "index.html",
  "players": 1,
  "buttons": [
    { "action": "a", "code": "Space", "key": " ", "label": "Saltar" },
    { "action": "right", "code": "KeyX", "key": "x", "label": "Impulso" },
    { "action": "down", "code": "ArrowDown", "key": "ArrowDown", "label": "Caer" },
    { "action": "left", "code": "KeyR", "key": "r", "label": "Rebobinar" },
    { "action": "up", "code": "Enter", "key": "Enter", "label": "Empezar" }
  ]
}
```

Notas para PULSO:
- Elegir la canción y la dificultad es con el mouse en el computador (antes de pasarle el control a la mesa).
- Es de una persona: en un bar sirve como "reto" por turnos (una mesa a la vez, el operador cambia de jugador volviendo a la sala y lanzándolo otra vez).
- Hay un juego de prueba en `apps/screen/public/invitados/demo-salto/` para ver cómo funciona todo sin PULSO.
