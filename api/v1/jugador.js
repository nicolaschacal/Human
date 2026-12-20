// POST /api/v1/jugador — alta o actualización del jugador anónimo.
// DELETE /api/v1/jugador (Bearer) — borra al jugador y todas sus filas (partidas, inscripciones, resultados) → 204.
// Cuerpo: { id: uuid del dispositivo, nombre, avatar, marco, legajo? (sugerido por el cliente) }
// Sin token y id nuevo → 201 { token, legajo, division }. Con token → 200 { legajo, division } (actualiza credencial).
// Id existente sin token válido → 409 id-en-uso (el cliente genera otro id).
// Nombre propio ya usado por otro jugador (o con forma de legajo) → 409 nombre-en-uso. Sin nombre propio se guarda 'Empleado'
// y cada cliente muestra "id" + legajo (el legajo lo asigna el servidor y es único).
// Nombre ofensivo (src/js/filtro-nombres.js) o el que RR.HH. ya le sacó por denuncias → 422 nombre-inapropiado.
// POST { accion: 'denunciar', id: 'j<legajo>' } (Bearer) — denuncia el nombre de otro jugador real → 200 { ok: true }.
//   Una denuncia por par (denunciante, denunciado). Con 3 denunciantes distintos el nombre vuelve a 'Empleado'
//   (se muestra id + legajo), ese nombre queda vetado para ese jugador y se borran sus denuncias.
//   Cambiar de nombre borra las denuncias recibidas (cuentan para el nombre actual).
import { endpoint, sql, ErrorHttp, autenticar, limitar, ipDe, hashToken, nuevoToken, marcoValido, cerrarSemanasPendientes } from '../_lib/comun.js';
import { AVATAR_IDS } from '../../src/js/ranking.js';
import { humanoValido } from '../../src/js/humanos.js';
import { nombreInapropiado } from '../../src/js/filtro-nombres.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function limpiarNombre(v) {
  const n = String(v ?? '').replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 16);
  return n || 'Empleado';
}

// El formato "id" + dígitos está reservado para el nombre por defecto (id + legajo) y para los bots.
const COMO_LEGAJO = /^id\d+$/i;
// 409 nombre-en-uso si el nombre elegido imita un legajo o ya lo tiene otro jugador real (sin distinguir mayúsculas).
async function validarNombre(nombre, idPropio, vetado = null) {
  if (nombre === 'Empleado') return; // sin nombre propio: el cliente muestra "Legajo N"
  if (nombreInapropiado(nombre) || (vetado && vetado.toLowerCase() === nombre.toLowerCase())) throw new ErrorHttp(422, 'nombre-inapropiado');
  if (COMO_LEGAJO.test(nombre)) throw new ErrorHttp(409, 'nombre-en-uso');
  const [otro] = await sql()`SELECT 1 FROM jugadores WHERE lower(nombre) = lower(${nombre}) AND id <> ${idPropio} LIMIT 1`;
  if (otro) throw new ErrorHttp(409, 'nombre-en-uso');
}

export const DENUNCIAS_PARA_RESETEAR = 3;
const REF_JUGADOR = /^j(\d{1,8})$/;

// Denuncia el nombre de otro jugador. Solo jugadores reales (los bots no tienen fila en la base).
export async function denunciar(yo, ref) {
  const m = REF_JUGADOR.exec(String(ref ?? ''));
  if (!m) throw new ErrorHttp(422, 'id-invalido');
  const [otro] = await sql()`SELECT id, nombre FROM jugadores WHERE legajo = ${Number(m[1])}`;
  if (!otro) throw new ErrorHttp(404, 'jugador-inexistente');
  if (otro.id === yo.id) throw new ErrorHttp(422, 'denuncia-propia');
  if (otro.nombre === 'Empleado') return { ok: true }; // nombre por defecto (id + legajo): nada que revisar
  await sql()`INSERT INTO denuncias (denunciante, denunciado) VALUES (${yo.id}, ${otro.id}) ON CONFLICT DO NOTHING`;
  // 3 denunciantes distintos: vuelve al nombre por defecto, se veta ese nombre y se limpian las denuncias.
  await sql()`
    WITH u AS (
      UPDATE jugadores SET nombre_vetado = nombre, nombre = 'Empleado', actualizado = now()
      WHERE id = ${otro.id} AND nombre <> 'Empleado'
        AND (SELECT count(*) FROM denuncias WHERE denunciado = ${otro.id}) >= ${DENUNCIAS_PARA_RESETEAR}
      RETURNING id)
    DELETE FROM denuncias WHERE denunciado IN (SELECT id FROM u)`;
  return { ok: true };
}


