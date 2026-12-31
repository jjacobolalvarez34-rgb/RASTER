// Sitio web de RASTER: fondo de muro de LED, secciones que "se proyectan" al bajar,
// enlaces de contacto y lista de descargas.

import './style.css';
import { glitchLogoUrl, startBackdrop } from '@raster/brand';
import { startMotion } from './motion.ts';
import { directUrl, pickFiles, type GithubRelease } from './releases.ts';

declare const __DOWNLOADS__: {
  id: string;
  platform: 'windows' | 'android';
  title: string;
  detail: string;
  file: string;
  mb: number;
}[];
declare const __VERSION__: string;


// ─── Fondo: el muro de LED (quieto si la persona pidió menos movimiento) ───
const canvas = document.getElementById('wall-dither') as HTMLCanvasElement | null;
const beam = document.getElementById('wall-scan');
if (canvas && beam) {
  let hidden = document.hidden;
  document.addEventListener('visibilitychange', () => (hidden = document.hidden));
  // 90 filas de LED a lo alto de la ventana.
  startBackdrop(canvas, beam, () => hidden, () => window.innerHeight / 90);
}

// ─── Menú del celular (pedido del dueño, 2026-12-14) ───
// En vertical la barra de arriba solo cabe "Descargar": este botón abre un tablero con todo el
// sitio en tarjetas grandes (jugar, descargar, comunidad, cómo funciona...), para guiarse.
const top = document.querySelector<HTMLElement>('.top');
if (top) {
  // Las páginas de adentro (descargas/, comunidad/) enlazan con "../"; la portada, con "./".
  const base = top.querySelector('.top-brand')?.getAttribute('href') ?? './';
  const home = document.body.classList.contains('page-home') || !!document.getElementById('hero-title');
  const at = (hash: string) => (home ? hash : `${base}${hash}`);
  const tiles: [href: string, title: string, line: string, tone?: string][] = [
    [`${base}jugar/`, 'Jugar aquí', 'En el navegador, con el dedo o un mando', 'red'],
    [`${base}descargas/`, 'Descargar', 'Windows y Android, gratis', 'green'],
    [`${base}comunidad/`, 'Comunidad', 'Artes para proyectar en tu pared', 'blue'],
    [`${base}dakart/`, 'DAKART', 'Rally del desierto, con la carrera en vivo', 'dakart'],
    [`${base}apagon/`, 'APAGÓN', 'Levanta una ciudad y que no se apague', 'apagon'],
    [`${base}pulso/`, 'PULSO', 'El juego musical y sus niveles', 'pulso'],
    [at('#como'), 'Cómo funciona', 'Proyector, celulares y listo'],
    [at('#lineas'), 'Qué trae', 'Juegos, arte y tu propio contenido'],
    [at('#planes'), 'Planes', 'Gratis y Pro'],
    [at('#demo'), 'Para tu bar o evento', 'Escríbenos'],
    [base, 'Inicio', 'La portada de RASTER'],
  ];
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'top-menu';
  btn.dataset.testid = 'landing-menu';
  btn.setAttribute('aria-expanded', 'false');
  btn.setAttribute('aria-controls', 'site-menu');
  btn.innerHTML = '<span class="top-menu-bars" aria-hidden="true"><i></i><i></i><i></i></span><span>Menú</span>';
  const sheet = document.createElement('nav');
  sheet.id = 'site-menu';
  sheet.className = 'site-menu';
  sheet.dataset.testid = 'landing-menu-sheet';
  sheet.setAttribute('aria-label', 'Todo el sitio');
  sheet.hidden = true;
  sheet.innerHTML = `<ul>${tiles
    .map(([href, title, line, tone]) => `<li><a href="${href}"${tone ? ` data-tone="${tone}"` : ''}><b>${title}</b><span>${line}</span></a></li>`)
    .join('')}</ul>`;
  const setOpen = (open: boolean) => {
    sheet.hidden = !open;
    btn.setAttribute('aria-expanded', String(open));
    btn.querySelector('span:last-child')!.textContent = open ? 'Cerrar' : 'Menú';
    document.body.classList.toggle('menu-open', open);
  };
  btn.addEventListener('click', () => setOpen(!!sheet.hidden));
  sheet.addEventListener('click', (e) => {
    if ((e.target as HTMLElement).closest('a')) setOpen(false);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !sheet.hidden) setOpen(false);
  });
  top.append(btn);
  top.after(sheet);
}

// ─── Logo animado ───
const logo = document.getElementById('hero-logo') as HTMLImageElement | null;
if (logo) logo.src = glitchLogoUrl();
startMotion();

// ─── Secciones que se proyectan: un haz las dibuja de arriba abajo al entrar en pantalla ───
const sections = document.querySelectorAll<HTMLElement>('.proj');
if (!('IntersectionObserver' in window)) {
  sections.forEach((s) => s.classList.add('is-on'));
} else {
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        e.target.classList.add('is-on');
        io.unobserve(e.target);
      }
    },
    { threshold: 0.18 },
  );
  sections.forEach((s) => io.observe(s));
}

