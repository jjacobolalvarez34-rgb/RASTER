# RASTER — Visión

> **No hacemos juegos para pantallas. Hacemos juegos para espacios.**

Este documento dice hacia dónde va RASTER y por qué. Cuando una decisión de producto, diseño o arquitectura no esté clara, se decide a favor de esta visión. Si algo de aquí cambia, se registra en `DECISIONES.md`.

---

## 1. Qué es RASTER

RASTER es una **plataforma de juegos y arte para espacios**: convierte paredes, objetos y lugares en superficies de juego con un proyector, y los celulares de la gente en controles.

No es un juego. No es un proyector con juegos. Es el sistema que hace que **cualquier lugar se vuelva jugable**: un bar, una fiesta, una sala, un cuarto.

## 2. La categoría y cómo se llama

Lo que hace RASTER tiene nombre técnico: **realidad aumentada espacial** (*Spatial Augmented Reality*, SAR), o **realidad aumentada proyectada**. Es la realidad aumentada en la que las imágenes se proyectan directamente sobre los objetos y superficies reales, en vez de verse en unas gafas o en un celular. Su gran ventaja es que **varias personas ven lo mismo al mismo tiempo, sin ponerse nada**.

Referentes en investigación: el libro *Spatial Augmented Reality* (Bimber y Raskar, 2005); IllumiRoom (2013) y RoomAlive (2014) de Microsoft Research, que convertían un cuarto entero en un juego con proyectores y cámaras; trabajos académicos de "juegos de realidad aumentada proyectada" desde 2013.

Cómo lo decimos en RASTER:

| Para quién | Cómo lo llamamos |
|---|---|
| La gente, los bares, redes sociales | **Juegos para espacios** ("la pared es el juego") |
| Inversionistas, prensa, universidades | **Realidad aumentada proyectada** / *spatial AR gaming* |
| Dentro del equipo y en el código | **Juegos de espacio**: juegos cuyo nivel, reglas o forma dependen de la superficie real donde se proyectan |

Un juego de espacio cumple al menos una de estas:
- Usa la **forma real** del lugar (objetos trazados, caras de una caja, esquinas) como parte del nivel.
- Está pensado para el **tamaño de una pared** y para **varias personas** a la vez.
- **No se podría jugar igual en un televisor.**

Si un juego se juega igual en un televisor, puede estar en RASTER (los juegos invitados, por ejemplo), pero no es lo que nos define.

## 3. Por qué ahora

- **La proyección está entrando a las casas.** Los proyectores láser de tiro ultracorto ("Laser TV") son un mercado que se estimó en unos 4.200 millones de dólares en 2025, con proyecciones de crecimiento fuerte hacia 2034, y en China ya se venden como "televisores sin pantalla". Cada vez más proyectores traen Android adentro.
- **Todos tienen un control en el bolsillo.** El celular ya es el mando: entrar con un QR, sin instalar nada.
- **Hacer contenido es más barato que nunca**, con IA y herramientas por código.
- **Nadie lo ha empaquetado para los lugares.** La mecánica de jugar sobre la pared ya existe (Wall War, Nug of War, Beam, IllumiRoom, RoomAlive), pero son demos, juegos sueltos o productos para la casa. Nadie tiene la plataforma completa para que un bar, una fiesta o una casa lo usen sin saber de mapping.

## 4. Qué nos hace distintos (y qué no)

**No nos diferencia la mecánica.** "Trazar la pared y que sea el nivel" ya existe y es fácil de copiar. No se vende como si fuera única.

**Nos diferencia el paquete completo:**
1. **El celular es el control**, por QR, sin instalar nada, hasta 6 mesas o más.
2. **Un catálogo que crece**: juegos propios (Estela, TRAZO), juegos invitados (PULSO) y, después, juegos y artes de otros.
3. **Modos pensados para cada lugar**: Modo Fiesta (bares y eventos: torneo, tabla de la noche, panel del operador) y Modo Consola (casa: catálogo, mandos, cuenta).
4. **Funciona sin internet** y en cualquier aparato (computador, Android, proyector con Android).
5. **Varias superficies a la vez**: pared, caras de una caja, objetos trazados, y más adelante 3D.
6. **Fácil de montar**: calibrar y trazar debe tomar minutos, no horas, y sin saber de mapping.
7. **El nivel nace del lugar**: apuntas, tomas una foto y RASTER entiende el espacio y cada juego arma su nivel (`diseno/ESCANEO-Y-GENERACION.md`). El primero es RISCO. En gafas ya existe (Laser Dance); en proyección para grupos, nadie lo tiene.
8. **El mundo se dobla con el espacio**: el personaje pasa de la pared a la mesa y la vista cambia con el plano real (`juegos/MUNDO-PLEGADO.md`, modo de RISCO).

