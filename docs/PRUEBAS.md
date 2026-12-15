# RASTER — Cómo se prueba

## 1. En el computador (todos los días)
- `pnpm test`: pruebas de la lógica de los juegos (choques, puntajes, rondas).
- `pnpm test:e2e`: Playwright abre la pantalla y 4 controles simulados, juega una partida completa y revisa que termine bien. También mide la latencia y la imprime, en dos pruebas:
  - **"latencia de RASTER"**: una pantalla y un jugador por socket, sin otros navegadores. Falla si el p95 pasa de 100 ms (la meta). En el equipo de pruebas da p95 de unos 12 ms.
  - **"4 controles"** (`latencia toque→pantalla: mediana … p95 …`): con los 4 controles en navegadores, como en un bar. Falla si la mediana pasa de 50 ms o el p95 de 300 ms. Los 5 navegadores sin tarjeta gráfica se reparten el procesador y dan picos de 150 a 300 ms que son de la prueba, no de RASTER (2026-12-15: con el código de antes también).
  - Las dos se miden con el fondo LED quieto, como en partida. Usa el Chrome instalado. Si `pnpm dev` no está corriendo, Playwright lo levanta solo (`scripts/dev-e2e.mjs`) y lo cierra al terminar; si ya está corriendo, lo reutiliza. El lanzador pone `RASTER_DEMOS=1` para que aparezca la demo Salto (solo para pruebas). Si se reutiliza un `pnpm dev` levantado a mano, hay que levantarlo con esa variable, o la prueba de juegos invitados no encuentra la demo.
- `pnpm lint`: tipos (TypeScript) y estilo (ESLint).
- **Todo con mando** (dentro de `pnpm test:e2e`; sola: `pnpm exec playwright test -g "todo el recorrido solo con mando"`): con un mando simulado (se reemplaza `navigator.getGamepads`, sin hardware) y sin tocar teclado ni mouse, recorre el inicio entero, el catálogo, la Tienda, una partida de Estela con su pausa, Arte, Modo Fiesta (su menú, "Volver" y la sala), Cuenta (con el teclado en pantalla) y Comunidad. Cada parte es un paso con nombre: si algo no se puede hacer con el mando, el informe dice en qué paso. Cuando se agregue una ventana o una opción nueva a la pantalla, sumarla a esta prueba.
- `pnpm test:soak`: **prueba larga** (cierre de la Etapa 2). Con `pnpm dev` corriendo, simula una noche: pantalla, panel y 6 celulares bot que juegan partidas seguidas, un torneo cada 4 partidas, y un celular que se cae y vuelve cada 2 minutos. Mide la memoria del servidor cada 30 s (`/salud`) y la guarda en `.tmp/soak/`. Pasa si el servidor siempre responde, la pantalla nunca se queda más de 3 s sin fotos en plena partida y la memoria no crece más de 40 MB. Dura 4 horas; `SOAK_MINUTES=5 pnpm test:soak` para una versión corta. Mientras corre no hace falta mirar nada.
- `pnpm test:paredes`: **simulador de paredes** de RISCO (D-034, unos 4 minutos). Con la física de verdad, busca cómo pasar cada sala que el generador arma para cada pared de prueba (`packages/games/risco/paredes/`) y cada sala de respaldo. Desde D-066 también recorre el mundo abierto (`world.paredes.ts`: de cada entrada a cada salida, a cada sello y a la bandera, unos 35 s). Correrlo cada vez que se toque la física, el generador, las salas o las escenas del mundo. `pnpm test` solo prueba lo rápido (el grafo de alcanzabilidad).
- Sin proyector: la pantalla se abre en una ventana del navegador o en el televisor por HDMI.

## 2. Con celulares reales (cada etapa)

### Cómo conectarlos
1. `pnpm dev` en el computador. La consola dice la dirección de los controles: `Controles: http://192.168.x.x:5174`.
2. Abrir la pantalla en el computador: `http://localhost:5173` (F11 para pantalla completa).
3. Escanear el QR de la pantalla con el celular, o escribir la dirección que aparece debajo.

Si el celular no abre la página:
- **Firewall de Windows:** la primera vez que corre, Windows pregunta si Node.js puede usar la red. Hay que permitirlo en **redes privadas**. Si se negó, buscar "Permitir una aplicación a través del Firewall de Windows" y marcar Node.js en "Privada" (o permitir los puertos 3001 y 5174).
- **Perfil de red:** la red del computador debe estar como **Privada**, no Pública (Configuración → Red e Internet → la conexión → Tipo de perfil de red).
- **Misma red:** el celular debe estar en el wifi del mismo router (no en datos móviles ni en una red de invitados aislada).
- **IP equivocada:** si el QR muestra una dirección que no es la de la red (por ejemplo una VPN), forzarla con `RASTER_HOST=192.168.x.x pnpm dev` o abriendo la pantalla con `http://localhost:5173/?host=192.168.x.x`.

### Qué revisar
- Computador y celulares en la misma red wifi (o el hotspot del celular).
- Probar con Android y iPhone, y con al menos un celular viejo.
- Medir latencia: el control muestra el ping. Meta < 100 ms.
- Probar desconexiones: bloquear el celular, salir del navegador, apagar el wifi y volver.

## 3. Con el proyector (Etapas 1, 3 y 4)
**Antes de tener proyector: el simulador (D-006).** En la pantalla, la tecla **V** la muestra como se vería proyectada en la pared de un bar: cada vez que se toca cambia la luz del lugar (bar oscuro, bar con luces, luz de día) y a la cuarta se apaga. **Mayús+V** la muestra como desde el fondo del bar (al 40 %: una pared de 3 m vista a 8 m). La pared por defecto es pintada clara; con `?simulador=luces&pared=ladrillo` se abre prendido sobre ladrillo, y soltar una foto de una pared real sobre la ventana (con el simulador prendido) la usa de pared. Abajo a la izquierda dice qué se está simulando. No reemplaza la prueba con proyector: sirve para descartar antes lo que obviamente no se va a leer.

- Cuarto oscuro y luego con una luz prendida (como un bar).
- Pared blanca y luego una pared de color o con textura.
- Distancia: anotar a cuántos metros da qué tamaño de imagen.
- Leer los textos desde el fondo del cuarto. Si no se leen, se agrandan.
- Retraso del proyector: algunos proyectores baratos agregan retraso. Comparar latencia con TV vs. proyector.

## 4. Lista de montaje para un piloto
- [ ] Computador cargado + cargador
- [ ] Proyector + cable HDMI + extensión eléctrica + regleta
- [ ] Router o celular para hotspot (no depender del wifi del bar)
- [ ] Soporte o trípode para el proyector
- [ ] Calibración hecha y guardada antes de abrir
- [ ] QR impreso en las mesas como respaldo (panel del operador > Para imprimir; imprimir de nuevo si el computador cambia de red)
- [ ] Guía rápida del personal impresa (misma página)
- [ ] Celular para grabar
