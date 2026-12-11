// Sube las capturas de iPhone 6,9" (1320×2868) de store/app-store/capturas/<carpeta>/ a App Store Connect, por idioma
// (la carpeta de cada idioma sale de "capturas" en store/app-store/ficha.json). Reemplaza las que hubiera en ese tamaño.
// Uso: node tools/asc-capturas.mjs — variables ASC_KEY_ID, ASC_ISSUER_ID, ASC_KEY_P8 (base64).
import { SignJWT, importPKCS8 } from 'jose';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
const APP_ID = '6843851463', TIPO = 'APP_IPHONE_67';
const { ASC_KEY_ID, ASC_ISSUER_ID, ASC_KEY_P8 } = process.env;
const raw = Buffer.from(ASC_KEY_P8, 'base64').toString('utf8');
const clave = await importPKCS8(raw.includes('BEGIN') ? raw : ASC_KEY_P8, 'ES256');
const jwt = () => new SignJWT({}).setProtectedHeader({ alg: 'ES256', kid: ASC_KEY_ID, typ: 'JWT' }).setIssuer(ASC_ISSUER_ID).setAudience('appstoreconnect-v1').setIssuedAt().setExpirationTime('10m').sign(clave);
let fallas = 0;
async function asc(metodo, ruta, cuerpo) {
  const r = await fetch('https://api.appstoreconnect.apple.com' + ruta, { method: metodo, headers: { Authorization: 'Bearer ' + await jwt(), 'Content-Type': 'application/json' }, body: cuerpo ? JSON.stringify(cuerpo) : undefined });
  const t = await r.text();
  if (!r.ok) { fallas++; console.log(`  ✗ ${metodo} ${ruta.split('?')[0]} → ${r.status} ${t.replace(/\s+/g, ' ').slice(0, 400)}`); return null; }
  return t ? JSON.parse(t) : {};
}
const espera = ms => new Promise(r => setTimeout(r, ms));
const base = new URL('../store/app-store/', import.meta.url);
const ficha = JSON.parse(readFileSync(new URL('ficha.json', base)));
const vers = (await asc('GET', `/v1/apps/${APP_ID}/appStoreVersions?filter[platform]=IOS&filter[appStoreState]=PREPARE_FOR_SUBMISSION,DEVELOPER_REJECTED,REJECTED,METADATA_REJECTED`))?.data || [];
const v = vers[0]; console.log('Versión', v.attributes.versionString);
const locs = (await asc('GET', `/v1/appStoreVersions/${v.id}/appStoreVersionLocalizations?limit=50`))?.data || [];
for (const [loc, conf] of Object.entries(ficha.idiomas)) {
  const dir = new URL(`capturas/${conf.capturas}/`, base);
  const l = locs.find(x => x.attributes.locale === loc);
  if (!l || !existsSync(dir)) { console.log(`${loc}: sin ${l ? 'carpeta de capturas' : 'idioma en la versión'}, salteado`); continue; }
  const archivos = readdirSync(dir).filter(f => /\.(jpe?g|png)$/i.test(f)).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
  const sets = (await asc('GET', `/v1/appStoreVersionLocalizations/${l.id}/appScreenshotSets?include=appScreenshots`))?.data || [];
  let set = sets.find(s => s.attributes.screenshotDisplayType === TIPO);
  if (set) for (const s of set.relationships?.appScreenshots?.data || []) await asc('DELETE', `/v1/appScreenshots/${s.id}`);
  else set = (await asc('POST', '/v1/appScreenshotSets', { data: { type: 'appScreenshotSets', attributes: { screenshotDisplayType: TIPO }, relationships: { appStoreVersionLocalization: { data: { type: 'appStoreVersionLocalizations', id: l.id } } } } }))?.data;
  if (!set) continue;
  for (const f of archivos) {
    const datos = readFileSync(new URL(f, dir));
    const c = (await asc('POST', '/v1/appScreenshots', { data: { type: 'appScreenshots', attributes: { fileName: f, fileSize: datos.length }, relationships: { appScreenshotSet: { data: { type: 'appScreenshotSets', id: set.id } } } } }))?.data;
    if (!c) continue;
    let ok = true;
    for (const op of c.attributes.uploadOperations) {
      const h = Object.fromEntries((op.requestHeaders || []).map(x => [x.name, x.value]));
      const r = await fetch(op.url, { method: op.method, headers: h, body: datos.subarray(op.offset, op.offset + op.length) });
      if (!r.ok) { ok = false; fallas++; console.log(`  ✗ subida ${f}: ${r.status}`); }
    }
    if (ok && await asc('PATCH', `/v1/appScreenshots/${c.id}`, { data: { type: 'appScreenshots', id: c.id, attributes: { uploaded: true, sourceFileChecksum: createHash('md5').update(datos).digest('hex') } } })) console.log(`  ✓ ${loc} ${f}`);
  }
}
await espera(20000);
for (const l of locs) {
  const sets = (await asc('GET', `/v1/appStoreVersionLocalizations/${l.id}/appScreenshotSets?include=appScreenshots`)) || {};
  const est = (sets.included || []).map(s => s.attributes.assetDeliveryState?.state);
  if (est.length) console.log(`${l.attributes.locale}: ${est.length} capturas, estados ${[...new Set(est)].join(', ')}`);
}
console.log(fallas ? `\nTerminó con ${fallas} errores.` : '\nCapturas cargadas.');
if (fallas) process.exitCode = 1;
