// APAGÓN: el mapa pequeño. Mira para el mismo lado que la cámara, así que lo de arriba en el mapa es lo de arriba en la pantalla.
import { LOTS, SIDE, at, bridged, isOpen, kind, lineOf, lostAt, opensAt, roadsOf, type City, type Edge, type Family } from './rules.ts';
import { PITCH, lotX, lotZ, type Engine } from './engine.ts';

/** Lado del lienzo, y cuántos lotes caben de lado a lado: girada 45 grados se le cortan apenas las puntas. */
const PX = 352, HALF = (SIDE * PITCH) / 2;
const LAND = { plain: '#46592f', fertile: '#7f8a3c', ore: '#8b8577', wood: '#2c4527', river: '#46592f' } as const;
export const HUE: Record<Family, string> = { homes: '#f3ede0', food: '#d8d957', water: '#66c3e8', energy: '#ffd24a', material: '#c08a5a', goods: '#c79bf0', money: '#ff9d4d', trade: '#ff7f8c', services: '#8ce0a4', power: '#b9c4d0' };
const noise = (a: number, b: number): number => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };

export class MiniMap {
  private readonly base = document.createElement('canvas'); private key = '';
  /** Pixeles por metro: se aleja a medida que se abre terreno. */
  private k = 0.6;
  constructor(private readonly cv: HTMLCanvasElement, private readonly eng: Engine) { cv.width = cv.height = this.base.width = this.base.height = PX; }
  /** De un punto del lienzo (0 a 1) a un punto de la ciudad. */
  toCity(u: number, v: number): { x: number; z: number } { const a = (u - 0.5) * PX / this.k, b = (v - 0.5) * PX / this.k, t = this.eng.cam.now.yaw, c = Math.cos(t), s = Math.sin(t); return { x: a * c + b * s, z: -a * s + b * c }; }
  /** `hot`: los lados por donde alguien está empujando. */
  draw(c: City, hot: Edge[] = []): void {
    const g = this.cv.getContext('2d')!, cam = this.eng.cam, key = `${c.id}.${c.era}${bridged(c) ? 1 : 0}${c.lost?.join() ?? ''}/${hot.join()}/${this.eng.mapKey}${c.buildings.map((b) => `${b.lot}${b.kind}${b.work > 0 ? 1 : 0}${b.lit || b.idle ? 1 : 0}${b.hurt > 0 ? 1 : 0}`).join()}`;
    const K = (this.k = PX / ([0, 16.5, 20.5, 24.5, 25.5][c.era]! * PITCH));
    if (key !== this.key) { this.key = key; this.paint(c, hot); }
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#33472a'; g.fillRect(0, 0, PX, PX); g.translate(PX / 2, PX / 2); g.rotate(cam.now.yaw); g.drawImage(this.base, -PX / 2, -PX / 2);
    // Lo que se está viendo: las cuatro esquinas de la pantalla puestas en el suelo.
    g.scale(K, K); g.beginPath();
    for (const [i, [u, v]] of ([[0, 0], [1, 0], [1, 1], [0, 1]] as const).entries()) { const { eye, dir } = cam.ray(u, v, innerWidth, innerHeight), t = dir[1] < -0.02 ? Math.min(900, -eye[1] / dir[1]) : 900, x = eye[0] + dir[0] * t, z = eye[2] + dir[2] * t; if (i) g.lineTo(x, z); else g.moveTo(x, z); }
    g.closePath(); g.fillStyle = 'rgba(255,255,255,.10)'; g.fill(); g.lineJoin = 'round'; g.lineWidth = 6 / K / 2; g.strokeStyle = 'rgba(15,17,19,.7)'; g.stroke(); g.lineWidth = 3 / K / 1.6; g.strokeStyle = '#fff6e4'; g.stroke();
    const s = this.eng.select; if (s >= 0) { g.lineWidth = 6; g.strokeStyle = '#ffbd75'; g.strokeRect(lotX(s) - PITCH / 2, lotZ(s) - PITCH / 2, PITCH, PITCH); }
  }
  /** El dibujo de la ciudad, mirando al norte. Solo se repite cuando algo cambia. */
  private paint(c: City, hot: Edge[]): void {
    const K = this.k, g = this.base.getContext('2d')!; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, PX, PX); g.setTransform(K, 0, 0, K, PX / 2, PX / 2);
    const has = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < SIDE && y < SIDE && c.lots[y * SIDE + x]! > 0, P = PITCH, H = P / 2;
    for (let l = 0; l < LOTS; l++) {
      const t = c.terrain[l]!, x = lotX(l), z = lotZ(l); g.fillStyle = LAND[t]; g.fillRect(x - H - 0.5, z - H - 0.5, P + 1, P + 1); if (c.lots[l]) continue;
      if (t === 'fertile') { g.fillStyle = 'rgba(40,46,16,.28)'; for (let i = 0; i < 4; i++) g.fillRect(x - H, z - H + 3 + i * 8.5, P, 3); }
      if (t === 'wood' || t === 'ore') for (let i = 0; i < 9; i++) { g.fillStyle = t === 'wood' ? (i % 2 ? '#3c5c33' : '#213a1f') : (i % 2 ? '#a7a193' : '#6d675b'); g.beginPath(); g.arc(x + (noise(l, i) - 0.5) * 28, z + (noise(i, l) - 0.5) * 28, 3.2 + noise(l, i + 9) * 2, 0, 7); g.fill(); }
    }
    g.lineCap = 'round'; g.lineJoin = 'round'; for (const [w, tone] of [[25, '#8f8763'], [18, '#3d7f9c'], [8, '#569bb8']] as const) { g.beginPath(); for (let z = -HALF - 60; z <= HALF + 60; z += 8) g.lineTo(this.eng.riverAt(z), z); g.lineWidth = w; g.strokeStyle = tone; g.stroke(); }
    // Calles: alrededor de cada lote construido.
    g.fillStyle = '#5d5a55'; for (let y = 0; y < SIDE; y++) for (let x = 0; x < SIDE; x++) if (has(x, y)) { const l = y * SIDE + x; g.fillRect(lotX(l) - H - 4, lotZ(l) - H - 4, P + 8, P + 8); }
    const { h: H1, v: V1 } = roadsOf(c); for (let l = 0; l < LOTS; l++) { if (H1[l]) g.fillRect(lotX(l) - H - 4, lotZ(l) - H - 4, P + 8, 8); if (V1[l]) g.fillRect(lotX(l) - H - 4, lotZ(l) - H - 4, 8, P + 8); }
    // Lo que falta por abrir queda en penumbra, con su cerca.
    g.fillStyle = 'rgba(14,17,19,.52)'; for (let l = 0; l < LOTS; l++) if (!isOpen(c, l)) g.fillRect(lotX(l) - H - 0.3, lotZ(l) - H - 0.3, P + 0.6, P + 0.6);
    g.fillStyle = 'rgba(236,231,220,.75)'; for (let l = 0; l < LOTS; l++) if (isOpen(c, l)) { const x = l % SIDE, y = Math.floor(l / SIDE); if (x && !isOpen(c, l - 1)) g.fillRect(lotX(l) - H - 2, lotZ(l) - H, 4, P); if (x < SIDE - 1 && !isOpen(c, l + 1)) g.fillRect(lotX(l) + H - 2, lotZ(l) - H, 4, P); if (y && !isOpen(c, l - SIDE)) g.fillRect(lotX(l) - H, lotZ(l) - H - 2, P, 4); if (y < SIDE - 1 && !isOpen(c, l + SIDE)) g.fillRect(lotX(l) - H, lotZ(l) + H - 2, P, 4); }
    // Lo tomado, en rojo, y una raya gruesa por donde vienen.
    g.fillStyle = 'rgba(255,90,60,.55)'; for (let l = 0; l < LOTS; l++) if (lostAt(c, l) && opensAt(l) <= c.era && c.terrain[l] !== 'river') g.fillRect(lotX(l) - H - 0.3, lotZ(l) - H - 0.3, P + 0.6, P + 0.6);
    g.fillStyle = '#ff5a3c'; for (const e of hot) for (const l of lineOf(c, e)) { const x = lotX(l), z = lotZ(l); if (e === 0) g.fillRect(x - H, z - H - 9, P, 11); else if (e === 2) g.fillRect(x - H, z + H - 2, P, 11); else if (e === 1) g.fillRect(x + H - 2, z - H, 11, P); else g.fillRect(x - H - 9, z - H, 11, P); }
    for (const b of c.buildings) {
      const x = lotX(b.lot), z = lotZ(b.lot), q = at(c, b.lot) ?? b, sick = b.hurt > 0 || (!b.lit && !b.idle && !b.work), S = P - 9, h = S / 2;
      if (b.work > 0 && !b.next) { g.fillStyle = '#3a3733'; g.fillRect(x - h, z - h, S, S); g.fillStyle = '#f2b632'; for (let i = 0; i < 3; i++) g.fillRect(x - h + i * 9.5, z - h, 5, S); continue; }
      g.fillStyle = 'rgba(12,14,16,.55)'; g.fillRect(x - h + 2.5, z - h + 2.5, S, S); g.fillStyle = sick ? '#ff5a3c' : HUE[kind(q.kind).family]; g.fillRect(x - h, z - h, S, S);
      g.fillStyle = 'rgba(15,17,19,.18)'; g.fillRect(x - h, z + h - 6, S, 6);
    }
  }
}
