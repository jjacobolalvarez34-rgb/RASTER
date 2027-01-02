# APAGÓN

Juego de ciudad en el navegador, para una persona o con amigos, de dos a cuatro, cada una en su computador. Levantas una ciudad desde un caserío hasta una metrópoli de neón, contra otras tres que juegan con las mismas reglas. Una partida normal dura unos 40 minutos.

**El nombre** sale del fenómeno que manda en el juego: la falla en cascada. Una planta se cae, la que sigue no aguanta la carga, y la oscuridad corre de un sector a otro. La O del logo es una ventana que nunca se apaga: *Siempre hay una ventana prendida.* La Liga, donde votan las cuatro ciudades, se inspira en la Liga Hanseática.

Está en el catálogo de RASTER (D-205): en la web viene incluido y en el programa se baja de la Tienda (publicada la 0.9.0 el 2026-12-31). Se juega con mouse y teclado o con los dedos; no usa los celulares como control ni sirve todavía con mando.

## Cómo se abre

- **Doble clic en `Jugar APAGON.cmd`,** en la raíz del repositorio. Funciona sin internet.
- `pnpm apagon` compila de nuevo y lo abre. Queda en `dist/juegos/apagon/`, que se puede subir tal cual a cualquier alojamiento.
- Mientras se desarrolla: `http://localhost:5173/invitados/apagon/index.html`. Con `?m=60&s=5&dif=normal` abre una ciudad ya crecida (meses, semilla, dificultad).

## Cómo se juega

- El reloj avanza solo: 20 segundos por mes a velocidad normal, y se puede acelerar o pausar. Se construye también en pausa.
- **Todo está conectado.** La gente necesita techo, agua, comida, luz, empleo y servicios. Los edificios necesitan gente, energía y material. Lo que falla tumba lo que depende de eso.
- **Dónde se pone cada cosa importa:** tierra fértil, veta, río, vecinos y humo cambian cuánto rinde. Al colocar, el mapa muestra dónde rinde más.
- **El terreno crece:** se empieza con 11 por 11 lotes y cada etapa abre más, hasta 21 por 21. Dentro de lo abierto se construye donde se quiera.
- **Reparto:** lo que queda lejos del centro paga su camino y pierde 8 % por lote de viaje, hasta 56 %. Mercados, estaciones y puertos reparten a su alrededor y lo arreglan.
- **El río:** embarcadero, puerto, pesquera y represa solo van en la orilla. Un puente abre el otro lado, donde está la mejor veta.
- **Energía:** si no alcanza, se corta por prioridad, y la persona decide el orden. Las plantas queman material y las baterías guardan lo que sobra. De afuera solo entra por cable hasta el 35 % del cupo: el resto se produce en casa.
- **La red se puede caer.** Pasado el 90 % de carga, o con plantas gastadas, una planta puede dispararse y quedar fuera uno o dos meses. Si las demás no aguantan lo que ella dejaba, caen también: esa es la cascada que da nombre al juego. Se evita con plantas de sobra, mantenimiento y baterías.
- **Cuadrillas:** limitan cuántas obras van a la vez. Se pueden contratar hasta tres más, con costo de entrada y sueldo mensual.
- **Un edificio con poca gente cuesta menos** de mantener, para que quien construyó de más pueda levantarse. Si aun así falta plata, el sobregiro se vuelve deuda y al final interviene la Liga.
- **De la quiebra se puede salir.** Las tiendas consiguen mercancía aunque la caja esté vacía, porque sin mercancía no venden. En Economía están los edificios que más se comen: se pueden apagar, mejorar o demoler. Las rivales hacen lo mismo cuando quedan sin plata.
- **Mercado de la región:** cinco recursos con precio propio que se mueve según lo que compran y venden las cuatro ciudades. Cada etapa sube el cupo. El comercio automático compra primero lo que falta y después vende lo que sobra, empezando por lo que mejor se paga.
- **Cuatro grupos** (barrios, obreros, comerciantes y técnicos) opinan por separado, y la pantalla dice por qué. Juntos forman la confianza.
- **Invierno** cada año: menos cosecha y más consumo.
- **Repetir cansa:** desde cierto número de negocios iguales, cada uno rinde menos.

