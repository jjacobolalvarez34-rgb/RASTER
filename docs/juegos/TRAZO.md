# TRAZO (en pantalla: STICKBRAWL) — diseño del juego

El nombre que ve la gente lo eligió el dueño el 2026-12-15. En el código, los archivos y los documentos el juego sigue llamándose como antes (los identificadores no cambian, así no se pierden récords ni ajustes guardados).

**Línea:** RASTER PLAY (primer juego de proyección sobre volumen) · **Jugadores:** 1 a 4 (cooperativo, o todos contra todos desde 2) · **Partida:** 5 a 8 minutos · **Etapa:** pedidos del dueño 2026-12-04 (punto 5), usa la Etapa 3b

## En una frase
Un stickman con armas pelea contra oleadas de sombras y **camina por las superficies reales**: la pared, la cara de una caja, su costado; pasa de una a otra como si de verdad estuviera pintado encima.

Referencia de juego (la que eligió el dueño): *Stick Fight: The Game*: peleas rápidas de stickmen, armas que caen al escenario, saltos algo largos y flotantes. Inspiración de estilo: *Stick War* (trazo vectorial limpio, movimientos fluidos, cuerpos que se desarman en líneas). No es 3D: es mapping sobre volumen.

**Salto (2026-12-04):** a pedido del dueño, algo más largo: gravedad 2200 y salto 950 (unos 205 px de alto y 0,86 s en el aire; antes 169 px y 0,75 s). Soltar antes corta la subida, como siempre.

**Movilidad como Stick Fight (2026-12-04, el dueño sentía el movimiento "diferente"):**
- Sale casi a toda velocidad de una vez (400, y 460 a los 0,3 s; antes caminaba a 300 y corría recién a los 0,5 s).
- Conserva el impulso: al soltar, en el piso resbala unos pasos; en el aire casi no frena. Si un golpe o una pared lo lanzó más rápido, no se frena de golpe.
- **Paredes:** en el aire, pegado al borde de su superficie (donde no hay otra a la que pasar) y empujando hacia él, resbala despacio; saltar ahí lo despide hacia el otro lado. Saltando de pared en pared se trepa.
- **Golpes que lanzan:** cada golpe (menos el arco) empuja al héroe hacia adelante, y en el aire los dos primeros golpes de cada salto lo sostienen un instante: se puede pelear volando.
- Las sombras salen volando más lejos con cada golpe (empuje de espada 420, lanza 360, arco 260, maza 760; antes 260, 200, 150 y 560).
- El dibujo se inclina hacia donde va: más al correr, y en el aire según el impulso.

**Mapas (2026-12-04):** se turnan entre partidas (el primero es Torres). Las alturas están a la medida del salto (unos 205 mantenido): nada que se pise queda a más de 200 de algo más bajo. Antes las repisas estaban a 300 y 500 sobre el piso y no se alcanzaban.
- **Torres** (pedido del dueño: "muros por los que pueda escalar"): dos torres sólidas del piso hasta 400 (x 0,28–0,36 y 0,64–0,72 del ancho). No se atraviesan de lado; pegado a una en el aire se resbala, y se trepa saltando hacia afuera y volviendo a la pared (dos o tres saltos). Arriba se pisa y no se cae con abajo. Repisas a los lados a 165 y 345, y un puente en el centro a 560 al que se llega desde las torres. Si con 3 o 4 jugadores alguno aparece en una torre, aparece parado encima. Las sombras también trepan.
- **Repisas** (el de siempre, corregido): dos repisas a 170 y una en el centro a 350.
- Con caja calibrada, las torres y repisas que quedarían tapadas por una cara no se ponen.

**Rumbo nuevo (D-023, 2026-12-04):** el nivel se arma trazando los objetos reales de la pared, con estilo de neón con resplandor y LED. Plan por fases e investigación: `docs/investigacion/2026-12-04-arte-mapping-y-skills.md`. Los mapas Torres y Repisas quedan como respaldo para paredes vacías.

