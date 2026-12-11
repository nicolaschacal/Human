// Solo lectura: estado de la ficha del App Store de HUMAIA (versión, textos, capturas, edad, notas para el revisor,
// builds, disponibilidad). No cambia nada. Uso: node tools/asc-auditoria.mjs — variables ASC_KEY_ID, ASC_ISSUER_ID, ASC_KEY_P8.
import { SignJWT, importPKCS8 } from 'jose';
const APP_ID = '6843851463';
const { ASC_KEY_ID, ASC_ISSUER_ID, ASC_KEY_P8 } = process.env;
const raw = Buffer.from(ASC_KEY_P8, 'base64').toString('utf8');
const clave = await importPKCS8(raw.includes('BEGIN') ? raw : ASC_KEY_P8, 'ES256');
const jwt = () => new SignJWT({}).setProtectedHeader({ alg: 'ES256', kid: ASC_KEY_ID, typ: 'JWT' }).setIssuer(ASC_ISSUER_ID).setAudience('appstoreconnect-v1').setIssuedAt().setExpirationTime('10m').sign(clave);
async function asc(ruta) {
  const r = await fetch('https://api.appstoreconnect.apple.com' + ruta, { headers: { Authorization: 'Bearer ' + await jwt() } });
  const t = await r.text();
  if (!r.ok) return { error: `${r.status} ${t.slice(0, 300)}` };
  return JSON.parse(t);
}
const out = (titulo, x) => console.log(`\n### ${titulo}\n` + JSON.stringify(x, null, 1));
const corto = s => (typeof s === 'string' && s.length > 120 ? s.slice(0, 120) + `… (${s.length} car.)` : s);
const limpiar = a => Object.fromEntries(Object.entries(a || {}).map(([k, v]) => [k, corto(v)]));

const app = await asc(`/v1/apps/${APP_ID}`); out('App', app.error || limpiar(app.data?.attributes));
const infos = await asc(`/v1/apps/${APP_ID}/appInfos`); if (infos.error) out('AppInfos', infos.error);
for (const i of infos.data || []) {
  out(`AppInfo ${i.id}`, limpiar(i.attributes));
  const cat = await asc(`/v1/appInfos/${i.id}/primaryCategory`); out('Categoría', cat.error || cat.data?.id);
  const ar = await asc(`/v1/appInfos/${i.id}/ageRatingDeclaration`); out('Edad', ar.error || ar.data?.attributes);
  const loc = await asc(`/v1/appInfos/${i.id}/appInfoLocalizations`); out('Nombre/subtítulo/privacidad', loc.error || (loc.data || []).map(l => limpiar(l.attributes)));
}
const vers = await asc(`/v1/apps/${APP_ID}/appStoreVersions?filter[platform]=IOS&limit=5`); if (vers.error) out('Versiones', vers.error);
for (const v of vers.data || []) {
  out(`Versión ${v.attributes.versionString}`, limpiar(v.attributes));
  const b = await asc(`/v1/appStoreVersions/${v.id}/build`); out('Build asignado', b.error || b.data?.attributes?.version || 'ninguno');
  const rd = await asc(`/v1/appStoreVersions/${v.id}/appStoreReviewDetail`); out('Notas para el revisor', rd.error || limpiar(rd.data?.attributes));
  const ls = await asc(`/v1/appStoreVersions/${v.id}/appStoreVersionLocalizations`);
  for (const l of ls.data || []) {
    out(`Textos ${l.attributes.locale}`, limpiar(l.attributes));
    const sets = await asc(`/v1/appStoreVersionLocalizations/${l.id}/appScreenshotSets?include=appScreenshots`);
    out(`Capturas ${l.attributes.locale}`, sets.error || (sets.data || []).map(s => ({ tipo: s.attributes.screenshotDisplayType, cantidad: s.relationships?.appScreenshots?.data?.length })));
  }
}
const bs = await asc(`/v1/builds?filter[app]=${APP_ID}&sort=-uploadedDate&limit=6&include=preReleaseVersion`);
out('Últimos builds', bs.error || (bs.data || []).map(x => ({ build: x.attributes.version, version: (bs.included || []).find(p => p.id === x.relationships?.preReleaseVersion?.data?.id)?.attributes?.version, subido: x.attributes.uploadedDate, estado: x.attributes.processingState, minOS: x.attributes.minOsVersion })));
const rs = await asc(`/v1/reviewSubmissions?filter[app]=${APP_ID}&limit=5`); out('Envíos a revisión', rs.error || (rs.data || []).map(x => limpiar(x.attributes)));
const pr = await asc(`/v1/apps/${APP_ID}/appPriceSchedule`); out('Precio', pr.error ? pr.error : 'cargado');
const av = await asc(`/v1/apps/${APP_ID}/appAvailabilityV2`); out('Disponibilidad', av.error ? av.error : limpiar(av.data?.attributes));
const g = await asc(`/v1/betaGroups?filter[app]=${APP_ID}`); out('Grupos TestFlight', g.error || (g.data || []).map(x => ({ nombre: x.attributes.name, interno: x.attributes.isInternalGroup })));
for (const x of g.data || []) {
  const gb = await asc(`/v1/betaGroups/${x.id}/builds?limit=10`);
  out(`Grupo ${x.attributes.name}`, limpiar(x.attributes));
  out(`Builds en ${x.attributes.name}`, gb.error || (gb.data || []).map(b => ({ build: b.attributes.version, subido: b.attributes.uploadedDate })));
  const ts = await asc(`/v1/betaGroups/${x.id}/betaTesters?limit=20`);
  out(`Testers en ${x.attributes.name}`, ts.error || (ts.data || []).length);
}
for (const b of bs.data || []) {
  const d = await asc(`/v1/builds/${b.id}/buildBetaDetail`);
  out(`Build ${b.attributes.version}: estado en TestFlight`, d.error || { interno: d.data?.attributes?.internalBuildState, externo: d.data?.attributes?.externalBuildState });
}
for (const b of (bs.data || []).slice(0, 2)) {
  const it = await asc(`/v1/builds/${b.id}/individualTesters?limit=20`);
  out(`Build ${b.attributes.version}: testers individuales`, it.error || (it.data || []).length);
}
