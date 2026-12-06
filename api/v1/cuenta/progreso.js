// PUT /api/v1/cuenta/progreso (Bearer) — guardado automático del progreso de un jugador con cuenta vinculada.
// Cuerpo: { progreso: { 'human.progreso.v1': '...', ... } } → 204. Sin cuenta vinculada → 409 sin-cuenta.
import { endpoint, sql, ErrorHttp, autenticar, limitar } from '../../_lib/comun.js';
import { limpiarProgreso } from '../../_lib/progreso.js';

export default endpoint(['PUT'], async (req, { cuerpo }) => {
  const yo = await autenticar(req);
  if (!yo.proveedor) throw new ErrorHttp(409, 'sin-cuenta');
  await limitar(`progreso|${yo.id}`, 30);
  const p = limpiarProgreso(cuerpo.progreso || {});
  await sql()`UPDATE jugadores SET progreso = ${JSON.stringify(p)}::jsonb, progreso_act = now() WHERE id = ${yo.id}`;
  return { status: 204 };
});
