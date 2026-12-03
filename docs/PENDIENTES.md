# RASTER — Todo lo que falta

Lista completa, por etapa. Se actualiza cada vez que algo se termina (y la bitácora lo anota).
**Leyenda:** 🤖 lo puede hacer Claude solo · 👤 lo tiene que hacer/probar el dueño · 🛠️ necesita equipo (proyector, mini PC, Android) · ❓ necesita una decisión del dueño.

## Etapa 1 — Estela (cerrada por decisión, con pendientes)
- 🤖 Poderes (orbes): turbo, fantasma, borrón.
- 🤖 Modos: pareja (dos celulares por mesa) y fantasmas (los eliminados sueltan orbes).
- 🤖 Sonidos cortos de arcade (cuenta, choque, orbe, ganador) con volumen desde el panel.
- 🤖 Simulador de proyección (ver la pantalla como se vería en una pared con luz).
- 🤖 Mejorar lo visual del juego: brillo en las estelas, partículas en los choques, pantalla de ganador.
- 👤 Prueba de cierre: jugarlo con amigos ("¿piden otra?").

## Etapa 2 — Modo bar (construida)
- 👤 Prueba de cierre: 4 horas (`pnpm dev` + `pnpm test:soak`).

## Etapa 3 — Calibración y mapping
- 🛠️👤 3a: prueba con proyector (cuadrícula derecha en < 2 min).
- 🤖 3b: **varias caras** (barra, caja, fondo del DJ), cada una con sus 4 esquinas y su parte del contenido. (Las máscaras ya están.)
- 🛠️👤 3b: prueba con proyector sobre una caja (2–3 caras, sin luz por fuera).
- 🤖 3c: malla curva (8×8 puntos movibles) para globos, carpas y columnas, con interpolación suave.
- 🛠️👤 3c: prueba sobre un objeto curvo.

## Etapa 4 — RASTER VISUAL (no empezada)
- 🤖 Leer el micrófono del computador y analizar bajos y agudos (Web Audio).
- 🤖 3 escenas visuales que reaccionan a la música, hechas como **datos** (plantilla + recursos + parámetros, D-011).
- 🤖 Cambio de escena desde el panel y por horario (ej. juegos hasta las 11 pm, visuales después).
- 🤖 Que usen la misma calibración (esquinas, máscaras, caras).
- 👤 Prueba de cierre: poner música y que se note el ritmo en la pared sin tocar nada.

## Etapa 5 — Piloto en un bar (no empezada)
- 👤🛠️ Conseguir el bar, montar, una noche real.
- 🤖 Lista de montaje imprimible, QR para las mesas, guía rápida para el personal del bar.
- 👤 Grabar video para el portafolio y anotar qué falló.

## Etapa 6 — RASTER ONE (no empezada)
- ❓ **Decidir cómo es la app nativa** (D-010): ¿trae su propio servidor y dibujo (reescribir en Kotlin) o se conecta a un servidor RASTER en la red? ¿Para qué equipos: proyectores Android, Android TV, TV box?
- 🤖 Opción A — mini PC en modo kiosco: arranca directo en RASTER, sin teclado ni pantalla de Windows/Linux; actualizaciones; la clave del operador sin consola (hoy sale en la consola).
- 🤖 Opción B — app nativa Android (sin Capacitor): proyecto, pantalla, servidor o conexión, QR, calibración.
- 🛠️👤 Probarlo en el equipo real.
- 🤖 Segundo y tercer juego (ideas: carrera de relevos, trivia rápida, "pinta la pared" por equipos).
- 👤 Sumar PULSO como juego invitado (pedir al amigo la carpeta del juego y su permiso; guía en `docs/juegos/INVITADOS.md`).

## Etapa 7 — Mapping 3D (no empezada)
- 🤖 Cargar el modelo 3D del objeto (glTF), cámara virtual del proyector, calibración con ≥ 6 puntos (DLT/PnP), render con Three.js.
- 🤖 Efectos 3D: relieve falso, sombras, ilusiones.
- 🛠️👤 Prueba: maqueta de 5 caras con error de borde < 1 cm.

## Etapa 8 — RASTER Estudio (no empezada)
- 🤖 Editor para que bares, marcas y artistas armen sus artes sin programar: subir logos/imágenes/video, elegir plantilla de efecto, ajustar parámetros, vista previa, programar horario.

## Producto y marca
- 🤖 **Rehacer la landing** (no gustó: estructura clásica, fondo vacío, pocos efectos). Nueva: experiencia inmersiva, fondo vivo en toda la página, la página "se proyecta" a medida que se baja, efectos retro de verdad.
- 👤 Contacto real para "Quiero una demo" (correo, WhatsApp o formulario).
- 🤖 Video promocional con las intros y capturas reales (hay skills de video instaladas).
- 🤖 Fotos/capturas de RASTER funcionando para la web de Mamut Herd.

## Técnicos
- 🤖 Que Playwright levante `pnpm dev` solo (hoy hay que levantarlo antes).
- 🤖 Cambiar el cargador de configuración de Vite antes de Vite 9 (hoy `--configLoader runner`).
- 🤖 Que el celular no se apague mientras se juega (necesita HTTPS en la red local).
- 🤖 Empaquetar para producción (build de pantalla y control servidos por el mismo servidor, un solo comando para arrancar en un bar).
