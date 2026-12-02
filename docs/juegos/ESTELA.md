# Estela — diseño del juego

**Línea:** RASTER PLAY · **Jugadores:** 2 a 6 mesas · **Partida:** 3 a 5 minutos · **Etapa:** 1

## En una frase
Cada mesa es una línea de luz que avanza sola y deja rastro; solo puedes curvar a la izquierda o a la derecha, y el último que no choca gana la ronda.

Inspiración: las motos de luz de Tron y el clásico *Achtung, die Kurve*.

## Reglas

- Cada mesa (equipo) es una línea de un color que **avanza siempre**, a velocidad constante dentro de la ronda.
- **Mantener izquierda** curva a la izquierda; **mantener derecha** curva a la derecha; soltar sigue derecho. Las curvas son suaves (radio de giro fijo), no giros de 90°.
- La línea deja una **estela** permanente durante la ronda.
- Choca y queda fuera si toca: una estela (propia o ajena), otra cabeza, o el borde de la zona de juego.
- **Huecos:** cada 2 a 4 segundos (al azar) la estela deja un hueco corto, por donde otras líneas pueden pasar. Mientras está en hueco, la cabeza se ve como un **anillo hueco** (así se entiende que es a propósito y no una falla).
- **Aceleración:** la velocidad base sube un poco cada 10 segundos para que la ronda no se alargue.
- **Inicio:** las líneas salen desde los bordes, repartidas y apuntando hacia el centro, tras una cuenta regresiva 3-2-1.

## Puntos y partida

- Cuando una mesa choca, **todas las que siguen vivas suman 1 punto**.
- La última viva suma 1 punto extra.
- Partida: **al mejor de 5 rondas**: gana la primera mesa que gana **3 rondas**. Los puntos se siguen sumando y desempatan. Si en 5 rondas nadie llega a 3 (por empates), gana quien tenga más puntos; con empate arriba, una ronda más.
- Empate en el mismo instante: ninguno de los dos suma por el otro.

## Poderes (orbes)

Aparecen en la pared cada 8 a 12 segundos, en un sitio libre. Los toma la cabeza de la línea que pase por encima.

| Orbe | Color | Efecto | Duración |
|---|---|---|---|
| Turbo | Rojo `#FF2D55` | Tu línea va más rápido | 3 s |
| Fantasma | Verde `#00FF85` | Atraviesas estelas sin chocar (no el borde); tu línea se ve punteada | 2 s |
| Borrón | Azul `#5C8BFF` | Borra todas las estelas de la pared | instantáneo |

Máximo 2 orbes a la vez en la pared.

## Modos

- **Normal:** un celular por mesa, con los dos botones.
- **Pareja:** dos celulares por mesa: uno solo tiene el botón izquierdo y el otro solo el derecho. Tienen que coordinarse.
- **Fantasmas (los eliminados):** cuando tu mesa queda fuera, tu celular muestra un botón "Soltar orbe": tocas y cae un orbe al azar en la pared. Uno cada 5 segundos por mesa eliminada.

## Pantalla (pared)

Sigue `docs/DISENO.md`.

- Fondo negro. Estelas de 6 a 10 px de grosor en el color de su mesa. Cabeza de la línea un poco más grande.
- Colores de mesa, en orden: rojo `#FF2D55`, verde `#00FF85`, azul `#5C8BFF`, blanco `#F2F2F2`, ámbar `#FFB020`, magenta `#FF3DCB`. Cada mesa también se identifica por su nombre junto a la cabeza al inicio de la ronda.
- Marcador arriba: nombre de mesa y puntos, en su color. Las eliminadas en gris.
- Choque: la cabeza explota con el efecto glitch RGB (corto, menos de 0,5 s) y la estela de esa mesa se apaga a gris.
- Fin de ronda: "¡Ganó la mesa X!" grande, 3 segundos, y siguiente ronda.
- Fin de partida: podio con las 3 primeras y el logo RASTER en glitch.

## Control (celular)

- Fondo del color de la mesa. Arriba: nombre de la mesa y estado (vivo / fuera / esperando).
- Dos botones que ocupan cada uno media pantalla, en horizontal: flecha izquierda y flecha derecha. Mantener presionado = curvar.
- Vibración: corta al empezar la ronda, larga al chocar, doble al ganar.
- Eliminado: los botones se reemplazan por "Soltar orbe" (modo fantasmas) y el puntaje.

## Sonido

Cortos y secos: cuenta regresiva, orbe tomado, choque, ganador. Apagados por defecto si hay DJ.

## Detalles técnicos

- Simulación en el servidor a 60 ticks por segundo; la pantalla interpola.
- Estela guardada como lista de segmentos por mesa. Choque: distancia de la cabeza a los segmentos (ignorando los últimos segmentos propios para no chocar con uno mismo al girar). Usar una rejilla espacial para que sea rápido con 6 mesas.
- Los huecos son tramos de la estela sin colisión ni dibujo.
- Todo determinista con semilla por ronda (para poder repetir una ronda en las pruebas).

## Pruebas específicas

- Lógica: choque con el borde, con estela propia, con estela ajena, cabeza contra cabeza, paso por un hueco, cada orbe.
- Playwright: partida completa de 5 rondas con 4 controles simulados que giran al azar; debe terminar con un ganador y sin errores.
- Real: jugarlo con amigos. Prueba de cierre de la Etapa 1: piden "otra".

## Ideas para después (no para la Etapa 1)

- Mapas con obstáculos (muros de luz).
- Modo torneo por llaves para la noche de torneo (Etapa 2).
- Pared con forma rara: jugar sobre una superficie mapeada en varios planos (Etapa 3b).
