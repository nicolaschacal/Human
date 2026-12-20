// /api/v1/oficina (Bearer) — "Mi oficina": equipo de amigos por referido, con meta semanal y niveles.
//  GET                              → { codigo, oficina: null | Oficina }
//  POST { accion: 'unirse', codigo } → entra a la oficina de quien tiene ese N° de legajo (la crea si hace falta); + referente
//  POST { accion: 'salir' }          → deja la oficina (si queda vacía, se borra)
//  POST { accion: 'visto', semana }  → ya vio el resultado de esa semana ('AAAA-Wnn': aviso de ascenso; 'AAAA-Wnnc': cierre completo)
//  POST { accion: 'cafe', a }         → manda un café (sin texto) a otro miembro; uno por día y por persona
//  POST { accion: 'cafeVisto', ids }  → ya vio esos cafés
//  POST { accion: 'puesto', id, puesto } (solo gerente) → asigna un puesto en broma (PUESTOS) o lo saca (null)
//  POST { accion: 'despedir', id }    (solo gerente) → saca a un miembro (puede volver si lo invitan de nuevo)
// Oficina = { nivel, semana, cierre, meta, total, activos, gerente, completa, corto, cafes,
//   miembros: [{ id, legajo, nombre, propio, avatar, marco, puntos, esVos, hoy, puesto, ficha }],
//   completa: días seguidos (hasta ayer) en que fichó toda la oficina; corto: { nombre, fecha } de quien la cortó
//   cafes: cafés recibidos sin ver [{ id, de, nombre, avatar, marco }]
//   (propio: tiene nombre elegido; si no, nombre = id + legajo y no hay nada que denunciar)
//             resultado: null | { semana, tipo, de, a, total, meta } }   (resultado: solo si hay un ascenso sin ver; juegos viejos)
//   cierreSemana: null | { semana, tipo, de, a, total, meta, podio: [miembro + puntos], gerente, gerenteAntes,
//     premios: [{ id: madrugador|cafe|calabozo|racha, n, t?, m?: miembro }] }   (cierre de la semana pasada sin ver)
// Cierre de semana (lunes 00:00 Montevideo): lo hace el cron de las 00:30 y, si no, el primer GET de la semana.
//   La oficina sube un piso si total ≥ meta, el 1° de la semana pasa a ser el gerente y se arman podio y premios.
// Meta: fija toda la semana (ranking.js metaOficina): por persona de la oficina según el piso, o el 90 % de la semana anterior.
import { endpoint, sql, ErrorHttp, autenticar, limitar, entero, nombrePublico } from '../_lib/comun.js';
import { semanaDe, nombreJugadorPorDefecto, NIVELES_OFICINA, TAM_OFICINA, metaOficina, PUESTOS } from '../../src/js/ranking.js';
import { fichaPublica, diaMvd } from '../_lib/ficha.js';
import { avisar, textoCafe, textoCierre } from '../_lib/push.js';

const nombreDe = j => (nombrePublico(j.nombre) === 'Empleado' ? nombreJugadorPorDefecto(j.legajo) : j.nombre);
const semanaAnterior = (ahora = Date.now()) => semanaDe(semanaDe(ahora).inicio - 1).id;

async function totalesDe(oficinaId, semana) {
  const filas = await sql()`SELECT coalesce(i.puntos, 0)::int AS puntos FROM jugadores j
    LEFT JOIN inscripciones i ON i.jugador_id = j.id AND i.semana = ${semana} WHERE j.oficina_id = ${oficinaId}`;
  const activos = filas.filter(f => f.puntos > 0).length;
  return { total: filas.reduce((a, f) => a + f.puntos, 0), activos, miembros: filas.length };
}
// Total de la oficina en la semana `semana` (para la meta de la semana siguiente): el guardado en el cierre o, si no hay, se calcula.
async function totalDeSemana(of, semana) {
  const r = of.ultimo_resultado;
  if (r && r.semana === semana && Number.isFinite(r.total)) return r.total;
  return (await totalesDe(of.id, semana)).total;
}
// Meta de la semana actual (fija desde el lunes; solo sube si entra gente nueva).
export async function metaActual(of, miembros, ahora = Date.now()) {
  return metaOficina(of.nivel, miembros, await totalDeSemana(of, semanaAnterior(ahora)));
}

// Los 7 días ('YYYY-MM-DD', Montevideo) de la semana que empieza en `inicio`.
const diasDe = inicio => Array.from({ length: 7 }, (_, k) => diaMvd(0, inicio + k * 864e5 + 36e5));

