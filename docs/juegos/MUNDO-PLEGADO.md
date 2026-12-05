# Mundo plegado — diseño del concepto

**Línea:** RASTER PLAY · **Estado:** concepto (2026-12-05) · **Encaja en:** RISCO, como modo (decisión del dueño, 2026-12-05; D-038).
**Requiere:** el mapa del espacio con superficies, `orientacion` y `bordes` (`docs/diseno/ESCANEO-Y-GENERACION.md`).

## En una frase
El nivel sigue la forma real del lugar: el personaje corre por la pared visto de lado, cruza el borde donde la pared se une con la mesa, y la mesa se convierte en un piso visto desde arriba. **La perspectiva y la gravedad cambian porque el plano real cambia.** Sin hologramas.

## Por qué es nuestro
- Es la diferencia entre "varias pantallas pegadas" (superficies sueltas o portales, que siguen siendo 2,5D) y un **mundo que se dobla siguiendo el espacio**.
- Se demostró en investigación (RoomAlive: personaje que trepa muebles y camina por paredes; Beamatron: carro de luz que sube rampas reales), pero nadie lo volvió producto ni lo diseñó para grupos.
- En juegos famosos el cambio de perspectiva es una mecánica que activa el jugador (*Fez*, *The Legend of Zelda: A Link Between Worlds*). En RASTER **lo dicta el espacio real**. Inspiración de mecánica, nunca de arte.

## Tres niveles de "3D" en RASTER

| Nivel | Qué es | Qué necesita |
|---|---|---|
| A. Superficies sueltas / portales | Cada superficie es un mundo; se pasa de una a otra por portales. 2,5D. | Una homografía por superficie (D-021). Ya existe. |
| **B. Mundo plegado** | Superficies conectadas por sus bordes reales; cada una sabe si es vertical u horizontal; al cruzar un borde cambian la vista y la gravedad. | Bordes compartidos (las esquinas que se pegan al calibrar) + orientación de cada superficie (la marca el operador o la estima el escaneo). **No necesita modelo 3D.** |
| C. 3D completo | Mundo 3D renderizado desde el punto de vista del proyector: volumen, sombras falsas, cosas que salen de la pared. | Modelo 3D del lugar + matriz de proyección (Etapa 7). |

Este documento es sobre el **nivel B**.

## Reglas del mundo plegado

1. **Cada superficie tiene su vista según su orientación:**
   - **Vertical (pared):** vista de lado. Gravedad hacia abajo de la pared. Plataformero.
   - **Horizontal (mesa, piso):** vista desde arriba. Sin "caer": el personaje camina en 4 direcciones (o se desliza). Los huecos de la mesa son vacío.
2. **Los bordes conectan:** al llegar al borde compartido, el personaje pasa a la otra superficie por el punto equivalente del borde. Su velocidad se transforma al sistema de la nueva superficie (lo que era "hacia abajo" en la pared pasa a ser "hacia adelante" en la mesa).
3. **Transición visible:** al cruzar, un efecto corto (destello o deformación de 0,2 s) para que el público entienda que cambió la vista.
4. **Bordes sin conexión** son muros o abismos según el juego.
5. **Controles que no cambian:** el celular tiene los mismos botones en todas las superficies; lo que cambia es cómo se interpretan (en la pared, arriba = saltar; en la mesa, arriba = avanzar). Debe sentirse natural y explicarse con un ícono en pantalla al cruzar.

## La regla de perspectiva (para lugares con mucha gente)
- Lo que se dibuja **pegado a la superficie** (personajes planos, plataformas, caminos, como stickers) se ve bien **desde cualquier lugar**. → Es la base del juego.
- Lo que finge **salir de la superficie** (profundidad falsa, huecos, objetos flotando) se ve bien **desde un solo punto**. → Solo para momentos especiales (por ejemplo, el plano del video para redes o un punto marcado), nunca para lo que hay que leer para jugar.

## Ideas de mecánicas
- **Caída a la mesa:** te tiras por el borde de la pared y apareces en la mesa visto desde arriba, esquivando objetos reales de la mesa (vasos, platos trazados como obstáculos).
- **Puzzle de portales con cuadros:** cada cuadro de la pared es un portal a otro cuadro; el orden de los portales cambia y hay que leerlo.
- **Esquina del cuarto:** dos paredes conectadas por la esquina: el nivel "da la vuelta".
- **Mesa de bar (multijugador):** cada mesa del bar tiene su superficie; los equipos bajan de la pared a "su" mesa y defienden.
- **Gravedad que gira:** en una caja de 3 caras visibles, cada cara tiene su gravedad; saltar de una a otra cambia hacia dónde caes.

## Prueba de concepto sugerida (antes de construirlo completo)
1. Una pared + una mesa (o una caja en el piso) calibradas como dos superficies con un borde compartido.
2. Un personaje que corre en la pared (de lado), cruza el borde y camina en la mesa (desde arriba).
3. Prueba de cierre: alguien que nunca lo ha visto entiende el cambio de vista sin explicación, y se ve bien desde 3 puntos distintos del cuarto.
