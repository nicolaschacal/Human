// Cuenta del jugador: "Guardar progreso" con Google (Android) o Sign in with Apple (iOS) y "Eliminar cuenta".
// En la app (Capacitor) usa el plugin SocialLogin (@capgo/capacitor-social-login): el idToken (Google) o el
// identity token (Apple) se manda a POST /api/v1/cuenta/vincular, que lo valida y asocia la cuenta al jugador.
// Si la cuenta ya tenía un legajo (reinstalación o teléfono nuevo), el servidor devuelve ese progreso y este
// dispositivo pasa a ser ese jugador. Con la cuenta vinculada, el progreso se sube solo (PUT /cuenta/progreso)
// después de cada agenda ganada y al salir del juego. En la web no hay inicio de sesión.
import { API_BASE, tokenLiga, adoptarJugador, eliminarJugadorServidor } from './ranking.js';

// Id del cliente OAuth "web" de Google Cloud (el mismo que GOOGLE_CLIENT_ID en Vercel). Vacío: Google no disponible.
export const GOOGLE_WEB_CLIENT_ID = '401395433295-2984o3r4ka6qj0td2esgdeg7oaearke7.apps.googleusercontent.com';
// Id del cliente OAuth "iOS" de Google Cloud. Vacío: en iOS solo se ofrece Apple (si se completa, agregarlo
// también a GOOGLE_CLIENT_ID en Vercel: el idToken de iOS viene con esa audiencia).
export const GOOGLE_IOS_CLIENT_ID = '401395433295-eba2afgf1aig5lfjtt1lenshq6nuirjc.apps.googleusercontent.com';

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
// #demo-cuenta (solo web): se ven los botones y se puede alternar "sin cuenta / con cuenta" (window.__demoCuenta).
// Vale para cualquier demo web (#demo-…): Ajustes › Guardar progreso trae arriba el selector sin cuenta / Google / Apple.
const demoCuenta = () => { try { return !window.Capacitor && /^#demo-/.test(location.hash); } catch (e) { return false; } };
export function estadoCuenta() {
  if (demoCuenta()) return window.__demoCuenta ? { vinculada: true, proveedor: window.__demoCuenta, desde: null } : { vinculada: false, proveedor: null, desde: null };
  const d = leer();
  return { vinculada: !!(d && d.proveedor), proveedor: (d && d.proveedor) || null, desde: (d && d.desde) || null };
}

export function disponible(proveedor) {
  if (demoCuenta()) return true;
  if (!nativo() || !plugin()) return false;
  const ios = plataforma() === 'ios';
  if (proveedor === 'google') return !!GOOGLE_WEB_CLIENT_ID && (!ios || !!GOOGLE_IOS_CLIENT_ID);
  if (proveedor === 'apple') return ios; // Sign in with Apple solo en iOS (Android sigue solo con Google)
  return false;
}
export const muestraApple = () => demoCuenta() || plataforma() === 'ios';

let iniciado = null;
function iniciarPlugin() {
  const opciones = { google: { webClientId: GOOGLE_WEB_CLIENT_ID, mode: 'online' } };
  if (plataforma() === 'ios') {
    if (GOOGLE_IOS_CLIENT_ID) Object.assign(opciones.google, { iOSClientId: GOOGLE_IOS_CLIENT_ID, iOSServerClientId: GOOGLE_WEB_CLIENT_ID });
    opciones.apple = { redirectUrl: '' }; // '' en iOS: sin redirección, el identity token vuelve directo a la app
  }
  iniciado ??= plugin().initialize(opciones);
  return iniciado;
}

// Devuelve { ok: true, restaurado } o { ok: false, motivo: 'no-disponible' | 'cancelado' | 'error' }.
// restaurado: true si se trajo un legajo guardado (la UI recarga para mostrarlo).
export async function iniciarSesion(proveedor) {
  if (!disponible(proveedor)) return { ok: false, motivo: 'no-disponible' };
  let idToken;
  try {
    await iniciarPlugin();
    // Google: email, perfil y openid vienen por defecto. Apple: sin nombre ni email (scopes vacíos);
    // el identity token (JWT, con el sub estable del usuario) vuelve en result.idToken.
    const r = proveedor === 'apple'
      ? await plugin().login({ provider: 'apple', options: { scopes: [] } })
      : await plugin().login({ provider: 'google', options: {} });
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
  // Cuenta de Apple: se pide una autorización nueva para que el servidor revoque el token en Apple (regla 5.1.1(v)).
  // Si el jugador la cancela o falla, la cuenta se borra igual.
  let extra = null;
  if (estadoCuenta().proveedor === 'apple' && disponible('apple')) {
    try {
      await iniciarPlugin();
      const r = await plugin().login({ provider: 'apple', options: { scopes: [] } });
      const codigo = r && r.result && r.result.accessToken && r.result.accessToken.token;
      if (codigo) extra = { appleCode: codigo };
    } catch (e) { /* cancelado: se borra igual */ }
  }
  await eliminarJugadorServidor(extra); // si no hay red, se borra lo local igual
  clavesLocales().forEach(k => { try { localStorage.removeItem(k); } catch (e) { /* nada */ } });
  try { const p = plugin(); if (p && disponible('google')) { await iniciarPlugin(); await p.logout({ provider: 'google' }); } } catch (e) { /* nada */ }
  try { const p = plugin(); if (p && disponible('apple')) { await iniciarPlugin(); await p.logout({ provider: 'apple' }); } } catch (e) { /* nada */ }
}

// Cierra la sesión en este teléfono: sube el progreso a la cuenta (queda guardado ahí), sale de Google/Apple y
// borra todo lo local, incluida la credencial de la liga. Al recargar, el teléfono arranca como un jugador nuevo;
// para volver a la cuenta: "Ya tengo legajo" e iniciar sesión con la misma cuenta.
export async function cerrarSesion() {
  clearTimeout(espera);
  await subir();
  try { const p = plugin(); if (p && disponible('google')) { await iniciarPlugin(); await p.logout({ provider: 'google' }); } } catch (e) { /* nada */ }
  try { const p = plugin(); if (p && disponible('apple')) { await iniciarPlugin(); await p.logout({ provider: 'apple' }); } } catch (e) { /* nada */ }
  clavesLocales().forEach(k => { try { localStorage.removeItem(k); } catch (e) { /* nada */ } });
}
