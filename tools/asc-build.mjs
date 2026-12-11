// Asocia a la versión en preparación del App Store el último build VALID de esa versión (o el número de --build, esperando a que Apple lo procese).
//   node tools/asc-build.mjs [--build 32] — variables ASC_KEY_ID, ASC_ISSUER_ID, ASC_KEY_P8 (base64). No manda nada a revisión.
import { SignJWT, importPKCS8 } from 'jose';
const APP_ID = '6843851463';
const { ASC_KEY_ID, ASC_ISSUER_ID, ASC_KEY_P8 } = process.env;
const raw = Buffer.from(ASC_KEY_P8, 'base64').toString('utf8');
const clave = await importPKCS8(raw.includes('BEGIN') ? raw : ASC_KEY_P8, 'ES256');
const jwt = () => new SignJWT({}).setProtectedHeader({ alg: 'ES256', kid: ASC_KEY_ID, typ: 'JWT' }).setIssuer(ASC_ISSUER_ID).setAudience('appstoreconnect-v1').setIssuedAt().setExpirationTime('10m').sign(clave);
async function asc(metodo, ruta, cuerpo) {
  const r = await fetch('https://api.appstoreconnect.apple.com' + ruta, { method: metodo, headers: { Authorization: 'Bearer ' + await jwt(), 'Content-Type': 'application/json' }, body: cuerpo ? JSON.stringify(cuerpo) : undefined });
  const t = await r.text();
  if (!r.ok) throw new Error(`${metodo} ${ruta.split('?')[0]} → ${r.status} ${t.replace(/\s+/g, ' ').slice(0, 400)}`);
  return t ? JSON.parse(t) : {};
}
const i = process.argv.indexOf('--build'), numero = i > 0 ? process.argv[i + 1] : null;
const v = (await asc('GET', `/v1/apps/${APP_ID}/appStoreVersions?filter[platform]=IOS&filter[appStoreState]=PREPARE_FOR_SUBMISSION,DEVELOPER_REJECTED,REJECTED,METADATA_REJECTED`)).data[0];
const ver = v.attributes.versionString;
// Con --build N espera hasta 30 minutos a que Apple termine de procesar ese build.
let builds = [];
for (let intento = 0; intento < (numero ? 60 : 1); intento++) {
  builds = (await asc('GET', `/v1/builds?filter[app]=${APP_ID}&filter[preReleaseVersion.version]=${ver}&filter[processingState]=VALID${numero ? `&filter[version]=${numero}` : ''}&sort=-uploadedDate&limit=1`)).data;
  if (builds.length || !numero) break;
  console.log(`Build ${numero} todavía procesándose…`);
  await new Promise(r => setTimeout(r, 30000));
}
if (!builds.length) { console.log(`No hay build VALID de ${ver}${numero ? ' número ' + numero : ''}.`); process.exit(1); }
const b = builds[0];
console.log(`Versión ${ver} ← build ${b.attributes.version} (subido ${b.attributes.uploadedDate}, cifrado no exento: ${b.attributes.usesNonExemptEncryption})`);
await asc('PATCH', `/v1/appStoreVersions/${v.id}/relationships/build`, { data: { type: 'builds', id: b.id } });
console.log('Build asociado.');
