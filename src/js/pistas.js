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
          porque: t('p.sandwich', { dia: dia(r), hora: hora(c), ns: ns.map(x => NOM[x]).join(t('p.y')), v: NOM[v] }) };
      }
    }
    for (const [r, c] of E) {
      const a = adj(G, r, c), s = cand(G, r, c);
      if (a.size > 1 && s.size === 1) {
        const v = [...s][0], porFila = enFila(G, r) >= cf[r];
        const otra = [...a].find(x => x !== 'R' && x !== v);
        return { r, c, v, tipo: 'lleno', zona: porFila ? fila(r) : col(c), fila: porFila ? r : null, col: porFila ? null : c,
          donde: porFila ? t('p.donde.fila', { dia: dia(r) }) : t('p.donde.col', { hora: hora(c) }),
          porque: t(porFila ? 'p.lleno.f' : 'p.lleno.c', { dia: dia(r), hora: hora(c), n: porFila ? cf[r] : cc[c], v: NOM[v], otra: otra ? t('p.lleno.otra', { act: NOM[otra] }) : '' }) };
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

  // Contradicción estructurada: { k, r, c, i } (k = clave p.roto.*; (r,c) casilla o i = fila/columna).
  function roto(G) {
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (!G[r][c] && cand(G, r, c).size === 0) return { k: 'sinOpcion', r, c };
    for (let i = 0; i < N; i++) {
      if (enFila(G, i) > cf[i]) return { k: 'fPasa', i };
      if (enCol(G, i) > cc[i]) return { k: 'cPasa', i };
      if (cf[i] - enFila(G, i) > lugares(G, true, i).length) return { k: 'fSin', i };
      if (cc[i] - enCol(G, i) > lugares(G, false, i).length) return { k: 'cSin', i };
    }
    return null;
  }
  const textoRoto = b => t('p.roto.' + b.k, { dia: dia(b.r ?? b.i), hora: hora(b.c ?? b.i) });
  const celdasRoto = b => b.k === 'sinOpcion' ? [[b.r, b.c]] : b.k[0] === 'f' ? fila(b.i) : col(b.i);
  // Razón corta de un paso forzado (para la cadena de un supuesto).
  function razonCorta(s) {
    if (s.tipo === 'sandwich') return t('p.rz.sandwich');
    if (s.tipo === 'lleno') return t(s.fila != null ? 'p.rz.lleno.f' : 'p.rz.lleno.c', { dia: dia(s.r), hora: hora(s.c) });
    return t(s.fila != null ? 'p.rz.justo.f' : 'p.rz.justo.c', { dia: dia(s.r), hora: hora(s.c) });
  }
  // Propaga y devuelve { b: contradicción | null, traza: pasos forzados }.
  function propagar(G) {
    const traza = [];
    for (let k = 0; k < 400; k++) {
      const b = roto(G); if (b) return { b, traza };
      const s = simple(G); if (!s) return { b: null, traza };
      G[s.r][s.c] = s.v; traza.push(s);
    }
    return { b: null, traza };
  }

  // G: matriz de valores confirmados ('' = vacía). Devuelve la pista más simple o null si está completa.
  function buscar(G) {
    const s = simple(G);
    if (s) return s;
    // Supuesto: se miran TODAS las casillas y se elige la contradicción alcanzada en menos pasos
    // (desempate: la que queda más cerca de la casilla).
    let mejor = null;
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
      if (G[r][c]) continue;
      const vivos = [], muertos = [];
      for (const v of cand(G, r, c)) {
        const H = G.map(x => x.slice()); H[r][c] = v;
        const { b, traza } = propagar(H);
        (b ? muertos : vivos).push({ v, b, traza });
      }
      if (vivos.length !== 1 || !muertos.length) continue;
      for (const m of muertos) {
        const f = m.traza[0], fin = celdasRoto(m.b);
        const d = (x, y) => Math.abs(x - r) + Math.abs(y - c);
        const dist = (f ? d(f.r, f.c) : 0) + Math.min(...fin.map(([x, y]) => d(x, y)));
        const pasos = m.traza.length;
        if (!mejor || pasos < mejor.pasos || (pasos === mejor.pasos && dist < mejor.dist)) mejor = { r, c, v: vivos[0].v, m, pasos, dist };
      }
    }
    if (mejor) {
      const { r, c, v, m, pasos } = mejor, f = m.traza[0], fin = textoRoto(m.b);
      let porque;
      if (!f) porque = t('p.sup', { m: NOM[m.v], b: fin, v: NOM[v] });
      else {
        const dato = { m: NOM[m.v], dia: dia(f.r), hora: hora(f.c), a: NOM[f.v], rz: razonCorta(f), b: fin, v: NOM[v] };
        porque = pasos === 1 ? t('p.sup1', dato)
          : t('p.supN', { ...dato, otras: pasos === 2 ? t('p.otra1') : t('p.otraN', { n: pasos - 1 }) });
      }
      const zona = [[r, c], ...(f ? [[f.r, f.c]] : []), ...celdasRoto(m.b)];
      return { r, c, v, tipo: 'supuesto', pasos, zona, fila: null, col: null,
        donde: t('p.donde.cadena', { dia: dia(r), hora: hora(c) }), porque };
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

  return { buscar, explicarError, dia, hora };
}
