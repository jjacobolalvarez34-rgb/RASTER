// node:fs/promises para la versión web (la tienda de juegos no funciona sin el computador).
import * as fs from './fs.ts';
export const mkdir = async (p: string) => fs.mkdirSync(p);
export const readFile = async (p: string, enc?: unknown) => fs.readFileSync(p, enc);
export const writeFile = async (p: string, d: unknown) => fs.writeFileSync(p, d);
export const rm = async (p: string) => fs.rmSync(p);
export const rename = async (a: string, b: string) => fs.renameSync(a, b);
export default { mkdir, readFile, writeFile, rm, rename };
