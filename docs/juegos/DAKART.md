# DAKART — diseño del juego (beta)

**Línea:** RASTER PLAY · **Jugadores:** 1 contra 7 rivales · **Partida:** una carrera dura de minuto y medio a dos minutos y medio · **Estado:** beta desde el 2026-12-25, como juego invitado.

## Nombre y logo

Se llamó DERRAPE y, por unas horas, DAKAT. **DAKART** es idea del dueño: da-kart (D-134). Por eso el logo lleva DA en claro y KART en arcilla. Las carpetas y los nombres internos siguen siendo `derrape`. El logo son tres trazos: tres dunas que juntas forman un zorro del desierto, con letras dibujadas a mano y sin fuente. Vive en `apps/screen/invitados/derrape/logo.ts`, y las copias para afiches, web o video están en `docs/marca/dakart/` (sobre oscuro, sobre claro, a una tinta, solo el zorro e icono). Colores: claro `#f3ead9`, arcilla `#e4572e`, sol `#f5a623`, noche `#1a1210`.

## En una frase
Rally en nueve lugares que se quieren caer encima: física de verdad, carros de rally y carros armados, y una pista donde casi todo se puede derrumbar.

De la carrera de Ready Player One se toma solo la sensación (frenética, casi al azar). De los carros reales, las proporciones y los detalles. No hay marcas, logos ni personajes de nadie: los nombres y los patrocinadores son inventados.

## Hacia dónde va (visión del dueño, 2026-12-25)
Un tipo de Dakar que corra en computadores sin muchos recursos. No solo rally: también dinámicas en equipo o individuales como en Big Walk, carreras, y una parte de cartografía en la que se descubre el entorno y el camino a la meta por etapas. En partida libre, historia o multijugador. Carros y mundo con estética propia, nada genérico; mapas enormes si hace falta. Gráficos medios y altos buenos de verdad, a 30 cuadros por segundo como mínimo en su equipo (Intel HD 4600).

| Paso | Qué es | Estado |
|---|---|---|
| 1 | **Travesía:** mundo de 8 × 8 km, cinco hitos, brújula y carta con relieve | Hecho. En el menú está dentro de Solo |
| 2 | Carros de travesía con estética propia. Propuesta: pintura geométrica de chiva | Por aprobar |
| 3 | Historia por etapas, y más mundos | Tres etapas abiertas: la original, Nevado y La Gran Duna. Falta la historia |
| 4 | Varios jugadores y equipos. Propuesta: alguien con el celular hace de copiloto y es el único que ve la carta | Por aprobar |

## Los menús (D-157, D-186)

- **Regla:** cada pantalla tiene una sola opción grande en ámbar, la que lleva a correr; lo demás va agrupado y más chico. Al lado se ve el lugar que se va a correr; el carro, solo cuando se está escogiendo. Código: `menu.ts`.
- **Multijugador:** En línea (crear sala, entrar con código) aparte de Sin internet (en este dispositivo, en este wifi).
- **Portada:** dos modos grandes, Solo y MULTIJUGADOR (antes "Con amigos"); debajo, En vivo, Garaje y Ajustes.
- **Solo:** Rally, Travesía, Carrera libre, Contrarreloj y Clásico.
- **Garaje:** el único lugar donde se cambian nombre, país, color y puesta a punto. Se abre también desde el rally, las salas y los eventos, y vuelve a donde se abrió. El carro se puede cambiar además en cada modo.
- **Letreros** (D-167): placa crema que informa, ámbar que avisa y arcilla que manda parar. Curvas numeradas como las notas del copiloto, avisos 60 metros antes y mojones de kilómetro. Código: `signs.ts`.
- **Cuenta de RASTER** (D-166): se abre desde el Garaje. Guarda carros, estrellas, marcas, puesta a punto y el rally en curso para seguir en otro equipo. Sin cuenta o sin internet todo queda en este equipo. Código: `account.ts` (pantalla) y `save.ts` (cómo se junta).
- **Ajustes:** tres fichas, Controles, Gráficos y Sonido. Los efectos van en su propia pantalla y solo salen los que trae la calidad escogida.
- Cada opción explica abajo lo que hace, y al volver el cursor queda donde estaba.

## La escuela de manejo (D-168)

Está en el menú principal y tiene hasta doce pasos en el salar de la Travesía, sin rivales. Cada paso dice qué botón es en lo que se tiene en la mano y se cumple al hacerlo. Los cambios solo salen si van a mano; con el celular se quitan cámara, mirar atrás y carta. Al final ofrece el rally o la Travesía. No guarda marcas ni cuenta para el rally. El código está en `lesson.ts`.

## El rally
**Desde el 2027-01-02 hay dos (D-210):** el *Rally 2026*, que es el de siempre, y el *Rally 2027*, diez etapas por lugares reales de Arabia, con otra historia ([DAKART-RALLY-2027.md](DAKART-RALLY-2027.md)). Cada uno guarda su partida. Lo que sigue es del de 2026; las reglas sirven para los dos.

Es la historia principal desde el 2026-12-26 (D-153): catorce etapas, todas listas desde D-158: salinas, páramo, desierto, cañones, un salar inundado, selva, altiplano, un volcán, cerros pintados, glaciar, bosque de otoño, fiordos, una noche con aurora y la última playa. Reglas, papeles de los rivales y todos los textos en [DAKART-RALLY.md](DAKART-RALLY.md).

- **Pueblos** (`town.ts`): la ruta pasa por la calle principal. San Brandón tiene luz y gente; Oficina Muda está vacía.
- **Lava:** calienta las llantas y el centro del carro. Hay que salirse a enfriar: si no, las llantas se pinchan y el motor se va dañando.
- **Clima:** la historia puede traer lluvia, nieve, polvo, ceniza o niebla a mitad de etapa, y dejar un tramo sin brújula ni carta.
- **Campamento:** taller, carrera extra, conversaciones y tabla general. La etapa que sigue se arma en otro hilo mientras se está ahí.

## La Travesía
De la costa al páramo sin camino marcado. El paisaje sale de tierras colombianas: salinas rosadas y dunas con cerros solitarios (La Guajira), laberinto de tierra roja a franjas (Tatacoa) y páramo con frailejones.

- **Hitos:** cinco torres rojas y blancas, en orden. La que sigue suelta humo rojo. Se marca al llegar a 45 m.
- **Brújula:** da el rumbo y la distancia al hito, como un libro de ruta. No dice por dónde se llega.
- **Carta:** trae toda la tierra desde el comienzo, con montañas, agua, curvas de nivel y cumbres con su altura. No marca ninguna ruta: el único trazo es el que deja el jugador, y cada hito aparece cuando toca. Se abre con T o con la cruceta arriba, y la carrera no se detiene.
- **Rutas:** hay tres distintas entre los mismos hitos, de 11,5 a 13 km. Los rivales se las reparten; el puesto se cuenta por avance entre hitos, así que es parejo. Algunas llegan a un hito y se devuelven por donde vinieron: ahí el rival cuenta el tramo de regreso; si no, se queda dando vueltas.
- **Rivales:** de cero a siete. En la carta solo salen si están a menos de 900 m; más lejos se ve su polvareda.
- **Taller en los hitos:** en un hito ya marcado, a menos de 75 m, se mantiene F, el clic del ratón o X en el mando durante 10 segundos y el carro queda reparado y con el tanque lleno. El botón también frena. Acelerar no lo corta; soltarlo hace retroceder la cuenta. Mientras tanto nadie puede chocar ni dañar ese carro. Se ve el gato, las ruedas que salen, las chispas y la lata que se endereza, con la cámara dando la vuelta. Los rivales muy golpeados también paran. Un anillo verde en el piso marca hasta dónde llega el taller; uno rojo marca el hito que falta.
- **Reparar en plena ruta (solo en el rally):** lejos de un hito, con el carro golpeado, parado y dos repuestos o más, el mismo botón lo arregla en 10 segundos. Gasta 2 repuestos y no llena el tanque.
- **Gasolina:** el tanque alcanza para unos 14 minutos a fondo, así que solo se acaba si alguien se demora muchísimo. Vacío, el carro sigue, pero a unos 30 km/h y sin nitro.
- **Volver** (R o Select) deja el carro en el último piso firme que pisó, no en el camino.
- Un piloto automático que conoce el camino tarda unos 5 minutos y 45 segundos. A quien no lo conoce le tomará más.

