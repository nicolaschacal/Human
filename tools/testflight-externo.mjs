// Manda una compilación de TestFlight al grupo externo (por defecto "Friends") y la envía a la revisión beta de Apple.
// Uso (GitHub Actions, workflow testflight-externo.yml): node tools/testflight-externo.mjs <versión> <compilación> [grupo]
// Variables: ASC_KEY_ID, ASC_ISSUER_ID, ASC_KEY_P8 (el .p8 en base64), WHATS_NEW (texto "Qué probar", en inglés).
// Espera hasta 40 min a que Apple termine de procesar la compilación. Imprime el enlace público del grupo.
import { SignJWT, importPKCS8 } from 'jose';

const [version, numero, grupo = 'Friends'] = process.argv.slice(2);
const APP_ID = '6843851463';
const { ASC_KEY_ID, ASC_ISSUER_ID, ASC_KEY_P8, WHATS_NEW } = process.env;
const API = 'https://api.appstoreconnect.apple.com/v1';

const pem = Buffer.from(ASC_KEY_P8, 'base64').toString('utf8');
const clave = await importPKCS8(pem.includes('BEGIN') ? pem : ASC_KEY_P8, 'ES256');
const jwt = () => new SignJWT({}).setProtectedHeader({ alg: 'ES256', kid: ASC_KEY_ID, typ: 'JWT' })
  .setIssuer(ASC_ISSUER_ID).setAudience('appstoreconnect-v1').setIssuedAt().setExpirationTime('15m').sign(clave);

async function asc(ruta, { method = 'GET', body } = {}) {
  const r = await fetch(API + ruta, { method, headers: { Authorization: 'Bearer ' + await jwt(), 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const txt = await r.text();
  if (!r.ok) throw new Error(`${method} ${ruta} → ${r.status} ${txt.slice(0, 600)}`);
  return txt ? JSON.parse(txt) : null;
}
const espera = ms => new Promise(r => setTimeout(r, ms));

// 1) la compilación, ya procesada
let build;
for (let i = 0; i < 80; i++) {
  const d = await asc(`/builds?filter[app]=${APP_ID}&filter[version]=${numero}&filter[preReleaseVersion.version]=${version}&limit=1`);
  build = d.data[0];
  const estado = build && build.attributes.processingState;
  console.log(`compilación ${version} (${numero}): ${estado || 'todavía no aparece'}`);
  if (estado === 'VALID') break;
  if (estado === 'INVALID' || estado === 'FAILED') {
    console.log(JSON.stringify(build.attributes, null, 1));
    for (const rel of ['buildBetaDetail', 'betaAppReviewSubmission', 'diagnosticSignatures']) {
      try { console.log(rel, JSON.stringify((await asc(`/builds/${build.id}/${rel}`)).data, null, 1)); } catch (e) { console.log(rel, e.message.slice(0, 300)); }
    }
    throw new Error('Apple marcó la compilación como inválida');
  }
  await espera(30000);
}
if (!build || build.attributes.processingState !== 'VALID') throw new Error('La compilación no terminó de procesarse a tiempo');

// 2) "Qué probar" (en-US)
if (WHATS_NEW) {
  const locs = await asc(`/builds/${build.id}/betaBuildLocalizations`);
  const en = locs.data.find(l => l.attributes.locale === 'en-US');
  if (en) await asc(`/betaBuildLocalizations/${en.id}`, { method: 'PATCH', body: { data: { type: 'betaBuildLocalizations', id: en.id, attributes: { whatsNew: WHATS_NEW } } } });
  else await asc('/betaBuildLocalizations', { method: 'POST', body: { data: { type: 'betaBuildLocalizations', attributes: { locale: 'en-US', whatsNew: WHATS_NEW }, relationships: { build: { data: { type: 'builds', id: build.id } } } } } });
  console.log('Qué probar: listo');
}

// 3) al grupo externo
const grupos = await asc(`/betaGroups?filter[app]=${APP_ID}&filter[name]=${encodeURIComponent(grupo)}`);
const g = grupos.data[0];
if (!g) throw new Error(`No existe el grupo ${grupo}`);
await asc(`/betaGroups/${g.id}/relationships/builds`, { method: 'POST', body: { data: [{ type: 'builds', id: build.id }] } });
console.log(`agregada al grupo ${grupo}`);

// 4) revisión beta de Apple (solo grupos externos; si ya estaba enviada, Apple responde 409 y seguimos)
if (g.attributes.isInternalGroup) { console.log('grupo interno: no necesita revisión'); process.exit(0); }
try {
  await asc('/betaAppReviewSubmissions', { method: 'POST', body: { data: { type: 'betaAppReviewSubmissions', relationships: { build: { data: { type: 'builds', id: build.id } } } } } });
  console.log('enviada a la revisión beta');
} catch (e) { if (/409/.test(e.message)) console.log('ya estaba enviada o aprobada: ' + e.message.slice(0, 200)); else throw e; }

const a = g.attributes;
console.log(`enlace público: ${a.publicLinkEnabled ? a.publicLink : '(el grupo no tiene enlace público activo)'}`);
