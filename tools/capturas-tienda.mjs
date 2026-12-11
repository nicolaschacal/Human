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
const SOLO_OFICINA = args.includes('--solo-oficina'); // solo las pantallas 9 y 10 (oficina y café)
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
  if (!EXPLORAR) return;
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
    'human.progreso.v1': JSON.stringify({ estrellas, tutorialVisto: true, inicioVisto: true, memosVistos: niveles.mundos.map(m => String(m.id)), kpi: 240, sonido: false, dias: 'DIAS', mejorRacha: 7 }),
    'human.ajustes.v1': JSON.stringify({ musica: false, sonidos: false, vibracion: false, avisos: false }),
    'human.perfil.v1': JSON.stringify({ legajo: 3186, nombre: 'Empleado', avatar: 'maia', marco: 'ninguno', pistasGratis: 5, vidasGratis: 5 })
  };
}


// Titulares, en el mismo orden que las de Google Play (impares: fondo amarillo; pares: azul tinta).
const TITULOS = {
  en: ['Your agenda. Approved by MAIA.', 'Never two the same.', 'Stuck? Ask MAIA.', 'Approved. Suspiciously perfect.', 'Climb the productivity table.', 'Your very own HR file.', 'Achievements. Management applauds.', 'Big boards. Same smile.', 'Build an office with friends.\nClimb floors together.', 'Your office\nsends you coffee.'],
  es: ['Tu agenda. Aprobada por MAIA.', 'Nunca dos iguales.', '¿Trabado? Preguntale a MAIA.', 'Aprobada. Sospechosamente perfecta.', 'Escalá la tabla de productividad.', 'Tu propio legajo de RR.HH.', 'Logros. La gerencia aplaude.', 'Agendas grandes. La misma sonrisa.', 'Armá tu oficina con amigos.\nSuban de piso juntos.', 'Tu oficina\nte manda café.'],
  pt: ['Sua agenda. Aprovada pela MAIA.', 'Nunca duas iguais.', 'Travou? Pergunte à MAIA.', 'Aprovada. Suspeitamente perfeita.', 'Suba na tabela de produtividade.', 'Sua própria ficha de RH.', 'Conquistas. A diretoria aplaude.', 'Agendas grandes. O mesmo sorriso.', 'Monte um escritório com amigos.\nSubam de andar juntos.', 'Seu escritório\nte manda café.'],
  fr: ['Ton planning. Approuvé par MAIA.', 'Jamais deux pareils.', 'Bloqué ? Demande à MAIA.', 'Approuvé. Étrangement parfait.', 'Grimpe au tableau de productivité.', 'Ton propre dossier RH.', 'Succès. La direction applaudit.', 'Grands plannings. Même sourire.', 'Monte un bureau entre amis.\nMontez d\'étage ensemble.', 'Ton bureau\nt\'envoie un café.'],
  de: ['Dein Plan. Von MAIA genehmigt.', 'Nie zwei gleiche.', 'Festgefahren? Frag MAIA.', 'Genehmigt. Verdächtig perfekt.', 'Klettere in der Produktivitätstabelle.', 'Deine ganz eigene Personalakte.', 'Erfolge. Die Chefetage applaudiert.', 'Große Pläne. Gleiches Lächeln.', 'Gründet ein Büro mit Freunden.\nSteigt gemeinsam auf.', 'Dein Büro\nschickt dir Kaffee.'],
  it: ['La tua agenda. Approvata da MAIA.', 'Mai due uguali.', 'Bloccato? Chiedi a MAIA.', 'Approvata. Sospettosamente perfetta.', 'Scala la tabella di produttività.', 'La tua scheda del personale.', 'Traguardi. La direzione applaude.', 'Agende grandi. Stesso sorriso.', 'Crea un ufficio con gli amici.\nSalite di piano insieme.', 'Il tuo ufficio\nti manda un caffè.'],
  ja: ['あなたの予定。\nMAIAが承認。', '同じものは並べない。', '迷ったら、\nMAIAに相談。', '承認。\n怪しいほど完璧。', '生産性ランキングを\n駆け上がれ。', 'あなた専用の\n人事ファイル。', '実績。\n経営陣も拍手。', '大きな予定表。\n笑顔はそのまま。', '仲間とオフィスを作って、\nみんなでフロアを上がろう。', 'オフィスの仲間から\nコーヒーが届く。'],
  ko: ['당신의 일정.\nMAIA가 승인.', '같은 건 연달아 두지 않기.', '막혔나요?\nMAIA에게 물어보세요.', '승인. 수상할 만큼 완벽.', '생산성 순위표를 올라가세요.', '나만의 인사 기록.', '업적. 경영진이 박수칩니다.', '큰 일정표. 미소는 그대로.', '친구들과 사무실을 만들고\n함께 층을 올라가요.', '사무실 동료가\n커피를 보내요.']
};

