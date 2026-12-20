// Notificaciones push (solo avisos de la propia app: hoy, el café de un compañero de oficina).
// Android: Firebase Cloud Messaging HTTP v1. iOS: APNs directo (HTTP/2) con una clave .p8 de Apple.
// Variables de Vercel (sin ellas no se envía nada y el resto sigue igual):
//   FCM_SERVICE_ACCOUNT  JSON completo de la cuenta de servicio de Firebase (rol "Firebase Cloud Messaging API Admin")
//   APNS_KEY_ID, APNS_KEY (contenido del .p8 con "Apple Push Notifications service"), APPLE_TEAM_ID
// Tokens en la tabla push_tokens (uno por teléfono). Un token que el servicio da por muerto se borra.
// De noche (22 a 9 en la zona del teléfono) se manda igual pero en silencio: llega a la pantalla bloqueada sin sonar
// ni encenderla (iOS: interruption-level passive; Android: canal "silencio" de importancia baja, lo crea src/js/push.js).
import { SignJWT, importPKCS8 } from 'jose';
import http2 from 'node:http2';
import { sql } from './comun.js';

const BUNDLE = 'com.nicolaschacal.humaia';
// Rearma la clave como PEM PKCS#8 válido sin importar cómo se pegó en Vercel: con o sin comillas, con "\n" literales,
// todo en una línea, con espacios o sin las líneas BEGIN/END (así fallaba la de APNs: "must be PKCS#8 formatted string").
export function clave(v) {
  const sinMarcas = String(v || '').replace(/\\[nr]/g, '\n').replace(/-----(BEGIN|END)[^-]*-----/g, '');
  const raros = [...new Set(sinMarcas.replace(/[A-Za-z0-9+/=\s"']/g, ''))];
  // Diagnóstico sin mostrar la clave: solo qué caracteres ajenos traía (p. ej. "\\", "-", ":", letras acentuadas).
  if (raros.length) console.error('push clave con caracteres ajenos', raros.map(c => 'U+' + c.codePointAt(0).toString(16).toUpperCase()).join(' '));
  const cuerpo = sinMarcas.replace(/[^A-Za-z0-9+/=]/g, '');
  // El .p8 entero pasado a base64 (empieza con "LS0tLS1" = "-----"): se decodifica y se vuelve a armar.
  if (cuerpo.startsWith('LS0tLS1')) return clave(Buffer.from(cuerpo, 'base64').toString('utf8'));
  return '-----BEGIN PRIVATE KEY-----\n' + (cuerpo.match(/.{1,64}/g) || []).join('\n') + '\n-----END PRIVATE KEY-----\n';
}

// ---------- Textos (el idioma lo manda el teléfono al registrar el token) ----------
const TEXTOS = {
  es: { t: '☕ {n} te mandó un café', c: 'Fichá hoy así la oficina sigue completa.' },
  en: { t: '☕ {n} sent you a coffee', c: 'Clock in today so the office stays complete.' },
  de: { t: '☕ {n} hat dir einen Kaffee geschickt', c: 'Stempel heute ein, damit das Büro vollständig bleibt.' },
  fr: { t: '☕ {n} t’a envoyé un café', c: 'Pointe aujourd’hui pour que le bureau reste au complet.' },
  it: { t: '☕ {n} ti ha mandato un caffè', c: 'Timbra oggi così l’ufficio resta al completo.' },
  ja: { t: '☕ {n}さんからコーヒーが届きました', c: '今日も出勤して、オフィス全員出勤を続けよう。' },
  ko: { t: '☕ {n}님이 커피를 보냈어요', c: '오늘 출근해서 사무실 전원 출근을 이어가요.' },
  pt: { t: '☕ {n} te mandou um café', c: 'Bata o ponto hoje para o escritório continuar completo.' }
};
export function textoCafe(idioma, nombre) {
  const x = TEXTOS[String(idioma || '').slice(0, 2)] || TEXTOS.es;
  return { titulo: x.t.replace('{n}', nombre), cuerpo: x.c };
}

// Cierre de semana de la oficina (cron del lunes): solo quién queda de gerente. Corto a propósito.
const CIERRE = {
  es: { t: '🏆 Cierre de semana', o: '{n} es el nuevo gerente', s: '{n} sigue de gerente', v: 'Sos el nuevo gerente', vs: 'Seguís de gerente' },
  en: { t: '🏆 Week close', o: '{n} is the new manager', s: '{n} stays on as manager', v: 'You’re the new manager', vs: 'You stay on as manager' },
  de: { t: '🏆 Wochenabschluss', o: '{n} ist der neue Manager', s: '{n} bleibt Manager', v: 'Du bist der neue Manager', vs: 'Du bleibst Manager' },
  fr: { t: '🏆 Fin de semaine', o: '{n} est le nouveau manager', s: '{n} reste manager', v: 'Tu es le nouveau manager', vs: 'Tu restes manager' },
  it: { t: '🏆 Chiusura settimana', o: '{n} è il nuovo manager', s: '{n} resta manager', v: 'Sei il nuovo manager', vs: 'Resti manager' },
  ja: { t: '🏆 週の締め', o: '{n}さんが新マネージャー', s: '{n}さんがマネージャー続投', v: 'あなたが新マネージャー', vs: 'マネージャー続投' },
  ko: { t: '🏆 주간 마감', o: '{n} 님이 새 매니저', s: '{n} 님이 매니저 연임', v: '당신이 새 매니저', vs: '매니저 연임' },
  pt: { t: '🏆 Fechamento da semana', o: '{n} é o novo gerente', s: '{n} continua como gerente', v: 'Você é o novo gerente', vs: 'Você continua como gerente' }
};
export function textoCierre(idioma, nombre, { vos = false, sigue = false } = {}) {
  const x = CIERRE[String(idioma || '').slice(0, 2)] || CIERRE.es;
  return { titulo: x.t, cuerpo: (vos ? (sigue ? x.vs : x.v) : (sigue ? x.s : x.o)).replace('{n}', nombre) };
}

export function horaLocal(zona, ahora = new Date()) {
  try { return Number(new Intl.DateTimeFormat('en-US', { timeZone: zona || 'America/Montevideo', hour: 'numeric', hourCycle: 'h23' }).format(ahora)); } catch (e) { return 12; }
}
export const deNoche = h => h >= 22 || h < 9;

// ---------- FCM (Android) ----------
let fcmCache = null; // { token, vence, proyecto }
async function accesoFCM() {
  if (fcmCache && fcmCache.vence > Date.now() + 60e3) return fcmCache;
  const raw = process.env.FCM_SERVICE_ACCOUNT;
  if (!raw) return null;
  const cuenta = JSON.parse(raw);
  const k = await importPKCS8(clave(cuenta.private_key), 'RS256');
  const jwt = await new SignJWT({ scope: 'https://www.googleapis.com/auth/firebase.messaging' })
    .setProtectedHeader({ alg: 'RS256', kid: cuenta.private_key_id })
    .setIssuer(cuenta.client_email).setAudience('https://oauth2.googleapis.com/token')
    .setIssuedAt().setExpirationTime('1h').sign(k);
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: jwt }) });
  if (!r.ok) throw new Error('fcm-auth ' + r.status);
  const d = await r.json();
  fcmCache = { token: d.access_token, vence: Date.now() + (d.expires_in || 3600) * 1000, proyecto: cuenta.project_id };
  return fcmCache;
}
// → 'ok' | 'muerto' | 'error'
async function enviarFCM(token, m) {
  const a = await accesoFCM();
  if (!a) { console.error('push fcm sin FCM_SERVICE_ACCOUNT'); return 'error'; }
  const r = await fetch(`https://fcm.googleapis.com/v1/projects/${a.proyecto}/messages:send`, {
    method: 'POST', headers: { Authorization: 'Bearer ' + a.token, 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: { token, notification: { title: m.titulo, body: m.cuerpo }, data: m.datos || {},
      android: m.silencio
        ? { priority: 'normal', notification: { icon: 'ic_stat_maia', color: '#FFC83D', tag: m.tag || undefined, channel_id: 'silencio', notification_priority: 'PRIORITY_LOW', default_sound: false } }
        : { priority: 'high', notification: { icon: 'ic_stat_maia', color: '#FFC83D', tag: m.tag || undefined } } } })
  });
  if (r.ok) return 'ok';
  const txt = await r.text();
  console.error('push fcm', r.status, txt.slice(0, 300));
  return r.status === 404 || /UNREGISTERED|INVALID_ARGUMENT.*registration/i.test(txt) ? 'muerto' : 'error';
}

