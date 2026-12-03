// Progreso del jugador en localStorage (siempre con try/catch).
const CLAVE = 'human.progreso.v1';

// TEMPORAL (revisión de diseño): todos los mundos y agendas desbloqueados.
// Poner en false para volver a la progresión normal.
const DESBLOQUEAR_TODO = true;

// Puntos de Productividad (KPI) por tamaño de grilla.
const BASE_KPI = { 5: 100, 6: 150, 7: 220, 8: 300, 9: 400, 10: 500 };

function vacio() {
  return { estrellas: {}, tutorialVisto: false, memosVistos: [], kpi: 0, sonido: true };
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
    desbloquearTodo = DESBLOQUEAR_TODO || new URLSearchParams(location.search).has('todo');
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

export function tutorialVisto() { return !!estado.tutorialVisto; }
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

// Productividad: suma KPI al ganar. Devuelve los puntos ganados.
export function sumarKPI(tamano, errores, pistas) {
  const base = BASE_KPI[tamano] || 100;
  const mult = errores === 0 ? 1.5 : errores === 1 ? 1.2 : 1;
  const pts = Math.max(0, Math.round(base * mult * (1 - 0.2 * (pistas || 0))));
  estado.kpi = (estado.kpi || 0) + pts;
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
