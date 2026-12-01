# RASTER — Cómo se prueba

## 1. En el computador (todos los días)
- `pnpm test`: pruebas de la lógica de los juegos (choques, puntajes, rondas).
- `pnpm test:e2e`: Playwright abre la pantalla y 4 controles simulados, juega una partida completa y revisa que termine bien.
- Sin proyector: la pantalla se abre en una ventana del navegador o en el televisor por HDMI.

## 2. Con celulares reales (cada etapa)
- Computador y celulares en la misma red wifi (o el hotspot del celular).
- Probar con Android y iPhone, y con al menos un celular viejo.
- Medir latencia: el control muestra el ping. Meta < 100 ms.
- Probar desconexiones: bloquear el celular, salir del navegador, apagar el wifi y volver.

## 3. Con el proyector (Etapas 1, 3 y 4)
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
- [ ] QR impreso en las mesas como respaldo
- [ ] Celular para grabar