### La salida
Como en un rally del desierto: todos en una sola fila, uno al lado del otro y mirando al mismo lado, sobre un terreno aplanado para eso. Detrás de cada carro está la carpa de su equipo con la bandera de su país arriba. El jugador escoge el suyo en Garaje, "País"; hay 21. La cámara recorre la fila antes de salir y se salta con Espacio o B. Con amigos, cada quien sale frente a su carpa.

### La meta
El arco inflable se cruza a fondo y ahí se detiene el reloj. Siguen 130 metros para ir frenando, con letreros de 100 y 50, y el control con el PARE. Quien juega lleva el timón y puede frenar antes; el carro le ayuda a no pasarse. La meta cuenta al pasar la línea del arco, no al acercarse. Detrás del control está el campamento: una calle con la carpa de cada equipo a lado y lado, los camiones de asistencia de pared, comedor, gasolina, torres de luz y el podio al fondo, con los tres primeros. Se inspira en los campamentos de los rallies del desierto. Cada rival para en el control y sigue despacio por la calle hasta su carpa. El piso se empareja desde el arco, buscando el rumbo y la pendiente que menos cambian el terreno: la bajada de La Gran Duna quedó como estaba (D-137).

### Carro varado (D-183)
Corriendo solo en la Travesía y en el rally, y con amigos en cualquier mapa, dañarse del todo ya no saca de la carrera de una vez: el carro queda varado y puede llegar ayuda.

- **Corriendo solo:** ayuda un rival que venga detrás, a menos de 380 m, si no está peleado con quien juega. Si no hay ninguno, llega un camión de asistencia en unos 35 segundos. Son 8 segundos de trabajo.
- **Con amigos:** quien quiera ayudar para a menos de 14 m y se queda quieto 8 segundos. No hay que apretar nada. Si nadie viene, llega el camión.
- **Cómo queda:** a poco más de media vida y con los daños a la mitad. No queda como nuevo.
- **Una sola vez por carrera** el camión; si alguien ayudó antes de que llegara, queda para otra. La segunda vez solo puede ayudar un amigo, y se espera hasta 90 segundos; si no hay quien, queda fuera.
- **Quien ayuda no pierde:** se le descuenta el tiempo que estuvo parado, hasta 20 segundos, más 6. Una vez por pareja, para que no sirva de trampa.

### Penalizaciones por chocar (D-182)
Corriendo solo en la Travesía y en el rally, y con amigos en cualquier mapa, chocar a otro por culpa propia suma tiempo. No se aplica corriendo solo en las pistas cerradas, en la escuela ni en la demostración.

- **Cuánto:** por detrás o de frente, 5, 10 o 20 segundos según el golpe; de lado, 5 o 10. Sale el motivo en pantalla y el total debajo del reloj.
- **De quién es la culpa:** de quien venía más rápido hacia el otro. De lado, de quien se le echó encima.
- **No se castiga:** un roce, los primeros 6 segundos, un golpe de frente repartido, un choque en el aire, uno en cadena, ni a quien le frenaron o se le atravesaron. Tampoco con tormenta espesa. En la duda, nadie paga.
- **Con amigos** decide la sala, y solo si los dos computadores señalan a la misma persona; cobra el menor de los dos castigos.
- El puesto y la tabla del rally usan el tiempo ya con castigos y descuentos.

### Quedar fuera
Antes van por el carro (D-188): sobrevuela el helicóptero de rescate, llegan una camioneta y un planchón, y se lo llevan amarrado. Dura unos 12 segundos, se salta con cualquier botón y la carrera sigue corriendo mientras tanto. Si el carro cayó lejos de la vía, no va nadie. Código: `recovery.ts`.

**Con amigos lo ven todos (D-196).** Quien pase por ahí ve el helicóptero, la camioneta y el planchón llevándose el carro, y a los 30 segundos ya no queda nada en la vía. Desde que salen a recogerlo, ese carro no estorba a nadie. También sale en la repetición. Quien entra a mirar tarde ya no lo ve. La cámara de quien quedó fuera busca un ángulo sin árboles por delante.

Quien queda fuera aparece en su carpa del campamento de la meta, con el carro como quedó. En las pistas cerradas aparece en el garaje, con su carpa. La carrera sigue de verdad y el menú dice cuántos faltan. Puede escoger "Ver transmisión", "Otra vez" o "Salir al menú"; con amigos, "Ver transmisión" o "Ir a la sala". Viendo la transmisión, los lados cambian de carro, A o Enter la cámara, arriba le devuelve el mando al director, y B o Escape vuelve a la carpa. Cuando ya no corre nadie, vuelve sola a la carpa y dice quién ganó (D-138).

### Las tres etapas

| Etapa | De dónde sale | Qué tiene |
|---|---|---|
| **Travesía** | Inventada, con La Guajira, la Tatacoa y el páramo en mente | Del mar al páramo |
| **Nevado** | Relieve real de la Sierra Nevada del Cocuy | Nieve, lagunas congeladas, paredes de roca y frailejones en la parte baja. En nieve y hielo el carro agarra menos |
| **La Gran Duna** | Relieve real de Iquique, por donde pasó el Dakar varios años | Desierto alto, salares y médanos. Termina bajando más de 400 metros de arena hasta el mar |

Las alturas reales son datos públicos (SRTM, de la NASA y el USGS) por [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/). La forma es fiel, pero cada zona se acomodó a los 8 × 8 km del juego, y los detalles pequeños, las rutas y los nombres de los hitos son propios (D-133).

- **Hitos de campaña:** siempre los mismos.
- **Hitos al azar:** cambian en cada carrera. "Otra vez" repite los mismos y "Otros hitos" sortea de nuevo. Con amigos todos reciben los mismos.
- **Mejor tiempo:** se guarda uno por etapa.

Se aprendió de Dakar Desert Rally y Big Walk (rumbo, puntos que se validan al llegar, orientarse por el paisaje) y de Rally Vendetta (luz baja y cálida, sombras largas, lectura clara). No se copió ningún mapa, nombre ni modelo.

## La transmisión
La carrera se puede ver como un programa de televisión en vivo, en las etapas abiertas y en las carreras (D-136).

