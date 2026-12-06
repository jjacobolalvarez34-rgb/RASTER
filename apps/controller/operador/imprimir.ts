// Etapa 5 (piloto): tarjetas con QR para las mesas y guía rápida para el personal del bar.
// Se abre desde el panel del operador y se imprime en A4. El QR lleva al control SIN código de
// sala (el código cambia cada noche): el celular pide el código que se ve en la pared.

import './imprimir.css';
import { renderSVG } from 'uqr';
import { SERVER_PORT } from '@raster/shared';

interface Net {
  lanAddresses: string[];
  controllerPort: number;
  controllerPath: string;
}

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const isLocal = (h: string) => ['localhost', '127.0.0.1', '::1', '[::1]'].includes(h);

/** Dirección del control para los celulares: la de la red local, nunca "localhost". */
async function controllerUrl(): Promise<string | null> {
  const server = location.port === String(SERVER_PORT) ? location.origin : `${location.protocol}//${location.hostname}:${SERVER_PORT}`;
  try {
    const net = (await (await fetch(`${server}/red`)).json()) as Net;
    const host = net.lanAddresses[0] ?? (isLocal(location.hostname) ? null : location.hostname);
    return host ? `http://${host}:${net.controllerPort}${net.controllerPath}` : null;
  } catch {
    // Sin el servidor: la misma dirección por la que se abrió esta página.
    if (isLocal(location.hostname)) return null;
    return `${location.origin}${location.pathname.replace(/operador\/.*$/, '')}`;
  }
}

function card(url: string, shown: string): string {
  return `<article class="card">
    <p class="card-brand">RASTER</p>
    <h2 class="card-title">Escanea y juega</h2>
    <div class="card-qr">${renderSVG(url, { border: 1, ecc: 'M' })}</div>
    <ol class="card-steps">
      <li>Conéctate al wifi del lugar.</li>
      <li>Escanea el código con la cámara.</li>
      <li>Escribe el <b>código de sala</b> que ves en la pared.</li>
    </ol>
    <p class="card-url">o abre <b>${shown}</b></p>
    <p class="card-foot">Tu celular es el control. Sin descargar nada.</p>
  </article>`;
}

const GUIDE = `<section class="page guide">
  <header class="guide-head"><p class="card-brand">RASTER</p><h2>Guía rápida para el personal</h2></header>
  <div class="guide-cols">
    <div>
      <h3>Antes de abrir</h3>
      <ul class="check">
        <li>Computador cargado, con su cargador.</li>
        <li>Proyector, cable HDMI, extensión y regleta.</li>
        <li>Router o celular con zona wifi propia (no depender del wifi del bar).</li>
        <li>Proyector firme (soporte o trípode), sin que lo golpeen.</li>
        <li>Abrir RASTER: la pared muestra el QR y el código de sala.</li>
        <li>Revisar la calibración (que la imagen calce con la pared).</li>
        <li>Tarjetas con QR en las mesas.</li>
        <li>Abrir el panel del operador en el celular del encargado (la clave sale en el computador).</li>
        <li>Probar con un celular: entrar y moverse.</li>
        <li>Celular para grabar la noche.</li>
      </ul>
    </div>
    <div>
      <h3>Durante la noche</h3>
      <ul>
        <li><b>Para jugar:</b> cada mesa escanea, escribe el código de la pared y pone su nombre.</li>
        <li><b>Empezar:</b> en el panel, el botón rojo de jugar.</li>
        <li><b>Pausar o volver a la sala:</b> desde el panel.</li>
        <li><b>Alguien molesta:</b> en el panel, Jugadores, sacarlo (pide confirmar).</li>
        <li><b>Torneo:</b> en el panel, Torneo (llaves 1 contra 1).</li>
        <li><b>Sin juego:</b> en el panel, Visuales, para que la pared siga la música.</li>
      </ul>
      <h3>Si algo falla</h3>
      <ul>
        <li><b>Un celular no entra:</b> que esté en el mismo wifi que el computador; revisar el código de sala.</li>
        <li><b>"No encontramos esa sala":</b> el código cambió; escribir el que está en la pared ahora.</li>
        <li><b>Se cayó un celular:</b> volver a abrir la página; vuelve con el mismo jugador.</li>
        <li><b>La pared se congeló:</b> cerrar y abrir RASTER. La calibración y la tabla de la noche se guardan solas.</li>
        <li><b>La imagen no calza:</b> panel, Imagen en la pared, Calibrar.</li>
      </ul>
    </div>
  </div>
  <p class="guide-foot">Anotar todo lo que falle o se sienta raro: hora, qué pasó y qué se hizo.</p>
</section>`;

async function render(): Promise<void> {
  const url = await controllerUrl();
  const note = $('net-note');
  const sheets = Number($<HTMLSelectElement>('sheets').value);
  const withGuide = $<HTMLInputElement>('with-guide').checked;
  if (!url) {
    note.textContent = 'No se encontró la red: conecta el computador al wifi y vuelve a abrir esta página.';
    note.classList.add('bad');
    $('pages').innerHTML = withGuide ? GUIDE : '';
    return;
  }
  const shown = url.replace(/^http:\/\//, '').replace(/\/$/, '');
  note.textContent = `Las tarjetas llevan a ${shown}. Si mañana el computador cambia de red, imprímelas de nuevo.`;
  note.classList.remove('bad');
  const page = `<section class="page cards">${Array.from({ length: 6 }, () => card(url, shown)).join('')}</section>`;
  $('pages').innerHTML = Array.from({ length: sheets }, () => page).join('') + (withGuide ? GUIDE : '');
  $('pages').dataset.url = url;
}

$('sheets').addEventListener('change', () => void render());
$('with-guide').addEventListener('change', () => void render());
$('print').addEventListener('click', () => window.print());
void render();
