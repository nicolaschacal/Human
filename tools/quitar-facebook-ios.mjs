// Saca el SDK de Facebook del build de iOS: @capgo/capacitor-social-login lo declara en su Package.swift,
// pero no usamos Facebook. El código del plugin ya tiene stubs con #if canImport(FBSDKLoginKit),
// así que alcanza con quitar la dependencia. Se corre después de `npm ci` y antes de `cap sync ios`.
import { readFileSync, writeFileSync } from 'node:fs';

const ruta = 'node_modules/@capgo/capacitor-social-login/Package.swift';
const antes = readFileSync(ruta, 'utf8');
const despues = antes
  .split('\n')
  .filter((l) => !/facebook-ios-sdk|FBSDKCoreKit and FBSDKLoginKit/.test(l))
  .join('\n');

if (/facebook/i.test(despues)) {
  console.error('quitar-facebook-ios: quedó una referencia a Facebook en ' + ruta);
  process.exit(1);
}
writeFileSync(ruta, despues);
console.log(antes === despues ? 'quitar-facebook-ios: no había Facebook' : 'quitar-facebook-ios: Facebook quitado de ' + ruta);
