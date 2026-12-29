// DAKART: la publicidad del comienzo (D-192). Primero la cortinilla de Mamut Herd, una vez por sesión, y después un anuncio de
// sus productos, que va rotando. Las frases son las que están publicadas en la página de Mamut Herd: no se cambian ni se les
// agregan precios, cifras o clientes. Las letras vienen en trazos (scripts/dakart-pauta.py), con la fuente de cada marca.

import type { Cut } from './opening.ts';

export interface Ad {
  id: string;
  name: string;
  line: string;
  url: string;
  /** El sello de Mamut Herd que va con ese fondo. Lo que es de la casa misma no lo lleva. */
  seal?: 'oscuro' | 'claro' | 'negro';
  /** La animación que cuenta qué hace. Una sola por producto, y se mueve en pauta.css. */
  mark: string;
}
const BARS = [96, 70, 110, 84];
export const ADS: readonly Ad[] = [
  { id: 'nef', name: 'Nef', line: 'Clientes que vuelven.', url: 'nef-73r.pages.dev', seal: 'oscuro', mark: `<svg viewBox="0 0 400 300"><g fill="none" stroke="#FF6B35" stroke-width="7">${[0, 1, 2].map((i) => `<path class="ola" style="--i:${i}" d="M${190 + i * 22} ${104 - i * 13}A${84 + i * 26} ${84 + i * 26} 0 0 1 ${190 + i * 22} ${196 + i * 13}"/>`).join('')}</g><circle cx="120" cy="150" r="66" fill="none" stroke="#FF6B35" stroke-width="11.5"/><circle class="late" cx="120" cy="150" r="29" fill="#FF6B35"/><g class="cel"><rect x="282" y="62" width="92" height="176" rx="15" fill="#F5F1EA"/><rect x="290" y="74" width="76" height="152" rx="7" fill="#1D1B18"/><g class="carta"><rect x="298" y="84" width="60" height="42" rx="5" fill="#FF6B35"/><rect x="298" y="136" width="60" height="9" rx="3" fill="#F5F1EA"/><rect x="298" y="152" width="42" height="9" rx="3" fill="#F5F1EA"/><rect x="298" y="194" width="60" height="22" rx="6" fill="#F5F1EA"/></g></g></svg>` },
  { id: 'tino', name: 'Tino', line: 'Cada noche, punto por punto, sabes si la plata cuadró.', url: 'tino-beige-one.vercel.app', seal: 'claro', mark: `<svg viewBox="0 0 400 300">${BARS.map((w, i) => `<rect x="${60 + 110 - w}" y="${40 + i * 42}" width="${w}" height="24" rx="4" fill="#22161F"/><rect class="monto" style="--i:${i}" x="230" y="${40 + i * 42}" width="${w}" height="24" rx="4" fill="#74305F"/>`).join('')}<rect x="60" y="214" width="280" height="5" fill="#22161F"/><path class="chulo" d="M160 254 L192 284 L250 232" fill="none" stroke="#74305F" stroke-width="17" stroke-linecap="round" stroke-linejoin="round" pathLength="1"/></svg>` },
  { id: 'antesala', name: 'Antesala', line: 'Su lugar, antes de llegar.', url: 'antesala-mauve.vercel.app', seal: 'negro', mark: '<div class="puerta"><svg viewBox="0 0 200 260"><rect width="200" height="260" fill="#D2B88C"/><path d="M0 260 L62 176 H138 L200 260Z" fill="#111B33" opacity=".22"/><rect x="62" y="58" width="76" height="118" fill="#F1EEE7"/><path d="M62 176 V122 Q84 104 100 122 T138 116 V176Z" fill="#111B33" opacity=".5"/><circle cx="116" cy="88" r="11" fill="#D2B88C"/><path d="M0 0 L62 58 M200 0 L138 58" stroke="#111B33" stroke-width="1.5" opacity=".35"/></svg><i></i><i></i></div>' },
  { id: 'raster', name: 'RASTER', line: 'Tu pared es una consola.', url: 'rastermamut.pages.dev', seal: 'oscuro', mark: '<div class="muro"><div><svg viewBox="0 0 320 180"><rect width="320" height="180" fill="#050506"/><g fill="#F2F2F2"><rect x="24" y="136" width="86" height="12"/><rect x="142" y="106" width="70" height="12"/><rect x="244" y="74" width="54" height="12"/></g><rect class="salta" x="52" y="112" width="24" height="24" fill="#FF2D55"/><rect x="260" y="50" width="24" height="24" fill="#2E6BFF"/><rect x="2" y="2" width="316" height="176" fill="none" stroke="#F2F2F2" stroke-width="4"/></svg></div></div>' },
  { id: 'prodigia', name: 'Prodigia', line: 'Entrena tu cabeza en 60 segundos.', url: 'prodigia-sandy.vercel.app', seal: 'oscuro', mark: '<svg viewBox="0 0 100 100"><defs><linearGradient id="ad-star" x1="0%" y1="100%" x2="100%" y2="0%"><stop offset="0%" stop-color="#A794FF"/><stop offset="50%" stop-color="#E4CBA0"/><stop offset="100%" stop-color="#FFC53D"/></linearGradient><path id="ad-arm" d="M0,0 C-10,-9 -5,-27 0.5,-36 C4,-24 7,-8 0,0 Z"/></defs><circle class="anillo" cx="50" cy="50" r="34" fill="none" stroke="#7C5CFF" stroke-width="14" pathLength="100" transform="rotate(82 50 50)"/><g class="chispa"><g transform="translate(82 44) rotate(14) scale(.8)" fill="url(#ad-star)"><use href="#ad-arm"/><use href="#ad-arm" transform="rotate(180) scale(0.33)"/><use href="#ad-arm" transform="rotate(84) scale(0.2)"/><use href="#ad-arm" transform="rotate(268) scale(0.15)"/></g></g></svg>' },
  { id: 'impromptu', name: 'impromptu', line: 'Videos de piano con notas cayendo.', url: 'impromptu-lovat-one.vercel.app', seal: 'oscuro', mark: `<svg viewBox="0 0 122 100"><defs><clipPath id="ad-roll"><rect width="122" height="68"/></clipPath></defs><g clip-path="url(#ad-roll)" fill="#FF9F1C">${[[0, 22, 0], [2, 28, 0.7], [4, 14, 1.3], [7, 24, 0.35], [8, 18, 1.8], [5, 30, 2.3], [1, 16, 2.7]].map(([k, h, d]) => `<rect class="nota" style="--d:${d}s" x="${6 + k! * 12.2}" y="${-h!}" width="11" height="${h}" rx="1"/>`).join('')}</g><rect x="5" y="68" width="112" height="2" fill="#FF9F1C"/>${Array.from({ length: 9 }, (_, i) => `<rect x="${6 + i * 12.2}" y="70" width="11" height="22" rx="1" fill="#E8E4DC"/>`).join('')}${[[0, 0], [2, 0.7], [4, 1.3], [7, 0.35], [8, 1.8], [5, 2.3], [1, 2.7]].map(([k, d]) => `<rect class="tecla" style="--d:${d}s" x="${6 + k! * 12.2}" y="70" width="11" height="22" rx="1" fill="#FF9F1C"/>`).join('')}</svg>` },
  { id: 'medida', name: 'Mamut a la medida', line: 'Tu página web o tu software, hecho a la medida.', url: 'mamutherdpage.vercel.app', mark: `<svg viewBox="0 0 400 300"><rect x="30" y="22" width="340" height="256" rx="12" fill="#16293D"/>${[['M52 42h296v26H52z', '#C5D9E6'], ['M52 86h190v40H52z', '#EEF3F6'], ['M52 138h140v16H52z', '#C5D9E6'], ['M262 86h86v68h-86z', '#F5941F'], ['M52 176h88v82H52z', '#C5D9E6'], ['M156 176h88v82h-88z', '#C5D9E6'], ['M260 176h88v82h-88z', '#C5D9E6']].map(([d, c], i) => `<path class="bloque" style="--i:${i}" d="${d}" fill="${c}"/>`).join('')}</svg>` },
];
const at = (file: string): string => new URL(`pauta/${file}`, location.href).href;
export const markVideo = (): string => at('mamut.mp4');
/** El anuncio completo, listo para poner. */
export function adHtml(a: Ad): string {
  const name = a.id === 'raster' ? '<b class="ad-word">RASTER</b>' : `<img class="ad-name" src="${at(`${a.id}-nombre.svg`)}" alt="${a.name}">`;
  return `<div class="ad ad-${a.id}"><div class="ad-mark" aria-hidden="true">${a.mark}</div><div class="ad-text">${name}<img class="ad-line" src="${at(`${a.id}-frase.svg`)}" alt="${a.line}"><span>${a.url}</span></div>${a.seal ? `<img class="ad-seal" src="${at(`sello-${a.seal}.svg`)}" alt="Un producto de Mamut Herd">` : ''}<em>Publicidad</em></div>`;
}
const KEY = 'dakart.pauta';
/** El que sigue. Se acuerda entre partidas, para que no salga siempre el mismo. */
export function nextAd(): Ad {
  let n = Math.floor(Math.random() * ADS.length);
  try { n = Number(localStorage.getItem(KEY)) || 0; localStorage.setItem(KEY, String((n + 1) % ADS.length)); } catch { /* sin memoria: al azar */ }
  return ADS[Math.abs(Math.floor(n)) % ADS.length]!;
}
export const SPOT = 6;
let greeted = false;
/** Lo que va antes del logo: la cortinilla, si en esta sesión no ha salido, y un anuncio. */
export function adBreak(): Cut[] {
  const cuts: Cut[] = [...(greeted ? [] : [{ scene: 'marca' as const, shot: 0, seconds: 4 }]), { scene: 'pauta', shot: 0, seconds: SPOT }];
  greeted = true;
  return cuts;
}
