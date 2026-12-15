import { mkdtempSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { flatMesh, isFlatMesh, type CalibrationObject, type NormQuad } from '@raster/shared';
import { CalibrationStore, cleanLayout, isValidCorners, isValidCuts, isValidFaces, isValidMasks, isValidObjects, isValidSolids, venueSlug } from './store.ts';

const tilted: NormQuad = [
  { x: 0.08, y: 0.05 },
  { x: 0.9, y: 0.1 },
  { x: 0.85, y: 0.95 },
  { x: 0.05, y: 0.88 },
];

describe('calibración del lugar', () => {
  it('nombre de archivo seguro para el lugar', () => {
    expect(venueSlug('Bar La Cúpula #2')).toBe('bar-la-cupula-2');
    expect(venueSlug('../../etc')).toBe('etc');
    expect(venueSlug('')).toBe('principal');
  });

  it('valida las esquinas: 4 puntos, sin cruzarse, sin salirse demasiado', () => {
    expect(isValidCorners(tilted)).toBe(true);
    expect(isValidCorners([tilted[0], tilted[2], tilted[1], tilted[3]])).toBe(false); // cruzadas
    expect(isValidCorners(tilted.slice(0, 3))).toBe(false);
    expect(isValidCorners([{ x: 0, y: 0 }, { x: 9, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }])).toBe(false);
    expect(isValidCorners([{ x: 0, y: 0 }, { x: 'a', y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }])).toBe(false);
    expect(isValidCorners(null)).toBe(false);
  });

  it('empieza sin calibrar; rechaza esquinas inválidas sin cambiar nada', () => {
    const store = new CalibrationStore(null);
    expect(store.get()).toEqual({
      venue: 'principal',
      corners: null,
      pattern: false,
      scan: false,
      editing: false,
      effects: true,
      masks: [],
      faces: [],
      objects: [],
      mesh: null,
      escala: null,
      solids: [],
      cuts: [],
      aspecto: 16 / 9,
      mapping: false,
      mapSel: null,
      montaje: 'm1',
      montajes: [{ id: 'm1', name: 'Montaje 1' }],
    });
    expect(store.setCorners([tilted[0], tilted[2], tilted[1], tilted[3]])).toBe(false);
    expect(store.get().corners).toBeNull();
    expect(store.setCorners(tilted)).toBe(true);
    expect(store.get().corners).toEqual(tilted);
  });

  it('al calibrar se enciende el patrón de prueba', () => {
    const store = new CalibrationStore(null);
    store.setEditing(true);
    expect(store.get()).toMatchObject({ editing: true, pattern: true });
    store.setPattern(false);
    store.setEditing(false);
    expect(store.get()).toMatchObject({ editing: false, pattern: false });
  });

  it('se guarda por lugar y sobrevive a un reinicio; el patrón no se guarda', () => {
    const dir = mkdtempSync(join('.tmp', 'lugares-'));
    const a = new CalibrationStore(dir, 'Bar Uno');
    a.setCorners(tilted);
    a.setPattern(true);
    expect(readdirSync(dir)).toEqual(['bar-uno.json']);
    const again = new CalibrationStore(dir, 'Bar Uno');
    expect(again.get()).toMatchObject({ corners: tilted, pattern: false });
    expect(new CalibrationStore(dir, 'Otro bar').get().corners).toBeNull();
    again.reset();
    expect(new CalibrationStore(dir, 'Bar Uno').get().corners).toBeNull();
  });
});

describe('máscaras (Etapa 3b)', () => {
  const door = [
    { x: 0.7, y: 0.3 },
    { x: 0.85, y: 0.3 },
    { x: 0.85, y: 1 },
    { x: 0.7, y: 1 },
  ];

  it('valida: polígonos de 3 a 32 puntos, hasta 16, sin números raros', () => {
    expect(isValidMasks([])).toBe(true);
    expect(isValidMasks([door])).toBe(true);
    expect(isValidMasks([door.slice(0, 2)])).toBe(false);
    expect(isValidMasks([[...door, { x: 'a', y: 0 }]])).toBe(false);
    expect(isValidMasks(Array.from({ length: 17 }, () => door))).toBe(false);
    expect(isValidMasks('nada')).toBe(false);
  });

  it('se guardan con la calibración del lugar y sobreviven a un reinicio', () => {
    const dir = mkdtempSync(join('.tmp', 'lugares-'));
    const store = new CalibrationStore(dir, 'Bar Uno');
    expect(store.setMasks([door])).toBe(true);
    expect(store.setMasks([[door[0]]])).toBe(false);
    expect(new CalibrationStore(dir, 'Bar Uno').get().masks).toEqual([door]);
  });
});

describe('caras (Etapa 3b, D-021)', () => {
  const front = { name: 'Frente', corners: tilted };

  it('valida: hasta 6, con nombre y esquinas válidas', () => {
    expect(isValidFaces([])).toBe(true);
    expect(isValidFaces([front])).toBe(true);
    expect(isValidFaces([{ ...front, name: '' }])).toBe(false);
    expect(isValidFaces([{ ...front, name: 'x'.repeat(30) }])).toBe(false);
    expect(isValidFaces([{ name: 'Mal', corners: [tilted[0], tilted[2], tilted[1], tilted[3]] }])).toBe(false);
    expect(isValidFaces(Array.from({ length: 7 }, () => front))).toBe(false);
    expect(isValidFaces({})).toBe(false);
  });

  it('se guardan por lugar, sobreviven a un reinicio y se van al volver a cero', () => {
    const dir = mkdtempSync(join('.tmp', 'lugares-'));
    const store = new CalibrationStore(dir, 'Bar Caja');
    expect(store.setFaces([front, { name: '  Costado ', corners: tilted }])).toBe(true);
    expect(store.setFaces([{ name: 'Mal' }])).toBe(false);
    const again = new CalibrationStore(dir, 'Bar Caja');
    expect(again.get().faces.map((f) => f.name)).toEqual(['Frente', 'Costado']);
    expect(again.get().faces[0]!.corners).toEqual(tilted);
    again.reset();
    expect(new CalibrationStore(dir, 'Bar Caja').get().faces).toEqual([]);
  });
});

describe('objetos y montajes (D-029)', () => {
  const shelf: CalibrationObject = {
    id: 'o1',
    name: 'Repisa',
    role: 'plataforma',
    shape: 'rect',
    points: [
      { x: 0.2, y: 0.5 },
      { x: 0.4, y: 0.5 },
      { x: 0.4, y: 0.55 },
      { x: 0.2, y: 0.55 },
    ],
  };

  it('valida los objetos: papel conocido, ids sin repetir, el rectángulo con 4 puntos', () => {
    expect(isValidObjects([shelf])).toBe(true);
    expect(isValidObjects([shelf, shelf])).toBe(false);
    expect(isValidObjects([{ ...shelf, role: 'volar' }])).toBe(false);
    expect(isValidObjects([{ ...shelf, points: shelf.points.slice(0, 3) }])).toBe(false);
    expect(isValidObjects([{ ...shelf, shape: 'libre', points: shelf.points.slice(0, 3) }])).toBe(true);
  });

  it('montajes: crear (vacío o copia), elegir, renombrar y borrar; cada uno con lo suyo', () => {
    const dir = mkdtempSync(join('.tmp', 'lugares-'));
    const s = new CalibrationStore(dir, 'Bar Montajes');
    s.setCorners(tilted);
    expect(s.setObjects([shelf])).toBe(true);
    expect(s.montaje({ action: 'new', name: 'Tarima del viernes' })).toBe(true);
    expect(s.get()).toMatchObject({ montaje: 'm2', corners: null, objects: [] });
    expect(s.montaje({ action: 'new', copy: true })).toBe(true); // copia del activo (vacío)
    expect(s.montaje({ action: 'select', id: 'm1' })).toBe(true);
    expect(s.get()).toMatchObject({ corners: tilted, objects: [shelf] });
    expect(s.montaje({ action: 'rename', id: 'm1', name: '  Pared del fondo ' })).toBe(true);
    expect(s.montaje({ action: 'delete', id: 'm3' })).toBe(true);
    const again = new CalibrationStore(dir, 'Bar Montajes');
    expect(again.get().montajes).toEqual([
      { id: 'm1', name: 'Pared del fondo' },
      { id: 'm2', name: 'Tarima del viernes' },
    ]);
    expect(again.get()).toMatchObject({ montaje: 'm1', corners: tilted, objects: [shelf] });
    // No se borra el último.
    again.montaje({ action: 'delete', id: 'm2' });
    expect(again.montaje({ action: 'delete', id: 'm1' })).toBe(false);
  });

  it('el layout reemplaza todo de una vez; si algo no es válido no cambia nada', () => {
    const s = new CalibrationStore(null);
    expect(s.setLayout({ corners: tilted, faces: [], masks: [], objects: [shelf] })).toBe(true);
    expect(s.setLayout({ corners: null, faces: [], masks: [], objects: [{ ...shelf, role: 'x' }] })).toBe(false);
    expect(s.get()).toMatchObject({ corners: tilted, objects: [shelf] });
  });

  it('el archivo de antes de los montajes pasa al "Montaje 1" sin perder nada', () => {
    const dir = mkdtempSync(join('.tmp', 'lugares-'));
    const door = [
      { x: 0.7, y: 0.2 },
      { x: 0.8, y: 0.2 },
      { x: 0.8, y: 0.9 },
    ];
    writeFileSync(join(dir, 'viejo.json'), JSON.stringify({ venue: 'Viejo', corners: tilted, effects: false, masks: [door], faces: [] }));
    const s = new CalibrationStore(dir, 'Viejo');
    expect(s.get()).toMatchObject({ corners: tilted, masks: [door], effects: false, montaje: 'm1', montajes: [{ id: 'm1', name: 'Montaje 1' }] });
  });

  it('malla curva (3c): se guarda con el montaje, se vuelve a leer y "volver a cero" la quita', () => {
    const dir = mkdtempSync(join('.tmp', 'lugares-'));
    const mesh = flatMesh();
    mesh[27] = { x: 0.47, y: 0.4 };
    const s = new CalibrationStore(dir, 'Globo');
    expect(s.get().mesh).toBeNull();
    const base = { corners: tilted, faces: [], masks: [], objects: [] };
    expect(s.setLayout({ ...base, mesh })).toBe(true);
    expect(s.get().mesh?.[27]).toEqual(mesh[27]);
    // Sin "mesh" (cliente viejo) no se toca; una malla fuera de límite no se acepta.
    expect(s.setLayout(base)).toBe(true);
    expect(s.get().mesh?.[27]).toEqual(mesh[27]);
    const far = flatMesh();
    far[0] = { x: 0.5, y: 0.5 };
    expect(s.setLayout({ ...base, mesh: far })).toBe(false);
    expect(new CalibrationStore(dir, 'Globo').get().mesh?.[27]).toEqual(mesh[27]);
    // Una malla plana se guarda (para seguir editándola) pero no curva nada.
    expect(s.setLayout({ ...base, mesh: flatMesh() })).toBe(true);
    expect(isFlatMesh(s.get().mesh)).toBe(true);
    expect(s.setLayout({ ...base, mesh: null })).toBe(true);
    expect(s.get().mesh).toBeNull();
    expect(s.setLayout({ ...base, mesh })).toBe(true);
    s.reset();
    expect(s.get().mesh).toBeNull();
  });
});


describe('mapa del espacio en el montaje (3d, D-033)', () => {
  const shelf: CalibrationObject = { id: 'r1', name: 'Repisa', role: 'plataforma', shape: 'rect', points: [{ x: 0.2, y: 0.3 }, { x: 0.4, y: 0.3 }, { x: 0.4, y: 0.32 }, { x: 0.2, y: 0.32 }] };

  it('guarda la clase de los objetos, la orientación de las caras y las medidas, y las relee', () => {
    const dir = mkdtempSync(join('.tmp', 'lugares-mapa-'));
    const a = new CalibrationStore(dir, 'bar');
    expect(
      a.setLayout({
        corners: tilted,
        faces: [{ name: 'Barra', corners: [{ x: 0.1, y: 0.7 }, { x: 0.6, y: 0.7 }, { x: 0.6, y: 0.9 }, { x: 0.1, y: 0.9 }], orientacion: 'horizontal' }],
        masks: [],
        objects: [{ ...shelf, clase: 'repisa' }],
        escala: { anchoCm: 420, altoCm: 260, fuente: 'medida' },
      }),
    ).toBe(true);
    const b = new CalibrationStore(dir, 'bar');
    expect(b.get().escala).toEqual({ anchoCm: 420, altoCm: 260, fuente: 'medida' });
    expect(b.get().objects[0]!.clase).toBe('repisa');
    expect(b.get().faces[0]!.orientacion).toBe('horizontal');
    const map = b.spaceMap();
    expect(map.superficies[1]).toMatchObject({ nombre: 'Barra', orientacion: 'horizontal' });
    expect(map.objetos[0]).toMatchObject({ clase: 'repisa', superficie: 'pared' });
  });

  it('un archivo viejo, sin nada del mapa, carga igual y da un mapa', () => {
    const dir = mkdtempSync(join('.tmp', 'lugares-mapa-'));
    writeFileSync(join(dir, 'viejo.json'), JSON.stringify({ venue: 'viejo', effects: true, active: 'm1', montajes: [{ id: 'm1', name: 'Pared', corners: tilted, faces: [], masks: [], objects: [{ ...shelf, name: 'Cuadro grande' }] }] }));
    const s = new CalibrationStore(dir, 'viejo');
    expect(s.get().corners).toEqual(tilted);
    expect(s.get().escala).toBeNull();
    expect(s.spaceMap().objetos[0]!.clase).toBe('cuadro');
  });

  it('rechaza clases, orientaciones o medidas raras sin cambiar nada', () => {
    const s = new CalibrationStore(null);
    expect(s.setObjects([{ ...shelf, clase: 'dragon' }])).toBe(false);
    expect(s.setFaces([{ name: 'Tapa', corners: tilted, orientacion: 'diagonal' }])).toBe(false);
    expect(s.setScale({ anchoCm: 3, altoCm: 200, fuente: 'medida' })).toBe(false);
    expect(s.setLayout({ corners: null, faces: [], masks: [], objects: [], escala: { anchoCm: 'mucho' } })).toBe(false);
    expect(s.get().objects).toEqual([]);
    expect(s.setScale({ anchoCm: 300, altoCm: 200, fuente: 'a4' })).toBe(true);
    expect(s.get().escala).toEqual({ anchoCm: 300, altoCm: 200, fuente: 'a4' });
    expect(s.setScale(null)).toBe(true);
    expect(s.get().escala).toBeNull();
  });
});

describe('objetos 3D en el montaje (Etapa 7, D-048)', () => {
  const P = [1, 0, 0, 0.5, 0, 1, 0, 0.5, 0, 0, 0.01, 1];
  const caja = { name: 'Caja', w: 60, h: 40, d: 30, P };

  it('valida nombre, medidas y matriz', () => {
    expect(isValidSolids([caja])).toBe(true);
    expect(isValidSolids([caja, { ...caja }])).toBe(false); // nombre repetido
    expect(isValidSolids([{ ...caja, w: 0 }])).toBe(false);
    expect(isValidSolids([{ ...caja, P: P.slice(1) }])).toBe(false);
    expect(isValidSolids([{ ...caja, P: P.map(() => 0) }])).toBe(false);
    expect(isValidSolids([{ ...caja, P: [...P.slice(1), Number.NaN] }])).toBe(false);
    expect(isValidSolids([1, 2, 3, 4].map((k) => ({ ...caja, name: `Caja ${k}` })))).toBe(false); // más de 3
  });

  it('forma propia (D-087): envolvente de hasta 64 puntos y hasta 6 normales, y se guardan', () => {
    const casita = { ...caja, hull: [0, 0, 0, 60, 0, 0, 30, 40, -30], normales: [0, 0, 1, 0.6, 0.8, 0] };
    expect(isValidSolids([casita])).toBe(true);
    expect(isValidSolids([{ ...casita, hull: [0, 0] }])).toBe(false); // no son puntos de 3
    expect(isValidSolids([{ ...casita, hull: new Array(65 * 3).fill(1) }])).toBe(false); // más de 64
    expect(isValidSolids([{ ...casita, hull: [0, 0, 'x'] }])).toBe(false);
    expect(isValidSolids([{ ...casita, normales: [0, 0, 2] }])).toBe(false);
    expect(isValidSolids([{ ...casita, normales: new Array(21).fill(0) }])).toBe(false); // más de 6 caras
    const dir = mkdtempSync(join('.tmp', 'lugares-'));
    const s = new CalibrationStore(dir, 'bar');
    expect(s.setLayout({ corners: null, faces: [], masks: [], objects: [], solids: [casita] })).toBe(true);
    expect(new CalibrationStore(dir, 'bar').get().solids).toEqual([casita]);
  });

  it('se guardan con el montaje, sobreviven a reinicios y se borran al reiniciar la pared', () => {
    const dir = mkdtempSync(join('.tmp', 'lugares-'));
    const s = new CalibrationStore(dir, 'bar');
    const base = { corners: null, faces: [], masks: [], objects: [] };
    expect(s.setLayout({ ...base, solids: [caja] })).toBe(true);
    expect(new CalibrationStore(dir, 'bar').get().solids).toEqual([caja]);
    expect(s.setLayout(base)).toBe(true); // sin `solids`: quedan como estaban
    expect(s.get().solids).toHaveLength(1);
    expect(s.setLayout({ ...base, solids: [{ ...caja, d: -1 }] })).toBe(false);
    s.reset();
    expect(s.get().solids).toEqual([]);
  });
});

describe('mapping desde el celular (D-053)', () => {
  const base = { corners: tilted, faces: [], masks: [], objects: [] };
  const q: NormQuad = [
    { x: 0.3, y: 0.3 },
    { x: 0.5, y: 0.3 },
    { x: 0.5, y: 0.6 },
    { x: 0.3, y: 0.6 },
  ];

  it('las capas guardan su forma y su contenido; lo de siempre no se escribe', () => {
    const s = new CalibrationStore(null);
    const faces = [
      { name: 'Globo', corners: q, forma: 'circulo', contenido: 'visuales' },
      { name: 'Logo', corners: q, forma: 'libre', contorno: [{ x: 0, y: 0 }, { x: 1, y: 0.2 }, { x: 0.5, y: 1 }], contenido: 'arte', arte: 'a1' },
      { name: 'Caja', corners: q, forma: 'rect', contenido: 'auto' },
    ];
    expect(s.setLayout({ ...base, faces })).toBe(true);
    const got = s.get().faces;
    expect(got[0]).toEqual({ name: 'Globo', corners: q, forma: 'circulo', contenido: 'visuales' });
    expect(got[1]!.contorno!.length).toBe(3);
    expect(got[1]!.arte).toBe('a1');
    expect(got[2]).toEqual({ name: 'Caja', corners: q });
  });

  it('rechaza formas raras, libre sin contorno o un arte sin contenido de arte', () => {
    const s = new CalibrationStore(null);
    expect(s.setLayout({ ...base, faces: [{ name: 'X', corners: q, forma: 'estrella' }] })).toBe(false);
    expect(s.setLayout({ ...base, faces: [{ name: 'X', corners: q, forma: 'libre' }] })).toBe(false);
    expect(s.setLayout({ ...base, faces: [{ name: 'X', corners: q, arte: 'a1' }] })).toBe(false);
    expect(s.setLayout({ ...base, faces: [{ name: 'X', corners: q, contenido: 'fuego' }] })).toBe(false);
    expect(s.get().corners).toBeNull();
  });

  it('los recortes con forma se guardan con el montaje y sobreviven a reinicios', () => {
    const dir = mkdtempSync(join('.tmp', 'lugares-'));
    const s = new CalibrationStore(dir);
    const cuts = [{ forma: 'rombo', corners: q }];
    expect(isValidCuts(cuts)).toBe(true);
    expect(isValidCuts([{ forma: 'rombo', corners: q.slice(0, 3) }])).toBe(false);
    expect(s.setLayout({ ...base, cuts })).toBe(true);
    expect(new CalibrationStore(dir).get().cuts).toEqual(cuts);
    // Sin `cuts` (cliente viejo): quedan como estaban.
    expect(s.setLayout(base)).toBe(true);
    expect(s.get().cuts).toEqual(cuts);
  });

  it('la vista previa se limpia igual que lo que se guarda, sin guardar nada', () => {
    const s = new CalibrationStore(null);
    expect(cleanLayout({ ...base, faces: [{ name: 'X', corners: q, forma: 'triangulo' }] })?.faces[0]?.forma).toBe('triangulo');
    expect(cleanLayout({ ...base, corners: [tilted[0], tilted[2], tilted[1], tilted[3]] })).toBeNull();
    expect(s.get().corners).toBeNull();
  });

  it('guías y capa elegida; la forma de la ventana de la pantalla', () => {
    const s = new CalibrationStore(null);
    expect(s.setMapping(true, { kind: 'capa', index: 1 })).toBe(true);
    expect(s.get()).toMatchObject({ mapping: true, mapSel: { kind: 'capa', index: 1 } });
    expect(s.setMapping(true, { kind: 'otra', index: 0 })).toBe(false);
    s.setMapping(false, { kind: 'capa', index: 1 });
    expect(s.get()).toMatchObject({ mapping: false, mapSel: null });
    expect(s.setViewport({ w: 1024, h: 768 })).toBe(true);
    expect(s.get().aspecto).toBeCloseTo(4 / 3, 3);
    expect(s.setViewport({ w: 1024, h: 768 })).toBe(false);
    expect(s.setViewport({ w: 0, h: 768 })).toBe(false);
  });
});

describe('lugar en la nube (modo en línea): exportar e importar', () => {
  it('lo exportado se importa igual en otro equipo, y se guarda en su archivo', () => {
    const a = new CalibrationStore(null, 'Bar Uno');
    a.setCorners(tilted);
    a.montaje({ action: 'new', name: 'Tarima' });
    a.setCorners([...tilted].reverse() as unknown as NormQuad);
    const { venue, data } = a.exportVenue();
    expect(venue).toBe('Bar Uno');
    expect(data.montajes).toHaveLength(2);
    const dir = mkdtempSync(join('.tmp', 'lugares-'));
    const b = new CalibrationStore(dir, 'Bar Uno');
    expect(b.importVenue(JSON.parse(JSON.stringify(data)))).toBe(true);
    expect(b.get().montajes).toEqual(a.get().montajes);
    expect(b.get().corners).toEqual(a.get().corners);
    expect(new CalibrationStore(dir, 'Bar Uno').get().montajes).toHaveLength(2);
  });

  it('lo que no sirve no toca nada; lo inválido dentro de un montaje queda vacío', () => {
    const s = new CalibrationStore(null);
    s.setCorners(tilted);
    for (const bad of [null, 'hola', [], {}, { montajes: [] }, { montajes: [5] }, { montajes: 'x' }]) expect(s.importVenue(bad)).toBe(false);
    expect(s.get().corners).toEqual(tilted);
    expect(s.importVenue({ montajes: [{ id: 'm1', name: 'Raro', corners: 'no', faces: [{ malo: true }] }] })).toBe(true);
    expect(s.get().corners).toBeNull();
    expect(s.get().faces).toEqual([]);
  });
});
