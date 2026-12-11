// Carga la ficha del App Store de HUMAIA desde store/app-store/ficha.json: textos por idioma, URLs, categoría,
// clasificación por edad, notas para el revisor y número de versión. No manda nada a revisión.
// Uso: node tools/asc-ficha.mjs [--version 1.0.27] — variables ASC_KEY_ID, ASC_ISSUER_ID, ASC_KEY_P8 (base64).
import { SignJWT, importPKCS8 } from 'jose';
import { readFileSync } from 'node:fs';
const APP_ID = '6843851463';
const { ASC_KEY_ID, ASC_ISSUER_ID, ASC_KEY_P8 } = process.env;
const raw = Buffer.from(ASC_KEY_P8, 'base64').toString('utf8');
const clave = await importPKCS8(raw.includes('BEGIN') ? raw : ASC_KEY_P8, 'ES256');
const jwt = () => new SignJWT({}).setProtectedHeader({ alg: 'ES256', kid: ASC_KEY_ID, typ: 'JWT' }).setIssuer(ASC_ISSUER_ID).setAudience('appstoreconnect-v1').setIssuedAt().setExpirationTime('10m').sign(clave);
let fallas = 0;
async function asc(metodo, ruta, cuerpo) {
  const r = await fetch('https://api.appstoreconnect.apple.com' + ruta, { method: metodo, headers: { Authorization: 'Bearer ' + await jwt(), 'Content-Type': 'application/json' }, body: cuerpo ? JSON.stringify(cuerpo) : undefined });
  const t = await r.text();
  if (!r.ok) { fallas++; console.log(`  ✗ ${metodo} ${ruta.split('?')[0]} → ${r.status} ${t.replace(/\s+/g, ' ').slice(0, 500)}`); return null; }
  return t ? JSON.parse(t) : {};
}
const ficha = JSON.parse(readFileSync(new URL('../store/app-store/ficha.json', import.meta.url)));
const idiomas = Object.fromEntries(Object.entries(ficha.idiomas).map(([k, v]) => [k, v.igual ? ficha.idiomas[v.igual] : v]));
const iVersion = process.argv.indexOf('--version'); const versionNueva = iVersion > 0 ? process.argv[iVersion + 1] : null;

// 1) App info: categoría, edad y nombre/subtítulo/privacidad por idioma
const infos = await asc('GET', `/v1/apps/${APP_ID}/appInfos`);
const info = (infos?.data || []).find(i => i.attributes.state !== 'READY_FOR_DISTRIBUTION') || infos?.data?.[0];
console.log('AppInfo', info?.id, info?.attributes?.state);
if (await asc('PATCH', `/v1/appInfos/${info.id}`, { data: { type: 'appInfos', id: info.id, relationships: {
  primaryCategory: { data: { type: 'appCategories', id: 'GAMES' } },
  primarySubcategoryOne: { data: { type: 'appCategories', id: 'GAMES_PUZZLE' } } } } })) console.log('  ✓ categoría Juegos › Puzzle');

const ar = await asc('GET', `/v1/appInfos/${info.id}/ageRatingDeclaration`);
const NINGUNO = 'NONE';
const edad = {
  alcoholTobaccoOrDrugUseOrReferences: NINGUNO, contests: NINGUNO, gamblingSimulated: NINGUNO, gunsOrOtherWeapons: NINGUNO,
  medicalOrTreatmentInformation: NINGUNO, profanityOrCrudeHumor: NINGUNO, sexualContentGraphicAndNudity: NINGUNO,
  sexualContentOrNudity: NINGUNO, horrorOrFearThemes: NINGUNO, matureOrSuggestiveThemes: NINGUNO,
  violenceCartoonOrFantasy: NINGUNO, violenceRealistic: NINGUNO, violenceRealisticProlongedGraphicOrSadistic: NINGUNO,
  gambling: false, unrestrictedWebAccess: false, lootBox: false, healthOrWellnessTopics: false, messagingAndChat: false,
  parentalControls: false, ageAssurance: false, userGeneratedContent: true, advertising: true, socialMedia: false
};
if (ar?.data) {
  const ok = await asc('PATCH', `/v1/ageRatingDeclarations/${ar.data.id}`, { data: { type: 'ageRatingDeclarations', id: ar.data.id, attributes: edad } });
  if (ok) console.log('  ✓ edad', JSON.stringify(ok.data?.attributes));
}

