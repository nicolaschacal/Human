// "Mi oficina": equipo de amigos por referido, con meta semanal y niveles (servidor: api/v1/oficina.js).
// Se guarda una copia local para pintar al instante; la opción solo aparece en la Liga cuando la oficina tiene 2+ personas.
import { pedirConToken, NIVELES_OFICINA } from './ranking.js';
import { fijarCafePrueba } from './cafe.js';
import { notarPiso, guardarCargos } from './perfil.js';

const CLAVE = 'human.oficina.v1';      // { datos: respuesta del GET, vistos: [ids de miembros ya conocidos] }
const CLAVE_REF = 'human.referido.v1'; // código de referido pendiente de aplicar (Install Referrer o enlace)

function leer() { try { return JSON.parse(localStorage.getItem(CLAVE)) || {}; } catch (e) { return {}; } }
function escribir(d) { try { localStorage.setItem(CLAVE, JSON.stringify(d)); } catch (e) { /* nada */ } }

// Última respuesta conocida: { codigo, oficina } (oficina null si no tiene)
export const oficinaCache = () => leer().datos || null;
export const tieneEquipo = datos => !!(datos && datos.oficina && datos.oficina.miembros.length >= 2);
export const esUltimoNivel = nivel => nivel >= NIVELES_OFICINA - 1;

function guardar(datos) {
  if (datos && typeof datos === 'object') fijarCafePrueba(datos.cafePrueba);
  if (datos && datos.oficina && Number.isInteger(datos.oficina.nivel)) notarPiso(datos.oficina.nivel); // fondos de pisos
  if (datos && datos.misCargos) guardarCargos(datos.misCargos); // historial laboral (títulos)
  const d = leer();
  d.datos = datos;
  escribir(d);
  return datos;
}

export async function obtenerOficina() {
  try { return guardar(await pedirConToken('/oficina')); } catch (e) { return oficinaCache(); }
}

// Unirse con un código (N° de legajo). Devuelve { ok, datos, referente } o { ok: false, error }
export async function unirseOficina(codigo, { cambiar = false } = {}) {
  try {
    const r = await pedirConToken('/oficina', { metodo: 'POST', cuerpo: { accion: 'unirse', codigo: Number(codigo), ...(cambiar ? { cambiar: true } : {}) } });
    guardar({ codigo: r.codigo, oficina: r.oficina });
    marcarMiembrosVistos(r.oficina);
    return { ok: true, datos: r, referente: r.referente };
  } catch (e) { return { ok: false, error: e.status && e.status < 500 ? e.message : 'red', referente: e.datos && e.datos.referente }; }
}
export async function salirOficina() {
  try { return { ok: true, datos: guardar(await pedirConToken('/oficina', { metodo: 'POST', cuerpo: { accion: 'salir' } })) }; } catch (e) { return { ok: false }; }
}
// completo: vio el cierre de semana entero (podio, gerente y premios), no solo el aviso de ascenso
export async function marcarOficinaVista(semana, completo = false) {
  const d = leer();
  if (d.datos && d.datos.oficina) { d.datos.oficina.resultado = null; if (completo) d.datos.oficina.cierreSemana = null; escribir(d); }
  try { await pedirConToken('/oficina', { metodo: 'POST', cuerpo: { accion: 'visto', semana: completo ? semana + 'c' : semana } }); } catch (e) { /* se reintenta la próxima vez */ }
}

// Miembros nuevos desde la última vez (para avisar "X se sumó a tu oficina"); los marca como vistos.
export function miembrosNuevos(oficina) {
  if (!oficina) return [];
  const d = leer();
  const vistos = new Set(d.vistos || []);
  const primera = !d.vistos;
  const nuevos = primera ? [] : oficina.miembros.filter(m => !m.esVos && !vistos.has(m.id));
  marcarMiembrosVistos(oficina);
  return nuevos;
}
function marcarMiembrosVistos(oficina) {
  const d = leer();
  d.vistos = oficina ? oficina.miembros.map(m => m.id) : [];
  escribir(d);
}

// ---------- Referido pendiente (llega por Install Referrer o por el enlace /r/N) ----------
export function guardarReferidoPendiente(codigo) {
  const n = Number(String(codigo || '').replace(/\D/g, ''));
  if (!n) return;
  try { localStorage.setItem(CLAVE_REF, JSON.stringify({ codigo: n, t: Date.now() })); } catch (e) { /* nada */ }
}
export function referidoPendiente() {
  try { const r = JSON.parse(localStorage.getItem(CLAVE_REF)); return r && r.codigo ? r.codigo : null; } catch (e) { return null; }
}
export function olvidarReferido() { try { localStorage.removeItem(CLAVE_REF); } catch (e) { /* nada */ } }

