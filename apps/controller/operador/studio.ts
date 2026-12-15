// RASTER Estudio v0 en el panel del operador (Etapa 8, D-049): subir una imagen, elegir cómo se
// mueve y proyectarla. Pensado para alguien que no programa: subir ya crea un arte con valores
// que se ven bien, la vista previa se mueve como en la pared y "Proyectar" lo pone de una.

import type { Socket } from 'socket.io-client';
import {
  allMasks,
  ART_BACKGROUNDS,
  ART_COLOR_NAME,
  ART_COLORS,
  ART_EFFECT_NAME,
  ART_EFFECTS,
  ART_TEMPLATES,
  artFromTemplate,
  artCells,
  artText,
  newArt,
  renderArtCells,
  renderWallPreview,
  VISUAL_SCENE_NAME,
  wallLookup,
  type CalibrationState,
  type ClientToServerEvents,
  type ArtCells,
  type ServerToClientEvents,
  type StudioArt,
  type StudioState,
  type VisualState,
} from '@raster/shared';
import { StudioSource } from '@raster/brand';

const PW = 160, PH = 90;
/** Vista "en tu pared": la ventana del proyector, un poco más fina que el muro. */
const WW = 192, WH = 108;

export interface StudioPanelOptions {
  socket: Socket<ServerToClientEvents, ClientToServerEvents>;
  /** Dirección del servidor (para subir y bajar imágenes). */
  server: string;
  /** Clave del panel (para subir). */
  key: () => string;
}

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, text = '', className = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (text) e.textContent = text;
  if (className) e.className = className;
  return e;
}

function randomId(): string {
  const abc = 'abcdefghijkmnpqrstuvwxyz23456789';
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return [...bytes].map((b) => abc[b % abc.length]).join('');
}

