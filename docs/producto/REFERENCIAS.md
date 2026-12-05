# Referencias: Wall War (May Bros Studio) y Nug of War

Más referencias (Beam, Tee Ken Ng, i.Ge, patentes) y la respuesta a "¿ya existe? ¿es escalable?": `docs/investigacion/2026-12-04-arte-mapping-y-skills.md`.

Revisado el 2026-12-03. Fuentes: maybrosstudio.com, wallwar.app y github.com/terpenesalad/nug-of-war.
No se encontró la ficha de Wall War en la App Store de EE. UU. con la búsqueda; el sitio de May Bros dice que es gratis allí.

## Wall War (May Bros Studio, por Josh)
- **Qué es:** juego de pelea de fiesta con física de muñecos de trapo, proyectado en una pared. "Turn any wall into a fighting arena".
- **Cómo se arma (3 pasos):** 1) conectar el iPhone al proyector con cable USB-C o Lightning a HDMI (cualquier proyector HDMI); 2) tocar alrededor de los cuadros, repisas y marcos de la pared: **se vuelven plataformas y coberturas**; 3) agarrar un control y pelear.
- **Plataforma:** solo iPhone ("iOS primero por ARKit y por la salida a proyector del iPhone"). Android "quizás después".
- **Controles:** mandos de Xbox o PlayStation, obligatorios. "Modo solo táctil" está en su lista de pendientes.
- **Modos:** peleas locales de 1 a 4; zombis sin fin en cooperativo; armas (espadas, granadas, lanzacohetes), bloqueo y contraataque con buen tiempo, rondas con variantes (jetpacks, peligros).
- **Lo que planean:** mejor configuración en el celular, más armas y variantes, **multijugador online**, más interacción propia del proyector, **aparatos físicos para la pared y cajas de luz**.
- **Tono de marca:** "Pass the controllers. Everyone screams.", "Four controllers + one wall = chaos.", "iPhone + projector = party chaos.", "Ready to punch your wall?", "Built by an indie dev."
- **Precio:** gratis (según May Bros). En la web aparece a la vez "ya disponible" y "únete a la beta de TestFlight".

## Nug of War (copia abierta de Wall War, para Android y Windows)
- Corre en celulares, TV box, proyectores Android y Windows. La APK se baja de GitHub; en TV box, con una app de descargas o una memoria USB.
- **Configurar la pared:** se dibujan cajas sobre la pared con el mando o el dedo. Las líneas delgadas son repisas que se atraviesan saltando; las cajas gruesas son bloques para pararse o esconderse. Guarda hasta 3 paredes, con deshacer.
- Consejos que da: trazar el borde de arriba de la repisa, dejar una lámpara prendida para ver la pared, volver a trazar si se mueve el proyector.
- **Modo proyector:** fondo negro puro, para que solo el juego ilumine la pared.
- Mandos Bluetooth (Xbox, PlayStation, 8BitDo, genéricos): el primero que aprieta un botón es el jugador 1. También teclado compartido y dos jugadores táctiles.
- Windows: instalador o zip portable; avisa de SmartScreen ("Más información, Ejecutar de todas formas"). F11 para pantalla completa.

## Qué le sirve a RASTER
1. **Ventaja clara de RASTER: el celular es el control.** Wall War exige mandos; nosotros no pedimos nada más que escanear un QR, y entran hasta 6 mesas. Hay que decirlo en la landing.
2. **"La pared es el nivel"** (lo más valioso): RASTER ya dibuja máscaras sobre la pared al calibrar (Etapa 3b). El siguiente paso natural es que lo trazado sea parte del juego: en Estela, los cuadros y repisas trazados serían obstáculos donde la estela choca. Se suma a PENDIENTES.
3. **Celular + cable HDMI al proyector** es exactamente el caso de la app de Android (la pantalla sale por el cable y el celular queda como panel). Confirma el camino de D-017.
4. **Mandos Bluetooth como extra:** la pantalla puede leer mandos con la API de gamepad del navegador (sin instalar nada) para quien los tenga. Va a PENDIENTES como opcional.
5. **Modo proyector negro:** en partida el fondo ya es negro; el afiche de espera ilumina la pared a propósito (es el gancho). Mantenerlo así.
6. **Distribución:** como Nug of War, publicar la APK y el exe en la página de descargas (D-018) y explicar el aviso de SmartScreen y "orígenes desconocidos" en Android.
7. **Online y cosas físicas** están en su lista de pendientes: el modo online de pago de RASTER (D-018) va en la misma dirección.

---

# Más referencias (2026-12-05)

## dfifty — "The Bubba Crook" (Instagram, 2026)
- **Qué es:** mapping artístico sobre la esquina de un cuarto y sobre globos: cuadrículas de neón con íconos dibujados a mano, círculos de color sobre cada globo.
- **Cómo lo hace:** After Effects + Photoshop, con un proyector láser Valerion en trípode. Ajusta cada cuadrícula arrastrando sus 4 esquinas (*Corner Pin*) mirando la pared en vivo; una cuadrícula por plano; máscaras negras alrededor de los globos.
- **Qué nos enseña:**
  - El proyector puede estar en cualquier ángulo: la homografía por plano lo compensa (lo que ya hace RASTER).
  - Su contenido es video pre-renderizado: si algo se mueve, hay que volver a ajustar y exportar. RASTER lo hace en vivo, desde el celular, y se puede jugar encima.
  - Falta en el trazado de RASTER la forma **círculo/óvalo** (globos, objetos redondos).
  - Dibujos simples de líneas brillantes sobre negro se ven muy bien proyectados (confirma D-023).

## Laser Dance (Thomas Van Bouwel, Meta Quest 3)
- **Qué es:** juego de realidad mixta que convierte el cuarto en un circuito de láseres; analiza la forma del cuarto y calcula cada nivel para ese cuarto.
- **Qué nos enseña:** es el mejor ejemplo de **generación de niveles a partir del espacio real** (en gafas). Su creador construyó herramientas para simular cuartos porque los niveles adaptativos fallan en distribuciones raras → RASTER necesita un **simulador de paredes**.
- Fuente: https://roadtovr.com/designing-mixed-reality-apps-dynamic-spaces-laser-dance-case-study/

## Valo Motion (ValoClimb, ValoJump)
- **Qué es:** juegos proyectados en muros de escalar y trampolines, vendidos a parques con plan de servicio obligatorio.
- **Qué nos enseña:** modelo de negocio probado para lugares (suscripción, sin personal, datos de uso para el dueño, video automático para redes, liga entre lugares).
- Fuente: https://www.valomotion.com/llms.txt
