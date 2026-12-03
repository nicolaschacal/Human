#!/usr/bin/env node
// Genera data/niveles.json (determinista). Uso: node tools/generar-niveles.mjs
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const K = ['T', 'R', 'P'];
const NOM = { T: 'Trabajo', R: 'Reunión', P: 'Pausa' };
const DIAS_ABR = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const DIAS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
// nombre de dia para textos; en grillas de mas de 7 dias se distingue primer/segundo
const dia = (N, i) => {
  if (N <= 7) return DIAS[i % 7];
  const rep = i < N - 7 || i >= 7;
  return rep ? `${i >= 7 ? 'segundo' : 'primer'} ${DIAS[i % 7]}` : DIAS[i % 7];
};
const RANGO = { vecinas: 0, lleno: 1, justo: 2 };

function mulberry32(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const shuffle = (arr, rng) => {
  for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; }
  return arr;
};

// ---------- solver humano ----------
// t: array N*N con null o letra. Devuelve Map idx -> {v,tipo,linea} o null si hay contradiccion.
function analizar(N, t, cf, cc, usarCupo = true) {
  const filaR = new Array(N).fill(0), colR = new Array(N).fill(0);
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) if (t[i * N + j] === 'R') { filaR[i]++; colR[j]++; }
  const out = new Map();
  const cand = new Map();
  const filaLlena = (i) => usarCupo && filaR[i] === cf[i];
  const colLlena = (j) => usarCupo && colR[j] === cc[j];
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const idx = i * N + j;
    if (t[idx]) continue;
    const S = new Set();
    if (j > 0 && t[idx - 1]) S.add(t[idx - 1]);
    if (j < N - 1 && t[idx + 1]) S.add(t[idx + 1]);
    if (i > 0 && t[idx - N]) S.add(t[idx - N]);
    if (i < N - 1 && t[idx + N]) S.add(t[idx + N]);
    const nb = K.filter((x) => !S.has(x));
    let cd = nb;
    if (filaLlena(i) || colLlena(j)) cd = nb.filter((x) => x !== 'R');
    cand.set(idx, cd);
    if (cd.length === 0) return null;
    if (nb.length === 1) out.set(idx, { v: nb[0], tipo: 'vecinas' });
    else if (cd.length === 1) out.set(idx, { v: cd[0], tipo: 'lleno', linea: filaLlena(i) ? ['f', i] : ['c', j] });
  }
  if (usarCupo) {
    const lineas = [];
    for (let i = 0; i < N; i++) lineas.push(['f', i, cf[i] - filaR[i]]);
    for (let j = 0; j < N; j++) lineas.push(['c', j, cc[j] - colR[j]]);
    for (const [k, n, falta] of lineas) {
      if (falta < 0) return null;
      const pos = [];
      for (let m = 0; m < N; m++) {
        const idx = k === 'f' ? n * N + m : m * N + n;
        if (!t[idx] && cand.get(idx).includes('R')) pos.push(idx);
      }
      if (pos.length < falta) return null;
      if (falta > 0 && pos.length === falta) {
        for (const idx of pos) {
          const prev = out.get(idx);
          if (prev) { if (prev.v !== 'R') return null; continue; }
          out.set(idx, { v: 'R', tipo: 'justo', linea: [k, n] });
        }
      }
    }
  }
  return out;
}

function cierre(N, dadas, cf, cc, usarCupo) {
  const t = dadas.slice();
  for (;;) {
    const d = analizar(N, t, cf, cc, usarCupo);
    if (!d) return null;
    if (d.size === 0) break;
    for (const [idx, p] of d) t[idx] = p.v;
  }
  return t.every(Boolean) ? t : null;
}

// ---------- textos ----------
const reun = (n) => (n === 1 ? '1 Reunión' : `${n} Reuniones`);
const cap = (s) => s[0].toUpperCase() + s.slice(1);

function motivoDescarte(N, t, cc, cf, k, n, m, ctx) {
  // casilla descartada dentro de la linea (k,n) en la posicion m
  const i = k === 'f' ? n : m, j = k === 'f' ? m : n;
  const R = (a, b) => a >= 0 && b >= 0 && a < N && b < N && t[a * N + b] === 'R';
  if (k === 'f') {
    const sujeto = `La casilla de las ${ctx.horas[j]}h`;
    if (R(i, j - 1)) return `${sujeto} no puede porque está pegada a la Reunión de las ${ctx.horas[j - 1]}h`;
    if (R(i, j + 1)) return `${sujeto} no puede porque está pegada a la Reunión de las ${ctx.horas[j + 1]}h`;
    if (R(i - 1, j)) return `${sujeto} no puede porque tiene una Reunión arriba`;
    if (R(i + 1, j)) return `${sujeto} no puede porque tiene una Reunión abajo`;
    return `${sujeto} no puede porque su hora ya completó el cupo`;
  }
  const sujeto = cap(`el ${dia(N, i)}`);
  if (R(i - 1, j)) return `${sujeto} no puede porque está pegado a la Reunión del ${dia(N, i - 1)}`;
  if (R(i + 1, j)) return `${sujeto} no puede porque está pegado a la Reunión del ${dia(N, i + 1)}`;
  if (R(i, j - 1)) return `${sujeto} no puede porque tiene una Reunión a la izquierda`;
  if (R(i, j + 1)) return `${sujeto} no puede porque tiene una Reunión a la derecha`;
  return `${sujeto} no puede porque su día ya completó el cupo`;
}

