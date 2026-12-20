// Utilidades del servidor de la liga (Vercel Functions + Neon). Ver docs/DISENO.md §9 y §14.
// Los archivos de api/_lib no son endpoints (Vercel ignora lo que empieza con "_").
import { neon } from '@neondatabase/serverless';
import { fichaPublica, diaMvd } from './ficha.js';
import { createHash, randomBytes } from 'node:crypto';
import { createRequire } from 'node:module';
import {
  DIVISIONES, TAM_GRUPO, MARCO_IDS, botsDe, ordenarTabla, zonasDe, semanaDe, iniciales, nombreJugadorPorDefecto
} from '../../src/js/ranking.js';
import { nombreInapropiado } from '../../src/js/filtro-nombres.js';

let _sql = null;
export const sql = () => (_sql ??= neon(process.env.DATABASE_URL));
export const _usarSqlDePrueba = f => { _sql = f; }; // solo para pruebas locales (p. ej. PGlite)

// ---------- Niveles (para validar id y tamaño de cada agenda) ----------
let NIVELES = null;
// Evaluación de desempeño (evento del día 28 de cada mes): puntos ×2. El servidor lo deriva del nivel, nunca de un dato del cliente.
// (Declarados antes de leer los niveles: si no, el primer día 28 cortaba la lectura y se validaba solo el formato.)
const EVALUACIONES = new Set();
const PLAZOS = new Map(); // días con plazo por agenda (año 2): tope del bono de puntualidad
try {
  const datos = createRequire(import.meta.url)('../../data/niveles.json');
  NIVELES = new Map();
  for (const m of datos.mundos) for (const n of m.niveles) { NIVELES.set(n.id, n.tamano); if (n.evento === 'evaluacion') EVALUACIONES.add(n.id); if (n.plazos) PLAZOS.set(n.id, n.plazos.length); }
} catch (e) { NIVELES = null; /* sin datos: se valida solo el formato */ }
export const plazosDeNivel = id => (NIVELES ? PLAZOS.get(id) || 0 : 0);
export const multiplicadorDeNivel = id => (NIVELES ? (EVALUACIONES.has(id) ? 2 : 1) : (/^\d+-28$/.test(id) ? 2 : 1));
export const tamanoDeNivel = id => (NIVELES ? NIVELES.get(id) ?? null : undefined);

// ---------- HTTP ----------
const ORIGENES = [
  /^https:\/\/humaia\.chaccal\.com$/,
  /^https:\/\/human-ecru\.vercel\.app$/,
  /^https:\/\/human-[a-z0-9-]+\.vercel\.app$/,          // previews del proyecto
  /^capacitor:\/\/localhost$/, /^https?:\/\/localhost(:\d+)?$/, /^http:\/\/127\.0\.0\.1(:\d+)?$/
];
export class ErrorHttp extends Error { constructor(status, msg, extra) { super(msg); this.status = status; this.extra = extra; } }

export function responder(res, status, datos) {
  res.statusCode = status;
  if (datos === undefined) return res.end();
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(datos));
}

// Envuelve un handler: CORS, método, errores. `fn(req, ctx)` devuelve { status, datos } o datos (200).
export function endpoint(metodos, fn) {
  return async function handler(req, res) {
    const origen = req.headers.origin;
    if (origen && ORIGENES.some(r => r.test(origen))) {
      res.setHeader('Access-Control-Allow-Origin', origen);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
      res.setHeader('Access-Control-Allow-Methods', [...new Set([...metodos, 'GET', 'POST', 'DELETE', 'OPTIONS'])].join(', '));
      res.setHeader('Access-Control-Max-Age', '86400');
    }
    res.setHeader('Cache-Control', 'no-store');
    if (req.method === 'OPTIONS') return responder(res, 204);
    if (!metodos.includes(req.method)) return responder(res, 405, { error: 'metodo-no-permitido' });
    try {
      const r = await fn(req, { cuerpo: await leerCuerpo(req) });
      if (r && r.status) return responder(res, r.status, r.datos);
      return responder(res, 200, r);
    } catch (e) {
      if (e instanceof ErrorHttp) return responder(res, e.status, { error: e.message, ...(e.extra || {}) });
      console.error(e);
      return responder(res, 500, { error: 'error-interno' });
    }
  };
}

