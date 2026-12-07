// "Poner en observación": seguís de cerca a hasta 3 jugadores de tu grupo de la liga. Es solo tuyo
// (no le llega nada al otro): su fila queda marcada y MAIA avisa cuando te pasa o lo pasás.
const CLAVE = 'human.observados.v1'; // { claves: [...], arriba: { clave: bool } }
export const MAX_OBSERVADOS = 3;

function leer() { try { const d = JSON.parse(localStorage.getItem(CLAVE)) || {}; return { claves: d.claves || [], arriba: d.arriba || {} }; } catch (e) { return { claves: [], arriba: {} }; } }
function escribir(d) { try { localStorage.setItem(CLAVE, JSON.stringify(d)); } catch (e) { /* nada */ } }

export const estaObservado = clave => !!clave && leer().claves.includes(clave);
export const cantidadObservados = () => leer().claves.length;
// true: quedó en observación · false: se quitó · null: ya hay 3
export function alternarObservado(clave) {
  const d = leer();
  if (d.claves.includes(clave)) { d.claves = d.claves.filter(c => c !== clave); delete d.arriba[clave]; escribir(d); return false; }
  if (d.claves.length >= MAX_OBSERVADOS) return null;
  d.claves.push(clave); escribir(d); return true;
}
// Compara con la tabla de ahora y devuelve los cambios: [{ clave, nombre, paso: 'te-supero' | 'lo-superaste' }]
export function cambiosObservados(jugadores, claveDe, nombreDe) {
  const d = leer();
  const yo = jugadores.find(j => j.esVos);
  if (!yo || !d.claves.length) return [];
  const cambios = [];
  d.claves.forEach(c => {
    const j = jugadores.find(x => !x.esVos && claveDe(x) === c);
    if (!j) return;
    const arriba = j.puntos > yo.puntos;
    if (c in d.arriba && d.arriba[c] !== arriba) cambios.push({ clave: c, nombre: nombreDe(j), paso: arriba ? 'te-supero' : 'lo-superaste' });
    d.arriba[c] = arriba;
  });
  escribir(d);
  return cambios;
}