**Objetos reales (D-029, 2026-12-04):** en el editor de superficies se trazan los objetos de la pared (rectángulo o forma libre) y se les da un papel. En TRAZO:
- una **plataforma** se pisa por arriba: su borde de arriba es una repisa;
- un **muro** es un bloque sólido que se trepa como las torres, y se pisa encima;
- un **peligro** es una caja con pinchos rojos: tocarla quita una vida (a las sombras no les hace nada);
- un **rebote** es un resorte ámbar: al caer encima lanza unos 410 hacia arriba (el doble del salto), y soltar el botón no corta esa subida;
- **decorativo** no cuenta.

**Los objetos se ven (2026-12-14):** cada objeto que cuenta se dibuja con su forma: una silueta oscura con el borde claro (ámbar si es rebote, rojo si es peligro). Sobre el objeto real lo recorta como un mapping, y probando sin objetos se ve dónde está. Antes solo se veía la repisa de arriba, y un globo (óvalo) parecía no estar. El contorno viaja con hasta 16 puntos (las superficies van en cada foto).

**"¿Quién juega?" (D-064):** antes de empezar, cada mando y cada mitad del teclado entra con su A. Los demás no juegan aunque estén conectados.

**Elige el montaje (2026-12-04):** al abrir TRAZO desde el catálogo sale "¿Sobre qué montaje?": los montajes guardados (el de ahora viene marcado: A y listo), **Pared vacía** (las superficies del montaje sin sus objetos: repisas y torres del juego) y **Armar uno nuevo** (abre el editor). "Otra partida" repite lo mismo.

Si el montaje tiene al menos una plataforma o un muro, el nivel es eso: no se ponen las repisas ni las torres inventadas. El piso sigue siendo el borde de abajo de la pared.

## La idea en el lugar

El proyector apunta a una pared con una caja delante (o un mueble, una barra, una tarima). Con la calibración de varias caras (Etapa 3b) cada superficie queda con sus 4 esquinas: **la pared** (la cara principal) y las **caras** de la caja (frente, costado, tapa…).

Cada superficie es un **escenario de perfil** propio: su piso es su borde de abajo y la gravedad apunta hacia él. El stickman se dibuja *en* esa superficie (con su perspectiva), así que en el frente de la caja se ve derecho y en el costado se ve en escorzo, igual que si estuviera pintado.

Sin caras extra se juega igual sobre una pared plana (con plataformas flotantes); las caras lo vuelven especial.

## Cómo se pasa de una superficie a otra

La regla de fondo: **el punto donde está el stickman en la imagen del proyector nunca salta**. Al cambiar de superficie solo cambia su perspectiva (y hacia dónde cae). Por eso se ve continuo en la pared real.

1. **Borde compartido.** Dos caras que comparten un borde (el frente y el costado de la caja comparten la arista vertical) quedan unidas: se camina de una a la otra sin parar. La calibración pega las esquinas cercanas para que el borde quede exacto.
2. **De la pared a una cara.** Si en la pared el stickman entra por el costado al área de una cara (camina contra la caja), pasa a esa cara en ese mismo punto y cae a su piso.
3. **Encima de la caja.** Para quien está en la pared, el borde de arriba de cada cara es una **plataforma**: se puede saltar encima de la caja y caminar por su tapa. **Abajo** encima de una cara entra en ella.
4. **De una cara a la pared.** Salir de una cara por un borde sin vecina (saltando por arriba o caminando por un lado) devuelve a la pared en ese mismo punto.

Al cruzar se ve un **destello de trazo**: una estela corta de luz del color del jugador que une el punto de salida con el de entrada (150 ms).

## Controles (celular, mando o teclado)

**Desde el 2026-12-14 (pedido del dueño: "los controles de saltar y disparar no están bien hechos"):** saltar tiene su propio botón (la acción `b`, D-069) y arriba y abajo apuntan.

| Botón | Acción |
|---|---|
| ← → | Caminar (correr si se mantiene más de medio segundo) |
| ↑ ↓ | Apuntar el arma de fuego hacia arriba o hacia abajo |
| B | Saltar (mantener salta más alto) |
| A | Atacar o disparar (el subfusil dispara mientras se mantiene) |
| ↓ + B | Bajar de una plataforma. Con espada, ↓ sola también baja |

