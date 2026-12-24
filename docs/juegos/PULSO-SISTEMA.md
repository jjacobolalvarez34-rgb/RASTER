# PULSO: sistema de objetos, disparadores y editor de niveles

Pedido del dueño (2026-12-22): sistematizar PULSO (cada función, objeto y disparador bien definido), poder hacer niveles personalizados, y que el juego se sienta más frenético. Referencia de orden: Geometry Dash.

**Corrección del dueño (2026-12-22, D-107): la letra es el nivel.** Geometry Dash era referencia solo para el editor, no para el juego. La 2.0 llenó las canciones de vuelos, bloques, trampolines y láseres; la 2.1 volvió al motor de la letra. Esas piezas quedan solo en la paleta del editor. Donde el plan de abajo diga otra cosa sobre cómo se juega (sección 5, puntos 3 y 4), manda esto.

**Meteoritos y robots (2.2.0):** idea del dueño. En los tramos más fuertes caen columnas de ruido desde arriba, con marca de dónde caen, o vienen robots de frente con un letrero ("SALTA" o "NO SALTES"). Van sobre la letra, en todas las canciones menos el tutorial, y también están en la paleta del editor.

**Gráficos y selector (2.3.0, D-110):** cuatro niveles de gráficos con opciones sueltas y contador de cuadros (`02b-graficos.js`), y el menú ordenado como el de osu! (`16b-menu.js`): índice a la izquierda, tarjetas y ficha. El detalle está en `docs/HISTORIA.md` del repo de PULSO.

**Escenas (2.4.0, de Rubén):** tramos que se juegan con otra regla: caída, camino, órbita, cortes, cine, destello, pista, reloj y espejo (`07c-escenas.js`, `13d-escenas.js`). La letra sigue siendo lo que se juega. También cámara cinética (`07b`/`13c-cinetica.js`), cierre nuevo (`13e-cierre.js`) y dificultades más rápidas.

**Saltos y escenas editables (2.5.0, D-111):** siempre hay salto entre versos, y dentro del verso se corta donde se respira. Las escenas son piezas del editor y salen del catálogo `ESC`. La guía, con la regla para agregar nuevas, es `docs/ESCENAS.md` del repo de PULSO.

**Portada y perfil (2.7.1, D-113):** el juego abre con la intro y una portada con el logo, que se mueve con la música (`20-intro.js` a `24-encendido.js`). También hay pantalla de carga con el logo y perfil, que dentro de RASTER es la tarjeta del jugador.

**Estado:** hecho el 2026-12-22 (2.2.0) y el 2026-12-23 (2.3.0 a 2.7.0). Falta que el dueño lo juegue. El juego vive en `D:\Repositorios\ballmusic`, rama `raster`. El dueño confirmó que esa rama es suya; no pasa a `main` por respeto a Rubén.

**Lo que respondió el dueño al plan:** "mundo" era una muletilla, son niveles; el editor va solo en PC; para publicar hay que pasar el propio nivel; no hace falta avisarle a Rubén; PULSO es de código abierto y no se cobra; se conserva la identidad visual.

**Las secciones 1 a 5 son el plan original.** La lista exacta de piezas y campos es el catálogo del código: `src/js/08b-objetos.js`. El uso diario está en `docs/` de ballmusic.

**Qué se toma de Geometry Dash y qué no.** Se toma el orden: categorías de objetos, grupos, disparadores que actúan sobre grupos, puertas que cambian el movimiento, práctica y verificación. No se toman su aspecto, sus nombres, sus íconos ni sus niveles. PULSO sigue siendo la letra de la canción hecha piso, en blanco y negro que brilla.

## 1. Cómo está hoy

Leído en `index.html` (1944 líneas, todo el juego en un archivo):

| Qué pasa | Por qué importa |
|---|---|
| `buildLevel` arma el nivel al azar con el título como semilla. Lo único que pone el autor es la letra. | Nadie puede colocar ni mover una pieza. |
| Hay unas 13 listas sueltas (`segs`, `hazards`, `orbs`, `ringsA`, `pickups`, `slowdowns`, `routes`, `fields`…), cada una con su propio choque, dibujo y rebobinado. | Agregar un objeto obliga a tocar 5 o 6 lugares. |
| Ya hay 9 disparadores (color, alfa, rotar, cámara, mover, pulso, temblor, letra y área), pero actúan sobre el mundo entero y solo son visuales. | No se puede mover una plataforma, apagar un peligro ni cambiar el juego. |
| Tomas de cámara (`shots`), giros del mapa (`turns`) y letreros de sección (`sects`) son disparadores hechos aparte. | Son sistemas paralelos para lo mismo. |
| La velocidad es una sola por nivel (`x = t·v`, en unos 80 lugares). | No puede acelerar en el coro. |
| Los peligros se ponen por distancia y azar, no por compás. Los intermitentes además arrancan en una fase al azar. | Los obstáculos no caen con la música. Es la causa principal de que se sienta menos frenético. |

