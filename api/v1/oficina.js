// /api/v1/oficina (Bearer) — "Mi oficina": equipo de amigos por referido, con meta semanal y niveles.
//  GET                              → { codigo, oficina: null | Oficina }
//  POST { accion: 'unirse', codigo } → entra a la oficina de quien tiene ese N° de legajo (la crea si hace falta); + referente
//  POST { accion: 'salir' }          → deja la oficina (si queda vacía, se borra)
//  POST { accion: 'visto', semana }  → ya vio el resultado de esa semana
// Oficina = { nivel, semana, cierre, meta, total, activos, miembros: [{ id, legajo, nombre, propio, avatar, marco, puntos, esVos }],
//   (propio: tiene nombre elegido; si no, nombre = id + legajo y no hay nada que denunciar)
//             resultado: null | { semana, tipo, de, a, total, meta } }   (resultado: solo si hay un ascenso sin ver)
// La meta de la semana pasada se evalúa sola en el primer GET de la semana: si total ≥ meta, la oficina sube un nivel.
import { endpoint, sql, ErrorHttp, autenticar, limitar, entero, nombrePublico } from '../_lib/comun.js';
import { semanaDe, nombreJugadorPorDefecto, NIVELES_OFICINA, TAM_OFICINA, metaOficina } from '../../src/js/ranking.js';

const nombreDe = j => (nombrePublico(j.nombre) === 'Empleado' ? nombreJugadorPorDefecto(j.legajo) : j.nombre);
const semanaAnterior = (ahora = Date.now()) => semanaDe(semanaDe(ahora).inicio - 1).id;

async function totalesDe(oficinaId, semana) {
  const filas = await sql()`SELECT coalesce(i.puntos, 0)::int AS puntos FROM jugadores j
    LEFT JOIN inscripciones i ON i.jugador_id = j.id AND i.semana = ${semana} WHERE j.oficina_id = ${oficinaId}`;
  const activos = filas.filter(f => f.puntos > 0).length;
  return { total: filas.reduce((a, f) => a + f.puntos, 0), activos };
}

// Evalúa la meta de la semana anterior una sola vez (la primera vez que alguien de la oficina abre esta semana).
export async function evaluarOficina(of, ahora = Date.now()) {
  const previa = semanaAnterior(ahora);
  if (of.ultima_eval && of.ultima_eval >= previa) return of;
  const { total, activos } = await totalesDe(of.id, previa);
  const meta = metaOficina(of.nivel, activos);
  let tipo = 'sin-meta', a = of.nivel;
  if (activos >= 2) {
    tipo = total >= meta && of.nivel < NIVELES_OFICINA - 1 ? 'ascenso' : 'sin-cambio';
    if (tipo === 'ascenso') a = of.nivel + 1;
  }
  const resultado = { semana: previa, tipo, de: of.nivel, a, total, meta };
  const [nuevo] = await sql()`UPDATE oficinas SET nivel = ${a}, ultima_eval = ${previa}, ultimo_resultado = ${JSON.stringify(resultado)}::jsonb
    WHERE id = ${of.id} AND (ultima_eval IS NULL OR ultima_eval < ${previa}) RETURNING *`;
  if (nuevo) return nuevo;
  const [actual] = await sql()`SELECT * FROM oficinas WHERE id = ${of.id}`; // otro pedido la evaluó primero
  return actual;
}

export async function oficinaDe(yo, ahora = Date.now()) {
  if (!yo.oficina_id) return null;
  let [of] = await sql()`SELECT * FROM oficinas WHERE id = ${yo.oficina_id}`;
  if (!of) return null;
  of = await evaluarOficina(of, ahora);
  const s = semanaDe(ahora);
  const filas = await sql()`SELECT j.id, j.nombre, j.legajo, j.avatar, j.marco, coalesce(i.puntos, 0)::int AS puntos FROM jugadores j
    LEFT JOIN inscripciones i ON i.jugador_id = j.id AND i.semana = ${s.id}
    WHERE j.oficina_id = ${of.id} ORDER BY puntos DESC, j.legajo`;
  const miembros = filas.map(f => ({ id: f.id, legajo: f.legajo, nombre: nombreDe(f), propio: nombrePublico(f.nombre) !== 'Empleado', avatar: f.avatar, marco: f.marco, puntos: f.puntos, esVos: f.id === yo.id }));
  const activos = miembros.filter(m => m.puntos > 0).length;
  const r = of.ultimo_resultado;
  const resultado = r && r.tipo === 'ascenso' && yo.oficina_visto !== r.semana ? r : null;
  return { nivel: of.nivel, semana: s.id, cierre: s.cierre, meta: metaOficina(of.nivel, activos),
    total: miembros.reduce((a, m) => a + m.puntos, 0), activos, miembros, resultado };
}

