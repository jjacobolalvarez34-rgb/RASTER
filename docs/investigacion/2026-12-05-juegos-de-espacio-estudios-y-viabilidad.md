# Investigación: ¿ya existen los "juegos de espacio"? ¿Es viable? (2026-12-05)

Pedido del dueño: buscar si ya hay estudios, prototipos o productos de juegos proyectados sobre espacios reales, y si RASTER (y su consola) es viable.

**Resumen en una línea:** la idea está muy estudiada y probada desde hace más de 25 años; los productos **para el hogar** han fracasado y los que venden **a lugares** (con servicio de suscripción y contenido) están creciendo. RASTER es viable si sigue ese segundo camino.

---

## 1. Investigación académica (la idea existe desde 1998)

| Trabajo | Año | Qué hizo | Fuente |
|---|---|---|---|
| *Spatially Augmented Reality* (Raskar, Welch, Fuchs, UNC) | 1998 | Propone el paradigma: objetos virtuales dibujados directamente sobre el espacio físico, no en un casco. | https://web.media.mit.edu/~raskar/UNC/Office/0~IWAR_SAR.pdf |
| *Spatial Augmented Reality* (libro, Bimber y Raskar) | 2005 | El libro de referencia del área. | https://pages.cs.wisc.edu/~dyer/cs534/papers/SAR.pdf |
| Social immersive media (Snibbe, CHI) | 2009 | 10 años de instalaciones con cámara y proyector en museos; define la proyección interactiva como medio **social**, con el cuerpo y sin aparatos encima. | https://projects.csail.mit.edu/hci-reading/papers/snibbe-CHI09.pdf |
| IllumiRoom (Microsoft Research) | 2013 | Luz proyectada alrededor del televisor que saca el videojuego de la pantalla al cuarto; se calibra sola. | https://cacm.acm.org/research/illumiroom |
| The Rooms / Lykta (Interactive Institute, Suecia) | 2013 | Juego cooperativo de terror con realidad aumentada proyectada; sugieren un tipo nuevo de inmersión, la **inmersión espacial**. | https://gup.ub.gu.se/file/128205 · https://publications.lib.chalmers.se/records/fulltext/235666/235666.pdf |
| RoomAlive (Microsoft Research) | 2014 | Unidades proyector + cámara de profundidad que convierten cualquier cuarto en juego y **adaptan el contenido a cualquier cuarto**. | https://www.microsoft.com/en-us/research/project/roomalive/ |
| i.Ge (ACM) | 2015 | Una cámara reconoce objetos reales y los vuelve plataformas. | (ya en `2026-12-04-arte-mapping-y-skills.md`) |
| Projector Games (Penn State VAR Lab) | 2026 | Juegos en el piso calibrados con homografía + Kinect. | https://var.psu.edu/2026/05/19/projector-games-interactive-projection-systems/ |

**Conclusión:** la ciencia está hecha. Lo que hace RASTER (homografías, varias caras, calibración, juego social) está bien documentado y es público: no hay que inventarlo, hay que **empaquetarlo bien**.

## 1b. Juegos que cruzan superficies y cambian de perspectiva (el "mundo plegado")

La idea del dueño: no solo varias superficies sueltas (cada cuadro de la pared como un portal, que sigue siendo 2,5D), sino que **el personaje pase de la pared a la mesa y la perspectiva del juego cambie** con el plano: en la pared se ve de lado (con gravedad hacia abajo), al cruzar el borde y caer a la mesa se ve desde arriba. Sin hologramas: con la geometría real.

**Ya se demostró en investigación:**
- **RoomAlive (Microsoft, 2014)**: el sistema detecta superficies planas como paredes y piso y adapta el contenido a cada una (por ejemplo, los robots enemigos solo aparecen en el piso). En una de sus demos, un personaje 3D controlado con mando **trepaba muebles y caminaba por las paredes**. Fuentes: https://core.ac.uk/download/357276336.pdf · https://siliconangle.com/2014/10/07/microsoft-is-thinking-outside-the-xbox-with-roomalive/
- **Beamatron (Microsoft, 2012)**: proyector con Kinect sobre una cabeza motorizada; un carro de juguete hecho de luz se maneja por el piso, choca con obstáculos reales y sube rampas reales. Fuente: https://www.microsoft.com/en-us/research/publication/steerable-augmented-reality-with-the-beamatron/
- **Tee Ken Ng**: plataformero sobre notas adhesivas, libros y un cuadro reales (ya en `2026-12-04-arte-mapping-y-skills.md`).

