// Ficha de jugador y asistencia diaria (oficina). Ver src/js/ui.js abrirHojaJugador.
// El cliente manda su resumen con cada agenda aprobada (/liga/puntos); el servidor lo limpia y lo guarda.
// La asistencia ("fichó hoy") la registra el servidor: un día por agenda aprobada, en hora de Montevideo.
import { DIVISIONES } from '../../src/js/ranking.js';

const DIA = /^\d{4}-\d{2}-\d{2}$/;
const num = (v, max) => { const n = Math.floor(Number(v)); return Number.isFinite(n) ? Math.max(0, Math.min(max, n)) : 0; };

export function limpiarFicha(f) {
  if (!f || typeof f !== 'object') return null;
  const semana = Array.isArray(f.semana) ? f.semana.slice(-7).map(Boolean) : [];
  while (semana.length < 7) semana.unshift(false);
  const logros = Array.isArray(f.logros) ? [...new Set(f.logros.filter(x => typeof x === 'string' && /^[a-z0-9-]{1,30}$/.test(x)))].slice(0, 30) : [];
  return {
    sinFaltar: num(f.sinFaltar, 10000), semana, dias: num(f.dias, 100000), sellos: num(f.sellos, 1000000),
    agendas: num(f.agendas, 100000), kpi: num(f.kpi, 1e9), desde: typeof f.desde === 'string' && DIA.test(f.desde) ? f.desde : null, logros
  };
}

// Ficha que ven los demás: lo guardado + división actual + si fichó hoy.
export const fichaPublica = (ficha, division, hoy) => (ficha ? { ...ficha, division: (DIVISIONES[division] || DIVISIONES[0]).id, hoy: !!hoy } : null);

// 'YYYY-MM-DD' en Montevideo (desplazado n días)
export function diaMvd(n = 0, ahora = Date.now()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Montevideo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(ahora + n * 864e5));
}
