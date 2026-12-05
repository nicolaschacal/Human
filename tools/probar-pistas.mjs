// Resuelve los 150 niveles aplicando pistas.js una y otra vez. node tools/probar-pistas.mjs
import { readFileSync } from 'node:fs';
import { crearAyuda } from '../src/js/pistas.js';
const d = JSON.parse(readFileSync(new URL('../data/niveles.json', import.meta.url)));
let ok = 0, total = 0; const tipos = {}; const mal = []; const cadenas = [];
for (const m of d.mundos) for (const nv of m.niveles) {
  total++;
  const dias = nv.dias || m.dias, horas = nv.horas || m.horas, n = nv.solucion.length;
  const G = Array.from({ length: n }, () => Array(n).fill(''));
  for (const [r, c, v] of nv.dadas) G[r][c] = v;
  const A = crearAyuda(nv, dias, horas);
  let bien = true, pasos = 0;
  for (let s = 0; s < n * n + 5; s++) {
    const h = A.buscar(G); if (!h) break;
    if (h.v !== nv.solucion[h.r][h.c] || G[h.r][h.c]) { bien = false; break; }
    tipos[h.tipo] = (tipos[h.tipo] || 0) + 1; if (h.tipo === 'supuesto') cadenas.push(h.pasos); G[h.r][h.c] = h.v; pasos++;
  }
  if (bien && G.every((f, r) => f.every((v, c) => v === nv.solucion[r][c]))) ok++; else mal.push(nv.id);
}
console.log(`${ok}/${total} niveles resueltos con pistas`, tipos, mal.length ? 'fallan: ' + mal.join(',') : '');
if (cadenas.length) console.log(`supuestos: ${cadenas.length}, cadena media ${(cadenas.reduce((a, b) => a + b, 0) / cadenas.length).toFixed(2)} pasos, máx ${Math.max(...cadenas)}`);
process.exit(ok === total ? 0 : 1);
