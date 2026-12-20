// Progreso del jugador en localStorage (siempre con try/catch).
const CLAVE = 'human.progreso.v1';

// Todos los mundos y agendas desbloqueados (solo para revisión de diseño). Debe quedar en false.
const DESBLOQUEAR_TODO = false;
const enApp = () => !!(typeof window !== 'undefined' && window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());

function vacio() {
  return { estrellas: {}, tutorialVisto: false, inicioVisto: false, memosVistos: [], kpi: 0, sonido: true, dias: [], mejorRacha: 0 };
}

let estado = vacio();
let desbloquearTodo = DESBLOQUEAR_TODO;

export function cargarProgreso() {
  try {
    const crudo = localStorage.getItem(CLAVE);
    if (crudo) estado = Object.assign(vacio(), JSON.parse(crudo));
  } catch (e) {
    estado = vacio();
  }
  try {
    desbloquearTodo = DESBLOQUEAR_TODO || (!enApp() && new URLSearchParams(location.search).has('todo'));
  } catch (e) { /* nada */ }
  return estado;
}

function guardar() {
  try {
    localStorage.setItem(CLAVE, JSON.stringify(estado));
  } catch (e) { /* sin almacenamiento: se juega igual */ }
}

export function estrellasDe(idNivel) {
  return estado.estrellas[idNivel] || 0;
}

export function registrarVictoria(idNivel, estrellas) {
  if (estrellas > estrellasDe(idNivel)) {
    estado.estrellas[idNivel] = estrellas;
    guardar();
  }
}

// Cantidad de agendas ganadas (con al menos una estrella)
export function agendasGanadas() { return Object.keys(estado.estrellas || {}).length; }
export function tutorialVisto() { return !!estado.tutorialVisto; }

// Pantalla de título (HUMAIA Inc. · "Un puzzle de agendas…"): solo en el primer arranque.
// Después: bienvenida amarilla → directo al mapa. Quien ya hizo el tutorial la cuenta como vista.
// Depuración: ?inicio la fuerza.
export function inicioVisto() {
  try { if (new URLSearchParams(location.search).has('inicio')) return false; } catch (e) { /* nada */ }
  return !!(estado.inicioVisto || estado.tutorialVisto);
}
export function marcarInicio() { if (!estado.inicioVisto) { estado.inicioVisto = true; guardar(); } }
export function marcarTutorial() { estado.tutorialVisto = true; guardar(); }

export function memoVisto(idMundo) { return estado.memosVistos.includes(String(idMundo)); }
export function marcarMemo(idMundo) {
  if (!memoVisto(idMundo)) { estado.memosVistos.push(String(idMundo)); guardar(); }
}

export function mundoCompleto(mundo) {
  return mundo.niveles.every(nv => estrellasDe(nv.id) > 0);
}

export function mundoDesbloqueado(mundos, i) {
  if (desbloquearTodo || i === 0) return true;
  return mundoCompleto(mundos[i - 1]);
}

export function nivelDesbloqueado(mundos, mi, ni) {
  if (!mundoDesbloqueado(mundos, mi)) return false;
  if (desbloquearTodo || ni === 0) return true;
  return estrellasDe(mundos[mi].niveles[ni - 1].id) > 0;
}

export function sellosDeMundo(mundo) {
  return mundo.niveles.reduce((s, nv) => s + estrellasDe(nv.id), 0);
}

// Siguiente agenda pendiente (para "Fichar entrada")
export function siguientePendiente(mundos) {
  let ultimo = { mi: 0, ni: 0 };
  for (let mi = 0; mi < mundos.length; mi++) {
    for (let ni = 0; ni < mundos[mi].niveles.length; ni++) {
      if (!nivelDesbloqueado(mundos, mi, ni)) return ultimo;
      ultimo = { mi, ni };
      if (estrellasDe(mundos[mi].niveles[ni].id) === 0) return { mi, ni };
    }
  }
  return ultimo;
}

// Productividad: acumula los puntos que ya calculó ranking.js (calcularPuntos).
export function sumarKPI(pts) {
  estado.kpi = (estado.kpi || 0) + Math.max(0, Math.round(pts || 0));
  guardar();
  return pts;
}
export function kpiTotal() { return estado.kpi || 0; }

export function sonidoActivo() { return estado.sonido !== false; }
export function alternarSonido() { estado.sonido = !sonidoActivo(); guardar(); return estado.sonido; }

export function borrarProgreso() {
  estado = vacio();
  guardar();
}

// ---------- Racha diaria ("días sin faltar") ----------
// Un día cuenta como "presente" si se aprobó al menos una agenda ese día (fecha local).
export function claveDia(fecha = new Date()) {
  const f = new Date(fecha);
  return `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, '0')}-${String(f.getDate()).padStart(2, '0')}`;
}
function diaAnterior(fecha) { const f = new Date(fecha); f.setDate(f.getDate() - 1); return f; }

export function presenteHoy() { return (estado.dias || []).includes(claveDia()); }