- **Verla:** cruceta abajo en el mando o B en el teclado. La primera vez abre una pantallita en la esquina, para mirarla manejando; la segunda, toda la pantalla; la tercera la quita. El carro propio sigue siendo de quien juega: si no lo maneja, se queda quieto y los narradores lo comentan.
- **Al abrir la primera vez** puede decir "Sintonizando" un momento: el juego sigue mientras se prepara la imagen (D-173).
- **Cámaras:** helicóptero que se ve y se oye en el cielo, camarógrafos en la ruta, a ras de piso, grúa, dron, carro escolta, a bordo y la cabina.
- **Quién decide:** un director automático. Muestra más a quien va adelante, pero también las peleas, los golpes y a quien lleva rato sin salir. Si alguien se estrella, corta para allá. A pantalla completa, Y o C fija la cámara, y la cruceta a los lados o X cambia de carro.
- **Cabina:** sale al abrir y, cada minuto más o menos, cuando la carrera está tranquila. Chucho suelta algo, Marisol le contesta y se vuelve a la ruta. Si alguien se estrella, la cámara se va para allá.
- **Con algo al lado (D-192):** a pantalla completa, cada visita a la cabina rota entre la carrera en vivo en un recuadro, la tabla en grande, una foto del lugar y la carta con todos los carros. Se habla de lo que se muestra. Cuando narran los puestos en plena carrera, la lista de la esquina crece.
- **Personajes** (D-143): dos familias, nada realistas. "Una seña" es gente de caricatura: Chucho con sombrero vueltiao y bigotazo, Marisol con pelo enorme y gafas amarillas. "Cabeza de señal" son aparatos: Chucho televisor, Marisol pantalla redonda, y el camarógrafo es un trípode con una cámara por cabeza. En cada carrera se sortea la familia de cada quien, así que se mezclan; los camarógrafos cambian de un hito a otro. En una sala todos ven a los mismos. Abren la boca al hablar y parpadean.
- **Narradores:** Chucho Ibáñez relata y Marisol Duarte comenta; son inventados. Dicen lo que está pasando de verdad y no repiten una frase hasta haber usado todas las parecidas. Siempre en letras y con voz, los dos (`narrador.mp3` y `envivo.mp3`, 790 frases hechas con ElevenLabs), sin internet. Conversan: a cada frase de Chucho le sigue la respuesta de Marisol (D-177). De fondo va una música de estudio muy baja (`fondo.mp3`), que se quita en Ajustes, Sonido; los motores quedan detrás de las voces. A cada quien le dicen por su nombre, si es uno de los 169 grabados; si no, por su país. Reglas y guion en `DAKART-VOCES.md`. Se apaga en Ajustes, Sonido.

### Cuando nadie toca nada (D-189)
A los 28 segundos en la portada sale una transmisión completa sobre una carrera que maneja la máquina: presentación, cabina y dos minutos y medio de carrera con narradores, música y motores. Rota entre las tres tierras abiertas. Cualquier botón o toque vuelve al menú.

### Ver una carrera de otro
"En vivo", en la portada, muestra las carreras que se están corriendo en ese momento (D-139): salas de amigos y carreras contra la máquina.

- **Entrar:** por la lista, con el código o con el "Enlace para ver" de la sala. Se puede llegar con la carrera andando. Hasta 30 personas por carrera.
- **Dejar ver las mías:** no, en esta red (así viene) o por internet. Los demás ven el apodo.
- **Quien mira no toca nada:** la sala ignora cualquier orden suya.
- **Calidad:** en automática usa una más que para jugar, hasta Alta, y la baja sola si el equipo no alcanza.

- **Al terminar la carrera** no se apaga: quien la estaba viendo la sigue viendo en grande, y al salir encuentra su resultado.
- **Transición del logo:** solo al pasar de la cabina a la carrera o al revés.

## Árboles y set de la transmisión

Los árboles son de acá (D-152). Bosque: pino pátula, ceiba, yarumo y guayacán. Selva: palma de cera, ceiba, yarumo y guayacán. Costa: cocotero. Nieve: pino con nieve en las ramas. Nevado: frailejón en el páramo. Los choques no cambiaron: cada uno pega como el que reemplaza.

El set de los presentadores tiene mesa curva, pared de pantallas con las dunas del logo y la ruta, tabla y perfil de la etapa a los lados, trofeo, llantas y techo de velas. Tiene luz propia, baja y con el color un poco lavado para que en cámara no se queme, y se ve también desde el campamento.

## Eventos

Una carrera con nombre y hora (D-151). La crea un moderador en la página, en Comunidad, Eventos. Corren hasta 20 y miran hasta 30.

- **En el juego:** "Eventos", dentro de En vivo, muestra los programados con la hora de cada quien. La sala abre media hora antes, para correr o solo mirar.
- **Nadie la manda.** El mapa y la dificultad son los del evento y sale sola a la hora. Los carros se cargan 25 segundos antes; si a alguien le falta cargar, se le espera hasta un minuto en total.
- **La previa** (`preshow.ts`): hasta la salida, la transmisión da vueltas con cuenta regresiva: la tierra, la cabina, quién apoya, los equipos que ya llegaron y la carta. Es la misma ruta que se va a correr.
- **Lo que dicen:** las frases grabadas de Chucho, y en letras lo del evento: nombre, hora, el texto que escribió el moderador y cuántos equipos hay.
- **Al terminar,** la sala queda como una cualquiera y pueden repetir. Si en diez minutos no corrió nadie, se cierra. Una carrera dura máximo 45 minutos.
- Solo en las tres tierras abiertas. Necesita internet y el servidor de salas publicado; sin eso, el botón no aparece.

## Presentación de la etapa

Antes de la largada, en las tierras abiertas y corriendo sin amigos. Se graba en vivo dentro del juego; lo único hecho de antemano es la animación del logo. Código en `opening.ts`.

0. **Publicidad (D-192):** la cortinilla de Mamut Herd, una vez por sesión, y un anuncio de 6 segundos que va rotando entre sus productos. En el rally no hay. Código en `ads.ts`.
1. **Logo:** la animación del dueño (`intro.mp4`, 6 segundos con sonido). También sale al abrir el juego, antes del menú (D-187). Como el navegador no deja sonar nada hasta el primer toque, primero sale el logo quieto con "Toca para empezar".
2. **La tierra:** tres vuelos de dron por la ruta, con el nombre del lugar y la bienvenida de Chucho.
3. **La cabina:** los presentadores cuentan la etapa, y al lado va la lista de equipos con bandera y carro.
4. **Los equipos:** hasta tres tomas de los carros con sus pilotos frente a la carpa. Quien juega sale de último.
5. **La carta:** la ruta principal y las otras rutas conocidas se van trazando, con los hitos y los kilómetros.

- **Saltar:** B pasa a la escena que sigue y Start (o Enter) va directo a la largada. En el rally no se puede saltar la primera vez que se llega a cada etapa: ahí Start y Escape pausan.
- "Otra vez" no la repite. Se apaga en Ajustes, Gráficos, "Presentación de la etapa".

## Pantalla de carga

Fotos de la tierra que se va a correr, tomadas dentro del juego, que pasan una a una con fundido y un acercamiento lento. Cuatro por tierra abierta, tres por etapa del rally y dos por circuito, con el logo, el nombre y un consejo. Código en `loading.ts`. Si cambia el aspecto de un mapa, hay que volver a tomarlas.

## La cámara de fotos (D-170)

