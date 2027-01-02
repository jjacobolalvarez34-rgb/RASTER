// Las páginas de DAKART (/dakart/) y APAGÓN (/apagon/). Salen ya escritas al compilar, sin JavaScript,
// para que Google y quien abre el enlace lean lo mismo. La plantilla la pone el plugin de vite.config.ts.
// Como PULSO, cada una lleva su propia identidad (game.css), no la de RASTER.
import { markSvg } from '../screen/invitados/apagon/mark.ts';
import { dakartLogo } from '../screen/invitados/derrape/logo.ts';

export interface Game {
  /** Dirección de la página y nombre de sus imágenes en public/juegos/. */
  id: string;
  name: string;
  /** Logo dibujado, en SVG. */
  logo: string;
  icon: string;
  /** Color de la barra del navegador. */
  theme: string;
  /** Lo que sale en la pestaña y en Google. */
  title: string;
  /** Lo que Google muestra debajo del título: unos 155 caracteres. */
  description: string;
  /** Una frase, debajo del nombre. */
  line: string;
  genre: string;
  /** Desde cuántas personas y hasta cuántas. */
  players: readonly [number, number];
  facts: readonly (readonly [string, string])[];
  /** Cada parte con su imagen: `<id>-<n>.jpg`, contando desde 1. */
  body: readonly { h: string; p: readonly string[]; alt: string }[];
  controls: readonly (readonly [string, string])[];
  /** Qué muestra la imagen de la portada. */
  alt: string;
  /** Desde la raíz del sitio. */
  play: string;
}

export const GAMES: readonly Game[] = [
  {
    id: 'dakart', name: 'DAKART', logo: dakartLogo(), icon: 'docs/marca/dakart/icono.svg', theme: '#1a1210', title: 'DAKART: rally del desierto para jugar en el navegador', genre: 'Carreras de rally', players: [1, 20],
    description: 'DAKART es un juego de rally del desierto, gratis en el navegador. Mundo abierto, ruta libre, dos rallys por etapas y tu carrera en vivo, como en televisión.',
    line: 'Rally del desierto. Nadie te dice por dónde ir, y la carrera sale en vivo.',
    facts: [['Se juega', 'Solo o con hasta 20 amigos en línea; de 2 a 4 en el mismo computador'], ['Con', 'Teclado o control de Xbox, PlayStation o Switch'], ['Estado', 'Beta, gratis']],
    body: [
      { h: 'La ruta la escoges tú', alt: 'Dos carros de rally por un valle de arena entre paredes de roca, cada uno por su lado', p: ['En las etapas abiertas hay un mundo de 8 por 8 kilómetros, una brújula y una carta de papel con relieve. Entre la salida y la meta hay cinco hitos. Por dónde llegas a cada uno es cosa tuya.', 'Hay dos rallys. El 2026 tiene catorce etapas: salinas de noche, páramo, cañones, selva, un volcán despierto, un glaciar sin señal. El 2027 tiene diez, por lugares reales de Arabia: del mar Rojo a las dunas del Cuarto Vacío, y de vuelta al mar. Las etapas te van entregando carros, y entre una y otra hay campamento para repararlos.'] },
      { h: 'Tu carrera, como en televisión', alt: 'Un helicóptero naranja sigue desde lejos a un carro que cruza el desierto', p: ['Mientras corres, un director automático arma un programa con lo que está pasando: helicóptero, camarógrafos en la ruta, dron y cámara a bordo. Dos presentadores comentan cada golpe y cada adelantada.', 'Lo ves en una esquina mientras manejas, a pantalla completa, o entras a ver la carrera de otra persona.'] },
      { h: 'Los carros se acaban', alt: 'Carro azul de rally con cuatro faros prendidos, de noche sobre hielo y con una aurora verde detrás', p: ['Derrapan, saltan, se abollan donde les pegan y se llenan de barro. Hay quince, desde el Colibrí, que perdona casi todo, hasta un camión que se abre paso solo.', 'También hay nueve pistas cerradas donde casi todo se puede derrumbar.'] },
    ],
    controls: [['Flechas o WASD', 'acelerar, frenar y girar'], ['C', 'cambiar de cámara, también desde la cabina'], ['B', 'la transmisión en vivo'], ['Z', 'mirar atrás']],
    alt: 'Un carro de rally con faros prendidos cruza una duna levantando arena',
    play: 'jugar/invitados/derrape/',
  },
  {
    id: 'apagon', name: 'APAGÓN', logo: markSvg(), icon: 'apps/screen/invitados/apagon/icono.svg', theme: '#14171a', title: 'APAGÓN: juego de construir una ciudad, en el navegador', genre: 'Construcción de ciudades y estrategia', players: [1, 4],
    description: 'APAGÓN es un juego de ciudad gratis en el navegador. Levanta un caserío hasta una metrópoli de neón, contra otras tres ciudades conectadas a la misma red.',
    line: 'Cuatro ciudades, una sola red. Siempre hay una ventana prendida.',
    facts: [['Se juega', 'Solo contra otras tres ciudades, o con hasta tres amigos en línea'], ['Dura', 'Unos 40 minutos, o sin final'], ['Con', 'Mouse y teclado, o con los dedos']],
    body: [
      { h: 'De caserío a neón', alt: 'Barrio de casas y fábricas de ladrillo rodeado de árboles, al atardecer', p: ['Empiezas con unas casas, una huerta y un molino. Pasas por la industria y el concreto, y terminas en una ciudad de torres y avisos prendidos. Hay 64 edificios, y dónde pones cada uno cambia cuánto rinde.', 'La gente necesita techo, agua, comida, luz y trabajo. Los edificios necesitan gente, energía y material. Lo que falla tumba lo que depende de eso.'] },
      { h: 'La oscuridad se riega', alt: 'Una planta de energía entre torres altas al anochecer, con luces rojas', p: ['Si una planta se cae y las demás no aguantan su carga, caen también, y el apagón corre de un sector a otro. Se evita con plantas de sobra, mantenimiento y baterías.', 'Cuando la energía no alcanza, tú decides a quién se le corta primero.'] },
      { h: 'Las otras ciudades también juegan', alt: 'El juego por dentro: la ciudad, lo que entra y sale cada mes, los consejos y la tabla de las cuatro ciudades', p: ['Compran, venden, prestan plata, votan y se expanden con las mismas reglas que tú. Se puede ganar por economía, por deudas, por votos o prendiendo la Gran Vela.', 'Un gabinete de consejeros te dice qué va mal y qué podrías hacer hoy.'] },
    ],
    controls: [['Arrastrar', 'moverse por la ciudad'], ['Rueda o dos dedos', 'acercarse y alejarse'], ['Clic derecho y arrastrar', 'girar la cámara'], ['Espacio', 'pausar']],
    alt: 'Ciudad de torres de concreto al anochecer, con ventanas y avisos de neón prendidos',
    play: 'jugar/invitados/apagon/',
  },
];

