import { TANK_PARTS, type PlayerCard, type TankStyle } from '@raster/shared';
import { drawCardBadge, drawTankPreview } from '@raster/brand';
import { GAME_LOOKS, letters } from './game-art.ts';

// "¿Quién juega?" (calibración de mandos): antes de Estela o TRAZO, cada mando y cada mitad del
// teclado entra con su botón A (Enter las flechas, Espacio WASD) y sale con el suyo. Así un mando
// tirado en la mesa o alguien que solo movió el menú no se vuelve un jugador fantasma, y con dos
// mandos iguales se sabe cuál es cuál: la tarjeta se marca mientras se aprieta algo en ese mando.
// Los celulares entran con el QR, como siempre: aquí solo se listan.

export interface LineupDevice {
  /** `pad:<índice>`, `kb:0` (flechas), `kb:1` (WASD) o `phone:<id del jugador>`. */
  id: string;
  kind: 'pad' | 'kb' | 'phone';
  name: string;
  in: boolean;
  /** Variable CSS del color del jugador (cuando ya está adentro y el servidor le dio uno). */
  color?: string;
  /** Cómo sale (o cómo entra, si no está). */
  hint: string;
  /** ORUGA: el tanque que está armando (y la parte que tiene elegida con la cruz). */
  tank?: { style: TankStyle; part: number };
  /** Celulares: su tarjeta (D-067), para mostrar su avatar. */
  card?: PlayerCard;
}

const KIND_NAME: Record<LineupDevice['kind'], string> = { pad: 'Mando', kb: 'Teclado', phone: 'Celular' };

export class Lineup {
  private readonly el = document.createElement('div');
  private readonly titleEl = document.createElement('p');
  /** Arriba: el dibujo, el nombre y la frase del juego (su pantalla principal, D-075). */
  private readonly hero = document.createElement('div');
  private readonly list = document.createElement('ul');
  private readonly note = document.createElement('p');
  private readonly startBtn = document.createElement('button');
  private readonly pressTimers = new Map<string, number>();
  private noteTimer = 0;

  constructor(host: HTMLElement, handlers: { start(): void; back(): void; tank(id: string, dir: 'down' | 'left' | 'right'): void }) {
    this.el.className = 'lineup';
    this.el.hidden = true;
    this.el.setAttribute('role', 'dialog');
    this.el.setAttribute('aria-modal', 'true');
    this.el.setAttribute('aria-label', '¿Quién juega?');
    this.el.dataset.testid = 'lineup';
    const box = document.createElement('div');
    box.className = 'lineup-box';
    this.titleEl.className = 'pause-kicker';
    const h = document.createElement('h2');
    h.className = 'pause-title';
    h.textContent = '¿Quién juega?';
    this.list.className = 'lineup-list';
    this.list.dataset.testid = 'lineup-list';
    // Con el dedo o el mouse: los lados del tanque cambian la opción; el centro pasa a la otra parte.
    this.list.addEventListener('click', (e) => {
      const at = e.target as HTMLElement, box = at.closest('.lineup-tank')?.getBoundingClientRect(), id = at.closest<HTMLElement>('.lineup-card')?.dataset.id;
      if (!box || !id) return;
      const x = (e.clientX - box.left) / box.width;
      handlers.tank(id, x < 0.33 ? 'left' : x > 0.67 ? 'right' : 'down');
    });
    this.note.className = 'lineup-note';
    this.note.dataset.testid = 'lineup-note';
    this.note.setAttribute('aria-live', 'polite');
    const help = document.createElement('p');
    help.className = 'pause-help';
    help.textContent = 'Para entrar: A en el mando · Enter (flechas) · Espacio (WASD). Ya adentro, A otra vez: a jugar. Esc o Select: volver';
    const actions = document.createElement('div');
    actions.className = 'lineup-actions';
    const back = document.createElement('button');
    back.type = 'button';
    back.className = 'lineup-btn';
    back.textContent = 'Volver';
    back.dataset.testid = 'lineup-back';
    back.addEventListener('click', () => handlers.back());
    this.startBtn.type = 'button';
    this.startBtn.className = 'lineup-btn is-main';
    this.startBtn.textContent = 'Empezar';
    this.startBtn.dataset.testid = 'lineup-start';
    this.startBtn.addEventListener('click', () => handlers.start());
    actions.append(back, this.startBtn);
    this.hero.className = 'lineup-hero';
    this.hero.dataset.testid = 'lineup-hero';
    this.hero.hidden = true;
    box.append(this.hero, this.titleEl, h, this.list, this.note, actions, help);
    this.el.append(box);
    host.append(this.el);
  }

  get isOpen(): boolean {
    return !this.el.hidden;
  }

