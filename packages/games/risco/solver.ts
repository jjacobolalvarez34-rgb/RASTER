// Comprobador de salas de RISCO: busca, con la física de verdad, una forma de llegar desde el
// inicio de una sala a su salida (el techo o la cumbre). Sirve para las pruebas: si alguien
// cambia una sala o la física y la sala queda imposible, la prueba falla. También servirá para
// el generador de mapas (D-034). Busca por "jugadas" de 6 pasos (0,1 s) con las mismas teclas.

import { createBody, NO_INPUT, TILE, type Body, type Input } from './physics.ts';
import { leftByTop, tickRun, touchesCell, type RoomData, type RunState } from './game.ts';

const MACRO = 6;
const BUTTONS: Partial<Input>[] = [{}, { jump: true }, { dash: true }, { grab: true }];
const MOVES: Input[] = [];
for (const h of [-1, 0, 1])
  for (const v of [-1, 0, 1])
    for (const btn of BUTTONS) MOVES.push({ ...NO_INPUT, left: h < 0, right: h > 0, up: v < 0, down: v > 0, ...btn });

function cloneBody(b: Body): Body {
  return { ...b, dashDir: { ...b.dashDir }, prev: { ...b.prev }, events: [] };
}

function key(run: RunState): string {
  const b = run.body;
  return [
    b.x >> 2,
    b.y >> 2,
    Math.round(b.vx / 60),
    Math.round(b.vy / 60),
    b.onGround ? 1 : 0,
    b.dashes,
    b.airJump ? 1 : 0,
    b.grabbing ? 1 : 0,
    b.swimming ? 1 : 0,
    Math.round(b.stamina / 25),
    b.dashTimer > 0 ? 1 : 0,
    b.varJump > 0 ? 1 : 0,
    b.prev.jump ? 1 : 0,
    b.prev.dash ? 1 : 0,
    run.crystalT.map((t) => (t > 0 ? 1 : 0)).join(''),
  ].join(',');
}

export interface SolveResult {
  /** Teclas, una por paso de 1/60 s, para pasar la sala (o null si no encontró cómo). */
  inputs: Input[] | null;
  explored: number;
}

/** Cola por prioridad (montículo binario): sale primero el de menor valor. */
class Heap<T> {
  private a: { p: number; v: T }[] = [];
  get size(): number {
    return this.a.length;
  }
  push(p: number, v: T): void {
    const a = this.a;
    a.push({ p, v });
    for (let i = a.length - 1; i > 0; ) {
      const j = (i - 1) >> 1;
      if (a[j]!.p <= a[i]!.p) break;
      [a[i], a[j]] = [a[j]!, a[i]!];
      i = j;
    }
  }
  pop(): T {
    const a = this.a;
    const top = a[0]!.v;
    const last = a.pop()!;
    if (a.length) {
      a[0] = last;
      for (let i = 0; ; ) {
        const l = i * 2 + 1, r = l + 1;
        let m = i;
        if (l < a.length && a[l]!.p < a[m]!.p) m = l;
        if (r < a.length && a[r]!.p < a[m]!.p) m = r;
        if (m === i) break;
        [a[i], a[m]] = [a[m]!, a[i]!];
        i = m;
      }
    }
    return top;
  }
}

/** Busca cómo salir de la sala `index` (o tocar la cumbre). Solo esa sala: no pasa a la siguiente.
 *  Prueba primero lo que acerca a la salida (A* con peso), así no se pierde en el piso de abajo. */
export interface SolveOptions {
  maxNodes?: number;
  /** Cómo medir lo que falta: en línea recta o por el aire rodeando bloques y pinchos. */
  guide?: 'recta' | 'aire';
  /** Cuánto pesa el tiempo ya usado frente a lo que falta (menos = más directo y más rápido). */
  greed?: number;
}