### Etapas

| Etapa | Lo que cambia | Para llegar |
|---|---|---|
| Barrio | Casas, huertas, molino, tiendas | se empieza aquí |
| Industria | Ladrillo, carbón, fábricas, humo y las primeras operaciones | 2.300 habitantes, 450 de dinero |
| Concreto | Torres, hospital, agencia, sabotaje y deuda | 7.000 habitantes, 1.250 |
| Neón | Todo gigante, la Bolsa, el reactor, la Gran Vela | 17.000 habitantes, 3.300 |

Hay 64 edificios en diez familias. Cada familia tiene una línea principal que se mejora de etapa en etapa en el mismo lote. Al entrar a cada etapa se escoge una de tres doctrinas, y no se cambia.

### Las alternativas

Veintidós edificios no salen de mejorar otro ni se mejoran: son otra manera de resolver lo mismo, con su ventaja y su precio.

- **En Barrio, los pequeños:** *Finca* (menos gente, se da de comer sola), *Corral* (casi sin agua y sin invierno), *Carbonera* (más que un molino, quema material y ensucia), *Leñador* (pide bosque), *Embarcadero* (más que el mercado, solo junto al río) y *Taberna* (atiende a pocos, deja dinero y alguna pelea).
- **Vivienda:** *Casa taller* (menos gente, da empleo y bienes) y *Casas jardín* (la mitad de gente que una losa, con servicios y aire limpio).
- **Comida:** *Pesquera* (sin agua y sin invierno, solo junto al río) e *Invernadero* (menos cosecha y la mitad de energía).
- **Agua:** *Planta de reúso* (no necesita río, necesita viviendas al lado).
- **Energía:** *Represa* (cara y lenta, sin carbón ni humo, solo junto al río), *Campo solar* (sin nada que comprar, pierde 45 % en invierno) y *Banco de baterías* (guarda lo que sobra).
- **Material:** *Aserradero* (casi no ensucia, pide bosque).
- **Bienes:** *Laboratorio* (poco volumen, casi sin material, da influencia).
- **Negocios:** *Casino* (deja más que una torre de oficinas y trae robos).
- **Comercio:** *Puerto* (casi el doble que la estación, solo junto al río).
- **Servicios:** *Cine* (deja dinero, no forma técnicos), *Universidad* (atiende a menos gente, forma el triple de técnicos) y *Estadio* (uno por ciudad, atiende a muchos y gasta mucha luz).
- **Poder:** *Barricada* (defiende un solo lado del mapa; ver Fronteras).

### Contra las otras tres

Pactos de comercio y no agresión, y nueve operaciones: espiar, correr la cerca, propaganda, llevarse gente, bloqueo, inundar el mercado, sabotaje, comprar su deuda y apagón. Todas cuestan influencia, tienen riesgo de que te descubran y dejan algo a favor. También hay dos superpotencias y multinacionales que ofrecen tratos con letra pequeña.

**Fronteras** (`frontier.ts`). Cada rival queda siempre de un lado del mapa, y el lado del río queda libre. Desde que las dos ciudades llegan a Industria, las cercas se tocan y cualquiera puede *correr la cerca*:

- Avisa con tres meses. Quien defiende alcanza a poner barricadas de ese lado (1,1 cada una, hasta cuatro lotes de la línea). Los cuarteles suman 0,4 en todos los lados.
- **La policía va aparte del cuartel.** La policía (Industria, en Poder) baja los robos y los sabotajes; el cuartel empuja y defiende la frontera, y contra los robos casi no cuenta.
- Si gana el que empuja, se lleva hasta dos franjas. Lo que haya encima deja de trabajar, no se pierde: vuelve al recuperarla empujando de vuelta. Cada franja ganada sube 4 % los negocios.
- Si la defensa aguanta, los barrios quedan más contentos y las barricadas, golpeadas. Un pacto de paz lo cancela.
- **La vista Fronteras,** junto al mapa pequeño, dice qué ciudad hay de cada lado, con cuánto empuja y con cuánto se aguanta. También se llega desde Región, con *Ver la frontera*.