- **Celular:** las flechas, A (Atacar) y B (Saltar), dos botones redondos.
- **Mando:** A o LB saltan; X, B, RB o RT atacan; el stick y la cruz mueven y apuntan.
- **Teclado** (dos jugadores):
  - flechas + **Z** (o Shift derecho) salta y **X** (o Enter) ataca;
  - WASD + **Espacio** salta y **J** (o F) ataca.

**Apuntar es "raro de manejar", a propósito.** El dueño quería que se pueda apuntar, pero no tanto. El brazo va con un resorte flojo: llega tarde, se pasa y vuelve. Además se balancea solo, más al correr, en el aire y cuanto más lejos del frente apunta, y cada disparo lo levanta con el retroceso. La bala sale hacia donde está el brazo en ese momento, más un poco de azar, así que los disparos nunca salen todos iguales.

Cambiar de arma: se recoge pasando por encima de una que esté en el piso (se cambia sola; la vieja queda tirada).

## Armas

Desde el 2026-12-14 (pedido del dueño) quedan la espada y el arco de las de antes. Salen la lanza y la maza; la maza sigue solo en la mano del bruto. Entran las armas de fuego: tienen **balas contadas**, y al vaciarse se vuelve a la espada.

| Arma | Qué hace | Balas | Nota |
|---|---|---|---|
| Espada (inicial) | Corte en arco, corto y rápido | sin límite | Combo de 3 cortes si se toca A seguido |
| Arco | Flecha que cae un poco | sin límite | Pasa de superficie igual que el stickman |
| Pistola | Bala recta y rápida | 14 | Poca apertura; patea un poco |
| Escopeta | Abanico de 5 perdigones de corto alcance | 7 | Retroceso fuerte, empuja hacia atrás |
| Subfusil | Ráfaga mientras se mantiene A | 36 | Se abre más que la pistola |
| Bazuca | Cohete que sale lento y acelera; explota al tocar | 3 | Retroceso fuerte |
| Granadas | Se lanzan en arco, rebotan y explotan a 1,15 s | 4 | Rebotan en el piso, las plataformas y las torres |

- **Explosiones:** pegan a todas las sombras dentro del radio, más cerca del centro más fuerte, y las lanzan hacia afuera.
- **Hay fuego amigo:** cualquier héroe dentro del radio pierde una vida, también el que disparó (pedido del dueño: "si exploto algo cerca mío, me muero").
- **Lo que vuela choca:** las torres y los muros paran las balas. El cohete explota contra ellos y la granada rebota.
- **Lo que sueltan las sombras al caer** (20 %): pistola, arco, escopeta, subfusil, granadas y, más raro, la bazuca.

**Cómo se ven** (`apps/screen/scenes/trazo-fx.ts`):
- **Las armas son de verdad, vistas de costado.** La pistola tiene corredera con estrías, miras, guardamonte y empuñadura inclinada. El subfusil, cargador curvo y culata plegable. La escopeta, culata y corredera de madera. La bazuca, tubo con campanas, mira y empuñaduras. La granada es de fragmentación, con su palanca y su anilla.
- El metal tiene luz arriba y sombra abajo. El color del jugador va en las cachas, una franja o las bandas.
- **Las balas** son una punta clara con una estela del color del tirador. **El cohete** es de acero, con ojiva, aletas y una llama corta ámbar. Cada disparo suelta humo en la boca del arma, y la pistola, el subfusil y la escopeta tiran la vaina.
- **La explosión** no muestra ningún círculo de alcance:
  - bultos de fuego que se abren hacia arriba y pasan de ámbar a rojo y a humo oscuro;
  - un resplandor ámbar en el lugar, que no es un destello (D-054);
  - esquirlas, brasas que flotan, y una marca quemada en el piso que queda hasta la próxima partida.

**Salto:** desde el 2026-12-14 sube algo más (1020, unos 236 px; antes 950, unos 205).

## Enemigos (sombras)

