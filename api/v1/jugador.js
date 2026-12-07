// POST /api/v1/jugador — alta o actualización del jugador anónimo.
// DELETE /api/v1/jugador (Bearer) — borra al jugador y todas sus filas (partidas, inscripciones, resultados) → 204.
// Cuerpo: { id: uuid del dispositivo, nombre, avatar, marco, legajo? (sugerido por el cliente) }
// Sin token y id nuevo → 201 { token, legajo, division }. Con token → 200 { legajo, division } (actualiza credencial).
// Id existente sin token válido → 409 id-en-uso (el cliente genera otro id).
// Nombre propio ya usado por otro jugador (o con forma de legajo) → 409 nombre-en-uso. Sin nombre propio se guarda 'Empleado'
// y cada cliente muestra "id" + legajo (el legajo lo asigna el servidor y es único).
import { endpoint, sql, ErrorHttp, autenticar, limitar, ipDe, hashToken, nuevoToken, marcoValido, cerrarSemanasPendientes } from '../_lib/comun.js';
import { AVATAR_IDS } from '../../src/js/ranking.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function limpiarNombre(v) {
  const n = String(v ?? '').replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 16);
  return n || 'Empleado';
}

// El formato "id" + dígitos está reservado para el nombre por defecto (id + legajo) y para los bots.
const COMO_LEGAJO = /^id\d+$/i;
// 409 nombre-en-uso si el nombre elegido imita un legajo o ya lo tiene otro jugador real (sin distinguir mayúsculas).
async function validarNombre(nombre, idPropio) {
  if (nombre === 'Empleado') return; // sin nombre propio: el cliente muestra "Legajo N"
  if (COMO_LEGAJO.test(nombre)) throw new ErrorHttp(409, 'nombre-en-uso');
  const [otro] = await sql()`SELECT 1 FROM jugadores WHERE lower(nombre) = lower(${nombre}) AND id <> ${idPropio} LIMIT 1`;
  if (otro) throw new ErrorHttp(409, 'nombre-en-uso');
}

export default endpoint(['POST', 'DELETE'], async (req, { cuerpo }) => {
  if (req.method === 'DELETE') {
    const yo = await autenticar(req);
    await limitar(`baja|${yo.id}`, 5);
    const db = sql();
    // partidas, inscripciones y resultados caen por ON DELETE CASCADE; antes se libera el lugar en los grupos abiertos
    // (también sesiones y la vinculación Google/Apple, que vive en la misma fila. Con Apple solo usamos el identity
    // token, sin refresh tokens guardados, así que no hay token de Apple que revocar.)
    await db.transaction([
      db`UPDATE grupos SET miembros = GREATEST(0, miembros - 1) WHERE NOT cerrado AND id IN (SELECT grupo_id FROM inscripciones WHERE jugador_id = ${yo.id})`,
      db`DELETE FROM jugadores WHERE id = ${yo.id}`
    ]);
    return { status: 204 };
  }
  await cerrarSemanasPendientes();
  const nombre = limpiarNombre(cuerpo.nombre);
  const avatar = AVATAR_IDS.includes(cuerpo.avatar) ? cuerpo.avatar : 'maia';
  const yo = await autenticar(req, false);
  if (yo) {
    await limitar(`jugador|${yo.id}`, 20);
    await validarNombre(nombre, yo.id);
    const marco = marcoValido(cuerpo.marco, yo.division_max) ? cuerpo.marco : 'ninguno';
    await sql()`UPDATE jugadores SET nombre = ${nombre}, avatar = ${avatar}, marco = ${marco}, actualizado = now() WHERE id = ${yo.id}`;
    return { legajo: yo.legajo, division: yo.division };
  }
  if (!UUID.test(String(cuerpo.id || ''))) throw new ErrorHttp(422, 'id-invalido');
  await limitar(`alta|${ipDe(req)}`, 10);
  const id = String(cuerpo.id).toLowerCase();
  await validarNombre(nombre, id);
  const [existe] = await sql()`SELECT 1 FROM jugadores WHERE id = ${id}`;
  if (existe) throw new ErrorHttp(409, 'id-en-uso');
  const token = nuevoToken();
  const sugerido = Number.isInteger(cuerpo.legajo) && cuerpo.legajo >= 1000 && cuerpo.legajo <= 9999 ? cuerpo.legajo : null;
  const marco = 'ninguno'; // jugador nuevo: todavía no alcanzó ninguna división
  for (let intento = 0; intento < 2; intento++) {
    try {
      const [j] = await sql()`
        INSERT INTO jugadores (id, token_hash, legajo, nombre, avatar, marco)
        VALUES (${id}, ${hashToken(token)},
          CASE WHEN ${intento === 0 ? sugerido : null}::int IS NOT NULL
                AND NOT EXISTS (SELECT 1 FROM jugadores WHERE legajo = ${sugerido}) THEN ${sugerido}::int
               ELSE nextval('legajo_seq')::int END,
          ${nombre}, ${avatar}, ${marco})
        RETURNING legajo, division`;
      return { status: 201, datos: { token, legajo: j.legajo, division: j.division } };
    } catch (e) {
      if (e.code === '23505' && intento === 0) continue; // legajo sugerido tomado en carrera / id duplicado
      if (e.code === '23505') throw new ErrorHttp(409, 'id-en-uso');
      throw e;
    }
  }
});