function textoPaso(N, t, cf, cc, paso, ctx) {
  const { i, j, v, tipo, linea } = paso;
  const idx = i * N + j;
  const vals = new Set();
  if (j > 0 && t[idx - 1]) vals.add(t[idx - 1]);
  if (j < N - 1 && t[idx + 1]) vals.add(t[idx + 1]);
  if (i > 0 && t[idx - N]) vals.add(t[idx - N]);
  if (i < N - 1 && t[idx + N]) vals.add(t[idx + N]);
  const orden = K.filter((x) => vals.has(x));
  if (tipo === 'vecinas') {
    return `Al lado tiene ${orden.map((x) => NOM[x]).join(' y ')}, y no se puede repetir: queda ${NOM[v]}.`;
  }
  const [k, n] = linea;
  const cupo = k === 'f' ? cf[n] : cc[n];
  if (tipo === 'lleno') {
    let a;
    if (k === 'f') a = cupo === 0 ? `El ${dia(N, n)} tiene cupo 0: no lleva Reuniones.` : `El ${dia(N, n)} ya completó su cupo de ${reun(cupo)}: no va otra.`;
    else a = cupo === 0 ? `Las ${ctx.horas[n]}h tienen cupo 0: no llevan Reuniones.` : `Las ${ctx.horas[n]}h ya completaron su cupo de ${reun(cupo)}: no va otra.`;
    return `${a} Y al lado tiene ${NOM[orden[0]]}: queda ${NOM[v]}.`;
  }
  // justo
  let ya = 0; const vacias = [];
  for (let m = 0; m < N; m++) {
    const q = k === 'f' ? n * N + m : m * N + n;
    if (t[q] === 'R') ya++; else if (!t[q]) vacias.push(m);
  }
  const falta = cupo - ya;
  // casillas descartadas: sin posibilidad de R
  const R = (a, b) => a >= 0 && b >= 0 && a < N && b < N && t[a * N + b] === 'R';
  const filaR = (a) => { let c = 0; for (let b = 0; b < N; b++) if (t[a * N + b] === 'R') c++; return c; };
  const colR = (b) => { let c = 0; for (let a = 0; a < N; a++) if (t[a * N + b] === 'R') c++; return c; };
  const descartadas = vacias.filter((m) => {
    const a = k === 'f' ? n : m, b = k === 'f' ? m : n;
    return R(a - 1, b) || R(a + 1, b) || R(a, b - 1) || R(a, b + 1) || filaR(a) === cf[a] || colR(b) === cc[b];
  });
  const sujeto = k === 'f' ? `El ${dia(N, n)} necesita` : `Las ${ctx.horas[n]}h necesitan`;
  const tienen = k === 'f' ? 'tiene' : 'tienen';
  let a = `${sujeto} ${reun(cupo)} y ${ya === 0 ? `todavía no ${tienen} ninguna` : `ya ${tienen} ${ya}`}.`;
  if (ya > 0) a += falta === 1 ? ' Falta 1.' : ` Faltan ${falta}.`;
  const fin = falta === 1 ? ' Queda un solo lugar posible: este.' : ` Quedan justo ${falta} lugares: este es uno.`;
  const motivos = descartadas.map((m) => motivoDescarte(N, t, cc, cf, k, n, m, ctx));
  const armar = (ms) => a + (ms.length ? ' ' + ms.join('. ') + '.' : '') + fin;
  let s = armar(motivos);
  if (s.length > 185 && motivos.length > 1) {
    s = armar([motivos[0], (motivos.length === 2 ? 'Otra casilla tampoco puede' : `Otras ${motivos.length - 1} tampoco pueden`)]);
    if (s.length > 185) s = armar([`Descartamos ${motivos.length} casillas: o están pegadas a una Reunión o su cupo está completo`]);
  }
  if (s.length > 185) s = armar([`Descartamos ${motivos.length} casillas pegadas a una Reunión o con el cupo completo`]);
  return s;
}

