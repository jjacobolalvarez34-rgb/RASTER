// Antes de las pruebas: arma la tienda local (dist/tienda/) con los juegos de store/juegos/.
// En desarrollo el servidor lee el catálogo de ahí (D-032), así las pruebas bajan PULSO sin internet.

import { execSync } from 'node:child_process';

export default function setup(): void {
  execSync('pnpm tienda', { stdio: 'inherit' });
}
