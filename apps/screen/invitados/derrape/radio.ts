// DAKART: la radio del carro (D-150). Seis canciones hechas para el juego, que suenan de fondo mientras se maneja y siguen
// donde iban en la carrera siguiente. Los archivos están junto al juego: funciona sin internet y no demora la carga,
// porque cada canción se abre apenas le toca.

export interface Song { file: string; name: string; style: string; /** Las que se hicieron para repetirse duran la mitad: suenan dos veces. */ times: number }
export const SONGS: readonly Song[] = [
  { file: 'radio-kilometro.mp3', name: 'Kilómetro cero', style: 'Pop de carretera', times: 2 },
  { file: 'radio-humo.mp3', name: 'Piedra y humo', style: 'Metal', times: 2 },
  { file: 'radio-medianoche.mp3', name: 'Orquesta de medianoche', style: 'Jazz', times: 1 },
  { file: 'radio-trocha.mp3', name: 'Trocha caliente', style: 'Cumbia', times: 1 },
  { file: 'radio-neon.mp3', name: 'Neón mojado', style: 'Funk', times: 1 },
  { file: 'radio-costa.mp3', name: 'Costa a fondo', style: 'Surf', times: 1 },
];
/** Lo que hace el botón: la siguiente canción, después de la última el silencio, y otra vez la primera. */
export const turn = (at: number, on: boolean): { at: number; on: boolean } => (!on ? { at: 0, on: true } : at + 1 < SONGS.length ? { at: at + 1, on } : { at, on: false });

/** Lo que se usa del reproductor de la página. */
export type Player = Pick<HTMLAudioElement, 'src' | 'paused' | 'currentTime' | 'play' | 'pause' | 'onended' | 'onerror'>;

export class Radio {
  private player: Player | null = null;
  private left = 0;
  private bad = 0;
  private still = 0;
  private level = -1;
  /** `plug`: crea el reproductor y lo conecta a `gain`. `news`: empezó otra canción. */
  constructor(private readonly gain: Pick<GainNode, 'gain'>, private readonly plug: () => Player, public at: number, private readonly news: (s: Song) => void) {}
  /** Ninguna canción se pudo abrir: el juego sigue con su música de siempre. */
  get dead(): boolean { return this.bad >= SONGS.length; }
  /** En cada cuadro: qué tan fuerte (0 apagada). Devuelve si la radio es la que está sonando. */
  step(volume: number, now: number, dt: number): boolean {
    const on = volume > 0 && !this.dead;
    if (volume !== this.level) { this.level = volume; this.gain.gain.setTargetAtTime(volume, now, on ? 0.25 : 0.1); }
    if (on) {
      this.still = 0;
      if (!this.player) this.put(this.at); else if (this.player.paused && this.left > 0) this.go();
    } else if (this.player && !this.player.paused && (this.still += dt) > 0.5) this.player.pause();
    return on;
  }
  /** Calla ya mismo, sin esperar al siguiente cuadro: la página quedó escondida. */
  hush(): void { this.player?.pause(); }
  /** Pone una canción desde el principio. */
  put(at: number): void {
    const p = (this.player ??= this.wire());
    this.at = at;
    this.left = SONGS[at]!.times;
    p.src = SONGS[at]!.file;
    this.go();
    this.news(SONGS[at]!);
  }
  private go(): void { this.player!.play().catch(() => { /* la página aún no deja sonar, o ya se pidió otra: se vuelve a intentar */ }); }
  private wire(): Player {
    const p = this.plug(), next = (): void => this.put((this.at + 1) % SONGS.length);
    p.onended = () => { this.bad = 0; if (--this.left > 0) { p.currentTime = 0; this.go(); } else next(); };
    p.onerror = () => { this.left = 0; if (++this.bad < SONGS.length) next(); };
    return p;
  }
}
