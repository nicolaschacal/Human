// POST /api/v1/cuenta/vincular (Bearer del jugador de este dispositivo)
// Cuerpo: { proveedor: 'google', idToken, progreso: { 'human.progreso.v1': '...', ... } }
// Verifica el idToken de Google y:
//  - si nadie tiene esa cuenta: la asocia a este jugador y guarda el progreso → { restaurado: false }
//  - si ya la tiene este jugador: conserva la copia con más avance → { restaurado, progreso? }
//  - si la tiene OTRO jugador (reinstalación o teléfono nuevo): este dispositivo pasa a ser ese jugador
//    (nuevo token de sesión) y recibe su progreso, salvo que la copia local tenga más avance.
//    → { restaurado: true, id, token, legajo, progreso }
// GOOGLE_CLIENT_ID (Vercel): id del cliente OAuth "web" (puede ser una lista separada por comas).
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { endpoint, sql, ErrorHttp, autenticar, limitar, hashToken, nuevoToken } from '../../_lib/comun.js';
import { limpiarProgreso, avance } from '../../_lib/progreso.js';

const JWKS = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'));
async function subDeGoogle(idToken) {
  const audiencias = String(process.env.GOOGLE_CLIENT_ID || '').split(',').map(s => s.trim()).filter(Boolean);
  if (!audiencias.length) throw new ErrorHttp(503, 'google-no-configurado');
  try {
    const { payload } = await jwtVerify(String(idToken || ''), JWKS, {
      issuer: ['https://accounts.google.com', 'accounts.google.com'], audience: audiencias
    });
    if (!payload.sub) throw new Error('sin sub');
    return String(payload.sub);
  } catch (e) { throw new ErrorHttp(401, 'google-invalido'); }
}

export default endpoint(['POST'], async (req, { cuerpo }) => {
  const yo = await autenticar(req);
  await limitar(`vincular|${yo.id}`, 10);
  if (cuerpo.proveedor !== 'google') throw new ErrorHttp(422, 'proveedor-invalido');
  const sub = await subDeGoogle(cuerpo.idToken);
  return vincular(yo, sub, cuerpo.progreso || {});
});

// Lógica de la vinculación (separada de la verificación de Google para poder probarla).
export async function vincular(yo, sub, progreso) {
  const local = limpiarProgreso(progreso);
  const db = sql();
  const [dueno] = await db`SELECT * FROM jugadores WHERE proveedor = 'google' AND proveedor_sub = ${sub}`;

  if (!dueno) {
    await db`UPDATE jugadores SET proveedor = 'google', proveedor_sub = ${sub}, progreso = ${JSON.stringify(local)}::jsonb,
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