// ---------- trazado de pasos ----------
function trazar(N, dadas, cf, cc, ctx) {
  const t = dadas.slice();
  const pasos = []; const disp = [];
  while (t.some((x) => !x)) {
    const d = analizar(N, t, cf, cc, true);
    if (!d || d.size === 0) return null;
    disp.push(d.size);
    let mejor = null;
    for (const [idx, p] of d) {
      if (!mejor || RANGO[p.tipo] < RANGO[mejor.p.tipo] || (RANGO[p.tipo] === RANGO[mejor.p.tipo] && idx < mejor.idx)) mejor = { idx, p };
    }
    const paso = { i: Math.floor(mejor.idx / N), j: mejor.idx % N, v: mejor.p.v, tipo: mejor.p.tipo, linea: mejor.p.linea };
    paso.porque = textoPaso(N, t, cf, cc, paso, ctx);
    pasos.push(paso);
    t[mejor.idx] = paso.v;
  }
  return { pasos, disp };
}

function puntaje(N, nDadas, tr) {
  const g = nDadas / (N * N);
  const cs = tr.pasos.filter((p) => p.tipo !== 'vecinas').length / tr.pasos.length;
  const ma = tr.disp.reduce((a, b) => a + b, 0) / tr.disp.length;
  return 2 * (1 - g) + cs + 1 / ma;
}

// ---------- generacion de tableros ----------
function solucionAleatoria(N, rng) {
  for (;;) {
    const s = new Array(N * N);
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      const ops = K.filter((x) => (j === 0 || x !== s[i * N + j - 1]) && (i === 0 || x !== s[(i - 1) * N + j]));
      s[i * N + j] = ops[Math.floor(rng() * ops.length)];
    }
    const filas = [], cols = [];
    for (let i = 0; i < N; i++) filas.push(s.slice(i * N, i * N + N).join(''));
    for (let j = 0; j < N; j++) { let c = ''; for (let i = 0; i < N; i++) c += s[i * N + j]; cols.push(c); }
    let simetrica = true;
    for (let i = 0; i < N && simetrica; i++) for (let j = 0; j < N; j++) if (s[i * N + j] !== s[j * N + i]) { simetrica = false; break; }
    if (simetrica) continue;
    if (new Set(filas).size < N || new Set(cols).size < N) continue;
    let desplazada = false;
    for (let i = 0; i + 1 < N; i++) if (filas[i + 1].slice(1) === filas[i].slice(0, -1) || filas[i + 1].slice(0, -1) === filas[i].slice(1)) desplazada = true;
    if (desplazada) continue;
    const cf = filas.map((f) => [...f].filter((x) => x === 'R').length);
    const cc = cols.map((f) => [...f].filter((x) => x === 'R').length);
    const total = cf.reduce((a, b) => a + b, 0);
    const ceros = cf.concat(cc).filter((x) => x === 0).length;
    if (total < N || ceros > 1) continue;
    return { s, cf, cc };
  }
}

function minimizar(N, s, cf, cc, rng, usarCupo, objetivo = 0) {
  let p = s.slice();
  let n = N * N;
  const orden = shuffle([...Array(N * N).keys()], rng);
  for (const idx of orden) {
    if (n <= objetivo) break;
    const q = p.slice(); q[idx] = null;
    if (cierre(N, q, cf, cc, usarCupo)) { p = q; n--; }
  }
  return p;
}

const aDadas = (N, p) => { const o = []; p.forEach((v, idx) => { if (v) o.push([Math.floor(idx / N), idx % N, v]); }); return o; };

function construirNivel(N, sol, p, cf, cc, ctx) {
  const tr = trazar(N, p, cf, cc, ctx);
  if (!tr) return null;
  const nDadas = p.filter(Boolean).length;
  return { sol, p, cf, cc, tr, nDadas, score: puntaje(N, nDadas, tr) };
}

function nivelTutorial(N, rng, objetivo, conCupo, ctx, usadas) {
  for (let it = 0; it < 5000; it++) {
    const { s, cf, cc } = solucionAleatoria(N, rng);
    const key = s.join('');
    if (usadas.has(key)) continue;
    const p = minimizar(N, s, cf, cc, rng, conCupo, objetivo);
    if (p.filter(Boolean).length > objetivo + 1) continue;
    const nv = construirNivel(N, s, p, cf, cc, ctx);
    if (!nv) continue;
    const cupos = nv.tr.pasos.filter((x) => x.tipo !== 'vecinas').length;
    if (!conCupo && cupos > 0) continue;
    if (conCupo && cupos < 1) continue;
    return nv;
  }
  throw new Error('no se pudo generar tutorial');
}

