// Corre junto al juego, aislado de su página. Toma su imagen y su sonido, les suma el micrófono y manda el video ya comprimido.
const { ipcRenderer } = require('electron'); // eslint-disable-line @typescript-eslint/no-require-imports

let shot = null, mic = null, voiceOn = false, run = null, gameTop = 0, voiceTop = 0;
/** Lo que dijo el micrófono y falta mezclar: un canal, 48 kHz. */
let voice = [];

/** Pide la imagen y el sonido del juego una sola vez; quedan listos para empezar y volver a empezar. */
async function open() {
  if (shot?.getVideoTracks()[0]?.readyState === 'live') return;
  const plain = { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 2, sampleRate: 48000 };
  // El tope va en 30. Al tamaño de la ventana y no más: si se pide más grande, la página entera se dibuja ampliada y cuesta un tercio de los cuadros.
  shot = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 30, width: { ideal: innerWidth }, height: { ideal: innerHeight } }, audio: plain });
}
/** El micrófono solo se abre cuando se prende por primera vez. */
async function setMic(on) {
  if (on && !mic) {
    mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1, sampleRate: 48000 } });
    void each(mic.getAudioTracks()[0], { off: false }, (d) => {
      const v = new Float32Array(d.numberOfFrames);
      d.copyTo(v, { planeIndex: 0, format: 'f32-planar' });
      d.close();
      for (const x of v) voiceTop = Math.max(voiceTop, voiceOn ? Math.abs(x) : 0);
      voice.push(v);
      // Más de un quinto de segundo guardado es voz atrasada: se bota.
      while (voice.length > 20) voice.shift();
    }).catch(() => { mic = null; });
  }
  if (on) voice = [];
  voiceOn = on;
}
const KEY = 2000;
/** Lee una pista hasta que la tanda termina. */
async function each(track, r, f) {
  const from = new window.MediaStreamTrackProcessor({ track, ...(track.kind === 'audio' ? { maxBufferSize: 50 } : {}) }).readable.getReader();
  for (;;) {
    const { value, done } = await from.read();
    if (done) return;
    if (r.off) { value.close(); void from.cancel(); return; }
    f(value);
  }
}
/** Empieza a comprimir. `n` numera la tanda: lo que llegue tarde de una anterior se bota. */
async function go(n, bits, width, height) {
  await halt();
  await open();
  if (!shot.getAudioTracks().length) throw new Error('el juego no entregó su sonido');
  const start = performance.now(), r = run = { n, off: false }, now = () => performance.now() - start;
  const bad = (e) => { if (!r.off) ipcRenderer.send('falla', n, String(e?.message ?? e)); };
  const give = (what) => (chunk, meta) => {
    const d = meta?.decoderConfig?.description, data = new Uint8Array(chunk.byteLength);
    if (d) ipcRenderer.send('pedazo', n, `${what}-guia`, 0, new Uint8Array(d instanceof ArrayBuffer ? d : d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength)), true);
    chunk.copyTo(data);
    ipcRenderer.send('pedazo', n, what, chunk.timestamp / 1000, data, chunk.type === 'key');
  };
  // La tarjeta amplía hasta el tamaño del video y comprime en el mismo paso.
  r.video = new VideoEncoder({ output: give('imagen'), error: bad });
  r.video.configure({ codec: 'avc1.640028', width, height, bitrate: bits, bitrateMode: 'constant', framerate: 30, hardwareAcceleration: 'prefer-hardware', latencyMode: 'realtime', avc: { format: 'avc' } });
  r.audio = new AudioEncoder({ output: give('sonido'), error: bad });
  r.audio.configure({ codec: 'mp4a.40.2', sampleRate: 48000, numberOfChannels: 2, bitrate: 160_000 });
  let key = -KEY, last = null, seen = -KEY;
  const put = (frame) => {
    const t = now();
    if (r.video.state !== 'configured' || r.video.encodeQueueSize > 3 || t - seen < 22) return;
    const f = new VideoFrame(frame, { timestamp: Math.round(t * 1000) }), first = t - key >= KEY;
    if (first) key = t;
    seen = t;
    r.video.encode(f, { keyFrame: first });
    f.close();
  };
  const [track] = shot.getVideoTracks();
  void each(track.clone(), r, (f) => { put(f); last?.close(); last = f; }).catch(bad);
  // Si nada se mueve no llegan cuadros: se repite el último, que YouTube no puede quedarse sin video.
  r.still = setInterval(() => { if (last && now() - seen > 120) put(last); }, 100);
  r.end = () => { last?.close(); last = null; };
  // El sonido lleva su propia cuenta, sin huecos; solo si se corre de la hora real se vuelve a poner en su sitio.
  let at = null;
  void each(shot.getAudioTracks()[0].clone(), r, (d) => {
    const long = (d.numberOfFrames / d.sampleRate) * 1000, due = now() - long;
    if (at === null || Math.abs(due - at) > 120) at = Math.max(at ?? 0, due, 0);
    if (r.audio.state === 'configured') {
      const planes = new Float32Array(d.numberOfFrames * 2);
      for (let c = 0; c < 2; c++) d.copyTo(planes.subarray(c * d.numberOfFrames, (c + 1) * d.numberOfFrames), { planeIndex: Math.min(c, d.numberOfChannels - 1), format: 'f32-planar' });
      if (voiceOn && voice.length) {
        const v = voice.shift(), n = d.numberOfFrames;
        for (let i = 0; i < Math.min(n, v.length); i++) { planes[i] += v[i]; planes[n + i] += v[i]; }
      }
      for (let i = 0; i < planes.length; i++) { const x = planes[i]; if (x > 1) planes[i] = 1; else if (x < -1) planes[i] = -1; if (x > gameTop) gameTop = x; }
      const copy = new AudioData({ format: 'f32-planar', sampleRate: d.sampleRate, numberOfFrames: d.numberOfFrames, numberOfChannels: 2, timestamp: Math.round(at * 1000), data: planes });
      r.audio.encode(copy);
      copy.close();
    }
    at += long;
    d.close();
  }).catch(bad);
}
async function halt() {
  const r = run;
  if (!r) return;
  run = null;
  r.off = true;
  clearInterval(r.still);
  for (const e of [r.video, r.audio]) if (e?.state === 'configured') { await e.flush().catch(() => { /* se cerró solo */ }); e.close(); }
  r.end?.();
  ipcRenderer.send('fin', r.n);
}
setInterval(() => { ipcRenderer.send('niveles', gameTop, voiceTop); gameTop = voiceTop = 0; }, 200);
// El programa las llama desde afuera, en este mismo mundo aislado.
globalThis.directo = { go, halt, setMic };
