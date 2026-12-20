// Partida sin terminar (solo local): el estado de la agenda en curso, por nivel, para retomarla igual que se dejó.
// Mapa { [idNivel]: { t, celdas, fallos, llamados, pistas, ms } } en localStorage; se conservan las 5 más recientes.
const CLAVE = 'human.partida.v1';
const MAX = 5;

function leer() {
  try {
    const d = JSON.parse(localStorage.getItem(CLAVE) || '{}');
    return d && typeof d === 'object' && !Array.isArray(d) ? d : {};
  } catch (e) { return {}; }
}
function escribir(mapa) {
  try { localStorage.setItem(CLAVE, JSON.stringify(mapa)); } catch (e) { /* sin almacenamiento */ }
}

// Se guardan solo las casillas que puso el jugador y ya cerró (las pendientes no cuentan), con su estado.
export function guardarPartida(id, p, ms) {
  if (!id || !p || p.terminada) return;
  const celdas = p.celdas.map(f => f.map(c => (c.estado === 'fija' ? c.v : '')));
  const mapa = leer();
  mapa[id] = { t: Date.now(), celdas, fallos: p.fallos || 0, llamados: p.llamados || 0, pistas: p.pistas || 0, ms: Math.max(0, Math.round(ms || 0)) };
  const ids = Object.keys(mapa).sort((a, b) => (mapa[b].t || 0) - (mapa[a].t || 0));
  ids.slice(MAX).forEach(k => delete mapa[k]);
  escribir(mapa);
}

export function hayPartida(id) { return !!leer()[id]; }

export function borrarPartida(id) {
  const mapa = leer();
  if (id in mapa) { delete mapa[id]; escribir(mapa); }
}

// Aplica la partida guardada sobre una partida recién creada. Devuelve los ms transcurridos, o null si no hay (o no sirve).
export function restaurarPartida(id, p) {
  const g = leer()[id];
  if (!g || !Array.isArray(g.celdas) || g.celdas.length !== p.n) return null;
  for (let r = 0; r < p.n; r++) {
    if (!Array.isArray(g.celdas[r]) || g.celdas[r].length !== p.n) return null;
  }
  // Si el nivel se regeneró (misma id, otra solución), la partida guardada ya no sirve: se empieza de cero.
  const sol = p.nivel && p.nivel.solucion;
  if (sol) for (let r = 0; r < p.n; r++) for (let c = 0; c < p.n; c++) {
    const v = g.celdas[r][c];
    if ((v === 'T' || v === 'R' || v === 'P') && v !== sol[r][c]) return null;
  }
  for (let r = 0; r < p.n; r++) for (let c = 0; c < p.n; c++) {
    const v = g.celdas[r][c];
    if (p.celdas[r][c].estado === 'dada') continue;
    if (v === 'T' || v === 'R' || v === 'P') p.celdas[r][c] = { v, estado: 'fija' };
  }
  p.fallos = g.fallos | 0; p.llamados = g.llamados | 0; p.pistas = g.pistas | 0;
  return Math.max(0, +g.ms || 0);
}