// Título elegido para la Liga: 'l:<logro>' (los logros se calculan en el teléfono), 'h:<hito>' del contrato o 'c:<cargo>' de tu historial laboral.
const LOGRO_IDS = ['primer-fichaje', 'cero-errores', 'semana-completa', 'ascenso', 'jefe-vencido', 'empleado-del-mes', 'racha-7', 'sellos-100', 'piso-completo', 'sin-pistas', 'madrugador', 'horas-extra'];
const HITO_IDS = ['prueba', 'efectivo'];
function tituloValido(t, cargos) {
  if (typeof t !== 'string') return false;
  if (t.startsWith('l:')) return LOGRO_IDS.includes(t.slice(2));
  if (t.startsWith('h:')) return HITO_IDS.includes(t.slice(2)); // hitos del contrato (se calculan en el teléfono)
  if (t.startsWith('c:')) return (cargos || []).includes(t.slice(2));
  return false;
}
import { revocarApple } from '../_lib/apple.js';

// POST { accion: 'push', token, plataforma: 'ios'|'android', idioma, zona } (Bearer) — guarda el token de notificaciones
// de este teléfono (avisos de la app: café de un compañero). token: null → { accion: 'push', anterior } lo borra
// (el jugador apagó los avisos). Un token es de un solo jugador: si ya estaba con otro, pasa a este.
async function registrarPush(yo, c) {
  const plataforma = c.plataforma === 'ios' ? 'ios' : c.plataforma === 'android' ? 'android' : null;
  const valido = t => typeof t === 'string' && /^[\w:.\-]{20,4096}$/.test(t);
  if (c.token === null) {
    if (valido(c.anterior)) await sql()`DELETE FROM push_tokens WHERE token = ${c.anterior} AND jugador_id = ${yo.id}`;
    return { ok: true };
  }
  if (!plataforma || !valido(c.token)) throw new ErrorHttp(422, 'token-invalido');
  const idioma = typeof c.idioma === 'string' && /^[a-z]{2}$/.test(c.idioma) ? c.idioma : 'es';
  const zona = typeof c.zona === 'string' && /^[A-Za-z_]+(\/[A-Za-z0-9_+\-]+){0,2}$/.test(c.zona) ? c.zona : null;
  await sql()`INSERT INTO push_tokens (token, jugador_id, plataforma, idioma, zona) VALUES (${c.token}, ${yo.id}, ${plataforma}, ${idioma}, ${zona})
    ON CONFLICT (token) DO UPDATE SET jugador_id = EXCLUDED.jugador_id, plataforma = EXCLUDED.plataforma, idioma = EXCLUDED.idioma, zona = EXCLUDED.zona, actualizado = now()`;
  if (valido(c.anterior) && c.anterior !== c.token) await sql()`DELETE FROM push_tokens WHERE token = ${c.anterior} AND jugador_id = ${yo.id}`;
  return { ok: true };
}

export default endpoint(['POST', 'DELETE'], async (req, { cuerpo }) => {
  if (req.method === 'POST' && cuerpo.accion === 'push') {
    const yo = await autenticar(req);
    await limitar(`push|${yo.id}`, 10);
    return registrarPush(yo, cuerpo);
  }
  if (req.method === 'POST' && cuerpo.accion === 'denunciar') {
    const yo = await autenticar(req);
    await limitar(`denuncia|${yo.id}`, 10);
    return denunciar(yo, cuerpo.id);
  }
  if (req.method === 'DELETE') {
    const yo = await autenticar(req);
    await limitar(`baja|${yo.id}`, 5);
    const db = sql();
    // partidas, inscripciones y resultados caen por ON DELETE CASCADE; antes se libera el lugar en los grupos abiertos
    // (también sesiones y la vinculación Google/Apple, que vive en la misma fila). Si la cuenta es de Apple, la app
    // manda un authorization code nuevo y se revoca el token en Apple (regla 5.1.1(v)); si falla, la baja sigue.
    if (yo.proveedor === 'apple' && cuerpo.appleCode) await revocarApple(cuerpo.appleCode);
    await db.transaction([
      db`UPDATE grupos SET miembros = GREATEST(0, miembros - 1) WHERE NOT cerrado AND id IN (SELECT grupo_id FROM inscripciones WHERE jugador_id = ${yo.id})`,
      db`DELETE FROM jugadores WHERE id = ${yo.id}`
    ]);
    return { status: 204 };
  }
  await cerrarSemanasPendientes();
  const nombre = limpiarNombre(cuerpo.nombre);
  const avatar = AVATAR_IDS.includes(cuerpo.avatar) || humanoValido(cuerpo.avatar) ? cuerpo.avatar : 'maia';
  const yo = await autenticar(req, false);
  if (yo) {
    await limitar(`jugador|${yo.id}`, 20);
    await validarNombre(nombre, yo.id, yo.nombre_vetado);
    const marco = marcoValido(cuerpo.marco, yo.division_max) ? cuerpo.marco : 'ninguno';
    const titulo = tituloValido(cuerpo.titulo, yo.cargos) ? cuerpo.titulo : null;
    await sql()`UPDATE jugadores SET nombre = ${nombre}, avatar = ${avatar}, marco = ${marco}, titulo = ${titulo}, actualizado = now() WHERE id = ${yo.id}`;
    if (nombre !== yo.nombre) await sql()`DELETE FROM denuncias WHERE denunciado = ${yo.id}`;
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
