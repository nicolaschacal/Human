# Publicar HUMAIA Inc. en el App Store (iOS)

App: `com.nicolaschacal.humaia`, nombre «HUMAIA Inc.», solo iPhone y solo vertical. El `.ipa` lo arma y lo sube a
TestFlight GitHub Actions en una Mac de GitHub: no necesitás una Mac ni Xcode.

Qué hay en el repo:
- `ios/` — proyecto de Xcode (Capacitor 7, dependencias con Swift Package Manager, sin CocoaPods).
- `ios/App/App/Info.plist` — ID de AdMob, lista de SKAdNetwork de Google, texto del permiso de seguimiento (ATT),
  `ITSAppUsesNonExemptEncryption = NO`, solo vertical. Traducciones del texto de ATT en `ios/App/App/*.lproj/InfoPlist.strings`.
- `ios/App/App/App.entitlements` — Associated Domains (`applinks:humaia.chaccal.com` y `applinks:abrir.humaia.chaccal.com`)
  , Sign in with Apple y notificaciones push (`aps-environment: production`). Push se usa solo para el aviso de café de
  un compañero de oficina (api/_lib/push.js, clave APNs «HUMAIA Push» en Vercel); de noche llega en silencio
  (interruption-level passive). Los recordatorios de MAIA son locales. Nunca se usan para publicidad (regla 4.5.4).
- `ios/App/App/PrivacyInfo.xcprivacy` — manifiesto de privacidad (ver la sección 6).
- `.github/workflows/ios-release.yml` — compila, firma, sube a TestFlight y deja el `.ipa` como artefacto.
- Ícono y splash: `npm run assets` (corre `tools/iconos-android.py` y `tools/iconos-ios.py`).

## 1. Una sola vez: cuenta y secrets

Necesitás estar en el **Apple Developer Program** (USD 99/año) con la cuenta de «chaccal games».

### Secrets (GitHub → Settings → Secrets and variables → Actions)

| Secret | Dónde lo sacás |
|---|---|
| `APPLE_TEAM_ID` | developer.apple.com → **Account → Membership details → Team ID** (10 caracteres, ej. `AB12CD34EF`) |
| `ASC_KEY_ID` | App Store Connect → **Users and Access → Integrations → App Store Connect API → Team Keys**. Generá una clave con rol **Admin** (hace falta para que Xcode cree solo los certificados y perfiles). El *Key ID* aparece en la tabla |
| `ASC_ISSUER_ID` | En esa misma pantalla, arriba de la tabla: **Issuer ID** (un UUID) |
| `ASC_KEY_P8` | El archivo `AuthKey_XXXXXXXXXX.p8` que bajás al crear la clave, **en base64**. En Windows (PowerShell): `[Convert]::ToBase64String([IO.File]::ReadAllBytes("AuthKey_XXXXXXXXXX.p8")) \| Set-Clipboard` y lo pegás. (También acepta el contenido del `.p8` pegado tal cual) |

El `.p8` se baja **una sola vez**: guardalo fuera del repo. Si lo perdés, revocás la clave y creás otra.

### Registrar el App ID y crear la app

1. developer.apple.com → **Certificates, Identifiers & Profiles → Identifiers → +** → *App IDs* → *App*.
   Bundle ID explícito `com.nicolaschacal.humaia`, descripción «HUMAIA Inc.». Tildá **Associated Domains** y
   **Sign In with Apple** (*Enable as a primary App ID*). (Si te olvidás, la firma automática del workflow los activa igual.)
2. App Store Connect → **Apps → + → New App**: plataforma iOS, nombre «HUMAIA Inc.», idioma principal Español
   (o el que uses de base), bundle ID `com.nicolaschacal.humaia`, SKU `humaia`, acceso completo.
   Sin este registro la subida a TestFlight falla.

## 2. Generar una versión (TestFlight)

1. GitHub → **Actions → iOS release (TestFlight) → Run workflow**.
2. Elegí la rama (`ios-plataforma` hasta que se fusione, después `main`) y poné **version_name** (ej. `1.0.0`).
   El número de build sale del número de ejecución, así que siempre sube solo.
3. Tarda unos 15-25 min (la primera vez más, porque baja los paquetes de Swift). Al final:
   - El build aparece en App Store Connect → tu app → **TestFlight** (Apple lo procesa unos 10-30 min más).
   - El `.ipa` queda como artefacto `humaia-ios-<version>-<run>` por si querés subirlo a mano con Transporter.
