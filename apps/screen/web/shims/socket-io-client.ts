// `socket.io-client` en la versión web: cada `io()` es una conexión nueva al servidor de la página.
import { ClientSocket } from '../bus.ts';
export type Socket = ClientSocket;
export const io = (): ClientSocket => new ClientSocket();
export default io;