const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const row = ([k, v]: readonly [string, string]): string => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`;

function gamePage(g: Game): string {
  const repo = '../../../', others = [...GAMES.filter((o) => o !== g).map((o) => `<a href="../${o.id}/">${esc(o.name)}</a>`), '<a href="../pulso/">PULSO</a>'];
  return `<!doctype html>
<html lang="es">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
    <title>${esc(g.title)}</title>
    <meta name="description" content="${esc(g.description)}">
    <meta name="theme-color" content="${g.theme}">
    <meta name="color-scheme" content="dark">
    <meta property="og:type" content="website">
    <meta property="og:locale" content="es_CO">
    <meta property="og:site_name" content="${esc(g.name)}">
    <meta property="og:title" content="${esc(g.title)}">
    <meta property="og:description" content="${esc(g.line)}">
    <meta name="twitter:card" content="summary_large_image">
    <link rel="icon" href="${repo}${g.icon}" type="image/svg+xml">
    <link rel="stylesheet" href="../game.css">
  </head>
  <body class="gp gp-${g.id}">
    <header class="gp-top">
      <a class="gp-logo" href="../${g.id}/" aria-label="${esc(g.name)}">${g.logo}</a>
      <a class="gp-raster" href="../">Un juego de RASTER</a>
    </header>
    <main>
      <section class="gp-hero">
        <img src="/juegos/${g.id}.jpg" alt="${esc(g.alt)}" width="1280" height="720" fetchpriority="high">
        <div class="gp-hero-text">
          <h1>${g.logo}</h1>
          <p>${esc(g.line)}</p>
          <a class="gp-play" href="../${g.play}" data-testid="game-play">Jugar gratis</a>
          <p class="gp-note">Se abre aquí mismo, en el navegador. También está en la Tienda de <a href="../descargas/">RASTER para Windows</a>.</p>
        </div>
      </section>
      <dl class="gp-facts">${g.facts.map(row).join('')}</dl>