4. La primera vez, en TestFlight te pide responder **Export Compliance**: no te lo pregunta porque el Info.plist ya
   declara `ITSAppUsesNonExemptEncryption = NO` (el juego solo usa HTTPS, que está exento).

Para probar: TestFlight → **Internal Testing** → creá un grupo, sumate con tu Apple ID e instalá la app TestFlight en el iPhone.
Para testers externos (hasta 10.000, con link público) Apple hace una revisión corta del primer build.

## 3. Antes de mandar a revisión (cosas que faltan configurar)

### Universal Links (enlaces `/r/N` de «Mi oficina»)
El entitlement ya incluye `applinks:humaia.chaccal.com` y `applinks:abrir.humaia.chaccal.com`. Falta que **los dos
dominios** sirvan este archivo en `https://<dominio>/.well-known/apple-app-site-association` (sin extensión,
`Content-Type: application/json`, sin redirecciones), reemplazando `TEAMID` por tu Team ID:

```json
{
  "applinks": {
    "details": [
      { "appIDs": ["TEAMID.com.nicolaschacal.humaia"], "components": [{ "/": "/r/*" }] }
    ]
  }
}
```

En el sitio va junto a `assetlinks.json` (`landing/.well-known/`). En la app no hay que tocar nada: el `AppDelegate`
reenvía el enlace a Capacitor y `escucharEnlacesReferido` (src/js/oficina.js) lo recibe como `appUrlOpen`.
Sin la app instalada, `/r/N` en iPhone muestra `r.html`: «Descargar en App Store» copia el enlace al portapapeles y
la app lo lee en el primer arranque (iOS no tiene «Install Referrer»; detalle en `docs/ENLACES-IOS.md`).

### AdMob para iOS
1. AdMob → **Apps → Agregar app → iOS**, «HUMAIA Inc.» (vinculala al App Store cuando esté publicada).
2. Creá una unidad **Recompensado** y una **Intersticial**.
3. Reemplazá los IDs de prueba (buscá `TODO`):
   - `src/js/anuncios.js` → `ADMOB.ios.app`, `ADMOB.ios.rewarded`, `ADMOB.ios.interstitial`, y `testing: false` al publicar.
   - `ios/App/App/Info.plist` → `GADApplicationIdentifier` (el mismo `ca-app-pub-…~…` que `ADMOB.ios.app`).
4. La lista `SKAdNetworkItems` del Info.plist es la recomendada por Google (50 redes, actualizada en enero de 2026).
   Si Google la actualiza, copiá la nueva de developers.google.com/admob/ios/3p-skadnetworks.
5. En AdMob → Privacidad y mensajería ya tenés el mensaje GDPR; podés sumar el **mensaje explicativo de IDFA**
   (se muestra antes del cartel de ATT). La app pide ATT después del consentimiento.

### Inicio de sesión (Apple / Google)
- Regla 4.8 de Apple: si la app ofrece iniciar sesión con Google, **tiene que ofrecer también Sign in with Apple**.
  El entitlement ya está; falta habilitarlo en `src/js/cuenta.js` (hoy `disponible('apple')` devuelve `false`) y
  que `/api/v1/cuenta/vincular` valide tokens de Apple. Si no llega a estar, ocultá Google en iOS para la primera versión.
- Google en iOS necesita un **cliente OAuth de tipo iOS** (Google Cloud → Credentials, bundle `com.nicolaschacal.humaia`),
  pasar `iOSClientId` (e `iOSServerClientId` = el web client id) al `initialize` de `cuenta.js`, y agregar en el
  Info.plist un `CFBundleURLTypes` con el *reversed client ID* (`com.googleusercontent.apps.…`).

## 4. Ficha del App Store

