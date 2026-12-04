// Tabla de productividad (liga semanal por piso). Ver DISENO.md §9.
//
// INTERFAZ (la UI solo usa estas funciones; todas devuelven promesas):
//   obtenerTabla(pisoId)              → Tabla
//   registrarPuntos(nivelId, puntos)  → { antes: {puesto, puntos}, despues: {puesto, puntos}, tabla: Tabla }
// Tabla = {
//   pisoId, semana: { id: '2026-W49', cierre: <ms epoch> },
//   zonas: { ascenso: 5, reestructuracion: 5 },
//   jugadores: [{ id, nombre, iniciales, color, puntos, esVos }]   // ordenados por puesto (1° primero)
// }
//
// IMPLEMENTACIÓN ACTUAL: simulación local. 29 compañeros determinísticos por (semana, piso),
// guardados en localStorage, cuyos puntos crecen a distinto ritmo a lo largo de la semana
// (así la tabla "se mueve" sola). Los puntos del jugador se guardan por piso y semana.
// Para usar un servidor real: reemplazar el cuerpo de obtenerTabla/registrarPuntos por
// fetch() al contrato de DISENO.md §9 y dejar el resto igual. calcularPuntos es pura y el
// servidor debería recalcularla con el desglose para validar.

const CLAVE = 'human.ranking.v1';
const TAM_LIGA = 30;
const ZONAS = { ascenso: 5, reestructuracion: 5 };
const LATENCIA_MS = 0; // subir para simular red
const COLORES = ['#1FB59A', '#8B6CF6', '#FF8A5B', '#1E2140', '#F0AE1F', '#4A4F6E'];
const NOMBRES = [
  'Martina G.', 'Facundo R.', 'Lucía P.', 'Joaquín S.', 'Camila B.', 'Nahuel T.', 'Valentina M.',
  'Santiago L.', 'Florencia D.', 'Tomás A.', 'Agustina F.', 'Matías C.', 'Sofía H.', 'Bruno V.',
  'Micaela O.', 'Gonzalo I.', 'Rocío N.', 'Franco E.', 'Julieta Q.', 'Ezequiel K.', 'Daniela Z.',
  'Andrés U.', 'Mariana J.', 'Ramiro Y.', 'Carolina W.', 'Diego X.', 'Belén R.', 'Lautaro M.',
  'Paula S.', 'Iván G.', 'Milagros T.', 'Emiliano P.'
];

// ---------- Puntos de una partida (pura) ----------
const BASE = { 5: 100, 6: 150, 7: 220, 8: 300, 9: 400, 10: 500 };
export function calcularPuntos({ tamano, sellos, seg, fallos = 0, pistas = 0 }) {
  const base = BASE[tamano] || 100 + (tamano - 5) * 100;
  const objetivo = tamano * tamano * 3; // segundos "esperados"
  const lineas = [];
  lineas.push({ clave: 'base', texto: `Agenda ${tamano}×${tamano}`, valor: base });
  lineas.push({ clave: 'sellos', texto: `Sellos ×${sellos}`, valor: Math.round(base * 0.1) * sellos });
  const vel = Math.max(0, Math.min(1, (2 * objetivo - seg) / objetivo));
  lineas.push({ clave: 'tiempo', texto: `Tiempo ${Math.floor(seg / 60)}:${String(seg % 60).padStart(2, '0')}`, valor: Math.round(base * 0.5 * vel) });
  lineas.push({ clave: 'errores', texto: `Errores ×${fallos}`, valor: -Math.round(base * 0.1) * fallos });
  lineas.push({ clave: 'pistas', texto: `Pistas ×${pistas}`, valor: -Math.round(base * 0.2) * pistas });
  const suma = lineas.reduce((s, l) => s + l.valor, 0);
  return { lineas, total: Math.max(Math.round(base * 0.1), suma) };
}

// ---------- Semana laboral (lunes 00:00 local → lunes siguiente) ----------
function inicioSemana(ahora = new Date()) {
  const f = new Date(ahora); f.setHours(0, 0, 0, 0);
  f.setDate(f.getDate() - ((f.getDay() + 6) % 7));
  return f;
}
function idSemana(ini) {
  const jue = new Date(ini); jue.setDate(ini.getDate() + 3);
  const ene1 = new Date(jue.getFullYear(), 0, 1);
  const n = 1 + Math.floor((jue - ene1) / 864e5 / 7);
  return `${jue.getFullYear()}-W${String(n).padStart(2, '0')}`;
}
export function formatoCierre(ms) {
  const h = Math.max(0, Math.floor(ms / 36e5));
  const d = Math.floor(h / 24);
  if (d > 0) return `${d} d ${h % 24} h`;
  const m = Math.max(1, Math.floor((ms % 36e5) / 6e4));
  return h > 0 ? `${h} h ${m} min` : `${m} min`;
}