**Sucesos.** Hay 44 y salen cada cuatro a seis meses. Cada uno tiene dos o tres salidas, dice lo que cuesta y ninguna es gratis. Seis son historias (`stories.ts`): lo que se escoge vuelve meses después con la etiqueta "Lo que decidiste". Todo lo que el jugador deba saber para escoger va en la pista, incluido el riesgo; lo único que se calla es qué trae la vuelta.

**Cartas.** Seis de esos sucesos los mandan las otras ciudades (`letters.ts`): comercio, tregua, cuota por dejarte en paz, alianza contra quien va ganando, material para su obra y compra de votos. Quien escribe sale de cómo va la partida, y Ferralia, Puerto Umbra y Cénit hablan cada una a su manera.

### Aprender jugando

Una partida guiada en cinco capítulos: El barrio, El dinero y la gente, La Industria, Las vecinas y Cómo se gana. Está en la portada.

- Cada paso dice una sola cosa, la señala con un aro y espera a que se haga de verdad. Los que son solo para leer se pasan con un botón, y cualquiera se puede saltar.
- Se entra por el capítulo que se quiera. Cada uno trae la misma ciudad un poco más grande, siempre igual para todo el mundo.
- El reloj está en pausa salvo en los pasos que esperan algo. No hay sucesos por sorpresa y la ciudad no se puede perder.
- La partida guardada no se toca y el tutorial no cuenta en *Tus ciudades*.

### Tres maneras de jugar

- **Diez años:** la partida completa, unos 40 minutos. Se gana de cinco maneras, las de abajo.
- **Por rondas:** ocho rondas de nueve meses, unos 25 minutos. Cada ronda tiene una meta y las cuatro ciudades compiten por ella.
- **Sin final:** nadie gana. Sigue hasta que caiga la ciudad. La Gran Vela sí se construye: cada doce meses prendida sube la confianza y da 30 de influencia, y vuelve a contar. Las rivales no la construyen en este modo.

### Por rondas

- **Diez metas** y salen ocho, sin repetir: gente nueva, obras, confianza, luz de sobra, dinero movido, caja, ventas afuera, aire limpio, influencia y cupos de vivienda. Las difíciles no salen al principio.
- **Puntos por puesto:** 4, 2, 1 y 0. La última ronda vale el doble. Si dos empatan en una meta, las dos se llevan el puesto de arriba. Si empatan al final, decide el índice.
- **Entre ronda y ronda el tiempo se para.** Se ve cómo quedó, cuál es la meta que sigue y se escoge una de tres ayudas. Al menos una le sirve de frente a esa meta. Las otras pueden servir más a la ciudad.
- Las rivales también construyen para la meta.
- Todo va un poco más rápido que en la partida larga, igual para las cuatro: la gente llega 35 % más rápido, construir cuesta 15 % menos y los negocios rinden 15 % más.
- La Gran Vela, las presidencias y las demás victorias no cuentan.

### Con amigos

Cada persona gobierna una de las cuatro ciudades desde su computador. Las que falten las lleva la máquina (D-209).