async function leerCuerpo(req) {
  if (req.method === 'GET' || req.method === 'OPTIONS') return {};
  if (req.body !== undefined && typeof req.body === 'object' && req.body !== null && !Buffer.isBuffer(req.body)) return req.body;
  let crudo = typeof req.body === 'string' ? req.body : Buffer.isBuffer(req.body) ? req.body.toString('utf8') : '';
  if (!crudo && typeof req.on === 'function' && req.body === undefined) {
    crudo = await new Promise((ok, mal) => {
      let s = ''; req.on('data', c => { s += c; if (s.length > 1e5) mal(new ErrorHttp(413, 'cuerpo-grande')); });
      req.on('end', () => ok(s)); req.on('error', mal);
    });
  }
  if (!crudo) return {};
  try { const o = JSON.parse(crudo); return o && typeof o === 'object' ? o : {}; } catch (e) { throw new ErrorHttp(400, 'json-invalido'); }
}

// ---------- Identidad ----------
// Jugador anónimo: uuid generado en el dispositivo + token secreto (solo se guarda su SHA-256).
// GANCHO Apple/Google: jugadores.proveedor / proveedor_sub quedan para POST /api/v1/cuenta/vincular
// (validar el idToken, buscar por (proveedor, sub); si existe, re-apuntar este dispositivo a esa fila
// emitiendo un token nuevo; si no, completar las columnas en la fila actual). Ver DISENO.md §13.
export const hashToken = t => createHash('sha256').update(String(t)).digest('hex');
export const nuevoToken = () => randomBytes(32).toString('base64url');

export async function autenticar(req, obligatorio = true) {
  const m = /^Bearer\s+([\w-]{20,100})$/.exec(req.headers.authorization || '');
  if (!m) { if (obligatorio) throw new ErrorHttp(401, 'sin-token'); return null; }
  const h = hashToken(m[1]);
  // Token propio del jugador o una sesión extra (otro dispositivo que inició sesión con la misma cuenta de Google)
  const [j] = await sql()`SELECT * FROM jugadores WHERE token_hash = ${h}
    UNION ALL SELECT j.* FROM sesiones s JOIN jugadores j ON j.id = s.jugador_id WHERE s.token_hash = ${h} LIMIT 1`;
  if (!j && obligatorio) throw new ErrorHttp(401, 'token-invalido');
  return j || null;
}

// Límite simple por ventana de 1 minuto (tabla `limites`).
export async function limitar(clave, maximo) {
  const [r] = await sql()`
    INSERT INTO limites (clave, ventana, cuenta) VALUES (${clave}, now(), 1)
    ON CONFLICT (clave) DO UPDATE SET
      cuenta  = CASE WHEN limites.ventana < now() - interval '1 minute' THEN 1 ELSE limites.cuenta + 1 END,
      ventana = CASE WHEN limites.ventana < now() - interval '1 minute' THEN now() ELSE limites.ventana END
    RETURNING cuenta`;
  if (r.cuenta > maximo) throw new ErrorHttp(429, 'demasiados-pedidos');
}
export const ipDe = req => String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '?').split(',')[0].trim();

// ---------- Cierre semanal (perezoso + cron de respaldo) ----------
// Cualquier pedido verifica si quedaron grupos abiertos de semanas anteriores y los cierra.
// Cada grupo se cierra en UNA sentencia (marca cerrado + resultados + divisiones) que solo tiene
// efecto si el grupo seguía abierto: es idempotente y segura con pedidos concurrentes.
let verificadaHasta = null; // por instancia: evita repetir la consulta dentro de la misma semana
export async function cerrarSemanasPendientes(ahora = Date.now()) {
  const actual = semanaDe(ahora).id;
  if (verificadaHasta === actual) return 0;
  const grupos = await sql()`SELECT id, semana, division, numero FROM grupos WHERE NOT cerrado AND semana < ${actual} ORDER BY id`;
  let cerrados = 0;
  for (const g of grupos) cerrados += await cerrarGrupo(g);
  verificadaHasta = actual;
  return cerrados;
}

