import { buildTrek } from '../../../../packages/games/derrape/trek.ts';

self.onmessage = (e: MessageEvent<string>) => { self.postMessage(buildTrek(e.data)); };
