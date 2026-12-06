// Cuenta del jugador: "Guardar progreso" con Google (Apple queda para iOS) y "Eliminar cuenta".
// En la app (Capacitor) usa el plugin SocialLogin (@capgo/capacitor-social-login): el idToken de Google se
// manda a POST /api/v1/cuenta/vincular, que lo valida y asocia la cuenta al jugador de la liga.
// Si la cuenta ya tenía un legajo (reinstalación o teléfono nuevo), el servidor devuelve ese progreso y este
// dispositivo pasa a ser ese jugador. Con la cuenta vinculada, el progreso se sube solo (PUT /cuenta/progreso)
// después de cada agenda ganada y al salir del juego. En la web no hay inicio de sesión.
import { API_BASE, tokenLiga, adoptarJugador, eliminarJugadorServidor } from './ranking.js';

// Id del cliente OAuth "web" de Google Cloud (el mismo que GOOGLE_CLIENT_ID en Vercel). Vacío: Google no disponible.
export const GOOGLE_WEB_CLIENT_ID = '401395433295-2984o3r4ka6qj0td2esgdeg7oaearke7.apps.googleusercontent.com';

const CLAVE = 'human.cuenta.v1';
const PREFIJO_DATOS = 'human.';
const NO_SE_COPIAN = new Set([CLAVE, 'human.liga.v3']); // la liga y la cuenta las maneja el servidor

const nativo = () => !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
const plataforma = () => (window.Capacitor && window.Capacitor.getPlatform ? window.Capacitor.getPlatform() : 'web');
const plugin = () => (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.SocialLogin) || null;

function leer() {
  try { return JSON.parse(localStorage.getItem(CLAVE)) || null; } catch (e) { return null; }
}
function escribir(d) {
  try { localStorage.setItem(CLAVE, JSON.stringify(d)); } catch (e) { /* nada */ }
}

// { vinculada, proveedor: 'apple'|'google'|null, desde }
export function estadoCuenta() {
  const d = leer();
  return { vinculada: !!(d && d.proveedor), proveedor: (d && d.proveedor) || null, desde: (d && d.desde) || null };
}

export function disponible(proveedor) {
  if (!nativo() || !plugin()) return false;
  if (proveedor === 'google') return !!GOOGLE_WEB_CLIENT_ID;
  return false; // Apple: cuando el juego salga en iOS
}
export const muestraApple = () => plataforma() === 'ios';

let iniciado = null;
function iniciarPlugin() {
  iniciado ??= plugin().initialize({ google: { webClientId: GOOGLE_WEB_CLIENT_ID, mode: 'online' } });
  return iniciado;
}

// Devuelve { ok: true, restaurado } o { ok: false, motivo: 'no-disponible' | 'cancelado' | 'error' }.
// restaurado: true si se trajo un legajo guardado (la UI recarga para mostrarlo).
export async function iniciarSesion(proveedor) {
  if (!disponible(proveedor)) return { ok: false, motivo: 'no-disponible' };
  let idToken;
  try {
    await iniciarPlugin();
    const r = await plugin().login({ provider: 'google', options: {} }); // email, perfil y openid vienen por defecto
    idToken = r && r.result && r.result.idToken;
  } catch (e) {
    const m = String((e && (e.message || e.code)) || e);
    return { ok: false, motivo: /cancel/i.test(m) ? 'cancelado' : 'error', detalle: m };
  }
  if (!idToken) return { ok: false, motivo: 'cancelado' };
  try {
    const token = await tokenLiga();
    const resp = await fetch(`${API_BASE}/cuenta/vincular`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ proveedor, idToken, progreso: exportarLocal() })
    });
    if (!resp.ok) {
      const d = await resp.json().catch(() => null);
      return { ok: false, motivo: 'error', detalle: `servidor ${resp.status} ${(d && d.error) || ''}`.trim() };
    }
    const r = await resp.json();
    if (r.token) adoptarJugador({ id: r.id, token: r.token, legajo: r.legajo });
    if (r.restaurado && r.progreso) importarLocal(r.progreso);
    escribir({ proveedor, desde: Date.now() });
    return { ok: true, restaurado: !!(r.restaurado && r.progreso) };
  } catch (e) {
    return { ok: false, motivo: 'error', detalle: String((e && e.message) || e) };
  }
}

// ---------- Guardado automático ----------
let espera = null;
async function subir(keepalive = false) {
  if (!estadoCuenta().vinculada) return;
  try {
    const token = await tokenLiga();
    await fetch(`${API_BASE}/cuenta/progreso`, {
      method: 'PUT', keepalive,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ progreso: exportarLocal() })
    });
  } catch (e) { /* sin red: se sube la próxima vez */ }
}
// Después de cada agenda ganada (con una pequeña espera para juntar cambios).
export function guardarEnNube() {
  if (!estadoCuenta().vinculada) return;
  clearTimeout(espera);
  espera = setTimeout(() => subir(), 1500);
}
// Al salir del juego (pasar a segundo plano) se sube en el momento.
export function iniciarGuardadoNube() {
  if (!nativo()) return;
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') { clearTimeout(espera); subir(true); } });
}

// Todas las claves locales del juego (progreso, legajo, ajustes, perfil…), sin la liga ni la cuenta
function clavesLocales() {
  const claves = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(PREFIJO_DATOS)) claves.push(k);
    }
  } catch (e) { /* nada */ }
  return claves;
}
export function exportarLocal() {
  const o = {};
  clavesLocales().filter(k => !NO_SE_COPIAN.has(k)).forEach(k => { o[k] = localStorage.getItem(k); });
  return o;
}
function importarLocal(o) {
  try {
    clavesLocales().filter(k => !NO_SE_COPIAN.has(k)).forEach(k => localStorage.removeItem(k));
    Object.entries(o).forEach(([k, v]) => { if (k.startsWith(PREFIJO_DATOS) && !NO_SE_COPIAN.has(k) && typeof v === 'string') localStorage.setItem(k, v); });
  } catch (e) { /* nada */ }
}

// Elimina la cuenta: el jugador en el servidor (con su progreso guardado) y todo lo local. Sin vuelta atrás.
export async function eliminarCuenta() {
  await eliminarJugadorServidor(); // si no hay red, se borra lo local igual
  clavesLocales().forEach(k => { try { localStorage.removeItem(k); } catch (e) { /* nada */ } });
  try { const p = plugin(); if (p && GOOGLE_WEB_CLIENT_ID) { await iniciarPlugin(); await p.logout({ provider: 'google' }); } } catch (e) { /* nada */ }
}
