#!/usr/bin/env node
// Verifica data/niveles.json de forma independiente al generador. Uso: node tools/verificar-niveles.mjs [archivo.json]
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const datos = JSON.parse(readFileSync(process.argv[2] || join(RAIZ, 'data', 'niveles.json'), 'utf8'));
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
// Cadena: suponer otro valor y propagar con las reglas basicas (vecinas y cupo)
// a lo sumo RONDAS_CADENA rondas hasta llegar a una contradiccion.
const RONDAS_CADENA = 2;
// Devuelve 'contra' si el estado es contradictorio, o un array de [i,j,v] deducidos.
function rondaBasica(N, k, cf, cc) {
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const v = k[i][j]; if (!v) continue;
    if (j + 1 < N && k[i][j + 1] === v) return 'contra';
    if (i + 1 < N && k[i + 1][j] === v) return 'contra';
  }
  for (let n = 0; n < N; n++) if (cuentaR(N, k, 'f', n) > cf[n] || cuentaR(N, k, 'c', n) > cc[n]) return 'contra';
  const nuevas = new Map();
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    if (k[i][j]) continue;
    const c = candidatas(N, k, cf, cc, i, j);
    if (!c.length) return 'contra';
    if (c.length === 1) nuevas.set(i * N + j, c[0]);
  }
  for (const tipo of ['f', 'c']) for (let n = 0; n < N; n++) {
    const falta = (tipo === 'f' ? cf[n] : cc[n]) - cuentaR(N, k, tipo, n);
    const pos = [];
    for (let m = 0; m < N; m++) {
      const a = tipo === 'f' ? n : m, b = tipo === 'f' ? m : n;
      if (!k[a][b] && candidatas(N, k, cf, cc, a, b).includes('R')) pos.push(a * N + b);
    }
    if (pos.length < falta) return 'contra';
    if (falta > 0 && pos.length === falta) for (const q of pos) nuevas.set(q, 'R');
  }
  return [...nuevas].map(([q, v]) => [Math.floor(q / N), q % N, v]);
}
function llevaAContradiccion(N, k, cf, cc, i, j, w) {
  const h = k.map((f) => f.slice());
  h[i][j] = w;
  for (let r = 0; r <= RONDAS_CADENA; r++) {
    const res = rondaBasica(N, h, cf, cc);
    if (res === 'contra') return true;
    if (!res.length) return false;
    for (const [a, b, v] of res) h[a][b] = v;
  }
  return false;
}

// 'vecinas' (trivial) | 'cupo' | 'cadena' | null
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
  if (!cd.includes(v)) return null;
  for (const w of cd) if (w !== v && !llevaAContradiccion(N, k, cf, cc, i, j, w)) return null;
  return 'cadena';
}
// Casillas vacias que al arrancar ya estan entre dos actividades distintas
function sandwichesIniciales(N, k) {
  let n = 0;
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) if (!k[i][j] && candidatasPorVecinas(N, k, i, j).length === 1) n++;
  return n;
}

const EMOJI = /\p{Extended_Pictographic}/u;
const resumen = []; const curvas = [];
const tableros = new Set();
const soluciones = new Set();
let totalNiveles = 0;
const DIAS_ABR = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const DIAS_MES = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]; // pisos = meses