- **Sombra:** stickman rojo con espada; camina hacia el héroe más cercano en su misma superficie (o hacia un borde que lleve a él).
- **Arquera:** se queda lejos y dispara (desde la oleada 3).
- **Bruto:** el doble de grande, con maza, 4 golpes para caer (cada 3 oleadas, como jefe).
- **Más duros arriba** (D-098, pedido del dueño, 2026-12-19): desde la oleada 7 (la fundición), sombras, arqueras, saltarinas y voladoras aguantan **2 golpes**. Sobre la cabeza llevan dos rayitas de vida, como las cuatro del bruto. El bruto sigue con 4. Se cambia en `CONFIG.toughFrom` y `CONFIG.toughHits`.
- Aparecen por los bordes de las superficies con una línea que se dibuja sola (se "trazan" en 0,5 s) para que se vean venir.
- **Saltarina** (desde la oleada 4, 2026-12-14): chica y rápida, con garras y sin arma. Se acerca caminando; cerca, se agacha un instante (se ve venir) y salta en arco **justo a donde está el héroe**. Si lo toca en el aire, le quita una vida. 150 puntos.
- **Voladora** (desde la oleada 7, 2026-12-14): con alas de murciélago y sin arma; no tiene gravedad ni pasa de superficie (siempre en la pared). Flota arriba y a un costado del héroe con un vaivén, se queda quieta temblando medio segundo y se lanza **en picada recta** hacia él. Se la baja con un golpe cuando baja o **apuntando arriba** con un arma de fuego. 200 puntos.
- Cuántas trae cada oleada: la cuenta total no cambió (3, 5, 7… 21). De la 4 en adelante, una de cada 5 es saltarina; de la 7 en adelante, una de cada 6 es voladora. La primera de cada oleada es siempre una sombra común.
- Al caer quedan **como muñecos de trapo**: se les apagan los músculos, salen despedidos hacia donde los empujó el golpe (girando), caen sobre el piso o la plataforma de abajo y se apagan titilando en 1,7 s. 20 % deja caer un arma. (Antes se desarmaban en líneas sueltas; eso queda solo si un cuerpo muere sin haberse dibujado nunca.)

## Biomas y cosas que estorban (2026-12-14, D-070)

Pedido del dueño: "cosas de biomas", "NPC diferentes" y "cosas en el mundo que estorben y haya que esquivar". La partida pasa por **tres lugares**, uno por tramo de oleadas. En el respiro antes del cambio, el cartel dice adónde se va y qué hay que esquivar.

| Oleadas | Lugar | Cómo se ve | Qué estorba | Sombra nueva |
|---|---|---|---|---|
| 1–3 | **Ciudad** | El escenario de siempre: tarde magenta, edificios con ventanas | **Escombros** que caen de arriba | — |
| 4–6 | **Bosque** | Noche verde, luna baja, pinos y árboles redondos, luciérnagas; las torres son columnas de piedra con musgo | **Troncos** que ruedan por el piso | Saltarina |
| 7–10 | **Fundición** | Cielo de óxido, la boca de un horno en el horizonte, chimeneas con humo, tanques y naves; las torres son de acero con refuerzos en cruz | **Chorros de fuego** que salen del piso | Voladora |

Las lucecitas de las plataformas y las marcas de agarre de las torres toman el color del lugar: magenta, verde y ámbar.

**Las cosas que estorban:**
- Salen **solo en la pared** y **solo durante las oleadas**. La primera a los 4 s de empezar la oleada; después, una cada 5,5 a 8,5 s, como mucho 2 a la vez.
- Salen **cerca de algún héroe** (si no, no importan).
- **Siempre avisan antes**, sin destellos (D-054):
  - el escombro: polvo que cae y una sombra con una marca clara en el piso donde va a caer (1 s);
  - el tronco: tres flechas ámbar en el borde por donde va a entrar (1 s);
  - el fuego: una rejilla en el piso que se calienta y suelta chispas (1,1 s).
- Les **quitan una vida a los héroes**. A las sombras no les hacen nada, igual que los peligros del montaje.

