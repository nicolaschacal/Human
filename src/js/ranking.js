// Tabla de productividad: UNA liga semanal por jugador (no depende del piso). Ver DISENO.md §9.
//
// INTERFAZ (la UI solo usa estas funciones; las asíncronas devuelven promesas):
//   obtenerLiga()                     → Liga
//   registrarPuntos(nivelId, puntos)  → { antes: {puesto, puntos}, despues: {puesto, puntos}, liga: Liga, mejora, delta }
//                                       (mejora: false si no superó su mejor puntaje de esa agenda esta semana; delta: puntos que sumó)
//   marcarResultadoVisto()            → void   (el aviso de ascenso/descenso se muestra una sola vez)
// Liga = {
//   semana: { id: '2026-W49', cierre: <ms epoch> },
//   division: { id: 'junior', nombre: 'Junior', nivel: 1, total: 7 },
//   grupo: { numero }, zonas: { ascenso: 5, reestructuracion: 5 },   // 0 donde no se puede subir/bajar más
//   jugadores: [{ id, nombre, iniciales, color, avatar, marco, puntos, esVos, bot }],   // ordenados (1° primero)
//   resultadoAnterior: null | { semana, puesto, tipo: 'ascenso'|'descenso'|'permanece', de, a }  // ids de división
// }
//
// IMPLEMENTACIÓN: servidor real (api/v1, Vercel + Neon). Este archivo es COMPARTIDO: el servidor importa
// las funciones puras (calcularPuntos, semanaDe, botsDe, ordenarTabla, zonasDe, DIVISIONES) para que la
// fórmula y los bots sean idénticos en los dos lados. Todo lo que toca window/localStorage está en
// funciones del cliente. Sin red: muestra la última tabla guardada y encola las partidas para reenviarlas.
import { humanoDeSemilla } from './humanos.js';
import { perfil, fijarLegajo, guardarCredencial, NOMBRE_DEFECTO } from './perfil.js';

export const TAM_GRUPO = 30;
export const ZONA = 5;
export const DIVISIONES = [
  { id: 'pasante', nombre: 'Pasante' },
  { id: 'junior', nombre: 'Junior' },
  { id: 'semi-senior', nombre: 'Semi Senior' },
  { id: 'senior', nombre: 'Senior' },
  { id: 'gerente', nombre: 'Gerente' },
  { id: 'director', nombre: 'Director' },
  { id: 'directorio', nombre: 'Directorio' }
];
export const AVATAR_IDS = ['maia', 'maia-sospechosa', 'reloj', 'cafetera', 'impresora', 'bidon', 'archivo', 'maia-auricular'];
export const MARCO_IDS = ['ninguno', 'junior', 'semi-senior', 'senior', 'gerente', 'director', 'directorio']; // índice = división
const COLORES = ['#1FB59A', '#8B6CF6', '#FF8A5B', '#1E2140', '#F0AE1F', '#4A4F6E'];

