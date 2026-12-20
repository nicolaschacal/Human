#!/usr/bin/env node
// Genera data/niveles.json (determinista). Uso: node tools/generar-niveles.mjs
// Todo nivel cumple la regla de tools/regla-pistas.mjs (se resuelve con pistas de una casilla o una línea).
// --reparar: deja intactos los niveles que ya cumplen y regenera solo los que la rompen.
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs';
import { revisarNivel } from './regla-pistas.mjs';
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
// Rondas de consecuencias que se permiten al suponer un valor (paso "cadena").
const RONDAS_CADENA = 2;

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
// t: array N*N con null o letra.
// Devuelve { ded: Map idx -> {v,tipo,linea}, cand: Map idx -> [letras], contra: null | {k,...} }.
// Reglas basicas: 'vecinas' (dos vecinas distintas), 'lleno' (cupo completo + una vecina), 'justo' (faltan N y quedan N lugares).
function analizar(N, t, cf, cc, usarCupo = true) {
  const filaR = new Array(N).fill(0), colR = new Array(N).fill(0);
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const idx = i * N + j, v = t[idx];
    if (!v) continue;
    if (v === 'R') { filaR[i]++; colR[j]++; }
    if (j + 1 < N && t[idx + 1] === v) return { contra: { k: 'iguales', a: idx, b: idx + 1 } };
    if (i + 1 < N && t[idx + N] === v) return { contra: { k: 'iguales', a: idx, b: idx + N } };
  }
  if (usarCupo) {
    for (let n = 0; n < N; n++) {
      if (filaR[n] > cf[n]) return { contra: { k: 'pasa', linea: ['f', n] } };
      if (colR[n] > cc[n]) return { contra: { k: 'pasa', linea: ['c', n] } };
    }
  }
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
    if (cd.length === 0) return { contra: { k: 'sin', idx } };
    if (nb.length === 1) out.set(idx, { v: nb[0], tipo: 'vecinas' });
    else if (cd.length === 1) out.set(idx, { v: cd[0], tipo: 'lleno', linea: filaLlena(i) ? ['f', i] : ['c', j] });
  }
  if (usarCupo) {
    const lineas = [];
    for (let i = 0; i < N; i++) lineas.push(['f', i, cf[i] - filaR[i]]);
    for (let j = 0; j < N; j++) lineas.push(['c', j, cc[j] - colR[j]]);
    for (const [k, n, falta] of lineas) {
      const pos = [];
      for (let m = 0; m < N; m++) {
        const idx = k === 'f' ? n * N + m : m * N + n;
        if (!t[idx] && cand.get(idx).includes('R')) pos.push(idx);
      }
      if (pos.length < falta) return { contra: { k: 'falta', linea: [k, n] } };
      if (falta > 0 && pos.length === falta) {
        for (const idx of pos) {
          if (out.has(idx)) continue;
          out.set(idx, { v: 'R', tipo: 'justo', linea: [k, n] });
        }
      }
    }
  }
  return { ded: out, cand, contra: null };
}

// Supone t[idx] = x y propaga con reglas basicas hasta RONDAS_CADENA rondas.
// Devuelve null si no hay contradiccion, o { contra, puestos, rondas }.
function hipotesis(N, t, cf, cc, idx, x) {
  const h = t.slice(); h[idx] = x;
  const puestos = [{ idx, v: x, ronda: 0, tipo: 'hip' }];
  for (let r = 0; r <= RONDAS_CADENA; r++) {
    const a = analizar(N, h, cf, cc, true);
    if (a.contra) return { contra: a.contra, puestos, rondas: r };
    if (r === RONDAS_CADENA || a.ded.size === 0) return null;
    for (const [q, p] of a.ded) { h[q] = p.v; puestos.push({ idx: q, v: p.v, ronda: r + 1, tipo: p.tipo, linea: p.linea }); }
  }
  return null;
}

// Busca casillas que se resuelven suponiendo y descartando. primera=true corta en la primera.
function buscarCadenas(N, t, cf, cc, base, primera = false) {
  const res = [];
  for (const [idx, cd] of base.cand) {
    if (cd.length < 2) continue;
    const elim = []; const quedan = [];
    for (const x of cd) {
      const h = hipotesis(N, t, cf, cc, idx, x);
      if (h) elim.push({ x, ...h }); else { quedan.push(x); if (quedan.length > 1) break; }
    }
    if (quedan.length !== 1) continue;
    const costo = elim.reduce((s, e) => s + 1 + e.rondas, 0) + (elim.length - 1) * 2;
    res.push({ idx, v: quedan[0], elim, costo });
    if (primera) break;
  }
  return res;
}