/** Prueba las dos guías, una después de la otra: entre las dos pasan todas las salas probadas. */
export function solveAny(rooms: readonly RoomData[], index: number, maxNodes = 60_000): SolveResult {
  const a = solveRoom(rooms, index, { maxNodes, guide: 'recta' });
  if (a.inputs) return a;
  const b = solveRoom(rooms, index, { maxNodes, guide: 'aire' });
  return { inputs: b.inputs, explored: a.explored + b.explored };
}

export function solveRoom(rooms: readonly RoomData[], index: number, opts: SolveOptions = {}): SolveResult {
  const { maxNodes = 300_000, guide = 'recta', greed = 0.12 } = opts;
  const only = [rooms[index]!];
  const data = only[0]!;
  const start: RunState = {
    index: 0,
    body: createBody(data.room),
    got: new Set(),
    crystalT: data.crystals.map(() => 0),
    deaths: 0,
    time: 0,
    finished: false,
    events: [],
  };
  // Adónde hay que llegar: la bandera, o el medio del hueco del techo.
  const top = data.room.cells[0]!;
  const gap = [...top].map((c, i) => (c === '#' ? -1 : i)).filter((i) => i >= 0);
  const goal = data.flag ? { x: (data.flag.cx + 0.5) * TILE, y: (data.flag.cy + 1) * TILE } : { x: ((gap[0]! + gap.at(-1)!) / 2 + 0.5) * TILE, y: 0 };
  // Distancia por el aire (rodea bloques y pinchos), en celdas, desde cada celda hasta la meta.
  const room = data.room;
  const W = room.w, H = room.h;
  const nav = new Float32Array(W * H).fill(Infinity);
  const queue: number[] = [];
  const passable = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H && room.cells[y]![x] !== '#' && room.cells[y]![x] !== '^';
  const gx = Math.floor(goal.x / TILE), gy = Math.max(0, Math.floor(goal.y / TILE) - (data.flag ? 1 : 0));
  for (const x of data.flag ? [gx] : gap) if (passable(x, gy)) {
    nav[gy * W + x] = 0;
    queue.push(gy * W + x);
  }
  for (let q = 0; q < queue.length; q++) {
    const i = queue[q]!, x = i % W, y = (i - x) / W;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const) {
      const nx = x + dx, ny = y + dy;
      if (!passable(nx, ny) || nav[ny * W + nx]! <= nav[i]! + 1) continue;
      if (dx && dy && (!passable(x + dx, y) || !passable(x, y + dy))) continue; // no cortar esquinas
      nav[ny * W + nx] = nav[i]! + 1;
      queue.push(ny * W + nx);
    }
  }
  const straight = (b: Body) => Math.hypot(b.x - goal.x, (b.y - goal.y) * 1.3) / 180;
  const h = guide === 'recta' ? straight : (b: Body) => {
    const cx = Math.floor(b.x / TILE), cy = Math.floor((b.y - 7) / TILE);
    if (cy < 0) return 0;
    const d = cx >= 0 && cx < W && cy < H ? nav[cy * W + cx]! : Infinity;
    return (Number.isFinite(d) ? d * TILE : Math.hypot(b.x - goal.x, b.y - goal.y) * 2) / 180;
  };
  const done = (r: RunState) => r.finished || leftByTop(r.body) || (!!data.flag && touchesCell(r.body, data.flag));
  type Node = { run: RunState; parent: number; move: number; g: number };
  const nodes: Node[] = [{ run: start, parent: -1, move: -1, g: 0 }];
  const open = new Heap<number>();
  open.push(h(start.body), 0);
  const seen = new Set([key(start)]);
  while (open.size && nodes.length < maxNodes) {
    const head = open.pop();
    const cur = nodes[head]!;
    for (let m = 0; m < MOVES.length; m++) {
      const run: RunState = { ...cur.run, body: cloneBody(cur.run.body), crystalT: [...cur.run.crystalT], got: cur.run.got, events: [] };
      let died = false;
      let ok = false;
      for (let i = 0; i < MACRO; i++) {
        tickRun(only, run, MOVES[m]!);
        if (run.body.dead > 0) {
          died = true;
          break;
        }
        if (done(run)) {
          ok = true;
          break;
        }
      }
      if (died) continue;
      if (ok) {
        const path: number[] = [m];
        for (let n = head; nodes[n]!.move >= 0; n = nodes[n]!.parent) path.push(nodes[n]!.move);
        path.reverse();
        return { inputs: path.flatMap((k) => Array.from({ length: MACRO }, () => MOVES[k]!)), explored: nodes.length };
      }
      const k = key(run);
      if (seen.has(k)) continue;
      seen.add(k);
      const g = cur.g + MACRO / 60;
      nodes.push({ run, parent: head, move: m, g });
      open.push(g * greed + h(run.body), nodes.length - 1);
    }
  }
  return { inputs: null, explored: nodes.length };
}

