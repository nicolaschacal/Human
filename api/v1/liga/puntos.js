// POST /api/v1/liga/puntos — registra una agenda aprobada (Bearer).
// Cuerpo: { nivelId, tamano, sellos, seg, fallos, pistas, plazos?, semana?, ficha? }. ficha: resumen del legajo (api/_lib/ficha.js).
// Cada agenda aprobada marca la asistencia del día (Montevideo) para la oficina. El servidor RECALCULA los puntos con
// calcularPuntos (la misma función del cliente) y guarda el MEJOR puntaje por (jugador, agenda, semana):
// repetir una agenda solo suma si mejora. Idempotente: reenviar la misma partida no cambia nada. Evaluación de desempeño (día 28): ×2, derivado del nivel en el servidor.
// → { antes: {puesto, puntos}, despues: {puesto, puntos}, liga, partida: { puntos, mejora } }
import { endpoint, sql, ErrorHttp, autenticar, limitar, entero, tamanoDeNivel, multiplicadorDeNivel, plazosDeNivel, armarLiga, puestoDe, inscribir, cerrarSemanasPendientes } from '../../_lib/comun.js';
import { calcularPuntos, semanaDe } from '../../../src/js/ranking.js';
import { limpiarFicha, diaMvd } from '../../_lib/ficha.js';

export default endpoint(['POST'], async (req, { cuerpo }) => {
  await cerrarSemanasPendientes();
  const yo = await autenticar(req);
  await limitar(`puntos|${yo.id}`, 20);
  const nivelId = String(cuerpo.nivelId ?? '');
  if (!/^[\w-]{1,40}$/.test(nivelId)) throw new ErrorHttp(422, 'nivel-invalido');
  const tamano = entero(cuerpo.tamano, 5, 10, 'tamano');
  const esperado = tamanoDeNivel(nivelId);
  if (esperado === null) throw new ErrorHttp(422, 'nivel-desconocido');
  if (esperado !== undefined && esperado !== tamano) throw new ErrorHttp(422, 'tamano-no-coincide');
  const desglose = {
    tamano,
    sellos: entero(cuerpo.sellos, 0, 3, 'sellos'),
    // Tope: menos de 1 s por casilla no es humano; se toma el mínimo (el bono de tiempo ya está al máximo).
    seg: Math.max(tamano * tamano, entero(cuerpo.seg, 0, 86400, 'seg')),
    fallos: entero(cuerpo.fallos ?? 0, 0, 999, 'fallos'),
    pistas: entero(cuerpo.pistas ?? 0, 0, 99, 'pistas'),
    // Plazos entregados a tiempo (año 2): nunca más que los que trae la agenda.
    plazos: Math.min(plazosDeNivel(nivelId), entero(cuerpo.plazos ?? 0, 0, 9, 'plazos'))
  };
  const s = semanaDe();
  // Partidas encoladas sin red de una semana ya cerrada no cuentan.
  if (cuerpo.semana && cuerpo.semana !== s.id) throw new ErrorHttp(409, 'semana-cerrada');
  const { total } = calcularPuntos({ ...desglose, mult: multiplicadorDeNivel(nivelId) });

  const previa = await armarLiga(yo);
  const antes = puestoDe(previa);
  if (!previa.inscripto) await inscribir(yo, s.id);
  const db = sql();
  const [r] = await db.transaction([
    db`INSERT INTO partidas (jugador_id, semana, nivel_id, puntos, desglose)
       VALUES (${yo.id}, ${s.id}, ${nivelId}, ${total}, ${JSON.stringify({ ...desglose, mult: multiplicadorDeNivel(nivelId) })}::jsonb)
       ON CONFLICT (jugador_id, semana, nivel_id) DO UPDATE
         SET puntos = EXCLUDED.puntos, desglose = EXCLUDED.desglose, actualizado = now()
         WHERE partidas.puntos < EXCLUDED.puntos
       RETURNING puntos`,
    db`UPDATE inscripciones SET puntos = (SELECT COALESCE(SUM(puntos), 0) FROM partidas WHERE jugador_id = ${yo.id} AND semana = ${s.id})
       WHERE jugador_id = ${yo.id} AND semana = ${s.id}`
  ]);
  const ficha = limpiarFicha(cuerpo.ficha);
  if (ficha) await db`UPDATE jugadores SET ficha = ${JSON.stringify(ficha)}::jsonb WHERE id = ${yo.id}`;
  if (cuerpo.enCola !== true) await db`INSERT INTO asistencia (jugador_id, dia) VALUES (${yo.id}, ${diaMvd()}::date) ON CONFLICT DO NOTHING`;
  const liga = await armarLiga(yo);
  return { antes, despues: puestoDe(liga), liga, partida: { puntos: total, mejora: r.length > 0 } };
});
