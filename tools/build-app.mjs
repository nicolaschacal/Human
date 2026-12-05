// Arma www/ para Capacitor: el juego (dist/index.html) y los archivos públicos (música, íconos, manifest).
//   node tools/build-app.mjs      (o: npm run build:app, que compila antes con tools/build.mjs)
import { cpSync, rmSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = join(RAIZ, 'dist'), OUT = join(RAIZ, 'www');
if (!existsSync(join(DIST, 'index.html'))) throw new Error('Falta dist/: corré antes node tools/build.mjs');
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
cpSync(DIST, OUT, { recursive: true });
console.log('www/ listo (juego + archivos públicos)');
