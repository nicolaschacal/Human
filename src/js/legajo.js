// Legajo persistente (DISENO.md §3 v3): las MARCAS del legajo NO se reinician entre agendas.
// En pantalla son 3 puntos que arrancan vacíos (grises): cada error confirmado agrega una marca roja.
// Con 3 marcas el legajo está lleno (despido/suspensión). Internamente se guarda como
// "vidas" = oportunidades que quedan (marcas = 3 − vidas), para no romper el progreso guardado.
// - Prescripción: se borra 1 marca cada 30 minutos. Se calcula con marcas de tiempo, así que
//   sigue corriendo con la app cerrada.
// - Reeducación (video simulado): borra las 3. "−1 MARCA" (video del juego): borra una.
// Depuración: ?marcas=0|1|2|3 fija las marcas (o ?legajo=0|1|2|3, las oportunidades restantes).
export const MAX_OPORTUNIDADES = 3;
export const PRESCRIPCION_MS = 30 * 60 * 1000;
const CLAVE = 'human.legajo.v1';

let estado = { vidas: MAX_OPORTUNIDADES, desde: null };
const oyentes = new Set();
let reloj = null;

function guardar() {
  try { localStorage.setItem(CLAVE, JSON.stringify(estado)); } catch (e) { /* sin almacenamiento */ }
}

// Aplica las prescripciones vencidas. Devuelve cuántas oportunidades se recuperaron.
function prescribir(ahora = Date.now()) {
  if (estado.vidas >= MAX_OPORTUNIDADES) { estado.desde = null; return 0; }
  if (typeof estado.desde !== 'number' || estado.desde > ahora) estado.desde = ahora; // reloj raro
  const n = Math.floor((ahora - estado.desde) / PRESCRIPCION_MS);
  if (n <= 0) return 0;
  const antes = estado.vidas;
  estado.vidas = Math.min(MAX_OPORTUNIDADES, estado.vidas + n);
  estado.desde = estado.vidas >= MAX_OPORTUNIDADES ? null : estado.desde + n * PRESCRIPCION_MS;
  guardar();
  return estado.vidas - antes;
}

export function cargarLegajo() {
  try {
    const crudo = localStorage.getItem(CLAVE);
    if (crudo) {
      const d = JSON.parse(crudo);
      const v = Number(d.vidas);
      if (Number.isFinite(v)) estado.vidas = Math.max(0, Math.min(MAX_OPORTUNIDADES, Math.round(v)));
      estado.desde = typeof d.desde === 'number' ? d.desde : null;
    }
  } catch (e) { /* legajo limpio */ }
  try {
    const qs = new URLSearchParams(location.search);
    const qm = qs.get('marcas'), q = qm !== null ? (/^[0-3]$/.test(qm) ? String(MAX_OPORTUNIDADES - +qm) : null) : qs.get('legajo');
    if (q !== null && /^[0-3]$/.test(q)) {
      estado.vidas = +q;
      estado.desde = estado.vidas < MAX_OPORTUNIDADES ? Date.now() : null;
      guardar();
    }
  } catch (e) { /* nada */ }
  prescribir();
  if (!reloj) {
    reloj = setInterval(() => {
      const recuperadas = prescribir();
      emitir(recuperadas);
    }, 1000);
  }
}

function emitir(recuperadas = 0) {
  oyentes.forEach(fn => { try { fn(info(), recuperadas); } catch (e) { console.error(e); } });
}

// Se llama en cada tic (1 s) y en cada cambio. Devuelve la función para desuscribirse.
export function suscribirLegajo(fn) {
  oyentes.add(fn);
  return () => oyentes.delete(fn);
}

export function info() {
  const vidas = estado.vidas;
  const ms = vidas < MAX_OPORTUNIDADES && estado.desde != null
    ? Math.max(0, estado.desde + PRESCRIPCION_MS - Date.now()) : 0;
  const marcas = MAX_OPORTUNIDADES - vidas;
  return { vidas, marcas, llamados: marcas, ms, lleno: vidas <= 0 };
}

export function oportunidades() { return estado.vidas; }
export function legajoLleno() { return estado.vidas <= 0; }

export function sumarLlamado() {
  if (estado.vidas >= MAX_OPORTUNIDADES) estado.desde = Date.now();
  estado.vidas = Math.max(0, estado.vidas - 1);
  guardar();
  emitir();
  return estado.vidas;
}

export function reeducar() {
  estado.vidas = MAX_OPORTUNIDADES;
  estado.desde = null;
  guardar();
  emitir();
}

// Video con recompensa "−1 MARCA": borra UNA marca del legajo (no las 3).
export function borrarMarca() {
  if (estado.vidas >= MAX_OPORTUNIDADES) return estado.vidas;
  estado.vidas += 1;
  if (estado.vidas >= MAX_OPORTUNIDADES) estado.desde = null;
  guardar();
  emitir();
  return estado.vidas;
}
export const sumarOportunidad = borrarMarca; // nombre viejo

export function formatoCuenta(ms) {
  const s = Math.ceil(ms / 1000);
  const m = Math.floor(s / 60), r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}