| Qué | Cómo se esquiva | Detalle |
|---|---|---|
| Escombro | Correrse de la sombra, o ponerse debajo de una repisa (lo para) | Cae con gravedad; se parte contra el piso, una repisa o el techo de una torre con polvo y pedazos |
| Tronco | Saltarlo | Rueda a 340 por el piso hacia el héroe. Si hay una torre en medio, sale pegado a la torre del lado del héroe. Se rompe contra un muro |
| Fuego | Correrse | Columna de 230 de alto durante 0,9 s. Si cae sobre una torre, sale del techo de la torre |

Al cambiar de lugar, lo que estorbaba en el anterior desaparece. Las manchas de tinta y las marcas quemadas también se borran: es otro lugar.

## Todos contra todos (modo VS, 2026-12-14, D-071)

Pedido del dueño: "Modo VS (jugadores contra jugadores)". Es el modo de la referencia, Stick Fight: rondas cortas, el último en pie gana.

- **Cómo se elige** (2026-12-14, pedido del dueño: "poder elegir bien el modo"):
  - En la pantalla, después de "¿Sobre qué montaje?" sale siempre **"¿Cómo juegan?"** con dos tarjetas grandes: **Juntos contra las sombras** (viene marcada) y **Todos contra todos**. Cada una lleva su dibujo, sus reglas en tres líneas y cuántos hacen falta (`apps/screen/modes/mode-cards.ts`).
  - Con uno solo, "Todos contra todos" se ve apagada y dice "Hace falta otro jugador". Elegirla no hace nada: la tarjeta tiembla.
  - Se maneja con la cruz y A (B vuelve), con flechas y Enter (Esc vuelve) o con el mouse.
  - **En el panel del operador:** dos botones bajo "Jugar TRAZO" (Juntos contra las sombras, Todos contra todos). El servidor guarda el modo por sala (`operator:trazoMode`). Con un solo celular, el panel avisa que hace falta otro y la partida es contra las sombras.
  - "Otra partida" repite el mismo modo.
- **Rondas:**
  - cada jugador tiene **una vida por ronda**;
  - gana la ronda **el último en pie**; si caen todos a la vez (una explosión), es **empate** y nadie suma;
  - la partida la gana **el primero en ganar 3 rondas**;
  - entre rondas hay 3,5 s de respiro con "GANA ANA" (en su color) o "EMPATE".
- **Cada ronda:**
  - todos vuelven a su lugar, lejos unos de otros (a 0,12 y 0,88 del ancho; con 4, también a 0,36 y 0,64);
  - todos vuelven con la espada y con 1 s en el que nadie recibe golpes;
  - el lugar rota: ciudad, bosque, fundición, ciudad…, cada uno con lo suyo que estorba.
- **No hay sombras.** Las armas **caen del cielo**: la primera a 1,5 s; después, una cada 4,5 a 7 s, con como mucho 3 tiradas a la vez. Salen las mismas armas que soltaban las sombras, con los mismos pesos.
- **Daño entre jugadores:** la espada, las balas, las flechas y las explosiones tumban a los otros. Lo que uno dispara nunca le pega a él mismo, menos la explosión: la granada o el cohete propio también lo tumban.
- **Puntos:** 100 por cada jugador tumbado. El que tumba a alguien suma aunque después caiga.
- **En pantalla:**
  - arriba a la izquierda, rombos de rondas ganadas (llenos) sobre las que hacen falta (vacíos);
  - arriba a la derecha, "RONDA n";
  - al final, "¡GANA …!" y la tabla por rondas y derribos.
- **Panel del operador:** dice "TRAZO · todos contra todos", "Ronda n" y, al final, quién ganó.
- **Tabla de la noche:** solo el ganador cuenta como partida ganada.

## Lo pintado se rompe (2026-12-14, D-076)

El dueño pidió que las armas deformen el entorno, "no todo, algo lógico".

