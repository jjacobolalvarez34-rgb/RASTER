import { describe, expect, it } from 'vitest';
import { BONES, createRig, HAND_F, HEAD, HIP, JOINTS, kickRig, makeCorpse, NECK, rigOffset, stepCorpse, stepRig, type Pt } from './trazo-rig';

/** Postura de pie con los pies en (x, y). */
function standing(x: number, y = 500): Pt[] {
  const p: Pt[] = [];
  p[HIP] = { x, y: y - 44 };
  p[NECK] = { x, y: y - 74 };
  p[HEAD] = { x, y: y - 89 };
  p[3] = { x: x - 4, y: y - 22 };
  p[4] = { x: x - 6, y };
  p[5] = { x: x - 6, y: y - 58 };
  p[6] = { x: x - 4, y: y - 42 };
  p[7] = { x: x + 4, y: y - 22 };
  p[8] = { x: x + 6, y };
  p[9] = { x: x + 8, y: y - 58 };
  p[10] = { x: x + 14, y: y - 44 };
  return p;
}

const dt = 1 / 60;
const run = (n: number, f: (i: number) => void) => {
  for (let i = 0; i < n; i++) f(i);
};

describe('muñeco de trapo de TRAZO', () => {
  it('se queda cerca de su postura cuando está quieto', () => {
    const rig = createRig();
    const pose = standing(300);
    run(120, () => stepRig(rig, pose, 0, dt, { striking: false, floor: 500 }));
    for (let j = 0; j < JOINTS; j++) expect(rigOffset(rig, j)).toBeLessThan(4);
    expect(rig.pts[HIP]).toEqual(pose[HIP]);
  });

  it('los huesos guardan su largo aunque el cuerpo corra', () => {
    const rig = createRig();
    let x = 100;
    run(90, () => {
      x += 380 * dt;
      stepRig(rig, standing(x), 0, dt, { striking: false, floor: 500 });
    });
    const pose = standing(x);
    for (const [a, b] of BONES) {
      const want = Math.hypot(pose[b]!.x - pose[a]!.x, pose[b]!.y - pose[a]!.y);
      const got = Math.hypot(rig.pts[b]!.x - rig.pts[a]!.x, rig.pts[b]!.y - rig.pts[a]!.y);
      expect(Math.abs(got - want)).toBeLessThan(1.5);
    }
  });

  it('al frenar en seco la mano sigue de largo y después vuelve', () => {
    const rig = createRig();
    let x = 100;
    run(60, () => {
      x += 380 * dt;
      stepRig(rig, standing(x), 0, dt, { striking: false, floor: 500 });
    });
    let peak = 0;
    run(8, () => {
      stepRig(rig, standing(x), 0, dt, { striking: false, floor: 500 });
      peak = Math.max(peak, rig.pts[HAND_F]!.x - rig.target[HAND_F]!.x);
    });
    expect(peak).toBeGreaterThan(2);
    run(120, () => stepRig(rig, standing(x), 0, dt, { striking: false, floor: 500 }));
    expect(rigOffset(rig, HAND_F)).toBeLessThan(4);
  });

  it('un golpe tira la cabeza para atrás y se recupera', () => {
    const rig = createRig();
    const pose = standing(300);
    run(30, () => stepRig(rig, pose, 0, dt, { striking: false, floor: 500 }));
    kickRig(rig, [HEAD, NECK], 600, -200);
    let peak = 0;
    run(20, () => {
      stepRig(rig, pose, 0, dt, { striking: false, floor: 500 });
      peak = Math.max(peak, rig.pts[HEAD]!.x - pose[HEAD]!.x);
    });
    expect(peak).toBeGreaterThan(6);
    run(120, () => stepRig(rig, pose, 0, dt, { striking: false, floor: 500 }));
    expect(rigOffset(rig, HEAD)).toBeLessThan(3);
  });

  it('salta a la postura sin estirarse si el cuerpo cambia de superficie', () => {
    const rig = createRig();
    run(10, () => stepRig(rig, standing(300), 0, dt, { striking: false, floor: 500 }));
    stepRig(rig, standing(40), 1, dt, { striking: false, floor: 500 });
    expect(rig.plane).toBe(1);
    expect(rigOffset(rig, HEAD)).toBe(0);
  });

  it('al morir cae, queda sobre el suelo y no atraviesa el piso', () => {
    const rig = createRig();
    run(10, () => stepRig(rig, standing(300, 400), 0, dt, { striking: false, floor: 400 }));
    const c = makeCorpse(rig, 400, -500, 0.9);
    run(120, () => stepCorpse(c, dt, () => 500));
    for (const p of c.pts) expect(p.y).toBeLessThanOrEqual(500.01);
    // Quedó tendido: la cabeza ya no está arriba de la cadera.
    expect(c.pts[HEAD]!.y).toBeGreaterThan(c.pts[HIP]!.y - 30);
    expect(c.pts[HIP]!.x).toBeGreaterThan(300);
  });
});
