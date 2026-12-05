// Pistas: la deducción más simple disponible ahora. Lógica pura, sin DOM.
// Orden: sándwich (vecinas distintas) → cupo lleno → cupo justo → supuesto (probar y propagar).
// Los textos viven en el diccionario del idioma (claves p.*). Los días largos van en minúscula (dia.nom).
import { t, ta, horaTxt } from './i18n.js';
const ORDEN_DIAS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const NOM = { get T() { return t('act.T'); }, get R() { return t('act.R'); }, get P() { return t('act.P'); } };

export function crearAyuda(nivel, dias, horas) {
  const sol = nivel.solucion, cf = nivel.cupoFilas, cc = nivel.cupoCols, N = sol.length;
  const dia = r => {
    const i = ORDEN_DIAS.indexOf(dias[r]);
    const base = i >= 0 ? ta('dia.nom')[i] || dias[r] : dias[r];
    return r >= 7 ? base + ' 2' : base;
  };
  const hora = c => horaTxt(horas[c]);
  const vecinas = (r, c) => [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]].filter(([a, b]) => a >= 0 && b >= 0 && a < N && b < N);
  const enFila = (G, r) => G[r].filter(v => v === 'R').length;
  const enCol = (G, c) => G.reduce((s, f) => s + (f[c] === 'R'), 0);
  // Dirección (arriba/abajo/izquierda/derecha) de la primera vecina con el valor x.
  const dirDe = (G, r, c, x) => {
    for (const [a, b] of vecinas(r, c)) if (G[a][b] === x) return t('p.dir.' + (a < r ? 'arriba' : a > r ? 'abajo' : b < c ? 'izq' : 'der'));
    return '';
  };
  const adj = (G, r, c) => { const s = new Set(['T', 'R', 'P']); vecinas(r, c).forEach(([a, b]) => s.delete(G[a][b])); return s; };
  const cand = (G, r, c) => { const s = adj(G, r, c); if (enFila(G, r) >= cf[r] || enCol(G, c) >= cc[c]) s.delete('R'); return s; };

  function lugares(G, esFila, i) {
    const out = [];
    for (let k = 0; k < N; k++) {
      const r = esFila ? i : k, c = esFila ? k : i;
      if (!G[r][c] && cand(G, r, c).has('R')) out.push([r, c]);
    }
    return out;
  }
  const bloque = (r, c) => {
    const z = [], r0 = Math.max(0, Math.min(r - 1, N - 3)), c0 = Math.max(0, Math.min(c - 1, N - 3));
    for (let a = r0; a < r0 + 3; a++) for (let b = c0; b < c0 + 3; b++) z.push([a, b]);
    return z;
  };
  const fila = r => Array.from({ length: N }, (_, c) => [r, c]);
  const col = c => Array.from({ length: N }, (_, r) => [r, c]);

  function simple(G) {
    const E = [];
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (!G[r][c]) E.push([r, c]);
    for (const [r, c] of E) {
      const a = adj(G, r, c);
      if (a.size === 1) {
        const v = [...a][0];
        const ns = [...new Set(vecinas(r, c).map(([x, y]) => G[x][y]).filter(Boolean))];
        return { r, c, v, tipo: 'sandwich', zona: bloque(r, c), donde: t('p.donde.zona'),
          porque: t('p.sandwich', { dia: dia(r), hora: hora(c), ns: ns.map(x => t('p.en', { act: NOM[x], dir: dirDe(G, r, c, x) })).join(t('p.y')), v: NOM[v] }) };
      }
    }
    for (const [r, c] of E) {
      const a = adj(G, r, c), s = cand(G, r, c);
      if (a.size > 1 && s.size === 1) {
        const v = [...s][0], porFila = enFila(G, r) >= cf[r];
        const otra = ['T', 'P'].find(x => x !== v && !a.has(x)); // la que descarta una vecina
        return { r, c, v, tipo: 'lleno', zona: porFila ? fila(r) : col(c), fila: porFila ? r : null, col: porFila ? null : c,
          donde: porFila ? t('p.donde.fila', { dia: dia(r) }) : t('p.donde.col', { hora: hora(c) }),
          porque: t((porFila ? 'p.lleno.f' : 'p.lleno.c') + ((porFila ? cf[r] : cc[c]) === 1 ? '1' : ''), { dia: dia(r), hora: hora(c), n: porFila ? cf[r] : cc[c], v: NOM[v], otra: otra ? t('p.lleno.otra', { act: NOM[otra], dir: dirDe(G, r, c, otra) }) : '' }) };
      }
    }
    for (const esFila of [true, false]) for (let i = 0; i < N; i++) {
      const falta = esFila ? cf[i] - enFila(G, i) : cc[i] - enCol(G, i);
      if (falta <= 0) continue;
      const sp = lugares(G, esFila, i);
      if (sp.length === falta) {
        const [r, c] = sp[0];
        return { r, c, v: 'R', tipo: 'justo', zona: esFila ? fila(i) : col(i), fila: esFila ? i : null, col: esFila ? null : i,
          donde: esFila ? t('p.donde.fila', { dia: dia(i) }) : t('p.donde.col', { hora: hora(i) }),
          porque: t((esFila ? 'p.justo.f' : 'p.justo.c') + (falta > 1 ? '.n' : '.1'), { dia: dia(i), hora: hora(i), falta }) };
      }
    }
    return null;
  }

  function roto(G) {
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (!G[r][c] && cand(G, r, c).size === 0) return t('p.roto.sinOpcion', { dia: dia(r), hora: hora(c) });
    for (let i = 0; i < N; i++) {
      if (enFila(G, i) > cf[i]) return t('p.roto.fPasa', { dia: dia(i) });
      if (enCol(G, i) > cc[i]) return t('p.roto.cPasa', { hora: hora(i) });
      if (cf[i] - enFila(G, i) > lugares(G, true, i).length) return t('p.roto.fSin', { dia: dia(i) });
      if (cc[i] - enCol(G, i) > lugares(G, false, i).length) return t('p.roto.cSin', { hora: hora(i) });
    }
    return null;
  }
  function propagar(G) {
    for (let k = 0; k < 400; k++) { const b = roto(G); if (b) return b; const s = simple(G); if (!s) return null; G[s.r][s.c] = s.v; }
    return null;
  }

  // ¿Se entiende (r, c) = v mirando una sola línea? Prueba todas las formas válidas de completar
  // el día o la hora (cupo, sin dos iguales juntas, respetando las vecinas ya puestas).
  // Si en todas la casilla queda igual, devuelve { esFila, i, falta }; si no, null.
  function linea(G, r, c, v) {
    for (const esFila of [false, true]) {
      const i = esFila ? r : c, k0 = esFila ? c : r;
      const falta = esFila ? cf[i] - enFila(G, i) : cc[i] - enCol(G, i);
      if (falta <= 0) continue;
      if (v !== 'R' && adj(G, r, c).has(v === 'T' ? 'P' : 'T')) continue; // la otra opción tiene que estar descartada a la vista
      const cel = k => esFila ? [i, k] : [k, i];
      const L = Array(N).fill(''), vistos = new Set();
      let total = 0;
      const ir = (k, rs) => {
        if (k === N) { if (rs === (esFila ? cf[i] : cc[i])) { total++; vistos.add(L[k0]); } return; }
        const [a, b] = cel(k);
        const opc = G[a][b] ? [G[a][b]] : [...adj(G, a, b)];
        for (const x of opc) {
          if (k && L[k - 1] === x) continue;
          L[k] = x; ir(k + 1, rs + (x === 'R'));
        }
        L[k] = '';
      };
      ir(0, 0);
      const ok = v === 'R' ? (total > 0 && vistos.size === 1 && vistos.has('R')) : (total > 0 && !vistos.has('R'));
      if (ok) return { esFila, i, falta };
    }
    return null;
  }
  function textoLinea(G, L, r, c, v) {
    const o = v === 'T' ? 'P' : 'T';
    const q = { dia: dia(r), hora: hora(c), falta: L.falta, v: NOM[v], otra: NOM[o], dir: dirDe(G, r, c, o) };
    const k = 'p.linea.' + (v === 'R' ? 'R' : 'no') + '.' + (L.esFila ? 'f' : 'c') + (L.falta > 1 ? '.n' : '.1');
    return t(k, q);
  }

  // G: matriz de valores confirmados ('' = vacía). Devuelve la pista más simple o null si está completa.
  function buscar(G) {
    const s = simple(G);
    if (s) return s;
    // Antes de suponer: ¿alguna casilla se entiende mirando un solo día o una sola hora?
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
      if (G[r][c]) continue;
      const v = sol[r][c], L = linea(G, r, c, v);
      if (L) return { r, c, v, tipo: 'linea', zona: L.esFila ? fila(r) : col(c), fila: L.esFila ? r : null, col: L.esFila ? null : c,
        donde: L.esFila ? t('p.donde.fila', { dia: dia(r) }) : t('p.donde.col', { hora: hora(c) }), porque: textoLinea(G, L, r, c, v) };
    }
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
      if (G[r][c]) continue;
      const vivos = [], muertos = [];
      for (const v of cand(G, r, c)) {
        const H = G.map(x => x.slice()); H[r][c] = v;
        const b = propagar(H);
        (b ? muertos : vivos).push([v, b]);
      }
      if (vivos.length === 1 && muertos.length) {
        const [v] = vivos[0], [m, b] = muertos[0];
        // Si en realidad se entiende mirando un solo día o una sola hora, se explica así (misma casilla).
        const L = linea(G, r, c, v);
        if (L) return { r, c, v, tipo: 'linea', zona: L.esFila ? fila(r) : col(c), fila: L.esFila ? r : null, col: L.esFila ? null : c,
          donde: L.esFila ? t('p.donde.fila', { dia: dia(r) }) : t('p.donde.col', { hora: hora(c) }), porque: textoLinea(G, L, r, c, v) };
        return { r, c, v, tipo: 'supuesto', zona: [...fila(r), ...col(c)], fila: r, col: c,
          donde: t('p.donde.ambas', { dia: dia(r), hora: hora(c) }),
          porque: t('p.sup', { m: NOM[m], b, m2: muertos[1] ? ' ' + t('p.tampoco', { m: NOM[muertos[1][0]] }) : '', v: NOM[v] }) };
      }
    }
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (!G[r][c]) {
      return { r, c, v: sol[r][c], tipo: 'respaldo', zona: [...fila(r), ...col(c)], fila: r, col: c,
        donde: t('p.donde.ambas', { dia: dia(r), hora: hora(c) }), porque: t('p.va', { v: NOM[sol[r][c]] }) };
    }
    return null;
  }

  // Explica por qué v no va en (r, c). Devuelve { texto, vecina: [r, c] | null }.
  function explicarError(G, r, c, v) {
    for (const [a, b] of vecinas(r, c)) if (G[a][b] === v) {
      const dir = t('p.dir.' + (a < r ? 'arriba' : a > r ? 'abajo' : b < c ? 'izq' : 'der'));
      return { texto: t('p.err.vecina', { v: NOM[v], dir }), vecina: [a, b] };
    }
    if (v === 'R' && enFila(G, r) >= cf[r]) return { texto: t('p.err.f', { dia: dia(r), n: cf[r] }), vecina: null };
    if (v === 'R' && enCol(G, c) >= cc[c]) return { texto: t('p.err.c', { hora: hora(c), n: cc[c] }), vecina: null };
    return { texto: t('p.err.gen', { v: NOM[v] }), vecina: null };
  }

  return { buscar, explicarError, dia, hora, linea };
}
