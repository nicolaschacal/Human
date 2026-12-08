// Solo lectura: estado de las últimas compilaciones de TestFlight (procesamiento y revisión beta) y del enlace público
// de los grupos externos. Uso: node tools/testflight-estado.mjs   — variables ASC_KEY_ID, ASC_ISSUER_ID, ASC_KEY_P8 (base64).
import { SignJWT, importPKCS8 } from 'jose';
const APP_ID = '6843851463';
const { ASC_KEY_ID, ASC_ISSUER_ID, ASC_KEY_P8 } = process.env;
const pem = Buffer.from(ASC_KEY_P8, 'base64').toString('utf8');
const clave = await importPKCS8(pem.includes('BEGIN') ? pem : ASC_KEY_P8, 'ES256');
const jwt = () => new SignJWT({}).setProtectedHeader({ alg: 'ES256', kid: ASC_KEY_ID, typ: 'JWT' }).setIssuer(ASC_ISSUER_ID).setAudience('appstoreconnect-v1').setIssuedAt().setExpirationTime('10m').sign(clave);
const asc = async ruta => { const r = await fetch('https://api.appstoreconnect.apple.com/v1' + ruta, { headers: { Authorization: 'Bearer ' + await jwt() } }); if (!r.ok) throw new Error(`${ruta} → ${r.status} ${(await r.text()).slice(0, 300)}`); return r.json(); };
const b = await asc(`/builds?filter[app]=${APP_ID}&sort=-uploadedDate&limit=6&include=preReleaseVersion,betaAppReviewSubmission,buildBetaDetail`);
const inc = id => (b.included || []).find(x => x.id === id);
for (const x of b.data) {
  const v = inc(x.relationships.preReleaseVersion.data?.id)?.attributes.version;
  const rev = x.relationships.betaAppReviewSubmission.data ? inc(x.relationships.betaAppReviewSubmission.data.id)?.attributes.betaReviewState : 'sin enviar';
  const det = inc(x.relationships.buildBetaDetail.data?.id)?.attributes;
  console.log(`${v} (${x.attributes.version}) procesamiento=${x.attributes.processingState} revisión=${rev} externo=${det?.externalBuildState} interno=${det?.internalBuildState}`);
}
const g = await asc(`/betaGroups?filter[app]=${APP_ID}`);
for (const x of g.data) { const a = x.attributes; console.log(`grupo ${a.name}: interno=${a.isInternalGroup} enlace=${a.publicLinkEnabled ? a.publicLink : 'no'} límite=${a.publicLinkLimitEnabled ? a.publicLinkLimit : 'sin límite'}`); }
