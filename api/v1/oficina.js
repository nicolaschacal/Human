// /api/v1/oficina (Bearer) — "Mi oficina": equipo de amigos por referido, con meta semanal y niveles.
//  GET                              → { codigo, oficina: null | Oficina }
//  POST { accion: 'unirse', codigo } → entra a la oficina de quien tiene ese N° de legajo (la crea si hace falta); + referente
//  POST { accion: 'salir' }          → deja la oficina (si queda vacía, se borra)
//  POST { accion: 'visto', semana }  → ya vio el resultado de esa semana
//  POST { accion: 'cafe', a }         → manda un café (sin texto) a otro miembro; uno por día y por persona
//  POST { accion: 'cafeVisto', ids }  → ya vio esos cafés
//  POST { accion: 'puesto', id, puesto } (solo gerente) → asigna un puesto en broma (PUESTOS) o lo saca (null)
//  POST { accion: 'despedir', id }    (solo gerente) → saca a un miembro (puede volver si lo invitan de nuevo)
// Oficina = { nivel, semana, cierre, meta, total, activos, gerente, completa, corto, cafes,
//   miembros: [{ id, legajo, nombre, propio, avatar, marco, puntos, esVos, hoy, puesto, ficha }],
//   completa: días seguidos (hasta ayer) en que fichó toda la oficina; corto: { nombre, fecha } de quien la cortó
//   cafes: cafés recibidos sin ver [{ id, de, nombre, avatar, marco }]
//   (propio: tiene nombre elegido; si no, nombre = id + legajo y no hay nada que denunciar)
//             resultado: null | { semana, tipo, de, a, total, meta } }   (resultado: solo si hay un ascenso sin ver)
// La meta de la semana pasada se evalúa sola en el primer GET de la semana: si total ≥ meta, la oficina sube un nivel.
import { endpoint, sql, ErrorHttp, autenticar, limitar, entero, nombrePublico } from '../_lib/comun.js';
import { semanaDe, nombreJugadorPorDefecto, NIVELES_OFICINA, TAM_OFICINA, metaOficina, PUESTOS } from '../../src/js/ranking.js';
import { fichaPublica, diaMvd } from '../_lib/ficha.js';
import { avisar, textoCafe } from '../_lib/push.js';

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

// Días seguidos con la oficina completa: se evalúan una vez por día los días cerrados (hasta ayer), con los miembros actuales.
async function evaluarAsistencia(of, miembros, ahora) {
  const ayer = diaMvd(-1, ahora);
  const ult = of.completa_dia || null; // text 'YYYY-MM-DD'
  if (ult && ult >= ayer) return of;
  let completa = of.completa || 0, corto = of.corto || null;
  if (!ult || miembros.length < 2) completa = 0; // oficina nueva o de uno solo: arranca hoy
  else {
    const dias = [];
    for (let k = 14; k >= 1; k--) { const d = diaMvd(-k, ahora); if (d > ult) dias.push(d); }
    if (dias.length === 14) completa = 0; // pasó mucho sin abrirla: no se reconstruye
    const filas = await sql()`SELECT jugador_id, to_char(dia, 'YYYY-MM-DD') AS dia FROM asistencia
      WHERE jugador_id = ANY(${miembros.map(m => m.id)}::uuid[]) AND dia >= ${dias[0]}::date`;
    const vino = new Set(filas.map(f => f.jugador_id + '|' + f.dia));
    for (const d of dias) {
      const falta = miembros.find(m => !vino.has(m.id + '|' + d));
      if (falta) { completa = 0; corto = { nombre: falta.nombre, fecha: d }; } else completa++;
    }
  }
  const [nuevo] = await sql()`UPDATE oficinas SET completa = ${completa}, completa_dia = ${ayer}, corto = ${corto ? JSON.stringify(corto) : null}::jsonb
    WHERE id = ${of.id} AND (completa_dia IS NULL OR completa_dia < ${ayer}) RETURNING *`;
  return nuevo || of;
}

