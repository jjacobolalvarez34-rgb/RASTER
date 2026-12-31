// Identidad de los juegos propios (pedido del dueño, 2026-12-14; docs/juegos/IDENTIDAD.md).
// Cada juego tiene su dibujo (en el catálogo y arriba de "¿Quién juega?"), su frase y su forma de
// escribir el nombre. Los dibujos son SVG: livianos, nítidos en cualquier pared y sin archivos.
// Los colores salen de docs/marca/tokens.css.

import { markSvg } from '../invitados/apagon/mark.ts';
import { dakartLogo } from '../invitados/derrape/logo.ts';

export interface GameLook {
  /** Dibujo del juego (SVG, 320×150, se recorta para llenar). */
  art: string;
  /** El dibujo para el catálogo: un cuadro (DAKART, que va de primero, a lo ancho). */
  cover: string;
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

/** DAKART: su logo sobre un atardecer de dunas. */
const DAKART = svg(`
  <defs><linearGradient id="art-derrape-cielo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${INK}"/><stop offset="1" stop-color="#5a2410"/></linearGradient>
  <radialGradient id="art-derrape-sol"><stop offset="0" stop-color="${AMBER}"/><stop offset="1" stop-color="${AMBER}" stop-opacity="0"/></radialGradient></defs>
  <rect width="320" height="150" fill="url(#art-derrape-cielo)"/>
  <circle cx="246" cy="104" r="66" fill="url(#art-derrape-sol)" opacity="0.4"/>
  <path d="M0 124Q52 98 104 118T214 112T320 104V150H0Z" fill="#2a130c"/><path d="M0 138Q70 116 150 134T320 126V150H0Z" fill="#150a08"/>
  ${dakartLogo().replace('<svg ', '<svg x="22" y="26" width="276" height="83.5" ')}`);

/** PULSO: su logo, con la pelota cayendo en la O (D-105). Copia de `marca/logo/pulso-logo-blanco.svg` de su repositorio. */
const PULSO = svg(`
  <defs><radialGradient id="art-pulso-luz"><stop offset="0" stop-color="#fff" stop-opacity="0.42"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>
  <rect width="320" height="150" fill="#000"/>
  <circle cx="246" cy="93" r="62" fill="url(#art-pulso-luz)"/>
  <svg x="35" y="16" width="250" height="116" viewBox="-28 -118 548 254"><circle cx="403.8" cy="-97" r="5.2" fill="#fff" fill-opacity="0.09"/><circle cx="410.8" cy="-74" r="7.2" fill="#fff" fill-opacity="0.16"/><circle cx="417.3" cy="-48" r="9.5" fill="#fff" fill-opacity="0.25"/><circle cx="423.3" cy="-19" r="12" fill="#fff" fill-opacity="0.36"/><circle cx="429.3" cy="13" r="14.5" fill="#fff" fill-opacity="0.5"/><path d="M3.1 0H54.46Q71.24 0 79.6 7.98Q87.95 15.96 87.95 30.7Q87.95 45.84 78.85 54.37Q69.74 62.89 51.05 62.89H34.13V100H3.1ZM34.13 42.63H41.7Q50.64 42.63 54.26 39.53Q57.87 36.43 57.87 31.58Q57.87 26.88 54.73 23.6Q51.59 20.33 42.93 20.33H34.13Z" fill="#fff"/><path d="M162.19 0H193.03V59.62Q193.03 68.49 190.26 76.36Q187.5 84.24 181.6 90.14Q175.7 96.04 169.22 98.43Q160.22 101.77 147.6 101.77Q140.3 101.77 131.67 100.75Q123.04 99.73 117.24 96.69Q111.44 93.66 106.63 88.06Q101.83 82.47 100.05 76.53Q97.19 66.98 97.19 59.62V0H128.02V61.05Q128.02 69.24 132.56 73.84Q137.09 78.44 145.14 78.44Q153.12 78.44 157.66 73.91Q162.19 69.37 162.19 61.05Z" fill="#fff"/><path d="M206.49 0H237.39V75.38H285.62V100H206.49Z" fill="#fff"/><path d="M287.28 66.92 316.68 65.08Q317.63 72.24 320.57 75.99Q325.34 82.06 334.21 82.06Q340.83 82.06 344.41 78.96Q347.99 75.85 347.99 71.76Q347.99 67.87 344.58 64.8Q341.17 61.73 328.75 59Q308.43 54.43 299.76 46.86Q291.03 39.29 291.03 27.56Q291.03 19.85 295.5 12.99Q299.97 6.14 308.94 2.22Q317.91 -1.71 333.53 -1.71Q352.7 -1.71 362.76 5.42Q372.82 12.55 374.73 28.1L345.6 29.81Q344.44 23.06 340.72 19.99Q337.01 16.92 330.46 16.92Q325.07 16.92 322.34 19.2Q319.61 21.49 319.61 24.76Q319.61 27.15 321.86 29.06Q324.05 31.04 332.23 32.74Q352.49 37.11 361.26 41.58Q370.02 46.04 374.01 52.66Q378 59.28 378 67.46Q378 77.08 372.68 85.2Q367.36 93.32 357.81 97.51Q348.26 101.71 333.73 101.71Q308.22 101.71 298.4 91.88Q288.58 82.06 287.28 66.92Z" fill="#fff"/><circle cx="435.3" cy="49.5" r="45" fill="none" stroke="#fff" stroke-width="4.5"/><circle cx="435.3" cy="49.5" r="17" fill="#fff"/><circle cx="435.3" cy="49.5" r="57" fill="none" stroke="#fff" stroke-width="1.4" stroke-opacity=".4"/></svg>`);

/** APAGÓN: el nombre hecho de bloques sobre una ciudad a oscuras, con la ventana de la O prendida y su luz en la calle. */
const APAGON = ((): string => {
  const NIGHT = '#14171a', WARM = '#ffbd75';
  // Torres de ancho y alto distintos, con algún corte a 45 grados y casi todo apagado.
  const far = [[0, 58, 26], [30, 44, 20], [54, 66, 24], [84, 50, 18], [232, 48, 22], [258, 62, 26], [288, 40, 32]].map(([x, y, w]) => `<path d="M${x} 150V${y! + 7}l7-7H${x! + w!}V150z"/>`).join('');
  const near = [[-4, 92, 34], [34, 104, 26], [66, 96, 30], [100, 110, 24], [196, 106, 28], [228, 94, 30], [262, 102, 26], [292, 88, 34]].map(([x, y, w]) => `<path d="M${x} 150V${y}H${x! + w! - 6}l6 6V150z"/>`).join('');
  const lit = [[12, 104], [44, 120], [80, 112], [238, 108], [272, 118], [304, 100]].map(([x, y]) => `<rect x="${x}" y="${y}" width="4" height="6"/>`).join('');
  return svg(`
  <defs><linearGradient id="art-apagon-cielo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${NIGHT}"/><stop offset="1" stop-color="#3a3835"/></linearGradient>
  <radialGradient id="art-apagon-luz"><stop offset="0" stop-color="${WARM}" stop-opacity="0.5"/><stop offset="1" stop-color="${WARM}" stop-opacity="0"/></radialGradient></defs>
  <rect width="320" height="150" fill="url(#art-apagon-cielo)"/><g fill="#23272a">${far}</g>
  <ellipse cx="198" cy="66" rx="74" ry="62" fill="url(#art-apagon-luz)"/><g fill="#0f1113">${near}</g><g fill="${WARM}" opacity="0.75">${lit}</g>
  ${markSvg().replace('<svg ', '<svg x="60" y="40" width="200" height="50.7" ')}`);
})();

/** Paseo de noche (solo en la web): la gatita en el tejado, con la luna. */
const PASEO = svg(`
  <defs><linearGradient id="art-paseo-cielo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${INK}"/><stop offset="1" stop-color="#1b1440"/></linearGradient></defs>
  <rect width="320" height="150" fill="url(#art-paseo-cielo)"/>
  <circle cx="226" cy="52" r="30" fill="${WHITE}" opacity="0.92"/><circle cx="216" cy="46" r="5" fill="#000" opacity="0.08"/><circle cx="234" cy="60" r="7" fill="#000" opacity="0.08"/>
  <g fill="${WHITE}" opacity="0.6"><circle cx="30" cy="26" r="1"/><circle cx="84" cy="16" r="1"/><circle cx="140" cy="36" r="1"/><circle cx="290" cy="22" r="1"/><circle cx="176" cy="14" r="1"/></g>
  <path d="M0 150V104L46 78L92 104V118H128V96L190 96V112H320V150Z" fill="#0B0B12"/>
  <path d="M0 104L46 78L92 104V118H128V96H190V112H320" fill="none" stroke="${WHITE}" stroke-opacity="0.35" stroke-width="2"/>
  <g fill="${AMBER}"><rect x="30" y="112" width="12" height="14"/><rect x="50" y="112" width="12" height="14" opacity="0.5"/><rect x="146" y="110" width="10" height="12" opacity="0.8"/><rect x="240" y="124" width="10" height="12" opacity="0.6"/></g>
  <g fill="#000"><path d="M212 112Q208 84 224 78L222 64L230 70H238L246 64L244 80Q256 92 252 112Z"/><path d="M252 110Q276 110 270 90" fill="none" stroke="#000" stroke-width="6" stroke-linecap="round"/></g>
  <g fill="${GREEN}"><circle cx="229" cy="76" r="1.8"/><circle cx="239" cy="76" r="1.8"/></g>`);

/** Con un amigo: dos pantallas unidas por una línea de luz. */
const AMIGO = svg(`
  <rect width="320" height="150" fill="${INK}"/>
  <path d="M112 74Q160 30 208 74" fill="none" stroke="${WHITE}" stroke-opacity="0.18" stroke-width="10"/><path d="M112 74Q160 30 208 74" fill="none" stroke="${WHITE}" stroke-width="3" stroke-dasharray="2 9" stroke-linecap="round"/>
  <g fill="#0B0B0C" stroke-width="3"><rect x="34" y="50" width="78" height="52" stroke="${RED}"/><rect x="208" y="50" width="78" height="52" stroke="${BLUE}"/></g>
  <path d="M58 116H88M73 102V116" stroke="${RED}" stroke-width="3"/><path d="M232 116H262M247 102V116" stroke="${BLUE}" stroke-width="3"/>
  <g fill="none" stroke-width="4" stroke-linecap="square"><path d="M46 88H66V66H86" stroke="${RED}"/><path d="M272 64H252V84H232" stroke="${BLUE}"/></g>`);

/** La Tienda: una caja que se abre y suelta luz. */
const TIENDA = svg(`
  <defs><linearGradient id="art-tienda-luz" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="${GREEN}" stop-opacity="0.5"/><stop offset="1" stop-color="${GREEN}" stop-opacity="0"/></linearGradient></defs>
  <rect width="320" height="150" fill="${INK}"/>
  <path d="M120 84L92 0H228L200 84Z" fill="url(#art-tienda-luz)"/>
  <path d="M112 84H208V130H112Z" fill="#0B0B0C" stroke="${WHITE}" stroke-width="3"/><path d="M112 84L92 70M208 84L228 70" stroke="${WHITE}" stroke-width="3" stroke-linecap="square"/>
  <path d="M160 74V34M144 58L160 74L176 58" fill="none" stroke="${WHITE}" stroke-width="5" stroke-linecap="square"/>
  <g><rect x="104" y="34" width="10" height="10" fill="${RED}"/><rect x="204" y="22" width="10" height="10" fill="${BLUE}"/><rect x="190" y="52" width="6" height="6" fill="${GREEN}"/><rect x="126" y="14" width="6" height="6" fill="${AMBER}"/></g>`);

/**
 * El dibujo en un cuadro: qué parte se ve (x, y, lado) y con qué color sigue por arriba y por abajo
 * cuando el cuadro es más alto que el dibujo. Los identificadores cambian para no chocar con el ancho.
 */
const square = (art: string, x: number, y: number, side: number, top = INK, bottom = top) =>
  art
    .replace('viewBox="0 0 320 150"', `viewBox="${x} ${y} ${side} ${side}" style="background:linear-gradient(${top} 50%,${bottom} 50%)"`)
    .replaceAll('id="art-', 'id="cuadro-art-')
    .replaceAll('url(#art-', 'url(#cuadro-art-');

/** DAKART en el catálogo: una foto del juego a lo ancho, con su logo. */
const DAKART_WIDE = `<img class="game-art" src="${new URL('./portada-dakart.webp', import.meta.url).href}" alt="" draggable="false">
  <span class="game-logo">${dakartLogo()}</span>`;

const EARTH = '#0B0B0C';

/** La identidad de cada juego propio (por el id del catálogo). Los invitados de otros no tienen. */
export const GAME_LOOKS: Record<string, GameLook> = {
  estela: { art: ESTELA, cover: square(ESTELA, 88, 0, 150), tagline: 'Deja tu luz. No choques con la de nadie.' },
  trazo: { art: TRAZO, cover: square(TRAZO, 104, 0, 170), tagline: 'Tiza contra sombras, en la pared y en la caja.' },
  oruga: { art: ORUGA, cover: square(ORUGA, 44, -60, 252, INK, EARTH), tagline: 'Apunta, calcula el arco y rompe la tierra.' },
  risco: { art: RISCO, cover: square(RISCO, 118, -10, 170, INK, EARTH), tagline: 'Sube la pared de saliente en saliente.' },
  derrape: { art: DAKART, cover: DAKART_WIDE, tagline: 'Rally en nueve lugares que se quieren caer encima.' },
  pulso: { art: PULSO, cover: square(PULSO, 25, -56, 270, '#000'), tagline: 'La letra de la canción es el nivel.' },
  apagon: { art: APAGON, cover: square(APAGON, 50, -40, 220, '#14171a', '#0f1113'), tagline: 'Siempre hay una ventana prendida.' },
  'paseo-de-noche': { art: PASEO, cover: square(PASEO, 148, 0, 150, INK, '#0B0B12'), tagline: 'Pasea a la gatita por el pueblo.' },
  amigo: { art: AMIGO, cover: square(AMIGO, 24, -52, 272), tagline: 'Juega con alguien que está en otra casa.' },
  tienda: { art: TIENDA, cover: square(TIENDA, 75, 0, 170), tagline: 'Baja más juegos.' },
};

/** El nombre con una letra por `<span>` (cada juego las anima a su manera al abrir). */
export function letters(name: string): string {
  return [...name].map((ch, i) => `<span style="--i:${i}">${ch === ' ' ? '&nbsp;' : ch.replace(/[<>&"]/g, '')}</span>`).join('');
}
