// APAGÓN: el nombre hecho de bloques. Las mismas letras sirven para el logo plano, el ícono y las torres de la entrada.
export const LETTERS: Record<string, string[]> = {
  A: ['.1111.', '111111', '11..11', '11..11', '111111', '111111', '11..11', '11..11'],
  P: ['11111.', '111111', '11..11', '11..11', '111111', '11111.', '11....', '11....'],
  G: ['.1111.', '111111', '11....', '11.111', '11.111', '11..11', '111111', '.1111.'],
  O: ['.1111.', '111111', '11..11', '11..11', '11..11', '11..11', '111111', '.1111.'],
  N: ['11..11', '111.11', '111111', '111111', '11.111', '11..11', '11..11', '11..11'],
};
export const WORD = ['A', 'P', 'A', 'G', 'O', 'N'] as const;
/** El logo plano. `lit`: qué tan prendida está la ventana de la O. */
export function markSvg(ink = '#ece7dc', lit = 1): string {
  let s = '', x = 0;
  for (const l of WORD) {
    const g = LETTERS[l]!; const on = (r: number, c: number): boolean => g[r]?.[c] === '1';
    let d = '';
    // Una celda llena es un cuadro; una esquina suelta se corta a 45 grados.
    g.forEach((row, r) => { for (let c = 0; c < 6; c++) { const X = x + c, Y = r + 2.4; if (on(r, c)) d += `M${X} ${Y}h1.01v1.01h-1.01z`; else if ((r === 0 || r === 7) && (c === 0 || c === 5)) { const a = r === 0, b = c === 0, near = on(a ? 1 : 6, c) && on(r, b ? 1 : 4); if (near) d += b ? (a ? `M${X + 1.01} ${Y}v1.01h-1.01z` : `M${X} ${Y - 0.01}h1.01v1.01z`) : a ? `M${X - 0.01} ${Y}l1.01 1.01h-1.01z` : `M${X - 0.01} ${Y - 0.01}h1.01l-1.01 1.01z`; } } });
    s += `<path d="${d}" fill="${ink}"/>`;
    if (l === 'O') s += `<path d="M${x + 2.2} 1.7 L${x + 3.5} 0 H${x + 5} L${x + 3.9} 1.7z" fill="${ink}"/><rect x="${x + 2}" y="4.4" width="2" height="4" fill="#ffbd75" opacity="${lit}"/><path d="M${x + 2.93} 4.4h.14v4h-.14zM${x + 2} 6.33h2v.14h-2z" fill="#14171a"/>`;
    x += 7;
  }
  return `<svg viewBox="0 0 41 10.4" role="img" aria-label="APAGÓN" shape-rendering="geometricPrecision">${s}</svg>`;
}