- **Qué se rompe:** solo lo que pinta el juego, es decir, las repisas inventadas de la pared y las de las caras de la caja (`painted` en `Ledge`). Lo real del montaje nunca se rompe, porque son cosas de verdad, igual que en ORUGA.
- **Cómo se rompe:** la explosión de la bazuca o de la granada abre en la repisa un hueco del ancho de la explosión. Si un pedazo queda de menos de 40 (`BREAK.minPiece`), se cae entero. Caen pedazos blancos y suena el silbido de algo que cae.
- **El que está encima** cae por el hueco.
- **Vuelve a armarse** al empezar la oleada o la ronda siguiente.
- **Todavía no:** las torres no se rompen y las balas no dejan marcas en los muros. Al rehacer la superficie se borran las quemaduras de las explosiones anteriores.

## Partida

- Oleadas: la 1 trae 3 sombras; cada oleada trae 2 más (con tope de 10 a la vez en pared y caja). Entre oleadas, 4 s de respiro con el número de la siguiente.
- Cada héroe tiene **3 vidas** y cada vida aguanta **2 golpes** (pedido del dueño, 2026-12-15). El primero lo deja herido: sale empujado y parpadea 0,8 s sin que le peguen. El segundo le quita la vida; tras caer, vuelve a los 3 s en la pared con 1,5 s de invulnerabilidad (parpadea) y otra vez con 2 golpes. Vale igual en VS: hay que pegarle 2 veces al otro, y el punto es para quien lo tumba.
- **Gana el equipo** si sobrevive la oleada 10. **Pierde** si caen todos los héroes sin vidas.
- Puntos por héroe: 100 por sombra, 150 por arquera, 500 por bruto. Al final se muestra la tabla (y en Modo Fiesta suma a la tabla de la noche).

## Estilo visual

- **Escenario pintado** (D-022, 2026-12-04): en la pared, cielo oscuro de tarde, un foco grande hecho de puntos de LED, textura de LED con tramado y una ciudad en silueta en dos capas con ventanas ámbar y neblina; viñeta en los bordes y un barrido raster muy tenue. Las caras de las cajas son bloques oscuros lisos con contorno de luz. Todo en `apps/screen/scenes/trazo-look.ts`.
- Plataformas: losas sólidas con borde de luz arriba (donde se pisa) y lucecitas en el canto. Piso: línea firme con resplandor.
- **Tinta:** cada golpe salpica gotas del color de quien lo recibe (ámbar las sombras, el color de la mesa los héroes); al tocar piso o plataforma quedan pegadas como manchas, a veces chorreando por el borde. Se limpian al empezar otra partida.
- Luz del color de cada héroe a su alrededor; temblor de cámara al caer alguien (más fuerte con el bruto).
- Héroes: trazo grueso del color de su mesa (rojo, verde, azul… según el celular) con brillo suave, cabeza rellena, extremos redondos. Enemigos: rojo intenso con núcleo blanco.
- Parado se ve **de frente**, como en Stick Fight: piernas abiertas en "A", el arma adelante y el brazo libre colgando del otro lado. Al empezar a caminar las piernas se juntan en el paso.
- Animación procedimental: ciclo de caminar con piernas y brazos por seno, inclinación al correr, agachado al caer, estiramiento corto al saltar. Nada de sprites.
- **Muñeco de trapo activo** (2026-12-04, pedido del dueño: que se muevan como en Stick Fight): esa animación es solo la postura que "quiere" el cuerpo. Un esqueleto de 11 articulaciones (`apps/screen/scenes/trazo-rig.ts`) la persigue con músculos: cada articulación tiene inercia y gravedad, los huesos guardan su largo y la cadera va clavada a la posición real. Torso y pies firmes (se lee de lejos y los pies pisan), brazos sueltos. Así al frenar el cuerpo se balancea, al correr las manos quedan atrás, al caer la cabeza y los brazos amortiguan, al girar los brazos cruzan y un golpe sacude al que lo recibe (cabeza y brazos para atrás) hasta que se recupera. Mientras golpea, el brazo del arma se pone firme para que el golpe se lea; el arma sigue al antebrazo de verdad.
- Todo eso es solo dibujo en la pantalla: no cambia posiciones ni golpes (el servidor manda) ni agrega latencia. Se mueve una vez por cuadro aunque el cuerpo se vea en dos superficies.
- Armas dibujadas con trazo; cada golpe deja un arco de luz que se desvanece en 0,2 s.
- Chispas al pegar, temblor corto de la superficie al caer un bruto.
- Nada pixelado: todo se dibuja a la resolución real de cada superficie.

