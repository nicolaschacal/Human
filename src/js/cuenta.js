// Cuenta del jugador: "Guardar progreso" con Apple o Google y "Eliminar cuenta".
// Hoy es un stub: en la web no hay inicio de sesión (la UI muestra "Disponible en la app").
// En la app (Capacitor) se enchufan los plugins nativos y el servidor; ver DISENO.md §13.
//
// Plugins previstos (window.Capacitor.Plugins):
//   Apple  → SignInWithApple (@capacitor-community/apple-sign-in): authorize() → response.identityToken
//   Google → GoogleAuth (@codetrix-studio/capacitor-google-auth): signIn() → authentication.idToken
// El token se manda a POST /api/v1/cuenta/vincular; el servidor lo valida, crea o recupera la
// cuenta, le asocia el progreso del dispositivo y devuelve el progreso fusionado + un token de sesión.
import { eliminarJugadorServidor } from './ranking.js';
const CLAVE = 'human.cuenta.v1';
const PREFIJO_DATOS = 'human.';           // todo el progreso local vive bajo este prefijo
export const API_BASE = null;              // p. ej. 'https://api.chaccal.com/human' cuando exista el servidor

const PLUGIN = { apple: 'SignInWithApple', google: 'GoogleAuth' };

function leer() {
  try { return JSON.parse(localStorage.getItem(CLAVE)) || null; } catch (e) { return null; }
}
function escribir(d) {
  try { localStorage.setItem(CLAVE, JSON.stringify(d)); } catch (e) { /* nada */ }
}

// { vinculada, proveedor: 'apple'|'google'|null, desde }
export function estadoCuenta() {
  const d = leer();
  return { vinculada: !!(d && d.token), proveedor: (d && d.proveedor) || null, desde: (d && d.desde) || null };
}

export function disponible(proveedor) {
  const plugins = window.Capacitor && window.Capacitor.Plugins;
  return !!(API_BASE && plugins && plugins[PLUGIN[proveedor]]);
}

// Devuelve { ok: true } o { ok: false, motivo: 'no-disponible' | 'cancelado' | 'error' }
export async function iniciarSesion(proveedor) {
  if (!disponible(proveedor)) return { ok: false, motivo: 'no-disponible' };
  const plugin = window.Capacitor.Plugins[PLUGIN[proveedor]];
  try {
    let idToken;
    if (proveedor === 'apple') {
      const r = await plugin.authorize({ clientId: 'com.chaccal.humaia', redirectURI: '', scopes: '' });
      idToken = r && r.response && r.response.identityToken;
    } else {
      const r = await plugin.signIn();
      idToken = r && r.authentication && r.authentication.idToken;
    }
    if (!idToken) return { ok: false, motivo: 'cancelado' };
    const resp = await fetch(`${API_BASE}/api/v1/cuenta/vincular`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ proveedor, idToken, progreso: exportarLocal() })
    });
    if (!resp.ok) return { ok: false, motivo: 'error' };
    const { token, progreso } = await resp.json();
    if (progreso) importarLocal(progreso);
    escribir({ proveedor, token, desde: Date.now() });
    return { ok: true };
  } catch (e) {
    return { ok: false, motivo: 'error' };
  }
}

// Todas las claves locales del juego (progreso, legajo, liga, ajustes, perfil, cuenta)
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
  clavesLocales().filter(k => k !== CLAVE).forEach(k => { o[k] = localStorage.getItem(k); });
  return o;
}
function importarLocal(o) {
  try { Object.entries(o).forEach(([k, v]) => { if (k.startsWith(PREFIJO_DATOS) && k !== CLAVE) localStorage.setItem(k, v); }); } catch (e) { /* nada */ }
}

// Elimina la cuenta: en el servidor (si hay sesión) y todo el progreso local. Sin vuelta atrás.
export async function eliminarCuenta() {
  await eliminarJugadorServidor(); // jugador de la liga (si no hay red, se borra lo local igual)
  const d = leer();
  if (API_BASE && d && d.token) {
    try {
      await fetch(`${API_BASE}/api/v1/cuenta`, { method: 'DELETE', headers: { Authorization: `Bearer ${d.token}` } });
    } catch (e) { /* se borra lo local igual; el servidor reintenta por su lado */ }
  }
  clavesLocales().forEach(k => { try { localStorage.removeItem(k); } catch (e) { /* nada */ } });
}
