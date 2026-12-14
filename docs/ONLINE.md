# Multijugador en línea: cómo se va a armar

Diseño de D-068. Pedido del dueño (2026-12-14): "la estructura para el multijugador online, aunque todavía no se pueda usar". Lo que hay en el código está **apagado**. Lo que falta para encenderlo está al final.

## Qué cuenta como "en línea"

1. **Dos lugares juntos.** Dos paredes, cada una con su RASTER (por ejemplo, un bar en Medellín y uno en Bogotá, o dos casas), juegan la misma partida. Cada pared muestra la partida entera, y cada lugar juega con sus celulares y mandos.
2. **Celulares fuera de la red.** Alguien se une a una pared con datos móviles, sin estar en el wifi del lugar.

Las dos usan las mismas piezas. Lo de siempre, la red local sin internet, no cambia y sigue siendo gratis (D-018).

## Forma

```
 Lugar A (anfitrión)                 nube                    Lugar B (invitado)
 celulares ──> servidor RASTER <──── relé RASTER ────> servidor RASTER <── celulares
               (corre la partida)    (solo pasa              (manda intenciones,
               pantalla A             mensajes)              dibuja las fotos) pantalla B
```

- **El anfitrión manda** (D-002). Uno de los dos servidores corre la partida, igual que hoy. El otro manda **solo intenciones** de sus jugadores (izquierda, derecha, A) y recibe las **fotos** de la partida para dibujarlas. Nunca manda posiciones ni resultados.
- **El relé** es el mismo servidor de RASTER publicado en la nube, con `RASTER_ROLE=relay`. Solo pasa mensajes entre los dos lugares. Hace falta porque los routers de los lugares no dejan entrar conexiones (NAT). No juega y no guarda nada.
- **Supabase** solo guarda la sala publicada: su código, quién la abrió y hasta cuándo dura. El tráfico de la partida no pasa por Supabase (D-018).
- **Para unirse:** el anfitrión muestra un **código de enlace** de 6 letras en su pared. El otro lugar lo escribe en su panel. Las letras se leen de lejos: no hay 0/O ni 1/I/L.

## Lo que ya está (apagado)

`packages/shared/netplay.ts`, con pruebas en `netplay.test.ts`:

- `NetEnvelope`: el sobre de cada mensaje, con número propio, el último número recibido del otro lado y la hora. Los mensajes son `hello`, `intent`, `snapshot`, `ping`/`pong` y `bye`.
- `readEnvelope()`: revisa todo lo que llega de otro lugar. Si la versión es otra, la acción no existe, un nombre es demasiado largo o una foto pasa de 64 KB, el mensaje se descarta y la partida sigue.
- `NetSender`: numera los sobres.
- `makeLinkCode()` y `readLinkCode()`: el código del enlace. Lo escrito se normaliza (minúsculas, espacios y guiones).
- `remotePlayerId()`: en el anfitrión, los jugadores del otro lugar llevan el enlace delante (`r:K7M2Q9:p1`), así nunca chocan con los locales.
- `estimateClock()`: la diferencia de relojes, como NTP. Usa la muestra con menor ida y vuelta.
- `JitterBuffer`: entrega lo que llega en orden y descarta repetidos. Si falta un mensaje, lo da por perdido después de 120 ms: una intención perdida es mejor que una partida trabada.
- `netplayEnabled()`: el interruptor. Solo se enciende con `RASTER_NETPLAY=1`, un relé (`RASTER_RELAY_URL`) y el plan Pro.

## Latencia

- **En el lugar anfitrión no cambia nada:** sus celulares siguen yendo al servidor de la red local, por debajo de 100 ms.
- **En el otro lugar, la latencia sube:** a lo de siempre se suma una ida y vuelta por internet hasta el relé y el anfitrión, entre 40 y 150 ms dentro de un mismo país. Para que no se sienta, el lugar invitado **predice su propio jugador**, igual que hoy la pantalla anticipa con `vx` y `vy`, y corrige cuando llega la foto.
- **Juegos según cómo toleran la latencia:**
  - PULSO y los de turnos aguantan cualquier latencia.
  - Estela y TRAZO aguantan una ida y vuelta moderada.
  - RISCO, de precisión, se juega mejor uno por lugar.
  - Cada juego dirá si acepta jugadores remotos (`online: true` en su descripción).

## Lo que falta para encenderlo

1. El modo relé del servidor (`RASTER_ROLE=relay`): socket.io sin juego, que une dos lugares por el código.
2. Publicar el relé en la nube (Fly.io, Render o un VPS). Es un servicio aparte y **necesita el sí del dueño** y una cuenta.
3. En el anfitrión: aceptar un enlace, crear jugadores remotos con `remotePlayerId` y mandar fotos al relé, a lo sumo 20 por segundo y solo lo que cambió.
4. En el invitado: el panel "Unirse a otro lugar" con el código, el reenvío de intenciones y el dibujo de las fotos con predicción.
5. Una tabla `online_rooms` en Supabase (código, anfitrión, vence a) con RLS. Es una migración y **necesita el sí del dueño** para aplicarla.
6. Encender "Modo Fiesta > Online", que hoy dice "Próximamente".

**Prueba de cierre (cuando se construya):** dos computadores en redes distintas (uno con el celular como módem) juegan una partida de Estela de 5 minutos con 2 jugadores por lado. Nadie se traba, y en el lugar anfitrión la latencia sigue por debajo de 100 ms.