- **Entrar:** en la portada, *Con amigos*. Una persona abre la sala y pasa el código de cinco letras o el enlace. Puede ser por internet o en la misma red, sin internet.
- **Se juega** por rondas o diez años. Quien abrió la sala escoge, puede sacar a alguien y da la salida.
- **Un solo reloj.** Va a la velocidad más baja que alguien pida. Cada persona tiene tres pausas de hasta minuto y medio, y solo quien la puso la quita antes.
- **Los sucesos son de cada ciudad** y no paran a las demás. Si nadie contesta en 75 segundos, se toma la última salida que se pueda.
- **Entre rondas** se espera a que escojan todos, máximo 45 segundos.
- **Los tratos entre personas** llegan como carta y los contesta la otra persona.
- **Lo secreto no llega al navegador ajeno:** sin espiar, de las otras solo se ve lo que se ve desde afuera.
- **Si alguien se cae,** la máquina cuida su ciudad. Hay cinco minutos para volver, con el botón *Volver con tus amigos* de la portada.
- **Quien pierde la ciudad** ve su final, y los demás siguen.

### Cómo se gana en diez años

- **Hegemonía:** en Neón, mover 42 % del dinero de la región durante seis meses.
- **La Liga:** cuatro presidencias. Se vota cada año desde el cuarto, con influencia puesta a ciegas.
- **Acreedor:** ser dueño de más de la mitad de la deuda de dos ciudades.
- **La Gran Vela:** construirla en Neón y juntar doce meses prendida; un mes apagada le resta uno. En Región salen los seis pasos (etapa, dinero, material, energía que sobre, obra y meses prendida) con lo que hay de cada uno, y Elías Toro avisa cuándo ya alcanza. También se construye en Sin final, pero allá no gana: da un premio cada año. Por rondas no existe.
- **A los diez años,** el índice más alto: economía, gente, confianza, presidencias y etapa.

Al terminar, una gráfica muestra el índice de las cuatro ciudades mes a mes, cuándo se entró a cada etapa y en qué mes cambió la punta.

Se pierde con seis meses de confianza por debajo de 20, o con tres intervenciones de la Liga por quiebra. Eso vale en los tres modos.

## Lo que se midió

- Ciudad del jugador manejada por la misma lógica de las rivales: gana 19 de 36 en Normal y 5 de 18 en Difícil, medido con las fronteras (Paso 264). En Aprendiz ganó 8 de 8 y en Brutal 2 de 28, medidos antes de las fronteras (Paso 257). Sirve para comparar niveles, no dice cuánto va a ganar una persona.
- Lo que producen las rivales frente al jugador: 75 % en Aprendiz, 90 % en Normal, 96 % en Difícil y 112 % en Brutal. En Aprendiz y Normal además deciden peor. Con menos de 90 % en Normal se quedaban sin plata y dejaban de ser rivales.
- Las partidas cierran en promedio hacia el mes 118 de 120 en Normal (39 minutos) y hacia el 99 en Aprendiz (33 minutos).
- Etapas hacia los meses 29, 50 y 81 de 120.
- **Por rondas,** apuntándole a la meta de cada ronda como hacen las rivales: gana 8 de 8 en Aprendiz, 14 de 24 en Normal y 8 de 16 en Difícil. Sin mirar la meta gana 1 de 16 en Normal: es lo que tiene que pasar. Industria llega hacia el mes 20 y Concreto hacia el 40, de 72.
- **Sin final:** dos partidas de prueba pasaron de los 25 años antes de que la ciudad quebrara. Antes quebraba entre los años 14 y 20.
- En el equipo del dueño, a 1366×768: unos 17 ms por cuadro con unos 16.000 cubos.

- **Hacer caso sirve:** la misma ciudad mediana, sola y con un consejo al mes, hasta el mes 90. Con mal juego pasó de 527 a 694 puntos de promedio y mejoró en 3 de 3; con juego regular, de 647 a 707, mejor en 2 de 3.

## Imagen