// Podio, gerente nuevo y premios del equipo de la semana `semana` (con los miembros actuales de la oficina).
async function armarCierre(of, semana, ahora) {
  const s = semanaDe(semanaDe(ahora).inicio - 1);
  const dias = diasDe(s.inicio);
  const db = sql();
  const filas = await db`SELECT j.id, j.legajo, j.creado, coalesce(i.puntos, 0)::int AS puntos FROM jugadores j
    LEFT JOIN inscripciones i ON i.jugador_id = j.id AND i.semana = ${semana} WHERE j.oficina_id = ${of.id}`;
  if (!filas.length) return null;
  const ids = filas.map(f => f.id);
  const ranking = filas.filter(f => f.puntos > 0).sort((a, b) => b.puntos - a.puntos || a.legajo - b.legajo);
  const podio = ranking.slice(0, 3).map(f => ({ id: f.id, puntos: f.puntos }));
  const gerente = ranking.length ? ranking[0].id : of.gerente || null;
  // Asistencia de la semana (un día cuenta si aprobó al menos una agenda)
  const asis = await db`SELECT jugador_id, to_char(dia, 'YYYY-MM-DD') AS dia FROM asistencia
    WHERE jugador_id = ANY(${ids}::uuid[]) AND dia BETWEEN ${dias[0]}::date AND ${dias[6]}::date`;
  const vino = new Set(asis.map(a => a.jugador_id + '|' + a.dia));
  const desde = f => diaMvd(0, new Date(f.creado).getTime()); // día en que empezó a jugar (no cuenta como falta antes)
  const premios = [];
  // Primero en fichar: más días con una agenda aprobada entre las 5 y las 8 de la mañana (Montevideo; de madrugada no cuenta).
  // A igual días, el que fichó más temprano.
  const madr = await db`SELECT jugador_id, count(DISTINCT (creado AT TIME ZONE 'America/Montevideo')::date)::int AS n,
      min((creado AT TIME ZONE 'America/Montevideo')::time) AS hora FROM partidas
    WHERE jugador_id = ANY(${ids}::uuid[]) AND semana = ${semana}
      AND extract(hour FROM creado AT TIME ZONE 'America/Montevideo') BETWEEN 5 AND 7
    GROUP BY jugador_id ORDER BY n DESC, hora ASC LIMIT 1`;
  if (madr.length && madr[0].n > 0) premios.push({ id: 'madrugador', j: madr[0].jugador_id, n: madr[0].n });
  // Rey del café: más cafés mandados a compañeros
  const caf = await db`SELECT de, count(*)::int AS n FROM cafes WHERE de = ANY(${ids}::uuid[]) AND a = ANY(${ids}::uuid[])
    AND dia BETWEEN ${dias[0]}::date AND ${dias[6]}::date GROUP BY de ORDER BY n DESC LIMIT 1`;
  if (caf.length && caf[0].n > 0) premios.push({ id: 'cafe', j: caf[0].de, n: caf[0].n });
  // Calabozo de RR.HH.: quien más días faltó (desde que empezó a jugar); a igual faltas, el que menos puntos hizo
  const faltas = filas.map(f => ({ f, n: dias.filter(d => d >= desde(f) && !vino.has(f.id + '|' + d)).length }))
    .filter(x => x.n > 0).sort((a, b) => b.n - a.n || a.f.puntos - b.f.puntos);
  if (faltas.length && faltas[0].f.id !== gerente) premios.push({ id: 'calabozo', j: faltas[0].f.id, n: faltas[0].n });
  // Oficina completa: días en que fichó todo el equipo
  const completos = dias.filter(d => filas.every(f => d < desde(f) || vino.has(f.id + '|' + d))).length;
  if (completos > 0 && filas.length > 1) premios.push({ id: 'racha', n: completos, t: filas.length });
  return { podio, gerente, premios };
}

// Cierra la semana anterior una sola vez (cron del lunes o la primera vez que alguien de la oficina la abre).
export async function evaluarOficina(of, ahora = Date.now()) {
  const previa = semanaAnterior(ahora);
  const r0 = of.ultimo_resultado;
  // Semana ya evaluada con el código viejo (sin podio): se completa el cierre (gerente y premios) sin tocar el piso.
  if (of.ultima_eval && of.ultima_eval >= previa) {
    if (!(r0 && r0.semana === previa && !r0.podio)) return of;
    const c = await armarCierre(of, previa, ahora);
    if (!c) return of;
    const res = { ...r0, ...c, gerente: c.gerente, gerenteAntes: of.gerente || null };
    const [nuevo] = await sql()`UPDATE oficinas SET ultimo_resultado = ${JSON.stringify(res)}::jsonb, gerente = ${c.gerente}
      WHERE id = ${of.id} AND ultima_eval = ${previa} AND NOT (ultimo_resultado ? 'podio') RETURNING *`;
    if (nuevo && c.gerente) { await sumarCargoGerente(c.gerente); if (c.podio.length) await avisarCierre(of, c.gerente, of.gerente || null); }
    return nuevo || (await sql()`SELECT * FROM oficinas WHERE id = ${of.id}`)[0];
  }
  const { total, activos, miembros } = await totalesDe(of.id, previa);
  const antePrevia = semanaDe(semanaDe(semanaDe(ahora).inicio - 1).inicio - 1).id;
  const meta = metaOficina(of.nivel, miembros, await totalDeSemana(of, antePrevia));
  let tipo = 'sin-meta', a = of.nivel;
  if (activos >= 2) {
    tipo = total >= meta && of.nivel < NIVELES_OFICINA - 1 ? 'ascenso' : 'sin-cambio';
    if (tipo === 'ascenso') a = of.nivel + 1;
  }
  const c = (await armarCierre(of, previa, ahora)) || { podio: [], gerente: of.gerente || null, premios: [] };
  const resultado = { semana: previa, tipo, de: of.nivel, a, total, meta, ...c, gerenteAntes: of.gerente || null };
  const [nuevo] = await sql()`UPDATE oficinas SET nivel = ${a}, ultima_eval = ${previa}, ultimo_resultado = ${JSON.stringify(resultado)}::jsonb,
    gerente = ${c.gerente} WHERE id = ${of.id} AND (ultima_eval IS NULL OR ultima_eval < ${previa}) RETURNING *`;
  if (nuevo) {
    if (c.gerente) await sumarCargoGerente(c.gerente);
    if (c.podio.length) await avisarCierre(of, c.gerente, of.gerente || null);
    return nuevo;
  }
  const [actual] = await sql()`SELECT * FROM oficinas WHERE id = ${of.id}`; // otro pedido la evaluó primero
  return actual;
}
// Aviso del cierre a cada integrante: quién queda de gerente (solo si alguien jugó la semana; una vez por cierre).
async function avisarCierre(of, gerente, gerenteAntes) {
  if (!gerente) return;
  try {
    const filas = await sql()`SELECT id, nombre, legajo FROM jugadores WHERE oficina_id = ${of.id}`;
    const g = filas.find(f => f.id === gerente);
    if (!g) return;
    const sigue = gerente === gerenteAntes;
    for (const f of filas) await avisar(f.id, idioma => ({ ...textoCierre(idioma, nombreDe(g), { vos: f.id === gerente, sigue }), datos: { tipo: 'oficina' }, tag: 'oficina' }));
  } catch (e) { console.error('aviso cierre', e.message); } // sin aviso el cierre igual queda hecho
}