Nadie lo ha convertido en producto. Ambos de Microsoft usaban cámaras de profundidad y quedaron como prototipos.

**Cómo llevarlo a RASTER, por niveles:**

| Nivel | Qué es | Qué necesita | Dónde está en el ROADMAP |
|---|---|---|---|
| A. Superficies sueltas / portales | Cada cuadro es una superficie; el personaje salta de una a otra por "portales". Sigue siendo 2,5D. | Una homografía por superficie. | Ya existe (D-021). |
| **B. Mundo plegado** | Las superficies están **conectadas por sus bordes reales** y cada una sabe si es **pared, piso o mesa**. El personaje cruza el borde y el juego cambia de vista y de gravedad: de lado en la pared, desde arriba en la mesa. | Las esquinas compartidas entre caras (ya se "pegan" en D-021) dan los bordes; el operador etiqueta cada cara como vertical u horizontal. **No hace falta un modelo 3D completo.** | Nuevo: entre 3b y 7. |
| C. 3D completo | Mundo 3D renderizado desde el punto de vista del proyector: objetos con volumen, sombras falsas, cosas que "salen" de la pared. | Modelo 3D del lugar + matriz de proyección (Etapa 7). | Etapa 7. |

**La regla de perspectiva (importante para un lugar con mucha gente):**
- Lo que se dibuja **pegado a la superficie** (como pintura o un sticker: personajes planos, plataformas, caminos) se ve bien desde cualquier lugar del bar. → Es la base del nivel B y funciona para un grupo.
- Lo que finge **salir de la superficie** (profundidad falsa, un hueco en la pared, algo que flota) solo se ve bien desde un punto. → Úsese para momentos puntuales pensados para la cámara del video o para un punto de vista marcado, no para el juego normal.

**Referencias de diseño de juego (inspiración de mecánicas, no de arte):** juegos donde el personaje se vuelve dibujo en la pared o donde girar la perspectiva es la mecánica (por ejemplo *Fez* o *The Legend of Zelda: A Link Between Worlds*). En RASTER el giro de perspectiva no lo decide el jugador: lo dicta el espacio real.

## 2. Intentos para el hogar (aprender de los fracasos)

| Producto | Qué pasó | Lección para RASTER |
|---|---|---|
| **Lightform** (San Francisco, 2014–2022) | La fundaron investigadores que venían de Disney Imagineering y de IllumiRoom/RoomAlive. Hacía un aparato con cámara que escaneaba el espacio y simplificaba el mapping. Levantó cerca de 7,8 millones de dólares. En febrero de 2022 anunció que dejaba de fabricar hardware y cerró. Fuentes: https://lightform.com/?p=3093 · https://landuyt.illinois.edu/news/17909 | Tenía la tecnología correcta (escaneo automático) pero vendía **una herramienta para creadores**, no una experiencia lista. Hardware propio + clientes que tenían que crear su propio contenido = difícil de sostener. |
| **Sony Xperia Touch** (2017) | Proyector con Android que convertía la mesa o la pared en pantalla táctil. Costaba £1.299 en Reino Unido, con solo 100 lúmenes; las reseñas dijeron que era una curiosidad cara y oscura. Descontinuado. Fuentes: https://www.techadvisor.com/review/sony-xperia-touch-hands-on-review-3655373 · https://www.phonearena.com/reviews/Sony-Xperia-Touch-Android-projector-Review_id4363 | Un aparato caro sin una razón clara para usarlo (sin catálogo de "algo que solo se puede hacer así") no se vende. |
| **Proyectores con miles de juegos retro** (Amazon, 100–175 USD) | Se venden mucho, pero son emuladores; compiten solo por precio. | Si RASTER ONE es "proyector + juegos", pierde. |

## 3. Negocios que sí funcionan (todos venden a lugares)

