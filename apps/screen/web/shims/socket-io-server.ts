// `socket.io` (servidor) en la versión web: el de la página.
import { memServer, type ServerSocket } from '../bus.ts';
export type Socket = ServerSocket;
export class Server {
  constructor() {
    return memServer() as unknown as Server;
  }
}
