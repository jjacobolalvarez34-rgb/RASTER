// "Subir una canción" (D-117): cuatro pasos en la misma página, sin pasar por el juego. La canción, la letra con sus
// tiempos (se marcan tocando un botón mientras suena), los datos y mandar. La cuenta se pide solo al final.
// También recibe un nivel ya hecho en PULSO (.pulso) o una letra con tiempos (.lrc).

import { myProfile } from './pulso-gente.ts';
import { activeSession, el, env, loadSession, loginForm, saveSession, signature } from './nube.ts';
import { NOT_PASSED, clock, fileStats, parseLevelFile, parseLrc, publishLevel, row, type Level, type LevelFile } from './pulso.ts';
import { MAX_SONG, canShareMusic, cleanSong, songSize, toBase64, toBytes, type Song } from './pulso-musica.ts';
import { searchLyrics, type FoundLyrics } from './pulso-letra.ts';
import { MAX_LINES, audioType, guessSong, markAt, plainLines, toLrc } from './pulso-tiempos.ts';

const NO_CLOUD = 'La comunidad de PULSO todavía no está conectada en esta página. Muy pronto.';

/** Lo que manda el juego al publicar: el texto de un archivo .pulso y su nombre. null si no tiene esa forma. */
export function fromGame(v: unknown): { text: string; name: string } | null {
  const d = (v ?? {}) as Record<string, unknown>;
  if (typeof d.pulso !== 'string' || !d.pulso || d.pulso.length > MAX_SONG * 1.5 + 1_000_000) return null;
  const name = typeof d.nombre === 'string' ? d.nombre.slice(0, 80) : '';
  return { text: d.pulso, name: /\.pulso$/.test(name) ? name : 'nivel.pulso' };
}

