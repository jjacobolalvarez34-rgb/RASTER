// Arranque del servidor de RASTER dentro de la app de Android (nodejs-mobile).
//
// En nodejs-mobile, si Node termina (por un error o por process.exit), se cierra la app
// entera, y el error no alcanza a quedar escrito. Este arranque:
//   1. anota todo en RASTER_NODE_ERR de forma sincrónica (sobrevive aunque la app muera);
//   2. no deja que Node termine: la app sigue abierta y muestra el error en pantalla.

'use strict';

const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');

const errFile = process.env.RASTER_NODE_ERR;

function note(msg) {
  const line = `[${new Date().toISOString()}] ${msg}\n`;
  try {
    if (errFile) fs.appendFileSync(errFile, line);
  } catch {
    /* sin archivo: queda solo en logcat */
  }
  try {
    process.stderr.write(line);
  } catch {
    /* nada */
  }
}

const show = (e) => (e && e.stack) || String(e);

note(`Node ${process.version} (${process.platform} ${process.arch}) arrancando ${process.argv.slice(1).join(' ')}`);

process.on('uncaughtException', (e) => note(`Error: ${show(e)}`));
process.on('unhandledRejection', (e) => note(`Promesa rechazada: ${show(e)}`));
process.on('exit', (code) => note(`Node terminó (código ${code})`));

// Terminar Node cerraría la app: se anota y se sigue vivo.
process.exit = (code) => note(`Se pidió cerrar Node (código ${code}):\n${new Error().stack}`);
process.abort = () => note(`Se pidió abortar Node:\n${new Error().stack}`);

// Mantener vivo el proceso aunque el servidor no llegue a arrancar.
setInterval(() => undefined, 1 << 30);

const server = path.join(__dirname, 'server.mjs');
import(pathToFileURL(server).href).then(
  () => note('Servidor cargado'),
  (e) => note(`No se pudo cargar el servidor: ${show(e)}`),
);
