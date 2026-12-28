// DAKART: lo que se dice por el radio en el rally: quién habla y qué dice, una frase a la vez. Lo escrito sale siempre; la voz,
// si está grabada y se puede oír.

import { airtime, voiceOf } from '../../../../packages/games/derrape/rally.ts';
import type { Say } from '../../../../packages/games/derrape/tale.ts';

export class Voices {
  private queue: Say[] = [];
  private left = 0;
  /** `say` la dice y devuelve cuántos segundos dura, o 0 si va solo en letras. `stop` la calla. */
  constructor(private box: HTMLElement, private say: (line: Say) => number, private stop: () => void) {}
  /** Alguien está hablando. */
  get on(): boolean { return this.left > 0; }
  add(lines: readonly Say[]): void {
    // Lo viejo pierde el turno: nadie quiere oír lo que pasó hace un minuto.
    if (this.queue.length > 3) this.queue.splice(0, this.queue.length - 3);
    this.queue.push(...lines);
  }
  clear(): void { if (this.left > 0) this.stop(); this.queue = []; this.left = 0; this.box.hidden = true; }
  step(dt: number): void {
    if (this.left > 0 && (this.left -= dt) > 0) return;
    const line = this.queue.shift();
    if (!line) { if (!this.box.hidden) this.box.hidden = true; return; }
    const [name, from, text] = this.box.querySelectorAll<HTMLElement>('b, span, p'), who = voiceOf(line[0]);
    name!.textContent = who.name; from!.textContent = who.from; text!.textContent = line[1];
    this.box.dataset.from = who.from;
    this.box.hidden = false;
    // Vuelve a entrar, para que se note que cambió quien habla.
    this.box.style.animation = 'none'; void this.box.offsetWidth; this.box.style.animation = '';
    const long = this.say(line);
    this.left = long ? long + 0.45 : airtime(line);
  }
}