// El gerente queda en el historial laboral (título que se puede mostrar en la Liga)
const sumarCargoGerente = id => sql()`UPDATE jugadores SET cargos = array_append(cargos, 'gerente') WHERE id = ${id} AND NOT ('gerente' = ANY(cargos))`;

// Cron del lunes: cierra la semana de todas las oficinas que todavía no la cerraron (y completa las viejas sin podio).
export async function cerrarOficinas(ahora = Date.now()) {
  const previa = semanaAnterior(ahora);
  const pendientes = await sql()`SELECT * FROM oficinas WHERE ultima_eval IS NULL OR ultima_eval < ${previa}
    OR (ultima_eval = ${previa} AND NOT (coalesce(ultimo_resultado, '{}'::jsonb) ? 'podio'))`;
  let n = 0;
  for (const of of pendientes) { try { await evaluarOficina(of, ahora); n++; } catch (e) { console.error('cierre oficina', of.id, e); } }
  return n;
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
  // oficina_visto: 'AAAA-Wnn' = vio el aviso de ascenso (juegos viejos) · 'AAAA-Wnnc' = vio el cierre completo de esa semana
  const visto = yo.oficina_visto || '';
  const cierreVisto = r && visto === r.semana + 'c';
  const sinVer = r && !cierreVisto && visto !== r.semana;
  const resultado = sinVer && r.tipo === 'ascenso' ? { semana: r.semana, tipo: r.tipo, de: r.de, a: r.a, total: r.total, meta: r.meta } : null;
  return { nivel: of.nivel, semana: s.id, cierre: s.cierre, meta: await metaActual(of, miembros.length, ahora),
    total: miembros.reduce((a, m) => a + m.puntos, 0), activos, miembros, resultado, cierreSemana: r && !cierreVisto ? cierreParaVer(r, miembros) : null,
    gerente: of.gerente || null, completa: of.completa || 0, corto: of.corto || null, cafes };
}

// Cierre de la semana pasada para mostrar (con los datos actuales de cada miembro; quien ya no está, no aparece).
function cierreParaVer(r, miembros) {
  if (!r || !Array.isArray(r.podio) || !r.podio.length) return null;
  const porId = new Map(miembros.map(m => [m.id, m]));
  const podio = r.podio.filter(p => porId.has(p.id)).map(p => ({ ...porId.get(p.id), puntos: p.puntos }));
  if (!podio.length) return null;
  const premios = (r.premios || []).filter(p => !p.j || porId.has(p.j))
    .map(p => ({ id: p.id, n: p.n, ...(p.t ? { t: p.t } : {}), ...(p.j ? { m: porId.get(p.j) } : {}) }));
  return { semana: r.semana, tipo: r.tipo, de: r.de, a: r.a, total: r.total, meta: r.meta, podio, premios,
    gerente: r.gerente || null, gerenteAntes: r.gerenteAntes || null };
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
  await db`UPDATE jugadores SET oficina_id = ${destino}, puesto = NULL, referido_por = coalesce(referido_por, ${ref.id}), oficina_visto = ${semanaAnterior() + 'c'} WHERE id = ${yo.id}`;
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
      if (typeof cuerpo.semana !== 'string' || !/^\d{4}-W\d{2}c?$/.test(cuerpo.semana)) throw new ErrorHttp(422, 'semana-invalida');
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