export async function oficinaDe(yo, ahora = Date.now()) {
  if (!yo.oficina_id) return null;
  let [of] = await sql()`SELECT * FROM oficinas WHERE id = ${yo.oficina_id}`;
  if (!of) return null;
  of = await evaluarOficina(of, ahora);
  const s = semanaDe(ahora);
  const hoy = diaMvd(0, ahora);
  const filas = await sql()`SELECT j.id, j.nombre, j.legajo, j.avatar, j.marco, j.puesto, j.titulo, j.ficha, j.division, j.creado, coalesce(i.puntos, 0)::int AS puntos,
      EXISTS (SELECT 1 FROM asistencia a WHERE a.jugador_id = j.id AND a.dia = ${hoy}::date) AS hoy FROM jugadores j
    LEFT JOIN inscripciones i ON i.jugador_id = j.id AND i.semana = ${s.id}
    WHERE j.oficina_id = ${of.id} ORDER BY puntos DESC, j.legajo`;
  const miembros = filas.map(f => ({ id: f.id, legajo: f.legajo, nombre: nombreDe(f), propio: nombrePublico(f.nombre) !== 'Empleado', avatar: f.avatar, marco: f.marco,
    puntos: f.puntos, esVos: f.id === yo.id, hoy: f.hoy, puesto: f.puesto || null, titulo: f.titulo || null, ficha: fichaPublica(f.ficha, f.division, f.hoy) }));
  // Gerente: quien creó la oficina; si ya no está (o es una oficina vieja), el miembro más antiguo.
  if (!miembros.some(m => m.id === of.gerente) && filas.length) {
    const g = filas.slice().sort((a, b) => new Date(a.creado) - new Date(b.creado))[0].id;
    await sql()`UPDATE oficinas SET gerente = ${g} WHERE id = ${of.id}`;
    of = { ...of, gerente: g };
  }
  if (of.gerente === yo.id && !(yo.cargos || []).includes('gerente')) {
    await sql()`UPDATE jugadores SET cargos = array_append(cargos, 'gerente') WHERE id = ${yo.id} AND NOT ('gerente' = ANY(cargos))`;
    yo.cargos = [...(yo.cargos || []), 'gerente'];
  }
  of = await evaluarAsistencia(of, miembros, ahora);
  const cafes = (await sql()`SELECT c.id, c.de, j.nombre, j.legajo, j.avatar, j.marco FROM cafes c JOIN jugadores j ON j.id = c.de
    WHERE c.a = ${yo.id} AND NOT c.visto AND j.oficina_id = ${of.id} ORDER BY c.id DESC LIMIT 30`)
    .map(c => ({ id: String(c.id), de: c.de, nombre: nombreDe(c), avatar: c.avatar, marco: c.marco }));
  const activos = miembros.filter(m => m.puntos > 0).length;
  const r = of.ultimo_resultado;
  const resultado = r && r.tipo === 'ascenso' && yo.oficina_visto !== r.semana ? r : null;
  return { nivel: of.nivel, semana: s.id, cierre: s.cierre, meta: metaOficina(of.nivel, activos),
    total: miembros.reduce((a, m) => a + m.puntos, 0), activos, miembros, resultado,
    gerente: of.gerente || null, completa: of.completa || 0, corto: of.corto || null, cafes };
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
    const [nueva] = await db`INSERT INTO oficinas (ultima_eval, gerente) VALUES (${semanaAnterior()}, ${ref.id}) RETURNING id`;
    destino = nueva.id;
    await db`UPDATE jugadores SET oficina_id = ${destino} WHERE id = ${ref.id}`;
  }
  const vieja = yo.oficina_id;
  await db`UPDATE jugadores SET oficina_id = ${destino}, puesto = NULL, referido_por = coalesce(referido_por, ${ref.id}), oficina_visto = ${semanaAnterior()} WHERE id = ${yo.id}`;
  if (vieja) await db`DELETE FROM oficinas o WHERE o.id = ${vieja} AND NOT EXISTS (SELECT 1 FROM jugadores WHERE oficina_id = o.id)`;
  return nombreDe(ref);
}

