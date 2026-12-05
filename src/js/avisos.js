// Avisos de MAIA (notificaciones locales para la app de Capacitor). En la web no hacen nada.
// MAIA, supervisora distópica y seca, te llama de vuelta al escritorio: memos de RR.HH., métricas de productividad.
// Todo es local (sin servidor): al pasar a segundo plano se cancelan los pendientes y se programan los que correspondan.
//   - Máximo UN aviso por día. Si coinciden varios, gana: racha en riesgo > cierre de liga > agenda del día > inactividad.
//   - Nada entre las 22:00 y las 09:00.
//   - Hoy 19:00 "agenda sin hacer"; hoy 21:30 "racha en riesgo" (si hay racha); domingo 18:00 cierre de liga;
//     inactividad a +1, +3 y +7 días (19:00), el último es el memo de despedida ("dejamos de escribirte").
import { t, ta, tx } from './i18n.js';
import { ajuste } from './ajustes.js';
import { presenteHoy, rachaDias } from './progreso.js';
import { resumenLiga } from './ranking.js';

const CLAVE = 'human.avisos.v1';
const ID_BASE = 7100; // ids 7100–7199 reservados para estos avisos
const SILENCIO_DESDE = 22, SILENCIO_HASTA = 9;
// categoría → id de notificación y prioridad (más alto gana el día)
const CATEGORIAS = {
  dia: { id: 7101, prio: 1 }, racha: { id: 7102, prio: 4 }, liga: { id: 7103, prio: 3 },
  inact1: { id: 7111, prio: 0 }, inact3: { id: 7113, prio: 0 }, inact7: { id: 7117, prio: 0 }
};

const plugin = () => (typeof window !== 'undefined' && window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.LocalNotifications) || null;

function leerUltimos() { try { return JSON.parse(localStorage.getItem(CLAVE)) || {}; } catch (e) { return {}; } }
function guardarUltimos(u) { try { localStorage.setItem(CLAVE, JSON.stringify(u)); } catch (e) { /* nada */ } }

// Variante al azar sin repetir la última usada de esa categoría; descarta las que tienen datos sin resolver.
export function elegirVariante(lista, ultima, vars, azar = Math.random) {
  const ok = [];
  lista.forEach((txt, i) => { if (!/\{(\w+)\}/.test(txt.replace(/\{(\w+)\}/g, (m, k) => (vars[k] != null ? '' : m)))) ok.push(i); });
  if (!ok.length) return null;
  const pool = ok.length > 1 ? ok.filter(i => i !== ultima) : ok;
  const i = pool[Math.floor(azar() * pool.length)];
  return { i, texto: lista[i].replace(/\{(\w+)\}/g, (m, k) => vars[k]) };
}

// Mueve la hora al horario permitido (nada entre 22:00 y 09:00).
export function fueraDeSilencio(fecha) {
  const f = new Date(fecha);
  if (f.getHours() >= SILENCIO_DESDE) { f.setDate(f.getDate() + 1); f.setHours(SILENCIO_HASTA, 0, 0, 0); }
  else if (f.getHours() < SILENCIO_HASTA) f.setHours(SILENCIO_HASTA, 0, 0, 0);
  return f;
}
const claveDia = f => `${f.getFullYear()}-${f.getMonth()}-${f.getDate()}`;
const en = (base, dias, h, m = 0) => { const f = new Date(base); f.setDate(f.getDate() + dias); f.setHours(h, m, 0, 0); return f; };

