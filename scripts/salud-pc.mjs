// Salud del PC para el modo nocturno: memoria, procesador, disco D y procesos pesados.
//
//   node scripts/salud-pc.mjs
//
// Imprime una línea con el estado y "ALERTA: ..." si algo está en peligro (memoria libre < 1,5 GB,
// procesador > 90 % sostenido, disco D < 5 GB, demasiados Chrome o Node abiertos). No cierra nada
// solo: quien lo corre decide (por ejemplo, cerrar navegadores de pruebas que quedaron colgados).

import os from 'node:os';
import { execSync } from 'node:child_process';

const sample = () => os.cpus().map((c) => ({ idle: c.times.idle, total: Object.values(c.times).reduce((a, b) => a + b, 0) }));
const a = sample();
await new Promise((r) => setTimeout(r, 1500));
const b = sample();
let idle = 0;
let total = 0;
b.forEach((c, i) => {
  idle += c.idle - a[i].idle;
  total += c.total - a[i].total;
});
const cpu = Math.round(100 * (1 - idle / Math.max(1, total)));
const freeGb = os.freemem() / 2 ** 30;
const totalGb = os.totalmem() / 2 ** 30;

let diskGb = null;
try {
  const out = execSync('powershell -NoProfile -Command "(Get-PSDrive D).Free"', { encoding: 'utf8', timeout: 15000 });
  diskGb = Number(out.trim()) / 2 ** 30;
} catch {
  /* sin PowerShell: se omite */
}

const count = (name) => {
  try {
    const out = execSync(`tasklist /FI "IMAGENAME eq ${name}" /NH`, { encoding: 'utf8', timeout: 15000 });
    return out.split('\n').filter((l) => l.toLowerCase().startsWith(name.toLowerCase())).length;
  } catch {
    return -1;
  }
};
const chrome = count('chrome.exe');
const node = count('node.exe');

const alerts = [];
if (freeGb < 1.5) alerts.push(`memoria libre baja (${freeGb.toFixed(1)} GB)`);
if (cpu > 90) alerts.push(`procesador al ${cpu} %`);
if (diskGb !== null && diskGb < 5) alerts.push(`disco D casi lleno (${diskGb.toFixed(1)} GB libres)`);
if (chrome > 40) alerts.push(`${chrome} procesos de Chrome (¿navegadores de pruebas colgados?)`);
if (node > 25) alerts.push(`${node} procesos de Node`);

console.log(
  `${new Date().toLocaleString('es-CO')} · procesador ${cpu} % · memoria libre ${freeGb.toFixed(1)} de ${totalGb.toFixed(1)} GB` +
    (diskGb !== null ? ` · disco D libre ${diskGb.toFixed(0)} GB` : '') +
    ` · chrome ${chrome} · node ${node} · encendido hace ${(os.uptime() / 3600).toFixed(1)} h`,
);
if (alerts.length) console.log('ALERTA: ' + alerts.join('; '));
