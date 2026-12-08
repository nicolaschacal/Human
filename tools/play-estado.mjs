// Muestra qué versión hay en cada pista de Google Play (prueba interna, cerrada, producción) y su estado.
// Uso (GitHub Actions, workflow play-estado.yml): node tools/play-estado.mjs   — variable PLAY_SERVICE_ACCOUNT_JSON.
// Solo lee: abre una edición, lista las pistas y la descarta. La API no dice si Google la está revisando:
// "completed" en una pista = lanzada; si Google todavía revisa, Play Console lo muestra como "En revisión".
import { SignJWT, importPKCS8 } from 'jose';
const PKG = 'com.nicolaschacal.humaia';
const cuenta = JSON.parse(process.env.PLAY_SERVICE_ACCOUNT_JSON);
const k = await importPKCS8(cuenta.private_key, 'RS256');
const jwt = await new SignJWT({ scope: 'https://www.googleapis.com/auth/androidpublisher' }).setProtectedHeader({ alg: 'RS256', kid: cuenta.private_key_id })
  .setIssuer(cuenta.client_email).setAudience('https://oauth2.googleapis.com/token').setIssuedAt().setExpirationTime('10m').sign(k);
const tok = (await (await fetch('https://oauth2.googleapis.com/token', { method: 'POST', body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: jwt }) })).json()).access_token;
const api = async (ruta, method = 'GET') => {
  const r = await fetch(`https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${PKG}${ruta}`, { method, headers: { Authorization: 'Bearer ' + tok } });
  if (!r.ok) throw new Error(`${method} ${ruta} → ${r.status} ${(await r.text()).slice(0, 300)}`);
  return r.status === 204 ? null : r.json();
};
const ed = await api('/edits', 'POST');
const { tracks } = await api(`/edits/${ed.id}/tracks`);
for (const t of tracks) for (const rel of t.releases || []) console.log(`${t.track.padEnd(12)} ${String(rel.name).padEnd(14)} códigos ${(rel.versionCodes || []).join(',').padEnd(6)} estado ${rel.status}`);
await api(`/edits/${ed.id}`, 'DELETE');
