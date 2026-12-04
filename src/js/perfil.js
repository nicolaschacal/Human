// Credencial del jugador (pestaña Legajo): número de legajo, nombre, foto (avatar), marco,
// división más alta alcanzada y marcas de partidas para los logros. Persiste en localStorage.
const CLAVE = 'human.perfil.v1';
export const NOMBRE_MAX = 16;
export const NOMBRE_DEFECTO = 'Empleado';

function nuevo() {
  return {
    legajo: 1000 + Math.floor(Math.random() * 9000), // se genera una sola vez: "LEGAJO N° 00xxxx"
    nombre: NOMBRE_DEFECTO, avatar: 'maia', marco: 'ninguno',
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
export const numeroLegajo = () => String(cargar().legajo).padStart(6, '0');

export function limpiarNombre(txt) {
  const n = String(txt || '').replace(/\s+/g, ' ').trim().slice(0, NOMBRE_MAX);
  return n || NOMBRE_DEFECTO;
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
  guardar();
}

export function logrosVistos() { return cargar().logrosVistos; }
export function marcarLogrosVistos(ids) { cargar().logrosVistos = ids.slice(); guardar(); }