export function setupStudio({ socket, server, key }: StudioPanelOptions): { setVisual(v: VisualState): void; setCalibration(c: CalibrationState): void } {
  let studio: StudioState = { assets: [], arts: [] };
  let visual: VisualState | null = null;
  let editing: StudioArt | null = null;
  let saveTimer = 0;
  const sources = new Map<string, StudioSource>();
  /** Animaciones Lottie de las que ya se avisó lo que no se dibuja. */
  const warned = new Set<string>();
  let logo: { key: string; cells: ArtCells } | null = null;

  const msg = $('studio-msg');
  const say = (text: string, bad = false) => {
    msg.textContent = text;
    msg.classList.toggle('is-bad', bad);
  };

  // ─── Subir ───
  const file = $<HTMLInputElement>('studio-file');
  file.addEventListener('change', async () => {
    const f = file.files?.[0];
    file.value = '';
    if (!f) return;
    say(`Subiendo ${f.name}…`);
    try {
      const res = await fetch(`${server}/estudio/subir`, {
        method: 'POST',
        headers: { 'x-raster-key': key(), 'x-nombre': encodeURIComponent(f.name.replace(/\.[a-z0-9]+$/i, '')) },
        body: f,
      });
      const body = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string; asset?: { id: string; name: string } };
      if (!body.ok || !body.asset) return say(body.error ?? 'No se pudo subir el archivo', true);
      // Subir ya crea el arte, listo para proyectar.
      const art = newArt(randomId(), body.asset.id, body.asset.name);
      editing = art;
      socket.emit('studio:art', art);
      say('Lista. Elige cómo se mueve y aprieta Proyectar.');
      renderEditor();
    } catch {
      say('Sin conexión con RASTER', true);
    }
  });

  // ─── Editor ───
  const form = $<HTMLFormElement>('studio-editor');
  const nameIn = $<HTMLInputElement>('studio-name');
  const sizeIn = $<HTMLInputElement>('studio-size');
  const intensityIn = $<HTMLInputElement>('studio-intensity');
  const fondoIn = $<HTMLSelectElement>('studio-fondo');
  fondoIn.replaceChildren(...ART_BACKGROUNDS.map((f) => {
    const o = el('option', f === 'negro' ? 'Negro' : `Escena ${VISUAL_SCENE_NAME[f]}`);
    o.value = f;
    return o;
  }));

  const change = (patch: Partial<StudioArt>, now = false) => {
    if (!editing) return;
    editing = { ...editing, ...patch };
    window.clearTimeout(saveTimer);
    const send = () => editing && socket.emit('studio:art', editing);
    if (now) send();
    else saveTimer = window.setTimeout(send, 250);
    renderEditor();
  };
  nameIn.addEventListener('input', () => change({ name: nameIn.value }));
  const textIn = $<HTMLInputElement>('studio-text');
  textIn.addEventListener('input', () => change({ texto: textIn.value }));
  // Un cartel sin imagen: solo texto.
  $('studio-new-text').addEventListener('click', () => {
    const art = newArt(randomId(), null, 'Cartel', '2X1 HASTA LAS 12');
    editing = art;
    socket.emit('studio:art', art);
    say('Escribe tu texto y aprieta Proyectar.');
    renderEditor();
    textIn.focus();
    textIn.select();
  });
  // Plantillas listas (bienvenida, hora feliz, cumpleaños…): un arte armado que solo hay que ajustar.
  const tplIn = $<HTMLSelectElement>('studio-template');
  tplIn.replaceChildren(
    Object.assign(el('option', 'Elegir…'), { value: '' }),
    ...ART_TEMPLATES.map((t) => Object.assign(el('option', t.name), { value: t.id })),
  );
  tplIn.addEventListener('change', () => {
    const tpl = ART_TEMPLATES.find((t) => t.id === tplIn.value);
    tplIn.value = '';
    if (!tpl) return;
    const art = artFromTemplate(randomId(), tpl);
    editing = art;
    socket.emit('studio:art', art);
    say(`${tpl.how} Después aprieta Proyectar.`);
    renderEditor();
    textIn.focus();
    textIn.select();
  });
  sizeIn.addEventListener('input', () => change({ size: Number(sizeIn.value) }));
  intensityIn.addEventListener('input', () => change({ intensity: Number(intensityIn.value) }));
  fondoIn.addEventListener('change', () => change({ fondo: fondoIn.value as StudioArt['fondo'] }, true));
  const desdeIn = $<HTMLInputElement>('studio-desde'), hastaIn = $<HTMLInputElement>('studio-hasta');
  desdeIn.addEventListener('change', () => change({ desde: desdeIn.value || null }, true));
  hastaIn.addEventListener('change', () => change({ hasta: hastaIn.value || null }, true));
  const cuentaIn = $<HTMLInputElement>('studio-cuenta');
  cuentaIn.addEventListener('change', () => change({ cuenta: cuentaIn.value || null }, true));
  form.addEventListener('submit', (e) => e.preventDefault());

  const project = (id: string) => socket.emit('visual:set', { on: true, art: id });
  $('studio-project').addEventListener('click', () => {
    if (!editing) return;
    window.clearTimeout(saveTimer);
    socket.emit('studio:art', editing);
    project(editing.id);
  });
  $('studio-close').addEventListener('click', () => {
    editing = null;
    renderEditor();
  });
  $('studio-delete').addEventListener('click', () => {
    if (!editing) return;
    socket.emit('studio:delete', { kind: 'arte', id: editing.id });
    // Si ningún otro arte usa la imagen, se borra también (no quedan imágenes sueltas).
    const asset = editing.asset;
    if (asset && !studio.arts.some((a) => a.asset === asset && a.id !== editing!.id)) socket.emit('studio:delete', { kind: 'imagen', id: asset });
    editing = null;
    renderEditor();
  });

  function group(id: string, items: readonly string[], names: Record<string, string>, current: string, onPick: (v: string) => void): void {
    $(id).replaceChildren(
      ...items.map((v) => {
        const b = el('button', names[v]!);
        b.type = 'button';
        b.dataset.value = v;
        b.setAttribute('aria-pressed', String(v === current));
        b.addEventListener('click', () => onPick(v));
        return b;
      }),
    );
  }

  function renderEditor(): void {
    form.hidden = !editing;
    if (!editing) return;
    if (document.activeElement !== nameIn) nameIn.value = editing.name;
    if (document.activeElement !== textIn) textIn.value = editing.texto;
    sizeIn.value = String(editing.size);
    intensityIn.value = String(editing.intensity);
    fondoIn.value = editing.fondo;
    if (document.activeElement !== desdeIn) desdeIn.value = editing.desde ?? '';
    if (document.activeElement !== hastaIn) hastaIn.value = editing.hasta ?? '';
    if (document.activeElement !== cuentaIn) cuentaIn.value = editing.cuenta ?? '';
    group('studio-effects', ART_EFFECTS, ART_EFFECT_NAME, editing.effect, (v) => change({ effect: v as StudioArt['effect'] }, true));
    group('studio-colors', ART_COLORS, ART_COLOR_NAME, editing.color, (v) => change({ color: v as StudioArt['color'] }, true));
    const onWall = !!visual?.on && visual.art === editing.id;
    $('studio-project').textContent = onWall ? 'En la pared' : 'Proyectar';
    $('studio-project').classList.toggle('is-on', onWall);
    if (editing.asset) loadSource(editing.asset);
    startPreview();
  }

  // ─── Lista de artes ───
  function renderList(): void {
    const list = $('studio-arts');
    list.replaceChildren(
      ...studio.arts.map((a) => {
        const li = el('li', '', 'studio-art');
        li.dataset.art = a.id;
        const name = el('span', a.name, 'studio-art-name');
        const onWall = !!visual?.on && visual.art === a.id;
        if (onWall) name.append(el('small', ' · en la pared'));
        else if (a.desde) name.append(el('small', ` · sale a las ${a.desde}`, 'is-later'));
        const edit = el('button', 'Editar', 'btn btn-ghost');
        edit.type = 'button';
        edit.addEventListener('click', () => {
          editing = structuredClone(a);
          renderEditor();
        });
        const go = el('button', 'Proyectar', 'btn btn-ghost');
        go.type = 'button';
        go.addEventListener('click', () => project(a.id));
        li.append(name, edit, go);
        return li;
      }),
    );
    $('studio-empty').hidden = studio.arts.length > 0;
  }

  socket.on('studio:state', (s) => {
    studio = s;
    for (const [id, src] of sources)
      if (!s.assets.some((a) => a.id === id)) {
        src.dispose();
        sources.delete(id);
      }
    // Si el arte que se edita se borró (por ejemplo, desde otro panel), se cierra.
    if (editing && !s.arts.some((a) => a.id === editing!.id) && !s.assets.some((x) => x.id === editing!.asset)) editing = null;
    renderList();
    renderEditor();
  });

  // ─── Vista previa: la misma cuenta que la pared, con un ritmo de muestra ───
  const canvas = $<HTMLCanvasElement>('studio-preview');
  canvas.width = PW;
  canvas.height = PH;
  const ctx = canvas.getContext('2d');
  const img = ctx?.createImageData(PW, PH) ?? null;
  let raf = 0;
  let last = 0;

  /** La imagen o el video (se baja la primera vez); solo corre el que se está editando. */
  function loadSource(id: string): StudioSource | null {
    let src = sources.get(id);
    if (src?.failed) {
      src.dispose();
      sources.delete(id);
      src = undefined;
    }
    if (!src) {
      const asset = studio.assets.find((a) => a.id === id);
      if (!asset) return null;
      src = new StudioSource(`${server}/estudio/${id}`, asset.mime);
      sources.set(id, src);
    }
    for (const [other, s] of sources) s.setActive(other === id);
    return src;
  }

  // "El arte" o "En tu pared" (sobre la pared calibrada, con lo tapado y la luz del lugar).
  let view: 'arte' | 'pared' = 'arte';
  let calibKey = '';
  let lut: Int32Array | null = null;
  const wallImg = ctx?.createImageData(WW, WH) ?? null;
  const viewHelp = $('studio-view-help');
  const setView = (v: 'arte' | 'pared') => {
    view = v;
    canvas.width = v === 'pared' ? WW : PW;
    canvas.height = v === 'pared' ? WH : PH;
    canvas.dataset.view = v;
    viewHelp.hidden = v !== 'pared';
    for (const b of $('studio-view').querySelectorAll<HTMLButtonElement>('button')) b.setAttribute('aria-pressed', String(b.dataset.view === v));
  };
  for (const b of $('studio-view').querySelectorAll<HTMLButtonElement>('button')) b.addEventListener('click', () => setView(b.dataset.view as 'arte' | 'pared'));
  let calibCorners: CalibrationState['corners'] = null;
  let calibMasks: CalibrationState['masks'] = [];

  function startPreview(): void {
    if (!raf) raf = requestAnimationFrame(frame);
  }

  function frame(now: number): void {
    raf = 0;
    if (!editing || form.hidden || !ctx || !img) {
      for (const src of sources.values()) src.setActive(false);
      return;
    }
    raf = requestAnimationFrame(frame);
    if (now - last < 33) return;
    last = now;
    const t = now / 1000;
    const source = editing.asset ? loadSource(editing.asset) : null;
    if (source?.notes.length && !warned.has(editing.asset!)) {
      warned.add(editing.asset!);
      say(`Esta animación trae ${source.notes.join(', ')}: eso no se ve en la pared. Si queda rara, expórtala como video.`, true);
    }
    const src = source?.frame(PW, PH) ?? null;
    if (editing.asset && !src) return;
    const text = artText(editing, new Date());
    const k = JSON.stringify([editing.asset, src?.version, text, editing.size]);
    if (logo?.key !== k) logo = { key: k, cells: artCells(src ?? null, text, PW, PH, editing.size) };
    // Ritmo de muestra: un golpe cada medio segundo.
    const beatAge = t % 0.5;
    const lv = { bass: Math.max(0, 1 - beatAge * 2.5), treble: 0.3 + 0.2 * Math.sin(t * 3), beatAge };
    img.data.fill(0);
    const n = renderArtCells(img.data, PW, PH, logo.cells, editing, t, lv);
    canvas.dataset.cells = String(n);
    if (view === 'pared' && wallImg) {
      const k = JSON.stringify([calibCorners, calibMasks]);
      if (k !== calibKey || !lut) {
        calibKey = k;
        lut = wallLookup(calibCorners, calibMasks, WW, WH, PW, PH);
      }
      canvas.dataset.wallLit = String(renderWallPreview(wallImg.data, lut, WW, img.data));
      ctx.putImageData(wallImg, 0, 0);
    } else ctx.putImageData(img, 0, 0);
  }

  return {
    setVisual(v: VisualState) {
      visual = v;
      renderList();
      renderEditor();
    },
    setCalibration(c: CalibrationState) {
      calibCorners = c.corners;
      calibMasks = allMasks(c);
    },
  };
}