O, los dos sticks a la vez, o clic en la camarita. Congela la carrera; con Enter o A se toma la foto. C o X cambia el tono, T o Y quita la placa, Escape o B vuelve. Con amigos y en pantalla dividida la foto es instantánea. Se guarda en Descargas como `dakart-fecha-hora.png`. Código en `photo.ts`.

## La repetición (D-194)

Al terminar una carrera, el resultado trae **"Ver repetición"**. La carrera se vuelve a correr entera, con los mismos golpes, el mismo polvo y los mismos ruidos, y se mira con otras cámaras.

- **Los momentos se marcan solos** en la línea de tiempo: salida, saltos, derrapes largos, derribos, choques fuertes, adelantos, explosiones y meta. Abre por el mejor, y se salta de uno a otro.
- **Aviso al arrancar** (Paso 307): en el rally y la travesía, del segundo 1 al 10, un letrero bajo el reloj dice qué tecla abre la transmisión. Se quita al abrirla.
- **Cámaras:** automática (las de la transmisión, que cortan solas), la del piloto, o una fija: helicóptero, dron, carro escolta, ruta, a ras de piso, grúa y a bordo. "Otros cortes" cambia las que escogió la automática. Se puede seguir a cualquier carro.
- **Velocidad:** normal, lenta, muy lenta o doble.
- **Guardar video:** el trozo marcado, de 1 a 60 segundos, sale como MP4 de 1920 × 1080 (o 1080 × 1920 si es vertical) a 30 cuadros, con el sonido de la carrera, con o sin música, y el logo en la esquina. Queda en Descargas. Sale igual de fluido en un equipo lento: solo se demora más.
- En vertical, los lados que no van a salir se ven oscuros, y el lente se abre para que el carro quepa.
- **Con amigos (D-195)** sale en la sala, apenas termina la carrera de cada quien, y llega hasta ahí. Cada equipo guarda la suya: el carro propio se ve exacto, y los de los demás, como se vieron en esa pantalla. Si dan otra salida, la repetición se cierra sola, y si se guardaba un video, se corta.
- No hay repetición de la escuela, de la pantalla dividida ni de una carrera que solo se miró. En la app de Android se puede ver, pero no guardar.

| | Teclado | Control |
|---|---|---|
| Momento anterior y siguiente | Q y E | LB y RB |
| Reproducir o pausar | Espacio | A |
| Adelantar y devolver | Flechas a los lados | Izquierda y derecha |
| Velocidad | X | Arriba |
| Cámara, carro y otros cortes | C, V y T | X y Y (otros cortes no) |
| Dónde empieza y dónde termina el trozo | I y O | LT y RT |
| Forma y música | F y N | Abajo y Select |
| Guardar video | Enter | Start |
| Volver | Esc | B |

## En este equipo: de dos a cuatro

En MULTIJUGADOR, "En este equipo" (D-147, D-169). Cada quien aprieta A en su control (Cruz en PlayStation) o Enter en el teclado, y queda en su parte. El jugador 1 vuelve a apretar para empezar; con cuatro arranca solo. De a dos, en el menú van uno al lado del otro y manejando uno arriba y otro abajo. De a tres y de a cuatro, un cuadro cada uno. El jugador 1 escoge el mapa y da la salida. No necesita internet.

## Con amigos

Hasta veinte, cada quien en su computador, en cualquiera de los mapas (D-130, D-146). Si alguien entra con una versión anterior a la 1.0.4, la sala admite ocho.

- **Entrar:** quien crea la sala manda el enlace o las cinco letras del código. El amigo abre el enlace en el navegador; no necesita instalar nada. En la misma red, las salas abiertas salen solas en el menú.
- **Red local y VPN:** la sala vive en el computador de quien la crea. El renglón "Copiar enlace" cambia entre las direcciones del equipo (wifi, Radmin, Tailscale, ZeroTier).
- **Por internet:** necesita `apps/sala` publicado en Cloudflare. Mientras no lo esté, el botón no aparece.
- **En la sala** se ve quién está, quién manda y quién eres tú, con aviso cuando alguien entra o sale. La última carrera va aparte, en un renglón.
- **Manda quien la creó:** escoge mapa y dificultad, da la salida y puede **expulsar** (se confirma apretando dos veces). El expulsado no vuelve a entrar a esa sala. Si quien manda se va, manda otro.
- **Rivales de la máquina** (D-176): de cero a siete. Los lleva el computador de quien manda. Si se va, los que iban corriendo se quedan por el camino. Si la sala se llena, le dejan el puesto a la gente.
- **El rally con amigos** (D-176): las catorce etapas en orden, desde la que se escoja, con tabla acumulada.
  - **El carro y los repuestos pasan de una etapa a otra** (D-203), como en el rally de uno. Se empieza con 3 repuestos. Ganar una etapa da 2 y cualquier otro puesto da 3. Quien no llega recibe 3 y el carro vuelve remolcado, con parte del daño arreglado.
  - **Taller,** en la sala entre etapas: cada arreglo gasta un repuesto. Cambiar de carro no borra los golpes del otro. Los rivales de la máquina salen enteros.
  - **Presentación:** la tierra y la ruta, con sus voces, unos 15 segundos antes de cada etapa. Se ve una vez, se puede saltar y se apaga en Ajustes. Quien la salta espera a los demás. En pantalla dividida no sale.
  - Quien no llega suma el tiempo del último más cinco minutos. Si no llega nadie, la etapa se repite.
  - Quien entra a mitad arranca con el tiempo del último de la tabla.
  - Se oyen Chucho, Marisol y Berta. No se nombra a los rivales que no corren, y no salen los carros varados del guion. Entre amigos sí se pueden ayudar (D-183).
  - No toca el rally guardado de nadie.
- **Una sala publicada antes de esto** no muestra expulsar, rivales, rally, ayuda ni penalizaciones: el juego solo ofrece lo que la sala sabe hacer.
- **En carrera:** nombre y distancia sobre cada carro, y los amigos siempre a la vista en la carta de la Travesía. La pausa no detiene la carrera.
- **Si se cae la conexión** el juego intenta volver durante 20 segundos. Mientras tanto ese carro frena y no estorba.

### Los puestos (D-193)

En la sala, el renglón "Tu puesto". Quien no toca nada es piloto.

- **Copiloto:** va en el carro de un piloto y ve lo mismo que él. Uno por piloto.
  - Le canta cinco señas: izquierda, derecha, dale, frena y ojo. Al piloto le salen en grande y suenan; las de los lados suenan de ese lado.
  - En la carta grande le marca un punto. Al piloto le aparece un banderín en su carta y en la brújula, y se borra al llegar.
  - Con la voz prendida, los dos se oyen de lleno. Los demás lo oyen donde va el carro.
  - Si el piloto queda fuera, llega o se va, sigue la carrera por la transmisión.
- **Transmisión:** una persona por sala. Escoge cámara y carro, y eso ven todos los que tengan la transmisión abierta, también el público. Si la deja en automática o se va, vuelve a escoger el juego. Los narradores siguen solos.
- Ninguno de los dos corre: no salen en la tabla ni hacen esperar la salida. Sin nadie que maneje no se puede salir.
- Con la carrera andando, quien no la está corriendo puede subirse con alguien o tomar las cámaras.
- En pantalla dividida, en los eventos y en la carrera de uno solo no hay puestos.