| Empresa | Qué hace | Tamaño | Modelo | Fuente |
|---|---|---|---|---|
| **Valo Motion** (Finlandia, desde 2016) | Juegos proyectados en muros de escalar y trampolines. Nació de investigación en la Universidad de Helsinki. | 1.650+ instalaciones en 80+ países, 300.000+ partidas al día. | Venta a parques y gimnasios + **plan de servicio obligatorio (suscripción)**; sin personal, sin cascos ni mandos; panel de uso y retorno para el operador; videos para compartir en redes; liga de competencias entre lugares. | https://www.valomotion.com/llms.txt · https://blooloop.com/directory/valo-motion/ |
| **Lü Interactive** (Quebec, desde 2017) | Pared proyectada + cámara 3D que la vuelve táctil, para gimnasios de colegios. | 1.400+ unidades en 35 países (dato de 2022). | Venta a colegios y centros comunitarios, con contenido educativo. | https://www.thegazette.com/?p=350949 · https://play-lu.com/education/ |
| **Lumo Play** | Software de pisos y paredes interactivas, solo software. | 30.000+ instalaciones activas. | Licencia de software sobre el hardware del cliente. | (ya citado en el chat de RASTER) |
| **Le Petit Chef** (Skullmapping, Bélgica) | Un chef animado de 6 cm proyectado sobre la mesa y el plato en restaurantes y hoteles. | 128+ lugares en 40+ países, 2,5 millones de comensales. | Licencia del show a restaurantes y hoteles. | https://landers.lepetitchef.com/3 |
| **Activate** (Canadá, desde 2019) | Salas de "videojuego en vivo" (muros que responden, láseres, pisos). No es proyección pura, pero es la misma idea: el espacio es el juego. | 75+ locales; 958 % de crecimiento de ingresos entre 2022 y 2025; 10 millones de visitas. | Locales propios y socios. | https://gamesbeat.com/activate-the-fastest-growing-gaming-company-on-deloittes-fast-50-list-doesnt-make-video-games-for-screens/ · https://playactivate.com/media/228/ |

**Advertencia:** Lighthouse Immersive (shows de proyección gigantes en gira) se declaró en quiebra en 2023; la lectura del sector fue que **solo visuales grandes no bastan**. Fuente: https://invidis.com/sixteen-nine/2023/08/01/touring-projection-mapping-show-firm-lighthouse-immersive-files-for-bankuptcy-protection/ → RASTER VISUAL sola es débil; con juego e interacción es fuerte.

## 4. El mercado que empuja: "competitive socialising"

- En Reino Unido se llama *competitive socialising* (bares y locales donde se compite jugando: dardos, minigolf, ping pong, bolos). Ha sido uno de los motores de crecimiento de la hostelería mientras los bares nocturnos tradicionales y las discotecas siguen cayendo. Fuente: https://tutor2u.net/economics/blog/how-competitive-socialising-is-reviving-the-post-covid-uk-hospitality-sector
- Mintel (2023): la generación Z ya es más propensa a participar en un juego social de entretenimiento que a ir al pub a tomar. Fuente: https://store.mintel.com/report/uk-competitive-socialising-market-report-2023
- Mintel (2026): la mitad de los participantes de 16 a 34 años dicen que perder les quita ganas de repetir → los juegos deben ser divertidos aunque pierdas (rondas cortas, revancha inmediata, azar). Fuente: https://store.mintel.com/report/uk-competitive-socialising-market-report

Estos datos son de Reino Unido y Norteamérica; no encontré cifras equivalentes para Colombia o Latinoamérica.

## 5. ¿Es viable RASTER?

**Para lugares (Modo Fiesta): sí.** Es el camino probado: Valo Motion, Lü, Le Petit Chef y Activate venden experiencias de espacio a lugares y crecen. Ninguno se enfoca en bares nocturnos con el celular como control: ese hueco sigue libre.

**Para el hogar / consola: todavía no como aparato.** Los dos intentos más serios (Lightform y Xperia Touch) cerraron, y los baratos compiten solo por precio. Como **software** sobre proyectores que la gente ya tiene, sí tiene sentido probarlo (riesgo bajo).

## 6. Qué copiar de los que funcionan (para el ROADMAP)

1. **Servicio por suscripción obligatorio** (Valo): equipo + soporte + contenido nuevo, mes a mes. Confirma el modelo de mensualidad para bares.
2. **Sin personal**: que funcione solo toda la noche (ya es la meta de la Etapa 2).
3. **Video para redes automático** (Valo): al final de una partida, guardar la mejor jugada y ofrecerla con un QR para descargar. Es marketing gratis desde cada bar. **Idea nueva para RASTER.**
4. **Liga entre lugares** (ValoLeague): ranking entre bares con el modo online (D-018). **Idea nueva.**
5. **Datos para el dueño** (Operations Hub de Valo): cuántas partidas, a qué hora, cuántos jugadores. Es el argumento para renovar la suscripción. **Idea nueva.**
6. **Juegos donde perder también es divertido** (Mintel): rondas cortas, revancha inmediata.
7. **No empezar por el hardware** (Lightform, Xperia Touch).
8. **Visuales solas no bastan** (Lighthouse): el juego y la interacción son el centro.

---

*No es asesoría financiera. Las cifras de empresas son las que ellas mismas publican.*