if (datos.mundos.length < 5) fallo('raiz', 'se esperaban al menos 5 mundos');
if (datos.version !== 2) fallo('raiz', 'version != 2');
for (const mundo of datos.mundos) {
  if (mundo.niveles.length !== DIAS_MES[mundo.id - 1]) fallo(`mundo ${mundo.id}`, `niveles ${mundo.niveles.length} != ${DIAS_MES[mundo.id - 1]}`);
  if (![5, 6, 7].includes(mundo.cols)) fallo(`mundo ${mundo.id}`, `cols ${mundo.cols}`);
  const [lo, hi] = mundo.tamRango || [];
  const tams = mundo.niveles.map((nv) => nv.tamano);
  if (Math.min(...tams) !== mundo.tamMin || Math.max(...tams) !== mundo.tamMax) fallo(`mundo ${mundo.id}`, 'tamMin/tamMax no coinciden');
  if (mundo.niveles.filter((nv) => nv.evento === 'evaluacion').length > 1) fallo(`mundo ${mundo.id}`, 'mas de una evaluacion');
  const dadasN = []; let pasosTot = 0; const cuenta = { vecinas: 0, cupo: 0, cadena: 0 }; const tercios = [[0, 0], [0, 0], [0, 0]]; let sandw = 0; let arr = 0, arrTriv = 0; const puntos = []; const tamanos = []; const dist = { facil: 0, medio: 0, dificil: 0 };
  mundo.niveles.forEach((nv, idxNv) => {
    const id = nv.id; totalNiveles++;
    const N = nv.tamano;
    if (!(N >= 5 && N <= 10)) { fallo(id, `tamano ${N}`); return; }
    const esEval = nv.evento === 'evaluacion';
    if (esEval) { if (N !== (mundo.id <= 3 ? 7 : mundo.id <= 5 ? 8 : 9) || idxNv !== 27) fallo(id, `evaluacion: tamano ${N} / dia ${idxNv + 1} incorrectos`); }
    else if (N < lo || N > Math.max(hi, 8) || N === 9) fallo(id, `tamano ${N} fuera del rango ${lo}-${Math.max(hi, 8)} (9x9 solo en la evaluacion)`);
    if (idxNv === 27 && !esEval) fallo(id, 'el dia 28 tiene que ser la evaluacion');
    if (mundo.id >= 6 && idxNv % mundo.cols === 0) {
      const ocho = mundo.niveles.slice(idxNv, idxNv + mundo.cols).filter((x) => x.tamano === 8 && x.evento !== 'evaluacion').length;
      if (ocho > 2) fallo(id, `${ocho} tableros de 8x8 en la semana`);
    }
    if (JSON.stringify(nv.dias) !== JSON.stringify(Array.from({ length: N }, (_, i) => DIAS_ABR[i % 7]))) fallo(id, 'dias mal');
    if (JSON.stringify(nv.horas) !== JSON.stringify(Array.from({ length: N }, (_, i) => String(9 + i)))) fallo(id, 'horas mal');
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
    sandw += sandwichesIniciales(N, k);
    const tercio = tercios[Math.min(2, Math.floor((3 * idxNv) / mundo.niveles.length))];
    let cadenasNivel = 0; const cn = { vecinas: 0, cupo: 0, cadena: 0 };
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
      pasosTot++; if (tipo) cuenta[tipo]++; if (vistos.size <= 5) { arr++; if (tipo === 'vecinas') arrTriv++; } if (tipo === 'cadena') cadenasNivel++; if (tipo) cn[tipo]++;
      if (typeof p.porque !== 'string' || p.porque.length < 10 || p.porque.length > 200) fallo(id, `porque con largo raro (${p.porque && p.porque.length})`);
      else if (EMOJI.test(p.porque)) fallo(id, 'emoji en porque');
      k[p.r][p.c] = p.v;
    }
    tercio[0]++; tercio[1] += cadenasNivel;
    // puntaje de dificultad (0-100 aprox.): pocas dadas, pasos de cupo y sobre todo cadenas
    const np = nv.pasos.length || 1;
    tamanos.push(N);
    puntos.push(Math.round(100 * (0.3 * (1 - nv.dadas.length / (N * N)) + 0.3 * (cn.cupo / np) + 1.2 * (cn.cadena / np) + 0.012 * cn.cadena)));
    // (e) duplicados
    const kt = JSON.stringify([sol, nv.dadas]);
    if (tableros.has(kt)) fallo(id, 'tablero duplicado'); tableros.add(kt);
    const ks = N + sol.join('');
    if (soluciones.has(ks)) fallo(id, 'solucion duplicada'); soluciones.add(ks);
  });
  const ord = dadasN.slice().sort((a, b) => a - b);
  const med = ord.length % 2 ? ord[(ord.length - 1) / 2] : (ord[ord.length / 2 - 1] + ord[ord.length / 2]) / 2;
  curvas.push({ mundo: mundo.id, cols: mundo.cols, puntos, tamanos, jefe: mundo.niveles.findIndex((nv) => nv.evento === 'evaluacion') });
  const pct = (x) => `${Math.round((100 * x) / pasosTot)}%`;
  const L = mundo.niveles.length;
  resumen.push({
    mundo: mundo.id, tam: `${mundo.tamMin}-${mundo.tamMax}`, niveles: L,
    'tamaños': [5, 6, 7, 8, 9, 10].filter((n) => tamanos.includes(n)).map((n) => `${n}:${tamanos.filter((x) => x === n).length}`).join(' '),
    'dadas prom': +(dadasN.reduce((a, b) => a + b, 0) / L).toFixed(1), 'dadas min/med/max': `${ord[0]}/${med}/${ord[L - 1]}`,
    trivial: pct(cuenta.vecinas), cupo: pct(cuenta.cupo), cadena: pct(cuenta.cadena),
    'sandw. inicio': +(sandw / L).toFixed(1), 'triv. 5 primeros': `${Math.round((100 * arrTriv) / arr)}%`,
    'cadenas/nivel (tercios)': tercios.map(([n, c]) => (n ? (c / n).toFixed(1) : '-')).join(' / '),
    'f/m/d': `${dist.facil}/${dist.medio}/${dist.dificil}`,
  });
}
if (totalNiveles !== DIAS_MES.slice(0, datos.mundos.length).reduce((a, b) => a + b, 0)) fallo('raiz', `total niveles ${totalNiveles}`);

