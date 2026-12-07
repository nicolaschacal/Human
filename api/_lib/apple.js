// Revocación de Sign in with Apple al eliminar la cuenta (App Store, regla 5.1.1(v)).
// No guardamos tokens de Apple: la app pide una autorización nueva al borrar (Face ID) y manda el authorization
// code; acá se canjea por un refresh token y se revoca en el momento. Nada queda en la base.
// Variables de Vercel: APPLE_TEAM_ID, APPLE_SIWA_KEY_ID y APPLE_SIWA_KEY (contenido del .p8 de la clave de
// Sign in with Apple). Sin ellas, revocarApple() no hace nada y la baja sigue igual.
import { SignJWT, importPKCS8 } from 'jose';
import { APPLE_BUNDLE_ID } from '../v1/cuenta/vincular.js';

const URL_APPLE = 'https://appleid.apple.com';

async function clientSecret() {
  const { APPLE_TEAM_ID, APPLE_SIWA_KEY_ID, APPLE_SIWA_KEY } = process.env;
  if (!APPLE_TEAM_ID || !APPLE_SIWA_KEY_ID || !APPLE_SIWA_KEY) return null;
  const clave = await importPKCS8(APPLE_SIWA_KEY.replace(/\\n/g, '\n').trim(), 'ES256');
  return new SignJWT({})
    .setProtectedHeader({ alg: 'ES256', kid: APPLE_SIWA_KEY_ID })
    .setIssuer(APPLE_TEAM_ID).setSubject(APPLE_BUNDLE_ID).setAudience(URL_APPLE)
    .setIssuedAt().setExpirationTime('5m')
    .sign(clave);
}

const form = datos => ({ method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(datos) });

// Devuelve true si Apple confirmó la revocación. Nunca tira: la baja de la cuenta no depende de esto.
export async function revocarApple(codigo) {
  try {
    if (!codigo || typeof codigo !== 'string' || codigo.length > 2000) return false;
    const secreto = await clientSecret();
    if (!secreto) return false;
    const base = { client_id: APPLE_BUNDLE_ID, client_secret: secreto };
    const r = await fetch(`${URL_APPLE}/auth/token`, form({ ...base, grant_type: 'authorization_code', code: codigo }));
    const t = await r.json().catch(() => ({}));
    const token = t.refresh_token || t.access_token;
    if (!r.ok || !token) return false;
    const v = await fetch(`${URL_APPLE}/auth/revoke`, form({ ...base, token, token_type_hint: t.refresh_token ? 'refresh_token' : 'access_token' }));
    return v.ok;
  } catch (e) { return false; }
}
