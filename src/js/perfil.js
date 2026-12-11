// Credencial del jugador (pestaña Legajo): número de legajo, nombre, foto (avatar), marco,
// división más alta alcanzada y marcas de partidas para los logros. Persiste en localStorage.
import { t } from './i18n.js';
const CLAVE = 'human.perfil.v1';
export const NOMBRE_MAX = 16;
export const NOMBRE_DEFECTO = 'Empleado';

function nuevo() {
  return {
    legajo: 1000 + Math.floor(Math.random() * 9000), // se genera una sola vez: "LEGAJO N° 00xxxx"
    nombre: NOMBRE_DEFECTO, avatar: 'maia', marco: 'ninguno', // 'maia' = todavía sin foto de legajo (MAIA pide armarla)
    creado: Date.now(), divisionMax: 0,
    marcas: {},          // { sinPistas, madrugador, horasExtra }: hitos de partidas sueltas
    logrosVistos: null   // null = todavía no se tomó la línea base (no festeja lo ya ganado)
  };
}

let estado = null;
function cargar() {
  if (estado) return estado;
  estado = nuevo();
  let habia = false;
  try {
    const crudo = localStorage.getItem(CLAVE);
    if (crudo) { estado = Object.assign(nuevo(), JSON.parse(crudo)); habia = true; }
  } catch (e) { /* sin almacenamiento */ }
  if (!habia) guardar();
  return estado;
}
function guardar() {
  try { localStorage.setItem(CLAVE, JSON.stringify(estado)); } catch (e) { /* nada */ }
}

export function perfil() { return { ...cargar() }; }
// El nombre por defecto se muestra en el idioma elegido (se guarda siempre como NOMBRE_DEFECTO).
// Sin nombre propio se muestra "id" + legajo (único, lo asigna el servidor), igual en todos los idiomas: "id004821".
export const nombreLegajo = n => 'id' + String(n).padStart(6, '0');
export const nombreMostrado = n => (n === NOMBRE_DEFECTO ? nombreLegajo(cargar().legajo) : n);
export const numeroLegajo = () => String(cargar().legajo).padStart(6, '0');

export function limpiarNombre(txt) {
  const n = String(txt || '').replace(/\s+/g, ' ').trim().slice(0, NOMBRE_MAX);
  if (!n || n === t('perfil.empleado')) return NOMBRE_DEFECTO;
  // "id" + el propio legajo es el nombre por defecto; cualquier otro "id123…" está reservado y el servidor lo rechaza.
  const m = /^id(\d+)$/i.exec(n);
  return m && Number(m[1]) === cargar().legajo ? NOMBRE_DEFECTO : n;
}

export function guardarCredencial({ nombre, avatar, marco }) {
  const e = cargar();
  if (nombre !== undefined) e.nombre = limpiarNombre(nombre);
  if (avatar) e.avatar = avatar;
  if (marco) e.marco = marco;
  guardar();
  return perfil();
}

// La liga avisa la división actual: guardamos la más alta (desbloquea marcos y el logro Ascenso).
// El servidor manda: si asignó otro N° de legajo (el sugerido ya estaba tomado), se guarda y se muestra ese.
export function fijarLegajo(n) {
  const e = cargar();
  if (Number.isInteger(n) && n > 0 && n !== e.legajo) { e.legajo = n; guardar(); return true; }
  return false;
}

export function notarDivision(nivel) {
  const e = cargar();
  if (nivel > (e.divisionMax || 0)) { e.divisionMax = nivel; guardar(); }
  return e.divisionMax;
}

// Al aprobar una agenda: hitos que no se deducen del progreso guardado.
export function registrarPartida({ pistas = 0, fecha = new Date() } = {}) {
  const e = cargar();
  const h = fecha.getHours();
  if (!pistas) e.marcas.sinPistas = true;
  if (h < 9) e.marcas.madrugador = true;
  if (h >= 22) e.marcas.horasExtra = true;
  if (fecha.getMonth() === 11) e.marcas.diciembre = true; // el suéter navideño queda para siempre
  guardar();
}

export function logrosVistos() { return cargar().logrosVistos; }
export function marcarLogrosVistos(ids) { cargar().logrosVistos = ids.slice(); guardar(); }

// ---------- Premios ----------
// Piso más alto al que llegó tu oficina (desbloquea los fondos de pisos para siempre).
export function notarPiso(nivel) {
  const e = cargar();
  if (Number.isInteger(nivel) && nivel > (e.pisoMax || 0)) { e.pisoMax = nivel; guardar(); }
  return e.pisoMax || 0;
}
// Consumibles: pistas gratis y «borrar marca» gratis. Se usan antes que la publicidad.
export const consumibles = () => ({ pistas: cargar().pistasGratis || 0, vidas: cargar().vidasGratis || 0 });
export function sumarConsumible(tipo, n = 1) {
  const e = cargar(), k = tipo === 'vida' ? 'vidasGratis' : 'pistasGratis';
  e[k] = Math.max(0, (e[k] || 0) + n); guardar(); return e[k];
}
export function gastarConsumible(tipo) {
  const e = cargar(), k = tipo === 'vida' ? 'vidasGratis' : 'pistasGratis';
  if (!(e[k] > 0)) return false;
  e[k]--; guardar(); return true;
}
// Una vez por clave (ascenso de una semana, bono de un escalón): true la primera vez.
export function cobrarUnaVez(clave) {
  const e = cargar();
  e.cobrados = e.cobrados || [];
  if (e.cobrados.includes(clave)) return false;
  e.cobrados.push(clave); if (e.cobrados.length > 120) e.cobrados = e.cobrados.slice(-120);
  guardar(); return true;
}
// Premios de la foto ya anunciados (para avisar solo lo nuevo). null = todavía sin línea base.
export const premiosVistos = () => cargar().premiosVistos || null;
export function marcarPremiosVistos(ids) { const e = cargar(); e.premiosVistos = Array.from(new Set([...(e.premiosVistos || []), ...ids])); guardar(); }
// Título elegido para mostrar en la Liga y el Legajo ('l:<logro>' o 'c:<cargo>'), o null.
export function fijarTitulo(id) { const e = cargar(); e.titulo = id || null; guardar(); }
// Historial laboral: cargos que tuviste en tu oficina (lo manda el servidor). Son títulos que podés mostrar.
export function guardarCargos(lista) {
  if (!Array.isArray(lista)) return;
  const e = cargar(), l = lista.filter(x => typeof x === 'string').slice(0, 20);
  if (JSON.stringify(l) !== JSON.stringify(e.misCargos || [])) { e.misCargos = l; guardar(); }
}
