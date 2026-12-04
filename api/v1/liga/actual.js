// GET /api/v1/liga/actual — tabla del jugador (Bearer). Ver contrato `Liga` en src/js/ranking.js.
import { endpoint, autenticar, armarLiga, cerrarSemanasPendientes } from '../../_lib/comun.js';

export default endpoint(['GET'], async (req) => {
  await cerrarSemanasPendientes();
  const yo = await autenticar(req);
  return armarLiga(yo);
});