// Resuelve completo; nivel 1 = solo reglas basicas, nivel 2 = tambien cadenas.
function cierre(N, dadas, cf, cc, usarCupo, nivel = 1) {
  const t = dadas.slice();
  for (;;) {
    const d = analizar(N, t, cf, cc, usarCupo);
    if (d.contra) return null;
    if (d.ded.size === 0) {
      if (nivel < 2 || !t.some((x) => !x)) break;
      const c = buscarCadenas(N, t, cf, cc, d, true);
      if (!c.length) break;
      t[c[0].idx] = c[0].v;
      continue;
    }
    for (const [idx, p] of d.ded) t[idx] = p.v;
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

// ---------- textos de cadenas (suponer y descartar) ----------
const PEGADAS = { T: 'dos Trabajos pegados', R: 'dos Reuniones pegadas', P: 'dos Pausas pegadas' };
const vecinosIdx = (N, q) => {
  const i = Math.floor(q / N), j = q % N, o = [];
  if (j > 0) o.push(q - 1); if (j < N - 1) o.push(q + 1); if (i > 0) o.push(q - N); if (i < N - 1) o.push(q + N);
  return o;
};
const enLinea = (N, [k, n]) => Array.from({ length: N }, (_, m) => (k === 'f' ? n * N + m : m * N + n));

function nombreRel(N, i0, j0, q, ctx) {
  const i = Math.floor(q / N), j = q % N;
  if (i === i0 && j === j0 + 1) return 'la de la derecha';
  if (i === i0 && j === j0 - 1) return 'la de la izquierda';
  if (j === j0 && i === i0 - 1) return 'la de arriba';
  if (j === j0 && i === i0 + 1) return 'la de abajo';
  if (i === i0) return `la de las ${ctx.horas[j]}h`;
  if (j === j0) return `la del ${dia(N, i)}`;
  return `la del ${dia(N, i)} a las ${ctx.horas[j]}h`;
}

function textoContra(N, i0, j0, c, cf, cc, puestos, ctx) {
  if (c.k === 'sin') return `${nombreRel(N, i0, j0, c.idx, ctx)} se quedaría sin opción`;
  if (c.k === 'iguales') {
    const v = puestos.find((p) => p.idx === c.a || p.idx === c.b).v;
    return `quedarían ${PEGADAS[v]}`;
  }
  const [k, n] = c.linea;
  const cupo = k === 'f' ? cf[n] : cc[n];
  if (c.k === 'pasa') return k === 'f' ? `el ${dia(N, n)} se pasaría de su cupo` : `las ${ctx.horas[n]}h se pasarían de su cupo`;
  const sus = cupo === 1 ? 'su Reunión' : `sus ${cupo} Reuniones`;
  return k === 'f' ? `el ${dia(N, n)} no tendría lugar para ${sus}` : `las ${ctx.horas[n]}h no tendrían lugar para ${sus}`;
}

// Casillas supuestas (sin contar la hipotesis) que explican la contradiccion, en orden.
function involucradas(N, e) {
  const porIdx = new Map(e.puestos.map((p) => [p.idx, p]));
  const antes = (qs, ronda) => qs.filter((q) => porIdx.has(q) && porIdx.get(q).ronda < ronda);
  const Rde = (linea, ronda) => antes(enLinea(N, linea), ronda).filter((q) => porIdx.get(q).v === 'R');
  const lindantes = (linea, ronda) => {
    const L = enLinea(N, linea);
    return antes([...new Set(L.concat(L.flatMap((q) => vecinosIdx(N, q))))], ronda);
  };
  const causas = (q) => {
    const p = porIdx.get(q);
    if (p.tipo === 'hip') return [];
    if (p.tipo === 'vecinas') return antes(vecinosIdx(N, q), p.ronda);
    if (p.tipo === 'lleno') return antes(vecinosIdx(N, q), p.ronda).concat(Rde(p.linea, p.ronda));
    return lindantes(p.linea, p.ronda);
  };
  const c = e.contra, INF = 99;
  let raiz;
  if (c.k === 'sin') {
    const i = Math.floor(c.idx / N), j = c.idx % N;
    raiz = antes(vecinosIdx(N, c.idx), INF).concat(Rde(['f', i], INF), Rde(['c', j], INF));
  } else if (c.k === 'iguales') raiz = antes([c.a, c.b], INF);
  else if (c.k === 'pasa') raiz = Rde(c.linea, INF);
  else raiz = lindantes(c.linea, INF);
  const vistos = new Set(); const cola = [...raiz];
  while (cola.length) {
    const q = cola.pop();
    if (vistos.has(q)) continue;
    vistos.add(q);
    cola.push(...causas(q));
  }
  return [...vistos].map((q) => porIdx.get(q)).filter((p) => p.tipo !== 'hip').sort((x, y) => x.ronda - y.ronda || x.idx - y.idx);
}

function textoCadena(N, t, cf, cc, cad, cand, ctx, corto = 0) {
  const i0 = Math.floor(cad.idx / N), j0 = cad.idx % N;
  const vals = new Set(vecinosIdx(N, cad.idx).map((q) => t[q]).filter(Boolean));
  const partes = [];
  cad.elim.slice().sort((x, y) => x.rondas - y.rondas).forEach((e, n) => {
    const inv = involucradas(N, e);
    const contra = textoContra(N, i0, j0, e.contra, cf, cc, e.puestos, ctx);
    const nom = (k) => nombreRel(N, i0, j0, inv[k].idx, ctx);
    let medio = '';
    if (!inv.length && e.x === 'R' && e.contra.k === 'falta') medio = 'les sacaría el lugar a sus vecinas y ';
    else if (inv.length === 1) medio = `${nom(0)} tendría que ser ${NOM[inv[0].v]} y `;
    else if (inv.length === 2 && corto < 2) medio = `${nom(0)} tendría que ser ${NOM[inv[0].v]}, ${nom(1)} ${NOM[inv[1].v]} y `;
    else if (inv.length >= 2 && corto < 3) medio = `${nom(0)} tendría que ser ${NOM[inv[0].v]}, eso arrastra ${inv.length === 2 ? 'otra' : `otras ${inv.length - 1}`} y `;
    else if (inv.length) medio = 'se arma una cadena y ';
    partes.push(`${n === 0 ? 'Si acá fuera' : 'Si fuera'} ${NOM[e.x]}, ${medio}${contra}.`);
  });
  for (const y of K) {
    if (y === cad.v || cand.includes(y)) continue;
    if (vals.has(y)) partes.push(corto >= 1 ? `${NOM[y]} ya está al lado.` : `${NOM[y]} no, porque tiene ${NOM[y]} al lado.`);
    else {
      const llena = (() => { let c = 0; for (let m = 0; m < N; m++) if (t[i0 * N + m] === 'R') c++; return c === cf[i0]; })();
      partes.push(llena ? `Reunión no, porque el ${dia(N, i0)} ya completó su cupo.` : `Reunión no, porque las ${ctx.horas[j0]}h ya completaron su cupo.`);
    }
  }
  partes.push(`Queda ${NOM[cad.v]}.`);
  const s = partes.join(' ');
  if (s.length > 200 && corto < 3) return textoCadena(N, t, cf, cc, cad, cand, ctx, corto + 1);
  return s;
}

// ---------- trazado de pasos ----------
function trazar(N, dadas, cf, cc, ctx, nivel = 2) {
  const t = dadas.slice();
  const pasos = []; const disp = [];
  let sandw = null;
  while (t.some((x) => !x)) {
    const d = analizar(N, t, cf, cc, true);
    if (d.contra) return null;
    if (sandw === null) sandw = [...d.ded.values()].filter((p) => p.tipo === 'vecinas').length;
    let paso;
    if (d.ded.size) {
      disp.push(d.ded.size);
      let mejor = null;
      for (const [idx, p] of d.ded) {
        if (!mejor || RANGO[p.tipo] < RANGO[mejor.p.tipo] || (RANGO[p.tipo] === RANGO[mejor.p.tipo] && idx < mejor.idx)) mejor = { idx, p };
      }
      paso = { i: Math.floor(mejor.idx / N), j: mejor.idx % N, v: mejor.p.v, tipo: mejor.p.tipo, linea: mejor.p.linea };
      paso.porque = textoPaso(N, t, cf, cc, paso, ctx);
    } else {
      if (nivel < 2) return null;
      const cs = buscarCadenas(N, t, cf, cc, d);
      if (!cs.length) return null;
      disp.push(cs.length);
      let mejor = null;
      for (const c of cs) {
        const txt = textoCadena(N, t, cf, cc, c, d.cand.get(c.idx), ctx);
        const costo = c.costo + (txt.length > 200 ? 100 : 0) + txt.length / 1000;
        if (!mejor || costo < mejor.costo) mejor = { c, txt, costo };
      }
      const { c } = mejor;
      paso = { i: Math.floor(c.idx / N), j: c.idx % N, v: c.v, tipo: 'cadena', rondas: Math.max(...c.elim.map((e) => e.rondas)), porque: mejor.txt };
    }
    pasos.push(paso);
    t[paso.i * N + paso.j] = paso.v;
  }
  return { pasos, disp, sandw: sandw || 0 };
}

function medir(N, nDadas, tr) {
  const n = tr.pasos.length;
  const triv = tr.pasos.filter((p) => p.tipo === 'vecinas').length;
  const cad = tr.pasos.filter((p) => p.tipo === 'cadena').length;
  const cupo = n - triv - cad;
  const ma = tr.disp.reduce((a, b) => a + b, 0) / tr.disp.length;
  const g = nDadas / (N * N);
  // primeros pasos: cuantos de los primeros 6 no son triviales
  const arranque = tr.pasos.slice(0, 6).filter((p) => p.tipo !== 'vecinas').length;
  const score = 1.5 * (1 - g) + 1.5 * (cupo / n) + 5 * (cad / n) + 0.15 * cad + 1 / ma + 0.1 * arranque - 0.08 * tr.sandw;
  return { triv, cupo, cad, fTriv: triv / n, ma, arranque, sandw: tr.sandw, score };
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

// Saca dadas mientras el solver (del nivel pedido) siga resolviendo todo.
// Primero intenta sacar las que dejan casillas "sandwich" (entre dos colores distintos).
function minimizar(N, desde, cf, cc, rng, usarCupo, nivel = 1, objetivo = 0, sinSandw = false) {
  let p = desde.slice();
  let n = p.filter(Boolean).length;
  const sandwDe = (idx) => {
    // cuantas vecinas vacias de idx quedan con dos colores distintos alrededor gracias a idx
    let c = 0;
    for (const q of vecinosIdx(N, idx)) {
      if (p[q]) continue;
      const S = new Set(vecinosIdx(N, q).map((x) => p[x]).filter(Boolean));
      if (S.size >= 2) c++;
    }
    return c;
  };
  const orden = shuffle([...Array(N * N).keys()].filter((i) => p[i]), rng);
  orden.sort((a, b) => sandwDe(b) - sandwDe(a));
  for (const idx of orden) {
    if (n <= objetivo) break;
    if (sinSandw && new Set(vecinosIdx(N, idx).map((x) => p[x]).filter(Boolean)).size >= 2) continue;
    const q = p.slice(); q[idx] = null;
    if (cierre(N, q, cf, cc, usarCupo, nivel)) { p = q; n--; }
  }
  return p;
}

// Arma dadas desde cero agregando casillas de la solucion que no dejen casillas
// "sandwich" (vacias entre dos colores distintos), hasta que el solver basico resuelva todo.
function construirDadas(N, s, cf, cc, rng) {
  const p = new Array(N * N).fill(null);
  const orden = shuffle([...Array(N * N).keys()], rng);
  const nuevosSandw = (idx) => {
    let c = 0;
    for (const q of vecinosIdx(N, idx)) {
      if (p[q]) continue;
      const S = new Set(vecinosIdx(N, q).map((x) => p[x]).filter(Boolean));
      if (S.size < 2 && !S.has(s[idx]) && S.size === 1) c++;
    }
    return c;
  };
  for (let n = 0; n < N * N; n++) {
    if (n >= N && cierre(N, p, cf, cc, true, 1)) return p;
    let mejor = -1, mv = Infinity;
    for (const idx of orden) {
      if (p[idx]) continue;
      const v = nuevosSandw(idx);
      if (v < mv) { mv = v; mejor = idx; if (v === 0) break; }
    }
    p[mejor] = s[mejor];
    // rotar el orden para no amontonar
    orden.push(orden.splice(orden.indexOf(mejor), 1)[0]);
  }
  return p;
}

const aDadas = (N, p) => { const o = []; p.forEach((v, idx) => { if (v) o.push([Math.floor(idx / N), idx % N, v]); }); return o; };

function construirNivel(N, sol, p, cf, cc, ctx) {
  const tr = trazar(N, p, cf, cc, ctx, 2);
  if (!tr) return null;
  const nDadas = p.filter(Boolean).length;
  if (tr.pasos.some((x) => x.porque.length > 200)) return null;
  // Regla de pistas: si en algún momento hace falta un "si fuera…", el candidato no sirve.
  const prueba = { dadas: aDadas(N, p), solucion: Array.from({ length: N }, (_, i) => sol.slice(i * N, i * N + N).join('')),
    cupoFilas: cf, cupoCols: cc, dias: DIAS_DE(N), horas: HORAS_DE(N) };
  if (!revisarNivel(prueba).ok) return null;
  return { sol, p, cf, cc, tr, nDadas, m: medir(N, nDadas, tr) };
}

function nivelTutorial(N, rng, objetivo, conCupo, ctx) {
  for (let it = 0; it < 5000; it++) {
    const { s, cf, cc } = solucionAleatoria(N, rng);
    const p = minimizar(N, s, cf, cc, rng, conCupo, 1, objetivo);
    if (p.filter(Boolean).length > objetivo + 1) continue;
    const nv = construirNivel(N, s, p, cf, cc, ctx);
    if (!nv) continue;
    if (nv.m.cad > 0) continue;
    if (!conCupo && nv.m.cupo > 0) continue;
    if (conCupo && (nv.m.cupo < 2 || nv.m.sandw > 3)) continue;
    return nv;
  }
  throw new Error('no se pudo generar tutorial');
}

// Exigencias segun la dificultad buscada (f de 0 a 1), el mundo y el tamano del tablero.
function exigencias(id, N, f) {
  const adv = id >= 6;
  if (adv) f = Math.max(f, 0.5);
  const cad0 = adv ? 0 : [0, 0.4, 0.3, 0.2, 0.12][id] ?? 0.08;
  const minCad = f < cad0 ? 0 : 1 + Math.floor(((f - cad0) / (1 - cad0)) * (1 + Math.min(4, N - 4)) * 0.75);
  return {
    minCupo: adv ? Math.min(7, 4 + Math.floor(f * 3)) : N <= 5 ? Math.min(N - 1, 2 + Math.floor(f * 4)) : Math.min(6, 2 + Math.floor(f * 5)),
    minCad,
    maxTriv: 0.76 - 0.01 * (Math.min(id, 6) - 1) - 0.2 * f,
    maxSandw: f < 0.15 ? 3 : f < 0.5 ? 2 : 1,
    maxG: adv ? 0.24 - 0.1 * f : 0.34 - 0.16 * f,
  };
}

// ---------- tabla de mundos (pisos) ----------
// Agregar un piso = agregar una fila. Los pisos sin fila usan configMundo() por defecto.
//  tam: rango de tamanos de tablero del piso (cada nivel elige el suyo, ver planNivel).
//  cols: largo de la semana en el mapa calendario (tema del piso, no depende del tablero).
const NIVELES_POR_MUNDO = 30;
const TAM_MIN = 5;           // no hay tableros mas chicos que 5×5
const TAM_MAX = 9;           // tablero mas grande que usamos (GAPS ya trae 10, pero 10x10 no se genera en tiempo razonable)
// Los pisos son MESES: largo como el calendario real, semanas siempre lunes a domingo (7 columnas).
// adv: dificultad avanzada (desde junio): pocas dadas, mucho cupo y cadena, serrucho sin respiros faciles.
const MUNDOS = [
  { id: 1, nombre: 'Inducción', sub: 'Lunes a viernes. Como corresponde.', tam: [5, 6], cols: 7, total: 31 },
  { id: 2, nombre: 'Sábados de desarrollo personal', sub: 'Ahora la semana tiene seis días.', tam: [5, 7], cols: 7, total: 28 },
  { id: 3, nombre: 'Abolimos el fin de semana', sub: 'El domingo también se abolió.', tam: [5, 7], cols: 7, total: 31 },
  { id: 4, nombre: 'Sprint continuo', sub: 'Después del domingo, lunes. Sin nada raro.', tam: [6, 8], cols: 7, total: 30 },
  { id: 5, nombre: 'Jornada completa', sub: 'De 9 a 17. Voluntariamente.', tam: [6, 8], cols: 7, total: 31 },
  { id: 6, nombre: 'Cierre fiscal', sub: 'Los números cierran. Vos no.', tam: [6, 7], cols: 7, total: 30, adv: true },
  { id: 7, nombre: 'Auditoría', sub: 'Todo lo que hiciste quedó registrado.', tam: [6, 7], cols: 7, total: 31, adv: true },
  { id: 8, nombre: 'Reestructuración', sub: 'Tu puesto cambió de nombre. Y de piso.', tam: [6, 7], cols: 7, total: 31, adv: true },
  { id: 9, nombre: 'Semana de la cultura organizacional', sub: 'La asistencia es voluntaria. Y obligatoria.', tam: [6, 7], cols: 7, total: 30, adv: true },
  { id: 10, nombre: 'Evaluación anual', sub: 'Cumpliste las expectativas. Las de otro.', tam: [6, 7], cols: 7, total: 31, adv: true },
  { id: 11, nombre: 'Planificación del año próximo', sub: 'Lo mismo, con más entusiasmo.', tam: [6, 7], cols: 7, total: 30, adv: true },
  { id: 12, nombre: 'Fiesta de fin de año obligatoria', sub: 'Brindis a las 18. Presentismo a las 18:01.', tam: [6, 7], cols: 7, total: 31, adv: true },
  // Año 2 (contrato efectivo): mismos tamaños que los meses avanzados, más los días con plazo de entrega (ver plazosDe).
  { id: 13, nombre: 'Renovación de contrato', sub: 'Mismo puesto. Más controles.', tam: [6, 7], cols: 7, total: 31, adv: true },
  { id: 14, nombre: 'Política de entregas', sub: 'Lo que no se entrega, no existió.', tam: [6, 7], cols: 7, total: 28, adv: true },
  { id: 15, nombre: 'Onboarding de los nuevos', sub: 'Ahora el ejemplo sos vos.', tam: [6, 7], cols: 7, total: 31, adv: true },
  { id: 16, nombre: 'Reunión para planificar reuniones', sub: 'La agenda de la agenda.', tam: [6, 7], cols: 7, total: 30, adv: true },
  { id: 17, nombre: 'Clima laboral', sub: 'Soleado, con chances de reestructuración.', tam: [6, 7], cols: 7, total: 31, adv: true },
  { id: 18, nombre: 'Semestre de la productividad', sub: 'Medimos todo. Hasta esto.', tam: [6, 7], cols: 7, total: 30, adv: true },
  { id: 19, nombre: 'Vacaciones de invierno (opcionales)', sub: 'Opcionales para el algoritmo.', tam: [6, 7], cols: 7, total: 31, adv: true },
  { id: 20, nombre: 'Bonos anuales (decorativos)', sub: 'Se ven muy bien en el escritorio.', tam: [6, 7], cols: 7, total: 31, adv: true },
  { id: 21, nombre: 'Transformación digital', sub: 'Ahora el error está en la nube.', tam: [6, 7], cols: 7, total: 30, adv: true },
  { id: 22, nombre: 'Encuesta de satisfacción', sub: 'Es anónima. Más o menos.', tam: [6, 7], cols: 7, total: 31, adv: true },
  { id: 23, nombre: 'Plan estratégico', sub: 'Lo mismo, pero con diapositivas.', tam: [6, 7], cols: 7, total: 30, adv: true },
  { id: 24, nombre: 'Segundo brindis obligatorio', sub: 'Mismo brindis. Un año más.', tam: [6, 7], cols: 7, total: 31, adv: true },
];
const ANO2 = 13; // primer mes del año 2: desde acá hay días con plazo de entrega
const SUB_RELLENO = ['Otro piso. Mismo sueldo.', 'El ascensor no para acá. Subí por la escalera.', 'Piso nuevo, políticas nuevas, vos igual.'];
function configMundo(id) {
  const fila = MUNDOS.find((m) => m.id === id);
  if (fila) return { ...fila };
  const lo = Math.min(TAM_MAX - 2, 6 + Math.floor((id - 6) / 3));
  return { id, nombre: `Piso ${id}`, sub: SUB_RELLENO[id % SUB_RELLENO.length], tam: [lo, TAM_MAX], cols: 7, total: NIVELES_POR_MUNDO };
}

// semilla de 32 bits a partir de un texto (FNV-1a)
function semilla(txt) {
  let h = 0x811c9dc5;
  for (let i = 0; i < txt.length; i++) { h ^= txt.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return h >>> 0;
}
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const DIAS_DE = (N) => Array.from({ length: N }, (_, i) => DIAS_ABR[i % 7]);
const HORAS_DE = (N) => Array.from({ length: N }, (_, k) => String(9 + k));

// Evaluacion de desempeno (evento mensual): una vez por piso, el dia 28 (domingo, cierre de la 4ta semana;
// o de la ultima semana completa si el piso es mas corto). Es el unico dia con tablero de 9x9.
function evalDe(cfg) {
  const semanasCompletas = Math.floor(cfg.total / cfg.cols);
  if (semanasCompletas < 2) return -1;
  return Math.min(4, semanasCompletas) * cfg.cols - 1;
}
// Tamano del tablero de la evaluacion segun el mes: 1-3 -> 7x7, 4-5 -> 8x8, 6-12 -> 9x9.
const tamEval = (id) => (id <= 3 ? 7 : id <= 5 ? 8 : 9);
const TAM_NORMAL_MAX = 8;   // fuera de la evaluacion no hay tableros de 9x9
const MAX_8_SEMANA = 2;     // en meses avanzados, como mucho dos 8x8 por semana (lunes a domingo)

// Dias (columna dentro de la semana) con tablero de 8x8 en un mes avanzado: 1 o 2 por semana, hacia el final
// de la semana, sin tocar el dia de la evaluacion. Funcion pura de (piso, semana).
function dias8(cfg, w) {
  if (!cfg.adv) return [];
  const rng = mulberry32(semilla(`ocho-${cfg.id}-${w}`));
  const ev = evalDe(cfg);
  const libres = [3, 4, 5, 6].filter((d) => w * cfg.cols + d !== ev && w * cfg.cols + d < cfg.total);
  const n = Math.min(libres.length, 1 + (rng() < 0.5 ? 1 : 0), MAX_8_SEMANA);
  const out = [];
  while (out.length < n) out.push(libres.splice(Math.floor(rng() * libres.length), 1)[0]);
  return out;
}

// Plan de un nivel (funcion pura de piso y posicion): tamano del tablero y dificultad de deduccion.
// Serrucho semanal: el lunes es un respiro y sube hasta el ultimo dia de la fila; cada semana
// arranca y termina un poco mas arriba. El tamano es parte del serrucho, pero con azar sembrado:
// a veces un tablero un punto mas grande temprano ("sorpresa", con deduccion mas suave), a veces uno chico
// tarde ("respiro") y una vez por piso la "evaluacion" por encima del rango (9x9 solo ahi).
function planNivel(cfg, k) {
  const { id, cols, total } = cfg;
  const [lo, hi] = cfg.tam;
  if (id === 1 && k < 2) return { N: Math.max(TAM_MIN, lo), q: 0, evento: 'tutorial', conCupo: k === 1 };
  if (id === ANO2 && k === 2) return { N: 6, q: 0, evento: '' }; // primera entrega con plazo: 6x6 suave
  const semanas = Math.ceil(total / cols);
  const w = Math.floor(k / cols), d = k % cols;
  const t = d / (cols - 1), fw = semanas > 1 ? w / (semanas - 1) : 0;
  const rng = mulberry32(semilla(`plan-${id}-${k}`));
  const valle = 0.01 + 0.42 * fw, pico = Math.min(1, 0.55 + 0.45 * fw);
  let c = clamp(valle + (pico - valle) * t + (rng() - 0.5) * 0.02, 0, 1);
  if (cfg.adv) c = 0.35 + 0.65 * c; // avanzado: el lunes ya no es un respiro
  if (k === evalDe(cfg)) return { N: tamEval(id), q: c, evento: 'evaluacion' };
  const span = hi - lo + 1;
  const base = 0.6 * t + 0.4 * fw;
  const N0 = lo + clamp(Math.floor((base + (rng() - 0.5) * 0.4) * span), 0, span - 1);
  const r = rng();
  const esperado = lo + base * (span - 1);
  if (dias8(cfg, w).includes(d)) return { N: 8, q: clamp(c - 0.12 * (8 - esperado), 0, 1), evento: '' };
  const tope = cfg.adv ? hi : Math.min(hi, TAM_NORMAL_MAX); // los 8x8 de meses avanzados salen de dias8
  if (t <= 0.5 && r < 0.13 && N0 < tope) return { N: N0 + 1, q: clamp(c - (cfg.adv ? 0.12 : 0.3), 0, 1), evento: 'sorpresa' };
  if (t > 0.5 && d < cols - 1 && r > 0.87 && N0 > lo) return { N: lo, q: cfg.adv ? c * 0.85 : c * 0.6, evento: 'respiro' };
  const N = Math.min(N0, TAM_NORMAL_MAX);
  // si salio mas grande (o chico) de lo esperado, compensa un poco con la deduccion
  return { N, q: clamp(c - 0.12 * (N - esperado), 0, 1), evento: '' };
}

// Genera un nivel: funcion pura de (piso, posicion, intento). Arma candidatos con la semilla del
// nivel y elige el que mas se acerca a la dificultad pedida (cuantil q de los candidatos).
const LOTE = 8; // soluciones por tanda de candidatos
function generarNivel(cfg, k, intento = 0) {
  const plan = planNivel(cfg, k);
  const { N } = plan;
  const ctx = { horas: HORAS_DE(N) };
  const rng = mulberry32(semilla(`nivel-${cfg.id}-${k + 1}-${intento}`));
  if (plan.evento === 'tutorial') {
    const objetivo = Math.round(N * N * (plan.conCupo ? 0.4 : 0.48));
    return { plan, nv: nivelTutorial(N, rng, objetivo, plan.conCupo, ctx) };
  }
  const ex = exigencias(cfg.id, N, plan.q);
  const cumple = (nv, r) => {
    if (nv.m.cupo < ex.minCupo || nv.m.cad < ex.minCad) return r >= 3;
    if (nv.nDadas > ex.maxG * N * N * (1 + 0.15 * r)) return false;
    if (nv.m.sandw > ex.maxSandw + r) return false;
    if (nv.m.fTriv > ex.maxTriv + 0.04 * r) return false;
    return true;
  };
  const cands = [];
  const vistos = new Set();
  for (let tanda = 0; tanda < 6; tanda++) {
    for (let s0 = 0; s0 < LOTE; s0++) {
      const { s, cf, cc } = solucionAleatoria(N, rng);
      // A: reglas basicas, sin sandwiches nuevos. B: ademas cadenas. C: B sin la traba de sandwiches.
      const pA = minimizar(N, construirDadas(N, s, cf, cc, rng), cf, cc, rng, true, 1, 0, true);
      const pB = minimizar(N, pA, cf, cc, rng, true, 2, 0, true);
      const pC = minimizar(N, pB, cf, cc, rng, true, 2, 0, false);
      for (const pp of [pA, pB, pC]) {
        const key = s.join('') + pp.map((x) => x || '.').join('');
        if (vistos.has(key)) continue;
        vistos.add(key);
        const nv = construirNivel(N, s, pp, cf, cc, ctx);
        if (nv) cands.push(nv);
      }
    }
    const razonables = cands.filter((nv) => nv.nDadas / (N * N) <= 0.4).map((nv) => nv.m.score).sort((x, y) => x - y);
    if (!razonables.length) continue;
    const objetivo = razonables[Math.round(plan.q * (razonables.length - 1))];
    // tolerancia: en las primeras tandas solo acepta candidatos cerca del objetivo
    const tol = tanda < 4 ? 0.08 * (razonables[razonables.length - 1] - razonables[0]) : Infinity;
    // con pocas tandas solo acepta sin relajar mucho; en la ultima, lo que haya
    const maxRelajo = tanda < 2 ? 0 : tanda < 5 ? 2 : 6;
    for (let relajo = 0; relajo <= maxRelajo; relajo++) {
      let mejor = null, dmin = Infinity;
      for (const nv of cands) {
        if (!cumple(nv, relajo)) continue;
        const dd = Math.abs(nv.m.score - objetivo);
        if (dd < dmin) { dmin = dd; mejor = nv; }
      }
      if (mejor && dmin <= tol) return { plan, nv: mejor, relajo, tandas: tanda + 1 };
    }
  }
  throw new Error(`piso ${cfg.id} nivel ${k + 1}: no se encontro candidato`);
}

function generarMundo(cfg, usadas) {
  const niveles = [];
  for (let k = 0; k < cfg.total; k++) {
    let r = null;
    // si (muy raro) repite una solucion de otro nivel, se prueba con el intento siguiente
    for (let intento = 0; !r || usadas.has(r.plan.N + r.nv.sol.join('')); intento++) r = generarNivel(cfg, k, intento);
    usadas.add(r.plan.N + r.nv.sol.join(''));
    if (r.relajo > 1) console.warn(`  piso ${cfg.id} nivel ${k + 1}: exigencias relajadas (${r.relajo})`);
    niveles.push(r);
  }
  // dificultad por terciles de un puntaje combinado (deduccion + tamano)
  const comb = (r) => r.nv.m.score + 0.6 * (r.plan.N - cfg.tam[0]);
  const orden = niveles.map(comb).sort((a, b) => a - b);
  const t1 = orden[Math.floor(cfg.total / 3)], t2 = orden[Math.floor((2 * cfg.total) / 3)];
  const salida = niveles.map((r, k) => {
    let dif = comb(r) < t1 ? 'facil' : comb(r) < t2 ? 'medio' : 'dificil';
    return aSalida(cfg, r, k, dif);
  });
  console.log(`  piso ${cfg.id}: ` + niveles.map((r) => `${r.plan.N}:${r.nv.nDadas}d/${r.nv.m.cad}k`).join(' '));
  const tams = salida.map((nv) => nv.tamano);
  return {
    id: cfg.id, nombre: cfg.nombre, sub: cfg.sub, cols: cfg.cols,
    tamMin: Math.min(...tams), tamMax: Math.max(...tams), tamRango: cfg.tam,
    niveles: salida,
  };
}

// ---------- Días con plazo de entrega (año 2) ----------
// Función pura de (mes, día, nivel). No cambia la solución: solo agrega { eje: 'f'|'c', i, s } (fila o columna, segundos).
// Mes 1 del año 2: una agenda por semana (la primera, el día 3); desde el mes 2, dos por semana; desde el 7, tres.
// Columnas (horas) desde el mes 4; dos plazos en la misma agenda desde el mes 4 (a veces) y el 7 (siempre).
// Los días cambian de semana a semana para que no queden todos en la misma columna del calendario.
const PATRON_DIAS = [[2], [1], [3], [4], [1]];                       // mes 1: mié, mar, jue, vie, mar
const PATRON_2 = [[1, 3], [2, 4], [0, 3], [1, 4], [2, 5]];
const PATRON_3 = [[0, 2, 4], [1, 3, 5], [0, 3, 5], [1, 2, 4], [0, 2, 5]];
// Días de la semana w con plazo: los del patrón; si ese día es la evaluación o un 8x8, se corre al más cercano que sirva.
function diasPlazo(cfg, w) {
  const idx = cfg.id - ANO2 + 1;
  const tabla = idx === 1 ? PATRON_DIAS : idx < 7 ? PATRON_2 : PATRON_3;
  const desfase = idx === 1 ? 0 : idx % tabla.length;
  const sirve = (d) => { const k = w * cfg.cols + d; if (d < 0 || d >= cfg.cols || k >= cfg.total) return false; const pl = planNivel(cfg, k); return pl.evento !== 'evaluacion' && pl.N < 8; };
  const out = [];
  for (const d0 of tabla[(w + desfase) % tabla.length]) {
    const d = [0, 1, -1, 2, -2, 3, -3].map((x) => d0 + x).find((x) => sirve(x) && !out.includes(x));
    if (d !== undefined) out.push(d);
  }
  return out;
}
function plazosDe(cfg, k, nv) {
  if (cfg.id < ANO2 || nv.evento === 'evaluacion' || nv.tamano >= 8) return null;
  const idx = cfg.id - ANO2 + 1, w = Math.floor(k / cfg.cols), d = k % cfg.cols;
  if (!diasPlazo(cfg, w).includes(d)) return null;
  const rng = mulberry32(semilla(`plazo-${cfg.id}-${k}`));
  const N = nv.tamano, dadas = new Set(nv.dadas.map(([r, c]) => r * N + c));
  const vacias = (eje, i) => Array.from({ length: N }, (_, j) => (eje === 'f' ? i * N + j : j * N + i)).filter((x) => !dadas.has(x)).length;
  const cant = idx >= 7 ? 2 : idx >= 4 && rng() < 0.5 ? 2 : 1;
  const factor = idx === 1 ? 1.4 : idx < 4 ? 1.2 : idx < 7 ? 1 : 0.85;
  const out = [];
  for (let n = 0; n < cant; n++) {
    const eje = idx >= 4 && (n === 1 || rng() < 0.4) ? 'c' : 'f';
    // Líneas con más casillas para completar (sin repetir), elegidas con la semilla
    const opciones = Array.from({ length: N }, (_, i) => ({ i, v: vacias(eje, i) }))
      .filter((o) => o.v >= N - 2 && !out.some((p) => p.eje === eje && p.i === o.i));
    if (!opciones.length) continue;
    const o = opciones[Math.floor(rng() * opciones.length)];
    const s = Math.round((N * N * 2.5 * factor * (n ? 1.7 : 1)) / 5) * 5;
    out.push({ eje, i: o.i, s });
  }
  return out.length ? out : null;
}

function aSalida(cfg, r, k, dif) {
    const { nv, plan } = r;
    const N = plan.N;
    if (plan.evento === 'tutorial') dif = 'facil';
    if (plan.evento === 'evaluacion') dif = 'dificil';
    const o = {
      id: `${cfg.id}-${k + 1}`, n: k + 1, tamano: N, dias: DIAS_DE(N), horas: HORAS_DE(N), dificultad: dif,
    };
    if (plan.evento && plan.evento !== 'tutorial') o.evento = plan.evento;
    Object.assign(o, {
      dadas: aDadas(N, nv.p),
      solucion: Array.from({ length: N }, (_, i) => nv.sol.slice(i * N, i * N + N).join('')),
      cupoFilas: nv.cf, cupoCols: nv.cc,
      pasos: nv.tr.pasos.map((p) => ({ r: p.i, c: p.j, v: p.v, tipo: p.tipo === 'vecinas' ? 'trivial' : p.tipo === 'cadena' ? 'cadena' : 'cupo', porque: p.porque })),
    });
    const plazos = plazosDe(cfg, k, o);
    if (plazos) o.plazos = plazos;
    return o;
}

// Uso: node tools/generar-niveles.mjs [cantidad de pisos]   |   --reparar   |   --replan
const ARCHIVO = join(RAIZ, 'data', 'niveles.json');
const t0 = Date.now();
// --replan: regenera solo los niveles cuyo tamano o evento cambio respecto del plan actual (planNivel); el resto
// queda byte a byte igual. Los niveles que no cumplen la regla de pistas se descartan en generarNivel como siempre.
function tablaTamanos(datos) {
  console.log('\nTamanos por mes (cantidad de tableros):');
  let total9 = 0;
  for (const m of datos.mundos) {
    const cnt = {};
    for (const nv of m.niveles) cnt[nv.tamano] = (cnt[nv.tamano] || 0) + 1;
    total9 += cnt[9] || 0;
    const ev = m.niveles.find((nv) => nv.evento === 'evaluacion');
    const sem = [];
    for (let i = 0; i < m.niveles.length; i += m.cols) sem.push(m.niveles.slice(i, i + m.cols).filter((nv) => nv.tamano === 8 && nv.evento !== 'evaluacion').length);
    console.log(`  mes ${String(m.id).padStart(2)}: ` + Object.keys(cnt).sort().map((t) => `${t}x${t}=${cnt[t]}`).join('  ').padEnd(44) + ` evaluacion=${ev ? ev.tamano + 'x' + ev.tamano : '-'}  8x8/semana=[${sem.join(',')}]`);
  }
  console.log(`  tableros de 9x9 en el ano: ${total9}`);
}
if (process.argv.includes('--replan')) {
  const datos = JSON.parse(readFileSync(ARCHIVO));
  const usadas = new Set();
  for (const m of datos.mundos) for (const nv of m.niveles) usadas.add(nv.tamano + nv.solucion.join(''));
  let n = 0, renombrados = 0;
  for (const m of datos.mundos) {
    const cfg = configMundo(m.id);
    m.niveles = m.niveles.map((viejo, k) => {
      const plan = planNivel(cfg, k);
      const evNuevo = plan.evento === 'tutorial' ? '' : plan.evento;
      if (viejo.tamano === plan.N && (viejo.evento || '') === evNuevo) return viejo;
      if (viejo.tamano === plan.N && viejo.evento === 'jefe' && evNuevo === 'evaluacion') { renombrados++; return { ...viejo, evento: 'evaluacion', dificultad: 'dificil' }; }
      usadas.delete(viejo.tamano + viejo.solucion.join(''));
      let r = null;
      for (let intento = 1; !r; intento++) {
        if (intento > 60) throw new Error(`${viejo.id}: no se encontró reemplazo`);
        try { r = generarNivel(cfg, k, intento); } catch (e) { r = null; continue; }
        if (usadas.has(r.plan.N + r.nv.sol.join(''))) r = null;
      }
      usadas.add(r.plan.N + r.nv.sol.join(''));
      n++;
      const dif = r.plan.evento === 'evaluacion' ? 'dificil' : r.plan.q < 0.34 ? 'facil' : r.plan.q < 0.67 ? 'medio' : 'dificil';
      console.log(`  ${viejo.id}: ${viejo.tamano}x${viejo.tamano}${viejo.evento ? ' ' + viejo.evento : ''} -> ${r.plan.N}x${r.plan.N}${evNuevo ? ' ' + evNuevo : ''}`);
      return aSalida(cfg, r, k, dif);
    });
    const tams = m.niveles.map((nv) => nv.tamano);
    m.tamMin = Math.min(...tams); m.tamMax = Math.max(...tams); m.tamRango = cfg.tam;
  }
  writeFileSync(ARCHIVO, JSON.stringify(datos, null, 1) + '\n');
  console.log(`${n} niveles regenerados, ${renombrados} renombrados, en ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  tablaTamanos(datos);
} else if (process.argv.includes('--solo')) {
  // --solo 6-19,10-26: regenera SOLO esos niveles (mismo tamaño y evento), exigiendo una apertura lógica:
  // las primeras 5 pistas tienen que salir mirando vecinas o un cupo, nunca un "si fuera…". El resto queda igual.
  const { crearAyuda } = await import('../src/js/pistas.js');
  const ids = (process.argv[process.argv.indexOf('--solo') + 1] || '').split(',').filter(Boolean);
  const SIMPLE = new Set(['sandwich', 'lleno', 'justo']);
  const recorrido = (nv, dias, horas) => {
    const n = nv.solucion.length, G = Array.from({ length: n }, () => Array(n).fill(''));
    for (const [r, c, v] of nv.dadas) G[r][c] = v;
    const A = crearAyuda(nv, dias, horas), tipos = [];
    for (let s = 0; s < n * n; s++) { const h = A.buscar(G); if (!h) break; tipos.push(h.tipo); G[h.r][h.c] = h.v; }
    return { abre: tipos.slice(0, 5).every((x) => SIMPLE.has(x)), duros: tipos.filter((x) => !SIMPLE.has(x)).length };
  };
  const datos = JSON.parse(readFileSync(ARCHIVO));
  const usadas = new Set();
  for (const m of datos.mundos) for (const nv of m.niveles) usadas.add(nv.tamano + nv.solucion.join(''));
  for (const m of datos.mundos) {
    const cfg = configMundo(m.id);
    m.niveles = m.niveles.map((viejo, k) => {
      if (!ids.includes(viejo.id)) return viejo;
      const antes = recorrido(viejo, viejo.dias || m.dias, viejo.horas || m.horas);
      let mejor = null;
      for (let intento = 100; intento < 400; intento++) {
        let r; try { r = generarNivel(cfg, k, intento); } catch (e) { continue; }
        if (!r || r.plan.N !== viejo.tamano || usadas.has(r.plan.N + r.nv.sol.join(''))) continue;
        const nuevo = aSalida(cfg, r, k, viejo.dificultad);
        if ((nuevo.evento || '') !== (viejo.evento || '')) continue;
        const ev = recorrido(nuevo, nuevo.dias || m.dias, nuevo.horas || m.horas);
        if (!ev.abre || ev.duros < 1) continue; // apertura lógica, pero que siga teniendo su parte difícil
        const d = Math.abs(ev.duros - antes.duros);
        if (!mejor || d < mejor.d) mejor = { d, nuevo, ev, r };
        if (d === 0) break;
      }
      if (!mejor) throw new Error(`${viejo.id}: no se encontró reemplazo con buena apertura`);
      usadas.add(mejor.r.plan.N + mejor.r.nv.sol.join(''));
      console.log(`  ${viejo.id}: ${viejo.tamano}x${viejo.tamano} reemplazado (difíciles: ${antes.duros} -> ${mejor.ev.duros}, apertura lógica)`);
      return mejor.nuevo;
    });
  }
  writeFileSync(ARCHIVO, JSON.stringify(datos, null, 1) + '\n');
} else if (process.argv.includes('--plazos')) {
  // --plazos: recalcula solo los días con plazo (no toca soluciones ni dadas).
  const datos = JSON.parse(readFileSync(ARCHIVO));
  for (const m of datos.mundos) {
    const cfg = configMundo(m.id);
    m.niveles.forEach((nv, k) => { delete nv.plazos; const pl = plazosDe(cfg, k, nv); if (pl) nv.plazos = pl; });
  }
  writeFileSync(ARCHIVO, JSON.stringify(datos, null, 1) + '\n');
  for (const m of datos.mundos) { const c = m.niveles.filter((nv) => nv.plazos); if (c.length) console.log(`  mes ${m.id}: ${c.map((nv) => nv.n + (nv.plazos.length > 1 ? '×2' : '')).join(' ')}`); }
} else if (process.argv.includes('--agregar')) {
  // --agregar N: deja intactos los meses que ya existen y genera los que faltan hasta el mes N (p. ej. el año 2).
  const hasta = +process.argv[process.argv.indexOf('--agregar') + 1] || MUNDOS.length;
  const datos = JSON.parse(readFileSync(ARCHIVO));
  const usadas = new Set();
  for (const m of datos.mundos) for (const nv of m.niveles) usadas.add(nv.tamano + nv.solucion.join(''));
  const desde = parseInt(process.argv.find((a) => /^--desde=/.test(a))?.split('=')[1] || datos.mundos.length + 1, 10);
  for (let id = desde; id <= hasta; id++) {
    const mundo = generarMundo(configMundo(id), usadas);
    datos.mundos[id - 1] = mundo;
    writeFileSync(ARCHIVO, JSON.stringify(datos, null, 1) + '\n'); // se guarda mes a mes
  }
  console.log(`meses ${desde}-${hasta} agregados en ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  tablaTamanos(datos);
} else if (process.argv.includes('--reparar')) {
  const datos = JSON.parse(readFileSync(ARCHIVO));
  const usadas = new Set();
  for (const m of datos.mundos) for (const nv of m.niveles) usadas.add(nv.tamano + nv.solucion.join(''));
  let n = 0;
  for (const m of datos.mundos) {
    const cfg = configMundo(m.id);
    m.niveles = m.niveles.map((viejo, k) => {
      if (revisarNivel({ ...viejo, dias: viejo.dias || m.dias, horas: viejo.horas || m.horas }).ok) return viejo;
      let r = null;
      for (let intento = 1; !r; intento++) {
        if (intento > 60) throw new Error(`${viejo.id}: no se encontró reemplazo`);
        try { r = generarNivel(cfg, k, intento); } catch (e) { r = null; continue; }
        if (usadas.has(r.plan.N + r.nv.sol.join(''))) r = null;
      }
      usadas.add(r.plan.N + r.nv.sol.join(''));
      n++; console.log(`  ${viejo.id}: reemplazado (${r.plan.N}x${r.plan.N})`);
      return aSalida(cfg, r, k, viejo.dificultad);
    });
    const tams = m.niveles.map((nv) => nv.tamano);
    m.tamMin = Math.min(...tams); m.tamMax = Math.max(...tams);
  }
  writeFileSync(ARCHIVO, JSON.stringify(datos, null, 1) + '\n');
  console.log(`${n} niveles reemplazados en ${((Date.now() - t0) / 1000).toFixed(1)}s`);
} else {
  const CANT = +process.argv[2] || MUNDOS.length; // 12 meses
  const usadas = new Set();
  const datos = { version: 2, mundos: Array.from({ length: CANT }, (_, i) => generarMundo(configMundo(i + 1), usadas)) };
  mkdirSync(join(RAIZ, 'data'), { recursive: true });
  writeFileSync(ARCHIVO, JSON.stringify(datos, null, 1) + '\n');
  console.log(`data/niveles.json generado en ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  tablaTamanos(datos);
}
