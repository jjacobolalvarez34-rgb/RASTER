import { describe, expect, it } from 'vitest';
import { Agc, bandEnergy, BeatDetector, demoLevels, spectrumEdges, SPECTRUM_BANDS, type Levels } from './audio.ts';
import { drawFace, drawShadows, drawTunnel, faceNormal, solidFaceNormal, faceShade, LH, lightDir, LW, reliefStrength, shadowStrength } from './facelight.ts';
import { FH, FW, litCells, newSceneState, SCENES } from './scenes.ts';

describe('RASTER VISUAL: escuchar', () => {
  it('energía de una banda: promedio de los valores entre dos frecuencias', () => {
    // 1024 valores para 0–24 kHz: cada uno vale 23,4 Hz.
    const f = new Uint8Array(1024);
    for (let i = 0; i < 7; i++) f[i] = 255; // hasta ~160 Hz a tope
    expect(bandEnergy(f, 48000, 30, 140)).toBeCloseTo(1, 5);
    expect(bandEnergy(f, 48000, 4000, 12000)).toBe(0);
  });

  it('bandas del espectro: de 40 Hz a 14 kHz, cada vez más anchas', () => {
    const e = spectrumEdges();
    expect(e).toHaveLength(SPECTRUM_BANDS + 1);
    expect(e[0]).toBeCloseTo(40, 5);
    expect(e[SPECTRUM_BANDS]).toBeCloseTo(14000, 5);
    expect(e[2]! - e[1]!).toBeLessThan(e[31]! - e[30]!);
  });

  it('control de ganancia: la música bajita también llega arriba', () => {
    const agc = new Agc();
    let out = 0;
    for (let i = 0; i < 200; i++) out = agc.push(0.15);
    expect(out).toBeGreaterThan(0.9);
    expect(agc.push(0.6)).toBe(1); // un golpe fuerte sube el máximo al instante
    expect(agc.push(0.15)).toBeLessThan(0.3);
  });

  it('golpes: detecta el bombo sobre un fondo parejo, con descanso entre golpes', () => {
    const b = new BeatDetector();
    const hits: number[] = [];
    for (let i = 0; i < 300; i++) {
      const t = i / 60;
      const kick = i % 30 === 0; // 120 BPM
      if (b.push(kick ? 0.8 : 0.2, t)) hits.push(i);
    }
    expect(hits.length).toBeGreaterThanOrEqual(8);
    expect(hits.every((i) => i % 30 === 0)).toBe(true);
    // Fondo parejo, sin golpes: nada.
    const quiet = new BeatDetector();
    let any = false;
    for (let i = 0; i < 120; i++) any ||= quiet.push(0.3, i / 60);
    expect(any).toBe(false);
  });

  it('sin micrófono: ritmo de muestra de 120 BPM', () => {
    const spec = new Float32Array(SPECTRUM_BANDS);
    let beats = 0;
    for (let i = 1; i <= 120; i++) if (demoLevels(i / 60, (i - 1) / 60, spec).beat) beats++;
    expect(beats).toBe(4);
    expect([...spec].every((v) => v >= 0 && v <= 1)).toBe(true);
  });
});

describe('RASTER VISUAL: escenas', () => {
  const run = (scene: keyof typeof SCENES, levels: (t: number) => Levels, seconds = 1) => {
    const px = new Uint8ClampedArray(FW * FH * 4);
    const st = newSceneState();
    for (let i = 0; i < seconds * 30; i++) SCENES[scene](px, i / 30, 1 / 30, levels(i / 30), st);
    return px;
  };
  const quiet = (): Levels => ({ bass: 0, mid: 0, treble: 0, beat: false, beatAge: 9, spectrum: new Float32Array(SPECTRUM_BANDS), live: true });
  const loud = (t: number): Levels => ({ ...demoLevels(t, t - 1 / 30, new Float32Array(SPECTRUM_BANDS)), live: true });

  for (const scene of Object.keys(SCENES) as (keyof typeof SCENES)[]) {
    it(`${scene}: con música se prende bastante más que en silencio`, () => {
      const silent = litCells(run(scene, quiet));
      const music = litCells(run(scene, loud));
      expect(music).toBeGreaterThan(silent * 1.3 + 50);
      expect(music).toBeLessThanOrEqual(FW * FH);
    });
  }

  it('latido: un golpe saca un anillo que se agranda', () => {
    const px = new Uint8ClampedArray(FW * FH * 4);
    const st = newSceneState();
    SCENES.latido(px, 0, 1 / 30, { ...quiet(), beat: true, bass: 1 }, st);
    expect(st.rings).toHaveLength(1);
    const ring = (t: number) => {
      SCENES.latido(px, t, 1 / 30, quiet(), st);
      // Celda más brillante sobre la fila del medio, a la derecha del centro.
      let best = 0, at = 0;
      for (let x = FW / 2; x < FW; x++) {
        const a = px[((FH / 2) * FW + x) * 4 + 3]!;
        if (a > best) [best, at] = [a, x];
      }
      return at - FW / 2;
    };
    expect(ring(0.5)).toBeLessThan(ring(1));
  });
});

