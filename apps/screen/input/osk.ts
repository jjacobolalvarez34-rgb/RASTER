// Teclado en pantalla para escribir con el mando (pedido del dueño: "con control no puedo escribir").
// Sirve para cualquier campo de texto de la pantalla y de los juegos invitados (mismo origen):
// se abre solo cuando un campo recibe el foco y hace poco se usó un mando, o con A sobre un
// campo enfocado. Se cierra con Select, Escape, su tecla «Cerrar», un clic por fuera, B con el campo vacío o al
// empezar a escribir con un teclado de verdad; lo escrito se queda. Se maneja con la cruz o el stick (mantener repite), A escribe, B borra,
// X espacio, Y mayúsculas, LB y RB mueven el cursor, Start acepta. Con el teclado físico no
// aparece nunca: quien tiene teclado, escribe con él.

import { movingByCross } from './pad-focus.ts';
import type { PadButton } from './pads.ts';

type Field = HTMLInputElement | HTMLTextAreaElement;

/** Teclas especiales; las demás escriben su letra. */
type Special = 'shift' | 'back' | 'space' | 'done' | 'close' | 'left' | 'right';
interface Key {
  label: string;
  /** Lo que escribe (o la acción). */
  value: string | { do: Special };
  /** Ancho en columnas (las letras miden 1). */
  w?: number;
}

const k = (s: string): Key[] => [...s].map((c) => ({ label: c, value: c }));
const act = (label: string, d: Special, w = 1): Key => ({ label, value: { do: d }, w });

const TEXT: Key[][] = [
  k('1234567890'),
  k('qwertyuiop'),
  k('asdfghjklñ'),
  [...k('zxcvbnm'), ...k(',.-')],
  [act('Mayús', 'shift', 2), { label: '@', value: '@' }, { label: '_', value: '_' }, act('Espacio', 'space', 3), act('Borrar', 'back', 2), act('Cerrar', 'close', 2), act('Listo', 'done', 2)],
];
const EMAIL_EXTRA: Key[] = [{ label: '.com', value: '.com', w: 2 }, { label: 'gmail', value: 'gmail', w: 2 }];
const NUMBER: Key[][] = [k('789'), k('456'), k('123'), [...k(',0'), act('Borrar', 'back')], [act('Cerrar', 'close'), act('Listo', 'done', 2)]];

const TEXT_TYPES = new Set(['text', 'email', 'password', 'search', 'number', 'tel', 'url', '']);
export function isTextField(el: Element | null): el is Field {
  if (el instanceof HTMLTextAreaElement) return !el.readOnly && !el.disabled;
  // Instancias de otro documento (un juego invitado) no son `instanceof` de este: por nombre.
  if (!el || el.tagName !== 'INPUT') return false;
  const input = el as HTMLInputElement;
  return TEXT_TYPES.has((input.getAttribute('type') ?? '').toLowerCase()) && !input.readOnly && !input.disabled;
}

export class ScreenKeyboard {
  private readonly el = document.createElement('div');
  private readonly preview = document.createElement('p');
  private readonly title = document.createElement('p');
  private readonly grid = document.createElement('div');
  private rows: Key[][] = TEXT;
  private row = 0;
  private col = 0;
  private shift = false;
  private field: Field | null = null;
  private padAt = -Infinity;
  private repeat: { button: PadButton; timer: number } | null = null;

