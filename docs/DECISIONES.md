# RASTER — Decisiones

Registro de decisiones importantes de arquitectura y diseño. Una por entrada, la más nueva al final. Nunca se borran: si una decisión cambia, se agrega una nueva que diga cuál reemplaza.

## Plantilla

```
## D-00X — Título
**Fecha:** AAAA-MM-DD
**Decisión:** ...
**Por qué:** ...
**Alternativas que se descartaron:** ...
```

---

## D-001 — Todo es web
**Fecha:** 2026-12-01
**Decisión:** pantalla, control y servidor en TypeScript con tecnologías web (Vite, PixiJS, Node, Socket.IO).
**Por qué:** el control tiene que abrir en cualquier celular sin instalar nada; la pantalla corre en cualquier computador con navegador; y el mismo código se puede empaquetar después como consola (mini PC en modo kiosco) o app Android.
**Alternativas que se descartaron:** Unity (más pesado para el control en celular y para iterar rápido al inicio; se puede reconsiderar para juegos más complejos).

## D-002 — El servidor manda
**Fecha:** 2026-12-01
**Decisión:** la lógica del juego corre en el servidor; los celulares solo mandan intenciones y la pantalla solo dibuja.
**Por qué:** evita trampas, mantiene a todos sincronizados y permite probar la lógica sin pantalla.
**Alternativas que se descartaron:** que la pantalla calcule el juego (más simple al inicio, pero mezcla dibujo y lógica).

## D-003 — Red local, sin internet
**Fecha:** 2026-12-01
**Decisión:** el servidor corre en el mismo computador que proyecta; los celulares se conectan por la red local.
**Por qué:** el wifi o el internet de un bar no es confiable, y la latencia en red local es mucho menor.
**Alternativas que se descartaron:** servidor en la nube.

## D-004 — Una sola capa de salida para el mapping
**Fecha:** 2026-12-01
**Decisión:** todo el contenido (juegos y visuales) se dibuja sin saber cómo está el proyector, y una capa de salida aplica la deformación: un plano (3a), varios planos con máscaras (3b), malla curva (3c) o 3D con modelo y matriz de proyección (7).
**Por qué:** así cualquier juego o visual funciona en cualquier superficie sin reescribirlo, y se puede avanzar de nivel sin tocar el contenido.
**Alternativas que se descartaron:** que cada juego maneje su propia deformación.

## D-005 — Primer juego: Estela
**Fecha:** 2026-12-01
**Decisión:** el primer juego es Estela (líneas de luz que dejan rastro, dos botones). Diseño en `docs/juegos/ESTELA.md`.
**Por qué:** se entiende en 5 segundos, se ve muy bien proyectado sobre negro (es la estética de RASTER), funciona de 2 a 6 mesas y es razonable de programar para una demo.
**Alternativas que se descartaron:** juegos con más controles o con texto (más difíciles en un bar).

## D-006 — Desarrollar sin proyector
**Fecha:** 2026-12-01
**Decisión:** todavía no hay proyector. Las etapas 0, 1, 2 y 4 se desarrollan en un monitor o un televisor. Se agregan dos herramientas de vista previa: un **simulador de proyección** en la pantalla (Etapa 1) y la **calibración sobre una foto** (Etapa 3). Las pruebas de cierre de la Etapa 3 y el piloto (Etapa 5) sí requieren un proyector real.
**Por qué:** lo que más falla al proyectar (textos que no se leen, colores de equipo que se confunden, negros que no son negros) se puede revisar desde el principio sin proyector; y la calibración se puede construir con una foto, dejando solo la verificación final para el equipo real.
**Alternativas que se descartaron:** comprar proyector antes de empezar (no hace falta hasta la Etapa 3); esperar a tener proyector para pensar en legibilidad (se descubrirían los problemas tarde).
