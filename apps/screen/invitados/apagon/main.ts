import { makeWorld, step, think, wants } from './rules.ts';
import { Engine } from './engine.ts';
const e = new Engine(document.getElementById('city') as HTMLCanvasElement), q = new URLSearchParams(location.search);
const w = makeWorld({ seed: Number(q.get('s') ?? 5), difficulty: 'aprendiz' });
for (let i = 0, n = Number(q.get('m') ?? 0) * 4; i < n && !w.over; i++) { think(w, w.cities[0]!, 0.9); step(w); if (w.pending) w.pending = null; }
void wants;
e.sync(w, w.cities[Number(q.get('c') ?? 0)]!);
e.cam.jump({ dist: Number(q.get('d') ?? 200), pitch: Number(q.get('p') ?? 0.55), yaw: Number(q.get('y') ?? 0.72) });
if (q.has('e')) { e.era = e.eraTo = Number(q.get('e')); } if (q.has('co')) e.cold = e.coldTo = Number(q.get('co')); if (q.has('st')) e.mood = e.moodTo = Number(q.get('st'));
const loop = (t: number): void => { requestAnimationFrame(loop); e.resize(innerWidth, innerHeight, devicePixelRatio); e.frame(t); };
requestAnimationFrame(loop);
Object.assign(window, { e, w });
