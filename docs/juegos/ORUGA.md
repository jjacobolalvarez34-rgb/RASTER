# ORUGA (en pantalla: TANKS TANKS) — diseño del juego

El nombre que ve la gente lo eligió el dueño el 2026-12-15. En el código, los archivos y los documentos el juego sigue llamándose como antes (los identificadores no cambian, así no se pierden récords ni ajustes guardados). (tanques 2D sobre el montaje)

**Línea:** RASTER PLAY (segundo juego de proyección sobre volumen, después de TRAZO) · **Jugadores:** 2 a 4 (todos contra todos); 1 contra bots para practicar · **Partida:** 4 a 6 minutos · **Estado:** diseño, sin código (pedido del dueño 2026-12-14, #17 de PENDIENTES)

**Nombre provisorio:** "ORUGA", por las orugas de los tanques. Corto, en mayúsculas y en español, como ESTELA, TRAZO, RISCO y PULSO. Lo decide el dueño.

## En una frase

Tanquecitos que ruedan por la pared y por las caras de una caja, y se disparan en arco con armas y poderes distintos. Cada explosión **muerde el terreno**, así que la pared del bar se va llenando de cráteres.

Género: artillería, pero **en tiempo real y todos a la vez**, no por turnos (ver "Por qué en tiempo real"). Personajes, armas, nombres y arte son propios de RASTER.

## La idea en el lugar

Igual que TRAZO (D-021, D-029): el proyector apunta a una pared con objetos reales (una caja, un mueble, una repisa) y el juego usa las superficies calibradas.

- **El piso de cada superficie es su borde de abajo.** Encima del piso de la pared hay **tierra**: una franja de lomas generadas que se puede romper.
- **Los objetos del montaje cuentan como en TRAZO:**
  - una **plataforma** se pisa por arriba;
  - un **muro** es sólido y no se rompe;
  - un **peligro** daña al que lo toca;
  - un **rebote** hace saltar al tanque.
- **Las caras de la caja** son escenarios propios, como en TRAZO: el tanque pasa de la pared a la cara por el borde compartido, sin que su punto en la imagen salte.
- **Lo que vuela también pasa de superficie:** un proyectil disparado en la pared puede caer sobre la tapa de la caja.

Sin caja se juega igual en la pared plana, con las lomas y las plataformas del mapa.

## Controles (celular, mando o teclado)

Cambiado el 2026-12-14 por pedido del dueño (D-073): **apuntar va aparte de andar**, el cañón no tiene resorte, y **un tanque no salta**.

| Botón | Acción |
|---|---|
| ← → | Avanzar. Sube las lomas suaves normal, las empinadas despacio, y un escalón alto no |
| Apuntar | Stick derecho del mando o mouse: el cañón va a ese ángulo y el tanque mira hacia ese lado. ↑ ↓ lo suben y bajan (teclado y celular) |
| A | **Mantener** carga la fuerza (una barra que sube y baja sola); **soltar** dispara |
| B | Usar el poder guardado. Sin poder, cambia entre el cañón y el arma de caja (la otra queda guardada con sus disparos) |

- **Mando:** el stick izquierdo y la cruz solo andan; el stick derecho apunta. A, RB o RT disparan; B, X o LB son B.
- **Computador:** el mouse apunta el cañón del que juega con el teclado (flechas o, si no, WASD); clic izquierdo dispara, clic derecho es B. Teclado: flechas + X o Enter (disparar) + Z (B); o WASD + J + Espacio, como TRAZO (`TRAZO_KEYS`).
- **Celular:** ← → andan, ↑ ↓ apuntan (no hay otra cosa), A dispara y B dice "Cambiar" o "Poder".
- **El cañón sigue al objetivo suave y sin pasarse:** antes tenía un resorte que se pasaba y volvía, y el dueño lo sintió aleatorio.

**La barra de fuerza sube y baja sola** mientras se mantiene A, así que acertar es cuestión de soltar a tiempo. Es simple de entender en un bar y tiene su gracia ("raro de manejar", como pidió el dueño en TRAZO).

## Tanques

- **Vida:** 100. El daño de cada explosión baja desde el centro hacia el borde.
- **Caer al vacío no mata:** se cae a la superficie de abajo o al piso.
- **Andar cuesta:** el tanque es lento (unos 120). Moverse mucho deja el cañón quieto un instante, para que no se gane solo corriendo.
- **Se ve:** cuerpo bajo con orugas y cañón, con trazo de luz del color de su jugador, como los stickmen de TRAZO. La barra de vida va encima, del mismo color, y se apaga al bajar.
- **Mirar:** el tanque mira hacia donde avanzó por última vez. ↑ ↓ mueven el cañón con un poco de inercia (llega, se pasa apenas y vuelve), para que no sea exacto.

## Tu tanque (personalización, 2026-12-14)

Pedido del dueño: "un menú para que cada uno personalice lo suyo".
- **Las partes:**
  - casco: Clásico, Cuña, Cúpula o Caja;
  - cañón: Recto, Largo, Doble o Mortero;
  - orugas: Ruedas, Dientes o Lisas;
  - calcomanía: Nada, Estrella, Rayo, Ojo, Franjas o Diana.
- **Solo se ve:** todos miden y disparan igual. El color sigue siendo el de su mesa, para saber quién es quién.
- **En el celular:** el botón "Tu tanque", arriba del control, mientras espera en la sala. Tiene vista previa y flechas por parte. Se guarda en el celular y se manda al entrar.
- **En la consola:** en "¿Quién juega?" de ORUGA, cada uno arma el suyo con su mando o su mitad del teclado. Arriba y abajo eligen la parte; izquierda y derecha, la opción. Se guarda por aparato.
- **El servidor** recibe `player:tank`, lo revisa (`sanitizeTank`) y lo manda en la foto (`style`). El dibujo es uno solo para la pantalla y el celular (`packages/brand/tank.ts`).

## Armas

Todos empiezan con el **cañón**. Las demás armas caen del cielo en **cajas** y se recogen pasando por encima. Tienen **disparos contados**; al acabarse se vuelve al cañón. El HUD muestra cuántos quedan.

| Arma | Qué hace | Disparos | Nota |
|---|---|---|---|
| Cañón (inicial) | Una bala en arco, explosión mediana | sin límite | 1 disparo cada 1,2 s |
| Racimo | Al llegar arriba del arco se abre en 4 bolitas | 3 | Muerde poco, daña repartido |
| Rebote | Rebota 2 veces antes de explotar | 3 | Para pegar detrás de un muro |
| Taladro | Atraviesa la tierra y explota adentro | 2 | Cava túneles; contra muros explota |
| Mortero | Sale casi vertical y cae fuerte | 2 | Explosión grande; no se puede apuntar bajo |
| Mina | Queda en el piso y explota cuando alguien pasa | 3 | Se ve (titila lento ámbar); también al dueño |
| Rayo | Línea recta sin gravedad que atraviesa la tierra | 1 | Daño fijo, sin explosión; avisa 0,5 s con una línea fina |

## Poderes (B)

También caen en cajas; se guarda **uno a la vez** y se usa con B.

| Poder | Qué hace |
|---|---|
| Escudo | Una burbuja que aguanta un golpe (dura 8 s) |
| Turbo | 3 s más rápido (×2,2) y trepando el doble de empinado (era "Salto": un tanque no salta, D-073) |
| Reparar | +35 de vida (sin pasar de 100) |
| Doble | El próximo disparo sale dos veces seguidas |
| Ancla | 6 s sin que las explosiones lo empujen |

## Terreno que se rompe

- **La tierra:** una franja de lomas en el piso de la pared, hasta un cuarto del alto. Por dentro es un mapa de alturas por columna, más simple que un mapa de píxeles y suficiente para la mayoría de los cráteres. Los túneles del taladro se guardan aparte, como huecos. *(Así quedó en la primera versión, 2026-12-14: no hay túneles. El taladro explota adentro de la tierra, y la tierra de arriba se cae en el cráter.)*
- **Cada explosión resta un círculo:** la tierra que queda colgando cae sola, de a poco.
- **Para dibujar:** el servidor manda la tierra entera al empezar. Después, solo los cráteres como eventos (centro y radio), y la pantalla los resta en su propia copia. Así la red no se carga.
- **Los objetos del montaje no se rompen nunca:** son cosas de verdad.
- **Se ve:** la tierra es un relleno oscuro con tramado de LED (el lenguaje del muro, D-030) y un borde de luz arriba. Los cráteres dejan el borde quemado.

## Partida

Rondas, como TRAZO todos contra todos (D-071):

- Cada ronda: los tanques arrancan repartidos y lejos (hay 1,5 s sin daño). **Gana la ronda el último en pie**; si caen todos juntos es empate.
- **La partida la gana el primero en ganar 3 rondas.**
- Cada ronda tiene **lomas nuevas** (se generan con la semilla de la ronda) y rota el **lugar**. Se reusan los tres de TRAZO (ciudad, bosque, fundición, D-070), que ya están pintados.
- **Cajas:** una cada 5 a 7 s en un punto al azar, con como mucho 3 a la vez. Dos de cada tres traen un arma y una un poder.
- **Muerte súbita:** si una ronda pasa de 90 s, el **agua sube** desde el piso de la pared, despacio, y daña al que toca. La ronda termina sí o sí.
- **Puntos para la tabla de la noche:** 100 por tanque destruido; ganar la partida cuenta como partida ganada.
- **1 jugador:** contra 1 o 2 bots que apuntan con error a propósito. Los bots son lógica del servidor, como en Estela.

## Por qué en tiempo real (y no por turnos)

- **En un bar se mira de lejos y la gente va y viene.** Con turnos, 3 de 4 jugadores esperan sin hacer nada, y una partida de 4 se alarga a 15 minutos.
- **En tiempo real todos juegan siempre.** La barra de fuerza y el cañón con inercia mantienen el sabor de "calcular el tiro" sin que haya que esperar.
- Lo descartado queda abajo, en "Alternativas".

## Estilo visual

- **El mismo lenguaje que TRAZO:**
  - escenario pintado oscuro, tanques de trazo de luz del color de cada mesa;
  - humo y fuego de la explosión reutilizados de `trazo-fx.ts` (sin círculo de alcance, sin destellos, D-054);
  - cada explosión deja una marca quemada.
- **Lo que vuela:** la bala es una bolita con estela del color del tirador. El rayo es una línea fina blanca con un halo del color del tirador; dura 0,25 s y se apaga, no destella.
- **Ayuda para apuntar:** mientras se carga, una **línea punteada corta** muestra la salida del tiro (solo los primeros 20 % del arco, para no regalarlo).
- **Nada pixelado:** todo a la resolución real de cada superficie, como TRAZO.

## Reglas técnicas

- **El servidor manda** (D-002). La lógica (`packages/games/oruga/`) es pura y determinista (mulberry32) y corre a 60 Hz. La pantalla solo dibuja e interpola. Los celulares mandan intenciones.
- **Geometría compartida:** las superficies, los bordes compartidos, los pasos entre superficies y los objetos reales ya están en `packages/games/trazo/geometry.ts`. Antes de empezar se mueve lo común a un módulo compartido (por ejemplo `packages/games/volumen/`) y TRAZO lo importa de ahí. Sin copiar código.
- **El cuadro de cada tick lleva:**
  - los tanques (posición, ángulo del cuerpo según la loma, cañón, vida, arma, poder);
  - lo que vuela, las cajas, las minas y los eventos (disparo, explosión con cráter, recoger, poder, tanque destruido, ronda).
  - La tierra no va en cada cuadro.
- **Latencia:** igual que TRAZO, la intención llega y la pantalla la ve en el próximo cuadro. La meta sigue siendo menos de 100 ms.
- **Sin dependencias nuevas:** Canvas 2D por superficie, deformado con su homografía (D-021).

## Cómo se prueba

- **Lógica (Vitest):**
  - el tiro con la misma fuerza y el mismo ángulo cae siempre en el mismo lugar;
  - la explosión resta tierra y la tierra colgando cae;
  - cada arma hace lo suyo (racimo en 4, rebote 2 veces, taladro adentro de la tierra, mina al pasar);
  - cada poder hace lo suyo;
  - el daño baja hacia el borde; el escudo aguanta uno;
  - pasar de la pared a la cara de la caja sin que el punto salte;
  - las rondas y el primero en ganar 3; el agua de la muerte súbita;
  - el bot dispara y a veces falla;
  - todo determinista.
- **E2E:** empezar ORUGA con dos mitades del teclado, mover, cargar y disparar, ver un cráter en la pantalla.
- **Con proyector (pendiente del usuario):** sobre una caja real, que se lea de lejos quién es quién y dónde va a caer el tiro.

## Modos ("¿Cómo juegan?")

Después de "¿Quién juega?", la pantalla pregunta cómo juegan, con tarjetas grandes (como TRAZO):

- **Todos contra todos** (con una sola persona se llama "Contra dos bots"): cada tanque por su cuenta. Gana el primero que gana 3 rondas.
- **Juntos contra la máquina:** las personas son un equipo y los bots otro. Los bots completan los 4 tanques, y siempre hay al menos uno. Entre compañeros no se dañan, aunque cada uno sí se daña a sí mismo, y las rondas las gana el equipo entero. Van de 1 a 3 personas.

"Otra partida" repite el mismo modo. El panel del operador elige el modo con dos botones, debajo de "Jugar ORUGA".

## Orden de trabajo

1. Mover la geometría de volumen de TRAZO a un módulo compartido, con las pruebas de TRAZO en verde sin cambiar nada más.
2. Lógica mínima:
   - tanques que andan por la tierra y las superficies;
   - el cañón con la barra de fuerza;
   - la explosión con cráter y daño;
   - las rondas.
   Con pruebas.
3. Servidor (sala nueva como `server/rooms/trazo.ts`) y pantalla con el dibujo base. E2E. **Hecho 2026-12-14:** sala `server/rooms/oruga.ts`, escena `apps/screen/scenes/oruga.ts`. ORUGA ya está en el catálogo, adelantado del paso 7, para poder probarlo. Por ahora se juega solo en la pared, y jugar solo es práctica de tiro: los bots vienen en el paso 6.
4. Armas y cajas, de a una, cada una con su prueba. **Hecho 2026-12-14:** las 6 armas de caja y las cajas, cada una con su prueba.
   - Por ahora todas las cajas traen un arma; las de poder vienen con los poderes (paso 5).
   - Los números están en `WEAPON`, `ARMS` y `CRATE` de `packages/games/oruga/logic.ts`.
5. Poderes. **Hecho 2026-12-14:** los 5, en una de cada tres cajas. B usa el poder; sin poder, B salta. El dueño pidió sacar el salto ("un tanque no salta") y apuntar aparte: ver PENDIENTES.
6. Muerte súbita, bots, sonidos, carteles y panel del operador. **Hecho 2026-12-14 (menos el panel, que ya tenía el botón de ORUGA):**
   - pasados 90 s de ronda, el agua sube desde el piso (14 por segundo) y cada medio segundo le quita 8 al que toca, aunque tenga escudo; sale el cartel "¡SUBE EL AGUA!" con su sonido;
   - con una sola persona entran 2 bots (`BOT` y `thinkBot` en `logic.ts`): eligen al más cercano, calculan la fuerza con el tiro parabólico (`powerFor`) y le erran un 9 % a propósito; a veces se mueven después de tirar, salen del agua hacia lo alto y usan su poder. No van a la tabla de la noche;
   - sonidos propios (`orugaSounds`): cañón grave, rayo, explosión, tanque destruido, caja que cae, agua que sube, ronda y partida.
8. Dificultad de los bots y cráteres por arma (pedido del dueño, 2026-12-21, D-104). **Hecho 2026-12-21:**
   - **Dificultad:** al elegir un modo con bots, la pantalla pregunta "¿Qué tan difíciles los bots?" con tres opciones: Fácil, Normal (la que viene marcada) y Difícil. "Otra partida" repite la misma. Los números están en `BOT_LEVELS`:
     - Fácil: 22 % de error en la fuerza, unos 7° de error en el ángulo, 2,4 a 3,8 s pensando, y 60 % de las veces le apunta a otro bot en vez de a una persona.
     - Normal: 14 %, unos 3°, 1,5 a 2,7 s y 40 %.
     - Difícil: como eran antes (9 %, sin error de ángulo, 0,9 a 1,8 s, siempre al más cercano).
   - **Juntos contra la máquina:** en Fácil salen tantos bots como personas, en Normal uno más y en Difícil los que completan 4. Antes, una persona sola quedaba contra 3 bots.
   - **Cráteres:** cada arma tiene su cráter aparte de su explosión (`WEAPON[arma].crater`). La explosión (daño y fogonazo) quedó igual. El cañón muerde 16 (antes 48), el racimo 13 por bolita, el rebote 26, la mina 28, el taladro 32 y el mortero 48.
7. Catálogo: ORUGA como tercer juego, después de Estela y TRAZO. **Hecho 2026-12-14** (entró antes, con el paso 3).

## Alternativas que se descartaron

- **Por turnos:** ver arriba. Se podría sumar después como modo "Calma", si el dueño lo pide.
- **Terreno de píxeles completo:** más fiel, pero más pesado de mandar y de dibujar en un equipo sin tarjeta gráfica. Las alturas por columna más los huecos alcanzan.
- **Romper los objetos del montaje:** son cosas reales. Si se "rompen" en la imagen, la proyección deja de calzar con el objeto.
- **Viento:** es un número más que leer desde lejos. Queda para después.

## Preguntas para el dueño

- ¿El nombre ORUGA le gusta, o prefiere otro?
- ¿Tiempo real como propone el documento, o quiere también turnos?
- ¿Agrega o quita armas o poderes de la lista?