- Sale del prototipo del dueño. Los edificios son listas de cubos con materiales; cada etapa tiene su luz.
- **Lo vivo va aparte** (`alive.ts`) y se dibuja cada cuadro encima de la ciudad quieta: grúas, obreros, carros, gente, pájaros, fuego y humo.
- **Las noticias se ven** (`scenes.ts`): cada suceso tiene su escena en la calle, con un letrero para encontrarla. Los problemas (hambre, sed, apagón, robos, protestas) también, mientras duren.
- **La región** (`region.ts`): al alejarse (rueda, botón «Alejarse» del mapa o M) se ven las otras tres ciudades con sus edificios de verdad y una ficha cada una. Se entra a las que ya se espiaron.
- **Señales sobre los edificios** (`signs.ts`): dañado, sin energía, en obra, qué le falta, desgastado, apagado o listo para mejorar. Máximo 14.
- **La interfaz va en las esquinas:** arriba los números, que se ponen verdes al subir y rojos al bajar; a la izquierda los avisos y a la derecha las noticias, que se pliegan (tecla V); abajo el mapa y la cuadrícula para construir.
- **Orden de la interfaz:** arriba van tres grupos: dinero y energía en grande, reservas en chico, gente y política. Una raya debajo de cada número dice cuánto hay o cuánto alcanza. Abajo, construir va separado de informarse. Un rombo tibio marca la familia que conviene; el borde entero, solo lo urgente.
- **El mapa** (`minimap.ts`) dice quién queda de cada lado y dónde está pasando algo, y se pinta con la vista escogida. El color de cada familia es el mismo de su botón. Cada vista trae su cifra y lleva a lo que peor está.
- **El gabinete** (`cabinet.ts`, `faces.ts`): Nora Baena en Hacienda, Elías Toro en Obras, Amparo Ríos en Barrios y Simón Duarte en Relaciones. Habla una sola persona, máximo una vez al mes, con la cifra y tres salidas: hacerlo, «Muéstrame», que abre la gráfica con el punto señalado, y «¿Y si lo hago?». Se apaga en Ajustes.
- **«¿Cómo alcanzo a la primera?»,** en la tabla de las cuatro: parte la distancia en lo que cuenta el índice y dice qué da más puntos hoy.
- **«¿Y si…?»** prueba la orden en dos copias de la ciudad, con el mismo azar, y dice qué cambiaría. No cuenta sucesos ni lo que hagan las rivales, y lo avisa. También sale al escoger un edificio.
- **De cerca** los edificios muestran tableros de concreto, marcos, persianas y gente en las ventanas, y la calle tiene grietas, tapas y cebras. En Neón los letreros alumbran menos para que se vean los cortes.
- **La ciudad se ve como va.** Según la confianza, poco a poco: con 20 o menos las casas pierden color, las paredes se ensucian, hay tablas en las ventanas, huecos y basura en la calle y pasto seco; con 80 o más la pintura y el pasto se ven vivos y hay matas en las ventanas. En 50 se ve como siempre.
- **El invierno** no tapa la ciudad: las calles quedan despejadas, la nieve cubre los techos a medias y deja libre el borde, y el suelo va más oscuro que los techos.
- **El humo** se ve como nubecitas encima de los lotes donde ya molesta; donde enferma hay dos y son más oscuras.
- **Al mover la cámara** se dibuja con menos detalle lejos para no trabarse. Si el equipo va sobrado, el detalle vuelve solo.
- **Las gráficas** (`charts.ts`): barras y líneas con el valor siempre escrito. Al señalar una línea se lee cualquier mes.
- **Cómo van las cuatro** queda a la vista a la derecha, con el índice de cada una. Desde la mitad de cualquier victoria la rival sale en rojo y el diario lo cuenta; cerca del final sale también en los avisos. Cada enero el diario publica la tabla. Sus cuentas por dentro siguen siendo cosa de espías.
- Con la cámara quieta la imagen se afina sola: sombra de cielo y bordes limpios. Jugando todo está enfocado. En Ajustes se puede pedir desenfoque de fondo, y «Siempre nítida» para no bajar la resolución al moverse; las dos vienen apagadas.
- **Identidad:** asfalto `#14171a`, concreto, cal `#ece7dc`, una sola luz tibia `#ffbd75` y rojo `#ff6a4d` solo para peligro. Letra Archivo, incluida en el juego. Cortes a 45 grados.
- **La entrada:** las seis letras son torres en medio de la ciudad. Seis grúas las levantan en cámara rápida mientras pasan tres días, se prenden, la red se cae y vuelve una ventana. No se puede saltar (pedido del dueño). La portada se queda en ese mismo sitio. Si el equipo no llega a 60 cuadros, va a 30 parejos.