**Lo bueno que se conserva:** los disparadores no guardan estado (el valor sale solo del tiempo), así que rebobinar no los desordena.

## 2. El modelo

```
Nivel    → canción (tempo y letra) + objetos + disparadores
Objeto   → tipo + tiempo en la canción + altura + propiedades + grupos
Grupo    → un número que junta objetos para que un disparador los controle
```

**La posición se guarda en tiempos de la canción (beats), no en píxeles.** Así, cambiar la velocidad no desincroniza el nivel: cada pieza sigue cayendo en su golpe. La posición en pantalla sale de una sola función, `X(t)`, que suma los tramos de velocidad.

**Cada tipo se define una sola vez, en un catálogo:** nombre, categoría, propiedades (con mínimo, máximo y valor inicial), caja de choque, qué hace al tocarlo y cómo se dibuja. De esa ficha salen solos la paleta del editor, el panel de propiedades, la validación del archivo, el choque, el dibujo y el rebobinado.

**Propiedades comunes a todos:** tiempo, altura, escala, giro, color, capa y hasta 10 grupos.

## 3. Catálogo de objetos

| Categoría | Ya existen | Nuevos |
|---|---|---|
| **Piso** | palabra, plataforma, rampa, frágil, falsa, ruta alta | bloque sólido |
| **Peligros** | columna de ruido, techo, barrido, intermitente | láser con aviso de un compás |
| **Impulsos** | anillo (devuelve el eco) | trampolín (salta solo al pisarlo), nota de salto (se toca en el aire), nota de dash |
| **Puertas** | corriente de aire | velocidad, movimiento, gravedad, tamaño |
| **Recogibles** | nota, nota de ruta, escudo, imán, sobrecarga, rebobinado, tiempo lento | ficha secreta (3 por nivel) |
| **Adorno** | palabras y símbolos de fondo | formas, líneas, ecualizador, texto libre (sin choque) |

**Puerta de movimiento:** cambia cómo sube y baja la bola. El avance sigue amarrado a la canción y todo se juega con el mismo botón, así que sirve con el celular de RASTER.

- **Rodar:** el de hoy.
- **Planear:** mantener sube, soltar baja.
- **Zigzag:** mantener sube en diagonal, soltar baja en diagonal.
- **Voltear:** cada toque invierte la gravedad.

## 4. Disparadores

Todos tienen: tiempo, duración, curva, **grupo objetivo** y **cómo se activan** (al llegar su tiempo, al tocarlos la bola o porque otro disparador los llama).

| Familia | Disparadores | Estado |
|---|---|---|
| **Aspecto** | color, alfa, pulso, letra, área | existen; pasan a funcionar por grupo |
| **Transformar** | mover, rotar, escalar, seguir a la bola | mover y rotar existen para el mundo entero |
| **Cámara** | zoom, desplazar, girar, temblor, toma, giro del mapa | existen repartidos en tres sistemas; quedan en uno |
| **Juego** | prender o apagar grupo, velocidad | nuevos |
| **Lógica** | llamar a otro, repetir cada N tiempos, detener, contar, al azar | nuevos |
| **Sonido** | filtro, golpe | nuevos |

**Reglas de orden:**
1. Se ejecutan por tiempo; si empatan, por capa y luego por orden en la lista.
2. Uno nuevo sobre el mismo canal y grupo corta al anterior y arranca desde lo que se veía.
3. Los que se activan por toque o por llamada quedan en una lista de activaciones con su tiempo. Rebobinar borra las posteriores; no hay otro estado que restaurar.
4. "Al azar" usa una semilla del nivel, así que un rebobinado da el mismo resultado.
5. "Llamar" y "repetir" tienen un tope por compás, para que un nivel ajeno no cuelgue el juego.

## 5. Que se sienta frenético

1. **Obstáculos al compás:** el generador pone peligros y huecos en los golpes y medios golpes, y los intermitentes laten con el bombo.
2. **Velocidad por sección:** el coro acelera y el puente frena, con un golpe de cámara en el cambio.
3. **Más acciones por compás según la energía:** cadenas de trampolín, nota de salto y dash en los momentos fuertes, con descansos entre ellas.
4. **Cambios de movimiento** en los picos de la canción.
5. **Volver más rápido al morir:** hoy el choque, el rebobinado y la cuenta suman de 1,3 a 2,2 s. La meta es menos de 1 s.
6. **Menos avisos de texto durante la partida:** los mensajes comunes pasan a luz y sonido.

