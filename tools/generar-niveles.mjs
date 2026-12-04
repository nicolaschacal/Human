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
  return { sol, p, cf, cc, tr, nDadas, m: medir(N, nDadas, tr) };
}

function nivelTutorial(N, rng, objetivo, conCupo, ctx, usadas) {
  for (let it = 0; it < 5000; it++) {
    const { s, cf, cc } = solucionAleatoria(N, rng);
    const key = s.join('');
    if (usadas.has(key)) continue;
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

// Exigencias segun la posicion en el mundo (f de 0 a 1) y el mundo.
function exigencias(id, f) {
  const cad0 = [0, 0.4, 0.3, 0.2, 0.12, 0.08][id];
  const minCad = f < cad0 ? 0 : 1 + Math.floor(((f - cad0) / (1 - cad0)) * (1 + Math.min(id, 4)) * 0.75);
  return {
    minCupo: id === 1 ? Math.min(4, 2 + Math.floor(f * 4)) : Math.min(6, 2 + Math.floor(f * 5)),
    minCad,
    maxTriv: 0.76 - 0.01 * (id - 1) - 0.2 * f,
    maxSandw: f < 0.15 ? 3 : f < 0.5 ? 2 : 1,
    maxG: 0.34 - 0.16 * f,
  };
}

function generarMundo(cfg) {
  const { id, nombre, N, total, pool: nPool, seed } = cfg;
  const rng = mulberry32(seed);
  const ctx = { horas: Array.from({ length: N }, (_, k) => String(9 + k)) };
  const usadas = new Set();
  const niveles = [];
  // tutorial (solo mundo 1): el 1 sin cupo, el 2 ya con cupo
  if (id === 1) {
    const objs = [[12, false], [10, true]];
    for (const [o, c] of objs) { const nv = nivelTutorial(N, rng, o, c, ctx, usadas); usadas.add(nv.sol.join('')); niveles.push(nv); }
  }
  // pool: de cada solucion, una version con reglas basicas y otra minimizada con cadenas
  const pool = [];
  let intentos = 0;
  while (pool.length < nPool && intentos++ < nPool * 20) {
    const { s, cf, cc } = solucionAleatoria(N, rng);
    const key = s.join('');
    if (usadas.has(key)) continue;
    usadas.add(key);
    // A: reglas basicas, sin sandwiches nuevos. B: ademas cadenas. C: B sin la traba de sandwiches.
    const pA = minimizar(N, construirDadas(N, s, cf, cc, rng), cf, cc, rng, true, 1, 0, true);
    const pB = minimizar(N, pA, cf, cc, rng, true, 2, 0, true);
    const pC = minimizar(N, pB, cf, cc, rng, true, 2, 0, false);
    const vistos = new Set();
    for (const pp of [pA, pB, pC]) {
      const k = pp.map((x) => x || '.').join('');
      if (vistos.has(k)) continue;
      vistos.add(k);
      const nv = construirNivel(N, s, pp, cf, cc, ctx);
      if (nv) pool.push(nv);
    }
  }
  pool.sort((a, b) => a.m.score - b.m.score);
  if (process.env.DEBUG_POOL) {
    const q = (arr, x) => arr.slice().sort((a, b) => a - b)[Math.floor(x * (arr.length - 1))].toFixed(2);
    for (const k of ['fTriv', 'sandw', 'cad', 'cupo', 'score']) { const a = pool.map((nv) => nv.m[k]); console.log(`   ${k}: ${[0, 0.1, 0.25, 0.5, 0.75, 0.9, 1].map((x) => q(a, x)).join(' ')}`); }
    const a = pool.map((nv) => nv.nDadas); console.log('   dadas: ' + [0, 0.1, 0.25, 0.5, 0.75, 0.9, 1].map((x) => q(a, x)).join(' '));
  }
  const libre = new Array(pool.length).fill(true);
  const usadasSol = new Set(niveles.map((nv) => nv.sol.join('')));
  const inicio = niveles.length;
  const M = total - inicio;
  // Serrucho por semanas del calendario: cada fila (semana) es un diente.
  // El lunes es un respiro y la dificultad sube hasta el ultimo dia de la fila;
  // el valle y el pico de cada semana quedan un poco mas arriba que los de la anterior.
  const COLS = cfg.cols;
  const semanas = Math.ceil(total / COLS);
  const razonables = pool.filter((nv) => nv.nDadas / (N * N) <= 0.4).map((nv) => nv.m.score).sort((x, y) => x - y);
  const cuantil = (x) => razonables[Math.round(x * (razonables.length - 1))];
  for (let m = 0; m < M; m++) {
    const k = inicio + m;
    const w = Math.floor(k / COLS), d = k % COLS;
    const fw = semanas > 1 ? w / (semanas - 1) : 0;
    const valle = 0.01 + 0.42 * fw, pico = Math.min(1, 0.55 + 0.45 * fw);
    let q = valle + (pico - valle) * (d / (COLS - 1)) + (rng() - 0.5) * 0.02;
    q = Math.min(1, Math.max(0, q));
    const fNivel = q;
    const objetivo = cuantil(q);
    const ex = exigencias(id, fNivel);
    const cumple = (nv, r) => {
      if (usadasSol.has(nv.sol.join(''))) return false;
      if (nv.m.cupo < ex.minCupo || nv.m.cad < ex.minCad) return r >= 3;
      if (nv.nDadas > ex.maxG * N * N * (1 + 0.15 * r)) return false;
      if (nv.m.sandw > ex.maxSandw + r) return false;
      if (nv.m.fTriv > ex.maxTriv + 0.04 * r) return false;
      return true;
    };
    let elegido = -1;
    for (let relajo = 0; relajo <= 4 && elegido < 0; relajo++) {
      let mejor = Infinity;
      pool.forEach((nv, k) => {
        if (!libre[k] || !cumple(nv, relajo)) return;
        const dd = Math.abs(nv.m.score - objetivo);
        if (dd < mejor) { mejor = dd; elegido = k; }
      });
      if (elegido >= 0 && relajo > 0) console.warn(`  mundo ${id} nivel ${inicio + m + 1}: exigencias relajadas (${relajo})`);
    }
    if (elegido < 0) throw new Error(`mundo ${id}: pool insuficiente`);
    libre[elegido] = false;
    usadasSol.add(pool[elegido].sol.join(''));
    niveles.push(pool[elegido]);
  }
  // dificultad por terciles de puntaje
  const orden = niveles.map((n) => n.m.score).sort((a, b) => a - b);
  const t1 = orden[Math.floor(total / 3)], t2 = orden[Math.floor((2 * total) / 3)];
  const salida = niveles.map((nv, k) => {
    let dif = nv.m.score < t1 ? 'facil' : nv.m.score < t2 ? 'medio' : 'dificil';
    if (id === 1 && k < 2) dif = 'facil';
    return {
      id: `${id}-${k + 1}`, n: k + 1, dificultad: dif,
      dadas: aDadas(N, nv.p),
      solucion: Array.from({ length: N }, (_, i) => nv.sol.slice(i * N, i * N + N).join('')),
      cupoFilas: nv.cf, cupoCols: nv.cc,
      pasos: nv.tr.pasos.map((p) => ({ r: p.i, c: p.j, v: p.v, tipo: p.tipo === 'vecinas' ? 'trivial' : p.tipo === 'cadena' ? 'cadena' : 'cupo', porque: p.porque })),
    };
  });
  console.log(`  mundo ${id}: pool ${pool.length}, ` + niveles.map((nv) => `${nv.nDadas}d/${nv.m.cupo}c/${nv.m.cad}k`).join(' '));
  return { id, nombre, tamano: N, dias: Array.from({ length: N }, (_, i) => DIAS_ABR[i % 7]), horas: ctx.horas, niveles: salida };
}

// los textos de los pasos usan nombres de dias completos; ctx.horas se usa en columnas
const MUNDOS = [
  { id: 1, nombre: 'Inducción', N: 5, total: 30, cols: 5, pool: 700, seed: 1101 },
  { id: 2, nombre: 'Sábados de desarrollo personal', N: 6, total: 30, cols: 6, pool: 600, seed: 2202 },
  { id: 3, nombre: 'Abolimos el fin de semana', N: 7, total: 30, cols: 7, pool: 500, seed: 3303 },
  { id: 4, nombre: 'Sprint continuo', N: 8, total: 30, cols: 7, pool: 450, seed: 4404 },
  { id: 5, nombre: 'Jornada completa', N: 9, total: 30, cols: 7, pool: 450, seed: 5505 },
];

const t0 = Date.now();
const datos = { version: 1, mundos: MUNDOS.map(generarMundo) };
mkdirSync(join(RAIZ, 'data'), { recursive: true });
writeFileSync(join(RAIZ, 'data', 'niveles.json'), JSON.stringify(datos, null, 1) + '\n');
console.log(`data/niveles.json generado en ${((Date.now() - t0) / 1000).toFixed(1)}s`);
