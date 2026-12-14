// "¿Cómo juegan?": elegir el modo de un juego con tarjetas grandes, cada una con su dibujo, sus
// reglas en tres líneas y cuántos hacen falta. Pedido del dueño (2026-12-14): "poder elegir bien el
// modo VS", que se entienda de lejos. Se maneja con mando (cruz + A, B vuelve), teclado (flechas +
// Enter, Esc vuelve) o mouse. Un modo que no se puede (faltan jugadores) se ve apagado y dice por qué.

export interface ModeCard {
  id: string;
  title: string;
  /** Tres líneas cortas: qué se hace, cómo se gana y algo que lo distingue. */
  rules: string[];
  /** "1 a 4 jugadores". */
  players: string;
  /** Dibujo del modo (SVG, de este archivo). */
  art: 'coop' | 'vs';
  /** Si no se puede elegir, por qué ("Hace falta otro jugador"). */
  locked?: string;
}

export class ModeCards {
  private readonly el = document.createElement('div');
  private readonly row = document.createElement('ul');
  private readonly kicker = document.createElement('p');
  private cards: ModeCard[] = [];
  private sel = 0;

  constructor(
    host: HTMLElement,
    private readonly onPick: (id: string) => void,
    private readonly onBack: () => void,
  ) {
    this.el.className = 'mode-cards';
    this.el.hidden = true;
    this.el.setAttribute('role', 'dialog');
    this.el.setAttribute('aria-modal', 'true');
    this.el.setAttribute('aria-label', '¿Cómo juegan?');
    this.el.dataset.testid = 'mode-cards';
    this.kicker.className = 'mode-cards-kicker';
    const title = document.createElement('h2');
    title.className = 'mode-cards-title';
    title.textContent = '¿Cómo juegan?';
    this.row.className = 'mode-cards-row';
    this.row.setAttribute('role', 'listbox');
    const help = document.createElement('p');
    help.className = 'mode-cards-help';
    help.textContent = 'Cruz o flechas: elegir · A o Enter: jugar · B o Esc: volver';
    this.el.append(this.kicker, title, this.row, help);
    host.append(this.el);
    this.row.addEventListener('click', (e) => {
      const li = (e.target as HTMLElement).closest<HTMLElement>('[data-i]');
      if (!li) return;
      this.select(Number(li.dataset.i));
      this.accept();
    });
    this.row.addEventListener('pointermove', (e) => {
      const li = (e.target as HTMLElement).closest<HTMLElement>('[data-i]');
      if (li) this.select(Number(li.dataset.i));
    });
  }

  get isOpen(): boolean {
    return !this.el.hidden;
  }

  /** `game`: el nombre del juego, arriba ("TRAZO"). Empieza en `first` si se puede elegir. */
  open(game: string, cards: ModeCard[], first = 0): void {
    this.kicker.textContent = game;
    this.cards = cards;
    this.row.replaceChildren(...cards.map((c, i) => this.card(c, i)));
    this.el.hidden = false;
    const start = cards[first] && !cards[first].locked ? first : Math.max(0, cards.findIndex((c) => !c.locked));
    this.select(start);
  }

  close(): void {
    this.el.hidden = true;
  }

  move(delta: number): void {
    if (!this.cards.length) return;
    this.select((this.sel + delta + this.cards.length) % this.cards.length);
  }

  /** Elige el modo marcado; si está apagado, la tarjeta tiembla un poco y no pasa nada. */
  accept(): void {
    const c = this.cards[this.sel];
    if (!c) return;
    if (c.locked) {
      const li = this.row.children[this.sel] as HTMLElement | undefined;
      li?.classList.remove('is-nope');
      void li?.offsetWidth;
      li?.classList.add('is-nope');
      return;
    }
    this.onPick(c.id);
  }

  back(): void {
    this.close();
    this.onBack();
  }

  private select(i: number): void {
    this.sel = i;
    [...this.row.children].forEach((li, j) => {
      li.classList.toggle('is-sel', j === i);
      li.setAttribute('aria-selected', String(j === i));
    });
  }

  private card(c: ModeCard, i: number): HTMLLIElement {
    const li = document.createElement('li');
    li.className = `mode-card${c.locked ? ' is-locked' : ''}`;
    li.dataset.i = String(i);
    li.dataset.testid = `mode-${c.id}`;
    li.setAttribute('role', 'option');
    const art = document.createElement('div');
    art.className = 'mode-card-art';
    art.innerHTML = ART[c.art];
    art.setAttribute('aria-hidden', 'true');
    const h = document.createElement('h3');
    h.textContent = c.title;
    const ul = document.createElement('ul');
    ul.className = 'mode-card-rules';
    for (const r of c.rules) {
      const it = document.createElement('li');
      it.textContent = r;
      ul.append(it);
    }
    const foot = document.createElement('p');
    foot.className = 'mode-card-foot';
    foot.textContent = c.locked ?? c.players;
    li.append(art, h, ul, foot);
    return li;
  }
}

// Dibujos de trazo, como los muñecos de TRAZO: héroes llenos de su color, sombras huecas ámbar.
const stick = (x: number, color: string, face: 1 | -1, hollow = false) => {
  const s = hollow ? `stroke="${color}" fill="none"` : `stroke="${color}" fill="${color}"`;
  return `<g stroke="${color}" stroke-width="5" stroke-linecap="round" fill="none">
    <circle cx="${x}" cy="44" r="9" ${s}/>
    <path d="M${x} 54 L${x} 86 M${x} 86 L${x - 10} 110 M${x} 86 L${x + 10} 110 M${x} 62 L${x + 16 * face} 74 M${x} 62 L${x - 12 * face} 76"/>
  </g>`;
};
const ART: Record<ModeCard['art'], string> = {
  coop: `<svg viewBox="0 0 320 130">
    <line x1="10" y1="112" x2="310" y2="112" stroke="#9A9A9A" stroke-width="2" opacity=".5"/>
    ${stick(60, '#FF2D55', 1)}${stick(105, '#2E6BFF', 1)}
    <path d="M128 70 L158 66" stroke="#F2F2F2" stroke-width="4" stroke-linecap="round"/>
    ${stick(205, '#FFB020', -1, true)}${stick(245, '#FFB020', -1, true)}${stick(285, '#FFB020', -1, true)}
  </svg>`,
  vs: `<svg viewBox="0 0 320 130">
    <line x1="10" y1="112" x2="310" y2="112" stroke="#9A9A9A" stroke-width="2" opacity=".5"/>
    ${stick(55, '#FF2D55', 1)}${stick(125, '#00FF85', -1)}
    ${stick(195, '#2E6BFF', 1)}${stick(265, '#FF3DCB', -1)}
    <path d="M82 66 L98 66 M222 66 L238 66" stroke="#F2F2F2" stroke-width="4" stroke-linecap="round"/>
  </svg>`,
};