  constructor(host: HTMLElement) {
    this.el.className = 'osk';
    this.el.hidden = true;
    this.el.dataset.testid = 'osk';
    this.el.setAttribute('role', 'dialog');
    this.el.setAttribute('aria-label', 'Teclado en pantalla');
    this.title.className = 'osk-title';
    this.preview.className = 'osk-preview';
    this.preview.dataset.testid = 'osk-preview';
    this.grid.className = 'osk-grid';
    const help = document.createElement('p');
    help.className = 'osk-help';
    help.textContent = 'A escribe · B borra · X espacio · Y mayúsculas · LB/RB cursor · Start listo · Select cerrar';
    const box = document.createElement('div');
    box.className = 'osk-box';
    box.append(this.title, this.preview, this.grid, help);
    this.el.append(box);
    host.append(this.el);
    // Con el mouse también se puede (y sirve para probar).
    this.grid.addEventListener('pointerdown', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-r]');
      if (!b) return;
      e.preventDefault(); // que el campo no pierda el foco
      this.row = Number(b.dataset.r);
      this.col = Number(b.dataset.c);
      this.press();
    });
    this.watch(document);
  }

  get isOpen(): boolean {
    return !this.el.hidden;
  }

  /**
   * Vigila un documento (la pantalla o un juego invitado): al enfocar un campo con el mando a mano,
   * se abre. Si el foco llegó por pasar con la cruz, no: se abre con A (si no, no se podría pasar
   * de largo por los campos ni salir de la ventana).
   */
  watch(doc: Document): void {
    doc.addEventListener('focusin', (e) => {
      const t = e.target as Element;
      if (isTextField(t) && !movingByCross() && performance.now() - this.padAt < 15000) this.open(t);
    });
    // Un teclado de verdad manda: Escape solo cierra este; cualquier otra tecla lo cierra y se escribe.
    doc.addEventListener('keydown', (e) => {
      if (!e.isTrusted) return;
      this.padAt = -Infinity;
      if (!this.isOpen) return;
      this.close();
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopImmediatePropagation();
    }, true);
    // Con el mouse o el dedo por fuera se cierra, y tocar otro campo no lo vuelve a abrir.
    doc.addEventListener('pointerdown', (e) => {
      if (this.el.contains(e.target as Node)) return;
      this.padAt = -Infinity;
      if (this.isOpen) this.close();
    }, true);
    // El campo perdió el foco (se cerró su ventana, se pasó a otra parte).
    doc.addEventListener('focusout', () => setTimeout(() => { if (this.isOpen && document.hasFocus() && !this.focusedField()) this.close(); }, 60));
  }

  /** Abre el teclado para un campo. */
  open(field: Field): void {
    this.field = field;
    const kind = (field.getAttribute('type') ?? '').toLowerCase();
    const numeric = kind === 'number' || ['decimal', 'numeric'].includes(field.getAttribute('inputmode') ?? '');
    this.rows = numeric ? NUMBER : kind === 'email' ? [...TEXT.slice(0, 4), [...EMAIL_EXTRA, ...TEXT[4]!.filter((x) => x.label !== '_')]] : TEXT;
    this.row = numeric ? 0 : 1;
    this.col = 0;
    this.shift = false;
    const label = field.getAttribute('aria-label') ?? field.closest('label')?.firstChild?.textContent?.trim() ?? field.getAttribute('placeholder') ?? field.getAttribute('name') ?? '';
    this.title.textContent = label;
    this.el.hidden = false;
    this.render();
  }

  close(): void {
    this.el.hidden = true;
    this.field = null;
    this.stopRepeat();
  }

  /** Botón del mando. Devuelve true si lo usó el teclado (va antes que todo lo demás). */
  onPad(button: PadButton, pressed: boolean): boolean {
    this.padAt = performance.now();
    if (!this.isOpen) {
      // A sobre un campo ya enfocado (en la pantalla o dentro de un juego): abrir el teclado.
      const f = this.focusedField();
      if (pressed && button === 'a' && f) {
        this.open(f);
        return true;
      }
      return false;
    }
    if (!this.field?.isConnected) {
      this.close();
      return false;
    }
    if (!pressed) {
      if (this.repeat?.button === button) this.stopRepeat();
      return true;
    }
    if (button === 'up' || button === 'down' || button === 'left' || button === 'right') {
      this.move(button);
      this.stopRepeat();
      const timer = window.setTimeout(() => {
        const tick = () => {
          this.move(button);
          if (this.repeat) this.repeat.timer = window.setTimeout(tick, 90);
        };
        tick();
      }, 350);
      this.repeat = { button, timer };
    } else if (button === 'a') this.press();
    else if (button === 'b') { if (this.field.value) this.edit('back'); else this.close(); }
    else if (button === 'x') this.edit('space');
    else if (button === 'y') this.edit('shift');
    else if (button === 'lb') this.edit('left');
    else if (button === 'rb') this.edit('right');
    else if (button === 'start') this.edit('done');
    else if (button === 'select') this.close();
    return true;
  }

  /** El campo con el foco, aquí o dentro de un juego invitado. */
  private focusedField(): Field | null {
    let el: Element | null = document.activeElement;
    try {
      while (el instanceof HTMLIFrameElement && el.contentDocument) el = el.contentDocument.activeElement;
    } catch {
      return null;
    }
    return isTextField(el) ? el : null;
  }

  private stopRepeat(): void {
    if (this.repeat) clearTimeout(this.repeat.timer);
    this.repeat = null;
  }

  private move(dir: 'up' | 'down' | 'left' | 'right'): void {
    if (dir === 'left' || dir === 'right') {
      const n = this.rows[this.row]!.length;
      this.col = (this.col + (dir === 'left' ? -1 : 1) + n) % n;
    } else {
      // Al cambiar de fila se busca la tecla que queda más cerca en horizontal.
      const x = this.centerOf(this.row, this.col);
      this.row = (this.row + (dir === 'up' ? -1 : 1) + this.rows.length) % this.rows.length;
      let best = 0, d = Infinity;
      this.rows[this.row]!.forEach((_, i) => {
        const dd = Math.abs(this.centerOf(this.row, i) - x);
        if (dd < d) [best, d] = [i, dd];
      });
      this.col = best;
    }
    this.render();
  }

  private centerOf(r: number, c: number): number {
    let x = 0;
    const row = this.rows[r]!;
    for (let i = 0; i < c; i++) x += row[i]!.w ?? 1;
    return x + (row[c]!.w ?? 1) / 2;
  }

  private press(): void {
    const key = this.rows[this.row]?.[this.col];
    if (!key) return;
    if (typeof key.value === 'string') this.type(this.shift && key.value.length === 1 ? key.value.toUpperCase() : key.value);
    else this.edit(key.value.do);
  }

  private type(text: string): void {
    const f = this.field;
    if (!f) return;
    const max = f.maxLength > 0 ? f.maxLength : Infinity;
    const { start, end } = this.sel(f);
    const v = f.value.slice(0, start) + text + f.value.slice(end);
    if (v.length > max) return;
    this.setValue(f, v, start + text.length);
    if (this.shift && text.length === 1) {
      this.shift = false; // mayúscula para una letra, como en el celular
      this.render();
    }
  }

  private edit(what: Special): void {
    const f = this.field;
    if (!f) return;
    const { start, end } = this.sel(f);
    if (what === 'back') {
      if (start !== end) this.setValue(f, f.value.slice(0, start) + f.value.slice(end), start);
      else if (start > 0) this.setValue(f, f.value.slice(0, start - 1) + f.value.slice(start), start - 1);
    } else if (what === 'space') this.type(' ');
    else if (what === 'shift') {
      this.shift = !this.shift;
      this.render();
    } else if (what === 'left' || what === 'right') {
      const p = Math.max(0, Math.min(f.value.length, start + (what === 'left' ? -1 : 1)));
      this.caret(f, p);
      this.render();
    } else if (what === 'close') this.close();
    else if (what === 'done') this.done(f);
  }

  /** Listo: pasa al campo siguiente del formulario o lo envía (como Enter en un teclado). */
  private done(f: Field): void {
    const form = f.form;
    const fields = form ? [...form.elements].filter((x) => isTextField(x as Element)) : [];
    const next = fields[fields.indexOf(f) + 1] as Field | undefined;
    f.dispatchEvent(new (f.ownerDocument.defaultView ?? window).Event('change', { bubbles: true }));
    if (next) {
      next.focus();
      this.open(next);
      return;
    }
    this.close();
    const win = f.ownerDocument.defaultView ?? window;
    const enter = { key: 'Enter', code: 'Enter', bubbles: true, cancelable: true };
    const go = f.dispatchEvent(new win.KeyboardEvent('keydown', enter));
    f.dispatchEvent(new win.KeyboardEvent('keyup', enter));
    if (go && form) form.requestSubmit();
  }

  /** Posición del cursor; los campos de correo y número no la tienen: se escribe al final. */
  private sel(f: Field): { start: number; end: number } {
    try {
      if (f.selectionStart !== null && f.selectionEnd !== null) return { start: f.selectionStart, end: f.selectionEnd };
    } catch {
      /* type=email/number */
    }
    return { start: f.value.length, end: f.value.length };
  }

  private caret(f: Field, p: number): void {
    try {
      f.setSelectionRange(p, p);
    } catch {
      /* sin cursor */
    }
  }

  private setValue(f: Field, v: string, caret: number): void {
    f.value = v;
    this.caret(f, caret);
    const win = f.ownerDocument.defaultView ?? window;
    f.dispatchEvent(new win.Event('input', { bubbles: true }));
    this.render();
  }

  private render(): void {
    const f = this.field;
    if (f) {
      const shown = f.getAttribute('type') === 'password' ? '•'.repeat(f.value.length) : f.value;
      const { start } = this.sel(f);
      this.preview.textContent = '';
      const caret = document.createElement('i');
      caret.className = 'osk-caret';
      this.preview.append(shown.slice(0, start), caret, shown.slice(start));
    }
    this.grid.innerHTML = '';
    this.rows.forEach((row, r) => {
      const line = document.createElement('div');
      line.className = 'osk-row';
      row.forEach((key, c) => {
        const b = document.createElement('span');
        b.className = 'osk-key';
        b.dataset.r = String(r);
        b.dataset.c = String(c);
        b.style.flexGrow = String(key.w ?? 1);
        const special = typeof key.value !== 'string';
        if (special) b.classList.add('is-action');
        if (special && (key.value as { do: Special }).do === 'shift' && this.shift) b.classList.add('is-on');
        b.textContent = !special && this.shift && key.label.length === 1 ? key.label.toUpperCase() : key.label;
        if (r === this.row && c === this.col) b.classList.add('is-sel');
        line.append(b);
      });
      this.grid.append(line);
    });
    // "Listo" dice "Siguiente" si quedan campos en el formulario.
    const form = f?.form;
    const fields = form ? [...form.elements].filter((x) => isTextField(x as Element)) : [];
    const last = !f || fields.indexOf(f) === fields.length - 1 || fields.length === 0;
    this.grid.querySelectorAll<HTMLElement>('.osk-key.is-action').forEach((b) => {
      if (b.textContent === 'Listo' && !last) b.textContent = 'Siguiente';
    });
  }
}