console.log('Dificultad por mundo: dadas; % de pasos trivial (dos vecinas distintas) / cupo / cadena (suponer y descartar);\n"sandw. inicio" = casillas que arrancan entre dos colores distintos (prom.); cadenas por nivel en el 1er/2do/3er tercio del mundo;\n"triv. 5 primeros" = % de triviales entre los 5 primeros pasos de cada nivel');
console.table(resumen);
// Curva de dificultad por nivel, cortada por semanas del calendario (serrucho: lunes facil, fin de semana dificil)
const BARRAS = '▁▂▃▄▅▆▇█';
// Dificultad combinada aprox.: puntaje de deduccion + 12 por cada fila/columna arriba de 5×5
const combinada = (c, k) => c.puntos[k] + 12 * (c.tamanos[k] - 5);
const todas = curvas.flatMap((c) => c.puntos.map((_, k) => combinada(c, k)));
const maxP = Math.max(...todas), minP = Math.min(...todas);
console.log('\nPor nivel, semana por semana: tamaño/puntaje de deducción (J = jefe). Barra = dificultad combinada (tamaño + deducción), escala común');
for (const c of curvas) {
  let spark = ''; const semanas = [];
  c.puntos.forEach((x, k) => {
    if (k % c.cols === 0) { if (k) spark += '|'; semanas.push([]); }
    spark += BARRAS[Math.min(7, Math.floor(((combinada(c, k) - minP) / (maxP - minP + 1)) * 8))];
    semanas[semanas.length - 1].push(`${c.tamanos[k]}/${String(x).padStart(2)}${k === c.jefe ? 'J' : ' '}`);
  });
  console.log(`mundo ${c.mundo}: ${spark}`);
  semanas.forEach((s, w) => console.log(`   sem ${w + 1}: ${s.join(' ')}`));
}
if (errores.length) {
  console.error(`FALLAS (${errores.length}):`);
  errores.slice(0, 50).forEach((e) => console.error(' - ' + e));
  process.exit(1);
}
console.log(`OK: ${totalNiveles} niveles verificados.`);