// ─── Contacto: "Escríbenos" abre WhatsApp (VITE_WHATSAPP, solo el número) o lleva a VITE_CONTACT_URL; sin ninguna, "Muy pronto" ───
// El número de Mamut Herd (el dueño lo dio para la web, 2026-12-15); VITE_WHATSAPP lo cambia sin tocar el código.
const WHATSAPP_MAMUT = '573204871882';
const whatsapp = String(import.meta.env.VITE_WHATSAPP || WHATSAPP_MAMUT).replace(/\D/g, '');
const contact = whatsapp
  ? `https://wa.me/${whatsapp}?text=${encodeURIComponent('Hola, quiero llevar RASTER a mi lugar.')}`
  : String(import.meta.env.VITE_CONTACT_URL ?? '').trim();
document.querySelectorAll<HTMLAnchorElement>('[data-contact]').forEach((a) => {
  if (contact) {
    a.href = contact;
    if (/^https?:/.test(contact)) {
      a.target = '_blank';
      a.rel = 'noopener';
    }
  } else if (a.closest('#demo')) {
    a.removeAttribute('href');
    a.setAttribute('aria-disabled', 'true');
    a.textContent = 'Muy pronto';
  }
});

// ─── Descargas (solo en /descargas/) ───
// Si el sitio se compiló sin los instaladores (por ejemplo en Cloudflare), "Descargar" baja el
// archivo directo de la versión publicada en GitHub (releases.ts). VITE_RELEASE_REPO cambia el
// repositorio ("cuenta/nombre").
const RELEASE_REPO = (import.meta.env.VITE_RELEASE_REPO ?? '').trim() || 'jjacobolalvarez34-rgb/RASTER';
const list = document.getElementById('downloads');
if (list) {
  const icon = (p: 'windows' | 'android') =>
    p === 'windows'
      ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5.5 10 4.5v7H3zM11 4.3 21 3v8.5H11zM3 12.5h7v7L3 18.5zM11 12.5h10V21l-10-1.4z"/></svg>'
      : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 9h10v8a1 1 0 0 1-1 1h-1v3h-2v-3h-2v3H9v-3H8a1 1 0 0 1-1-1zM4.5 9h1.5v6H4.5zM18 9h1.5v6H18zM8.2 4.2l-.9-1.4.6-.4.9 1.5A6 6 0 0 1 12 3a6 6 0 0 1 3.2.9l.9-1.5.6.4-.9 1.4A5 5 0 0 1 17 8H7a5 5 0 0 1 1.2-3.8zM10 6.2a.7.7 0 1 0 0-1.4.7.7 0 0 0 0 1.4zm4 0a.7.7 0 1 0 0-1.4.7.7 0 0 0 0 1.4z"/></svg>';
  // Desde un Android, primero los APK.
  const first = /android/i.test(navigator.userAgent) ? 'android' : 'windows';
  const items = [...__DOWNLOADS__].sort((a, b) => Number(b.platform === first) - Number(a.platform === first));
  list.replaceChildren(
    ...items.map((d) => {
      const li = document.createElement('li');
      li.className = `dl dl-${d.platform} dl-${d.id}`;
      const ready = d.mb > 0;
      li.innerHTML = `
        <div class="dl-icon">${icon(d.platform)}</div>
        <div class="dl-text">
          <h3>${d.title}</h3>
          <p>${d.detail}</p>
          <p class="dl-file">${d.file}${ready ? ` · ${d.mb.toLocaleString('es')} MB` : ''}</p>
        </div>
        <a class="btn btn-red" href="${ready ? `./archivos/${d.file}` : directUrl(RELEASE_REPO, __VERSION__, d.file)}" download data-file="${d.file}">Descargar</a>`;
      return li;
    }),
  );
  // Desde un celular Android: su archivo primero, marcado (los demás siguen abajo).
  if (/Android/i.test(navigator.userAgent) && !/Android.*(TV|AFT)/i.test(navigator.userAgent)) {
    const mine = list.querySelector<HTMLElement>('.dl-android-celular') ?? null;
    if (mine) {
      mine.classList.add('is-yours');
      mine.querySelector('.dl-text')?.insertAdjacentHTML('afterbegin', '<span class="dl-yours">Para este celular</span>');
      list.prepend(mine);
    }
  }
  const v = document.getElementById('version');
  if (v) v.textContent = __VERSION__;
  // Sin instaladores en el sitio: se busca la versión publicada más nueva con instaladores de RASTER
  // y cada botón apunta a su archivo (con su tamaño). Si GitHub no responde, queda el enlace directo
  // a la versión con la que se compiló el sitio.
  if (!items.some((d) => d.mb > 0)) {
    fetch(`https://api.github.com/repos/${RELEASE_REPO}/releases?per_page=20`, { headers: { Accept: 'application/vnd.github+json' } })
      .then((r) => (r.ok ? (r.json() as Promise<GithubRelease[]>) : null))
      .then((releases) => {
        const got = releases && pickFiles(releases, items.map((d) => d.file), __VERSION__);
        if (!got) return;
        if (v) v.textContent = got.version;
        for (const a of list.querySelectorAll<HTMLAnchorElement>('a[data-file]')) {
          const f = got.files.get(a.dataset.file ?? '');
          const li = a.closest('li');
          if (!f) {
            // Esa versión no trae este archivo: se quita en vez de dejar un botón que falla.
            li?.remove();
            continue;
          }
          a.href = f.url;
          const label = li?.querySelector('.dl-file');
          if (label) label.textContent = `${f.name} · ${f.mb.toLocaleString('es')} MB`;
        }
      })
      .catch(() => undefined);
  }
}
