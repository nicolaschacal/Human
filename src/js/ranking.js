// Tabla de productividad: UNA liga semanal por jugador (no depende del piso). Ver DISENO.md §9.
//
// INTERFAZ (la UI solo usa estas funciones; las asíncronas devuelven promesas):
//   obtenerLiga()                     → Liga
//   registrarPuntos(nivelId, puntos)  → { antes: {puesto, puntos}, despues: {puesto, puntos}, liga: Liga }
//   marcarResultadoVisto()            → void   (el aviso de ascenso/descenso se muestra una sola vez)
// Liga = {
//   semana: { id: '2026-W49', cierre: <ms epoch> },
//   division: { id: 'junior', nombre: 'Junior', nivel: 1, total: 7 },
//   zonas: { ascenso: 5, reestructuracion: 5 },        // 0 donde no se puede subir/bajar más
//   jugadores: [{ id, nombre, iniciales, color, puntos, esVos }],   // ordenados (1° primero)
//   resultadoAnterior: null | { semana, puesto, tipo: 'ascenso'|'descenso'|'permanece', de, a }  // ids de división
// }
//
// IMPLEMENTACIÓN ACTUAL: simulación local. 29 compañeros determinísticos por (semana, división),
// guardados en localStorage, cuyos puntos crecen a distinto ritmo durante la semana. Al cambiar la
// semana se cierra la anterior: top 5 asciende, últimos 5 se reestructuran (si jugó algo).
// Para usar un servidor real: reemplazar el cuerpo de estas funciones por fetch() al contrato de
// DISENO.md §9 y dejar el resto igual. calcularPuntos es pura y el servidor debería recalcularla.

const CLAVE = 'human.liga.v2';
const CLAVE_VIEJA = 'human.ranking.v1'; // tablas por piso (v1): se migran los puntos de la semana
const TAM_LIGA = 30;
const ZONA = 5;
const LATENCIA_MS = 0; // subir para simular red
export const DIVISIONES = [
  { id: 'pasante', nombre: 'Pasante' },
  { id: 'junior', nombre: 'Junior' },
  { id: 'semi-senior', nombre: 'Semi Senior' },
  { id: 'senior', nombre: 'Senior' },
  { id: 'gerente', nombre: 'Gerente' },
  { id: 'director', nombre: 'Director' },
  { id: 'directorio', nombre: 'Directorio' }
];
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
const acotar = n => Math.max(0, Math.min(DIVISIONES.length - 1, n | 0));
const zonasDe = div => ({ ascenso: div < DIVISIONES.length - 1 ? ZONA : 0, reestructuracion: div > 0 ? ZONA : 0 });

// ---------- Almacenamiento del simulacro ----------
function leer(clave) {
  try { return JSON.parse(localStorage.getItem(clave)) || null; } catch (e) { return null; }
}
function escribir(d) {
  try { localStorage.setItem(CLAVE, JSON.stringify(d)); } catch (e) { /* sin almacenamiento */ }
}

// Compañeros de una (semana, división): más exigentes cuanto más alta la división.
function crearPlantel(semana, div) {
  const r = rng(fnv(`${semana}|liga|${div}`));
  const nombres = NOMBRES.slice();
  for (let i = nombres.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [nombres[i], nombres[j]] = [nombres[j], nombres[i]]; }
  const porPartida = 260 * (1 + 0.35 * div);
  const plantel = [];
  for (let i = 0; i < TAM_LIGA - 1; i++) {
    const nombre = r() < 0.18 ? `Legajo ${String(Math.floor(r() * 9000) + 100).padStart(4, '0')}` : nombres[i];
    plantel.push({
      id: `c${div}-${i}`, nombre, color: COLORES[Math.floor(r() * COLORES.length)],
      objetivo: Math.round(porPartida * (0.4 + 12 * Math.pow(r(), 1.9))), // puntos "de" la semana
      ritmo: 0.55 + r() * 1.0 // < 1 madruga, > 1 junta todo el viernes
    });
  }
  return plantel;
}

