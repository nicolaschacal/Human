// Lógica pura de una agenda (nivel). Sin DOM.
import { t } from './i18n.js';
export const CICLO = ['', 'T', 'R', 'P'];
// Nombres de las actividades en el idioma elegido (getters: se leen al usarse)
export const NOMBRE = { get T() { return t('act.T'); }, get R() { return t('act.R'); }, get P() { return t('act.P'); } };
export const MAX_LLAMADOS = 3;

export function crearPartida(mundo, nivel) {
  const n = nivel.solucion.length;
  const celdas = [];
  for (let r = 0; r < n; r++) {
    const fila = [];
    for (let c = 0; c < n; c++) fila.push({ v: '', estado: 'vacia' });
    celdas.push(fila);
  }
  for (const [r, c, v] of nivel.dadas) celdas[r][c] = { v, estado: 'dada' };
  return {
    mundo, nivel, n, celdas,
    fallos: 0,      // errores totales en esta agenda (definen los sellos)
    llamados: 0,    // llamados de atención vigentes (3 = despido)
    pistas: 0,
    terminada: false
  };
}

export function esFija(p, r, c) {
  const e = p.celdas[r][c].estado;
  return e === 'dada' || e === 'fija';
}

// Tocar: vacía → T → R → P → vacía. Devuelve el valor nuevo o null si no se puede.
export function ciclar(p, r, c) {
  if (p.terminada || esFija(p, r, c)) return null;
  const cel = p.celdas[r][c];
  const sig = CICLO[(CICLO.indexOf(cel.v) + 1) % CICLO.length];
  cel.v = sig;
  cel.estado = sig ? 'pendiente' : 'vacia';
  return sig;
}

export function esCorrecta(p, r, c) {
  return p.celdas[r][c].v === p.nivel.solucion[r][c];
}

// Cierra una casilla pendiente. Devuelve 'fija' | 'error'.
export function cerrar(p, r, c) {
  const cel = p.celdas[r][c];
  if (esCorrecta(p, r, c)) {
    cel.estado = 'fija';
    return 'fija';
  }
  cel.v = '';
  cel.estado = 'vacia';
  p.fallos++;
  p.llamados++;
  return 'error';
}

export function despedido(p) {
  return p.llamados >= MAX_LLAMADOS;
}

export function reincorporar(p) {
  p.llamados = Math.max(0, p.llamados - 1);
}

export function completa(p) {
  return p.celdas.every(f => f.every(cel => cel.estado === 'dada' || cel.estado === 'fija'));
}

export function sellosGanados(p) {
  return Math.max(1, 3 - p.fallos);
}

// Reuniones colocadas (incluye pendientes) por fila y columna
export function conteoReuniones(p) {
  const filas = new Array(p.n).fill(0), cols = new Array(p.n).fill(0);
  for (let r = 0; r < p.n; r++) for (let c = 0; c < p.n; c++) {
    if (p.celdas[r][c].v === 'R') { filas[r]++; cols[c]++; }
  }
  return { filas, cols };
}

// Siguiente paso de la solución que todavía no está fijo
export function siguientePaso(p) {
  for (const paso of p.nivel.pasos || []) {
    if (!esFija(p, paso.r, paso.c)) return paso;
  }
  // Respaldo por si el nivel no trae pasos completos
  for (let r = 0; r < p.n; r++) for (let c = 0; c < p.n; c++) {
    if (!esFija(p, r, c)) return { r, c, v: p.nivel.solucion[r][c], porque: '' };
  }
  return null;
}

export function aplicarPaso(p, paso) {
  p.celdas[paso.r][paso.c] = { v: paso.v, estado: 'fija' };
  p.pistas++;
}

export function pendientes(p) {
  const out = [];
  for (let r = 0; r < p.n; r++) for (let c = 0; c < p.n; c++) {
    if (p.celdas[r][c].estado === 'pendiente') out.push([r, c]);
  }
  return out;
}

export function vaciarPendientes(p) {
  for (const [r, c] of pendientes(p)) p.celdas[r][c] = { v: '', estado: 'vacia' };
}

// Elige una frase al azar sin repetir la última de esa lista
const ultimas = new Map();
export function azar(lista) {
  if (!Array.isArray(lista) || lista.length === 0) return '';
  if (lista.length === 1) return lista[0];
  let i;
  do { i = Math.floor(Math.random() * lista.length); } while (i === ultimas.get(lista));
  ultimas.set(lista, i);
  return lista[i];
}