- **Categoría**: Juegos → Puzzle (secundaria: Juegos → Palabras o Estrategia).
- **Precio**: gratis. Sin compras dentro de la app.
- **URL de soporte**: `https://humaia.chaccal.com/soporte.html` · **Privacidad**: `https://humaia.chaccal.com/privacidad.html`.
- **Capturas**: iPhone 6,9" (1320×2868 o 1290×2796). Con eso alcanza; no hacen falta de iPad (la app es solo iPhone).
- **Ícono**: lo toma del build (1024×1024 sin transparencia, `AppIcon.appiconset`).
- **Eliminar cuenta**: se puede desde la app (Guardar progreso → Eliminar cuenta), como pide la regla 5.1.1(v).
- **Notas para el revisor**: «No requiere cuenta. Los anuncios son opcionales (pista y reintento) y hay intersticiales
  cada tres victorias. Los enlaces /r/N abren la oficina de un amigo. Las notificaciones son opcionales (se pueden
  apagar en Ajustes → Notificaciones) y solo se usan para recordatorios del juego y para avisar que un compañero de
  oficina te mandó un café; nunca para publicidad ni promociones.»

### Clasificación por edad
Cuestionario: todo **No/Ninguno** (sin violencia, sexo, drogas, apuestas, terror, contenido médico).
- Contenido generado por usuarios: los jugadores eligen un nombre que ven otros en la liga y la oficina → respondé
  **Sí** (sin chat). Ojo con la regla 1.2: Apple pide poder filtrar, denunciar y bloquear contenido de otros usuarios.
  Hoy el servidor solo controla que el nombre no esté repetido; conviene sumar un filtro de malas palabras (y, si
  se puede, «denunciar nombre») antes de la revisión, o el revisor puede rechazarla por eso.
- Publicidad: **Sí**. Sin navegador web abierto ni mensajes entre usuarios.
Con eso debería quedar 9+ o 13+; si querés alinear con Google Play (13+), podés elegir una edad mayor a la calculada.
No es «Made for Kids».

### Cumplimiento de exportación
Ya respondido en el Info.plist (`ITSAppUsesNonExemptEncryption = NO`): solo HTTPS/TLS del sistema, exento.
Si alguna vez te lo pregunta: «¿Usa cifrado?» Sí → «¿Califica para alguna exención?» Sí (solo cifrado estándar del sistema operativo).

## 5. Privacidad: respuestas de App Store Connect («App Privacy»)

Coinciden con `PrivacyInfo.xcprivacy`. **¿Recopilás datos?** Sí. **¿Hacés seguimiento (tracking)?** Sí (AdMob con IDFA si el jugador acepta ATT).

| Tipo de dato | Usos | ¿Vinculado a la persona? | ¿Seguimiento? |
|---|---|---|---|
| Identificadores → **ID del dispositivo** (IDFA, AdMob) | Publicidad de terceros, Analíticas | Sí | Sí |
| Identificadores → **ID de usuario** (jugador anónimo de la liga, cuenta Apple/Google opcional) | Funcionalidad de la app | Sí | No |
| Uso → **Interacción con el producto** (AdMob: toques, vistas de video) | Publicidad de terceros, Analíticas | Sí | Sí |
| Uso → **Datos publicitarios** (anuncios vistos, AdMob) | Publicidad de terceros, Analíticas | Sí | Sí |
| Ubicación → **Aproximada** (derivada de la IP, AdMob) | Publicidad de terceros, Analíticas | Sí | Sí |
| Diagnóstico → **Fallos** (AdMob) | Analíticas | No | No |
| Diagnóstico → **Rendimiento** (AdMob) | Analíticas | No | No |
| Contenido del usuario → **Contenido del juego** (progreso, puntaje de la liga, nombre elegido, oficina, estadísticas de la ficha, cafés sin texto) | Funcionalidad de la app | Sí | No |

No se recopilan email, nombre real, contactos, ubicación precisa, fotos ni compras. El servidor de la cuenta guarda
solo el identificador (`sub`) de Apple/Google, no el email.

## 6. Por qué el manifiesto de privacidad dice lo que dice

- `NSPrivacyTracking = false` en el manifiesto de la app, y sin `NSPrivacyTrackingDomains`: con `true` Apple exige al
  menos un dominio (ITMS-91064, TN3181), e iOS bloquea esos dominios cuando el jugador no acepta ATT. Si pusiéramos los
  de anuncios de Google, sin permiso no cargaría ningún anuncio (ni los no personalizados) y se romperían las
  recompensas. El rastreo lo declara el SDK de Google en su propio manifiesto, y en App Privacy (sección 5) se responde
  igual que hay seguimiento.
- Tipos de datos: los que Google declara para el SDK de anuncios (ID del dispositivo, datos publicitarios,
  interacción, ubicación aproximada, fallos, rendimiento) más los del juego (ID del jugador y contenido del juego).