function ordenar(d, frac) {
  const jugadores = d.plantel.map(c => ({
    id: c.id, nombre: c.nombre, iniciales: iniciales(c.nombre), color: c.color, esVos: false,
    puntos: Math.round(c.objetivo * (0.03 + 0.97 * Math.pow(frac, c.ritmo)))
  }));
  jugadores.push({ id: 'vos', nombre: 'Vos', iniciales: 'VOS', color: '#FFC83D', esVos: true, puntos: d.vos || 0 });
  // A igual puntaje queda arriba quien llegó antes: el jugador va último en el empate.
  jugadores.sort((a, b) => b.puntos - a.puntos || (a.esVos ? 1 : b.esVos ? -1 : 0));
  return jugadores;
}

// Estado de la semana actual. Si cambió la semana, cierra la anterior (ascenso/descenso).
function datosLiga() {
  const ini = inicioSemana();
  const id = idSemana(ini);
  const fin = new Date(ini); fin.setDate(ini.getDate() + 7);
  let d = leer(CLAVE);
  if (!d || d.v !== 2) {
    // Primera vez (o datos viejos): arranca en Pasante. Los puntos de esta semana en las
    // tablas por piso (v1) se suman a la liga única; después se borra la clave vieja.
    const viejo = leer(CLAVE_VIEJA);
    const vos = viejo && viejo.semana === id && viejo.pisos
      ? Object.values(viejo.pisos).reduce((s, p) => s + (p && p.vos || 0), 0) : 0;
    try { localStorage.removeItem(CLAVE_VIEJA); } catch (e) { /* nada */ }
    d = { v: 2, semana: id, division: 0, vos, plantel: crearPlantel(id, 0), resultado: null };
  } else if (d.semana !== id) {
    let div = acotar(d.division);
    if ((d.vos || 0) > 0 && Array.isArray(d.plantel)) {
      // Solo se evalúa a quien jugó: si no sumaste nada, la semana no cuenta (ni para bien ni para mal).
      const final = ordenar(d, 1);
      const puesto = final.findIndex(j => j.esVos) + 1;
      const z = zonasDe(div);
      const de = div;
      if (puesto <= z.ascenso) div = acotar(div + 1);
      else if (puesto > final.length - z.reestructuracion) div = acotar(div - 1);
      const tipo = div > de ? 'ascenso' : div < de ? 'descenso' : 'permanece';
      d.resultado = { semana: d.semana, puesto, tipo, de: DIVISIONES[de].id, a: DIVISIONES[div].id };
    }
    d = { v: 2, semana: id, division: div, vos: 0, plantel: crearPlantel(id, div), resultado: d.resultado || null };
  }
  d.division = acotar(d.division);
  if (!Array.isArray(d.plantel)) d.plantel = crearPlantel(id, d.division);
  return { d, ini: ini.getTime(), fin: fin.getTime() };
}

function armarLiga(d, ini, fin, ahora = Date.now()) {
  const frac = Math.max(0, Math.min(1, (ahora - ini) / (fin - ini)));
  const div = DIVISIONES[d.division];
  return {
    semana: { id: d.semana, cierre: fin },
    division: { id: div.id, nombre: div.nombre, nivel: d.division, total: DIVISIONES.length },
    zonas: zonasDe(d.division),
    jugadores: ordenar(d, frac),
    resultadoAnterior: d.resultado ? { ...d.resultado } : null
  };
}

const esperar = () => new Promise(r => setTimeout(r, LATENCIA_MS));
const puestoDe = t => { const i = t.jugadores.findIndex(j => j.esVos); return { puesto: i + 1, puntos: t.jugadores[i].puntos }; };

// ---------- Servicio ----------
export async function obtenerLiga() {
  await esperar();
  const { d, ini, fin } = datosLiga();
  escribir(d);
  return armarLiga(d, ini, fin);
}

// nivelId queda para el servidor (validación/idempotencia); la liga es la misma en todos los pisos.
export async function registrarPuntos(nivelId, puntos) {
  await esperar();
  const { d, ini, fin } = datosLiga();
  const ahora = Date.now();
  const antes = puestoDe(armarLiga(d, ini, fin, ahora));
  d.vos = (d.vos || 0) + Math.max(0, Math.round(puntos));
  escribir(d);
  const liga = armarLiga(d, ini, fin, ahora);
  return { antes, despues: puestoDe(liga), liga };
}

export function marcarResultadoVisto() {
  const d = leer(CLAVE);
  if (d && d.resultado) { d.resultado = null; escribir(d); }
}

export const nombreDivision = id => (DIVISIONES.find(x => x.id === id) || DIVISIONES[0]).nombre;
