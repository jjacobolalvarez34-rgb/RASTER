---
description: Revisión de seguridad de RASTER (adaptada del atajo de Cuadre)
---

Haz una revisión de seguridad de: $ARGUMENTS (si está vacío, de los cambios desde el último commit subido, `git diff origin/main`).

Repórtame, con archivo y línea:
- Eventos de socket que acepten posiciones, puntajes o resultados desde un celular (el servidor manda: los celulares solo mandan intenciones).
- Eventos que no revisen el papel de quien los manda (`screen`, `operator`, `controller`) o que no validen lo que llega (tipos, rangos, largo de textos, cantidad de puntos).
- Archivos que se suben o se descargan (Estudio, tienda, importar JSON): tamaño máximo, tipo real del archivo (no la extensión), rutas que puedan salirse de la carpeta de datos.
- La llave del operador, la clave de firma de Android y lo de `.env.local`: que no salgan en logs, en el cliente, en capturas ni en el repo.
- Lo que se sirve en la red local: qué puede abrir cualquiera conectado al wifi del bar sin la llave del operador.
- Textos que vienen de los jugadores (nombres) y se ponen en la pantalla sin escapar.

No corrijas nada todavía. Dame la lista priorizada (crítico, alto, medio) con una propuesta de arreglo para cada punto.
