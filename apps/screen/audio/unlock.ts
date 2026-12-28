// Prender el sonido en un celular. El navegador solo deja cuando el dedo se LEVANTA (o con el clic), no al apoyarlo,
// y el iPhone además lo corta al bloquear la pantalla, con una llamada o al cambiar de aplicación.

/** Los momentos en que un navegador deja prender el sonido. `pointerdown` alcanza con mouse; con el dedo, no. */
const GESTURES = ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'] as const;

/** Llama a `wake` en cada gesto que sirve, aunque un botón se quede con el evento. */
export function onGesture(wake: () => void, target: EventTarget = window): void {
  for (const g of GESTURES) target.addEventListener(g, wake, { capture: true, passive: true });
}

/** En el iPhone el sonido de una página sigue el interruptor de silencio, salvo que diga que es para escuchar. */
export function asMedia(nav: Navigator = navigator): void {
  const session = (nav as unknown as { audioSession?: { type: string } }).audioSession;
  if (session) try { session.type = 'playback'; } catch { /* este navegador no deja */ }
}

/** Si el sonido está detenido, lo sigue. En el iPhone el corte se llama "interrupted" y no "suspended". */
export function revive(ctx: Pick<AudioContext, 'state' | 'resume'> | null): void {
  if (ctx && ctx.state !== 'running' && ctx.state !== 'closed') void ctx.resume().catch(() => undefined);
}
