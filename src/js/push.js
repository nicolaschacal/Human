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

let escuchando = false;
// Al arrancar y cada vez que se da el permiso de avisos. alTocar: se llama al tocar un aviso de café.
export async function activarPush(alTocar) {
  const P = plugin();
  if (!P || !ajuste('avisos')) return;
  try {
    if (!escuchando) {
      escuchando = true;
      P.addListener('registration', t => { if (t && t.value) enviarToken(t.value); });
      P.addListener('pushNotificationActionPerformed', a => {
        const datos = (a && a.notification && a.notification.data) || {};
        if (datos.tipo === 'cafe' && alTocar) setTimeout(alTocar, 300);
      });
    }
    const r = await P.checkPermissions();
    if (r && r.receive === 'granted') await P.register();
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