export async function salir(yo) {
  if (!yo.oficina_id) return;
  await sql()`UPDATE jugadores SET oficina_id = NULL, puesto = NULL WHERE id = ${yo.id}`;
  await sql()`DELETE FROM oficinas o WHERE o.id = ${yo.oficina_id} AND NOT EXISTS (SELECT 1 FROM jugadores WHERE oficina_id = o.id)`;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
async function companero(yo, id) {
  if (!yo.oficina_id) throw new ErrorHttp(409, 'sin-oficina');
  if (typeof id !== 'string' || !UUID.test(id)) throw new ErrorHttp(422, 'id-invalido');
  const [otro] = await sql()`SELECT id FROM jugadores WHERE id = ${id} AND oficina_id = ${yo.oficina_id}`;
  if (!otro) throw new ErrorHttp(404, 'no-es-de-la-oficina');
  return otro;
}
async function miembroComoGerente(yo, id) {
  const otro = await companero(yo, id);
  const [of] = await sql()`SELECT gerente FROM oficinas WHERE id = ${yo.oficina_id}`;
  if (!of || of.gerente !== yo.id) throw new ErrorHttp(403, 'solo-gerente');
  return otro;
}
// Cuentas de prueba (variable CAFE_SIN_LIMITE en Vercel: ids de jugador separados por coma). Entre dos de ellas el café
// no tiene límite diario y cada uno vuelve a mandar el aviso push, para probar las notificaciones las veces que haga falta.
const cuentasPrueba = () => (process.env.CAFE_SIN_LIMITE || '').split(',').map(x => x.trim()).filter(Boolean);
const sinLimite = (...ids) => { const l = cuentasPrueba(); return ids.every(i => l.includes(i)); };
// Cuenta de prueba: la lista de las OTRAS cuentas de prueba (solo con ellas el botón de café no se bloquea en el día).
const cafePruebaDe = yo => (sinLimite(yo.id) ? { cafePrueba: cuentasPrueba().filter(i => i !== yo.id) } : {});
async function mandarCafe(yo, id) {
  const otro = await companero(yo, id);
  if (otro.id === yo.id) throw new ErrorHttp(422, 'no-a-vos');
  const prueba = sinLimite(yo.id, otro.id);
  if (prueba) await sql()`DELETE FROM cafes WHERE de = ${yo.id} AND a = ${otro.id} AND dia = ${diaMvd()}::date`;
  const nuevo = await sql()`INSERT INTO cafes (de, a, dia) VALUES (${yo.id}, ${otro.id}, ${diaMvd()}::date) ON CONFLICT (de, a, dia) DO NOTHING RETURNING id`;
  await sql()`DELETE FROM cafes WHERE creado < now() - interval '14 days'`;
  // Aviso push a quien lo recibe (si tiene avisos activados; de noche donde está llega en silencio). Solo el primero del día.
  // La push lleva el café completo: el juego lo muestra sin volver a consultar al servidor.
  if (nuevo.length) {
    const cafe = JSON.stringify({ id: String(nuevo[0].id), de: yo.id, nombre: nombreDe(yo), avatar: yo.avatar, marco: yo.marco });
    await avisar(otro.id, idioma => ({ ...textoCafe(idioma, nombreDe(yo)), datos: { tipo: 'cafe', cafe }, tag: 'cafe' }));
  }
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
    } else if (accion === 'cafe') await mandarCafe(yo, cuerpo.a);
    else if (accion === 'cafeVisto') {
      const ids = (Array.isArray(cuerpo.ids) ? cuerpo.ids : []).map(Number).filter(n => Number.isInteger(n) && n > 0).slice(0, 50);
      if (ids.length) await sql()`UPDATE cafes SET visto = true WHERE a = ${yo.id} AND id = ANY(${ids}::bigint[])`;
    } else if (accion === 'puesto' || accion === 'despedir') {
      const otro = await miembroComoGerente(yo, cuerpo.id);
      if (accion === 'puesto') {
        const puesto = cuerpo.puesto == null ? null : String(cuerpo.puesto);
        if (puesto !== null && !PUESTOS.includes(puesto)) throw new ErrorHttp(422, 'puesto-invalido');
        // Cada cargo que tuviste queda en tu historial laboral (títulos que podés mostrar en la Liga)
        await sql()`UPDATE jugadores SET puesto = ${puesto},
          cargos = CASE WHEN ${puesto}::text IS NULL OR ${puesto}::text = ANY(cargos) THEN cargos ELSE array_append(cargos, ${puesto}::text) END
          WHERE id = ${otro.id}`;
      } else {
        if (otro.id === yo.id) throw new ErrorHttp(422, 'no-a-vos');
        await sql()`UPDATE jugadores SET oficina_id = NULL, puesto = NULL WHERE id = ${otro.id} AND oficina_id = ${yo.oficina_id}`;
      }
    } else throw new ErrorHttp(422, 'accion-invalida');
    [yo] = await sql()`SELECT * FROM jugadores WHERE id = ${yo.id}`;
  }
  const oficina = await oficinaDe(yo);
  return { codigo: yo.legajo, oficina, misCargos: yo.cargos || [], ...(referente ? { referente } : {}), ...cafePruebaDe(yo) };
});
