# APAGÓN: el tráiler que explica el juego

Una frase por escena, y en pantalla pasa exactamente lo que dice la frase. Dura 90 segundos. El de antes (`APAGON-trailer-2.mp4`) se queda como video de ambiente.

| Segundo | Se ve | Letrero |
|---|---|---|
| 0 | Una ciudad grande, de noche, toda prendida | Esta ciudad la levantas tú. |
| 5 | La oscuridad la cruza, sector por sector | Y se puede apagar entera. |
| 10 | El nombre hecho con edificios, a oscuras, con una sola ventana prendida | Un juego de construir ciudades. |
| 13,5 | Se pone una casa y se construye | Pones una casa. Llega gente. |
| 20 | Cuatro obras seguidas | La gente pide agua, comida, luz y trabajo. |
| 27,5 | El panel de un edificio | Cada edificio necesita a los otros. |
| 34 | Caen tres plantas y la ciudad se apaga | Si una planta cae, puede tumbar a las demás. |
| 41 | El mercado, con sus precios | Vende lo que te sobra. Compra lo que te falta. |
| 47,5 | La cámara sube hasta ver las cuatro ciudades | Otras tres ciudades quieren ganarte. |
| 54 | Llega una carta y se contesta | Te proponen tratos. Tú decides. |
| 61 | La misma ciudad en sus cuatro etapas | De caserío a metrópoli, en cuatro etapas. |
| 69,8 | La tabla de las cuatro ciudades | Una partida: unos 40 minutos. |
| 76,5 | De una ciudad a la vecina | Juega solo o con hasta tres amigos en línea. |
| 82 | El nombre | Juégalo gratis en tu navegador |

**Música:** las piezas del juego que al dueño le gustaron (Paso 274), una por etapa.

**Para rehacerlo:** con la pantalla de desarrollo abierta, `TOMAS=explica-tomas.js SALIDA=.tmp/ap/ex node scripts/apagon/trailer.mjs grabar` y después `python scripts/apagon/explica-montaje.py`.
