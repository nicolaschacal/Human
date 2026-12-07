// Arma site/ para Vercel: landing + páginas legales en la raíz y el juego en /game/.
//   node tools/build.mjs && node tools/build-site.mjs      (o: npm run build:site)
import { cpSync, rmSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(RAIZ, 'site');
if (!existsSync(join(RAIZ, 'dist', 'index.html'))) throw new Error('Falta dist/: corré antes node tools/build.mjs');
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
cpSync(join(RAIZ, 'landing'), OUT, { recursive: true });
// El juego ya no se publica en la web (solo apps): /game redirige a la landing (vercel.json).
console.log('site/ listo (landing + legales; el juego web no se publica)');