async function cerrarAvisos(page) {
  for (let k = 0; k < 4; k++) {
    const b = page.locator('.capa .ahora-no, .capa-modal .ahora-no, .capa .pf-luego, .capa .ok, .capa-modal .ok').first();
    if (await b.count() && await b.isVisible().catch(() => false)) { await b.click().catch(() => {}); await espera(700); } else return;
  }
}
// Llena una parte del tablero con la respuesta correcta (como si estuviera a mitad de partida).
async function jugarParte(page, fraccion) {
  await page.evaluate(fr => {
    const h = window.__human; if (!h) return;
    const p = h.partida(); const n = p.celdas.length; const sol = p.nivel.solucion;
    const libres = [];
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (p.celdas[r][c].estado !== 'dada') libres.push([r, c]);
    let x = 7; const azar = () => (x = (x * 9301 + 49297) % 233280) / 233280;
    libres.sort(() => azar() - 0.5);
    libres.slice(0, Math.floor(libres.length * fr)).forEach(([r, c]) => {
      for (let k = 0; k < 6 && p.celdas[r][c].v !== sol[r][c]; k++) h.toque(r, c);
      if (p.celdas[r][c].v === sol[r][c]) h.confirmar(r, c);
    });
  }, fraccion);
}

// Una zona horaria donde ahora sea de tarde (entre las 13 y las 17).
function zonaDeTarde() {
  const zonas = ['Pacific/Kiritimati', 'Pacific/Auckland', 'Australia/Sydney', 'Asia/Tokyo', 'Asia/Shanghai', 'Asia/Kolkata', 'Asia/Dubai', 'Europe/Moscow', 'Europe/Berlin', 'Europe/London', 'Atlantic/Azores', 'America/Sao_Paulo', 'America/New_York', 'America/Chicago', 'America/Denver', 'America/Los_Angeles', 'Pacific/Honolulu'];
  return zonas.find(z => { const h = +new Intl.DateTimeFormat('en-US', { hour: 'numeric', hourCycle: 'h23', timeZone: z }).format(new Date()); return h >= 13 && h <= 17; }) || 'UTC';
}

