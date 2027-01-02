# Salas de DAKART y APAGÓN por internet

**APAGÓN** (D-209) entra por `/ciudades/CODIGO`. Ahí la sala lleva la partida entera y guarda el mundo cada minuto mientras se juega; está en `src/ciudad.ts`. Lo que sigue es de DAKART.

Un programa pequeño que corre en Cloudflare y reparte los mensajes entre quienes juegan desde casas distintas. Usa las mismas reglas que las salas en red local (`packages/games/derrape/room.ts`). De las carreras no guarda nada. Solo mantiene la lista de salas abiertas, con el apodo de quien manda, y la limpia sola cuando se cierran.

**Sin publicarlo, DAKART con amigos funciona igual en red local y por VPN.**

## Publicarlo (una sola vez, lo hace el dueño con su cuenta de Cloudflare)

1. Abre una terminal en esta carpeta, `apps/sala`.
2. Escribe `pnpm publicar`. La primera vez se abre el navegador para que entres a tu cuenta y autorices.
3. Al terminar muestra una dirección parecida a `https://raster-sala.TU-CUENTA.workers.dev`. Cópiala.
4. Dile al juego dónde quedó la sala:
   - **En la web:** Cloudflare Pages, proyecto de RASTER, Settings, Environment variables. Agrega `VITE_SALA_URL` con esa dirección y vuelve a publicar.
   - **En la app:** agrega la línea `VITE_SALA_URL=` con esa dirección al archivo `.env.local` de la raíz antes de compilar.
5. En DAKART, "Con amigos" muestra "Crear sala por internet".

Para que el botón "Copiar enlace" también funcione desde la app, `VITE_SITE_URL` debe tener la dirección de la web. Sin ella se comparte el código.

## Probarlo en este computador

`pnpm probar` lo levanta en `http://localhost:8787`, sin cuenta.

## Cuánto aguanta el plan gratis

Cloudflare da 100.000 peticiones al día, y cada 20 mensajes recibidos cuentan como una. Cada carro manda 15 por segundo, así que un carro gasta unas 2.700 peticiones por hora: alcanza para unas 37 horas de carro al día (cuatro amigos, unas nueve horas). Al pasarse, las salas dejan de responder hasta el día siguiente; no cobra. Datos de la [página de precios de Cloudflare](https://developers.cloudflare.com/durable-objects/platform/pricing/).

## Eventos (D-151)

`pnpm publicar` le pasa al servidor la dirección y la clave pública de Supabase que están en `.env.local`; de ahí lee los eventos programados. Si faltan, las salas funcionan igual, sin eventos. La tabla (`supabase/migrations/20261226_dakart_eventos.sql`) está aplicada desde el 2026-12-26. Un evento nuevo tarda hasta un minuto en salir en el juego.

## Quienes miran

- Cada sala acepta 20 jugadores (D-146) y 30 espectadores. Con 20 corriendo se gastan unas 36.000 peticiones por hora de las 100.000 diarias gratis: unas 2,7 horas de carrera llena al día. Lo que sale hacia ellos no se cobra: un espectador cuesta unas pocas peticiones por hora.
- `GET /sala/abiertas` da la lista de carreras abiertas. Cada sala avisa al cambiar y cada minuto; el menú pregunta cada 15 segundos mientras está abierto.
- Una carrera contra la máquina gasta como un solo carro, y solo mientras alguien la mira.
