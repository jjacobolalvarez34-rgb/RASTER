# RASTER — guía para Claude Code

RASTER (un producto de Mamut Herd) proyecta juegos y arte animado en paredes de bares y eventos.
Este repositorio es el software: una **pantalla** que se proyecta, un **control** que se abre en el celular escaneando un QR, y un **servidor** que los conecta.

## Antes de empezar cualquier tarea, lee en este orden

1. `docs/BITACORA.md` — qué se hizo en las sesiones anteriores y qué quedó pendiente. **Empieza por la última entrada.**
2. `docs/VISION.md` — hacia dónde va RASTER y por qué. Si una decisión no está clara, se decide a favor de la visión.
3. `docs/ROADMAP.md` — en qué etapa estamos y qué cuenta como terminado.
4. `docs/ARQUITECTURA.md` — cómo está organizado el código y por qué.
5. `docs/DISENO.md` — reglas de diseño de la pantalla y del control.
6. `docs/PRUEBAS.md` — cómo se prueba antes de dar algo por hecho.
7. `docs/juegos/<juego>.md` — el diseño del juego en el que se esté trabajando. Si cambias las reglas de un juego, actualiza su documento.

`docs/producto/` tiene la ficha comercial y los textos para la web de Mamut Herd; solo hace falta leerla si la tarea es de producto o de textos.

## Regla número 1: la bitácora SIEMPRE se actualiza

Al terminar **cada** tarea o sesión, aunque sea pequeña, aunque no haya funcionado, agrega una entrada al final de `docs/BITACORA.md` con la plantilla que está ahí. Sin excepciones. Una tarea no está terminada hasta que su entrada está escrita.

- Si la sesión se corta a mitad, la entrada dice dónde quedó y qué sigue.
- Si se tomó una decisión de arquitectura o de diseño, además va en `docs/DECISIONES.md`.
- Si cambió la etapa del roadmap, se marca en `docs/ROADMAP.md`.
- El atajo `/bitacora` hace esto por ti.

## Reglas de trabajo

- **Una etapa a la vez.** No empezar la siguiente del roadmap sin cerrar la anterior con su prueba de cierre.
- **Español** en la interfaz, la documentación y los mensajes de commit. Código, variables y nombres de archivos en inglés.
- **El servidor manda.** Los celulares solo envían intenciones (izquierda, derecha, botón A), nunca posiciones ni resultados.
- **Todo funciona sin internet**, en red local. Nada que dependa de un servicio externo para jugar.
- **La marca no se inventa:** colores y fuentes salen de `docs/marca/tokens.css`. Las reglas visuales están en `docs/DISENO.md`.
- **Latencia:** del toque en el celular al cambio en pantalla, meta < 100 ms en red local. Si un cambio la empeora, avisar.
- **Dependencias:** no agregar ninguna pesada sin explicar por qué en `docs/DECISIONES.md`.
- **Pruebas:** nada se da por hecho sin `pnpm test` en verde, y en las etapas que lo pidan, prueba con celulares reales.
- **Commits pequeños** con mensajes claros en español ("Etapa 1: choque contra estelas").

## Comandos

- `pnpm dev` — levanta servidor, pantalla y control a la vez.
- `pnpm test` — pruebas de lógica.
- `pnpm test:e2e` — partida completa simulada con Playwright (pantalla + 4 controles).
- `pnpm test:web` — compila la landing y recorre los juegos de `/jugar/` como quedan publicados.
- `pnpm lint` — revisión de estilo y tipos.

## Atajos de Claude Code

- `/empezar` — lee la bitácora y el roadmap y propone qué hacer hoy.
- `/bitacora` — escribe la entrada de la sesión.
- `/cerrar-etapa` — revisa si la etapa actual cumple su prueba de cierre.
- `/verificar` — corre todas las comprobaciones (lint, pruebas, e2e, prueba larga corta, capturas) y reporta con evidencia.
- `/revisar-seguridad` — revisa los cambios (o lo que se le diga) buscando huecos de seguridad y entrega una lista priorizada, sin corregir.

## Trabajo de corrido

Si el dueño no está para aprobar el cierre de una etapa, se sigue con la siguiente sin esperar. Lo que solo él puede probar (proyector, celulares reales, prueba de 4 horas, "piden otra") queda como **pendiente del usuario** con pasos exactos en la bitácora y en el ROADMAP. Al volver, se le dice dónde quedó todo y qué debe probar.

Hay un control automático (`.claude/hooks/check-bitacora.sh`): si al terminar hay cambios sin entrada en la bitácora, Claude Code no da la sesión por cerrada hasta escribirla. Haz commit al final de cada sesión para que el control funcione bien en la siguiente.
