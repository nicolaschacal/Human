// GET /api/v1/cron/cierre — respaldo diario (Vercel Cron, 03:30 UTC = 00:30 Montevideo) del cierre perezoso:
// grupos de la liga y cierre de semana de las oficinas (gerente nuevo, podio y premios aunque nadie abra el juego).
// Vercel manda `Authorization: Bearer $CRON_SECRET`. También limpia la tabla de límites.
import { endpoint, sql, ErrorHttp, cerrarSemanasPendientes } from '../../_lib/comun.js';
import { cerrarOficinas } from '../oficina.js';

export default endpoint(['GET'], async (req) => {
  const secreto = process.env.CRON_SECRET;
  if (!secreto || req.headers.authorization !== `Bearer ${secreto}`) throw new ErrorHttp(401, 'no-autorizado');
  const cerrados = await cerrarSemanasPendientes();
  const oficinas = await cerrarOficinas();
  await sql()`DELETE FROM limites WHERE ventana < now() - interval '1 day'`;
  return { ok: true, gruposCerrados: cerrados, oficinasCerradas: oficinas };
});