function mount(host: HTMLElement): void {
  const { url, key } = env();
  if (!url || !key) {
    host.replaceChildren(el('p', 'community-state', NO_CLOUD));
    return;
  }
  const $ = <T extends HTMLElement = HTMLElement>(id: string) => host.querySelector<T>(`#${id}`)!;
  const form = $<HTMLFormElement>('pub-form');
  const login = $('pub-login');
  const send = $<HTMLButtonElement>('pub-go');
  const msg = $('pub-msg');
  const fileNote = $('pub-file-note');
  const lyrNote = $('pub-lyrics-note');
  const audio = $<HTMLAudioElement>('tap-audio');
  const tapBtn = $<HTMLButtonElement>('tap-go');
  const tapList = $<HTMLOListElement>('tap-list');
  const field = (name: string) => form.elements.namedItem(name) as HTMLInputElement;
  const words = form.elements.namedItem('lyrics') as HTMLTextAreaElement;

  /** Lo que trae el archivo además de la letra y los datos: el mapa, las luces y la música. */
  let extra: Pick<LevelFile, 'map' | 'base' | 'look' | 'song' | 'duration'> = { duration: 0 };
  let lines: string[] = [];
  let times: (number | null)[] = [];
  /** La letra pegada ya venía con tiempos (LRC). */
  let timed = false;
  let tapping = false;
  /** null mientras no se sabe si la cuenta puede subir música. */
  let allowed: boolean | null = null;

  const lyrics = () => (timed ? words.value.trim() : toLrc(lines, times));
  const draft = (): LevelFile => ({
    ...extra,
    title: field('title').value.trim().slice(0, 60),
    artist: field('artist').value.trim().slice(0, 60),
    author: field('author').value.trim().slice(0, 40),
    lyrics: lyrics(),
  });
  const note = (at: HTMLElement, text: string, bad = false) => {
    at.textContent = text;
    at.classList.toggle('is-bad', bad);
  };

  /** Lo primero que falta para mandar, y dónde está. */
  const missing = (): { step: number; text: string } | null => {
    const l = draft();
    if (!l.map && !l.song && !lines.length) return { step: 1, text: 'Paso 1: elige tu canción.' };
    if (!l.map && !lines.length) return { step: 2, text: 'Paso 2: pega la letra de la canción.' };
    if (lines.length > MAX_LINES) return { step: 2, text: `Paso 2: la letra es muy larga (hasta ${MAX_LINES} versos).` };
    if (lines.length && !l.lyrics) return { step: 2, text: `Paso 2: faltan los tiempos de ${times.filter((t) => t === null).length} versos.` };
    if (!fileStats(l)) return { step: 2, text: 'Paso 2: la letra necesita al menos 4 versos.' };
    if (l.map && !l.map.pasado) return { step: 1, text: NOT_PASSED };
    if (!l.title) return { step: 3, text: 'Paso 3: escribe el nombre de la canción.' };
    if (!l.author) return { step: 3, text: 'Paso 3: escribe tu nombre.' };
    if (l.song && allowed && field('permission').value.trim().length < 3) return { step: 4, text: 'Paso 4: escribe quién dio el permiso para compartir la canción.' };
    if (l.song && allowed && !field('owned').checked) return { step: 4, text: 'Paso 4: marca la casilla del permiso.' };
    return null;
  };

  const refresh = () => {
    const l = draft();
    const need = missing();
    const done = [!!(l.song || l.map || lines.length), !!fileStats(l), !!(l.title && l.author)];
    done.forEach((ok, i) => $(`step-${i + 1}`).classList.toggle('is-done', ok));
    const preview = $('pub-preview');
    preview.replaceChildren();
    const st = fileStats(l);
    if (st && l.title) {
      const shown: Level = { ...l, ...st, id: '', downloads: 0, publishedAt: null, pieces: l.map?.objs.length ?? 0, ...(l.song && allowed ? { audioPath: 'nuevo' } : {}) };
      const ul = el('ul', 'lvls');
      const li = row(shown, url, key, '#');
      li.querySelector('.pc-get')?.remove();
      ul.append(li);
      preview.append(el('p', 'pub-label', 'Así se va a ver'), ul);
    }
    const music = $('pub-music');
    music.hidden = !l.song || allowed !== true;
    const about = $('pub-music-note');
    about.hidden = !l.song || !loadSession();
    if (l.song)
      about.textContent =
        allowed === null
          ? 'Revisando si tu cuenta puede subir música…'
          : allowed
            ? `Sale con su música adentro (${songSize(l.song.bytes)}).`
            : 'Tu cuenta todavía no puede subir la grabación: el nivel sale con la letra y los tiempos, y quien lo baje pone su propio audio. Si tienes permiso de la banda, pídele al equipo de RASTER que autorice tu cuenta.';
    $('pub-need').textContent = need ? `Falta: ${need.text}` : 'Todo listo para mandar.';
  };

  // ── Paso 1: la canción ──
  const setSong = (song: Song | null) => {
    extra.song = song;
    stopTap();
    if (audio.src) URL.revokeObjectURL(audio.src);
    if (song) audio.src = URL.createObjectURL(new Blob([toBytes(song.data)], { type: song.type }));
    else audio.removeAttribute('src');
  };
  const readFile = async (f: File) => {
    const type = audioType(f.name);
    if (type) {
      if (f.size > MAX_SONG) return note(fileNote, `La canción pesa ${songSize(f.size)} y el tope es ${songSize(MAX_SONG)}. Guárdala en MP3.`, true);
      const song = cleanSong({ tipo: type, nombre: f.name, datos: toBase64(new Uint8Array(await f.arrayBuffer())) });
      if (!song) return note(fileNote, 'No se pudo leer esa canción. Prueba con otro archivo MP3.', true);
      extra = { duration: 0 };
      setSong(song);
      const g = guessSong(f.name);
      if (!field('title').value) field('title').value = g.title;
      if (!field('artist').value) field('artist').value = g.artist;
      note(fileNote, `Canción lista: ${f.name}`);
    } else if (/\.(wav|flac|aiff?|wma|aac)$/i.test(f.name)) {
      return note(fileNote, 'Ese tipo de audio no sirve aquí. Guárdala en MP3 y elígela otra vez.', true);
    } else {
      const r = parseLevelFile(await f.text(), f.name, true);
      if (!r.ok) return note(fileNote, r.reason, true);
      const { title, artist, author, lyrics: text, ...rest } = r.level;
      // Una letra suelta (.lrc) no quita la canción que ya se eligió.
      if (/\.(lrc|txt)$/i.test(f.name)) extra.duration = rest.duration;
      else {
        extra = rest;
        setSong(rest.song ?? null);
      }
      field('title').value = title;
      field('artist').value = artist;
      if (author) field('author').value = author;
      words.value = text;
      readLyrics();
      note(fileNote, `Archivo listo: ${f.name}${rest.map ? (rest.map.pasado ? ' · Nivel verificado' : ' · Nivel sin verificar') : ''}`);
    }
    showTap();
    refresh();
  };
  const pick = (f: File | undefined) => {
    msg.textContent = '';
    if (!f) return;
    note(fileNote, 'Leyendo el archivo…');
    void readFile(f).catch(() => note(fileNote, 'No se pudo leer el archivo. Elígelo otra vez.', true));
  };
  field('file').addEventListener('change', () => pick(field('file').files?.[0]));
  const drop = $('pub-drop');
  for (const ev of ['dragover', 'dragleave', 'drop'] as const)
    drop.addEventListener(ev, (e) => {
      e.preventDefault();
      drop.classList.toggle('is-over', ev === 'dragover');
      if (ev === 'drop') pick(e.dataTransfer?.files[0]);
    });

  // ── Paso 2: la letra y sus tiempos ──
  function readLyrics(): void {
    timed = parseLrc(words.value).length >= 4;
    const now = plainLines(words.value);
    // Corregir una palabra no borra los tiempos; agregar o quitar versos, sí.
    if (now.length !== lines.length) {
      stopTap();
      times = now.map(() => null);
    }
    lines = now;
    if (timed) times = parseLrc(words.value).map((l) => l.t);
  }
  function showTap(): void {
    const left = times.filter((t) => t === null).length;
    $('tap').hidden = !lines.length || !audio.src;
    note(
      lyrNote,
      !lines.length
        ? extra.map
          ? 'Este nivel ya trae su mapa: la letra es opcional.'
          : ''
        : timed
          ? `La letra ya trae los tiempos: ${lines.length} versos.`
          : !audio.src
            ? 'Para marcar los tiempos hace falta la canción: elígela en el paso 1.'
            : left
              ? `${lines.length} versos. Ahora marca cuándo empieza cada uno.`
              : `Listo: ${lines.length} versos con su tiempo. Escúchala para ver cómo quedó.`,
    );
    const next = times.indexOf(null);
    tapBtn.textContent = tapping ? 'Marcar' : timed || !left ? 'Marcar otra vez' : next > 0 ? 'Seguir marcando' : 'Empezar a marcar';
    tapBtn.classList.toggle('is-live', tapping);
    $('tap-now').textContent = tapping && next >= 0 ? lines[next]! : '';
    $('tap-say').textContent = tapping ? (next > 0 ? 'Toca cuando empiece:' : 'Toca cuando empiece el primer verso:') : '';
    $<HTMLButtonElement>('tap-undo').disabled = timed || times.every((t) => t === null);
    tapList.replaceChildren(
      ...lines.map((text, i) => {
        const li = el('li', times[i] === null ? 'is-off' : '');
        const go = el('button', 'tap-line');
        go.type = 'button';
        go.disabled = times[i] === null || tapping;
        go.append(el('time', '', times[i] === null ? '--:--' : clock(times[i]!)), el('span', '', text));
        go.addEventListener('click', () => {
          audio.currentTime = Math.max(0, times[i]! - 1);
          void audio.play();
        });
        li.append(go);
        if (!timed && !tapping && times[i] !== null)
          for (const [sign, by, say] of [['−', -0.1, 'antes'], ['+', 0.1, 'después']] as const) {
            const b = el('button', 'tap-nudge', sign);
            b.type = 'button';
            b.setAttribute('aria-label', `Un poco ${say}: ${text}`);
            b.addEventListener('click', () => {
              const min = i ? (times[i - 1] ?? 0) + 0.1 : 0;
              const max = (times[i + 1] ?? Infinity) - 0.1;
              times[i] = Math.round(Math.min(max, Math.max(min, times[i]! + by)) * 100) / 100;
              audio.currentTime = Math.max(0, times[i]! - 1);
              void audio.play();
              refresh();
            });
            li.append(b);
          }
        return li;
      }),
    );
    follow();
  }
  /** Ilumina el verso que va sonando. */
  function follow(): void {
    let at = -1;
    times.forEach((t, i) => {
      if (t !== null && t <= audio.currentTime + 0.05) at = i;
    });
    [...tapList.children].forEach((li, i) => li.classList.toggle('on', i === at));
    const li = tapList.children[at] as HTMLElement | undefined;
    if (li && !audio.paused) tapList.scrollTop = li.offsetTop - tapList.clientHeight / 2;
  }
  function stopTap(): void {
    tapping = false;
    audio.pause();
  }
  const mark = () => {
    const i = times.indexOf(null);
    if (!tapping || i < 0 || audio.paused) return;
    times[i] = markAt(audio.currentTime, i ? times[i - 1]! : null, audio.playbackRate);
    if (i === times.length - 1) stopTap();
    showTap();
    refresh();
  };
  const start = () => {
    msg.textContent = '';
    if (timed) {
      words.value = lines.join('\n');
      timed = false;
      times = lines.map(() => null);
    }
    if (!times.includes(null)) times = lines.map(() => null);
    const i = times.indexOf(null);
    audio.currentTime = i > 0 ? Math.max(0, times[i - 1]! - 2) : 0;
    tapping = true;
    void audio.play().catch(() => {
      stopTap();
      showTap();
      note(lyrNote, 'Este navegador no pudo tocar la canción. Prueba con un MP3.', true);
    });
    showTap();
    refresh();
  };
  // Con el dedo o el ratón se marca al bajar, no al soltar: es lo que se siente a tiempo.
  tapBtn.addEventListener('pointerdown', (e) => {
    if (!tapping) return;
    e.preventDefault();
    mark();
  });
  tapBtn.addEventListener('click', (e) => {
    if (!tapping) start();
    else if (e.detail === 0) mark();
  });
  window.addEventListener('keydown', (e) => {
    if (!tapping || e.code !== 'Space' || (e.target as HTMLElement).closest('input, textarea')) return;
    e.preventDefault();
    if (!e.repeat) mark();
  });
  $('tap-undo').addEventListener('click', () => {
    const next = times.indexOf(null);
    const last = (next < 0 ? times.length : next) - 1;
    if (last < 0) return;
    times[last] = null;
    audio.currentTime = last ? Math.max(0, times[last - 1]! - 1) : 0;
    showTap();
    refresh();
  });
  $<HTMLInputElement>('tap-slow').addEventListener('change', (e) => (audio.playbackRate = (e.target as HTMLInputElement).checked ? 0.75 : 1));
  audio.addEventListener('timeupdate', follow);
  audio.addEventListener('ended', () => {
    if (!tapping) return;
    stopTap();
    showTap();
    refresh();
    note(lyrNote, 'Se acabó la canción y faltan versos. Toca "Seguir marcando", o borra de la letra los que no se cantan.', true);
  });
  words.addEventListener('input', () => {
    readLyrics();
    showTap();
    refresh();
  });

  // Buscar letra (D-120): se toca otra vez para ver la siguiente versión. Lo escrito a mano no se pisa sin avisar.
  const findBtn = $<HTMLButtonElement>('find-lyrics');
  const findNote = $('find-note');
  let hits: FoundLyrics[] = [];
  let hit = 0;
  let asked = '';
  let sure = false;
  const findLabel = () => {
    sure = false;
    const mine = hits.length > 1 && words.value === hits[hit]?.text;
    findBtn.textContent = mine ? 'Ver otra versión' : 'Buscar letra';
  };
  const useHit = (i: number) => {
    hit = i;
    const h = hits[i]!;
    // Otra letra con los mismos versos no puede quedarse con los tiempos de la anterior.
    lines = [];
    words.value = h.text;
    readLyrics();
    showTap();
    refresh();
    findLabel();
    const which = hits.length > 1 ? ` (${i + 1} de ${hits.length})` : '';
    note(findNote, `${h.title}${h.artist ? `, de ${h.artist}` : ''}${which}. ${h.timed ? 'Ya trae los tiempos.' : 'Viene sin tiempos: márcalos abajo.'} Revisa que sea la tuya.`);
  };
  findBtn.addEventListener('click', () => {
    const title = field('title').value.trim();
    const artist = field('artist').value.trim();
    if (!title) {
      note(findNote, 'Escribe primero el nombre de la canción, en el paso 3.', true);
      field('title').focus();
      return;
    }
    const same = asked === `${title}|${artist}`;
    const mine = !!hits.length && words.value === hits[hit]?.text;
    if (same && mine && hits.length > 1) return useHit((hit + 1) % hits.length);
    if (words.value.trim() && !mine && !sure) {
      sure = true;
      findBtn.textContent = 'Sí, cambiarla';
      return note(findNote, 'Ya hay una letra puesta. Si buscas, se cambia por la que aparezca.', true);
    }
    findBtn.disabled = true;
    note(findNote, 'Buscando la letra…');
    void searchLyrics(title, artist, Number.isFinite(audio.duration) ? audio.duration : 0)
      .then((found) => {
        if (!found.length) {
          findLabel();
          return note(findNote, 'No la encontré. Revisa el nombre y el artista en el paso 3, o pégala a mano.', true);
        }
        hits = found;
        asked = `${title}|${artist}`;
        useHit(0);
      })
      .catch(() => {
        findLabel();
        note(findNote, 'No se pudo buscar. Revisa tu internet y prueba otra vez, o pégala a mano.', true);
      })
      .finally(() => (findBtn.disabled = false));
  });
  words.addEventListener('input', findLabel);

  // ── Paso 3: los datos ──
  for (const n of ['title', 'artist', 'author', 'permission', 'owned']) field(n).addEventListener('input', refresh);

  // ── Paso 4: la cuenta y mandar ──
  const showAccount = () => {
    const s = loadSession();
    login.hidden = !!s;
    $('pub-ready').hidden = !s;
    allowed = null;
    refresh();
    if (s)
      void activeSession(url, key)
        .then((a) => {
          if (a)
            void myProfile(url, key, a)
              .then((p) => {
                if (!p || field('author').value) return;
                field('author').value = p.name;
                refresh();
              })
              .catch(() => undefined);
          return a ? canShareMusic(url, key, a.token) : false;
        })
        .then((ok) => {
          allowed = ok;
          refresh();
        });
  };
  // Al entrar o salir (aquí, en otra pestaña o dentro del juego) llega 'raster-sesion' y se vuelve a pintar.
  login.append(loginForm('Entra con tu cuenta de RASTER, la misma de la app. Lo que ya hiciste arriba no se borra.', () => (msg.textContent = '')));
  document.addEventListener('raster-sesion', () => showAccount());
  $('pub-out').addEventListener('click', () => saveSession(null));
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const need = missing();
    if (need) {
      msg.textContent = need.text;
      if (need.step < 4) $(`step-${need.step}`).scrollIntoView({ block: 'start' });
      return;
    }
    const lv = draft();
    if (lv.song && allowed === null) {
      msg.textContent = 'Espera un momento: se está revisando si tu cuenta puede subir música.';
      return;
    }
    if (audio.duration > 0 && Number.isFinite(audio.duration)) lv.duration = Math.min(900, Math.round(audio.duration));
    msg.textContent = lv.song && allowed ? 'Subiendo la canción…' : 'Mandando…';
    send.disabled = true;
    const music = allowed;
    void activeSession(url, key)
      .then(async (s) => {
        if (!s) {
          msg.textContent = 'La sesión se cerró: entra otra vez. Lo que hiciste sigue aquí.';
          showAccount();
          return;
        }
        const r = await publishLevel(url, key, s.token, lv, fetch, music ? { uid: s.uid, permission: field('permission').value } : null);
        if ('error' in r) {
          msg.textContent = r.error;
          return;
        }
        form.reset();
        extra = { duration: 0 };
        setSong(null);
        audio.playbackRate = 1;
        readLyrics();
        showTap();
        note(fileNote, '');
        refresh();
        msg.textContent = '¡Listo! Ya la mandaste. Alguien del equipo la revisa y, cuando la apruebe, sale en la lista de niveles.';
      })
      .finally(() => (send.disabled = false));
  });
  showTap();
  showAccount();
  if (signature() && !field('author').value) field('author').value = signature();

  // Desde el editor de PULSO: el juego abre esta página y le pasa el nivel. Solo se escucha a quien la abrió, y lo que
  // llega se revisa igual que un archivo; nada se manda hasta que la persona toca el botón.
  const game = window.opener as Window | null;
  if (game && new URLSearchParams(location.search).has('juego')) {
    note(fileNote, 'Trayendo tu nivel desde PULSO…');
    const hear = (e: MessageEvent) => {
      const got = fromGame(e.data);
      if (e.source !== game || !got) return;
      window.removeEventListener('message', hear);
      void readFile(new File([got.text], got.name)).catch(() => note(fileNote, 'No se pudo leer el nivel. Elige el archivo que exportaste.', true));
    };
    window.addEventListener('message', hear);
    game.postMessage('pulso-publicar-listo', '*');
  }
}

const page = typeof document === 'undefined' ? null : document.getElementById('pulso-publish');
if (page) mount(page);
