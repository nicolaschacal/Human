#!/usr/bin/env node
// Verifica data/niveles.json de forma independiente al generador. Uso: node tools/verificar-niveles.mjs
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const datos = JSON.parse(readFileSync(join(RAIZ, 'data', 'niveles.json'), 'utf8'));
const errores = [];
const fallo = (id, msg) => errores.push(`${id}: ${msg}`);
const ACT = 'TRP';

// Cuenta soluciones por backtracking (corta en 'limite'). g: matriz de letras o null.
function contarSoluciones(N, g, cf, cc, limite = 2) {
  const b = g.map((f) => f.slice());
  const rf = new Array(N).fill(0), rc = new Array(N).fill(0);
  let cuenta = 0;
  // pre-chequeo de dadas
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const v = b[i][j]; if (!v) continue;
    if (j > 0 && b[i][j - 1] === v) return 0;
    if (i > 0 && b[i - 1][j] === v) return 0;
    if (v === 'R') { rf[i]++; rc[j]++; }
  }
  const libresFila = (i, j) => { let c = 0; for (let x = j; x < N; x++) if (!b[i][x]) c++; return c; };
  const rec = (pos) => {
    if (cuenta >= limite) return;
    if (pos === N * N) {
      for (let i = 0; i < N; i++) if (rf[i] !== cf[i] || rc[i] !== cc[i]) return;
      cuenta++; return;
    }
    const i = Math.floor(pos / N), j = pos % N;
    if (b[i][j]) {
      // fin de fila: cupo exacto; fin de columna
      if (j === N - 1 && rf[i] !== cf[i]) return;
      if (i === N - 1 && rc[j] !== cc[j]) return;
      rec(pos + 1); return;
    }
    for (const v of ACT) {
      if (j > 0 && b[i][j - 1] === v) continue;
      if (i > 0 && b[i - 1][j] === v) continue;
      // vecinos ya dados a derecha/abajo
      if (j < N - 1 && b[i][j + 1] === v) continue;
      if (i < N - 1 && b[i + 1][j] === v) continue;
      if (v === 'R') { if (rf[i] + 1 > cf[i] || rc[j] + 1 > cc[j]) continue; rf[i]++; rc[j]++; }
      b[i][j] = v;
      let ok = true;
      if (j === N - 1 && rf[i] !== cf[i]) ok = false;
      if (i === N - 1 && rc[j] !== cc[j]) ok = false;
      if (ok) rec(pos + 1);
      b[i][j] = null;
      if (v === 'R') { rf[i]--; rc[j]--; }
    }
  };
  rec(0);
  return cuenta;
}

// Reglas humanas, escritas aparte del generador.
function candidatasPorVecinas(N, k, i, j) {
  const prohibidas = new Set();
  for (const [a, b] of [[i, j - 1], [i, j + 1], [i - 1, j], [i + 1, j]]) {
    if (a >= 0 && b >= 0 && a < N && b < N && k[a][b]) prohibidas.add(k[a][b]);
  }
  return [...ACT].filter((x) => !prohibidas.has(x));
}
const cuentaR = (N, k, tipo, n) => { let c = 0; for (let m = 0; m < N; m++) if ((tipo === 'f' ? k[n][m] : k[m][n]) === 'R') c++; return c; };
function candidatas(N, k, cf, cc, i, j) {
  let c = candidatasPorVecinas(N, k, i, j);
  if (cuentaR(N, k, 'f', i) === cf[i] || cuentaR(N, k, 'c', j) === cc[j]) c = c.filter((x) => x !== 'R');
  return c;
}
// 'vecinas' | 'cupo' | null (nota: 'cupo' agrupa lleno y justo)
function tipoDeduccion(N, k, cf, cc, i, j, v) {
  const nb = candidatasPorVecinas(N, k, i, j);
  if (nb.length === 1) return nb[0] === v ? 'vecinas' : null;
  const cd = candidatas(N, k, cf, cc, i, j);
  if (cd.length === 1) return cd[0] === v ? 'cupo' : null;
  if (v === 'R') {
    for (const [tipo, n] of [['f', i], ['c', j]]) {
      const falta = (tipo === 'f' ? cf[n] : cc[n]) - cuentaR(N, k, tipo, n);
      if (falta <= 0) continue;
      let pos = 0;
      for (let m = 0; m < N; m++) {
        const a = tipo === 'f' ? n : m, b = tipo === 'f' ? m : n;
        if (!k[a][b] && candidatas(N, k, cf, cc, a, b).includes('R')) pos++;
      }
      if (pos === falta) return 'cupo';
    }
  }
  return null;
}

const EMOJI = /\p{Extended_Pictographic}/u;
const resumen = [];
const tableros = new Set();
const soluciones = new Set();
let totalNiveles = 0;
const ESPERADO = { 1: [5, 20], 2: [6, 20], 3: [7, 30], 4: [8, 30], 5: [9, 30] };

