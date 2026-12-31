// APAGÓN: el «¿y si…?». Corre meses enteros de las cuatro ciudades en una copia, en otro hilo para que el juego no se trabe.
import { shortcut, whatIf, type Cmd, type Shortcut, type WhatIf, type World } from './rules.ts';
export type Ask = { n: number; w: World; cmd: Cmd | null };
export type Told = { n: number; q: WhatIf | null; best: Shortcut | null };
onmessage = (e: MessageEvent<Ask>): void => { const { n, w, cmd } = e.data, c = w.cities[0]!; postMessage({ n, q: cmd ? whatIf(w, c, cmd) : null, best: cmd ? null : shortcut(w, c) } satisfies Told); };