### La voz (D-191)

Apagada de entrada. Se prende en la sala o en la pausa, en el renglón "Voz", y se habla mientras se aprieta: H, el stick izquierdo hundido, o el botón Hablar en el celular.

- Corriendo te oyen los que van cerca: de lleno hasta 14 metros, nada desde 170. En la sala se oyen todos.
- "Silenciar" calla a alguien solo para uno.
- Va directo entre los equipos. Si la red de alguien no deja, el juego lo avisa.
- Hasta ocho personas. No hay en eventos ni para el público.

## Cómo se maneja

| | Teclado | Mando | Celular |
|---|---|---|---|
| Girar | Flechas o A y D | Stick | Izquierda, Derecha |
| Acelerar | Arriba o W | A o RT | Acelerar |
| Frenar y reversa; girando, derrapa | Abajo o S | LT | Frenar |
| Derrapar directo | Espacio | B (LB también, en automático) | Acelerar y Frenar juntos |
| Mirar a los lados | — | Stick derecho | — |
| Mirar atrás; en la cabina, el retrovisor | Z, sostenida | Stick derecho hacia abajo | — |
| Subir y bajar cambio (a mano) | E y Q | RB y LB, o RT y LT | — (automáticos) |
| Nitro | Shift o N | X (RB también, en automático) | Nitro |
| Volver a la vía | R | Select | — (vuelve solo si queda atascado) |
| Cambiar de cámara: cerca, lejos, capó o cabina | C o V | Y | — |
| Abrir la carta (Travesía) | T | Cruceta arriba | — |
| Transmisión: pantallita, completa, quitar | B | Cruceta abajo | — |
| Radio: siguiente canción; después de la última, apagada | G | Hundir el stick derecho | — |
| Hablar, con la voz prendida (D-191) | H, sostenida | Stick izquierdo hundido | — (con el juego en el celular, botón Hablar) |
| Copiloto: señas (D-193) | Flechas y Espacio | Cruceta o stick, y A | — (con el juego en el celular, los botones de abajo) |
| Copiloto: marcar un punto en la carta | T, flechas y Enter, o clic | X, stick y A | — (con el juego en el celular, tocar la carta) |
| Transmisión: cámaras (D-193) | 1 a 8, flechas para el carro | Y, cruceta a los lados | — (con el juego en el celular, los botones de arriba) |
| Pausa, sonido | P o Escape, M | Start | Pausa |

La columna Celular es la del celular usado como control de una pantalla.

**Con el juego abierto en el mismo celular** (D-179):
- A la izquierda, una franja: mientras más al lado esté el dedo, más gira.
- A la derecha, Acelerar, Freno ("para"), Freno de mano ("derrapa") y Nitro. Un solo pulgar sostiene Acelerar y se desliza al nitro o al freno de mano.
- Donde se puede reparar, Nitro dice Reparar.
- Arriba, cámara y pausa. Si el carro queda atascado sale "Volver a la vía".
- En la Travesía, tocar la carta la abre y la cierra.
- En la foto, un dedo le da la vuelta al carro y dos lo acercan.
- En los menús se toca la mitad izquierda de un valor para devolverse, y la derecha para seguir.

### La pausa (D-172)

Es propia del juego: seguir, radio, foto, vista, controles, ajustes, volver a empezar y salir. Dentro de RASTER suma "Configuración RASTER", que abre el menú de la app y al cerrarlo vuelve aquí. Los controles se ven según lo que se tenga en la mano. Si un narrador iba hablando, se detiene y al seguir termina la frase.

### Lo que el control devuelve (D-156)

En Ajustes, Control. Ahí mismo se prueba.

- **Vibración** (no, suave, completa): golpes, caídas, cambios, piso, llantas que patinan, nitro y tacómetro en rojo. Un golpe ajeno no se siente. Si el control tiene motores en los gatillos (Xbox compatibles), patinar y cambiar se sienten ahí. Se apaga en pausa, en los menús y en la transmisión.
- **Gatillos duros,** solo en el DualSense de PS5 por cable, en la app de PC, Chrome o Edge: el acelerador pesa 7 de 8 en primera, 5 en segunda, 4, 3, 2 y 1, y se suelta mientras entra el cambio. El freno empuja más cuanto más se hunde y tiembla si una llanta se bloquea. Si los gatillos son para los cambios, se sienten como un botón con tope. En el navegador, la primera vez hay que dar permiso con Enter o clic en Probar.
- **Por Bluetooth no se tocan los gatillos:** escribirle así puede dejar al juego sin leer los botones. Con dos controles de PlayStation tampoco, porque no se sabe cuál es cuál.

