// Moderación entre jugadores (App Store 1.2): bloquear (local, por dispositivo) y denunciar nombres (servidor).
// Bloquear no cambia la tabla (el jugador sigue sumando y ocupando su puesto): solo se deja de ver su nombre y su foto.
// Claves: jugador real "j<legajo>" (igual en la liga y en la oficina); bot "bot:<nombre>" (los ids de bots cambian cada semana).
import { pedirConToken } from './ranking.js';

const CLAVE_BLOQ = 'human.bloqueados.v1';
const CLAVE_DEN = 'human.denunciados.v1';

function leerLista(clave) {
  try { const v = JSON.parse(localStorage.getItem(clave)); return Array.isArray(v) ? v : []; } catch (e) { return []; }
}
function escribirLista(clave, v) {
  try { localStorage.setItem(clave, JSON.stringify(v.slice(-500))); } catch (e) { /* sin almacenamiento */ }
}

export const claveJugador = j => (j.bot ? 'bot:' + String(j.nombre) : /^j\d+$/.test(String(j.id || '')) ? String(j.id) : j.legajo != null ? 'j' + j.legajo : '');
export const estaBloqueado = clave => !!clave && leerLista(CLAVE_BLOQ).includes(clave);
export function alternarBloqueo(clave) {
  const v = leerLista(CLAVE_BLOQ);
  const ya = v.includes(clave);
  escribirLista(CLAVE_BLOQ, ya ? v.filter(x => x !== clave) : v.concat([clave]));
  return !ya; // true: quedó bloqueado
}

export const yaDenunciado = clave => leerLista(CLAVE_DEN).includes(clave);
// POST /jugador { accion: 'denunciar', id: 'j<legajo>' }. true si llegó (o el servidor ya la tenía).
export async function denunciarNombre(clave) {
  try {
    await pedirConToken('/jugador', { metodo: 'POST', cuerpo: { accion: 'denunciar', id: clave } });
  } catch (e) {
    if (!(e.status === 404 || e.status === 422)) return false; // sin red / límite: que pueda reintentar
  }
  const v = leerLista(CLAVE_DEN);
  if (!v.includes(clave)) escribirLista(CLAVE_DEN, v.concat([clave]));
  return true;
}