if (datos.mundos.length !== 5) fallo('raiz', 'se esperaban 5 mundos');
if (datos.version !== 1) fallo('raiz', 'version != 1');
for (const mundo of datos.mundos) {
  const [Ne, Le] = ESPERADO[mundo.id] || [];
  const N = mundo.tamano;
  if (N !== Ne) fallo(`mundo ${mundo.id}`, `tamano ${N} != ${Ne}`);
  if (mundo.niveles.length !== Le) fallo(`mundo ${mundo.id}`, `niveles ${mundo.niveles.length} != ${Le}`);
  if (mundo.dias.length !== N || mundo.horas.length !== N) fallo(`mundo ${mundo.id}`, 'dias/horas no coinciden con tamano');
  const dadasN = []; let pasosTot = 0, pasosCupo = 0; const dist = { facil: 0, medio: 0, dificil: 0 };
  mundo.niveles.forEach((nv, idxNv) => {
    const id = nv.id; totalNiveles++;
    if (id !== `${mundo.id}-${idxNv + 1}` || nv.n !== idxNv + 1) fallo(id, 'id/n incorrectos');
    if (!(nv.dificultad in dist)) { fallo(id, 'dificultad invalida'); } else dist[nv.dificultad]++;
    const sol = nv.solucion;
    if (sol.length !== N || sol.some((f) => f.length !== N || [...f].some((c) => !ACT.includes(c)))) { fallo(id, 'solucion mal formada'); return; }
    // (a) regla 1 y cupos
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      if (j > 0 && sol[i][j] === sol[i][j - 1]) fallo(id, `iguales en fila ${i},${j}`);
      if (i > 0 && sol[i][j] === sol[i - 1][j]) fallo(id, `iguales en col ${i},${j}`);
    }
    for (let i = 0; i < N; i++) {
      if ([...sol[i]].filter((c) => c === 'R').length !== nv.cupoFilas[i]) fallo(id, `cupoFilas[${i}]`);
      let c = 0; for (let r = 0; r < N; r++) if (sol[r][i] === 'R') c++;
      if (c !== nv.cupoCols[i]) fallo(id, `cupoCols[${i}]`);
    }
    if (nv.cupoFilas.length !== N || nv.cupoCols.length !== N) fallo(id, 'largo de cupos');
    // (b) dadas
    const g = Array.from({ length: N }, () => new Array(N).fill(null));
    for (const [r, c, v] of nv.dadas) {
      if (g[r][c]) fallo(id, `dada repetida ${r},${c}`);
      if (sol[r][c] !== v) fallo(id, `dada ${r},${c} no coincide`);
      g[r][c] = v;
    }
    dadasN.push(nv.dadas.length);
    // (c) unicidad
    const cnt = contarSoluciones(N, g, nv.cupoFilas, nv.cupoCols, 2);
    if (cnt !== 1) fallo(id, `soluciones encontradas: ${cnt}`);
    // (d) pasos
    const k = g.map((f) => f.slice());
    const vistos = new Set();
    if (nv.pasos.length !== N * N - nv.dadas.length) fallo(id, `cantidad de pasos ${nv.pasos.length}`);
    for (const p of nv.pasos) {
      const key = `${p.r},${p.c}`;
      if (vistos.has(key)) fallo(id, `paso repetido ${key}`);
      vistos.add(key);
      if (k[p.r][p.c]) { fallo(id, `paso sobre casilla ya conocida ${key}`); continue; }
      if (sol[p.r][p.c] !== p.v) fallo(id, `paso ${key} valor distinto de la solucion`);
      const tipo = tipoDeduccion(N, k, nv.cupoFilas, nv.cupoCols, p.r, p.c, p.v);
      if (!tipo) fallo(id, `paso ${key} no deducible con las reglas humanas`);
      pasosTot++; if (tipo === 'cupo') pasosCupo++;
      if (typeof p.porque !== 'string' || p.porque.length < 10 || p.porque.length > 200) fallo(id, `porque con largo raro (${p.porque && p.porque.length})`);
      else if (EMOJI.test(p.porque)) fallo(id, 'emoji en porque');
      k[p.r][p.c] = p.v;
    }
    // (e) duplicados
    const kt = JSON.stringify([sol, nv.dadas]);
    if (tableros.has(kt)) fallo(id, 'tablero duplicado'); tableros.add(kt);
    const ks = N + sol.join('');
    if (soluciones.has(ks)) fallo(id, 'solucion duplicada'); soluciones.add(ks);
  });
  const ord = dadasN.slice().sort((a, b) => a - b);
  const med = ord.length % 2 ? ord[(ord.length - 1) / 2] : (ord[ord.length / 2 - 1] + ord[ord.length / 2]) / 2;
  resumen.push({ mundo: mundo.id, tam: `${N}x${N}`, niveles: mundo.niveles.length, dadas: `${ord[0]}/${med}/${ord[ord.length - 1]}`, cupo: `${Math.round((100 * pasosCupo) / pasosTot)}%`, facil: dist.facil, medio: dist.medio, dificil: dist.dificil });
}
if (totalNiveles !== 130) fallo('raiz', `total niveles ${totalNiveles} != 130`);

console.log('Resumen por mundo (dadas = min/mediana/max; cupo = % de pasos que usan el cupo)');
console.table(resumen);
if (errores.length) {
  console.error(`FALLAS (${errores.length}):`);
  errores.slice(0, 50).forEach((e) => console.error(' - ' + e));
  process.exit(1);
}
console.log(`OK: ${totalNiveles} niveles verificados.`);