// ---------- APNs (iOS) ----------
let apnsCache = null; // { jwt, hecho }
async function jwtAPNs() {
  const { APNS_KEY_ID, APNS_KEY, APPLE_TEAM_ID } = process.env;
  if (!APNS_KEY_ID || !APNS_KEY || !APPLE_TEAM_ID) return null;
  if (apnsCache && Date.now() - apnsCache.hecho < 40 * 60e3) return apnsCache.jwt; // Apple acepta hasta 60 min
  const k = await importPKCS8(clave(APNS_KEY), 'ES256');
  const jwt = await new SignJWT({}).setProtectedHeader({ alg: 'ES256', kid: APNS_KEY_ID }).setIssuer(APPLE_TEAM_ID).setIssuedAt().sign(k);
  apnsCache = { jwt, hecho: Date.now() };
  return jwt;
}
async function enviarAPNs(token, m, sandbox = false) {
  const jwt = await jwtAPNs();
  if (!jwt) { console.error('push apns sin APNS_KEY_ID/APNS_KEY/APPLE_TEAM_ID'); return 'error'; }
  const aps = { alert: { title: m.titulo, body: m.cuerpo }, 'thread-id': m.tag || 'humaia' };
  if (m.silencio) aps['interruption-level'] = 'passive'; // sin sonido ni encender la pantalla
  else aps.sound = 'default';
  const cuerpo = JSON.stringify({ aps, ...(m.datos || {}) });
  return new Promise(resolve => {
    const cli = http2.connect(sandbox ? 'https://api.sandbox.push.apple.com' : 'https://api.push.apple.com');
    let fin = false;
    const cerrar = v => { if (fin) return; fin = true; try { cli.close(); } catch (e) { /* nada */ } resolve(v); };
    cli.on('error', () => cerrar('error'));
    const req = cli.request({ ':method': 'POST', ':path': '/3/device/' + token, authorization: 'bearer ' + jwt,
      'apns-topic': BUNDLE, 'apns-push-type': 'alert', 'apns-priority': m.silencio ? '5' : '10', 'content-type': 'application/json' });
    let estado = 0, txt = '';
    req.on('response', h => { estado = h[':status']; });
    req.on('data', c => { txt += c; });
    req.on('end', () => { if (estado !== 200) console.error('push apns', estado, txt.slice(0, 300)); });
    req.on('end', () => cerrar(estado === 200 ? 'ok' : estado === 410 || /BadDeviceToken|Unregistered|DeviceTokenNotForTopic/.test(txt) ? 'muerto' : 'error'));
    req.on('error', () => cerrar('error'));
    req.setTimeout(8000, () => { req.close(); cerrar('error'); });
    req.end(cuerpo);
  });
}

// Manda un aviso a todos los teléfonos del jugador. armar(idioma) → { titulo, cuerpo, datos?, tag? }.
// Nunca tira: si algo falla, el café (o lo que sea) ya quedó guardado igual.
export async function avisar(jugadorId, armar, ahora = new Date()) {
  try {
    const filas = await sql()`SELECT token, plataforma, idioma, zona FROM push_tokens WHERE jugador_id = ${jugadorId}`;
    let enviados = 0;
    for (const f of filas) {
      const m = { ...armar(f.idioma), silencio: deNoche(horaLocal(f.zona, ahora)) };
      let r;
      try { r = f.plataforma === 'ios' ? await enviarAPNs(f.token, m) : await enviarFCM(f.token, m); }
      catch (e) { console.error('push', f.plataforma, e.message); r = 'error'; } // un teléfono que falla no frena a los demás
      if (r === 'muerto') await sql()`DELETE FROM push_tokens WHERE token = ${f.token}`;
      if (r === 'ok') enviados++;
      console.log('push', f.plataforma, r, m.silencio ? 'silencio' : 'normal');
    }
    return enviados;
  } catch (e) { console.error('push', e.message); return 0; }
}
