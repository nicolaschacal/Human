// Progreso guardado en la cuenta: copia de las claves locales del juego (human.*), sin la liga ni la cuenta,
// que el servidor maneja aparte. Se usa en /cuenta/vincular y /cuenta/progreso.
import { ErrorHttp } from './comun.js';

const EXCLUIDAS = new Set(['human.liga.v3', 'human.cuenta.v1']);
export function limpiarProgreso(p) {
  if (!p || typeof p !== 'object' || Array.isArray(p)) throw new ErrorHttp(422, 'progreso-invalido');
  const o = {};
  for (const [k, v] of Object.entries(p)) {
    if (!/^human\.[\w.-]{1,40}$/.test(k) || EXCLUIDAS.has(k) || typeof v !== 'string' || v.length > 40000) continue;
    o[k] = v;
  }
  if (JSON.stringify(o).length > 90000) throw new ErrorHttp(413, 'progreso-grande');
  return o;
}

// Cuánto avanzó una partida: estrellas ganadas + días de asistencia (para decidir qué copia conservar).
export function avance(p) {
  try {
    const e = JSON.parse((p && p['human.progreso.v1']) || '{}');
    const estrellas = Object.values(e.estrellas || {}).reduce((a, b) => a + (Number(b) || 0), 0);
    return estrellas * 10 + (Array.isArray(e.dias) ? e.dias.length : 0);
  } catch (err) { return 0; }
}