function generarMundo(cfg) {
  const { id, nombre, N, total, pool: nPool, seed } = cfg;
  const rng = mulberry32(seed);
  const ctx = { horas: Array.from({ length: N }, (_, k) => String(9 + k)) };
  const usadas = new Set();
  const niveles = [];
  // tutorial (solo mundo 1)
  if (id === 1) {
    const objs = [[15, false], [13, false], [12, true], [11, true], [10, true]];
    for (const [o, c] of objs) { const nv = nivelTutorial(N, rng, o, c, ctx, usadas); usadas.add(nv.sol.join('')); niveles.push(nv); }
  }
  // pool
  const pool = [];
  const maxExtra = Math.round(N * N * 0.3);
  let intentos = 0;
  while (pool.length < nPool && intentos++ < nPool * 20) {
    const { s, cf, cc } = solucionAleatoria(N, rng);
    const key = s.join('');
    if (usadas.has(key)) continue;
    const p = minimizar(N, s, cf, cc, rng, true);
    const quitadas = shuffle([...Array(N * N).keys()].filter((i) => !p[i]), rng);
    const extra = Math.floor(rng() * rng() * maxExtra);
    for (let e = 0; e < extra && e < quitadas.length; e++) p[quitadas[e]] = s[quitadas[e]];
    const nv = construirNivel(N, s, p, cf, cc, ctx);
    if (!nv) continue;
    usadas.add(key);
    pool.push(nv);
  }
  if (pool.length < total - niveles.length) throw new Error('pool insuficiente');
  pool.sort((a, b) => a.score - b.score);
  const libre = new Array(pool.length).fill(true);
  const falta = total - niveles.length;
  const M = falta;
  for (let m = 0; m < M; m++) {
    const f = M > 1 ? m / (M - 1) : 0;
    const pos = m % 5;
    let q;
    if (id === 1) {
      // sube rapido: del nivel 6 al 10 llega al nivel de dificultad alto; serrucho suave despues
      const tooth = [0, -0.1, 0.03, -0.14, 0.0][pos];
      q = 0.3 + 0.7 * Math.min(1, m / 4.5) + tooth * Math.min(1, m / 4.5) + (rng() - 0.5) * 0.03;
    } else {
      q = 0.05 + 0.3 * f + 0.6 * (0.6 + 0.4 * f) * (pos / 4) + (rng() - 0.5) * 0.04;
    }
    q = Math.min(1, Math.max(0, q));
    const target = Math.round(q * (pool.length - 1));
    let elegido = -1;
    for (let d = 0; d < pool.length; d++) {
      if (target - d >= 0 && libre[target - d]) { elegido = target - d; break; }
      if (target + d < pool.length && libre[target + d]) { elegido = target + d; break; }
    }
    libre[elegido] = false;
    niveles.push(pool[elegido]);
  }
  // dificultad por terciles
  const orden = niveles.map((n) => n.score).sort((a, b) => a - b);
  const t1 = orden[Math.floor(total / 3)], t2 = orden[Math.floor((2 * total) / 3)];
  const salida = niveles.map((nv, k) => {
    let dif = nv.score < t1 ? 'facil' : nv.score < t2 ? 'medio' : 'dificil';
    if (id === 1 && k < 5) dif = 'facil';
    return {
      id: `${id}-${k + 1}`, n: k + 1, dificultad: dif,
      dadas: aDadas(N, nv.p),
      solucion: Array.from({ length: N }, (_, i) => nv.sol.slice(i * N, i * N + N).join('')),
      cupoFilas: nv.cf, cupoCols: nv.cc,
      pasos: nv.tr.pasos.map((p) => ({ r: p.i, c: p.j, v: p.v, porque: p.porque })),
    };
  });
  return { id, nombre, tamano: N, dias: Array.from({ length: N }, (_, i) => DIAS_ABR[i % 7]), horas: ctx.horas, niveles: salida };
}

// los textos de los pasos usan nombres de dias completos; ctx.horas se usa en columnas
const MUNDOS = [
  { id: 1, nombre: 'Inducción', N: 5, total: 20, pool: 300, seed: 1101 },
  { id: 2, nombre: 'Sábados de desarrollo personal', N: 6, total: 20, pool: 200, seed: 2202 },
  { id: 3, nombre: 'Abolimos el fin de semana', N: 7, total: 30, pool: 200, seed: 3303 },
  { id: 4, nombre: 'Sprint continuo', N: 8, total: 30, pool: 150, seed: 4404 },
  { id: 5, nombre: 'Jornada completa', N: 9, total: 30, pool: 150, seed: 5505 },
];

const t0 = Date.now();
const datos = { version: 1, mundos: MUNDOS.map(generarMundo) };
mkdirSync(join(RAIZ, 'data'), { recursive: true });
writeFileSync(join(RAIZ, 'data', 'niveles.json'), JSON.stringify(datos, null, 1) + '\n');
console.log(`data/niveles.json generado en ${((Date.now() - t0) / 1000).toFixed(1)}s`);