/**
 * Búsqueda general (el mundo abierto): desde un estado cualquiera hasta que `done` diga que sí, con
 * la física de verdad. Mismo método que solveRoom (A* con peso, jugadas de 6 pasos).
 */
export interface SearchSpec<S> {
  start: S;
  clone(s: S): S;
  tick(s: S, inp: Input): void;
  body(s: S): Body;
  /** Lo que distingue un estado de otro además del cuerpo (escena, tiempo del fuego…). */
  extra?(s: S): string;
  done(s: S): boolean;
  /** Caminos que no sirven (por ejemplo, salir a otra escena que no es la meta). */
  prune?(s: S): boolean;
  /** Cuánto falta (en segundos, aproximado). */
  h(s: S): number;
  maxNodes?: number;
  greed?: number;
}

export function searchPath<S>(spec: SearchSpec<S>): SolveResult {
  const { maxNodes = 120_000, greed = 0.12 } = spec;
  const keyOf = (s: S) => {
    const b = spec.body(s);
    return [b.x >> 2, b.y >> 2, Math.round(b.vx / 60), Math.round(b.vy / 60), b.onGround ? 1 : 0, b.dashes, b.airJump ? 1 : 0, b.grabbing ? 1 : 0, b.swimming ? 1 : 0, b.climbing ? 1 : 0, Math.round(b.stamina / 25), b.dashTimer > 0 ? 1 : 0, b.varJump > 0 ? 1 : 0, b.prev.jump ? 1 : 0, b.prev.dash ? 1 : 0, spec.extra?.(s) ?? ''].join(',');
  };
  type Node = { s: S; parent: number; move: number; g: number };
  const nodes: Node[] = [{ s: spec.start, parent: -1, move: -1, g: 0 }];
  const open = new Heap<number>();
  open.push(spec.h(spec.start), 0);
  const seen = new Set([keyOf(spec.start)]);
  while (open.size && nodes.length < maxNodes) {
    const head = open.pop();
    const cur = nodes[head]!;
    for (let m = 0; m < MOVES.length; m++) {
      const s = spec.clone(cur.s);
      let died = false;
      let ok = false;
      for (let i = 0; i < MACRO; i++) {
        spec.tick(s, MOVES[m]!);
        if (spec.done(s)) {
          ok = true;
          break;
        }
        if (spec.body(s).dead > 0 || spec.prune?.(s)) {
          died = true;
          break;
        }
      }
      if (died) continue;
      if (ok) {
        const path: number[] = [m];
        for (let n = head; nodes[n]!.move >= 0; n = nodes[n]!.parent) path.push(nodes[n]!.move);
        path.reverse();
        return { inputs: path.flatMap((k) => Array.from({ length: MACRO }, () => MOVES[k]!)), explored: nodes.length };
      }
      const k = keyOf(s);
      if (seen.has(k)) continue;
      seen.add(k);
      const g = cur.g + MACRO / 60;
      nodes.push({ s, parent: head, move: m, g });
      open.push(g * greed + spec.h(s), nodes.length - 1);
    }
  }
  return { inputs: null, explored: nodes.length };
}