// ---------- Días de franco (beneficio del contrato) ----------
// Cada franco cubre un día sin fichar: la racha no se corta. Se usan solos, solo para días ya pasados
// (nunca hoy) y solo si alcanzan para cubrir todo el hueco desde el último día presente.
export function francos() { return Math.max(0, estado.francos | 0); }
export function sumarFrancos(n) { estado.francos = francos() + Math.max(0, n | 0); guardar(); return estado.francos; }
// Devuelve cuántos francos se usaron ahora (0 si ninguno).
export function aplicarFrancos() {
  const dias = estado.dias || [];
  if (!dias.length || !francos()) return 0;
  const cubiertos = new Set([...dias, ...(estado.diasFranco || [])]);
  const ayer = diaAnterior(new Date());
  const hueco = [];
  let f = ayer;
  while (!cubiertos.has(claveDia(f)) && hueco.length <= francos()) { hueco.push(claveDia(f)); f = diaAnterior(f); }
  if (!hueco.length || hueco.length > francos() || claveDia(f) < dias.slice().sort()[0]) return 0;
  estado.diasFranco = [...(estado.diasFranco || []), ...hueco].slice(-60);
  estado.francos = francos() - hueco.length;
  guardar();
  return hueco.length;
}
export function esFranco(clave) { return (estado.diasFranco || []).includes(clave); }

// ---------- Hitos del contrato: período de prueba (mes 3) y contrato efectivo (mes 12) ----------
// pendientes: se ganaron pero todavía no se mostró la hoja. ganados: para siempre (títulos del legajo).
export function hitosGanados() { return estado.hitos || []; }
export function hitoPendiente() { return (estado.hitosPendientes || [])[0] || null; }
export function ganarHito(id) {
  if ((estado.hitos || []).includes(id)) return false;
  estado.hitos = [...(estado.hitos || []), id];
  estado.hitosPendientes = [...(estado.hitosPendientes || []), id];
  guardar();
  return true;
}
export function hitoVisto(id) { estado.hitosPendientes = (estado.hitosPendientes || []).filter(x => x !== id); guardar(); }
// Política de entregas (días con plazo, año 2): se explica una sola vez.
export function plazosVistos() { return !!estado.plazosVistos; }
export function marcarPlazosVistos() { estado.plazosVistos = true; guardar(); }

// Marca hoy como presente. Devuelve true si es el primer registro del día.
export function registrarDia() {
  if (!Array.isArray(estado.dias)) estado.dias = [];
  const hoy = claveDia();
  if (estado.dias.includes(hoy)) return false;
  aplicarFrancos();
  estado.dias.push(hoy);
  if (estado.dias.length > 400) estado.dias = estado.dias.slice(-400);
  estado.mejorRacha = Math.max(estado.mejorRacha || 0, rachaDias());
  guardar();
  return true;
}

// Días seguidos con presente, contando desde hoy (o desde ayer si hoy todavía no jugó)
export function rachaDias() {
  const set = new Set([...(estado.dias || []), ...(estado.diasFranco || [])]);
  let f = new Date();
  if (!set.has(claveDia(f))) f = diaAnterior(f);
  let n = 0;
  while (set.has(claveDia(f))) { n++; f = diaAnterior(f); }
  return n;
}
// Días distintos con presente (logro Empleado del mes) y primer día jugado (fecha de ingreso).
// Últimos 7 días (el más viejo primero, hoy al final): ¿fichó?
export function ultimos7() {
  const set = new Set(estado.dias || []);
  return Array.from({ length: 7 }, (_, k) => { const f = new Date(); f.setHours(12, 0, 0, 0); f.setDate(f.getDate() - (6 - k)); return set.has(claveDia(f)); });
}
export function diasPresentes() { return (estado.dias || []).length; }
export function primerDia() { return (estado.dias || []).slice().sort()[0] || null; }
export function mejorRacha() { return Math.max(estado.mejorRacha || 0, rachaDias()); }

// Cinco semanas (lunes a domingo) que terminan en la semana actual
export function calendarioAsistencia() {
  const set = new Set(estado.dias || []);
  const primero = (estado.dias || []).slice().sort()[0] || claveDia();
  const hoy = new Date(); hoy.setHours(12, 0, 0, 0);
  const dow = (hoy.getDay() + 6) % 7; // 0 = lunes
  const inicio = new Date(hoy); inicio.setDate(hoy.getDate() - dow - 28);
  const celdas = [];
  for (let i = 0; i < 35; i++) {
    const f = new Date(inicio); f.setDate(inicio.getDate() + i);
    const k = claveDia(f);
    const esHoy = k === claveDia(hoy);
    let estadoDia;
    if (f > hoy && !esHoy) estadoDia = 'futuro';
    else if (set.has(k)) estadoDia = esHoy ? 'hoy' : 'presente';
    else if (esFranco(k)) estadoDia = 'franco';
    else if (esHoy) estadoDia = 'pendiente';
    else estadoDia = k < primero ? 'sinregistro' : 'ausente';
    celdas.push({ dia: f.getDate(), estado: estadoDia });
  }
  return celdas;
}
