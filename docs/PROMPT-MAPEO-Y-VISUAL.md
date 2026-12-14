# Tarea para hoy: mapping sencillo + calma visual

Vas a trabajar solo durante varias horas. No me hagas preguntas: si algo no está claro, toma la opción más simple, anótala en `docs/DECISIONES.md` y sigue. Antes de empezar, lee `CLAUDE.md`, `docs/BITACORA.md`, `docs/ROADMAP.md`, `docs/ARQUITECTURA.md` y `docs/DISENO.md`.

Reglas para esta sesión:
- Trabaja en una rama `mapping-sencillo`. Haz un commit pequeño por cada paso terminado.
- **No toques los juegos** (Estela y lo de las etapas 0 y 1). Eso es de Rubén. Si necesitas cambiar algo compartido (servidor, protocolo, tokens), hazlo sin romperle nada y anótalo en la bitácora.
- Al final de cada parte, `pnpm test` y `pnpm lint` en verde y una entrada en la bitácora.
- Si te bloqueas en algo, deja escrito dónde quedó y pasa a la siguiente parte.

---

## Parte 1 — Mapping como lo hacen las apps (Lazy Lighting, SurfaBeam, Visomapper, PicoMap, HappyMapper)

Todas esas apps hacen lo mismo, y por eso se sienten fáciles. Copiamos ese flujo:

1. **Lo que tocas es lo que sale en la pared.** El celular del operador muestra el lienzo con la misma proporción que la salida del proyector, y cada forma aparece en el mismo lugar en los dos. Arrastras en el celular y la pared cambia en vivo (meta: menos de 100 ms en red local).
2. **Capas.** Cada superficie es una capa con su contenido. Al crearla, eliges una forma de una biblioteca: rectángulo, círculo, triángulo, rombo o polígono libre dibujado con el dedo (toques para poner puntos).
3. **Esquinas.** Arrastras las 4 esquinas de una capa y el contenido se deforma en perspectiva (homografía). Esto es lo que más se usa y debe sentirse perfecto.
4. **Malla, solo si la pides.** Un botón "Curvar" activa una malla (por ejemplo, 4×4) para globos, carpas y columnas. Viene apagada por defecto.
5. **Recortes.** Formas de "tapar luz" (ventanas, lámparas, cabezas) que dejan esa zona en negro. Son las mismas formas de la biblioteca, en modo recorte.
6. **Precisión.** Con dos dedos haces zoom en el lienzo del celular. Los puntos se imantan a los puntos de otras capas cercanas, para que las caras de una caja calcen sin huecos. Un modo "fino" mueve el punto seleccionado a 1/4 de la velocidad del dedo, como un trackpad.
7. **En la pared se ve lo que editas.** En modo edición, la pared muestra los bordes de cada capa, sus puntos y un patrón de cuadrícula, para que el operador mire la pared y no el celular. Al salir de edición, todo eso desaparece.
8. **Guardar y volver.** Se guarda por lugar ("Bar X – pared barra") y se recupera con un toque. Se puede exportar e importar como JSON.
9. **Deshacer.** Siempre visible.

**Qué hace RASTER distinto** (no lo pierdas):
- El mapping sirve para cualquier contenido de RASTER: escenas visuales, logos de marca y, más adelante, los juegos. Expón la geometría de las capas como datos que cualquier escena pueda leer (qué cara es cuál y dónde están sus bordes).
- Todo sin internet y desde el navegador del celular, sin instalar nada, igual que el control de los juegos.

**Prueba de cierre de la Parte 1:**
- Con una pestaña haciendo de proyector y otra de celular (Playwright): crear 3 capas, deformarlas, poner un recorte, guardar, recargar y que todo vuelva igual.
- Que una persona que nunca lo usó calce una capa en una pared torcida en menos de 2 minutos (deja anotado cómo probarlo).

Actualiza la etapa 3 del roadmap con esto y escribe la decisión en `DECISIONES.md` (siguiente número libre): "El mapping sigue el flujo de las apps de celular: capas, esquinas, recortes; la malla es opcional".

---

## Parte 2 — Calma visual

Lo visual está bien, pero está saturado: engancha, pero mirarlo cansa rápido. Hay que bajarle la intensidad sin que pierda energía. Primero haz un inventario: captura pantallazos de la pantalla, del control y de las escenas, y escribe en `docs/DISENO.md` qué cansa y por qué. Después aplica:

1. **Fondo oscuro, pero no negro puro.** Un casi negro con un poco de tinte, para que lo proyectado no "queme".
2. **Un acento a la vez.** Los colores RGB de la marca son para momentos, no para todo. Regla 70/20/10: 70 % fondo, 20 % un tono suave y 10 % un acento fuerte. Baja la saturación de lo que no sea protagonista.
3. **Presupuesto de brillo.** Limita el brillo promedio de cada escena (mídelo con un script que analice capturas). Los picos fuertes solo duran poco y llegan con la música.
4. **Respirar.** Alterna calma y pico: cada escena tiene momentos en reposo. Usa movimiento más lento por defecto y suavizado (easing), sin parpadeo constante.
5. **Espacio vacío.** Menos elementos a la vez. Si todo se mueve, nada destaca.
6. **Brillo sin exceso.** Glow y bloom sutiles, nunca encima de todo.
7. **Seguridad.** Nada de destellos de pantalla completa más de 3 veces por segundo (regla WCAG 2.3.1 para fotosensibilidad). En un bar lo mira gente que no eligió mirarlo.
8. **Control en el celular.** Menos bordes y menos colores. Botones grandes y claros, un solo acento.

Pon estas reglas en `docs/DISENO.md` como "Reglas de calma" para que las cumplan los juegos y las escenas futuras, incluidas las de Rubén.

**Referencias y librerías que puedes revisar** (verifica licencia y peso antes de agregar cualquiera, y anótalo en `DECISIONES.md`):
- **LYGIA** (librería de funciones de shaders) y **The Book of Shaders**: ruido, degradados y formas suaves.
- **pmndrs/postprocessing** (si se usa Three.js): bloom y viñeta bien hechos.
- **Hydra** (hydra-synth): ideas de visuales en vivo.
- **Tweakpane**: panel para ajustar parámetros en vivo mientras diseñas.
- Para la deformación en perspectiva, preferible escribir la homografía propia (son pocas líneas) que meter una dependencia.

**Prueba de cierre de la Parte 2:**
- Pantallazos de antes y después guardados en `docs/diseno/antes-despues/`.
- El script de brillo pasa en todas las escenas.
- Ninguna escena tiene destellos de más de 3 por segundo.

---

## Al terminar

Escribe en la bitácora un resumen de la noche:
- Qué quedó listo y qué no.
- Qué decidiste solo y por qué.
- Qué necesito probar yo con el proyector real.
- Los 3 siguientes pasos recomendados.