- APIs con motivo obligatorio (las que usan Capacitor y sus plugins desde el código de la app):
  `UserDefaults` → `CA92.1` (datos propios de la app), marcas de tiempo de archivos → `C617.1` (archivos dentro del
  contenedor de la app), tiempo desde el arranque → `35F9.1` (medir tiempo entre eventos). Los SDK de Google y de
  Capacitor traen sus propios manifiestos para lo suyo.
- Portapapeles (`ios/App/App/PortapapelesPlugin.swift`): **no** es una API con motivo obligatorio y no va en el
  manifiesto ni en App Privacy (no se recopila: el texto no sale del teléfono). Solo en el primer arranque y solo si
  `hasURLs`/`detectPatterns` dicen que hay un enlace (eso no muestra nada), la app lee el portapapeles: iOS muestra una
  vez «¿Permitir pegar?». Se usa únicamente si es un enlace `https://humaia.chaccal.com/r/N` para unirse a la oficina
  de quien invitó; cualquier otro contenido se descarta. Si el revisor pregunta: «Al abrir el juego por primera vez,
  si el portapapeles tiene un enlace de invitación de HUMAIA (copiado por nuestra página al tocar Descargar), lo usamos
  para sumarte a la oficina de tu amigo».

## 7. Checklist antes de «Enviar a revisión»

- [x] Países: todos menos China continental, cargados por la API (`tools/asc-paises.mjs`, commit con `[asc-paises]`).
- [ ] Secrets cargados y el workflow terminó en verde; el build se ve en TestFlight y lo probaste en un iPhone.
- [ ] `apple-app-site-association` publicado en `humaia.chaccal.com` y `abrir.humaia.chaccal.com`; un enlace `/r/N` abre la app.
- [ ] Invitación sin la app: borrar la app, abrir `/r/N` en Safari, «Descargar en App Store», instalar (TestFlight) y
      abrir: aparece «¿Permitir pegar?» una sola vez y, después del tutorial, «Te recomendó {n}».
- [ ] IDs reales de AdMob en `anuncios.js` y `Info.plist`, y `testing: false` (por ahora sigue en true, a pedido de Nicolas).
- [x] Sign in with Apple funcionando (o Google oculto en iOS) — regla 4.8.
- [x] Filtro de nombres ofensivos en la liga/oficina — regla 1.2.
- [ ] Ficha: textos, capturas 6,9", URLs de soporte y privacidad, categoría.
- [ ] App Privacy respondido como la tabla de la sección 5; clasificación por edad hecha.
- [ ] En TestFlight: aparece el cartel de ATT con el texto en el idioma del teléfono, se ven los anuncios, el splash
      amarillo pasa a la bienvenida sin salto, la barra de estado no tapa nada y la app no rota.

## Si algo falla en el workflow
- **No profiles / No signing certificate**: la clave de la API no es **Admin**, o el Team ID no corresponde a esa cuenta.
- **Error al subir (`altool`)**: falta crear la app en App Store Connect, o ese número de build ya se subió (volvé a correrlo: el número sube solo).
- **Version already exists / closed train**: esa `version_name` ya fue aprobada; usá una más alta.

## Estado (7 dic. 2026) y pendientes después de TestFlight

Hecho: Team ID `CTLCXWSBTR`, App ID con Sign in with Apple y Associated Domains, app en App Store Connect
(Apple ID `6843851463`, SKU `humaia-ios`, sin Mac), clave de API «GitHub iOS» (Admin), iPhone registrado como
dispositivo (hace falta para que la firma automática del archive funcione), AASA en producción, AdMob iOS
(`~7505953796`), build 1.0.15 (4) en TestFlight, grupo interno «Yo».

Cómo lanzar el workflow mientras no esté en `main`: push a la rama `ios` con `[ios-release]` en el mensaje del
commit (versión por defecto 1.0.15; cambiarla en `VERSION_NAME` del workflow).

Pendiente antes de mandar a revisión:
- [x] Revocar el token de Sign in with Apple al borrar la cuenta (regla 5.1.1(v)): necesita una clave de Sign in with Apple.
- [ ] Anuncios reales: `testing: false` en `src/js/anuncios.js`.
- [ ] Ficha de la App Store y capturas de 6,9".
- [ ] Etiquetas de privacidad (sección 5).
- [ ] Clasificación por edad marcando contenido generado por usuarios.
- [ ] Notas para el revisor.