async function cerrarGrupo(g) {
  const tabla = await tablaGrupo(g, 1, null);
  const total = tabla.length;
  const z = zonasDe(g.division);
  const filas = [];
  tabla.forEach((j, i) => {
    if (j.bot || !(j.puntos > 0)) return; // bots: nunca suben ni bajan; sin puntos: no se evalúa
    const puesto = i + 1;
    let a = g.division;
    if (puesto <= z.ascenso) a = Math.min(DIVISIONES.length - 1, a + 1);
    else if (puesto > total - z.reestructuracion) a = Math.max(0, a - 1);
    filas.push({ j: j._uuid, p: puesto, t: a > g.division ? 'ascenso' : a < g.division ? 'descenso' : 'permanece', de: g.division, a });
  });
  const [r] = await sql()`
    WITH g AS (UPDATE grupos SET cerrado = true WHERE id = ${g.id} AND NOT cerrado RETURNING id),
    r AS (
      INSERT INTO resultados (jugador_id, semana, puesto, tipo, de, a)
      SELECT x.j::uuid, ${g.semana}, x.p, x.t, x.de, x.a
      FROM jsonb_to_recordset(${JSON.stringify(filas)}::jsonb) AS x(j text, p int, t text, de int, a int)
      WHERE EXISTS (SELECT 1 FROM g)
      ON CONFLICT DO NOTHING RETURNING jugador_id, a),
    u AS (
      UPDATE jugadores SET division = r.a, division_max = GREATEST(jugadores.division_max, r.a), actualizado = now()
      FROM r WHERE jugadores.id = r.jugador_id RETURNING jugadores.id)
    SELECT (SELECT count(*) FROM g)::int AS cerrado`;
  return r.cerrado;
}

// ---------- Tabla de un grupo ----------
// Jugadores reales del grupo + bots hasta completar 30 (ver DISENO.md §14). `extra` = jugador
// todavía no inscripto que se muestra con 0 puntos (vista previa antes de su primera partida).
async function tablaGrupo(g, frac, yoId, extra = null) {
  const reales = g.id ? await sql()`
    SELECT j.id, j.legajo, j.nombre, j.avatar, j.marco, j.titulo, j.ficha, j.division, i.puntos, i.orden,
      EXISTS (SELECT 1 FROM asistencia a WHERE a.jugador_id = j.id AND a.dia = ${diaMvd()}::date) AS hoy
    FROM inscripciones i JOIN jugadores j ON j.id = i.jugador_id WHERE i.grupo_id = ${g.id}` : [];
  const filas = reales.map(r => ({ ...fila(r, r.puntos, Number(r.orden), r.id === yoId), legajo: r.legajo, ficha: r.id === yoId ? null : fichaPublica(r.ficha, r.division, r.hoy) }));
  if (extra) filas.push(fila(extra, 0, Number.MAX_SAFE_INTEGER, true));
  // Nombre visible de los reales: sin nombre propio ('Empleado') el cliente muestra "id" + legajo de 6 cifras.
  const visible = j => (j.nombre === 'Empleado' ? nombreJugadorPorDefecto(j.legajo) : j.nombre).toLowerCase();
  const evitar = new Set([...reales, ...(extra ? [extra] : [])].map(visible));
  const bots = botsDe(`${g.semana}|${g.division}|${g.numero}`, g.division, Math.max(0, TAM_GRUPO - filas.length), frac, evitar);
  return ordenarTabla([...bots, ...filas]);
}
// Nombres viejos que no pasan el filtro actual se muestran como el nombre por defecto (id + legajo).
export const nombrePublico = n => (!n || nombreInapropiado(n) ? 'Empleado' : n);
function fila(j0, puntos, orden, esVos) {
  const j = { ...j0, nombre: nombrePublico(j0.nombre) };
  return {
    id: `j${j.legajo}`, _uuid: j.id, nombre: j.nombre, iniciales: esVos ? 'VOS' : iniciales(j.nombre === 'Empleado' ? nombreJugadorPorDefecto(j.legajo) : j.nombre),
    color: esVos ? '#FFC83D' : ['#1FB59A', '#8B6CF6', '#FF8A5B', '#1E2140', '#F0AE1F', '#4A4F6E'][j.legajo % 6],
    avatar: j.avatar, foto: true, marco: j.marco, titulo: j.titulo || null, puntos, esVos, bot: false, orden
  };
}