describe('Etapa 7: luz que gira sobre las caras del objeto', () => {
  it('hacia dónde mira cada cara sale del nombre, con o sin acentos, o de la orientación', () => {
    expect(faceNormal({ name: 'Caja · Derecha' })).toEqual({ x: 1, y: 0, z: 0 });
    // Caras de un objeto con forma propia (D-087): la normal guardada en el objeto.
    const casita = { name: 'Casita', w: 1, h: 1, d: 1, P: [], normales: [0, 0, 1, 0.6, 0.8, 0] };
    expect(solidFaceNormal({ name: 'Casita · Cara 2' }, [casita])).toEqual({ x: 0.6, y: 0.8, z: 0 });
    expect(solidFaceNormal({ name: 'Casita · Cara 3' }, [casita])).toBeNull();
    expect(solidFaceNormal({ name: 'Caja · Frente' }, [casita])).toBeNull();
    expect(faceNormal({ name: 'Caja · Izquierda' })).toEqual({ x: -1, y: 0, z: 0 });
    expect(faceNormal({ name: 'Caja · Atrás' })).toEqual({ x: 0, y: 0, z: -1 });
    expect(faceNormal({ name: 'Caja · Arriba' })).toEqual({ x: 0, y: 1, z: 0 });
    expect(faceNormal({ name: 'Barra', orientacion: 'horizontal' })).toEqual({ x: 0, y: 1, z: 0 });
    expect(faceNormal({ name: 'Cara 1' })).toEqual({ x: 0, y: 0, z: 1 });
  });

  it('la luz da la vuelta: el frente brilla de frente y queda tenue cuando la luz está atrás', () => {
    const front = { x: 0, y: 0, z: 1 };
    const right = { x: 1, y: 0, z: 0 };
    const atFront = faceShade(front, lightDir(0));
    const atBack = faceShade(front, lightDir(4.5)); // media vuelta de 9 s
    expect(atFront).toBeGreaterThan(0.7);
    expect(atBack).toBeCloseTo(0.1, 5);
    expect(faceShade(right, lightDir(9 / 4))).toBeGreaterThan(0.7); // un cuarto: luz a la derecha
    // La tapa recibe siempre algo (la luz viene un poco de arriba).
    for (const t of [0, 2, 4, 6, 8]) expect(faceShade({ x: 0, y: 1, z: 0 }, lightDir(t))).toBeGreaterThan(0.5);
  });

  it('una cara con más luz prende más celdas, y el borde se ve siempre', () => {
    const lit = (shade: number) => {
      const px = new Uint8ClampedArray(LW * LH * 4);
      drawFace(px, shade, 1, { bass: 0, treble: 0, beatAge: 9 });
      let n = 0;
      for (let i = 3; i < px.length; i += 4) if (px[i]! > 200) n++;
      return { n, edge: px[3]! };
    };
    expect(lit(0.9).n).toBeGreaterThan(lit(0.2).n * 2);
    expect(lit(0.1).edge).toBeGreaterThan(100);
  });
});

describe('Etapa 7: sombra del objeto en la pared', () => {
  it('pinta el cuadrado oscuro adentro, con borde de puntos, y nada si la luz viene de atrás', () => {
    const w = 40, h = 30;
    const px = new Uint8ClampedArray(w * h * 4);
    const sq = [{ x: 0.25, y: 0.2 }, { x: 0.75, y: 0.2 }, { x: 0.75, y: 0.8 }, { x: 0.25, y: 0.8 }];
    const n = drawShadows(px, w, h, [sq], 1);
    // Centro oscuro; el borde tiene menos celdas que el área entera (penumbra tramada).
    expect(px[(15 * w + 20) * 4 + 3]).toBeGreaterThan(200);
    expect(px[(2 * w + 2) * 4 + 3]).toBe(0);
    expect(n).toBeGreaterThan(20 * 18 * 0.6);
    expect(n).toBeLessThan(20 * 18);
    expect(drawShadows(px, w, h, [sq], 0)).toBe(0);
    expect(px.every((v) => v === 0)).toBe(true);
  });

  it('la sombra se apaga a medida que la luz se va detrás del objeto', () => {
    expect(shadowStrength(1)).toBe(1);
    expect(shadowStrength(0.27)).toBeCloseTo(0.5, 5);
    expect(shadowStrength(0)).toBe(0);
    expect(shadowStrength(-0.6)).toBe(0);
  });
});

describe('Etapa 7: relieve (túnel en el frente)', () => {
  it('se alterna con la luz: media vuelta sí y media no, con fundido', () => {
    expect(reliefStrength(5)).toBe(0);
    expect(reliefStrength(16.75)).toBeCloseTo(0.5, 5);
    expect(reliefStrength(24)).toBe(1);
    expect(reliefStrength(31.25)).toBeCloseTo(0.5, 5);
    expect(reliefStrength(32 + 5)).toBe(0);
  });

  it('dibuja los marcos solo dentro del frente', () => {
    const w = 80, h = 60;
    const px = new Uint8ClampedArray(w * h * 4);
    const front = [{ x: 0.25, y: 0.25 }, { x: 0.75, y: 0.25 }, { x: 0.75, y: 0.75 }, { x: 0.25, y: 0.75 }];
    const ring = (k: number) => [{ x: 0.1 + k, y: 0.1 + k }, { x: 0.9 - k, y: 0.1 + k }, { x: 0.9 - k, y: 0.9 - k }, { x: 0.1 + k, y: 0.9 - k }];
    const tun = { front, rings: [{ pts: ring(0.2), depth: 0.1 }, { pts: ring(0), depth: 0.2 }], rays: [] };
    const n = drawTunnel(px, w, h, tun, 1);
    expect(n).toBeGreaterThan(50);
    // El marco grande (0,1–0,9) queda fuera del frente: nada en la orilla de la ventana.
    expect(px[(Math.floor(0.1 * h) * w + Math.floor(0.5 * w)) * 4 + 3]).toBe(0);
    // El marco de 0,3–0,7 sí se ve.
    expect(px[(Math.floor(0.3 * h) * w + Math.floor(0.5 * w)) * 4 + 3]).toBeGreaterThan(200);
    expect(drawTunnel(new Uint8ClampedArray(w * h * 4), w, h, tun, 0)).toBe(0);
  });
});
