// Versión web (Etapa 6, opción A): Socket.IO dentro de la misma página. El servidor de RASTER
// corre en el navegador y la pantalla le habla por aquí, con la misma forma que Socket.IO
// (on, emit con respuesta, timeout, salas, to().emit). Los mensajes se entregan en una tarea
// aparte y copiados, como si hubieran viajado por la red: nadie comparte objetos con nadie.

type Handler = (...args: unknown[]) => void;

const copy = <T>(v: T): T => (v === undefined || typeof v === 'function' ? v : structuredClone(v));
const later = (fn: () => void) => queueMicrotask(fn);

class Emitter {
  protected handlers = new Map<string, Set<Handler>>();
  on(ev: string, fn: Handler): this {
    let set = this.handlers.get(ev);
    if (!set) this.handlers.set(ev, (set = new Set()));
    set.add(fn);
    return this;
  }
  once(ev: string, fn: Handler): this {
    const wrap: Handler = (...a) => {
      this.off(ev, wrap);
      fn(...a);
    };
    return this.on(ev, wrap);
  }
  off(ev?: string, fn?: Handler): this {
    if (!ev) this.handlers.clear();
    else if (!fn) this.handlers.delete(ev);
    else this.handlers.get(ev)?.delete(fn);
    return this;
  }
  removeAllListeners(ev?: string): this {
    return this.off(ev);
  }
  /** Llama a los que escuchan (sin copiar: quien llama ya copió). */
  protected fire(ev: string, args: unknown[]): void {
    for (const fn of [...(this.handlers.get(ev) ?? [])]) {
      try {
        fn(...args);
      } catch (err) {
        console.error(`RASTER web: error al atender "${ev}"`, err);
      }
    }
  }
}

/** Separa la respuesta (último argumento si es función) y copia lo demás. */
function split(args: unknown[]): { data: unknown[]; ack: Handler | null } {
  const last = args[args.length - 1];
  const ack = typeof last === 'function' ? (last as Handler) : null;
  return { data: (ack ? args.slice(0, -1) : args).map(copy), ack };
}

/** La respuesta viaja de vuelta igual: copiada y en otra tarea. */
const wrapAck = (ack: Handler | null): Handler | undefined => (ack ? (...r: unknown[]) => later(() => ack(...r.map(copy))) : undefined);

let nextId = 1;

/** Lado del servidor de una conexión (lo que recibe `io.on('connection')`). */
export class ServerSocket extends Emitter {
  readonly id = `web-${nextId++}`;
  data: Record<string, unknown> = {};
  /** Como el de socket.io. En la web la pantalla y el servidor son la misma página: es la de este
   * equipo (D-083). Sin esto el servidor fallaba al saludar y la pantalla quedaba "Conectando". */
  readonly handshake = { address: '127.0.0.1', headers: {} as Record<string, string | undefined> };
  readonly rooms = new Set<string>([this.id]);
  connected = true;
  client!: ClientSocket;
  constructor(private readonly server: MemServer) {
    super();
  }
  join(room: string | string[]): void {
    for (const r of Array.isArray(room) ? room : [room]) {
      this.rooms.add(r);
      this.server.addToRoom(r, this);
    }
  }
  leave(room: string): void {
    this.rooms.delete(room);
    this.server.removeFromRoom(room, this);
  }
  /** Al cliente. */
  emit(ev: string, ...args: unknown[]): boolean {
    if (!this.connected) return false;
    const { data, ack } = split(args);
    later(() => this.client.receive(ev, [...data, ...(ack ? [wrapAck(ack)] : [])]));
    return true;
  }
  to(room: string) {
    return { emit: (ev: string, ...args: unknown[]) => this.server.toExcept(room, this).emit(ev, ...args) };
  }
  disconnect(): this {
    this.client.disconnect();
    return this;
  }
  /** Del cliente. */
  receive(ev: string, args: unknown[]): void {
    this.fire(ev, args);
  }
  close(reason: string): void {
    if (!this.connected) return;
    this.connected = false;
    for (const r of [...this.rooms]) this.server.removeFromRoom(r, this);
    this.server.forget(this);
    this.fire('disconnect', [reason]);
  }
}

class Broadcast {
  constructor(private readonly targets: () => ServerSocket[]) {}
  emit(ev: string, ...args: unknown[]): boolean {
    for (const s of this.targets()) s.emit(ev, ...args);
    return true;
  }
  to(_room: string): Broadcast {
    return this; // no se usa encadenado en RASTER
  }
}

