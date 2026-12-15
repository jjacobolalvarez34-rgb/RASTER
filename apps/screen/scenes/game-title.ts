// El nombre de cada juego propio dentro del juego, con la misma letra que su pantalla principal
// ("¿Quién juega?", D-075 y docs/juegos/IDENTIDAD.md). Colores de docs/marca/tokens.css.

const WHITE = '#F2F2F2';
const GREEN = '#00FF85';
const AMBER = '#FFB020';

/** Dibuja `text` centrado en (x, y) con la identidad de `game` ('trazo', 'oruga' o 'estela'). */
export function gameTitle(ctx: CanvasRenderingContext2D, game: string, text: string, x: number, y: number, size: number): void {
  ctx.save();
  ctx.font = `900 ${size}px "Unbounded", sans-serif`;
  // Nombres largos (STICKBRAWL, TANKS TANKS): la letra se achica hasta caber en el 90 % del ancho.
  const scale = ctx.getTransform().a || 1;
  const room = (ctx.canvas.width / scale) * 0.9;
  const wide = ctx.measureText(text).width * (game === 'oruga' ? 1.18 : 1.06);
  if (wide > room) {
    size = Math.floor((size * room) / wide);
    ctx.font = `900 ${size}px "Unbounded", sans-serif`;
  }
  ctx.textAlign = 'center';
  if (game === 'trazo') {
    // Tiza: blanca, un poco torcida, con la sombra verde del corte.
    ctx.translate(x, y);
    ctx.rotate((-2 * Math.PI) / 180);
    const o = Math.max(2, size * 0.035);
    ctx.fillStyle = GREEN;
    ctx.fillText(text, o, o);
    ctx.fillStyle = WHITE;
    ctx.fillText(text, 0, 0);
  } else if (game === 'oruga') {
    // Chapa ámbar, espaciada, las letras a distinta altura (el terreno).
    const gap = size * 0.14;
    const chars = [...text];
    const widths = chars.map((c) => ctx.measureText(c).width);
    const total = widths.reduce((a, b) => a + b, 0) + gap * (chars.length - 1);
    let cx = x - total / 2;
    ctx.textAlign = 'left';
    ctx.fillStyle = AMBER;
    chars.forEach((c, i) => {
      ctx.fillText(c, cx, y + (i % 2 ? 0 : size * 0.05));
      cx += widths[i]! + gap;
    });
  } else {
    // Estela (y cualquier otro): blanco con brillo verde y una estela que lo subraya.
    ctx.shadowColor = 'rgba(0,255,133,0.55)';
    ctx.shadowBlur = size * 0.25;
    ctx.fillStyle = WHITE;
    ctx.fillText(text, x, y);
    ctx.shadowBlur = 0;
    const w = ctx.measureText(text).width;
    ctx.fillStyle = GREEN;
    ctx.fillRect(x - w / 2, y + size * 0.16, w, Math.max(3, size * 0.06));
  }
  ctx.restore();
}