## La física
- Cuatro ruedas con suspensión, reparto de peso, agarre que baja al patinar, resistencia del aire y tracción de dos o cuatro ruedas. Corre a paso fijo, igual en cualquier equipo.
- **Giro:** el agarre de lado es casi el doble del real, a propósito, para que el carro responda al tocar. En grava, a 90 km/h, los carros giran unos 40 a 50 grados en un segundo.
- **Derrape:** el freno de mano en curva lo arranca y después se puede soltar. La curva y el gas lo sostienen, el volante abre o cierra el ángulo (entre 30 y 40 grados), y soltar o girar al otro lado lo cierra. Dobla mucho más que girar normal y pierde algo de velocidad. Un golpe fuerte lo corta.
- **Un solo freno:** el freno frena derecho y, si se está girando a más de unos 30 km/h, derrapa.
- **Suspensión:** cada eje tiene su altura, sus resortes, sus amortiguadores y su barra. Se cambian en la puesta a punto (más abajo). Más alto toca fondo menos, pero se ladea más; más duro se ladea menos y brinca en piso roto.
- **Interior** (D-197): tablero tapizado con costuras, relojes con números, silla de carreras, jaula acolchada, consola, carta de ruta, guantes y manga. La luz entra por las ventanas: el sol deja manchas que se mueven al girar, y de noche entran las luces de la calle. El parabrisas junta polvo, y los limpiaparabrisas dejan su arco. En alta y ultra se suma el relieve fino de cada material; en media el grano es pintado, y en mínima y baja queda la forma con luz sencilla.
- **Palanca:** al entrar un cambio, la mano derecha suelta el volante, mueve la palanca (hacia atrás sube, hacia adelante baja) y vuelve. Si la izquierda está en el aire, espera. Los ojos van 4 centímetros más arriba que la silla.
- **Llantas:** nítidas hasta unos 20 km/h; después los radios se corren, y más rápido son un solo disco. Las delanteras llegan al giro un instante después que el volante. Es solo imagen.
- **Retrovisor** (D-161): en la cabina siempre muestra lo que hay detrás, con la ventana, las sillas y el polvo que uno levanta. Mirar atrás lleva los ojos al espejo y lo acerca. El del Toro muestra una cámara en la cola, porque la carpa tapa.
- **Vidrios** (D-162): cada golpe fuerte agrieta el vidrio que tiene enfrente. Los de los lados se desgranan y dejan el hueco, y con golpes muy duros se parte el retrovisor. Desde la cabina se maneja mirando entre las grietas. Quedan nuevos al reparar. El Sapo no lleva vidrios.
- **Luces** (D-163): todos los carros llevan faros y luces de atrás, suaves de día y fuertes de noche o en tormenta. Alumbran la vía, el polvo y la lluvia, y se ven venir entre el humo. Un golpe hondo en un faro lo apaga.
- **El piso cambia el manejo:** asfalto, grava, barro, arena, nieve, hielo, roca, sal, pasto, metal y agua.
- **Los dos frenos:** el freno para el carro y, girando a fondo a más de 30 km/h, también derrapa. El freno de mano no es para parar: derrapa con poco giro y sin soltar el acelerador. Lo explican la escuela, con un paso para cada uno, Ajustes y un aviso la primera vez que pasa.
- **Cambios:** automáticos o a mano, en Ajustes, Control. Con teclado vienen automáticos y con mando, a mano; con el celular siempre son automáticos. A mano: E sube y Q baja; en el mando, RB y LB, o RT y LT si se eligen los gatillos (ahí A acelera, X frena y RB es nitro). El tacómetro se pone rojo cuando toca subir. Cada carro tiene su propia caja, y la automática mira acelerador, freno y si las llantas patinan.
- **Tope por marcha:** cada marcha tiene una velocidad máxima, y el tablero la muestra junto a las vueltas ("tope 59"). El nitro lleva más rápido a ese tope, pero no lo pasa por mucho: hay que cambiar. En la última marcha sí sube la máxima. Con el Colibrí, de 223 km/h sin nitro a 292 con nitro.
- **Golpes:** cada choque es una fuerza en el punto donde pegó, respecto al centro de masa: de frente la trompa se clava, y a quien embisten por detrás le levantan la cola. Postes, faroles, avisos, cactus, palmas y pinos se parten si el golpe alcanza, y caen; rocas, robles y edificios no.
- **Daño:** la lata se hunde donde pegaron. Un golpe de frente quita fuerza al motor; uno en las esquinas de adelante tuerce la dirección y el carro jala hacia un lado. Las cajas de arreglo devuelven parte.
- **Plano del carro:** en el tablero, visto desde arriba. Cada parte se pone amarilla y luego roja según los golpes, y dice cuál acaba de recibir uno. Las llantas se llenan al comprimirse y se ponen rojas al tocar fondo.
- **Rivales trabados:** si llevan 10 segundos sin avanzar vuelven solos a la vía, y también llegan si pasan al lado del arco de la meta.
- **Fuera de carrera:** cuando el carro no aguanta más queda inutilizable y ahí termina para él, sea el jugador o un rival. Los rivales destruidos se quedan botados en la pista. Caer al vacío devuelve a la vía, con el golpe encima.
- **Mapa:** una carta de papel con relieve, curvas de nivel, agua, saltos y kilómetros, que gira con el carro. Muestra las curvas que vienen, los rivales y a quien persigue.
- **Nitro en el derrape:** sostiene el derrape aunque no se acelere y empuja hacia donde va el carro, así que lo alarga.
- **Sonido:** cada motor se calcula por cilindros, con su orden de encendido y su escape (D-126). Los motores suenan muy por encima del suelo y de la música.
- **De dónde viene cada sonido** (D-171): motores y golpes se oyen desde su lugar, también atrás, arriba y abajo. Se nota más con audífonos. Si el equipo no alcanza, el sonido se aligera solo (D-185).
- **El carro propio alrededor de quien maneja** (D-178): el motor adelante, el escape atrás y los graves al centro. Lo lejano suena más apagado, y lo que pasa cerca zumba.
- **Radio del carro** (D-150): seis canciones propias (pop, metal, jazz, cumbia, funk y surf) que suenan de fondo al manejar. Suena desde el menú: empieza en una emisora al azar y se cambia o se apaga arriba a la derecha, o con G (D-187). En carrera se prende con la cuenta de salida, dice qué canción empezó y en la carrera siguiente sigue por donde iba. En la presentación y en la transmisión completa se calla; con la pantallita suena a la mitad, y baja cuando hablan los narradores. En dos en el mismo computador suena una sola. Volumen en Ajustes, Sonido.
- **Turbo:** carga con el motor alto y tarda distinto en cada carro. Sin carga el motor rinde menos. Al soltar el acelerador se descarga con un "psss"; los de rally lo mantienen cargado y truenan por el escape. El pito es soplo de aire más que tono, y no pasa de 5.000 Hz: antes subía hasta 8.500 y tapaba el motor (Paso 280). El Buitre lleva seis cilindros en línea y responde al instante.
- **Nitro:** se llena con derrapes, saltos, rozar peligros y cajas de la pista.
- **Daño:** los golpes fuertes bajan la vida del carro. Sin vida o al caer a un vacío, vuelve a la vía unos segundos después.

## Los quince carros
Diseños propios. Se tomó la forma general de los carros que corren rallies de verdad, nunca marcas, logos ni nombres (D-159).

**Cómo se ganan (D-164):** todos empiezan con el Colibrí. Cada etapa del rally entrega un carro al pasarla, y es de quien juega para todos los modos aunque empiece otro rally. Nueve pistas de Clásico también entregan el suyo. En el garaje se pueden mirar los que faltan, con lo que hay que hacer para ganarlos.

| Carro | Cómo es | De dónde sale la idea | Etapa del rally | Clásico |
|---|---|---|---|---|
| Colibrí | Compacto de rally, 4x4, el más noble | Compactos del Grupo B: guardabarros cuadrados, alerón alto | Desde el comienzo | |
| Sapo | Buggy de tubos, salta mucho | Buggies de desierto | 1 | Mar de sal |
| Grillo | Diminuto, liviano y de tracción adelante | Carros chiquitos que ganaron rallies de montaña en los sesenta | 2 | |
| Iguana | Arenero de dos puestos, 4x4, con cresta en el techo | Areneros ligeros de los rallies del desierto | 3 | |
| Zorro | Cuña de motor central: faros que se levantan, persiana atrás | Deportivos de motor central de los ochenta | 4 | |
| Mamut | Todoterreno de llantas gigantes, con dos colmillos en la defensa | Camionetas levantadas de roca y barro | 5 | |
| Mula | Camioneta de raid: trompa corta, repuestos en el platón, mucho recorrido | Camionetas de los rallies del desierto | 6 | |
| Tapir | Campero cuadrado, lento y muy duro | Camperos de los primeros rallies del desierto | 7 | Paso helado |
| Avispa | Motor atrás, cola suelta, redonda | Coupés clásicos de motor trasero en rally | 8 | Garganta roja |
| Lince | Sedán 4x4 con toma de aire en el capó y alerón | Sedanes de rally de los noventa | 9 | Costa brava |
| Armadillo | Furgoneta de repartos, con bandas en los costados | Furgonetas que acompañaban a los equipos | 10 | |
| Buitre | Coupé de safari: capó largo, motor grande, alto del piso | Gran turismo preparados para rallies africanos | 11 | Río arriba |
| Toro | Camión de rally con carpa de lona | Camiones de los rallies del desierto | 12 | La refinería |
| Cóndor | Prototipo del desierto, ancho y bajo, con los repuestos en los costados | Prototipos de raid de motor central | 13 | |
| Cometa | Prototipo con alas enormes, el más rápido | Prototipos de subida de montaña | 14 | Última noche |

**Placa (D-165):** todos llevan placa adelante y atrás, con la bandera y el nombre de quien maneja. El número grande de los costados es el del carro.

