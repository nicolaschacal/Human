// Arma site/ para Vercel: landing + páginas legales en la raíz y el juego en /game/.
//   node tools/build.mjs && node tools/build-site.mjs      (o: npm run build:site)
import { cpSync, rmSync, mkdirSync, existsSync, readFileSync } from 'node:fs';
import { dirname, resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(RAIZ, 'site');
if (!existsSync(join(RAIZ, 'dist', 'index.html'))) throw new Error('Falta dist/: corré antes node tools/build.mjs');
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
cpSync(join(RAIZ, 'landing'), OUT, { recursive: true });
<<<<<<< HEAD
cpSync(join(RAIZ, 'dist'), join(OUT, 'game'), { recursive: true });
// .well-known (carpeta con punto): cpSync la copia igual, pero lo verificamos porque sin estos archivos se rompen
// los App Links de Android (assetlinks.json) y los Universal Links de iOS (apple-app-site-association, sin extensión).
for (const f of ['assetlinks.json', 'apple-app-site-association']) {
  const ruta = join(OUT, '.well-known', f);
  if (!existsSync(ruta)) throw new Error(`Falta site/.well-known/${f}`);
  JSON.parse(readFileSync(ruta, 'utf8')); // tiene que ser JSON válido
}
if (readFileSync(join(OUT, '.well-known', 'apple-app-site-association'), 'utf8').includes('TEAMID.')) {
  console.warn('Aviso: apple-app-site-association todavía tiene el placeholder TEAMID (ver docs/ENLACES-IOS.md)');
}
if (!existsSync(join(OUT, 'r.html'))) throw new Error('Falta site/r.html (página de /r/N)');
console.log('site/ listo (landing + legales en la raíz, juego en /game/)');
=======
// El juego ya no se publica en la web (solo apps): /game redirige a la landing (vercel.json).
console.log('site/ listo (landing + legales; el juego web no se publica)');
>>>>>>> origin/main
