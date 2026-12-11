// Arma site/ para Vercel: landing + páginas legales en la raíz y el juego jugable en /juego.html.
//   node tools/build.mjs && node tools/build-site.mjs      (o: npm run build:site)
import { cpSync, rmSync, mkdirSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(RAIZ, 'site');
if (!existsSync(join(RAIZ, 'dist', 'index.html'))) throw new Error('Falta dist/: corré antes node tools/build.mjs');
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
cpSync(join(RAIZ, 'landing'), OUT, { recursive: true });
// Juego web de prueba en /game/: se juegan las primeras agendas y después MAIA pide bajar la app (src/js/prueba-web.js).
cpSync(join(RAIZ, 'dist'), join(OUT, 'game'), { recursive: true });
// La landing además abre el mismo juego en /juego.html (el panel Jugar y las pantallas de oficina y liga): es dist/index.html
// con agregados del sitio (tools/sitio/): almacenamiento propio por ventana, idioma por ?lang=, y en las demos
// (#demo-…, la oficina y la liga que muestra la landing) sin servidor, para no crear jugadores ni tocar la liga real.
{
  let juego = readFileSync(join(RAIZ, 'dist', 'index.html'), 'utf8');
  const inicio = readFileSync(join(RAIZ, 'tools', 'sitio', 'juego-inicio.html'), 'utf8');
  const final = readFileSync(join(RAIZ, 'tools', 'sitio', 'juego-final.html'), 'utf8');
  const i = juego.indexOf('<head>');
  const j = juego.lastIndexOf('</body>');
  if (i < 0 || j < 0) throw new Error('dist/index.html sin <head> o </body>');
  juego = juego.slice(0, i + 6) + '\n' + inicio + juego.slice(i + 6, j) + final + juego.slice(j);
  juego = juego.replace(/<link rel="manifest"[^>]*>\s*/, ''); // el manifest es de la app, no de la página
  writeFileSync(join(OUT, 'juego.html'), juego);
}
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
if (!existsSync(join(OUT, 'maia.js'))) throw new Error('Falta site/maia.js (la MAIA de la landing)');
console.log('site/ listo (landing + legales en la raíz, juego de prueba en /game/ y en /juego.html)');
