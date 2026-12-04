// GET /api/v1/cron/cierre — respaldo diario (Vercel Cron, 03:30 UTC) del cierre perezoso.
// Vercel manda `Authorization: Bearer $CRON_SECRET`. También limpia la tabla de límites.
import { endpoint, sql, ErrorHttp, cerrarSemanasPendientes } from '../../_lib/comun.js';

export default endpoint(['GET'], async (req) => {
  const secreto = process.env.CRON_SECRET;
  if (!secreto || req.headers.authorization !== `Bearer ${secreto}`) throw new ErrorHttp(401, 'no-autorizado');
  const cerrados = await cerrarSemanasPendientes();
  await sql()`DELETE FROM limites WHERE ventana < now() - interval '1 day'`;
  return { ok: true, gruposCerrados: cerrados };
});
