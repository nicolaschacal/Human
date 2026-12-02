// Progreso del jugador en localStorage (siempre con try/catch).
const CLAVE = 'human.progreso.v1';

function vacio() {
  return { estrellas: {}, tutorialVisto: false, memosVistos: [] };
}

let estado = vacio();
let desbloquearTodo = false;

export function cargarProgreso() {
  try {
    const crudo = localStorage.getItem(CLAVE);
    if (crudo) estado = Object.assign(vacio(), JSON.parse(crudo));
  } catch (e) {
    estado = vacio();
  }
  try {
    desbloquearTodo = new URLSearchParams(location.search).has('todo');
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

export function borrarProgreso() {
  estado = vacio();
  guardar();
}
