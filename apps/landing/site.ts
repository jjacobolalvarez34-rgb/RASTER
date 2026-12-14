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
const whatsapp = String(import.meta.env.VITE_WHATSAPP ?? '').replace(/\D/g, '');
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
const RELEASE_REPO = (import.meta.env.VITE_RELEASE_REPO ?? '').trim() || 'rastermamut-del/RASTER';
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
      li.className = `dl dl-${d.platform}`;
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