const miembrosDe = async id => (await sql()`SELECT count(*)::int AS n FROM jugadores WHERE oficina_id = ${id}`)[0].n;

// Devuelve el nombre de quien recomendó (para la bienvenida).
// cambiar: pasarse desde una oficina con gente (el jugador ya lo confirmó en el juego); la oficina vieja sigue con los demás.
export async function unirse(yo, codigo, { cambiar = false } = {}) {
  const legajo = entero(codigo, 1, 99999999, 'codigo');
  const [ref] = await sql()`SELECT * FROM jugadores WHERE legajo = ${legajo}`;
  if (!ref) throw new ErrorHttp(404, 'codigo-invalido');
  if (ref.id === yo.id) throw new ErrorHttp(422, 'codigo-propio');
  if (yo.oficina_id && yo.oficina_id === ref.oficina_id) return nombreDe(ref);
  if (!cambiar && yo.oficina_id && (await miembrosDe(yo.oficina_id)) > 1) throw new ErrorHttp(409, 'ya-en-oficina', { referente: nombreDe(ref) });
  let destino = ref.oficina_id;
  if (destino && (await miembrosDe(destino)) >= TAM_OFICINA) throw new ErrorHttp(409, 'oficina-llena');
  const db = sql();
  if (!destino) {
    const [nueva] = await db`INSERT INTO oficinas (ultima_eval) VALUES (${semanaAnterior()}) RETURNING id`;
    destino = nueva.id;
    await db`UPDATE jugadores SET oficina_id = ${destino} WHERE id = ${ref.id}`;
  }
  const vieja = yo.oficina_id;
  await db`UPDATE jugadores SET oficina_id = ${destino}, referido_por = coalesce(referido_por, ${ref.id}), oficina_visto = ${semanaAnterior()} WHERE id = ${yo.id}`;
  if (vieja) await db`DELETE FROM oficinas o WHERE o.id = ${vieja} AND NOT EXISTS (SELECT 1 FROM jugadores WHERE oficina_id = o.id)`;
  return nombreDe(ref);
}

export async function salir(yo) {
  if (!yo.oficina_id) return;
  await sql()`UPDATE jugadores SET oficina_id = NULL WHERE id = ${yo.id}`;
  await sql()`DELETE FROM oficinas o WHERE o.id = ${yo.oficina_id} AND NOT EXISTS (SELECT 1 FROM jugadores WHERE oficina_id = o.id)`;
}

export default endpoint(['GET', 'POST'], async (req, { cuerpo }) => {
  let yo = await autenticar(req);
  let referente;
  if (req.method === 'POST') {
    await limitar(`oficina|${yo.id}`, 20);
    const accion = cuerpo.accion;
    if (accion === 'unirse') referente = await unirse(yo, cuerpo.codigo, { cambiar: cuerpo.cambiar === true });
    else if (accion === 'salir') await salir(yo);
    else if (accion === 'visto') {
      if (typeof cuerpo.semana !== 'string' || !/^\d{4}-W\d{2}$/.test(cuerpo.semana)) throw new ErrorHttp(422, 'semana-invalida');
      await sql()`UPDATE jugadores SET oficina_visto = ${cuerpo.semana} WHERE id = ${yo.id}`;
    } else throw new ErrorHttp(422, 'accion-invalida');
    [yo] = await sql()`SELECT * FROM jugadores WHERE id = ${yo.id}`;
  }
  return { codigo: yo.legajo, oficina: await oficinaDe(yo), ...(referente ? { referente } : {}) };
});
