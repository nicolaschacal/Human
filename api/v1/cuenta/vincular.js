// POST /api/v1/cuenta/vincular (Bearer del jugador de este dispositivo)
// Cuerpo: { proveedor: 'google' | 'apple', idToken, progreso: { 'human.progreso.v1': '...', ... } }
// Verifica el idToken del proveedor (Google, o el identity token de Sign in with Apple en iOS) y:
//  - si nadie tiene esa cuenta: la asocia a este jugador y guarda el progreso → { restaurado: false }
//  - si ya la tiene este jugador: conserva la copia con más avance → { restaurado, progreso? }
//  - si la tiene OTRO jugador (reinstalación o teléfono nuevo): este dispositivo pasa a ser ese jugador
//    (nuevo token de sesión) y recibe su progreso, salvo que la copia local tenga más avance.
//    → { restaurado: true, id, token, legajo, progreso }
// GOOGLE_CLIENT_ID (Vercel): id del cliente OAuth "web" (puede ser una lista separada por comas).
// APPLE_AUDIENCES (Vercel, opcional): audiencias extra para Apple, separadas por comas (p. ej. un Services ID).
//   Siempre se acepta el bundle id de la app (com.nicolaschacal.humaia).
// Apple: solo se usa el identity token (sin intercambiar el authorization code ni client secret), así que el
// servidor no guarda refresh tokens de Apple y no hay nada que revocar en Apple al eliminar la cuenta
// (DELETE /api/v1/jugador borra la fila del jugador, sea cual sea su proveedor).
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { endpoint, sql, ErrorHttp, autenticar, limitar, hashToken, nuevoToken } from '../../_lib/comun.js';
import { limpiarProgreso, avance } from '../../_lib/progreso.js';

const lista = v => String(v || '').split(',').map(s => s.trim()).filter(Boolean);
export const APPLE_BUNDLE_ID = 'com.nicolaschacal.humaia';

// Verificadores por proveedor: (idToken) → sub. El JWKS se puede reemplazar en pruebas (_usarJwksDePrueba).
const PROVEEDORES = {
  google: {
    jwks: createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs')),
    issuer: ['https://accounts.google.com', 'accounts.google.com'],
    audiencias: () => lista(process.env.GOOGLE_CLIENT_ID),
    noConfigurado: 'google-no-configurado', invalido: 'google-invalido'
  },
  apple: {
    jwks: createRemoteJWKSet(new URL('https://appleid.apple.com/auth/keys')),
    issuer: 'https://appleid.apple.com',
    audiencias: () => [APPLE_BUNDLE_ID, ...lista(process.env.APPLE_AUDIENCES)],
    noConfigurado: 'apple-no-configurado', invalido: 'apple-invalido'
  }
};
export const _usarJwksDePrueba = (proveedor, jwks) => { PROVEEDORES[proveedor].jwks = jwks; }; // solo pruebas

export async function verificarIdToken(proveedor, idToken) {
  if (!Object.hasOwn(PROVEEDORES, proveedor)) throw new ErrorHttp(422, 'proveedor-invalido');
  const p = PROVEEDORES[proveedor];
  const audiencias = p.audiencias();
  if (!audiencias.length) throw new ErrorHttp(503, p.noConfigurado);
  try {
    const { payload } = await jwtVerify(String(idToken || ''), p.jwks, { issuer: p.issuer, audience: audiencias });
    if (!payload.sub) throw new Error('sin sub');
    return String(payload.sub);
  } catch (e) { throw new ErrorHttp(401, p.invalido); }
}

export default endpoint(['POST'], async (req, { cuerpo }) => {
  const yo = await autenticar(req);
  await limitar(`vincular|${yo.id}`, 10);
  const proveedor = cuerpo.proveedor;
  const sub = await verificarIdToken(proveedor, cuerpo.idToken);
  return vincular(yo, sub, cuerpo.progreso || {}, proveedor);
});

// Lógica de la vinculación (separada de la verificación del token para poder probarla).
export async function vincular(yo, sub, progreso, proveedor = 'google') {
  const local = limpiarProgreso(progreso);
  const db = sql();
  const [dueno] = await db`SELECT * FROM jugadores WHERE proveedor = ${proveedor} AND proveedor_sub = ${sub}`;

  if (!dueno) {
    await db`UPDATE jugadores SET proveedor = ${proveedor}, proveedor_sub = ${sub}, progreso = ${JSON.stringify(local)}::jsonb,
             progreso_act = now(), actualizado = now() WHERE id = ${yo.id}`;
    return { restaurado: false };
  }
  const guardado = dueno.progreso || {};
  if (dueno.id === yo.id) {
    if (avance(local) >= avance(guardado)) {
      await db`UPDATE jugadores SET progreso = ${JSON.stringify(local)}::jsonb, progreso_act = now() WHERE id = ${yo.id}`;
      return { restaurado: false };
    }
    return { restaurado: true, id: yo.id, legajo: yo.legajo, progreso: guardado };
  }
  // Otro jugador tiene la cuenta: este dispositivo pasa a ser ese jugador.
  const token = nuevoToken();
  const usarLocal = avance(local) > avance(guardado);
  await db.transaction([
    db`INSERT INTO sesiones (token_hash, jugador_id) VALUES (${hashToken(token)}, ${dueno.id})`,
    ...(usarLocal ? [db`UPDATE jugadores SET progreso = ${JSON.stringify(local)}::jsonb, progreso_act = now() WHERE id = ${dueno.id}`] : []),
    // El jugador anónimo de esta instalación se descarta si todavía no jugó ninguna agenda en la liga
    db`DELETE FROM jugadores WHERE id = ${yo.id} AND proveedor IS NULL
       AND NOT EXISTS (SELECT 1 FROM inscripciones WHERE jugador_id = ${yo.id})`
  ]);
  return { restaurado: !usarLocal, id: dueno.id, token, legajo: dueno.legajo, progreso: usarLocal ? null : guardado };
}