// Enlace humaia.chaccal.com/r/N abierto con el juego ya instalado (Android App Links): al arrancar o con el juego abierto.
export function escucharEnlacesReferido(alLlegar) {
  const P = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App;
  if (!P) return;
  const usar = url => {
    const m = /\/r\/(\d{1,8})\b/.exec(url || '');
    if (!m) return;
    guardarReferidoPendiente(m[1]);
    if (alLlegar) alLlegar();
  };
  try { P.getLaunchUrl().then(r => usar(r && r.url)).catch(() => {}); } catch (e) { /* nada */ }
  try { P.addListener('appUrlOpen', ev => usar(ev && ev.url)); } catch (e) { /* nada */ }
}

// Lee el Install Referrer de Google Play una sola vez (plugin nativo Referido; solo en la app de Android).
export async function leerInstallReferrer() {
  const P = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Referido;
  if (!P || !P.leer) return;
  try {
    if (localStorage.getItem('human.referidoLeido.v1')) return;
    const r = await P.leer();
    localStorage.setItem('human.referidoLeido.v1', '1');
    const m = /(?:^|[&?])r=(\d+)/.exec((r && r.referrer) || '');
    if (m) guardarReferidoPendiente(m[1]);
  } catch (e) { /* sin Play o sin datos */ }
}

// iPhone (sin Install Referrer): r.html copia el enlace /r/N al portapapeles al tocar «Descargar en App Store».
// En el primer arranque se busca ahí una sola vez, salvo que ya haya un referido (el Universal Link gana).
// El plugin nativo (ios/App/App/PortapapelesPlugin.swift) solo lee si parece haber un enlace (ahí iOS pregunta
// «¿Permitir pegar?») y devuelve el texto solo si es un enlace de HUMAIA; nada más sale del teléfono.
const CLAVE_PORTAPAPELES = 'human.referidoPortapapeles.v1';
export async function leerReferidoPortapapeles() {
  const C = window.Capacitor;
  const P = C && C.Plugins && C.Plugins.Portapapeles;
  if (!P || !P.revisar || !C.getPlatform || C.getPlatform() !== 'ios') return;
  try {
    if (localStorage.getItem(CLAVE_PORTAPAPELES)) return;
    localStorage.setItem(CLAVE_PORTAPAPELES, '1');
    if (referidoPendiente()) return;
    // ¿Arrancó por un Universal Link /r/N? escucharEnlacesReferido ya lo guarda: no hace falta preguntar.
    const A = C.Plugins.App;
    const lanzado = A && A.getLaunchUrl ? await A.getLaunchUrl().catch(() => null) : null;
    if (/\/r\/\d/.test((lanzado && lanzado.url) || '') || referidoPendiente()) return;
    const r = await P.revisar();
    const m = /^https:\/\/(?:abrir\.)?humaia\.chaccal\.com\/r\/(\d{1,8})(?!\d)/.exec((r && r.url) || '');
    if (m && !referidoPendiente()) guardarReferidoPendiente(m[1]);
  } catch (e) { /* sin plugin o sin permiso */ }
}

// Enlace para compartir
export const enlaceReferido = codigo => `https://humaia.chaccal.com/r/${codigo}`;

// El gerente (quien creó la oficina) despide a otro miembro. true si salió (en la demo web, solo local).
export async function despedirMiembro(id) {
  const d = leer();
  const sacar = () => { if (d.datos && d.datos.oficina) { d.datos.oficina.miembros = d.datos.oficina.miembros.filter(m => m.id !== id); escribir(d); } };
  if (!window.Capacitor && /^#demo-/.test(location.hash)) { sacar(); return true; }
  try { guardar(await pedirConToken('/oficina', { metodo: 'POST', cuerpo: { accion: 'despedir', id } })); return true; } catch (e) { return false; }
}

// El gerente le asigna un puesto (de la lista PUESTOS) a otro miembro; null lo quita.
export async function asignarPuesto(id, puesto) {
  const d = leer();
  const poner = () => { const m = d.datos && d.datos.oficina && d.datos.oficina.miembros.find(x => x.id === id); if (m) { m.puesto = puesto || null; escribir(d); } };
  if (!window.Capacitor && /^#demo-/.test(location.hash)) { poner(); return true; }
  try { guardar(await pedirConToken('/oficina', { metodo: 'POST', cuerpo: { accion: 'puesto', id, puesto } })); return true; } catch (e) { return false; }
}
