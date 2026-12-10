// Pone en otra pista de Google Play una versión que ya se subió (sin volver a subir el .aab).
// Uso (GitHub Actions, android-release.yml): node tools/play-sumar-pista.mjs <pista> <versionCode> "<nombre>"
// Ej.: la misma 1.0.24 en la prueba cerrada (alpha) y en la interna (internal). Variable PLAY_SERVICE_ACCOUNT_JSON.
import { SignJWT, importPKCS8 } from 'jose';
const PKG = 'com.nicolaschacal.humaia';
const [pista, codigo, nombre] = process.argv.slice(2);
if (!pista || !codigo) { console.error('Uso: node tools/play-sumar-pista.mjs <pista> <versionCode> "<nombre>"'); process.exit(1); }
const cuenta = JSON.parse(process.env.PLAY_SERVICE_ACCOUNT_JSON);
const k = await importPKCS8(cuenta.private_key, 'RS256');
const jwt = await new SignJWT({ scope: 'https://www.googleapis.com/auth/androidpublisher' }).setProtectedHeader({ alg: 'RS256', kid: cuenta.private_key_id })
  .setIssuer(cuenta.client_email).setAudience('https://oauth2.googleapis.com/token').setIssuedAt().setExpirationTime('10m').sign(k);
const tok = (await (await fetch('https://oauth2.googleapis.com/token', { method: 'POST', body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: jwt }) })).json()).access_token;
const api = async (ruta, method = 'GET', cuerpo) => {
  const r = await fetch(`https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${PKG}${ruta}`,
    { method, headers: { Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' }, body: cuerpo ? JSON.stringify(cuerpo) : undefined });
  if (!r.ok) throw new Error(`${method} ${ruta} → ${r.status} ${(await r.text()).slice(0, 300)}`);
  return r.status === 204 ? null : r.json();
};
const ed = await api('/edits', 'POST');
await api(`/edits/${ed.id}/tracks/${pista}`, 'PUT', { track: pista, releases: [{ name: nombre || codigo, versionCodes: [String(codigo)], status: 'completed' }] });
await api(`/edits/${ed.id}:commit`, 'POST');
console.log(`Versión ${codigo} (${nombre || ''}) publicada también en la pista ${pista}.`);
