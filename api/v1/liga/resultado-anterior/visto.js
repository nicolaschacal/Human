// POST /api/v1/liga/resultado-anterior/visto — apaga el aviso de cierre de semana (Bearer). → 204
import { endpoint, sql, autenticar } from '../../../_lib/comun.js';

export default endpoint(['POST'], async (req) => {
  const yo = await autenticar(req);
  await sql()`UPDATE resultados SET visto = true WHERE jugador_id = ${yo.id} AND NOT visto`;
  return { status: 204 };
});