Los rivales corren en ellos: Nadia Vela en el Lince, Don Cemento en el Toro, Óxido en la Mula, Kilo en el Grillo, El Tuerto en el Buitre, Ruta Marín en la Avispa y Las Gemelas en el Sapo.

## La puesta a punto
Se abre desde el garaje, desde una carrera suelta o desde el campamento del rally (D-160). Cada carro guarda la suya. Los rivales salen de fábrica.

- **Listo para:** ocho ajustes hechos, para quien no quiere moverle a todo: de fábrica, desierto, montaña, barro y selva, nieve y hielo, asfalto, saltos y derrapes. El juego dice cuál conviene para la carrera que viene.
- **General:** tipo de llanta (mixta, de tierra, de barro, de nieve con clavos y de asfalto), tamaño de llanta, alerón, altura, dureza y caja.
- **Suspensión por partes:** altura, resortes, amortiguadores y barras, adelante y atrás por separado.
- **Manejo:** aire de las llantas, reparto del freno, reparto de la fuerza (solo en los 4x4), giro del volante y caja.

Todo se ve en el carro: el dibujo de la llanta, su tamaño, el alerón y la inclinación. Debajo salen el agarre en cada piso frente al de fábrica, la punta y el alto libre.

**Regla:** nada es mejor en todo. Cada llanta gana en su piso y pierde en otro. Hay una prueba que lo mide: cada ajuste arranca, frena y dobla mejor que el de fábrica en su terreno.

**Con amigos:** cada quien corre con su puesta a punto, pero los demás ven el carro con las piezas de fábrica.

## Los nueve mapas
Van en este orden. Cada recorrido está dibujado a mano; lo que cae en la pista cambia en cada carrera.

1. **Bosque mojado:** barro y grava, árboles que se caen.
2. **Garganta roja:** saltos sobre vacíos y derrumbes.
3. **Costa brava:** curvas pegadas al mar y olas que barren la vía.
4. **Mar de sal:** abierto y rápido, con los chatarreros.
5. **Río arriba:** selva, cuatro cruces de río y un gigante que pisa.
6. **Paso helado:** nieve y hielo, y una avalancha que viene detrás.
7. **La refinería:** prensas con ritmo, trenes y barriles.
8. **Garganta de fuego:** un volcán de bajada, con géiseres, meteoros y la lava detrás.
9. **Última noche:** la ciudad, con siete clases de peligros a la vez y El Demoledor detrás. Edificios de ladrillo y de vidrio, con cuartos que se ven por las ventanas (D-149).

**Las casas** (pueblos del rally, Costa y Nieve) tienen pared encalada con la cal caída y el adobe a la vista, zócalo pintado, techo de teja, puerta con marco y matera, y un cuarto detrás de cada ventana. De noche cada puerta tiene su bombillo y unas ventanas quedan apagadas. Las de la nieve son de madera (D-154).

Todo peligro avisa antes de golpear: nunca pega sin verse venir.

## Clásico y dificultad
Es la historia de las nueve pistas. Se llamaba "Historia" hasta que llegó el rally.

- Para pasar hay que llegar entre los primeros: quinto en Fácil, tercero en Normal, segundo en Difícil.
- Cada carrera da hasta tres estrellas: pasar, ganar y cumplir el reto del mapa (derrapar, saltar, no chocar, dejar rivales fuera).
- Los rivales manejan distinto en cada nivel. En Fácil no derrapan. En Normal y Difícil derrapan en las curvas cerradas y aprovechan más el agarre, y su tope en recta es más alto (en Difícil, casi ninguno).
- También hay carrera libre y contrarreloj. El avance se guarda en el equipo.

## Gráficos
Motor propio en WebGL2, sin librerías nuevas (D-125). Las texturas se calculan por código: no hay imágenes que descargar (las únicas son las fotos de la pantalla de carga).

Lo que se dibuja: ruido procedural, relieve (normal mapping), rugosidad, oclusión ambiental, sombras suaves del sol, luz que atraviesa hojas y nieve, reflejo del agua, cáusticas, borde de luz Fresnel, niebla con rayos de luz, brillo (bloom) y tono ACES. Los carros llevan pintura en capas: color, escamas metálicas, laca con reflejo, óxido, calcomanías, y barro que se acumula durante la carrera.

La calidad es Automática, Mínima, Baja, Media, Alta o Ultra. En Automática mide el equipo y baja sola si hace falta. Medido en una Intel HD 4600 a 1366x641:

| Calidad | Cuadros por segundo | Qué lleva |
|---|---|---|
| Baja | 59 a 60 | Sin sombras, brillo ni oclusión |
| Media | 34 a 43 | Sombras, relieve, brillo, cáusticas |
| Alta | 17 a 23 a tamaño completo | Todo |

Desde el paso 305, bajar de calidad en plena carrera no detiene el juego: la nueva se prepara por detrás y entra cuando está lista (D-208). Lo que usa la cabina se prepara en la carga.

Desde el paso 138, si se baja de 30 cuadros el dibujo se achica solo, hasta el 70 % del tamaño, en cualquier calidad. Desde el paso 139 solo se achica si la tarjeta es la que no alcanza, no por un tirón suelto; vuelve a crecer cuando hay alivio, y en Automática nunca baja del 55 % de la pantalla.

En la Travesía, leyendo el contador del juego con el juego del dueño abierto a la vez (así que solo, debería rendir más):

| Ventana | Calidad | Cuadros | Tamaño real del dibujo |
|---|---|---|---|
| 956x538 | Media | 35 a 49 | 670 a 726 de ancho |
| 1366x768 | Automática (Baja) | 25 a 50 | 752 a 1024 de ancho |
| 1366x768 | Media | 14 a 22 | 956 a 1366 de ancho |

La medida del paso 138 (Media 40 a 45 "a tamaño completo") no anotó el tamaño del dibujo, y probablemente ya venía achicado. La meta de 30 en Media a pantalla completa **no está demostrada**.

Mínima, a 832x400, da 114 en Selva y 105 en la Travesía. Sin tarjeta de video da 8: el juego lo avisa en el inicio y dice cómo prenderla en Ajustes, Gráficos (paso 202). Ultra no se ha medido.

## Lo que falta
- Probarlo en el proyector, con celulares reales y con mando.
- Abrir la carta de la Travesía con el celular usado como control. Con el juego abierto en el celular ya se puede.
- El taller y la gasolina solo existen en las etapas abiertas.
- La voz de la comentarista, y un guion más largo para los dos.
- La primera carrera en Alta demora hasta unos 10 segundos en cargar en ese mismo equipo.

