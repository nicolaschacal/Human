// REGLA DE NIVELES: todo nivel tiene que poder resolverse de punta a punta con pistas que se entienden
// mirando una casilla (sus vecinas) o una sola línea (un día o una hora). Si en algún momento la única
// pista posible es un "si fuera…" (supuesto) o el respaldo, el nivel no sirve.
// La usan el generador (descarta candidatos), el build (no publica si algún nivel la rompe)
// y `node tools/regla-pistas.mjs` (informe).
import { readFileSync } from 'node:fs';
import { crearAyuda } from '../src/js/pistas.js';

export const PERMITIDAS = new Set(['sandwich', 'lleno', 'justo', 'linea']);

// nv: { solucion: string[], cupoFilas, cupoCols, dadas: [r,c,v][], dias, horas }
export function revisarNivel(nv) {
  const n = nv.solucion.length;
  const G = Array.from({ length: n }, () => Array(n).fill(''));
  for (const [r, c, v] of nv.dadas) G[r][c] = v;
  const A = crearAyuda(nv, nv.dias, nv.horas);
  for (let paso = 0; paso <= n * n; paso++) {
    const h = A.buscar(G);
    if (!h) return { ok: true };
    if (h.v !== nv.solucion[h.r][h.c]) return { ok: false, motivo: 'pista incorrecta', paso };
    if (!PERMITIDAS.has(h.tipo)) return { ok: false, motivo: h.tipo, paso, r: h.r, c: h.c };
    G[h.r][h.c] = h.v;
  }
  return { ok: false, motivo: 'no termina' };
}

export function revisarArchivo(ruta) {
  const d = JSON.parse(readFileSync(ruta));
  const malos = [];
  for (const m of d.mundos) for (const nv of m.niveles) {
    const x = revisarNivel({ ...nv, dias: nv.dias || m.dias, horas: nv.horas || m.horas });
    if (!x.ok) malos.push({ id: nv.id, ...x });
  }
  return malos;
}

if (process.argv[1] && process.argv[1].endsWith('regla-pistas.mjs')) {
  const malos = revisarArchivo(new URL('../data/niveles.json', import.meta.url));
  if (!malos.length) { console.log('Regla de pistas: todos los niveles se resuelven con pistas de una casilla o una línea.'); process.exit(0); }
  console.log(`Regla de pistas: ${malos.length} niveles la rompen:`);
  for (const x of malos) console.log(`  ${x.id}: paso ${x.paso + 1}, ${x.motivo}`);
  process.exit(1);
}