Tope de seguridad: dos peligros nunca quedan tan cerca que no haya salto posible. Lo revisa una prueba automática.

## 6. El editor

Dentro de PULSO, en PC con mouse y teclado.

- **Tres modos:** construir, editar y borrar.
- **Abajo:** paleta por categorías. **A la derecha:** propiedades de lo seleccionado. **Arriba:** onda de la canción con la cuadrícula de tiempos.
- **Imán a la cuadrícula:** 1, 1/2, 1/4 y 1/8 de tiempo.
- **Selección múltiple, copiar y pegar, deshacer y rehacer, grupos y capas.**
- **"Generar base":** el generador de hoy llena el nivel y desde ahí se edita. Nadie empieza de cero.
- **"Probar desde aquí"** y **modo práctica** con puntos de control.
- **Verificar:** para publicar hay que pasar el propio nivel completo una vez.
- **Tempo:** se detecta solo y se corrige marcando el ritmo con una tecla.

## 7. Dificultades y canciones

El dueño: "las dificultades igual, redefínelas mejor. Hoy no hay niveles, todos tienen la misma música".

- **Dificultades:** salen de la letra. Cambian la velocidad, cuántas veces se parte cada frase, cuánto se inclina y cuántas palabras se rompen o son falsas.
- **Canciones:** desde la 2.6.0, de fábrica solo salen el tutorial y Find Your Flame; los niveles los pone la gente en la comunidad. Las siete originales siguen en el código como música (`BASES`) para el infinito y para los niveles sin audio propio.
- **Find Your Flame:** el piso es la letra, como en todas. A mano van solo 166 disparadores de luz, cámara, velocidad y secciones, en los golpes de la canción. PULSO no trae la canción ni la letra.

## 8. Archivo y comunidad

`.pulso` versión 2: lo de hoy (título, artista, autor, letra, duración) más tempo, objetos, disparadores y aspecto. Sigue **sin audio**.

- Los niveles de la versión 1 se siguen abriendo: el generador les arma los objetos. Con el generador al compás, sus obstáculos quedan en otros lugares.
- **En la web (D-106):** la tabla `pulso_levels` guarda el mapa en `map` (migración `20261222_pulso_mapas.sql`, aplicada). `apps/landing/pulso-mapa.ts` revisa su forma. El archivo puede pesar hasta 400 KB; Find Your Flame pesa 43.
- Con mapa, la letra es opcional. La lista no trae los mapas: se piden al abrir o bajar un nivel.
- Todo archivo ajeno se valida contra el catálogo: tipos desconocidos fuera, números dentro de su rango y tope de objetos.
- La dificultad de un nivel hecho a mano sale de sus acciones por segundo, no solo de las palabras.

## 9. Etapas

Cada una se puede jugar al terminar.

| Etapa | Qué se hace | Prueba de cierre |
|---|---|---|
| **1. Ordenar** | Separar `index.html` en módulos (`npm run build` los vuelve a juntar en un solo archivo) y pasar todo a catálogo. El juego no cambia. | Los niveles de fábrica salen idénticos antes y después, en las 4 dificultades. Las pruebas de hoy siguen en verde. |
| **2. Al compás** | Obstáculos en el ritmo, velocidad por sección, muerte más corta y menos avisos. | El dueño lo juega y siente la diferencia. |
| **3. Disparadores** | Grupos, activación por toque y por llamada, familias de juego y lógica; cámara unificada. | Un nivel de muestra usa todos. Rebobinar en cualquier punto deja lo mismo. |
| **4. Piezas nuevas** | Trampolín, notas de salto y dash, láser, puertas y los 3 movimientos nuevos. | Cada pieza tiene su prueba y sale en el tutorial. |
| **5. Editor** | Todo el punto 6 y el archivo versión 2. | El dueño arma un nivel, lo guarda, lo cierra, lo vuelve a abrir y lo juega. |
| **6. Comunidad** | Subir y bajar niveles versión 2 en `/pulso/`. | Un nivel hecho en un PC se baja y se juega en otro. |

## 10. Riesgos

- **Rendimiento:** más piezas y disparadores en equipos sin tarjeta gráfica y en proyectores Android. Solo se calcula lo que está cerca de la pantalla y se mide en cada etapa.
- **Tempo mal detectado:** en canciones propias, un tempo errado pondría todo a destiempo. Si la detección no es confiable, el generador se guía por la letra, como hoy.
- **Multijugador** (`PULSO-MULTIJUGADOR.md`): los disparadores por toque son de cada bola; los de tiempo, de todos. Se deja previsto, no se construye aquí.