${g.body.map((s, i) => `      <section class="gp-part">
        <img src="/juegos/${g.id}-${i + 1}.jpg" alt="${esc(s.alt)}" width="1280" height="720" loading="lazy">
        <div><h2>${esc(s.h)}</h2>${s.p.map((p) => `<p>${esc(p)}</p>`).join('')}</div>
      </section>`).join('\n')}
      <section class="gp-keys"><h2>Cómo se maneja</h2><dl>${g.controls.map(row).join('')}</dl><a class="gp-play" href="../${g.play}">Jugar gratis</a></section>
    </main>
    <footer class="gp-foot">
      <p>${esc(g.name)} · Un juego de Mamut Herd</p>
      <p><a href="../">RASTER</a> · ${others.join(' · ')} · <a href="../descargas/">Descargas</a></p>
    </footer>
  </body>
</html>
`;
}

const gameAt = (path: string): Game | undefined => GAMES.find((o) => path.replace(/index\.html$/, '') === `/${o.id}/`);

/** La página que va en `path` (como la pide Vite), o null si no es de un juego de aquí. */
export const pageAt = (path: string): string | null => { const g = gameAt(path); return g ? gamePage(g) : null; };

/** Imagen que sale al compartir la página. */
export const shareImage = (path: string): string => { const g = gameAt(path); return g ? `juegos/${g.id}-compartir.jpg` : 'compartir.png'; };

const MAMUT = { '@type': 'Organization', name: 'Mamut Herd' };
/** Los datos con los que Google entiende qué es la página (schema.org). Solo lo que es cierto. */
export function factsFor(path: string, site: string): object | null {
  if (path === '/') return { '@context': 'https://schema.org', '@graph': [
    { '@type': 'WebSite', name: 'RASTER', alternateName: ['RASTER Mamut Herd', 'RASTER juegos en la pared'], url: `${site}/`, inLanguage: 'es', publisher: MAMUT },
    { '@type': 'SoftwareApplication', name: 'RASTER', applicationCategory: 'GameApplication', operatingSystem: 'Windows, Android', url: `${site}/`, image: `${site}/compartir.png`, description: 'Convierte paredes en pantallas para jugar en grupo con el celular y proyectar arte.', offers: { '@type': 'Offer', price: 0, priceCurrency: 'COP' }, author: MAMUT },
  ] };
  if (path === '/pulso/') return { '@context': 'https://schema.org', '@type': ['VideoGame', 'WebApplication'], name: 'PULSO', description: 'Juego musical en el que la letra de la canción es el mapa.', url: `${site}${path}`, inLanguage: 'es', genre: 'Plataformas musical', applicationCategory: 'GameApplication', operatingSystem: 'Navegador web, Windows', gamePlatform: ['Navegador web', 'Windows'], offers: { '@type': 'Offer', price: 0, priceCurrency: 'COP' }, isPartOf: { '@type': 'WebSite', name: 'RASTER', url: `${site}/` } };
  const g = gameAt(path); if (!g) return null;
  return { '@context': 'https://schema.org', '@type': ['VideoGame', 'WebApplication'], name: g.name, description: g.description, url: `${site}${path}`, image: `${site}/juegos/${g.id}.jpg`, inLanguage: 'es', genre: g.genre, applicationCategory: 'GameApplication', operatingSystem: 'Navegador web, Windows', gamePlatform: ['Navegador web', 'Windows'], numberOfPlayers: { '@type': 'QuantitativeValue', minValue: g.players[0], maxValue: g.players[1] }, offers: { '@type': 'Offer', price: 0, priceCurrency: 'COP' }, author: MAMUT, isPartOf: { '@type': 'WebSite', name: 'RASTER', url: `${site}/` } };
}

/** Lo que Google debe encontrar. Lo de adentro (revisar, avisos, mi espacio) no va. */
export const PUBLIC: readonly string[] = ['/', ...GAMES.map((g) => `/${g.id}/`), '/pulso/', '/descargas/', '/comunidad/', '/comunidad/paredes/', '/comunidad/preguntas/', '/jugar/'];
export const sitemap = (site: string): string => `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${PUBLIC.map((p) => `  <url><loc>${site}${p}</loc></url>`).join('\n')}\n</urlset>\n`;
export const robots = (site: string): string => `User-agent: *\nAllow: /\n${site ? `\nSitemap: ${site}/sitemap.xml\n` : ''}`;