## Dónde está el código
- Reglas, física y mapas: `packages/games/derrape/`.
- Dibujo, sonido y menús: `apps/screen/invitados/derrape/`.
- Paquete de la tienda: `apps/screen/vite.tienda.config.ts` y `store/juegos/derrape/tienda.json` (ahí se sube la versión). Lo arma `pnpm tienda` (D-140).
- Rally: `rally.ts` (guion), `tale.ts` (cómo se cuenta), `career.ts` (lo que se guarda) y `town.ts` en las reglas; `rally-camp.ts` (campamento), `voices.ts` (frases en pantalla) y `ahead.ts` (arma la próxima etapa) en la pantalla.
- Puesta a punto: `setup.ts` en las reglas (piezas, ajustes listos y consejos por mapa) y `bench.ts` en la pantalla.
- Carros: `car-designs.ts` (los diez diseños, rines y escapes), `car-kit.ts` (piezas para armarlos), `car-models.ts` (los arma) y `livery.ts` (pinturas). Los números de cada uno están en `cars.ts`, en las reglas.
- Cabinas: `cockpit.ts`. Resolución automática: `pace.ts`.
- Campamento de la meta: `packages/games/derrape/arrival.ts` (qué va dónde) y `village.ts` (modelos).
- Salida y banderas: `camp.ts` y `packages/games/derrape/flags.ts`.
- Transmisión: `broadcast.ts` (cámaras y director), `talk.ts` (narración), `narrator.ts` (las frases grabadas), `tv.ts` (letreros), `cast.ts` (presentadores y camarógrafos), `crew.ts` (helicóptero, cabina y público).
- Repetición: `replay.ts` en las reglas (la cinta); `film.ts` (momentos y tomas), `film-room.ts` (la pantalla), `clip.ts` (el video) y `mp4.ts` (el archivo).
- Culpa de los choques: `fault.ts`. Carro varado y ayuda: `rescue.ts`. Las dos en las reglas.
- Travesía: `lands.ts` (las tres tierras), `relief/` (alturas reales, las genera `scripts/relieve/`), `world.ts` y `trek.ts` (mundo y reglas), `ground.ts` (terreno y pasto) y `trek-map.ts` (carta y brújula).

## Referencias de los carros
- Grupo B: [Hagerty](https://www.hagerty.com/media/motorsports/driving-the-group-b-stars-that-define-rallys-wildest-era/), [Classic & Sports Car](https://www.classicandsportscar.com/gallery/z-every-group-b-road-car), [Lancia Delta S4](https://en.wikipedia.org/wiki/Lancia_Delta_S4)
- Turbo y anti-lag: [Wikipedia](https://en.wikipedia.org/wiki/Antilag_system), [Rally Action](https://rallyaction.com.au/what-is-anti-lag-why-so-important-in-rally/)
- Carros armados: [Autocar India](https://www.autocarindia.com/auto-features/features-395073), [CBS News](https://www.cbsnews.com/pictures/the-cars-of-mad-max-fury-road/)
- Pintura por capas: [88cars3d](https://88cars3d.com/2025/11/26/deconstructing-the-anatomy-of-real-car-paint/)

### Referencias para la remodelación
La remodelación ya se hizo (D-159). El Buitre, el Cometa y los tres carros nuevos salieron de las referencias que están al final de esta tabla.

Reunidas de textos y descripciones, no de fotos vistas: antes de modelar hay que abrir las galerías. De cada carro se toman proporciones y detalles, nunca marcas ni logos.

| Carro | Se parece a | Qué tiene el de verdad por dentro | Dónde ver |
|---|---|---|---|
| Colibrí | Peugeot 205 T16 | Tablero de panel plano con unos seis relojes, interruptores mezclados, fusibles a la vista, medidor de tramo digital, volante pequeño de tres radios | [Evolution 1](https://supercarnostalgia.com/blog/peugeot-205-t16-evolution-1), [Top Speed](https://www.topspeed.com/cars/peugeot/1984-peugeot-205-turbo-16-evolution-1-group-b/) |
| Mula | Toyota Hilux del Dakar | Poco para quien maneja: una pantalla al centro con marcha y temperaturas. El copiloto vigila el carro y el consumo en otra | [htxt](https://htxt.co.za/2013/08/proudly-south-african-the-tech-inside-toyotas-dakar-hilux/), [Wikipedia](https://en.wikipedia.org/wiki/Toyota_Hilux_Dakar) |
| Avispa | Porsche 911 SC RS | Cuatro relojes, con tres interruptores donde iría el quinto; tacómetro hasta 10.000; jaula de seis puntos; medidor de tramo y luz de mapa para el copiloto | [Guía](https://supercarnostalgia.com/blog/porsche-911-sc-rs-954), [Classic Driver](https://www.classicdriver.com/en/car/porsche/911-scrs/1984/940338), [Road Scholars](https://www.roadscholars.com/articles/from-the-parts-bin-to-the-world-rally-stage-the-1984-porsche-911-sc-rs-rothmans) |
| Sapo | Buggy de arena | Tubos a la vista, volante negro, tablero lleno de relojes e interruptores; amortiguadores con depósito aparte y correas de tope | [Silodrome](https://silodrome.com/desert-dynamics-buggy/), [Pinterest](https://ru.pinterest.com/pin/650559108722676318/) |
| Buitre | Ford Falcon XB de cine | Interruptor del compresor en la palanca, tubo de la jaula bajo el tablero, volante de dos radios | [ABC Falcons](https://www.abcfalcons.com/madmax2interceptors.html), [Drive](https://www.drive.com.au/caradvice/that-time-i-built-the-mad-max-interceptor/) |
| Toro | Camión Kamaz del Dakar | Tres puestos con el mecánico corrido al centro, panel denso, cables sin tapar, cuatro paletas en el volante para la suspensión | [Goodwood](https://www.goodwood.com/grr/event-coverage/festival-of-speed/inside-an-11500hp-dakar-truck/) |
| Cometa | Prototipo de montaña | — | [Peugeot 208 T16 Pikes Peak](https://www.carsales.com.au/editorial/details/full-details-peugeot-208-t16-pikes-peak-36289/) |
| Mula (nueva) | Camionetas T1+ | — | [Hilux T1+](https://toyotagazooracing.com/dakar/release/2021/1117-01/), [Hunter T1+](https://www.topgear.com/car-news/motorsport/updated-prodrive-brx-hunter-t1-ready-dakar-2022), [categorías del Dakar](https://biser3a.com/dakar-rally-categories-explained/) |
| Toro (retocado) | Camión Kamaz 43509 | — | [Red Bull](https://www.redbull.com/int-en/kamaz-truck-dakar-vehicle-profile) |
| Grupo B en general | — | — | [HiConsumption](https://hiconsumption.com/motors/best-group-b-rally-cars/), [Motoring Research](https://www.motoringresearch.com/slideshow/the-greatest-group-b-rally-cars/), [Lancia 037](https://en.wikipedia.org/wiki/Lancia_Rally_037) |

## Qué cambia de un modo a otro

La física, el polvo, las sombras, la cabina, las cámaras y el sonido son los mismos en todos. Lo que cambia es a propósito:

- **Travesía:** tres tierras abiertas; dos con relieve real (Cocuy e Iquique). Carro nuevo en cada salida, cuatro rivales que corren a lo suyo y los hitos de siempre o al azar.
- **Rally:** catorce tierras propias; las tres primeras parten de las de la travesía, a otra hora, y las demás se hacen con fórmulas. Siete rivales que la historia acerca o aleja, nombres sobre los carros, tormentas, noche, repuestos contados, y el carro sigue como quedó en la etapa anterior.
- **Libre, historia, contra el reloj y las carreras extra:** circuitos cerrados, con las notas del copiloto y los obstáculos de cada pista. Las extra usan el carro del rally, con sus golpes.
- **Escuela:** sin rivales ni penalizaciones.

Medido en el paso 305: las etapas 4, 5, 7, 8, 9, 10, 12 y 13 del rally suben y bajan entre 0 y 34 metros por kilómetro; las travesías, 79 en promedio. Por mapa cuestan lo mismo a la tarjeta de video.
