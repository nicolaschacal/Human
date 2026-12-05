# HUMAIA Inc. — reglas del repo

## Regla de niveles (obligatoria)
Todo nivel de `data/niveles.json` tiene que poder resolverse de punta a punta con pistas que se entienden
mirando **una casilla** (sus vecinas) o **una sola línea** (un día o una hora). Si en algún momento la única
pista posible es un "si fuera…" (supuesto), el nivel no sirve.

- La regla vive en `tools/regla-pistas.mjs` y usa el mismo motor de pistas del juego (`src/js/pistas.js`).
- El generador descarta los candidatos que la rompen. Para agregar o cambiar niveles: `node tools/generar-niveles.mjs`
  (todo) o `node tools/generar-niveles.mjs --reparar` (solo regenera los que la rompen, deja el resto igual).
- `npm run build` falla si algún nivel la rompe, así que un nivel malo no se puede publicar.
- Control manual: `node tools/regla-pistas.mjs` y `node tools/medir-pistas.mjs --ejemplos`.
- No agregar técnicas de pista nuevas ni excepciones para salvar un nivel: si un nivel no cumple, se regenera.

## Textos de pistas
Las pistas nombran la dirección concreta (arriba, abajo, a la izquierda, a la derecha), nunca "al lado".
