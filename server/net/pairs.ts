import { randomBytes } from 'node:crypto';

/** Una pantalla de otra red que pide entrar a una sala (D-085). */
export interface Knock {
  /** Id de su conexión. */
  id: string;
  room: string;
  /** Desde dónde llama (IP), para que el anfitrión la reconozca. */
  from: string;
}

const MAX_KNOCKS = 8;
const MAX_TOKENS_PER_ROOM = 8;

/**
 * Emparejar pantallas remotas (D-085). Una pantalla que no es la de este equipo y quiere entrar
 * a una sala de este equipo espera hasta que el anfitrión la acepte. Aceptada, recibe una ficha
 * para volver a entrar sola si se corta la conexión, mientras el servidor siga prendido.
 */
export class ScreenPairs {
  private readonly tokens = new Map<string, string>(); // ficha -> sala
  private readonly knocks = new Map<string, Knock>(); // id -> pedido
  /** Salas abiertas por la pantalla de este equipo: las únicas que piden permiso. */
  private readonly hosted = new Set<string>();

  host(room: string): void {
    this.hosted.add(room);
  }

  /** ¿Hace falta que el anfitrión la acepte? */
  needsApproval(room: string, local: boolean, token: unknown): boolean {
    if (local || !this.hosted.has(room)) return false;
    return !(typeof token === 'string' && this.tokens.get(token) === room);
  }

  /** Anota el pedido; false si ya hay demasiados (alguien insistiendo). */
  ask(knock: Knock): boolean {
    if (!this.knocks.has(knock.id) && this.knocks.size >= MAX_KNOCKS) return false;
    this.knocks.set(knock.id, knock);
    return true;
  }

  get(id: unknown): Knock | undefined {
    return typeof id === 'string' ? this.knocks.get(id) : undefined;
  }

  /** Responde un pedido. Aceptado, devuelve la ficha nueva. */
  answer(id: string, ok: boolean): string | null {
    const knock = this.knocks.get(id);
    if (!knock) return null;
    this.knocks.delete(id);
    if (!ok) return null;
    const mine = [...this.tokens].filter(([, room]) => room === knock.room);
    if (mine.length >= MAX_TOKENS_PER_ROOM) this.tokens.delete(mine[0]![0]);
    const token = randomBytes(16).toString('hex');
    this.tokens.set(token, knock.room);
    return token;
  }

  /** Se fue sin respuesta: devuelve su pedido, si tenía. */
  drop(id: string): Knock | undefined {
    const knock = this.knocks.get(id);
    this.knocks.delete(id);
    return knock;
  }

  list(room?: string): Knock[] {
    return [...this.knocks.values()].filter((k) => !room || k.room === room);
  }
}
