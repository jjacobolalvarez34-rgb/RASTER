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

/** DERRAPE: la cola del carro cruzada en la curva, con tierra atrás y fuego en el escape. */
const DERRAPE = svg(`
  <defs><linearGradient id="art-derrape-cielo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${INK}"/><stop offset="1" stop-color="#5a2410"/></linearGradient>
  <radialGradient id="art-derrape-sol"><stop offset="0" stop-color="${AMBER}"/><stop offset="1" stop-color="${AMBER}" stop-opacity="0"/></radialGradient></defs>
  <rect width="320" height="150" fill="url(#art-derrape-cielo)"/>
  <circle cx="232" cy="74" r="62" fill="url(#art-derrape-sol)" opacity="0.55"/>
  <path d="M0 86L34 60H62L78 78L112 52L128 86ZM196 86L214 40H232L240 66L268 58L290 86ZM282 86L304 50H320V86Z" fill="#1b0f0c"/>
  <path d="M0 86H320V150H0Z" fill="#0f0a09"/>
  <path d="M190 86H214Q196 110 320 150H36Q160 116 190 86Z" fill="#33201a"/>
  <path d="M190 86Q160 116 36 150M214 86Q196 110 320 150" fill="none" stroke="${WHITE}" stroke-opacity="0.5" stroke-width="2"/>
  <g fill="#c98a5c"><circle cx="70" cy="122" r="22" opacity="0.28"/><circle cx="44" cy="112" r="28" opacity="0.18"/><circle cx="96" cy="126" r="15" opacity="0.4"/><circle cx="16" cy="100" r="24" opacity="0.1"/></g>
  <path d="M106 128L84 134L98 124L80 122L108 119Z" fill="${AMBER}"/>
  <g transform="rotate(-7 158 104)">
    <path d="M112 122V98L124 92L134 74H186L200 92L214 98V122Z" fill="${WHITE}"/><path d="M112 110H214V122H112Z" fill="${RED}"/>
    <path d="M130 92L138 78H182L192 92Z" fill="#0B0B12"/><path d="M122 66H200V72H122ZM136 72H142V78H136ZM180 72H186V78H180Z" fill="${RED}"/>
    <path d="M132 98H194V108H132Z" fill="#141418"/><rect x="116" y="99" width="14" height="7" fill="${RED}"/><rect x="196" y="99" width="14" height="7" fill="${RED}"/>
    <rect x="114" y="120" width="20" height="13" rx="3" fill="#050506"/><rect x="192" y="120" width="20" height="13" rx="3" fill="#050506"/>
  </g>`);

/** PULSO lleva su propia identidad (D-105): negro, blanco con luz, y la letra es el nivel. */
const PULSO = svg(`
  <defs><radialGradient id="art-pulso-luz"><stop offset="0" stop-color="#fff" stop-opacity="0.85"/><stop offset="0.25" stop-color="#fff" stop-opacity="0.25"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
  <linearGradient id="art-pulso-fondo" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#000"/><stop offset="1" stop-color="#0a2530"/></linearGradient></defs>
  <rect width="320" height="150" fill="url(#art-pulso-fondo)"/>
  <path d="M0 150V126H14V112H30V130H52V104H64V122H92V116H108V134H140V120H156V128H188V108H202V124H236V114H252V130H284V118H300V126H320V150Z" fill="#8ffaff" opacity="0.1"/>
  <g fill="#fff"><circle cx="24" cy="22" r="1"/><circle cx="96" cy="14" r="1"/><circle cx="208" cy="20" r="1"/><circle cx="296" cy="34" r="1"/><circle cx="270" cy="12" r="1"/></g>
  <g font-family="Helvetica Neue, Helvetica, Arial, sans-serif" font-weight="800" font-size="40" fill="#fff">
    <text x="14" y="112" transform="rotate(-4 14 112)">LA LETRA</text><text x="218" y="84" fill-opacity="0.45" transform="rotate(5 218 84)">SALTA</text>
  </g>
  <path d="M88 58Q126 34 160 62" fill="none" stroke="#fff" stroke-opacity="0.35" stroke-width="2" stroke-dasharray="1 7" stroke-linecap="round"/>
  <circle cx="160" cy="60" r="34" fill="url(#art-pulso-luz)"/><circle cx="160" cy="60" r="8" fill="#fff"/>`);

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

/** La identidad de cada juego propio (por el id del catálogo). Los invitados de otros no tienen. */
export const GAME_LOOKS: Record<string, GameLook> = {
  estela: { art: ESTELA, tagline: 'Deja tu luz. No choques con la de nadie.' },
  trazo: { art: TRAZO, tagline: 'Tiza contra sombras, en la pared y en la caja.' },
  oruga: { art: ORUGA, tagline: 'Apunta, calcula el arco y rompe la tierra.' },
  risco: { art: RISCO, tagline: 'Sube la pared de saliente en saliente.' },
  derrape: { art: DERRAPE, tagline: 'Rally en nueve lugares que se quieren caer encima.' },
  pulso: { art: PULSO, tagline: 'La letra de la canción es el nivel.' },
  'paseo-de-noche': { art: PASEO, tagline: 'Pasea a la gatita por el pueblo.' },
  amigo: { art: AMIGO, tagline: 'Juega con alguien que está en otra casa.' },
  tienda: { art: TIENDA, tagline: 'Baja más juegos.' },
};

/** El nombre con una letra por `<span>` (cada juego las anima a su manera al abrir). */
export function letters(name: string): string {
  return [...name].map((ch, i) => `<span style="--i:${i}">${ch === ' ' ? '&nbsp;' : ch.replace(/[<>&"]/g, '')}</span>`).join('');
}
