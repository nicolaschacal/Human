// Logros del legajo (12). Se calculan con el progreso guardado (puro: no guardan nada propio,
// salvo los hitos de partida de perfil.js). revisarLogros() devuelve los recién desbloqueados.
import { estrellasDe, mejorRacha, diasPresentes } from './progreso.js';
import { perfil, logrosVistos, marcarLogrosVistos } from './perfil.js';
import { tx } from './i18n.js';

// Íconos de trazo 24×24 (se pintan en blanco sobre el color del logro, o gris si está bloqueado)
const ICO = {
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  diana: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.5"/>',
  calendario: '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  sube: '<path d="M12 19V5M6 11l6-6 6 6"/>',
  trofeo: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/>',
  medalla: '<circle cx="12" cy="9" r="6"/><path d="M8.5 14 7 22l5-3 5 3-1.5-8"/>',
  llama: '<path d="M12 21c-4 0-6.5-2.6-6.5-6.2 0-3.7 3-5.6 3.6-9.3 2.6 1.5 3.4 4 3.2 5.6 1-.6 1.7-1.8 1.8-3.1 2.4 1.7 3.4 4.3 3.4 6.8 0 3.6-2.5 6.2-5.5 6.2z"/>',
  estrella: '<path d="M12 3.5l2.5 5.3 5.8.7-4.3 4 1.1 5.7L12 16.4l-5.1 2.8L8 13.5 3.7 9.5l5.8-.7z"/>',
  edificio: '<rect x="5" y="3.5" width="14" height="17" rx="2"/><path d="M9 8h1.5M13.5 8H15M9 12h1.5M13.5 12H15M10.5 20.5v-3.5h3v3.5"/>',
  sinPista: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/><path d="M4 4l16 16"/>',
  sol: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4"/>',
  luna: '<path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z"/>'
};
export const iconoLogro = (clave, color = '#FFF') =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICO[clave] || ICO.check}</svg>`;

const T = '#1FB59A', V = '#8B6CF6', Y = '#FFC83D', P = '#FF8A5B';

// Resumen del progreso que usan los logros (mundos = D.niveles.mundos)
function resumen(mundos) {
  let sellos = 0, hechas = 0, tres = 0, jefes = 0, jefes3 = 0, mejorPiso = [0, 30], mejorSemana = [0, 5];
  mundos.forEach(m => {
    const cols = m.cols || 7;
    let enPiso = 0;
    m.niveles.forEach((nv, i) => {
      const e = estrellasDe(nv.id);
      sellos += e;
      if (e) { hechas++; enPiso++; }
      if (e === 3) tres++;
      if (e && (nv.evento === 'evaluacion' || nv.evento === 'jefe')) { jefes++; if (e === 3) jefes3++; }
    });
    if (enPiso / m.niveles.length > mejorPiso[0] / mejorPiso[1]) mejorPiso = [enPiso, m.niveles.length];
    for (let i = 0; i < m.niveles.length; i += cols) {
      const fila = m.niveles.slice(i, i + cols);
      const n = fila.filter(nv => estrellasDe(nv.id) > 0).length;
      if (fila.length === cols && n / cols > mejorSemana[0] / mejorSemana[1]) mejorSemana = [n, cols];
    }
  });
  const pf = perfil();
  return { sellos, hechas, tres, jefes, jefes3, mejorPiso, mejorSemana, racha: mejorRacha(), dias: diasPresentes(), div: pf.divisionMax || 0, marcas: pf.marcas || {} };
}

// Cada logro: progreso → [actual, meta]
export const LOGROS = [
  { id: 'primer-fichaje', nombre: 'Primer fichaje', ico: 'check', color: T, desc: 'Aprobá tu primera agenda. Bienvenido al sistema.', prog: r => [r.hechas, 1] },
  { id: 'cero-errores', nombre: 'Cero errores', ico: 'diana', color: V, desc: 'Una agenda con 3 sellos. Lo anotamos igual.', prog: r => [r.tres, 1] },
  { id: 'semana-completa', nombre: 'Semana completa', ico: 'calendario', color: Y, desc: 'Completá una semana entera del calendario.', prog: r => r.mejorSemana },
  { id: 'ascenso', nombre: 'Ascenso', ico: 'sube', color: P, desc: 'Subí de división en la liga. Mismo sueldo.', prog: r => [Math.min(1, r.div), 1] },
  { id: 'jefe-vencido', nombre: 'Evaluación aprobada', ico: 'trofeo', color: T, desc: 'Aprobá la Evaluación de desempeño de un mes.', prog: r => [r.jefes, 1] },
  { id: 'empleado-del-mes', nombre: 'Empleado del mes', ico: 'medalla', color: V, desc: 'Fichá 30 días distintos. Tu foto va al pasillo.', prog: r => [r.dias, 30] },
  { id: 'racha-7', nombre: 'Racha de 7', ico: 'llama', color: P, desc: 'Siete días seguidos sin faltar. Ni con fiebre.', prog: r => [r.racha, 7] },
  { id: 'sellos-100', nombre: '100 sellos', ico: 'estrella', color: Y, desc: 'Juntá 100 sellos de aprobación.', prog: r => [r.sellos, 100] },
  { id: 'piso-completo', nombre: 'Mes completo', ico: 'calendario', color: T, desc: 'Aprobá todas las agendas de un mes.', prog: r => r.mejorPiso },
  { id: 'sin-pistas', nombre: 'Sin pistas', ico: 'sinPista', color: V, desc: 'Aprobá una agenda sin ver la capacitación.', prog: r => [r.marcas.sinPistas ? 1 : 0, 1] },
  { id: 'madrugador', nombre: 'Madrugador', ico: 'sol', color: Y, desc: 'Aprobá una agenda antes de las 9. Antes de fichar.', prog: r => [r.marcas.madrugador ? 1 : 0, 1] },
  { id: 'horas-extra', nombre: 'Horas extra', ico: 'luna', color: P, desc: 'Aprobá una agenda después de las 22. No se pagan.', prog: r => [r.marcas.horasExtra ? 1 : 0, 1] }
];

// Estado de los 12: [{ ...logro, actual, meta, ok }]
export function estadoLogros(mundos) {
  const r = resumen(mundos);
  return LOGROS.map(l => {
    const [actual, meta] = l.prog(r);
    return { ...l, nombre: tx('logro.' + l.id + '.n', l.nombre), desc: tx('logro.' + l.id + '.d', l.desc), actual: Math.min(actual, meta), meta, ok: actual >= meta };
  });
}

// Devuelve los logros recién desbloqueados (y los marca como vistos).
// La primera vez solo toma la línea base: no festeja lo que ya estaba ganado.
export function revisarLogros(mundos) {
  const ok = estadoLogros(mundos).filter(l => l.ok);
  const vistos = logrosVistos();
  if (!Array.isArray(vistos)) { marcarLogrosVistos(ok.map(l => l.id)); return []; }
  const nuevos = ok.filter(l => !vistos.includes(l.id));
  if (nuevos.length) marcarLogrosVistos([...vistos, ...nuevos.map(l => l.id)]);
  return nuevos;
}

// ---------- Requisitos de los premios especiales de la foto de legajo (CAT_H, req en texto) ----------
// Se cumplen con el mismo progreso que usan los logros. Una vez cumplido queda para siempre (progreso guardado).
export function requisitoCumplido(req, mundos) {
  const r = resumen(mundos);
  switch (req) {
    case 'Racha 7 días': return r.racha >= 7;
    case 'Racha 14 días': return r.racha >= 14;
    case 'Racha 30 días': return r.racha >= 30;
    case 'Evaluación 3 sellos': return r.jefes3 >= 1;
    case 'Empleado del mes': return r.dias >= 30;
    case '10 agendas sin error': return r.tres >= 10;
    case 'Madrugador': return !!r.marcas.madrugador;
    case 'Horas extra': return !!r.marcas.horasExtra;
    case 'Subir de liga': return r.div >= 1;
    case 'Piso completo': return r.mejorPiso[1] > 0 && r.mejorPiso[0] >= r.mejorPiso[1];
    case 'Evento de diciembre': return !!r.marcas.diciembre || new Date().getMonth() === 11;
    default: return false;
  }
}
