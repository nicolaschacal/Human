// Café entre compañeros de oficina: un toque, sin texto (no es chat). Uno por persona por día, solo dentro
// de tu oficina, y nunca a alguien que bloqueaste ni de alguien que te bloqueó (eso lo filtra el servidor).
// Llega dentro del juego la próxima vez que el otro lo abre, y con aviso push si el otro tiene las notificaciones activadas.
import { pedirConToken } from './ranking.js';
import { claveDia } from './progreso.js';
import { demoActivo } from './demo.js';

const CLAVE = 'human.cafe.v1'; // { dia, enviados: [ids], vistos: [ids de cafés recibidos ya mostrados] }

function leer() {
  try {
    const d = JSON.parse(localStorage.getItem(CLAVE)) || {};
    if (d.dia !== claveDia()) { d.dia = claveDia(); d.enviados = []; }
    d.enviados = d.enviados || []; d.vistos = d.vistos || [];
    return d;
  } catch (e) { return { dia: claveDia(), enviados: [], vistos: [] }; }
}
function escribir(d) { try { localStorage.setItem(CLAVE, JSON.stringify(d)); } catch (e) { /* nada */ } }

// Cuentas de prueba: el servidor manda cafePrueba (ids de las otras cuentas de prueba). Solo con ellas el café no
// cuenta como enviado en el día; con el resto del personal, uno por día como para todos.
const CLAVE_PRUEBA = 'human.cafe.prueba.v2';
let prueba = (() => { try { return JSON.parse(localStorage.getItem(CLAVE_PRUEBA) || '[]'); } catch (e) { return []; } })();
export function fijarCafePrueba(ids) {
  prueba = Array.isArray(ids) ? ids.map(String) : [];
  try { if (prueba.length) localStorage.setItem(CLAVE_PRUEBA, JSON.stringify(prueba)); else localStorage.removeItem(CLAVE_PRUEBA); localStorage.removeItem('human.cafe.sinLimite'); } catch (e) { /* nada */ }
}
const esPrueba = id => prueba.includes(String(id));

export const cafeEnviadoHoy = id => !esPrueba(id) && leer().enviados.includes(id);

// true si salió (o en la demo web). El servidor valida oficina, bloqueos y el límite diario.
export async function mandarCafe(id) {
  if (cafeEnviadoHoy(id)) return true;
  let ok = demoActivo();
  if (!ok) {
    try {
      await pedirConToken('/oficina', { metodo: 'POST', cuerpo: { accion: 'cafe', a: id } });
      ok = true;
      if (esPrueba(id)) return true; // entre cuentas de prueba el botón no se bloquea en el día
    } catch (e) { ok = false; }
  }
  if (ok) { const d = leer(); d.enviados.push(id); escribir(d); }
  return ok;
}

// Cafés recibidos que todavía no se mostraron (of.cafes: [{ id, de, nombre, avatar, marco }])
export function cafesNuevos(of) {
  const vistos = new Set(leer().vistos);
  return ((of && of.cafes) || []).filter(c => !vistos.has(c.id));
}
export function marcarCafesVistos(cafes) {
  const d = leer();
  d.vistos = [...new Set([...d.vistos, ...cafes.map(c => c.id)])].slice(-200);
  escribir(d);
  if (!demoActivo() && cafes.length) pedirConToken('/oficina', { metodo: 'POST', cuerpo: { accion: 'cafeVisto', ids: cafes.map(c => c.id) } }).catch(() => {});
}
