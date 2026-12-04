// Pistas: la deducción más simple disponible ahora. Lógica pura, sin DOM.
// Orden: sándwich (vecinas distintas) → cupo lleno → cupo justo → supuesto (probar y propagar).
const NOM = { T: 'Trabajo', R: 'Reunión', P: 'Pausa' };
const DIAS = { Lun: 'lunes', Mar: 'martes', 'Mié': 'miércoles', Jue: 'jueves', Vie: 'viernes', 'Sáb': 'sábado', Dom: 'domingo' };

export function crearAyuda(nivel, dias, horas) {
  const sol = nivel.solucion, cf = nivel.cupoFilas, cc = nivel.cupoCols, N = sol.length;
  const dia = r => {
    const base = DIAS[dias[r]] || dias[r];
    return r >= 7 ? base + ' 2' : base;
  };
  const hora = c => horas[c];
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
        return { r, c, v, tipo: 'sandwich', zona: bloque(r, c), donde: 'Mirá la zona iluminada.',
          porque: `El ${dia(r)} a las ${hora(c)} h tiene ${ns.map(x => NOM[x]).join(' y ')} al lado. Va ${NOM[v]}.` };
      }
    }
    for (const [r, c] of E) {
      const a = adj(G, r, c), s = cand(G, r, c);
      if (a.size > 1 && s.size === 1) {
        const v = [...s][0], porFila = enFila(G, r) >= cf[r];
        const otra = [...a].find(x => x !== 'R' && x !== v);
        return { r, c, v, tipo: 'lleno', zona: porFila ? fila(r) : col(c), fila: porFila ? r : null, col: porFila ? null : c,
          donde: porFila ? `Mirá el ${dia(r)}.` : `Mirá las ${hora(c)} h.`,
          porque: (porFila ? `El ${dia(r)} ya tiene sus ${cf[r]} Reuniones` : `A las ${hora(c)} ya hay ${cc[c]} Reuniones`)
            + (otra ? `, y ${NOM[otra]} no puede por la de al lado` : '') + `. Va ${NOM[v]}.` };
      }
    }
    for (const esFila of [true, false]) for (let i = 0; i < N; i++) {
      const falta = esFila ? cf[i] - enFila(G, i) : cc[i] - enCol(G, i);
      if (falta <= 0) continue;
      const sp = lugares(G, esFila, i);
      if (sp.length === falta) {
        const [r, c] = sp[0];
        return { r, c, v: 'R', tipo: 'justo', zona: esFila ? fila(i) : col(i), fila: esFila ? i : null, col: esFila ? null : i,
          donde: esFila ? `Mirá el ${dia(i)}.` : `Mirá las ${hora(i)} h.`,
          porque: (esFila ? `Al ${dia(i)}` : `A las ${hora(i)}`) + ` le faltan ${falta} Reunion${falta > 1 ? 'es' : ''} y tiene justo ${falta} lugar${falta > 1 ? 'es' : ''} posible${falta > 1 ? 's' : ''}. Van ahí.` };
      }
    }
    return null;
  }

  function roto(G) {
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (!G[r][c] && cand(G, r, c).size === 0) return `el ${dia(r)} a las ${hora(c)} h se queda sin opción`;
    for (let i = 0; i < N; i++) {
      if (enFila(G, i) > cf[i]) return `el ${dia(i)} se pasa de su cupo`;
      if (enCol(G, i) > cc[i]) return `las ${hora(i)} se pasan de su cupo`;
      if (cf[i] - enFila(G, i) > lugares(G, true, i).length) return `el ${dia(i)} no tiene lugar para sus Reuniones`;
      if (cc[i] - enCol(G, i) > lugares(G, false, i).length) return `a las ${hora(i)} no entran sus Reuniones`;
    }
    return null;
  }
  function propagar(G) {
    for (let k = 0; k < 400; k++) { const b = roto(G); if (b) return b; const s = simple(G); if (!s) return null; G[s.r][s.c] = s.v; }
    return null;
  }

  // G: matriz de valores confirmados ('' = vacía). Devuelve la pista más simple o null si está completa.
  function buscar(G) {
    const s = simple(G);
    if (s) return s;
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
        return { r, c, v, tipo: 'supuesto', zona: [...fila(r), ...col(c)], fila: r, col: c,
          donde: `Mirá el ${dia(r)} y las ${hora(c)} h.`,
          porque: `Si fuera ${NOM[m]}, ${b}.` + (muertos[1] ? ` ${NOM[muertos[1][0]]} tampoco.` : '') + ` Va ${NOM[v]}.` };
      }
    }
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (!G[r][c]) {
      return { r, c, v: sol[r][c], tipo: 'respaldo', zona: [...fila(r), ...col(c)], fila: r, col: c,
        donde: `Mirá el ${dia(r)} y las ${hora(c)} h.`, porque: `Va ${NOM[sol[r][c]]}.` };
    }
    return null;
  }

  // Explica por qué v no va en (r, c). Devuelve { texto, vecina: [r, c] | null }.
  function explicarError(G, r, c, v) {
    for (const [a, b] of vecinas(r, c)) if (G[a][b] === v) {
      const dir = a < r ? 'arriba' : a > r ? 'abajo' : b < c ? 'a la izquierda' : 'a la derecha';
      return { texto: `Acá no va ${NOM[v]}. Ya hay ${NOM[v]} ${dir}, y no pueden ir dos iguales juntas.`, vecina: [a, b] };
    }
    if (v === 'R' && enFila(G, r) >= cf[r]) return { texto: `Acá no va Reunión. El ${dia(r)} ya tiene sus ${cf[r]} Reuniones.`, vecina: null };
    if (v === 'R' && enCol(G, c) >= cc[c]) return { texto: `Acá no va Reunión. A las ${hora(c)} ya hay ${cc[c]} Reuniones.`, vecina: null };
    return { texto: `Acá no va ${NOM[v]}. Fijate en sus vecinas y en el cupo del día y de la hora.`, vecina: null };
  }

  return { buscar, explicarError, dia, hora };
}
