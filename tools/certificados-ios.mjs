// Certificados de desarrollo que crea la firma automática en cada compilación de GitHub Actions.
// Cada runner es nuevo: Xcode crea un "Apple Development" por compilación y Apple pone un tope; al llegar,
// la compilación falla ("Your account has reached the maximum number of certificates").
// Uso: node tools/certificados-ios.mjs listar
//      node tools/certificados-ios.mjs revocar-recientes   → revoca los de desarrollo creados en la última hora (los de esta compilación)
//      node tools/certificados-ios.mjs revocar-todos       → revoca TODOS los de desarrollo (no toca los de distribución)
// Variables: ASC_KEY_ID, ASC_ISSUER_ID, ASC_KEY_P8 (base64). Los certificados de distribución no se tocan nunca.
import { SignJWT, importPKCS8 } from 'jose';
const { ASC_KEY_ID, ASC_ISSUER_ID, ASC_KEY_P8 } = process.env;
const pem = Buffer.from(ASC_KEY_P8, 'base64').toString('utf8');
const clave = await importPKCS8(pem.includes('BEGIN') ? pem : ASC_KEY_P8, 'ES256');
const jwt = () => new SignJWT({}).setProtectedHeader({ alg: 'ES256', kid: ASC_KEY_ID, typ: 'JWT' }).setIssuer(ASC_ISSUER_ID).setAudience('appstoreconnect-v1').setIssuedAt().setExpirationTime('10m').sign(clave);
const asc = async (ruta, method = 'GET') => {
  const r = await fetch('https://api.appstoreconnect.apple.com/v1' + ruta, { method, headers: { Authorization: 'Bearer ' + await jwt() } });
  if (!r.ok) throw new Error(`${method} ${ruta} → ${r.status} ${(await r.text()).slice(0, 300)}`);
  return r.status === 204 ? null : r.json();
};
const DESARROLLO = new Set(['DEVELOPMENT', 'IOS_DEVELOPMENT']);
const modo = process.argv[2] || 'listar';
const todos = (await asc('/certificates?limit=200')).data;
for (const c of todos) console.log(`${c.attributes.certificateType.padEnd(16)} ${c.attributes.name}  vence ${c.attributes.expirationDate?.slice(0, 10)}  id ${c.id}`);
if (modo === 'listar') process.exit(0);
const hace1h = Date.now() - 3600e3;
// La API no da la fecha de creación: vence a 1 año exacto, así que "creado hace < 1 h" = vence en > 1 año - 1 h.
const reciente = c => new Date(c.attributes.expirationDate).getTime() - 365 * 864e5 > hace1h;
const aRevocar = todos.filter(c => DESARROLLO.has(c.attributes.certificateType) && (modo === 'revocar-todos' || reciente(c)));
for (const c of aRevocar) { await asc(`/certificates/${c.id}`, 'DELETE'); console.log('revocado:', c.attributes.name, c.id); }
console.log(`${aRevocar.length} certificado(s) de desarrollo revocado(s)`);