**Lo que NO somos:**
- No somos "un proyector con 30.000 juegos retro". Eso ya se vende por 100 dólares y no es nuestra pelea.
- No somos un estudio de mapping para fachadas que cobra por show (aunque podemos hacer shows).
- No somos una copia de Wall War: ellos son un juego; nosotros, la plataforma.

## 5. Principios de producto

Cuando haya que decidir algo, estos principios mandan (en este orden):

1. **Lo real es el nivel.** El juego se adapta al lugar, no el lugar al juego. Primero lo que hay en la pared; lo inventado es respaldo (D-023).
2. **Social primero.** Se juega en grupo y se mira en grupo. Quien no juega también debe entender qué pasa.
3. **Entrar en 10 segundos.** Escanear, nombre, jugar. Sin registro, sin descargar nada.
4. **Funciona sin internet.** Lo online es una capa de pago encima, nunca un requisito (D-018).
5. **Un núcleo, muchos aparatos.** El mismo RASTER en computador, Android, proyector y web (D-017).
6. **Catálogo abierto.** Otros pueden traer juegos (D-016) y artes (D-011) sin reescribir RASTER.
7. **Se ve brutal proyectado.** Contraste, luz, legibilidad de lejos y la marca RGB. Si no se ve bien en una pared real, no está listo.
8. **Montaje simple.** Cada paso de calibración o trazado que se pueda quitar, se quita.

## 6. El camino (de hoy al futuro)

Las **fases del camino** son las grandes metas del negocio. Las **etapas** del `ROADMAP.md` son los pasos técnicos para llegar; la última columna dice cuáles son y cómo van (actualizado el 2026-12-04).

**RASTER ONE** es la línea de "RASTER en cualquier aparato" (D-017, `producto/RASTER.md`): primero el software que se instala (computador, Android, proyectores con Android), y al final la caja propia. Por eso aparece en dos fases: la app en la 2 y la caja en la 4.

| Fase | Qué | Para qué | Etapas del ROADMAP y estado |
|---|---|---|---|
| **1. Lugares** (hoy) | Modo Fiesta en bares y eventos. Piloto, primeros clientes con mensualidad. | Ingresos desde el inicio y aprender qué juegos enganchan de verdad. | Etapas 0 a 3 (conexión, Estela, modo bar, calibración): construidas, con pruebas del dueño pendientes (proyector, 4 horas, amigos). Etapa 4 (RASTER VISUAL): sin empezar. Etapa 5 (piloto en un bar): sin empezar. Juegos: Estela, TRAZO y PULSO como invitado. |
| **2. Casa** | Modo Consola y la app RASTER ONE: instaladores de Windows y Android, app en proyectores con Android. | Llegar a los hogares sin fabricar nada. | **Adelantada por pedido del dueño** (Etapa 6): app de Windows hecha, app de Android construida sin probar en un aparato, Modo Consola con mandos hecho (D-019). Falta la versión web. |
| **3. Plataforma** | Juegos de otros desarrolladores, RASTER Estudio para artes, modo online de pago (cuentas, récords, catálogo descargable). | Que el catálogo crezca más rápido de lo que nosotros solos podemos construir. | Juegos invitados posibles (D-016, PULSO ya entra). Etapa 8 (RASTER Estudio) y modo online (D-018): sin empezar. |
| **4. La caja RASTER ONE** | Un aparato propio, hecho con un fabricante de proyectores (marca blanca), **con cámara** y RASTER adentro: **el proyector que se calibra y arma el nivel solo** (D-039). | Solo cuando el escaneo automático funcione bien en software, haya catálogo y gente que lo pida. La consola es el destino, no el punto de partida. Los intentos de hardware para el hogar sin esa "magia" fracasaron (Lightform, Sony Xperia Touch). | Sin etapa todavía. El escaneo con cámara tiene etapa propia (9) en el ROADMAP. |
| **5. Espacios completos** | Varias superficies y varios proyectores a la vez, mapping 3D, el cuarto entero como juego. También sirve para shows de marcas y fachadas, como trabajo aparte. | La versión completa de "juegos para espacios". | Varias caras de un objeto ya funcionan (3b, D-021) y TRAZO las usa. Etapa 3c (malla curva) y Etapa 7 (mapping 3D): sin empezar. Varios proyectores: sin etapa todavía. |

