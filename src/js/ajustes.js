// Ajustes del jugador (hoja del engranaje): música, sonidos y vibración. Persisten en localStorage.
const CLAVE = 'human.ajustes.v1';
// La música arranca apagada (pad sintetizado muy suave, opcional).
const PREDETERMINADOS = { musica: false, sonidos: true, vibracion: true, avisos: true };

let estado = { ...PREDETERMINADOS };
const oyentes = new Set();

try {
  const crudo = localStorage.getItem(CLAVE);
  if (crudo) estado = Object.assign({ ...PREDETERMINADOS }, JSON.parse(crudo));
} catch (e) { /* sin almacenamiento */ }

export function ajuste(clave) { return !!estado[clave]; }

export function cambiarAjuste(clave, valor) {
  estado[clave] = !!valor;
  try { localStorage.setItem(CLAVE, JSON.stringify(estado)); } catch (e) { /* nada */ }
  oyentes.forEach(fn => { try { fn(clave, estado[clave]); } catch (e) { console.error(e); } });
  return estado[clave];
}

export function suscribirAjustes(fn) {
  oyentes.add(fn);
  return () => oyentes.delete(fn);
}
