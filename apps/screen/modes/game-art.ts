// Identidad de los juegos propios (pedido del dueño, 2026-12-14; docs/juegos/IDENTIDAD.md).
// Cada juego tiene su dibujo (en el catálogo y arriba de "¿Quién juega?"), su frase y su forma de
// escribir el nombre. Los dibujos son SVG: livianos, nítidos en cualquier pared y sin archivos.
// Los colores salen de docs/marca/tokens.css.

export interface GameLook {
  /** Dibujo del juego (SVG, 320×150, se recorta para llenar). */
  art: string;
  /** Una línea que dice de qué se trata. */
  tagline: string;
}

const INK = '#05060A';
const LINE = '#1F1F22';
const WHITE = '#F2F2F2';
const RED = '#FF2D55';
const GREEN = '#00FF85';
const BLUE = '#2E6BFF';
const AMBER = '#FFB020';

const svg = (body: string) => `<svg class="game-art" viewBox="0 0 320 150" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${body}</svg>`;

/** Una estela: el trazo ancho y tenue (el brillo) y encima el fino; la cabeza, un cuadrado blanco. */
const trail = (d: string, color: string, head: [number, number]) =>
  `<path d="${d}" stroke="${color}" stroke-width="11" opacity="0.22"/><path d="${d}" stroke="${color}" stroke-width="4"/>` +
  `<rect x="${head[0] - 4}" y="${head[1] - 4}" width="8" height="8" fill="${WHITE}" stroke="none"/>`;

const ESTELA = svg(`
  <defs><pattern id="art-estela-grid" width="16" height="16" patternUnits="userSpaceOnUse"><path d="M16 0H0V16" fill="none" stroke="${LINE}"/></pattern></defs>
  <rect width="320" height="150" fill="${INK}"/><rect width="320" height="150" fill="url(#art-estela-grid)"/>
  <g fill="none" stroke-linejoin="miter" stroke-linecap="square">
    ${trail('M-10 120H80V70H140V104H180', RED, [180, 104])}
    ${trail('M330 40H240V84H212', GREEN, [212, 84])}
    ${trail('M100 -10V30H196V56', BLUE, [196, 56])}
  </g>`);

const TRAZO = svg(`
  <defs><linearGradient id="art-trazo-bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#071a12"/><stop offset="1" stop-color="${INK}"/></linearGradient></defs>
  <rect width="320" height="150" fill="url(#art-trazo-bg)"/>
  <path d="M20 120V64L56 46H124V102L88 120Z M56 46V102H124 M20 64L56 46" fill="none" stroke="${WHITE}" stroke-opacity="0.12" stroke-width="2"/>
  <path d="M0 120H320" stroke="${WHITE}" stroke-opacity="0.5" stroke-width="2"/>
  <g fill="#000" stroke="#2a2a2e" stroke-width="1.5">
    <circle cx="236" cy="78" r="10"/><path d="M224 90Q236 84 248 90L252 120H220Z"/>
    <circle cx="286" cy="88" r="7" opacity="0.7"/><path d="M278 96Q286 92 294 96L297 120H275Z" opacity="0.7"/>
  </g>
  <g fill="${RED}"><rect x="230" y="75" width="4" height="3"/><rect x="238" y="75" width="4" height="3"/><rect x="282" y="86" width="3" height="2" opacity="0.7"/><rect x="288" y="86" width="3" height="2" opacity="0.7"/></g>
  <path d="M178 40Q216 64 200 102" fill="none" stroke="${GREEN}" stroke-opacity="0.55" stroke-width="3" stroke-linecap="round"/>
  <g fill="none" stroke="${WHITE}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">
    <circle cx="150" cy="60" r="8"/><path d="M150 68L146 94M146 94L134 118M146 94L160 108L164 120M149 74L164 82M149 74L134 86"/>
  </g>
  <path d="M164 82L196 56" stroke="${WHITE}" stroke-width="3" stroke-linecap="round"/>
  <path d="M159 78L169 86" stroke="${GREEN}" stroke-width="4" stroke-linecap="round"/>`);