const locInfo = (await asc('GET', `/v1/appInfos/${info.id}/appInfoLocalizations?limit=50`))?.data || [];
for (const [loc, v] of Object.entries(idiomas)) {
  const attrs = { name: ficha.comun.name, subtitle: v.subtitle, privacyPolicyUrl: ficha.comun.privacyPolicyUrl };
  const ya = locInfo.find(l => l.attributes.locale === loc);
  const r = ya ? await asc('PATCH', `/v1/appInfoLocalizations/${ya.id}`, { data: { type: 'appInfoLocalizations', id: ya.id, attributes: attrs } })
    : await asc('POST', '/v1/appInfoLocalizations', { data: { type: 'appInfoLocalizations', attributes: { locale: loc, ...attrs }, relationships: { appInfo: { data: { type: 'appInfos', id: info.id } } } } });
  if (r) console.log(`  ✓ nombre y subtítulo ${loc}`);
}

// 2) Versión: número, textos por idioma, notas para el revisor
const vers = (await asc('GET', `/v1/apps/${APP_ID}/appStoreVersions?filter[platform]=IOS&filter[appStoreState]=PREPARE_FOR_SUBMISSION,DEVELOPER_REJECTED,REJECTED,METADATA_REJECTED`))?.data || [];
const v = vers[0]; console.log('Versión', v?.attributes?.versionString, v?.id);
if (versionNueva && v.attributes.versionString !== versionNueva &&
  await asc('PATCH', `/v1/appStoreVersions/${v.id}`, { data: { type: 'appStoreVersions', id: v.id, attributes: { versionString: versionNueva } } })) console.log(`  ✓ versión ${versionNueva}`);

const locVer = (await asc('GET', `/v1/appStoreVersions/${v.id}/appStoreVersionLocalizations?limit=50`))?.data || [];
for (const [loc, t] of Object.entries(idiomas)) {
  const attrs = { description: t.description, keywords: t.keywords, promotionalText: t.promotionalText, supportUrl: ficha.comun.supportUrl, marketingUrl: ficha.comun.marketingUrl };
  const ya = locVer.find(l => l.attributes.locale === loc);
  const r = ya ? await asc('PATCH', `/v1/appStoreVersionLocalizations/${ya.id}`, { data: { type: 'appStoreVersionLocalizations', id: ya.id, attributes: attrs } })
    : await asc('POST', '/v1/appStoreVersionLocalizations', { data: { type: 'appStoreVersionLocalizations', attributes: { locale: loc, ...attrs }, relationships: { appStoreVersion: { data: { type: 'appStoreVersions', id: v.id } } } } });
  if (r) console.log(`  ✓ textos ${loc}`);
}

const notas = readFileSync(new URL('../store/app-store/notas-revisor.txt', import.meta.url), 'utf8').trim();
const rd = await asc('GET', `/v1/appStoreVersions/${v.id}/appStoreReviewDetail`);
const attrsRd = { demoAccountRequired: false, notes: notas };
const r = rd?.data ? await asc('PATCH', `/v1/appStoreReviewDetails/${rd.data.id}`, { data: { type: 'appStoreReviewDetails', id: rd.data.id, attributes: attrsRd } })
  : await asc('POST', '/v1/appStoreReviewDetails', { data: { type: 'appStoreReviewDetails', attributes: attrsRd, relationships: { appStoreVersion: { data: { type: 'appStoreVersions', id: v.id } } } } });
if (r) console.log('  ✓ notas para el revisor (sin cuenta de demo)');

console.log(fallas ? `\nTerminó con ${fallas} errores.` : '\nTodo cargado.');
if (fallas) process.exitCode = 1;
