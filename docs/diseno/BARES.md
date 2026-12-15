# Ideas para bares: datos del lugar, video para redes y liga

Tres ideas para que RASTER le sirva al dueño de un bar más allá de la noche misma (idea de Valo Motion, PENDIENTES). Estado al 2026-12-15:

| Idea | Estado | Necesita |
|---|---|---|
| **Tu lugar en números** (panel de datos) | Construido (D-094) | Nada: es local |
| **Video para redes** al final de la partida | Diseño (abajo) | Probar el costo en un PC sin tarjeta de video |
| **Liga entre bares** | Diseño (abajo) | El modo online (D-018) y al menos dos bares |

## 1. Tu lugar en números (hecho, D-094)

En el panel del operador, debajo de la tabla de la noche. Se puede ver de las últimas 7 o 30 noches:
- partidas, personas distintas, cuántas **volvieron** y la **hora pico**;
- partidas por juego: cuál se juega más;
- partidas por hora, en orden de noche (de la tarde a la madrugada), con la hora pico en rojo;
- noche por noche: partidas y personas.

**Cómo se cuenta:**
- Una partida cuenta cuando termina en SLATER.IO, STICKBRAWL y TANKS TANKS. En los juegos invitados (RISCO, PULSO), cuenta cuando se abren.
- Las personas se cuentan por celular. De cada uno se guarda solo una huella (los 12 primeros caracteres del SHA-256 del id del celular con una sal fija): sirve para contar y para saber si volvió, no para saber quién es. No se guardan nombres.
- La noche cambia a las 6 a. m., igual que la tabla de la noche. Se guardan unas 90 noches en `estadisticas.json`, en la carpeta de datos. Nada sale del computador. El operador puede borrarlo todo.

**Para venderlo:** "¿a qué hora se llena?, ¿qué juego gusta?, ¿vuelve la gente?". Son tres preguntas que un dueño de bar se hace y hoy no puede contestar.

**Después:**
- exportar a CSV;
- comparar esta semana con la anterior;
- con la cuenta Pro, verlo desde el celular fuera del bar (necesita la nube).

## 2. Video para redes (diseño)

Al terminar una partida, la pantalla ofrece un clip corto (10 a 15 s) de la mejor jugada, vertical, con la marca y el nombre del bar, listo para subir a Instagram o TikTok.

**Cómo, sin tarjeta de video:**
- **No grabar la pantalla todo el tiempo.** Grabar con `MediaRecorder` sobre el canvas pesa en un PC débil y subiría la latencia (meta < 100 ms).
- **Repetición desde los datos.** Los juegos ya mandan su estado en cada tick. La pantalla guarda los últimos 15 s de estado (poca memoria) y, solo cuando alguien pide el clip, los vuelve a dibujar fuera de la pantalla, a 30 cuadros y en vertical, y los codifica con `VideoEncoder` (WebCodecs). Si el aparato no da, el clip se arma más lento, con una barra de avance, sin afectar la partida siguiente.
- **Cómo llega al celular:** un QR en la pared baja el clip desde el servidor local (`/clip/<id>.mp4`, borrado a los 30 min). Sin internet.

**Primero medir:**
- cuánto tarda en codificar 15 s a 1080×1920 en este PC;
- si SLATER.IO se puede volver a dibujar solo desde su estado (las estelas sí; las partículas no hace falta que sean idénticas).

**Ojo:**
- nada de caras ni nombres reales en el clip sin que el jugador lo elija;
- el nombre del bar sale del panel.

## 3. Liga entre bares (diseño)

Varios bares con RASTER juegan una temporada: cada noche, sus mejores puntajes suben a una tabla común. Al final de la temporada hay un premio que pone el organizador (Mamut Herd o una marca).

**Cómo:**
- Usa lo que ya existe: los resultados en la nube (D-061) y el lugar en la nube (D-060). Un bar se inscribe con su cuenta Pro y su lugar.
- **Juego de liga:** uno que no dependa del tamaño de la pared, para que sea justo entre bares. SLATER.IO con un tamaño de arena fijo es el candidato. STICKBRAWL depende de la caja y la pared de cada lugar.
- **Puntaje:** el ganador de cada partida suma para su bar; también cuenta cuántas personas distintas jugaron esa noche, para premiar el ambiente y no solo a un experto.
- **Trampas:** el servidor manda, así que los resultados salen del servidor del bar y no del celular. Igual hace falta firmar los envíos con la cuenta del bar y descartar noches raras (300 partidas en una hora).
- En la pared, una pantalla de "Liga" entre partidas: el puesto del bar y el de los bares cercanos.

**Necesita:**
- el modo online terminado;
- reglas escritas (temporada, premios, qué pasa si un bar se cae a la mitad);
- al menos dos bares que quieran probarlo.

Va después del piloto en un bar real.