## Reglas técnicas

- **El servidor manda** (D-002): la lógica (`packages/games/trazo/`) corre en el servidor a 60 Hz, pura y determinista; la pantalla solo dibuja e interpola. Los celulares mandan intenciones.
- El servidor arma las superficies con la calibración del lugar (pared + caras) al empezar la partida. Si la calibración cambia en medio de la partida, la partida sigue con las superficies de antes.
- La pantalla dibuja **un lienzo por superficie** (Canvas 2D) deformado con su homografía, igual que la pared. Mientras se juega TRAZO el escenario normal se esconde (D-021).
- Tamaño de cada superficie en el juego: su ancho y alto medidos en la imagen del proyector (a 1920×1080). Así el stickman mide lo mismo en todas.

## Cómo se prueba

- Lógica: superficies a partir de la calibración, bordes compartidos, pasos de una superficie a otra (el punto en la imagen no salta), salto, golpes, armas, oleadas, fin de partida.
- e2e: empezar TRAZO con el teclado, moverse, que aparezcan sombras; con una caja calibrada (dos caras), caminar de la pared a una cara.
- Con proyector (pendiente del usuario): una caja frente a una pared, calibrar pared + 2 o 3 caras y caminar por todas.

## Pendiente para después

- Música.
- Más armas (hacha, bumerán). ~~Enemigos voladores~~: está la voladora (2026-12-14), pero todavía no cruza entre superficies por el aire.
- Que las cosas que estorban también salgan en las caras de la caja.
- ~~Plataformas propias por lugar (dibujarlas en la calibración).~~ Hecho con los objetos reales (D-029).
- Papeles peligro (quita vida) y rebote (impulsa hacia arriba).

## Cómo quedó (2026-12-04)

- Lógica en `packages/games/trazo/` (`geometry.ts`: superficies desde la calibración; `logic.ts`: física, pasos entre superficies, combate, oleadas). Pura y determinista, con 18 pruebas.
- Servidor: `server/rooms/trazo.ts`. Se empieza desde el catálogo de la consola (TRAZO, segundo juego) o desde el panel del operador ("Jugar TRAZO"). No entra al torneo (el torneo es de Estela).
- Pantalla: `apps/screen/scenes/trazo.ts`, un lienzo 2D por superficie deformado con `matrix3d`; los destellos de paso van en una capa sin deformar.
- Tamaño: la unidad del juego es 1,3 píxeles de una imagen de 1920×1080 (`UNIT`), así el stickman mide algo más de un décimo del alto de la pared.
- Las sombras son **ámbar y huecas, con cuernos** (no rojas): el rojo es el color de la primera mesa, y así se distinguen por forma y por color.
- Vidas: 3, y +1 cada 3 oleadas superadas (máximo 5). Con una caja que llega más abajo que la pared (lo normal: está delante, en el piso), al salir de la caja por un costado se vuelve al piso de la pared.
- Cuando un stickman está en una cara cerca del borde, también se dibuja en la superficie de al lado, para que no se corte al cruzar. Lo que camina por la pared detrás de la caja queda tapado por la caja.
- Tabla de la noche: cada sombra cuenta 1 punto (como un punto de Estela) y ganar las 10 oleadas cuenta como partida ganada.
- Sonidos (2026-12-04), sintetizados en la pantalla: un corte distinto por arma (espada, lanza, arco, maza), golpe, sombra que se desarma (más grande si es un bruto), héroe que cae y vuelve, paso de superficie, arma recogida, vida extra, oleada, victoria y derrota. Si caen muchas sombras juntas suenan dos, no todas. La M los apaga.
- Pendiente: probar con proyector sobre una caja real.
- Guía de arte: `docs/juegos/TRAZO-arte.md` (maquetas para elegir estilo, fase 1 de D-023).