const browser = await chromium.launch();
for (const lang of IDIOMAS) {
  const dir = join(SALIDA, 'crudas', lang);
  mkdirSync(dir, { recursive: true });
  const ctx = await browser.newContext({ viewport: { width: 412, height: 945 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, locale: lang, timezoneId: zonaDeTarde(), reducedMotion: 'reduce' });
  // La fecha de los días seguidos se calcula en el navegador (hora de la tarde: sin el logro «Madrugador» encima).
  await ctx.addInitScript(s => {
    sessionStorage.setItem('human.politicaFoto.v1', '1');
    if (sessionStorage.getItem('sembrado')) return;
    sessionStorage.setItem('sembrado', '1');
    const clave = k => { const f = new Date(); f.setDate(f.getDate() - k); return f.getFullYear() + '-' + String(f.getMonth() + 1).padStart(2, '0') + '-' + String(f.getDate()).padStart(2, '0'); };
    Object.entries(s).forEach(([k, v]) => localStorage.setItem(k, v.replace('"DIAS"', JSON.stringify([1, 2, 3, 4, 5, 6].map(clave)))));
  }, semilla(lang));
  const page = await ctx.newPage();
  page.on('pageerror', e => anotar('  ERROR página: ' + e.message));
  const ver = EXPLORAR && lang === IDIOMAS[0];
  const foto = async n => { await espera(400); await page.screenshot({ path: join(dir, n + '.png') }); if (ver) await volcar(page, `${lang}/${n}`); };
  const nav = async k => { await cerrarAvisos(page); await page.locator('.nav-tab').nth(k).click(); await espera(1800); await cerrarAvisos(page); };
  try {
    if (SOLO_OFICINA) throw new Error('saltar');
    await page.goto(BASE, { waitUntil: 'networkidle' }); await espera(2500); await cerrarAvisos(page);
    await foto('1');
    await page.locator('button.cal-dia.actual').click(); await espera(1500); await cerrarAvisos(page);
    await jugarParte(page, 0.45); await espera(1500);
    await foto('2');
    await page.locator('.pista').first().click(); await espera(1500); await cerrarAvisos(page); await foto('3a');
    await page.locator('.pista').first().click(); await espera(1800); await cerrarAvisos(page); await foto('3');
    await page.evaluate(() => window.__human && window.__human.ganar()); await espera(4500); await cerrarAvisos(page); await espera(1200);
    await foto('4');
    await page.goto(BASE, { waitUntil: 'networkidle' }); await espera(2500); await cerrarAvisos(page);
    await nav(1); await foto('5');
    await nav(3); await foto('6');
    await page.locator('.ver-todos').first().click(); await espera(1500); await foto('7');
    await page.goto(BASE + '#demo-intro', { waitUntil: 'networkidle' }); await page.reload({ waitUntil: 'networkidle' }); await espera(3000); await cerrarAvisos(page);
    await jugarParte(page, 0.6); await espera(1500);
    await foto('8');
  } catch (e) { if (e.message !== 'saltar') { anotar(`${lang}: falló (${e.message.split('\n')[0]})`); await foto('error'); } }
  await ctx.close();
  // 9 y 10: la oficina de ejemplo de #demo-oficina (datos locales, sin servidor): el café que te mandó un compañero
  // (lo que ve quien lo recibe al entrar) y la oficina con la meta compartida y quién fichó hoy.
  const ctxO = await browser.newContext({ viewport: { width: 412, height: 945 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, locale: lang, timezoneId: zonaDeTarde(), reducedMotion: 'reduce' });
  await ctxO.addInitScript(l => { sessionStorage.setItem('human.politicaFoto.v1', '1'); localStorage.setItem('human.lang', JSON.stringify(l)); localStorage.setItem('human.ajustes.v1', JSON.stringify({ musica: false, sonidos: false, vibracion: false, avisos: false })); localStorage.setItem('human.perfil.v1', JSON.stringify({ legajo: 3186, nombre: 'Empleado', avatar: 'maia', marco: 'ninguno', pistasGratis: 5, vidasGratis: 5 })); }, lang);
  const po = await ctxO.newPage();
  po.on('pageerror', e => anotar('  ERROR página (oficina): ' + e.message));
  const fotoO = async n => { await espera(400); await po.screenshot({ path: join(dir, n + '.png') }); if (ver) await volcar(po, `${lang}/${n}`); };
  try {
    await po.goto(BASE + '#demo-oficina', { waitUntil: 'networkidle' }); await espera(4500);
    if (ver) await volcar(po, `${lang}/oficina-inicio`);
    // Antes del café puede salir «Guardar progreso»: se cierra con «Ahora no» y el café aparece después.
    for (let k = 0; k < 40 && !(await po.locator('.cafe-recibido').isVisible().catch(() => false)); k++) {
      const no = po.locator('.capa .ahora-no, .capa .pf-luego').first();
      if (await no.count() && await no.isVisible().catch(() => false)) await no.click().catch(() => {});
      await espera(500);
    }
    await po.locator('.cafe-recibido').waitFor({ timeout: 4000 }); await espera(1200);
    await fotoO('10');
    await po.locator('.cafe-recibido .ok').click(); await espera(900); await cerrarAvisos(po);
    await po.locator('.nav-tab').nth(2).click(); await espera(2200); await cerrarAvisos(po);
    // El recorrido de la oficina (1/4) sale la primera vez: se saltea y se vuelve arriba de todo.
    for (let k = 0; k < 10; k++) { const sal = po.locator('.of-tour-saltar'); if (await sal.isVisible().catch(() => false)) { await sal.click().catch(() => {}); await espera(700); break; } await espera(400); }
    await po.evaluate(() => { window.scrollTo(0, 0); document.querySelectorAll('main, .pantalla, .rk-lista, .scroll').forEach(e => { e.scrollTop = 0; }); }); await espera(800);
    if (ver) anotar('  barra meta: ' + await po.evaluate(() => [...document.querySelectorAll('.of-meta, .of-fila-et, .of-barra-meta, .of-barra-meta i')].map(e => { const r = e.getBoundingClientRect(), c = getComputedStyle(e); return `${e.className || e.tagName}=${Math.round(r.width)}x${Math.round(r.height)} disp=${c.display} ai=${c.alignItems} bg=${c.backgroundColor}`; }).join(' | ')));
    await fotoO('9');
    if (ver) { await po.mouse.wheel(0, 600); await espera(800); await fotoO('9b'); }
  } catch (e) { anotar(`${lang} oficina: falló (${e.message.split('\n')[0]})`); await fotoO('error-oficina'); }
  await ctxO.close();
}

// Enmarcado: 440×956 a 3× = 1320×2868.
const marco = await browser.newContext({ viewport: { width: 440, height: 956 }, deviceScaleFactor: 3 });
const pm = await marco.newPage();
for (const lang of IDIOMAS) {
  const dir = join(SALIDA, 'crudas', lang), out = join(SALIDA, 'enmarcadas', lang);
  mkdirSync(out, { recursive: true });
  for (let n = 1; n <= 10; n++) {
    const f = join(dir, n + '.png'); if (!existsSync(f)) continue;
    const azul = n % 2 === 0;
    const img = 'data:image/png;base64,' + readFileSync(f).toString('base64');
    await pm.setContent(`<!doctype html><html><head><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Nunito:wght@900&display=block"><style>
      html,body{margin:0;width:440px;height:956px;overflow:hidden}
      body{background:${azul ? '#1E2140' : '#FFC83D'};background-image:radial-gradient(${azul ? 'rgba(255,255,255,.10)' : 'rgba(30,33,64,.12)'} 1.1px,transparent 1.5px);background-size:22px 22px;background-position:11px 11px;position:relative;font-family:Nunito,'Noto Sans CJK JP','Noto Sans CJK KR',sans-serif}
      h1{position:absolute;left:28px;right:28px;top:0;height:205px;margin:0;display:flex;align-items:center;justify-content:center;text-align:center;font-weight:900;font-size:${/^(ja|ko)$/.test(lang) ? 31 : 34}px;line-height:1.12;letter-spacing:-.4px;word-break:keep-all;line-break:strict;color:${azul ? '#FFC83D' : '#1E2140'}}
      .tel{position:absolute;left:54px;top:214px;width:332px;height:900px;border-radius:46px;background:${azul ? '#F4F4F8' : '#10122A'};padding:6px;box-sizing:border-box;box-shadow:0 22px 50px rgba(0,0,0,${azul ? '.45' : '.22'})}
      .tel img{width:320px;display:block;border-radius:40px 40px 0 0}
    </style></head><body><h1>${TITULOS[lang][n - 1].replace(/\n/g, '<br>')}</h1><div class="tel"><img src="${img}"></div></body></html>`, { waitUntil: 'networkidle' });
    await pm.evaluate(() => document.fonts.ready);
    await pm.screenshot({ path: join(out, `iphone-${n}.jpg`), type: 'jpeg', quality: 92 });
  }
}
await browser.close();
srv.close();
writeFileSync(join(SALIDA, 'registro.txt'), log.join('\n'));