// Grupo del jugador en la semana (o, si todavía no jugó, el grupo abierto al que entraría).
async function grupoDe(jugador, semana) {
  const [ins] = await sql()`
    SELECT g.id, g.semana, g.division, g.numero FROM inscripciones i JOIN grupos g ON g.id = i.grupo_id
    WHERE i.jugador_id = ${jugador.id} AND i.semana = ${semana}`;
  if (ins) return { g: ins, inscripto: true };
  const [abierto] = await sql()`
    SELECT id, semana, division, numero FROM grupos
    WHERE semana = ${semana} AND division = ${jugador.division} AND miembros < ${TAM_GRUPO} ORDER BY numero LIMIT 1`;
  if (abierto) return { g: abierto, inscripto: false };
  const [{ n }] = await sql()`SELECT COALESCE(MAX(numero), 0) + 1 AS n FROM grupos WHERE semana = ${semana} AND division = ${jugador.division}`;
  return { g: { id: null, semana, division: jugador.division, numero: n }, inscripto: false };
}

// Inscribe al jugador en el primer grupo abierto de su división (crea uno si están todos llenos).
export async function inscribir(jugador, semana) {
  const s = sql();
  await s.transaction([
    s`SELECT pg_advisory_xact_lock(hashtext(${`grupo|${semana}|${jugador.division}`}))`,
    s`INSERT INTO grupos (semana, division, numero)
      SELECT ${semana}, ${jugador.division}, COALESCE(MAX(numero), 0) + 1 FROM grupos
      WHERE semana = ${semana} AND division = ${jugador.division}
      HAVING NOT EXISTS (SELECT 1 FROM grupos WHERE semana = ${semana} AND division = ${jugador.division} AND miembros < ${TAM_GRUPO})
         AND NOT EXISTS (SELECT 1 FROM inscripciones WHERE jugador_id = ${jugador.id} AND semana = ${semana})`,
    s`WITH g AS (SELECT id FROM grupos WHERE semana = ${semana} AND division = ${jugador.division} AND miembros < ${TAM_GRUPO} ORDER BY numero LIMIT 1),
      ins AS (INSERT INTO inscripciones (jugador_id, semana, grupo_id) SELECT ${jugador.id}, ${semana}, g.id FROM g
              ON CONFLICT DO NOTHING RETURNING grupo_id)
      UPDATE grupos SET miembros = miembros + 1 WHERE id IN (SELECT grupo_id FROM ins)`
  ]);
}

// Respuesta `Liga` (contrato de src/js/ranking.js).
export async function armarLiga(jugador, ahora = Date.now()) {
  const s = semanaDe(ahora);
  const { g, inscripto } = await grupoDe(jugador, s.id);
  const frac = (ahora - s.inicio) / (s.cierre - s.inicio);
  const tabla = await tablaGrupo(g, frac, jugador.id, inscripto ? null : jugador);
  const [res] = await sql()`
    SELECT semana, puesto, tipo, de, a FROM resultados WHERE jugador_id = ${jugador.id} AND NOT visto
    ORDER BY semana DESC LIMIT 1`;
  const div = DIVISIONES[g.division];
  return {
    semana: { id: s.id, cierre: s.cierre }, ahora,
    division: { id: div.id, nombre: div.nombre, nivel: g.division, total: DIVISIONES.length },
    grupo: { numero: g.numero }, inscripto, fichas: true, // los reales traen ficha: los bots también pueden mostrar la suya
    zonas: zonasDe(g.division),
    jugadores: tabla.map(({ _uuid, orden, ...j }) => j),
    resultadoAnterior: res ? { semana: res.semana, puesto: res.puesto, tipo: res.tipo, de: DIVISIONES[res.de].id, a: DIVISIONES[res.a].id } : null
  };
}
export const puestoDe = liga => {
  const i = liga.jugadores.findIndex(j => j.esVos);
  return { puesto: i + 1, puntos: i >= 0 ? liga.jugadores[i].puntos : 0 };
};

// ---------- Validación ----------
export function entero(v, min, max, nombre) {
  const n = Number(v);
  if (!Number.isInteger(n) || n < min || n > max) throw new ErrorHttp(422, `${nombre}-invalido`);
  return n;
}
export const marcoValido = (marco, divisionMax) => {
  const i = MARCO_IDS.indexOf(marco);
  return i >= 0 && i <= divisionMax;
};
