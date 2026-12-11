// Capturas para las tiendas, en los 8 idiomas del juego, desde el build web (dist/), sin servidor real.
//   node tools/capturas-tienda.mjs [--explorar] [--idiomas en,pt,...]
// Saca las pantallas a 412×900 a 3× y las enmarca a 1320×2868 (iPhone 6,9") con el estilo de las de Google Play.
// Necesita playwright (lo instala el workflow capturas-tienda.yml). Salida: salida-capturas/<idioma>/.
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFileSync, mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = join(RAIZ, 'dist');
const SALIDA = join(RAIZ, 'salida-capturas');
const args = process.argv.slice(2);
const EXPLORAR = args.includes('--explorar');
const i = args.indexOf('--idiomas');
const IDIOMAS = i >= 0 ? args[i + 1].split(',') : ['en', 'es', 'pt', 'fr', 'de', 'it', 'ja', 'ko'];

const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.woff2': 'font/woff2' };
const srv = createServer((req, res) => {
  const ruta = decodeURIComponent(req.url.split('?')[0]);
  if (ruta.startsWith('/api/')) { res.writeHead(503); res.end('{}'); return; }
  let f = join(DIST, ruta === '/' ? 'index.html' : ruta);
  if (!f.startsWith(DIST) || !existsSync(f)) f = join(DIST, 'index.html');
  res.writeHead(200, { 'Content-Type': TIPOS[extname(f)] || 'application/octet-stream' });
  res.end(readFileSync(f));
}).listen(4173);
const BASE = 'http://127.0.0.1:4173/';

const log = [];
const anotar = (...x) => { const s = x.join(' '); log.push(s); console.log(s); };
const espera = ms => new Promise(r => setTimeout(r, ms));

async function volcar(page, nombre) {
  const info = await page.evaluate(() => {
    const vis = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; };
    const btn = [...document.querySelectorAll('button, [role=button], a')].filter(vis).slice(0, 60).map(b => `${b.tagName.toLowerCase()}.${String(b.className).replace(/\s+/g, '.')}[${(b.innerText || b.getAttribute('aria-label') || '').replace(/\s+/g, ' ').slice(0, 40)}]`);
    const capas = [...document.querySelectorAll('.capa, .capa-modal, .bienvenida, [role=dialog]')].filter(vis).map(c => `${c.className}: ${(c.innerText || '').replace(/\s+/g, ' ').slice(0, 160)}`);
    return { main: document.querySelector('main') ? document.querySelector('main').className : '', capas, btn };
  });
  anotar(`--- ${nombre} | main=${info.main}`);
  info.capas.forEach(c => anotar('  capa ' + c));
  anotar('  ' + info.btn.join(' · '));
}

const hoy = new Date();
const claveDia = k => { const f = new Date(hoy); f.setDate(f.getDate() - k); return f.getFullYear() + '-' + String(f.getMonth() + 1).padStart(2, '0') + '-' + String(f.getDate()).padStart(2, '0'); };

function semilla(lang) {
  const niveles = JSON.parse(readFileSync(join(RAIZ, 'data', 'niveles.json')));
  const estrellas = {};
  const dos = new Set([4, 8, 12, 17, 23]);
  niveles.mundos.forEach((m, mi) => m.niveles.forEach(nv => { if (mi < 2 || (mi === 2 && nv.n <= 12)) estrellas[nv.id] = dos.has(nv.n) ? 2 : 3; }));
  return {
    'human.lang': JSON.stringify(lang),
    'human.progreso.v1': JSON.stringify({ estrellas, tutorialVisto: true, inicioVisto: true, memosVistos: niveles.mundos.map(m => String(m.id)), kpi: 240, sonido: false, dias: [1, 2, 3, 4, 5, 6].map(claveDia), mejorRacha: 7 }),
    'human.ajustes.v1': JSON.stringify({ musica: false, sonidos: false, vibracion: false, avisos: false }),
    'human.perfil.v1': JSON.stringify({ legajo: 3186, nombre: 'Empleado', avatar: 'maia', marco: 'ninguno', pistasGratis: 5, vidasGratis: 5 })
  };
}

const browser = await chromium.launch();
for (const lang of IDIOMAS) {
  const dir = join(SALIDA, 'crudas', lang);
  mkdirSync(dir, { recursive: true });
  const ctx = await browser.newContext({ viewport: { width: 412, height: 900 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, locale: lang, reducedMotion: 'reduce' });
  await ctx.addInitScript(s => { if (!sessionStorage.getItem('sembrado')) { sessionStorage.setItem('sembrado', '1'); Object.entries(s).forEach(([k, v]) => localStorage.setItem(k, v)); } }, semilla(lang));
  const page = await ctx.newPage();
  page.on('pageerror', e => anotar('  ERROR página: ' + e.message));
  const foto = async n => { await page.screenshot({ path: join(dir, n + '.png') }); if (EXPLORAR) await volcar(page, `${lang}/${n}`); };
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await espera(2500);
  await foto('a-inicio');
  for (let k = 0; k < 3; k++) {
    const ok = page.locator('.capa .ok, .capa-modal .ok').first();
    if (await ok.count() && await ok.isVisible()) { await ok.click(); await espera(900); await foto('a-inicio-' + (k + 1)); } else break;
  }
  await foto('b-mapa');
  await ctx.close();
}
await browser.close();
srv.close();
writeFileSync(join(SALIDA, 'registro.txt'), log.join('\n'));
