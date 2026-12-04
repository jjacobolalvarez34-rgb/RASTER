# RASTER — Todo lo que falta

Lista completa, por etapa. Se actualiza cada vez que algo se termina (y la bitácora lo anota).
**Leyenda:** [Claude] lo puede hacer Claude solo · [Dueño] lo tiene que hacer o probar el dueño · [Equipo] necesita equipo (proyector, mini PC, Android) · [Decidir] necesita una decisión del dueño.

## Etapa 1 — Estela (cerrada por decisión, con pendientes)
- ~~[Claude] Poderes (orbes): turbo, fantasma, borrón.~~ Hecho (2026-12-04).
- ~~[Claude] Modo solitario con bots.~~ Hecho (2026-12-04, D-020).
- ~~[Claude] Modos: pareja (dos celulares por mesa) y fantasmas (los eliminados sueltan orbes).~~ Hecho (2026-12-04).
- ~~[Claude] Sonidos cortos de arcade (cuenta, choque, orbe, ganador).~~ Hecho (2026-12-04; se apagan con la M, sin volumen en el panel).
- ~~[Claude] Simulador de proyección (ver la pantalla como se vería en una pared con luz).~~ Hecho (2026-12-04, tecla V).
- ~~[Claude] Mejorar lo visual del juego: brillo en las estelas, partículas en los choques, pantalla de ganador.~~ Hecho (2026-12-04).
- [Claude] **La pared es el nivel** (idea tomada de Wall War, ver `docs/producto/REFERENCIAS.md`): los cuadros, repisas y marcos que se trazan sobre la pared al calibrar se vuelven obstáculos donde la estela choca.
- ~~[Claude] Opcional: mandos Bluetooth leídos por la pantalla~~ Hecho en el modo consola (D-019).
- [Dueño] Prueba de cierre: jugarlo con amigos ("¿piden otra?").

## Etapa 2 — Modo bar (construida)
- [Dueño] Prueba de cierre: 4 horas (`pnpm dev` + `pnpm test:soak`).

## Etapa 3 — Calibración y mapping
- [Equipo] [Dueño] 3a: prueba con proyector (cuadrícula derecha en < 2 min).
- ~~[Claude] 3b: **varias caras** (barra, caja, fondo del DJ), cada una con sus 4 esquinas y su parte del contenido.~~ Hecho (2026-12-04, D-021; lo usa TRAZO).
- [Equipo] [Dueño] 3b: prueba con proyector sobre una caja (2–3 caras, sin luz por fuera).
- [Claude] 3c: malla curva (8×8 puntos movibles) para globos, carpas y columnas, con interpolación suave.
- [Equipo] [Dueño] 3c: prueba sobre un objeto curvo.

## Etapa 4 — RASTER VISUAL (no empezada)
- [Claude] Leer el micrófono del computador y analizar bajos y agudos (Web Audio).
- [Claude] 3 escenas visuales que reaccionan a la música, hechas como **datos** (plantilla + recursos + parámetros, D-011).
- [Claude] Cambio de escena desde el panel y por horario (ej. juegos hasta las 11 pm, visuales después).
- [Claude] Que usen la misma calibración (esquinas, máscaras, caras).
- [Dueño] Prueba de cierre: poner música y que se note el ritmo en la pared sin tocar nada.

## Etapa 5 — Piloto en un bar (no empezada)
- [Dueño] [Equipo] Conseguir el bar, montar, una noche real.
- [Claude] Lista de montaje imprimible, QR para las mesas, guía rápida para el personal del bar.
- [Dueño] Grabar video para el portafolio y anotar qué falló.

## Etapa 6 — RASTER ONE (no empezada)
- [Decidir] **Decidir cómo es la app nativa** (D-010): ¿trae su propio servidor y dibujo (reescribir en Kotlin) o se conecta a un servidor RASTER en la red? ¿Para qué equipos: proyectores Android, Android TV, TV box?
- [Claude] Opción A — mini PC en modo kiosco: arranca directo en RASTER, sin teclado ni pantalla de Windows/Linux; actualizaciones; la clave del operador sin consola (hoy sale en la consola).
- [Claude] Opción B — app nativa Android (sin Capacitor): proyecto, pantalla, servidor o conexión, QR, calibración.
- [Equipo] [Dueño] Probarlo en el equipo real.
- [Claude] Segundo y tercer juego (ideas: carrera de relevos, trivia rápida, "pinta la pared" por equipos).
- [Dueño] Sumar PULSO como juego invitado (pedir al amigo la carpeta del juego y su permiso; guía en `docs/juegos/INVITADOS.md`).

## Etapa 7 — Mapping 3D (no empezada)
- [Claude] Cargar el modelo 3D del objeto (glTF), cámara virtual del proyector, calibración con ≥ 6 puntos (DLT/PnP), render con Three.js.
- [Claude] Efectos 3D: relieve falso, sombras, ilusiones.
- [Equipo] [Dueño] Prueba: maqueta de 5 caras con error de borde < 1 cm.

## Etapa 8 — RASTER Estudio (no empezada)
- [Claude] Editor para que bares, marcas y artistas armen sus artes sin programar: subir logos/imágenes/video, elegir plantilla de efecto, ajustar parámetros, vista previa, programar horario.

## Producto y marca
- [x] **Landing nueva** (2026-12-04): `apps/landing`, muro de LED vivo, secciones que se proyectan al bajar, página de descargas, lista para publicar (ver `apps/landing/LEEME.md`). La vieja en `docs/producto/landing/` queda como referencia.
- [Dueño] Dominio y contacto real para "Quiero una demo" (`VITE_SITE_URL` y `VITE_CONTACT_URL` en `apps/landing/.env`).
- [Claude] **Modo online (versión paga, D-018):** cuentas, suscripción, récords y lugares en la nube, catálogo descargable, jugar fuera de la red local. Con Supabase para cuentas y datos; la partida sigue en el servidor de RASTER.
- [Dueño] Crear el proyecto de Supabase y elegir el proveedor de pagos (cuando toque el modo online).
- [Dueño] Contacto real para "Quiero una demo" (correo, WhatsApp o formulario).
- [Claude] Video promocional con las intros y capturas reales (hay skills de video instaladas).
- [Claude] Fotos/capturas de RASTER funcionando para la web de Mamut Herd.

## Técnicos
- [x] Que Playwright levante `pnpm dev` solo (2026-12-04, con `scripts/dev-e2e.mjs`). Si ya está levantado, lo reutiliza.
- [Claude] Cambiar el cargador de configuración de Vite antes de Vite 9 (hoy `--configLoader runner`).
- [Claude] Que el celular no se apague mientras se juega (necesita HTTPS en la red local).
- [Claude] Empaquetar para producción (build de pantalla y control servidos por el mismo servidor, un solo comando para arrancar en un bar).