// ---------- Puntos de una partida (pura; el servidor la recalcula) ----------
const BASE = { 5: 100, 6: 150, 7: 220, 8: 300, 9: 400, 10: 500 };
let ultimoDesglose = null; // lo último que calculó la UI: registrarPuntos lo manda al servidor
// plazos: días u horas con plazo entregados a tiempo (año 2). +50 cada uno; el servidor lo topea con los del nivel.
export const BONO_PLAZO = 50;
export function calcularPuntos({ tamano, sellos, seg, fallos = 0, pistas = 0, mult = 1, plazos = 0 }) {
  const base = BASE[tamano] || 100 + (tamano - 5) * 100;
  const objetivo = tamano * tamano * 3; // segundos "esperados"
  const lineas = [];
  lineas.push({ clave: 'base', texto: `Agenda ${tamano}×${tamano}`, valor: base });
  lineas.push({ clave: 'sellos', texto: `Sellos ×${sellos}`, valor: Math.round(base * 0.1) * sellos });
  const vel = Math.max(0, Math.min(1, (2 * objetivo - seg) / objetivo));
  lineas.push({ clave: 'tiempo', texto: `Tiempo ${Math.floor(seg / 60)}:${String(seg % 60).padStart(2, '0')}`, valor: Math.round(base * 0.5 * vel) });
  lineas.push({ clave: 'errores', texto: `Errores ×${fallos}`, valor: -Math.round(base * 0.1) * fallos });
  lineas.push({ clave: 'pistas', texto: `Pistas ×${pistas}`, valor: -Math.round(base * 0.2) * pistas });
  if (plazos > 0) lineas.push({ clave: 'plazos', texto: `Plazos ×${plazos}`, valor: BONO_PLAZO * plazos });
  const suma = lineas.reduce((s, l) => s + l.valor, 0);
  const m = mult === 2 ? 2 : 1; // ×2 solo en la evaluación de desempeño (el servidor lo decide por el nivel)
  const total = Math.max(Math.round(base * 0.1), suma) * m;
  ultimoDesglose = { tamano, sellos, seg, fallos, pistas, plazos, total };
  return { lineas, total, mult: m };
}

// ---------- Oficina (equipo de amigos): niveles y meta semanal, compartidos por el juego y el servidor ----------
// Niveles por nombre (textos en i18n: oficina.nivel.N). La oficina sube de nivel si cumple la meta de la semana; nunca baja.
export const NIVELES_OFICINA = 7; // 0 Sótano · 1 Cubículos · 2 Open space · 3 Piso 12 · 4 Gerencia · 5 Directorio · 6 Penthouse
export const TAM_OFICINA = 30;
// Puestos en broma que el gerente asigna en la oficina (textos en i18n: rol.<id>)
// Cargos de oficina: se ganan cuando la oficina sube de piso (nivel) y el gerente de la semana los asigna.
// Son solo estética: el chip en la Liga y la Oficina, y el fondo del cargo para la foto de legajo de quien lo tiene.
export const CARGOS = [
  { id: 'pasante', nivel: 0, fondo: 'subsuelo' },
  { id: 'fotocopias', nivel: 1, fondo: 'fotocopias' }, { id: 'cafe', nivel: 1, fondo: 'cocina' },
  { id: 'recepcion', nivel: 2, fondo: 'ascensor' }, { id: 'reuniones', nivel: 2, fondo: 'reuniones' },
  { id: 'informatico', nivel: 3, fondo: 'servidores' }, { id: 'excel', nivel: 3, fondo: 'archivo' },
  { id: 'pausas', nivel: 4, fondo: 'bano' }, { id: 'clima', nivel: 4, fondo: 'ventana' },
  { id: 'sinergia', nivel: 5, fondo: 'directorio' }, { id: 'asistente', nivel: 6, fondo: 'laboratorio' }
];
export const PUESTOS = CARGOS.map(c => c.id);
export const cargoPorId = id => CARGOS.find(c => c.id === id) || null;
// Meta semanal de la oficina: queda fija desde el lunes (no depende de cuántos jugaron hasta ahora).
// Es lo más alto entre: puntos por persona de la oficina (crece con el piso) y el 90 % de lo que hizo la oficina la
// semana anterior. Así no se cumple el primer día y se adapta sola: si una semana no llegan, la siguiente baja.
// Con menos de 2 personas activas en la semana no hay meta (no se puede subir de piso).
export const metaPorPersona = nivel => 3000 + 1000 * Math.max(0, nivel);
export const FACTOR_SEMANA_ANTERIOR = 0.9;
export const metaOficina = (nivel, miembros, totalAnterior = 0) =>
  Math.ceil(Math.max(metaPorPersona(nivel) * Math.max(2, miembros), FACTOR_SEMANA_ANTERIOR * (totalAnterior || 0)) / 500) * 500;

