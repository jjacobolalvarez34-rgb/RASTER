// Música en el panel del operador (D-100, D-108): Sonora manejada desde el celular de quien atiende.
// Lo mismo que el panel de la pantalla (F2), sin tapar la pared: qué suena, anterior, pausa,
// siguiente, volumen y "Poner" (busca y toca lo primero que encuentra).
// El servidor manda: el celular solo pide órdenes; lo que suena lo dice Sonora.

import type { ClientToServerEvents, MusicOrder, MusicState, ServerToClientEvents } from '@raster/shared';
import type { Socket } from 'socket.io-client';

type Sock = Socket<ServerToClientEvents, ClientToServerEvents>;

/** Qué dice la línea de estado según lo que contestó Sonora. */
export function musicLine(s: MusicState | null, asked: boolean): string {
  if (!s) return asked ? 'Abriendo la música en la pantalla…' : 'Sonora, el reproductor que viene con RASTER. Suena en el equipo que proyecta.';
  if (s.missing) return 'Este equipo no tiene Sonora: viene con la app de RASTER.';
  if (!s.available) return 'No se pudo abrir la música. Revisa que el equipo tenga internet y prueba otra vez.';
  if (!s.title) return 'Nada sonando. Escribe una canción o un artista y toca Poner.';
  return s.playing ? 'Sonando' : 'En pausa';
}

const pct = (v: number) => Math.round(Math.min(1, Math.max(0, v)) * 100);

export function setupMusic(socket: Sock, $: <T extends HTMLElement>(id: string) => T): void {
  const status = $('music-status');
  const now = $('music-now');
  const controls = $('music-controls');
  const play = $<HTMLButtonElement>('music-play');
  const prev = $<HTMLButtonElement>('music-prev');
  const next = $<HTMLButtonElement>('music-next');
  const volume = $<HTMLInputElement>('music-volume');
  const connect = $<HTMLButtonElement>('music-open');
  const show = $<HTMLButtonElement>('music-show');
  const put = $<HTMLFormElement>('music-put');
  const q = $<HTMLInputElement>('music-q');
  let state: MusicState | null = null;
  let asked = false;

  const render = () => {
    status.textContent = musicLine(state, asked);
    const ready = !!state?.available;
    controls.hidden = !ready;
    show.hidden = !ready;
    put.hidden = !ready;
    connect.hidden = ready || !!state?.missing;
    connect.disabled = asked && !state;
    now.textContent = ready && state?.title ? [state.title, state.artists].filter(Boolean).join(' · ') : '';
    if (!state || !ready) return;
    play.textContent = state.playing ? 'Pausa' : 'Seguir';
    prev.disabled = !state.hasPrevious;
    next.disabled = !state.hasNext;
    // Mientras se arrastra, no se le cambia el valor bajo el dedo.
    if (document.activeElement !== volume) volume.value = String(pct(state.volume));
  };
  const update = (s: MusicState) => {
    state = s;
    asked = false;
    render();
  };
  const order = (o: MusicOrder, value?: number) => socket.emit('music:order', { order: o, ...(value === undefined ? {} : { value }) }, update);

  connect.addEventListener('click', () => {
    asked = true;
    render();
    socket.timeout(30_000).emit('music:open', (err: unknown, s?: MusicState) => update(err || !s ? { available: false, title: null, artists: null, cover: null, playing: false, positionMs: 0, durationMs: 0, volume: 1, muted: false, hasNext: false, hasPrevious: false } : s));
  });
  play.addEventListener('click', () => {
    if (state) update({ ...state, playing: !state.playing });
    order('pausa');
  });
  prev.addEventListener('click', () => order('anterior'));
  next.addEventListener('click', () => order('siguiente'));
  volume.addEventListener('change', () => order('volumen', Number(volume.value) / 100));
  show.addEventListener('click', () => order('mostrar'));
  put.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = q.value.trim();
    if (!text) return;
    socket.emit('music:order', { order: 'poner', q: text }, update);
    status.textContent = `Buscando ${text}…`;
    q.value = '';
    q.blur();
  });
  socket.on('music:state', (s) => update(s));
  render();
}