  open(game: string, id = ''): void {
    this.titleEl.textContent = `RASTER · ${game}`;
    const look = GAME_LOOKS[id];
    this.hero.hidden = !look;
    this.titleEl.hidden = !!look;
    if (look) {
      this.hero.dataset.game = id;
      this.hero.innerHTML = `${look.art}<div class="lineup-hero-text"><h1 class="lineup-game${game.length > 8 ? ' is-long' : ''}" aria-label="${game.replace(/"/g, '')}">${letters(game)}</h1><p class="lineup-tagline"></p></div>`;
      this.hero.querySelector('.lineup-tagline')!.textContent = look.tagline;
      // La intro corta: se arma cada vez que se abre (la clase se quita y se vuelve a poner).
      this.hero.classList.remove('is-intro');
      void this.hero.offsetWidth;
      this.hero.classList.add('is-intro');
    }
    this.note.textContent = '';
    this.el.hidden = false;
  }

  close(): void {
    this.el.hidden = true;
  }

  render(devices: LineupDevice[], players: number): void {
    const known = new Set(devices.map((d) => d.id));
    for (const id of this.pressTimers.keys()) if (!known.has(id)) this.pressTimers.delete(id);
    this.list.replaceChildren(
      ...devices.map((d) => {
        const li = document.createElement('li');
        li.className = `lineup-card${d.in ? ' is-in' : ''}${this.pressTimers.has(d.id) ? ' is-press' : ''}`;
        li.dataset.id = d.id;
        li.dataset.testid = `lineup-${d.id.replace(':', '-')}`;
        if (d.color) li.style.setProperty('--c', `var(${d.color})`);
        li.innerHTML = `<span class="lineup-kind"></span><b class="lineup-name"></b><span class="lineup-state"></span><small class="lineup-hint"></small>`;
        li.querySelector('.lineup-kind')!.textContent = KIND_NAME[d.kind];
        li.querySelector('.lineup-name')!.textContent = d.name;
        li.querySelector('.lineup-state')!.textContent = d.in ? 'Juega' : 'Afuera';
        li.querySelector('.lineup-hint')!.textContent = d.hint;
        if (d.card) {
          const c = document.createElement('canvas');
          c.className = 'lineup-avatar';
          c.width = c.height = 96;
          c.setAttribute('aria-hidden', 'true');
          li.prepend(c);
          // El color sale del estilo de la tarjeta, que existe recién al estar en la página.
          requestAnimationFrame(() => drawCardBadge(c, d.card!, getComputedStyle(li).getPropertyValue('--c').trim() || '#F2F2F2'));
        }
        if (d.tank) li.append(tankPicker(d.tank, li));
        return li;
      }),
    );
    if (!devices.length) {
      const li = document.createElement('li');
      li.className = 'lineup-card is-empty';
      li.textContent = 'Conecta un mando, usa el teclado o escanea el QR con un celular';
      this.list.append(li);
    }
    this.startBtn.disabled = players === 0;
    this.startBtn.textContent = players ? `Empezar · ${players} ${players === 1 ? 'jugador' : 'jugadores'}` : 'Empezar';
  }

  /** Se apretó algo en ese aparato: su tarjeta se marca un momento (para saber cuál es cuál). */
  press(id: string): void {
    clearTimeout(this.pressTimers.get(id));
    this.pressTimers.set(
      id,
      window.setTimeout(() => {
        this.pressTimers.delete(id);
        this.card(id)?.classList.remove('is-press');
      }, 240),
    );
    this.card(id)?.classList.add('is-press');
  }

  say(text: string): void {
    this.note.textContent = text;
    clearTimeout(this.noteTimer);
    this.noteTimer = window.setTimeout(() => (this.note.textContent = ''), 3000);
  }

  private card(id: string): HTMLElement | null {
    return this.list.querySelector<HTMLElement>(`[data-id="${CSS.escape(id)}"]`);
  }
}

/** El tanque que arma un jugador en "¿Quién juega?" de ORUGA: vista previa y la parte elegida. */
function tankPicker(t: { style: TankStyle; part: number }, li: HTMLElement): HTMLElement {
  const box = document.createElement('div');
  box.className = 'lineup-tank';
  const canvas = document.createElement('canvas');
  canvas.className = 'lineup-tank-art';
  const part = TANK_PARTS[t.part]!;
  const label = document.createElement('p');
  label.className = 'lineup-tank-part';
  label.dataset.testid = 'lineup-tank-part';
  label.textContent = `< ${part.label}: ${part.options[t.style[part.key]]} >`;
  const help = document.createElement('small');
  help.textContent = matchMedia('(pointer: coarse)').matches ? 'Lados: cambiar · centro: otra parte' : 'Cruz: arma tu tanque';
  box.append(canvas, label, help);
  // Se dibuja cuando la tarjeta ya está en la página (antes no tiene tamaño), con el color del jugador.
  requestAnimationFrame(() => {
    const color = getComputedStyle(li).getPropertyValue('--c').trim();
    drawTankPreview(canvas, t.style, color.startsWith('var(') ? getComputedStyle(document.documentElement).getPropertyValue(color.slice(4, -1)).trim() : color || '#F2F2F2');
  });
  return box;
}