// ---------- Semana laboral: lunes 00:00 America/Montevideo (UTC−3 fijo, sin horario de verano) ----------
const OFFSET = 3 * 36e5;
export function semanaDe(ms = Date.now()) {
  const l = new Date(ms - OFFSET); // los campos UTC de l son la hora local de Montevideo
  const dia = (l.getUTCDay() + 6) % 7;
  const ini = Date.UTC(l.getUTCFullYear(), l.getUTCMonth(), l.getUTCDate() - dia);
  const jue = new Date(ini + 3 * 864e5);
  const n = 1 + Math.floor((jue - Date.UTC(jue.getUTCFullYear(), 0, 1)) / (7 * 864e5));
  return { id: `${jue.getUTCFullYear()}-W${String(n).padStart(2, '0')}`, inicio: ini + OFFSET, cierre: ini + OFFSET + 7 * 864e5 };
}
export function formatoCierre(ms) {
  const h = Math.max(0, Math.floor(ms / 36e5));
  const d = Math.floor(h / 24);
  if (d > 0) return `${d} d ${h % 24} h`;
  const m = Math.max(1, Math.floor((ms % 36e5) / 6e4));
  return h > 0 ? `${h} h ${m} min` : `${m} min`;
}

// ---------- Bots de relleno (puros y determinísticos) ----------
function fnv(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function rng(semilla) {
  let a = semilla >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
// Iniciales para el círculo sin foto: "id004821" → "21"; "Ana P." → "AP"; "lucia.m" → "LM"; "Kenji" → "KE".
export const iniciales = n => {
  if (/^id\d/i.test(n)) return n.slice(-2);
  const partes = String(n).replace(/[^\p{L}\s]+/gu, ' ').split(/\s+/).filter(Boolean);
  const ini = partes.length > 1 ? partes.map(p => p[0]).join('') : (partes[0] || '?').slice(0, 2);
  return ini.slice(0, 2).toUpperCase();
};
export const nombreJugadorPorDefecto = legajo => 'id' + String(legajo).padStart(6, '0');
const nombreMostradoLocal = yo => (yo.nombre === 'Empleado' ? nombreJugadorPorDefecto(yo.legajo) : yo.nombre);
export const zonasDe = div => ({ ascenso: div < DIVISIONES.length - 1 ? ZONA : 0, reestructuracion: div > 0 ? ZONA : 0 });

// Nombres de bots: la mitad con el formato genérico "id" + 4–6 cifras (como el nombre por defecto de los jugadores) y la otra
// mitad con usuarios como los que elige la gente. Nombres internacionales que se leen bien en los 8 idiomas.
const NOMBRES_BOT = ['Lucia', 'Kenji', 'Marta', 'Tomas', 'Ana', 'Joaquin', 'Sofia', 'Pedro', 'Elena', 'Hugo', 'Mia', 'Leo', 'Nora', 'Diego', 'Yuki', 'Carlos',
  'Laura', 'Mateo', 'Emma', 'Lukas', 'Chloe', 'Marco', 'Sara', 'Jin', 'Camila', 'Pablo', 'Clara', 'Nico', 'Irene', 'Andre', 'Julia', 'Sam', 'Vera', 'Omar',
  'Alba', 'Felix', 'Noa', 'Ivan', 'Lena', 'Rafa', 'Inés', 'Dani', 'Eva', 'Theo', 'Luna', 'Bruno', 'Rosa', 'Axel', 'Maya', 'Gonzalo', 'Anja', 'Hana', 'Paula', 'Ravi'];
const SUFIJOS_BOT = ['dev', 'ok', 'tv', 'real', 'x', 'work', 'pm', 'xx'];
function nombreBot(q, i) {
  if (q() < 0.5) { const cifras = 4 + Math.floor(q() * 3); return 'id' + String(Math.floor(q() * 10 ** cifras)).padStart(cifras, '0'); }
  const n = NOMBRES_BOT[Math.floor(q() * NOMBRES_BOT.length)], minus = n.toLowerCase(), L = () => String.fromCharCode(97 + Math.floor(q() * 26));
  const num = () => String(Math.floor(q() * 90) + 10);
  switch (Math.floor(q() * 8)) {
    case 0: return `${minus}.${L()}`;
    case 1: return n;
    case 2: return `${minus}_${num()}`;
    case 3: return `${minus}${L().toUpperCase()}`;
    case 4: return `${n} ${L().toUpperCase()}.`;
    case 5: return minus;
    case 6: return `${minus}.${SUFIJOS_BOT[Math.floor(q() * SUFIJOS_BOT.length)]}`;
    default: return `${n}${num()}`;
  }
}

// `cantidad` bots para la semilla (semana|división|grupo). frac = parte de la semana transcurrida (0..1):
// sus puntos crecen durante la semana a distinto ritmo. Son más exigentes cuanto más alta la división.
// `evitar`: nombres (en minúsculas) de los jugadores reales del grupo: un bot nunca se llama igual que uno de ellos.
export function botsDe(semilla, division, cantidad, frac, evitar = null) {
  const r = rng(fnv(`bots|${semilla}`));
  const porPartida = 260 * (1 + 0.35 * division);
  const bots = [], usados = new Set(evitar || []);
  for (let i = 0; i < TAM_GRUPO - 1; i++) {
    // Identidad propia de cada bot (semilla|puesto): conserva nombre y foto toda la semana, haya o no jugadores reales en el grupo.
    const q = rng(fnv(`bot|${semilla}|${i}`));
    let nombre = nombreBot(q);
    const foto = q() < 0.4;
    const fotoId = AVATAR_IDS[Math.floor(q() * AVATAR_IDS.length)];
    const base = nombre;
    for (let k = 2; usados.has(nombre.toLowerCase()); k++) nombre = `${base}${k}`;
    usados.add(nombre.toLowerCase());
    const objetivo = Math.round(porPartida * (0.4 + 12 * Math.pow(r(), 1.9)));
    const ritmo = 0.55 + r() * 1.0; // < 1 madruga, > 1 junta todo el viernes
    const color = COLORES[Math.floor(r() * COLORES.length)];
    const avatar = AVATAR_IDS[Math.floor(r() * AVATAR_IDS.length)]; // (se sigue consumiendo para no mover el resto del grupo)
    const marco = r() < 0.5 ? MARCO_IDS[division] : 'ninguno';
    if (i < cantidad) bots.push({
      id: `b${i}`, nombre, iniciales: iniciales(nombre), color, avatar: humanoDeSemilla(`${semilla}|${i}`), foto: true, marco, esVos: false, bot: true,
      puntos: Math.round(objetivo * (0.03 + 0.97 * Math.pow(Math.max(0, Math.min(1, frac)), ritmo))), orden: -1
    });
  }
  return bots;
}
// Más puntos primero; a igual puntaje, quien llegó antes (los bots "llegaron" primero).
export const ordenarTabla = js => js.sort((a, b) => b.puntos - a.puntos || (a.orden ?? 0) - (b.orden ?? 0));

// =====================================================================================
// Cliente
// =====================================================================================
const CLAVE = 'human.liga.v3';
const VIEJAS = ['human.liga.v2', 'human.ranking.v1'];
const enNavegador = typeof window !== 'undefined' && typeof localStorage !== 'undefined';
// Dentro de la app (Capacitor) la página vive en https://localhost: la API se llama con URL absoluta.
export const API_BASE = enNavegador && window.Capacitor ? 'https://humaia.chaccal.com/api/v1' : '/api/v1';

function leer() {
  try { return JSON.parse(localStorage.getItem(CLAVE)) || {}; } catch (e) { return {}; }
}
function escribir(d) {
  try { localStorage.setItem(CLAVE, JSON.stringify(d)); } catch (e) { /* sin almacenamiento */ }
}
function uuid() {
  if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16);
  });
}