// Función pura: qué avisos corresponde programar. `datos` = { ahora, jugoHoy, racha, liga: {divisionNombre, puesto}|null }.
export function planificar({ ahora = new Date(), jugoHoy, racha = 0, liga = null }) {
  const cand = [];
  const poner = (at, cat) => { if (at > ahora) cand.push({ at: fueraDeSilencio(at), cat, prio: CATEGORIAS[cat].prio }); };
  if (!jugoHoy) poner(en(ahora, 0, 19), 'dia');
  if (!jugoHoy && racha > 0) poner(en(ahora, 0, 21, 30), 'racha');
  // próximo domingo 18:00 (hoy mismo si todavía no pasó)
  poner(en(ahora, (7 - ahora.getDay()) % 7, 18), 'liga');
  if (ahora.getDay() === 0 && en(ahora, 0, 18) <= ahora) poner(en(ahora, 7, 18), 'liga');
  // escalada por inactividad: la última actividad es ahora (la app estaba abierta)
  poner(en(ahora, 1, 19), 'inact1'); poner(en(ahora, 3, 19), 'inact3'); poner(en(ahora, 7, 19), 'inact7');
  // un solo aviso por día: gana el de mayor prioridad
  const porDia = new Map();
  for (const c of cand) {
    const k = claveDia(c.at), previo = porDia.get(k);
    if (!previo || c.prio > previo.prio) porDia.set(k, c);
  }
  return [...porDia.values()].sort((a, b) => a.at - b.at).map(({ at, cat }) => ({ cat, at, id: CATEGORIAS[cat].id,
    vars: { racha, dias: Math.max(0, Math.round((at - ahora) / 864e5)), div: liga ? tx('div.' + liga.divisionId, liga.divisionNombre) : null, puesto: liga && liga.puesto ? liga.puesto : null } }));
}

// Escribe los textos (variante al azar sin repetir la última) y programa con el plugin. Devuelve lo programado.
export async function reprogramar({ LN = plugin(), ahora = new Date(), jugoHoy, racha, liga, activos = ajuste('avisos'), listaDe = k => ta(k), titulo = () => t('aviso.titulo'), azar = Math.random } = {}) {
  if (!LN) return [];
  try {
    const pend = await LN.getPending();
    const mios = ((pend && pend.notifications) || []).filter(n => n.id >= ID_BASE && n.id < ID_BASE + 100);
    if (mios.length) await LN.cancel({ notifications: mios.map(n => ({ id: n.id })) });
  } catch (e) { /* sin pendientes */ }
  if (!activos) return [];
  const plan = planificar({ ahora, jugoHoy, racha, liga });
  const ultimos = leerUltimos();
  const notifs = [];
  for (const p of plan) {
    const v = elegirVariante(listaDe('aviso.' + p.cat), ultimos[p.cat], p.vars, azar);
    if (!v) continue;
    ultimos[p.cat] = v.i;
    notifs.push({ id: p.id, title: titulo(), body: v.texto.slice(0, 90), schedule: { at: p.at, allowWhileIdle: true } });
  }
  guardarUltimos(ultimos);
  if (notifs.length) { try { await LN.schedule({ notifications: notifs }); } catch (e) { console.warn('Avisos no programados', e); } }
  return notifs;
}

// Pide permiso de notificaciones (solo Capacitor). true si quedó concedido o si no hace falta (web).
export async function pedirPermisoAvisos() {
  const LN = plugin();
  if (!LN) return true;
  try {
    const r = await LN.requestPermissions();
    return !!r && r.display === 'granted';
  } catch (e) { return false; }
}
// Tras la primera victoria (momento natural) se pide el permiso si todavía no se decidió.
export async function pedirPermisoSiFalta() {
  const LN = plugin();
  if (!LN || !ajuste('avisos')) return;
  try { const r = await LN.checkPermissions(); if (r && r.display === 'prompt') await LN.requestPermissions(); } catch (e) { /* nada */ }
}

function alSegundoPlano() {
  reprogramar({ jugoHoy: presenteHoy(), racha: rachaDias(), liga: resumenLiga() }).catch(() => {});
}
export async function cancelarAvisos() { return reprogramar({ activos: false }); }

// Engancha el paso a segundo plano (web: visibilitychange; Capacitor: appStateChange). Sin plugin no hace nada.
export function iniciarAvisos() {
  if (!plugin()) return;
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') alSegundoPlano(); });
  const App = window.Capacitor.Plugins.App;
  if (App && App.addListener) App.addListener('appStateChange', ({ isActive }) => { if (!isActive) alSegundoPlano(); });
}
