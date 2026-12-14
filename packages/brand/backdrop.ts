// Fondo de la pantalla: un muro de LED que "se barre" como una pantalla raster.
//
// Un campo de 160×90 celdas (cada una de 12 px en el escenario de 1920×1080) con un
// patrón de ondas lentas, tramado ordenado (Bayer 4×4) en los colores de la marca, y un
// haz que barre de arriba abajo dejando estela de fósforo. Se dibuja a 20 cuadros por
// segundo en un lienzo diminuto que el navegador agranda sin suavizar: cuesta ~1 ms.
// En partida o con los efectos apagados no se dibuja nada.
//
// Calma (D-054): el muro es fondo, no protagonista. Va tenue (celdas a media luz), lento
// (ondas a la mitad de velocidad, un barrido cada 16 s) y sin picos de brillo, para que un
// bar lo tenga prendido horas sin cansar la vista.

const W = 160;
const H = 90;
const CELL = 12;
const SCAN_MS = 16000;
const FRAME_MS = 50;
/** Velocidad de las ondas (1 = la de antes de D-054). */
const SPEED = 0.5;
/** Luz de las celdas prendidas y a media luz (0–255). */
const ALPHA_ON = 140;
const ALPHA_DIM = 46;

// Umbrales de tramado Bayer 4×4 (0..1).
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);

type Rgb = readonly [number, number, number];
// Colores de docs/marca/tokens.css: rojo, azul y magenta.
const RED: Rgb = [255, 45, 85];
const BLUE: Rgb = [46, 107, 255];
const MAGENTA: Rgb = [255, 61, 203];

export interface Backdrop {
  stop(): void;
}

/**
 * @param cellPx alto de una celda en píxeles de la página, para ubicar el haz (en la pantalla
 *   de 1920×1080 son 12 px; en la web depende del alto de la ventana).
 */
export function startBackdrop(
  canvas: HTMLCanvasElement,
  beam: HTMLElement,
  paused: () => boolean,
  cellPx: () => number = () => CELL,
): Backdrop {
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return { stop() {} };
  const img = ctx.createImageData(W, H);
  const px = img.data;
  let last = 0;
  let raf = 0;

  const frame = (now: number): void => {
    raf = requestAnimationFrame(frame);
    if (now - last < FRAME_MS || paused()) return;
    last = now;
    const t = (now / 1000) * SPEED;

    // El haz: fila actual (con margen arriba y abajo para que entre y salga de cuadro).
    const scanRow = ((now % SCAN_MS) / SCAN_MS) * (H + 24) - 12;
    beam.style.transform = `translateY(${(scanRow * cellPx()).toFixed(1)}px)`;

    for (let y = 0; y < H; y++) {
      // Estela de fósforo: las filas que el haz acaba de pasar brillan y se apagan.
      const dy = scanRow - y;
      const trail = dy >= 0 && dy < 26 ? (1 - dy / 26) ** 2 * 0.3 : 0;
      const ny = y / H;
      for (let x = 0; x < W; x++) {
        // Ondas lentas que se cruzan + una que sale del centro.
        const cx = x - W / 2;
        const cy = (y - H * 0.5) * 1.7;
        let v =
          Math.sin(x * 0.085 + t * 0.55) +
          Math.sin(y * 0.14 - t * 0.38) +
          Math.sin((x + y) * 0.045 + t * 0.27) +
          Math.sin(Math.sqrt(cx * cx + cy * cy) * 0.16 - t * 1.05);
        v = (v + 4) / 8; // 0..1
        // Más presencia abajo y en los bordes; el centro-izquierda (logo) más quieto.
        const level = v * (0.58 + 0.34 * ny) + trail;
        const th = BAYER[((y & 3) << 2) | (x & 3)] ?? 0.5;
        const i = (y * W + x) * 4;
        if (level > th + 0.5) {
          const c = pick(x, y, t);
          px[i] = c[0];
          px[i + 1] = c[1];
          px[i + 2] = c[2];
          px[i + 3] = ALPHA_ON;
        } else if (level > th) {
          const c = pick(x, y, t);
          px[i] = c[0];
          px[i + 1] = c[1];
          px[i + 2] = c[2];
          px[i + 3] = ALPHA_DIM;
        } else {
          px[i + 3] = 0;
        }
      }
    }
    ctx.putImageData(img, 0, 0);
  };
  raf = requestAnimationFrame(frame);
  return { stop: () => cancelAnimationFrame(raf) };
}

/** Color de la celda: zonas rojas y azules que se desplazan, con magenta en el cruce. */
function pick(x: number, y: number, t: number): Rgb {
  const h = Math.sin(x * 0.028 + y * 0.02 - t * 0.18);
  if (h > 0.28) return RED;
  if (h < -0.28) return BLUE;
  return MAGENTA;
}