async function api(ruta, { metodo = 'GET', cuerpo, token } = {}) {
  const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const t = ctl && setTimeout(() => ctl.abort(), 8000);
  try {
    const resp = await fetch(API_BASE + ruta, {
      method: metodo, signal: ctl && ctl.signal,
      headers: { ...(cuerpo ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: cuerpo ? JSON.stringify(cuerpo) : undefined
    });
    const datos = resp.status === 204 ? null : await resp.json().catch(() => null);
    if (!resp.ok) { const e = new Error((datos && datos.error) || `HTTP ${resp.status}`); e.status = resp.status; e.datos = datos; throw e; }
    return datos;
  } finally { if (t) clearTimeout(t); }
}

// Alta / actualización del jugador anónimo (uuid del dispositivo + token). Además manda los cambios
// de nombre, foto y marco del Legajo: se compara con lo último sincronizado en cada llamada.
let enCurso = null;
function asegurarJugador(estricto = false) {
  if (enCurso) return enCurso;
  enCurso = (async () => {
    const d = leer();
    const yo = perfil();
    let cred = { nombre: yo.nombre, avatar: yo.avatar, marco: yo.marco, titulo: yo.titulo || null };
    let firma = JSON.stringify(cred);
    if (d.token && d.sync === firma) return d;
    if (!d.id) d.id = uuid();
    let r;
    try {
      r = await api('/jugador', { metodo: 'POST', token: d.token, cuerpo: { id: d.id, legajo: yo.legajo, ...cred } });
    } catch (e) {
      if ((e.status === 409 && e.message === 'nombre-en-uso') || (e.status === 422 && e.message === 'nombre-inapropiado')) {
        // Otro jugador ya tiene ese nombre (o no pasa el filtro de RR.HH.). En la edición manual se avisa;
        // en segundo plano se vuelve al nombre por defecto.
        if (estricto) throw e;
        guardarCredencial({ nombre: NOMBRE_DEFECTO });
        cred = { ...cred, nombre: NOMBRE_DEFECTO }; firma = JSON.stringify(cred);
        r = await api('/jugador', { metodo: 'POST', token: d.token, cuerpo: { id: d.id, legajo: yo.legajo, ...cred } });
      } else
      if (e.status === 409 || e.status === 401) { // id tomado o token perdido: identidad nueva
        d.id = uuid(); d.token = null;
        r = await api('/jugador', { metodo: 'POST', cuerpo: { id: d.id, legajo: yo.legajo, ...cred } });
      } else throw e;
    }
    if (r.token) d.token = r.token;
    d.legajo = r.legajo; d.sync = firma;
    fijarLegajo(r.legajo);
    VIEJAS.forEach(k => { try { localStorage.removeItem(k); } catch (e) { /* nada */ } });
    escribir(d);
    return d;
  })().finally(() => { enCurso = null; });
  return enCurso;
}

// Manda ya la credencial al servidor (al guardar el Legajo).
// 'ok' | 'en-uso' (el nombre lo tiene otro jugador) | 'inapropiado' (no pasa el filtro o RR.HH. lo sacó) | 'sin-red'.
export async function sincronizarCredencial() {
  try { await asegurarJugador(true); return 'ok'; } catch (e) {
    return e.message === 'nombre-en-uso' ? 'en-uso' : e.message === 'nombre-inapropiado' ? 'inapropiado' : 'sin-red';
  }
}

// Si el servidor tiene 'Empleado' en tu fila pero vos tenías un nombre propio ya sincronizado, RR.HH. te lo sacó
// (3 denuncias o filtro): el Legajo vuelve al nombre por defecto. Si había un cambio sin mandar, no se toca.
function notarNombreServidor(d, liga) {
  const vos = liga && Array.isArray(liga.jugadores) && liga.jugadores.find(j => j.esVos);
  const yo = perfil();
  if (!vos || vos.nombre !== NOMBRE_DEFECTO || yo.nombre === NOMBRE_DEFECTO) return;
  if (d.sync !== JSON.stringify({ nombre: yo.nombre, avatar: yo.avatar, marco: yo.marco, titulo: yo.titulo || null })) return;
  guardarCredencial({ nombre: NOMBRE_DEFECTO });
  d.sync = JSON.stringify({ nombre: NOMBRE_DEFECTO, avatar: yo.avatar, marco: yo.marco, titulo: yo.titulo || null });
}

// Partidas pendientes (sin red): se reenvían en orden antes de cualquier otro pedido.
async function vaciarCola(d) {
  while (d.cola && d.cola.length) {
    const p = d.cola[0];
    try {
      await api('/liga/puntos', { metodo: 'POST', token: d.token, cuerpo: p });
    } catch (e) {
      if (e.status && e.status < 500 && e.status !== 429) { /* inválida o de otra semana: se descarta */ } else throw e;
    }
    d.cola.shift(); escribir(d);
  }
}

// Tabla sin servidor (primera vez sin red): bots + vos. Solo para mostrar.
function ligaLocal(d) {
  const s = semanaDe();
  const yo = perfil();
  const mis = d.mejores && d.mejores.semana === s.id ? Object.values(d.mejores.niveles).reduce((a, b) => a + b, 0) : 0;
  const frac = (Date.now() - s.inicio) / (s.cierre - s.inicio);
  const jugadores = ordenarTabla([...botsDe(`${s.id}|local`, 0, TAM_GRUPO - 1, frac, new Set([nombreMostradoLocal(yo).toLowerCase()])),
    { id: 'vos', nombre: yo.nombre, iniciales: 'VOS', color: '#FFC83D', avatar: yo.avatar, marco: yo.marco, puntos: mis, esVos: true, orden: 1 }]);
  return { semana: { id: s.id, cierre: s.cierre }, division: { id: 'pasante', nombre: 'Pasante', nivel: 0, total: DIVISIONES.length },
    grupo: { numero: 1 }, zonas: zonasDe(0), jugadores, resultadoAnterior: null, sinConexion: true, local: true };
}
function ligaCacheada(d) {
  const s = semanaDe();
  if (d.liga && d.liga.semana && d.liga.semana.id === s.id) return { ...d.liga, jugadores: d.liga.jugadores.map(j => ({ ...j })), sinConexion: true };
  return ligaLocal(d);
}
// Última tabla guardada (para pintar al instante sin red)
export function ligaGuardada() { const d = leer(); return d.liga || null; }
// Para los avisos de MAIA: división y puesto de la última tabla real guardada esta semana (null si no hay).
export function resumenLiga() {
  const d = leer();
  if (!d.liga || !d.liga.semana || d.liga.semana.id !== semanaDe().id || d.liga.local || !Array.isArray(d.liga.jugadores)) return null;
  const i = d.liga.jugadores.findIndex(j => j.esVos);
  return { divisionId: d.liga.division.id, divisionNombre: d.liga.division.nombre, puesto: i >= 0 ? i + 1 : null };
}
const puestoDe = t => { const i = t.jugadores.findIndex(j => j.esVos); return { puesto: i + 1, puntos: i >= 0 ? t.jugadores[i].puntos : 0 }; };

// ---------- Servicio ----------
export async function obtenerLiga() {
  try {
    const d = await asegurarJugador();
    await vaciarCola(d);
    const liga = await api('/liga/actual', { token: d.token });
    notarNombreServidor(d, liga);
    d.liga = liga; escribir(d);
    return liga;
  } catch (e) {
    return ligaCacheada(leer());
  }
}

// La UI pasa el total; el desglose (lo que el servidor recalcula) es el último calcularPuntos().
export async function registrarPuntos(nivelId, puntos, desglose, ficha = null) {
  const dz = desglose || (ultimoDesglose && ultimoDesglose.total === puntos ? ultimoDesglose : null);
  const s = semanaDe();
  const partida = { nivelId, semana: s.id, ...(ficha ? { ficha } : {}), ...(dz ? { tamano: dz.tamano, sellos: dz.sellos, seg: dz.seg, fallos: dz.fallos, pistas: dz.pistas, plazos: dz.plazos || 0 } : {}) };
  // Mejor puntaje por agenda en la semana (igual que el servidor): sirve para la tabla sin red.
  const d0 = leer();
  if (!d0.mejores || d0.mejores.semana !== s.id) d0.mejores = { semana: s.id, niveles: {} };
  const previo = d0.mejores.niveles[nivelId] || 0;
  d0.mejores.niveles[nivelId] = Math.max(previo, Math.round(puntos));
  escribir(d0);
  try {
    if (!dz) throw new Error('sin desglose');
    const d = await asegurarJugador();
    await vaciarCola(d);
    const r = await api('/liga/puntos', { metodo: 'POST', token: d.token, cuerpo: partida });
    notarNombreServidor(d, r.liga);
    d.liga = r.liga; escribir(d);
    const mejora = r.partida ? !!r.partida.mejora : r.despues.puntos > r.antes.puntos;
    return { antes: r.antes, despues: r.despues, liga: r.liga, mejora, delta: Math.max(0, r.despues.puntos - r.antes.puntos) };
  } catch (e) {
    const d = leer();
    if (dz) { d.cola = (d.cola || []).filter(p => p.semana === s.id).concat([{ ...partida, enCola: true }]).slice(-50); escribir(d); }
    const liga = ligaCacheada(d);
    const delta = Math.max(0, Math.round(puntos) - previo);
    const vos = liga.jugadores.find(j => j.esVos);
    if (vos) { vos.orden = 1e15; if (liga.local) vos.puntos -= delta; ordenarTabla(liga.jugadores); }
    const antes = puestoDe(liga);
    if (vos) { vos.puntos += delta; ordenarTabla(liga.jugadores); }
    return { antes, despues: puestoDe(liga), liga, mejora: delta > 0, delta };
  }
}

// Pedido autenticado al servidor de la liga (lo usa la oficina). Tira el error con .status si falla.
export async function pedirConToken(ruta, opciones = {}) { const d = await asegurarJugador(); return api(ruta, { ...opciones, token: d.token }); }
// Token del jugador de la liga (lo crea si hace falta). Lo usa la cuenta para vincular y guardar el progreso.
export async function tokenLiga() { const d = await asegurarJugador(); return d.token; }
// Este dispositivo pasa a ser otro jugador (cuenta de Google recuperada): se olvidan la tabla, la cola y los puntajes locales.
export function adoptarJugador({ id, token, legajo }) {
  escribir({ id, token, legajo });
  if (legajo) fijarLegajo(legajo);
}

// Baja del jugador en el servidor (DELETE /jugador). Devuelve true si se borró; sin red o sin token: false (se borra lo local igual).
export async function eliminarJugadorServidor(extra) {
  const d = leer();
  if (!d.token) return false;
  try { await api('/jugador', { metodo: 'DELETE', token: d.token, cuerpo: extra || undefined }); return true; } catch (e) { return e.status === 401; }
}

export function marcarResultadoVisto() {
  const d = leer();
  if (d.liga && d.liga.resultadoAnterior) { d.liga.resultadoAnterior = null; escribir(d); }
  if (d.token) api('/liga/resultado-anterior/visto', { metodo: 'POST', token: d.token }).catch(() => { /* se reintenta al volver */ });
}

export const nombreDivision = id => (DIVISIONES.find(x => x.id === id) || DIVISIONES[0]).nombre;

// Primer arranque: registra al jugador en segundo plano (si no hay red, se reintenta en el próximo pedido).
if (enNavegador) setTimeout(() => { asegurarJugador().catch(() => { /* sin red */ }); }, 1500);