/** El `Server` de Socket.IO, dentro de la página. Uno solo. */
export class MemServer extends Emitter {
  readonly sockets: { sockets: Map<string, ServerSocket>; adapter: { rooms: Map<string, Set<string>> } } = {
    sockets: new Map(),
    adapter: { rooms: new Map() },
  };
  readonly engine = {
    get clientsCount(): number {
      return server?.sockets.sockets.size ?? 0;
    },
  };
  addToRoom(room: string, s: ServerSocket): void {
    let set = this.sockets.adapter.rooms.get(room);
    if (!set) this.sockets.adapter.rooms.set(room, (set = new Set()));
    set.add(s.id);
  }
  removeFromRoom(room: string, s: ServerSocket): void {
    const set = this.sockets.adapter.rooms.get(room);
    set?.delete(s.id);
    if (set && !set.size) this.sockets.adapter.rooms.delete(room);
  }
  forget(s: ServerSocket): void {
    this.sockets.sockets.delete(s.id);
  }
  private inRoom(room: string): ServerSocket[] {
    return [...(this.sockets.adapter.rooms.get(room) ?? [])].map((id) => this.sockets.sockets.get(id)).filter((s): s is ServerSocket => !!s);
  }
  to(room: string): Broadcast {
    return new Broadcast(() => this.inRoom(room));
  }
  in(room: string): Broadcast {
    return this.to(room);
  }
  toExcept(room: string, except: ServerSocket): Broadcast {
    return new Broadcast(() => this.inRoom(room).filter((s) => s !== except));
  }
  emit(ev: string, ...args: unknown[]): boolean {
    for (const s of this.sockets.sockets.values()) s.emit(ev, ...args);
    return true;
  }
  close(): void {
    for (const s of [...this.sockets.sockets.values()]) s.close('server shutting down');
  }
  /** Una conexión nueva desde la pantalla (o un jugador de teclado o mando). */
  connect(client: ClientSocket): ServerSocket {
    const s = new ServerSocket(this);
    s.client = client;
    this.sockets.sockets.set(s.id, s);
    this.fire('connection', [s]);
    return s;
  }
}

let server: MemServer | null = null;
/** El servidor de la página (lo crea `new Server()` del servidor de RASTER). */
export function memServer(): MemServer {
  return (server ??= new MemServer());
}

/** Lado de la pantalla: el `Socket` de socket.io-client. */
export class ClientSocket extends Emitter {
  id: string | undefined;
  connected = false;
  private peer: ServerSocket | null = null;
  /** `socket.io` (el administrador): RASTER solo escucha eventos de reconexión, que aquí no hay. */
  readonly io = new Emitter();
  constructor() {
    super();
    later(() => this.connect());
  }
  connect(): this {
    if (this.connected) return this;
    const peer = memServer().connect(this);
    this.peer = peer;
    this.id = peer.id;
    this.connected = true;
    this.fire('connect', []);
    return this;
  }
  emit(ev: string, ...args: unknown[]): this {
    const peer = this.peer;
    if (!peer || !this.connected) return this;
    const { data, ack } = split(args);
    later(() => peer.receive(ev, [...data, ...(ack ? [wrapAck(ack)] : [])]));
    return this;
  }
  /** `socket.timeout(ms).emit(ev, ...args, (err, res) => …)`. */
  timeout(ms: number) {
    return {
      emit: (ev: string, ...args: unknown[]) => {
        const last = args[args.length - 1];
        if (typeof last !== 'function') return this.emit(ev, ...args);
        const cb = last as Handler;
        let done = false;
        const timer = setTimeout(() => {
          if (done) return;
          done = true;
          cb(new Error('operation has timed out'));
        }, ms);
        return this.emit(ev, ...args.slice(0, -1), (...res: unknown[]) => {
          if (done) return;
          done = true;
          clearTimeout(timer);
          cb(null, ...res);
        });
      },
    };
  }
  get volatile(): this {
    return this;
  }
  receive(ev: string, args: unknown[]): void {
    if (this.connected) this.fire(ev, args);
  }
  disconnect(): this {
    if (!this.connected) return this;
    this.connected = false;
    const peer = this.peer;
    this.peer = null;
    later(() => peer?.close('client namespace disconnect'));
    this.fire('disconnect', ['io client disconnect']);
    return this;
  }
  close(): this {
    return this.disconnect();
  }
}