## Música y sonido

Las piezas son propias (`scripts/apagon/musica.py`). Guitarra, arpa, contrabajo, cuerdas, trompas, violín, chelos, flauta y cueros grandes son grabaciones de instrumentos de verdad, de dominio público (`grabaciones.py`, D-204). Voces, tiple, acordeón y hierros se fabrican con código (`sonido.py`), igual que los efectos.

- **Barrio:** guitarra, tiple, quena, violín y cueros, con aire de bambuco. **Industria:** acordeón, arcos graves, hierro y pisón. **Concreto:** cuerdas que giran, arpa, trompas y coro. **Neón:** sintetizador tibio, quena, chelo y coro.
- Cada etapa tiene dos piezas propias, con ratos de solo ciudad entre una y otra.
- Los músicos no van exactos: cada uno entra un poco antes o después, con su vibrato y su afinación.
- El archivo trae cuatro canales: dos cantan y dos golpean. Con la confianza baja el golpe sube; en un apagón todo se oye detrás de una pared.
- **Efectos:** cada cosa que se hace suena a lo suyo: escoger, obra entregada, demoler, reformar, reparar, pagar, firmar, abrir una carta, votar, espiar, un ataque a la cerca, una protesta, una sirena, un aplauso. Están en `gestos.py`.
- **Lo que queda cerca se oye:** río, obras, gente, fábricas y fuego suben y se corren de lado según dónde esté la cámara.
- Para rehacerla: `python scripts/apagon/musica.py [pieza]`, `python scripts/apagon/efectos.py` y `python scripts/apagon/gestos.py`. Necesita numpy, scipy y ffmpeg.

## Logo animado

`node --experimental-strip-types scripts/apagon/logo-animado.mjs` graba el cierre para reels y videos con el motor del juego: vertical (1080×1920) y horizontal (1920×1080), de 6,6 segundos, en `dist/apagon-logo/`. Las grúas arman el nombre en cámara rápida, se va la luz, y la ventana de la O se prende y alumbra las demás letras. Es la entrada del juego, más corta y con otra cámara. Necesita el juego compilado y servido en el puerto 4190.

## Dónde está cada cosa

- `packages/games/apagon/`: las reglas, sin dibujo. Pruebas en `apagon.test.ts` y partidas completas en `sim.ts`. El modo por rondas está en `rounds.ts`, las fronteras en `frontier.ts`, los consejos y las cuentas de «¿Y si…?» en `advice.ts`, y las ciudades del tutorial en `lesson.ts`. En línea: `view.ts` (lo que ve cada persona), `wire.ts` (los mensajes) y `room.ts` (la sala), con pruebas en `online.test.ts`.
- `server/apagon/rooms.ts` conecta las salas de la misma red y `apps/sala/src/ciudad.ts`, las de internet.
- `apps/screen/invitados/apagon/`: dibujo (`engine`, `shaders`, `builds`, `kit`, `skins`, `camera`, `alive`, `scenes`, `region`), interfaz (`ui`, `signs`, `minimap`, `charts`, `menu`, `guide` con los pasos del tutorial, `lobby`, `net` y `online` para jugar con amigos, `ui.css`), sonido y arranque.

## Lo que falta

- Probar el multijugador con personas de verdad, en casas distintas y a partida completa.
- Control desde celulares y pared: se hablan después con el dueño.
- Jugarlo en el navegador de un celular ya cabe, de pie y acostado, pero falta probarlo en uno de verdad.
- Guerra, vías y mapa grande: planeado en `APAGON-GUERRA.md`, sin construir.