Que la fase 2 se haya adelantado no cambia la prioridad: lo siguiente que más importa es cerrar la fase 1 con un piloto real en un bar.

## 6b. Lo que copiamos de los que ya funcionan en lugares

Valo Motion (1.650+ instalaciones), Lü, Le Petit Chef y Activate venden experiencias de espacio a lugares y crecen (`investigacion/2026-12-05-juegos-de-espacio-estudios-y-viabilidad.md`). De ellos:
- **Suscripción con servicio** (equipo + soporte + contenido nuevo), no venta suelta.
- **Funciona sin personal** toda la noche.
- **Video automático para redes** al final de cada partida, con QR para descargar.
- **Liga entre lugares** (con el modo online).
- **Datos para el dueño** (partidas, horas pico, jugadores): el argumento para renovar.
- **Juegos donde perder también es divertido** (rondas cortas, revancha inmediata).
- **Visuales solas no bastan**: el juego es el centro.

## 7. Riesgos que hay que vigilar

- **Que alguien copie el paquete** (por ejemplo, que Wall War agregue el celular como control). Defensa: velocidad, catálogo, relación con los lugares y marca.
- **Patentes en Estados Unidos**: hoy ninguna de las revisadas cubre lo que hace RASTER, pero seguir objetos o personas en movimiento con cámara se acerca a una de Disney. Antes de vender en EE. UU. o de agregar seguimiento con cámara, consultar a un abogado (ver `investigacion/2026-12-04-arte-mapping-y-skills.md`).
- **Derechos de música** en juegos con canciones (PULSO) cuando se cobra en un local.
- **Gafas de realidad aumentada**: son el otro camino para "reemplazar pantallas". Ventaja nuestra: en un grupo nadie tiene que ponerse nada.
- **Licencias de modelos de IA**: usar solo pesos con licencia comercial (por ejemplo Depth Anything V2 Small sí; Base/Large no). D-036.
- **Niveles generados que fallan en paredes raras**: simulador de paredes y corrección humana siempre.
- **Hacer demasiadas cosas a la vez.** Una fase a la vez; la fase 1 paga las siguientes.

## 8. Preguntas para decidir

Antes de construir algo nuevo, responder:

1. ¿Se ve y se juega bien **en una pared real**, de lejos y con luz?
2. ¿Lo pueden **jugar o disfrutar varias personas** a la vez?
3. ¿Se entra en **10 segundos** y funciona **sin internet**?
4. ¿Hace a RASTER **más plataforma** (sirve para varios juegos, lugares o aparatos) o es algo suelto?
5. ¿Ayuda a la **fase actual** del camino?

Si la respuesta a la 1 o a la 3 es "no", no se hace así. Si la 4 o la 5 son "no", se deja para después y se anota en PENDIENTES.

---

*Visión escrita el 2026-12-04 y puesta al día con el estado del proyecto el mismo día (D-024). Fuentes: Bimber y Raskar, "Spatial Augmented Reality" (2005); Microsoft Research, IllumiRoom (2013) y RoomAlive (2014); informes de mercado de Laser TV (2025); investigación propia en `docs/investigacion/2026-12-04-arte-mapping-y-skills.md`. Ampliada el 2026-12-05 con el escaneo del lugar, el mundo plegado y lo que enseñan los negocios de espacio (`investigacion/2026-12-05-*.md`, D-033 a D-039).*