const ORUGA = svg(`
  <defs><linearGradient id="art-oruga-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${INK}"/><stop offset="1" stop-color="#3a0f33"/></linearGradient></defs>
  <rect width="320" height="150" fill="url(#art-oruga-sky)"/>
  <circle cx="236" cy="62" r="34" fill="${AMBER}" opacity="0.16"/>
  <g fill="${WHITE}" opacity="0.5"><circle cx="40" cy="24" r="1"/><circle cx="120" cy="14" r="1"/><circle cx="290" cy="20" r="1"/><circle cx="170" cy="34" r="1"/></g>
  <path d="M0 150V112Q40 92 80 104T136 102Q146 112 156 102Q196 92 230 110Q268 126 320 100V150Z" fill="#0B0B0C"/>
  <path d="M0 112Q40 92 80 104T136 102Q146 112 156 102Q196 92 230 110Q268 126 320 100" fill="none" stroke="${WHITE}" stroke-width="2"/>
  <path d="M98 80Q160 -8 226 98" fill="none" stroke="${AMBER}" stroke-width="3" stroke-linecap="round" stroke-dasharray="1 8"/>
  <circle cx="200" cy="61" r="4.5" fill="${AMBER}"/>
  <g fill="${RED}"><path d="M80 90L98 80" stroke="${RED}" stroke-width="4" stroke-linecap="round"/><path d="M68 95Q76 83 86 95Z"/><rect x="60" y="94" width="34" height="9" rx="3"/></g>
  <rect x="58" y="102" width="38" height="6" rx="3" fill="${LINE}" stroke="${RED}" stroke-width="1.5"/>
  <g fill="${BLUE}"><path d="M262 104L244 94" stroke="${BLUE}" stroke-width="4" stroke-linecap="round"/><path d="M256 109Q264 97 272 109Z"/><rect x="248" y="108" width="32" height="9" rx="3"/></g>
  <rect x="246" y="116" width="36" height="6" rx="3" fill="${LINE}" stroke="${BLUE}" stroke-width="1.5"/>`);

const RISCO = svg(`
  <defs><linearGradient id="art-risco-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${INK}"/><stop offset="1" stop-color="#0d1838"/></linearGradient></defs>
  <rect width="320" height="150" fill="url(#art-risco-sky)"/>
  <g fill="${WHITE}" opacity="0.55"><circle cx="30" cy="20" r="1"/><circle cx="90" cy="36" r="1"/><circle cx="140" cy="12" r="1"/><circle cx="60" cy="60" r="1"/></g>
  <path d="M0 150L60 84L104 120L160 58L214 112L320 70V150Z" fill="#101a33"/>
  <path d="M150 150V120H170V92H196V60H222V30H250V0H320V150Z" fill="#0B0B0C"/>
  <path d="M150 120H170M170 92H196M196 60H222M222 30H250" stroke="${WHITE}" stroke-width="2.5"/>
  <path d="M170 120V92M196 92V60M222 60V30M250 30V0" stroke="${BLUE}" stroke-opacity="0.6" stroke-width="2"/>
  <path d="M240 30V12L254 17L240 22" fill="${GREEN}" stroke="${GREEN}" stroke-width="2" stroke-linejoin="round"/>
  <g fill="none" stroke="${RED}" stroke-width="2.5" stroke-linecap="round"><circle cx="184" cy="78" r="3.5" fill="${RED}"/><path d="M184 82V88M184 88L180 92M184 88L188 92M184 83L190 76M184 84L179 88"/></g>`);

/** La identidad de cada juego propio (por el id del catálogo). Los invitados de otros no tienen. */
export const GAME_LOOKS: Record<string, GameLook> = {
  estela: { art: ESTELA, tagline: 'Deja tu luz. No choques con la de nadie.' },
  trazo: { art: TRAZO, tagline: 'Tiza contra sombras, en la pared y en la caja.' },
  oruga: { art: ORUGA, tagline: 'Apunta, calcula el arco y rompe la tierra.' },
  risco: { art: RISCO, tagline: 'Sube la pared de saliente en saliente.' },
};

/** El nombre con una letra por `<span>` (cada juego las anima a su manera al abrir). */
export function letters(name: string): string {
  return [...name].map((ch, i) => `<span style="--i:${i}">${ch === ' ' ? '&nbsp;' : ch.replace(/[<>&"]/g, '')}</span>`).join('');
}
