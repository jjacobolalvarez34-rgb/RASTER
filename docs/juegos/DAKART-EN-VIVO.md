# DAKART en vivo: la serie de reels

Cada reel empieza con la jugada ya en marcha, como si uno prendiera el televisor a mitad de la carrera. Siempre llevan lo mismo: el letrero EN VIVO, la tabla de los cuatro primeros que cambia sola, Chucho gritando y Marisol rematando. Duran entre 20 y 24 segundos y son verticales.

Las carreras son del juego, no están actuadas. Solo se escogió la cámara de cada momento. Las voces son frases que ya estaban grabadas: no gastan créditos.

## 1. Rueda con rueda (la ciudad, de noche)

| Segundo | Se ve | Se oye |
|---|---|---|
| 0 | Mapache pegado a dos rivales | **Chucho:** ¡No cabe ni una hoja de papel entre esos dos! |
| 3 | Siguen juntos | **Marisol:** Y ninguno afloja. Así me gusta. |
| 6 | Choque de tres carros; Mapache pasa de tercero a primero | **Chucho:** ¡Ay, mamita, qué porrazo! ¡Se metió donde no cabía! |
| 11 | Se va solo | **Marisol:** Cabía, Chucho. Con dos dedos de sobra, pero cabía. |
| 15 | | **Chucho:** ¡Pues yo cerré los ojos! |

## 2. Lava de verdad (el volcán)

| Segundo | Se ve | Se oye |
|---|---|---|
| 0 | Mapache al lado de un camión, entre la lava | **Chucho:** ¡Eso es lava! ¡Lava de verdad! |
| 3 | | **Marisol:** A esa velocidad, una piedra chica es una pared. |
| 5,5 | Pasa de frente a la cámara | **Chucho:** ¡Qué calor! ¡Se me derrite el bigote! |
| 9 | Adelanta y queda de primero | **Chucho:** ¡Le robó el puesto y ni las gracias! |
| 11,5 | | **Marisol:** Aquí el que pide permiso llega de último. |
| 14 | | **Marisol:** Lávese también el bigote. Nos vemos en la próxima. |

## 3. Rally 2027 (el Cuarto Vacío)

| Segundo | Se ve | Se oye |
|---|---|---|
| 0 | Tres carros en una planicie blanca, desde el helicóptero | **Chucho:** ¡Arena, arena y más arena! ¿Quién se llevó el mar? |
| 4 | Rueda con rueda con el camión | **Marisol:** Aquí hubo mar, Chucho. Hace mucho. |
| 7 | | **Chucho:** ¡Se están contando los tornillos! |
| 10 | Un carro se vuelca | **Chucho:** ¡Uy! ¡Le quitó la pintura! |
| 12 | | **Marisol:** Eso se arregla con martillo. |

**Cierre de los tres, con el logo.** Chucho: «Si usted también quiere correr, junte a sus amigos y abran una sala en DAKART.»

## Para hacer otro

1. Ensayar una carrera con `"seco": true`: `node scripts/dakart-vivo.mjs CARPETA nombre '{"mapa":"costa","semilla":4,"seco":true,"hasta":60}'`. Sale la lista de choques, saltos y adelantos con su segundo.
2. Escoger el pedazo y grabarlo con `limpia`, `mudos`, `manda` y sus `planos`, con `W=1080 H=1920`.
3. Escribir el guion en `scripts/reels/` y armarlo: `python scripts/dakart-reel.py guion.json CARPETA salida.mp4`. Si dos frases se pisan o una no está grabada, avisa.

Las tomas de estos tres, para repetirlas:

- `r1`: `{"mapa":"ciudad","semilla":4,"mudos":true,"limpia":true,"desde":36,"hasta":54.3,"manda":true,"planos":[[30,"dron",0],[41.9,"grua",0],[45.2,"dron",0]]}`
- `r2`: `{"mapa":"volcan","semilla":4,"mudos":true,"limpia":true,"desde":13,"hasta":30,"manda":true,"planos":[[10,"dron",0],[17.6,"poste",0],[20.6,"dron",0],[26.7,"grua",0]]}`
- `r3`: `{"mapa":"arabia7","semilla":4,"mudos":true,"limpia":true,"desde":56.5,"hasta":71.5,"manda":true,"planos":[[50,"helicoptero",0],[60.5,"dron",0],[66,"grua",0]]}`
