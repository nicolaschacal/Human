// Control de pistas: juega los 365 niveles pidiendo solo pistas y cuenta qué tipo de explicación sale.
// "supuesto" = explicación con un "si fuera…"; "linea" = supuesto que se entendía mirando un solo día u hora.
// node tools/medir-pistas.mjs [--ejemplos]
import { readFileSync } from 'node:fs';
import { crearAyuda } from '../src/js/pistas.js';
const d = JSON.parse(readFileSync(new URL('../data/niveles.json', import.meta.url)));
const ver = process.argv.includes('--ejemplos');
const porMes = [], ejemplos = [];
let fallan = [];
for (const [mi, m] of d.mundos.entries()) {
  const cnt = { pistas: 0, simple: 0, linea: 0, supuesto: 0, otraLinea: 0, nivelesConSupuesto: 0 };
  for (const nv of m.niveles) {
    const dias = nv.dias || m.dias, horas = nv.horas || m.horas, n = nv.solucion.length;
    const G = Array.from({ length: n }, () => Array(n).fill(''));
    for (const [r, c, v] of nv.dadas) G[r][c] = v;
    const A = crearAyuda(nv, dias, horas);
    let conSup = false;
    for (let s = 0; s < n * n + 5; s++) {
      const h = A.buscar(G); if (!h) break;
      if (h.v !== nv.solucion[h.r][h.c]) { fallan.push(nv.id); break; }
      cnt.pistas++;
      if (h.tipo === 'linea') { cnt.linea++; if (ejemplos.filter(e => e.mes === mi && e.tipo === 'linea').length < 1) ejemplos.push({ mes: mi, id: nv.id, tipo: 'linea', txt: h.porque }); }
      else if (h.tipo === 'supuesto') {
        cnt.supuesto++; conSup = true;
        // ¿Había otra casilla que sí se entendía mirando una línea?
        let otra = false;
        for (let r = 0; r < n && !otra; r++) for (let c = 0; c < n && !otra; c++) if (!G[r][c] && A.linea(G, r, c, nv.solucion[r][c])) otra = true;
        if (otra) cnt.otraLinea++;
        if (ejemplos.filter(e => e.mes === mi && e.tipo === 'supuesto').length < 1) ejemplos.push({ mes: mi, id: nv.id, tipo: 'supuesto', txt: h.porque });
      } else cnt.simple++;
      G[h.r][h.c] = h.v;
    }
    if (conSup) cnt.nivelesConSupuesto++;
  }
  porMes.push({ mes: mi + 1, niveles: m.niveles.length, ...cnt });
}
console.table(porMes);
const T = porMes.reduce((a, x) => { for (const k in x) if (k !== 'mes') a[k] = (a[k] || 0) + x[k]; return a; }, {});
console.log('TOTAL', T);
if (fallan.length) console.log('PISTA INCORRECTA en:', fallan.join(','));
if (ver) for (const e of ejemplos) console.log(`[${e.id}] ${e.tipo}: ${e.txt}`);
process.exit(fallan.length ? 1 : 0);