// ---------- Azar sembrado ----------
function fnv(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function rng(semilla) {
  let a = semilla >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const iniciales = n => n.startsWith('Legajo') ? n.slice(-2) : n.split(/\s+/).map(p => p[0]).join('').slice(0, 2).toUpperCase();

// ---------- Almacenamiento del simulacro ----------
function leer() {
  try { return JSON.parse(localStorage.getItem(CLAVE)) || null; } catch (e) { return null; }
}
function escribir(d) {
  try { localStorage.setItem(CLAVE, JSON.stringify(d)); } catch (e) { /* sin almacenamiento */ }
}
function datosSemana() {
  const ini = inicioSemana();
  const id = idSemana(ini);
  let d = leer();
  if (!d || d.semana !== id) d = { v: 1, semana: id, pisos: {} }; // semana nueva: tabla en cero
  const fin = new Date(ini); fin.setDate(ini.getDate() + 7);
  return { d, ini: ini.getTime(), fin: fin.getTime() };
}

function plantel(d, pisoId) {
  const k = String(pisoId);
  if (!d.pisos[k]) d.pisos[k] = { vos: 0 };
  const p = d.pisos[k];
  if (!Array.isArray(p.plantel)) {
    const r = rng(fnv(`${d.semana}|${k}`));
    const nombres = NOMBRES.slice();
    for (let i = nombres.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [nombres[i], nombres[j]] = [nombres[j], nombres[i]]; }
    const porPartida = 260 * (1 + 0.35 * (Number(pisoId) - 1 || 0));
    p.plantel = [];
    for (let i = 0; i < TAM_LIGA - 1; i++) {
      const nombre = r() < 0.18 ? `Legajo ${String(Math.floor(r() * 9000) + 100).padStart(4, '0')}` : nombres[i];
      p.plantel.push({
        id: `c${k}-${i}`, nombre, color: COLORES[Math.floor(r() * COLORES.length)],
        objetivo: Math.round(porPartida * (0.4 + 12 * Math.pow(r(), 1.9))), // partidas "de" la semana
        ritmo: 0.55 + r() * 1.0 // < 1 madruga, > 1 junta todo el viernes
      });
    }
  }
  return p;
}

function armarTabla(d, pisoId, ini, fin, ahora = Date.now()) {
  const p = plantel(d, pisoId);
  const frac = Math.max(0, Math.min(1, (ahora - ini) / (fin - ini)));
  const jugadores = p.plantel.map(c => ({
    id: c.id, nombre: c.nombre, iniciales: iniciales(c.nombre), color: c.color, esVos: false,
    puntos: Math.round(c.objetivo * (0.03 + 0.97 * Math.pow(frac, c.ritmo)))
  }));
  jugadores.push({ id: 'vos', nombre: 'Vos', iniciales: 'VOS', color: '#FFC83D', esVos: true, puntos: p.vos || 0 });
  // A igual puntaje queda arriba quien llegó antes: el jugador va último en el empate.
  jugadores.sort((a, b) => b.puntos - a.puntos || (a.esVos ? 1 : b.esVos ? -1 : 0));
  return { pisoId: Number(pisoId), semana: { id: d.semana, cierre: fin }, zonas: { ...ZONAS }, jugadores };
}

const esperar = () => new Promise(r => setTimeout(r, LATENCIA_MS));
const puestoDe = t => { const i = t.jugadores.findIndex(j => j.esVos); return { puesto: i + 1, puntos: t.jugadores[i].puntos }; };

// ---------- Servicio ----------
export async function obtenerTabla(pisoId) {
  await esperar();
  const { d, ini, fin } = datosSemana();
  const t = armarTabla(d, pisoId, ini, fin);
  escribir(d);
  return t;
}

export async function registrarPuntos(nivelId, puntos) {
  await esperar();
  const pisoId = String(nivelId).split('-')[0];
  const { d, ini, fin } = datosSemana();
  const ahora = Date.now();
  const antes = puestoDe(armarTabla(d, pisoId, ini, fin, ahora));
  plantel(d, pisoId).vos = (d.pisos[pisoId].vos || 0) + Math.max(0, Math.round(puntos));
  escribir(d);
  const tabla = armarTabla(d, pisoId, ini, fin, ahora);
  return { antes, despues: puestoDe(tabla), tabla };
}
