// Notificaciones push (solo en la app de Capacitor): hoy, el aviso de que un compañero te mandó un café.
// Usa el mismo permiso que los avisos de MAIA (ajuste 'avisos'): no se pide nada nuevo. Si el permiso ya está dado,
// el teléfono se registra en silencio y el token va al servidor (POST /jugador { accion: 'push' }).
// Apagar los avisos en Ajustes borra el token del servidor. Tocar el aviso abre la Oficina.
import { pedirConToken } from './ranking.js';
import { ajuste } from './ajustes.js';
import { lang } from './i18n.js';

const CLAVE = 'human.push.v1'; // { token, enviado }
const plugin = () => (typeof window !== 'undefined' && window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.PushNotifications) || null;
const plataforma = () => (window.Capacitor && window.Capacitor.getPlatform ? window.Capacitor.getPlatform() : 'web');
const leer = () => { try { return JSON.parse(localStorage.getItem(CLAVE)) || {}; } catch (e) { return {}; } };
const escribir = d => { try { localStorage.setItem(CLAVE, JSON.stringify(d)); } catch (e) { /* nada */ } };
const zona = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || null; } catch (e) { return null; } };

async function enviarToken(token) {
  const d = leer();
  const firma = [token, lang, zona()].join('|');
  if (d.enviado === firma) return;
  try {
    await pedirConToken('/jugador', { metodo: 'POST', cuerpo: { accion: 'push', token, plataforma: plataforma(), idioma: lang, zona: zona(), anterior: d.token && d.token !== token ? d.token : undefined } });
    escribir({ token, enviado: firma });
  } catch (e) { escribir({ ...d, token }); /* se reintenta en el próximo arranque */ }
}

// Android: canal sin sonido para los avisos que el servidor manda de noche (channel_id 'silencio' en api/_lib/push.js).
const NOMBRE_SILENCIO = { es: 'Avisos de noche (sin sonido)', en: 'Night notifications (silent)', pt: 'Avisos à noite (sem som)',
  fr: 'Notifications de nuit (silencieuses)', it: 'Notifiche notturne (silenziose)', de: 'Nachtbenachrichtigungen (lautlos)',
  ja: '夜間の通知(サウンドなし)', ko: '야간 알림(무음)' };
async function crearCanalSilencio(P) {
  if (plataforma() !== 'android' || !P.createChannel) return;
  try {
    await P.createChannel({ id: 'silencio', name: NOMBRE_SILENCIO[String(lang).slice(0, 2)] || NOMBRE_SILENCIO.en,
      importance: 2, visibility: 1, vibration: false, lights: false });
  } catch (e) { /* sin canal: Android usa el de siempre */ }
}

let escuchando = false;
// Al arrancar y cada vez que se da el permiso de avisos. alTocar: se llama al tocar un aviso de café.
// alRecibir: llega un café con el juego abierto (el sistema no muestra el aviso; lo muestra el juego).
// Café que viene en el aviso (api/v1/oficina.js lo manda completo). null si el aviso no lo trae.
function cafeDe(datos) {
  try { const c = JSON.parse((datos && datos.cafe) || 'null'); return c && c.id ? c : null; } catch (e) { return null; }
}
// alCafes(lista | null): muestra esos cafés en el juego (null = el aviso no traía los datos: se buscan una vez).
let alCafesPush = null;
function entregar(datosLista) {
  if (!alCafesPush || !datosLista.length) return;
  const cafes = datosLista.map(cafeDe);
  alCafesPush(cafes.every(Boolean) ? cafes : null);
}
// Al volver a la app desde segundo plano: los avisos de café que quedaron en el teléfono se muestran en el juego
// (lectura local, sin servidor) y se sacan del centro de notificaciones.
async function cafesEntregados(P) {
  try {
    const r = await P.getDeliveredNotifications();
    const mios = ((r && r.notifications) || []).filter(n => n && n.data && n.data.tipo === 'cafe');
    if (!mios.length) return;
    entregar(mios.map(n => n.data));
    await P.removeDeliveredNotifications({ notifications: mios });
  } catch (e) { /* nada */ }
}
// Al arrancar y cada vez que se da el permiso de avisos.
// alTocar: se toca un aviso de café (abre la Oficina). alCafes: hay cafés para mostrar dentro del juego.
export async function activarPush(alTocar, alCafes) {
  if (alCafes) alCafesPush = alCafes;
  const P = plugin();
  if (!P || !ajuste('avisos')) return;
  try {
    if (!escuchando) {
      escuchando = true;
      P.addListener('registration', t => { if (t && t.value) enviarToken(t.value); });
      // Juego abierto: el sistema no muestra el aviso, lo muestra el juego.
      P.addListener('pushNotificationReceived', n => {
        const datos = (n && n.data) || {};
        if (datos.tipo === 'cafe') entregar([datos]);
      });
      P.addListener('pushNotificationActionPerformed', a => {
        const datos = (a && a.notification && a.notification.data) || {};
        if (datos.tipo !== 'cafe') return;
        if (alTocar) setTimeout(alTocar, 300);
        entregar([datos]);
      });
      const App = window.Capacitor.Plugins.App;
      if (App && App.addListener) App.addListener('appStateChange', e => { if (e && e.isActive) cafesEntregados(P); });
    }
    const r = await P.checkPermissions();
    if (r && r.receive === 'granted') { await crearCanalSilencio(P); await P.register(); }
  } catch (e) { /* sin push: el café igual se ve al entrar */ }
}

// Ajustes → avisos apagados: el servidor deja de mandar.
export async function desactivarPush() {
  const P = plugin();
  const d = leer();
  if (!d.token) return;
  try { await pedirConToken('/jugador', { metodo: 'POST', cuerpo: { accion: 'push', token: null, anterior: d.token } }); escribir({}); } catch (e) { /* nada */ }
  try { if (P) await P.unregister(); } catch (e) { /* nada */ }
}
