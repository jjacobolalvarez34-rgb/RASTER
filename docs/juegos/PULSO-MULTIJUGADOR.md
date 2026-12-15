# PULSO multijugador: diseño

Pedido del dueño (2026-12-14): "diseñar un modo multijugador perfecto" para PULSO. Es solo el diseño. El código va en la rama `raster` de `D:\Repositorios\ballmusic`. Nada de esto se construye sin que el dueño lo apruebe.

## Lo que ya es PULSO

- Una bola que corre sola al ritmo de la canción. El mundo está atado al **tiempo de la canción**: en el segundo 42, todos los que jueguen esa canción están en el mismo punto del nivel.
- Se salta, se cae rápido, hay impulso (dash), rebobinar, la onda y el golpe. Las letras de la canción y los disparadores (color, cámara, pulsos) arman el espectáculo.
- En RASTER es un **juego invitado** de 1 jugador: la pantalla convierte los botones del celular en teclas (`raster.json`), con gestos.

## Qué tiene que lograr el multijugador en una pared

1. **Se entiende de lejos en 5 segundos:** cada uno sabe cuál es su bola sin mirar el celular.
2. **Nadie espera mirando:** perder no saca a nadie de la canción.
3. **Una sola música:** la canción es una para todos. Si cada uno tuviera la suya, no habría fiesta.
4. **Justo:** la latencia de cada celular no decide quién gana (meta de RASTER: menos de 100 ms del toque a la pared).
5. **El espectáculo de PULSO sigue entero:** letras, disparadores y colores no se pierden por tener más bolas.

## La idea: todos en la misma canción, cada uno en su carril

Como el mundo está atado al tiempo de la canción, **todas las bolas avanzan juntas**. No es una carrera de quién llega primero: es **quién sobrevive y con más estilo** la misma canción.

- **Carriles:** de 2 a 4 franjas horizontales, una por jugador, cada una con el mismo nivel (mismas plataformas y trampas al mismo tiempo). La bola y su franja llevan el color del jugador (los 6 de la marca), con su nombre a la izquierda. La letra de la canción va una sola vez, grande, en el centro o arriba.
- **Con 2 jugadores**, la pared se parte en dos mitades. **Con 3 o 4**, en franjas más bajas, y la cámara se aleja un poco: el nivel se ve más chico, pero entero.
- **Caerse no saca a nadie:** la bola reaparece en su carril a los 1,5 s, con 1 s de escudo, y pierde la racha. Nadie rebobina en multijugador (rebobinar cambia el tiempo, y el tiempo es de todos).
- **Puntos:** cada salto o impulso que cae justo en el compás suma ("¡Justo!" en su carril). La racha multiplica (x2, x3, x4). Caerse corta la racha y resta un poco.
- **Al final de la canción:** tabla con puntos, mejor racha y caídas de cada uno, con el ganador grande en su color. "Otra canción" la elige el ganador con su celular.

## Modos

| Modo | Para quién | Cómo es |
|---|---|---|
| **Carriles** (el principal) | 2 a 4, cualquier nivel | Lo de arriba: misma canción, cada uno en su franja, gana quien suma más. |
| **Duelo de trampas** | 2 a 4 que ya saben jugar | Igual que Carriles, pero cada racha de 8 manda una **trampa** (un pincho más, una plataforma que se cae) al carril del que va primero. La trampa sale con 2 compases de aviso en el carril del otro, para que sea justa. |
| **Relevo** | Grupos grandes, una sola bola | Una bola y una canción. Cada sección de la canción (verso, coro, puente) la juega otro: el celular de quien sigue vibra y su nombre aparece 2 compases antes. Puntos para el equipo. Sirve en el bar con 8 personas y un solo carril. |
| **Dúo** | 2 que juegan juntos | Una bola, dos celulares: uno salta y cae, el otro usa el impulso y la onda. Muy de fiesta, muy de risa. |

## Cómo se arma en RASTER (técnico)

- **El servidor sigue mandando** (regla de RASTER), pero PULSO es un juego invitado que corre en la pantalla. Para varios jugadores, RASTER le pasa **de quién es cada botón**: hoy `guest:input` ya trae `slot` (0 a 3) y la pantalla lo descarta. Se suma, con `padEvents`, el evento `raster-pad` con `detail: { slot, button, pressed }`. Los juegos de 1 jugador siguen igual: sin `slot`, es el 0.
- **`raster.json`:** `"players": 4` y `"modes": ["carriles", "duelo", "relevo", "duo"]`. RASTER muestra "¿Quién juega?" (D-064) y le pasa al juego los jugadores con su nombre y su color en `raster-players` (`detail: [{ slot, name, color }]`).
- **Latencia justa:** el salto se juzga con la hora de la pantalla al llegar el botón, menos la mitad del ping de ese celular (RASTER ya mide el ping del control). Así un celular con más wifi no pierde los "¡Justo!". Hay un tope de 60 ms de corrección para que nadie haga trampa.
- **Rendimiento:** 4 bolas y 4 franjas cuestan casi lo mismo que una (las plataformas se dibujan una vez y se repiten con desplazamiento). Los efectos caros (pulsos y cámara) son de la pantalla entera, no por carril. En modo liviano (D-062), las franjas no llevan fondo propio.
- **Sin internet:** como hoy. La comunidad de niveles de PULSO (D-063) puede sumar después "canciones para Duelo".

## Orden sugerido (cuando el dueño diga que sí)

1. `slot` en `raster-pad` y `raster-players` en RASTER (es poco y no cambia a los juegos de 1 jugador).
2. **Carriles** con 2 jugadores, en la rama `raster` de ballmusic.
3. Carriles con 3 y 4, y la tabla final.
4. Relevo (la misma bola, solo cambia quién manda).
5. Duelo de trampas y Dúo.

**Prueba de cierre:** 4 personas con su celular juegan una canción entera en Carriles en un bar; nadie se pierde su bola y piden otra.
