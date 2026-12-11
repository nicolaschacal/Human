// Disponibilidad del App Store: todos los países menos los de --excluir (por defecto China continental, CHN).
//   node tools/asc-paises.mjs [--excluir CHN,XXX] — variables ASC_KEY_ID, ASC_ISSUER_ID, ASC_KEY_P8 (base64). No manda nada a revisión.
import { SignJWT, importPKCS8 } from 'jose';
const APP_ID = '6843851463';
const { ASC_KEY_ID, ASC_ISSUER_ID, ASC_KEY_P8 } = process.env;
const raw = Buffer.from(ASC_KEY_P8, 'base64').toString('utf8');
const clave = await importPKCS8(raw.includes('BEGIN') ? raw : ASC_KEY_P8, 'ES256');
const jwt = () => new SignJWT({}).setProtectedHeader({ alg: 'ES256', kid: ASC_KEY_ID, typ: 'JWT' }).setIssuer(ASC_ISSUER_ID).setAudience('appstoreconnect-v1').setIssuedAt().setExpirationTime('10m').sign(clave);
async function asc(metodo, ruta, cuerpo) {
  const r = await fetch('https://api.appstoreconnect.apple.com' + ruta, { method: metodo, headers: { Authorization: 'Bearer ' + await jwt(), 'Content-Type': 'application/json' }, body: cuerpo ? JSON.stringify(cuerpo) : undefined });
  const t = await r.text();
  if (!r.ok) throw new Error(`${metodo} ${ruta.split('?')[0]} → ${r.status} ${t.replace(/\s+/g, ' ').slice(0, 600)}`);
  return t ? JSON.parse(t) : {};
}
const i = process.argv.indexOf('--excluir');
const excluir = new Set((i > 0 ? process.argv[i + 1] : 'CHN').split(',').map(s => s.trim().toUpperCase()));
const territorios = (await asc('GET', '/v1/territories?limit=200')).data.map(t => t.id);
const si = territorios.filter(t => !excluir.has(t));
console.log(`Territorios: ${territorios.length}; disponibles: ${si.length}; excluidos: ${[...excluir].join(', ')}`);
const incluidos = territorios.map(t => ({ type: 'territoryAvailabilities', id: `\${ta-${t}}`, attributes: { available: !excluir.has(t) }, relationships: { territory: { data: { type: 'territories', id: t } } } }));
const r = await asc('POST', '/v2/appAvailabilities', {
  data: { type: 'appAvailabilities', attributes: { availableInNewTerritories: true },
    relationships: { app: { data: { type: 'apps', id: APP_ID } }, territoryAvailabilities: { data: incluidos.map(x => ({ type: x.type, id: x.id })) } } },
  included: incluidos
});
console.log('Disponibilidad cargada:', r.data?.id);
const v = await asc('GET', `/v2/appAvailabilities/${r.data.id}/territoryAvailabilities?limit=200&include=territory`);
const disp = (v.data || []).filter(x => x.attributes.available).length;
console.log(`Verificación: ${disp} territorios disponibles de ${(v.data || []).length}.`);
