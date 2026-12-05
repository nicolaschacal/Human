# Publicar HUMAIA Inc. en Google Play (Android)

App: `com.nicolaschacal.humaia`, nombre «HUMAIA Inc.». El AAB lo arma GitHub Actions; no hace falta Android Studio.

## 1. Generar el AAB firmado

1. En GitHub: **Actions → Android release (AAB) → Run workflow**.
2. Elegí la rama `rediseno-humaia` (o `main` cuando esté fusionada) y completá **version_name** (ej. `1.0.0`).
3. Esperá a que termine (unos 5-8 min). El `versionCode` sale solo del número de ejecución, así que siempre sube.
4. Bajá el artefacto `humaia-<version>-<run>` (sección *Artifacts* al final de la ejecución). Es un zip que contiene `app-release.aab`.

### Secrets necesarios
En **Settings → Secrets and variables → Actions** del repo:

| Secret | Qué es |
|---|---|
| `ANDROID_KEYSTORE_BASE64` | El `.jks` de la clave de subida en base64 (`base64 -w0 upload.jks`, en Windows: `[Convert]::ToBase64String([IO.File]::ReadAllBytes("upload.jks"))`) |
| `ANDROID_KEYSTORE_PASSWORD` | Contraseña del keystore (la clave usa la misma). El alias es `upload` |

Guardá el `.jks` y la contraseña fuera del repo (si los perdés, hay que pedirle a Google un reseteo de la clave de subida).

## 2. AdMob (anuncios de video con recompensa)

Hoy el juego usa los **IDs de prueba oficiales de Google** (anuncios de prueba). Antes de publicar de verdad:

1. En AdMob, con el publisher `ca-app-pub-5234060487291612`: **Apps → Agregar app → Android**, nombre «HUMAIA Inc.» (si ya está en Play, vinculala; si no, «todavía no está publicada»).
2. Dentro de la app, creá **dos unidades de anuncio**: una **Recompensado** (PISTA y −1 MARCA) y una **Intersticial** (sale cada 3 victorias desde la 5.ª, al salir de la tabla de la liga). No uses los IDs de Paper Voyager: cada app de AdMob está atada a su propio paquete.
3. Reemplazá los IDs (buscá `reemplazar por los IDs reales de HUMAIA`):
   - `src/js/anuncios.js`: objeto `ADMOB` (`android.app`, `android.rewarded`, `android.interstitial`; lo mismo para iOS cuando exista) y **`testing: false`**.
   - `android/app/src/main/AndroidManifest.xml`: el `meta-data` `com.google.android.gms.ads.APPLICATION_ID` con el ID de la app (`ca-app-pub-…~…`).
4. `https://humaia.chaccal.com/app-ads.txt` ya existe (`landing/app-ads.txt`, línea del publisher `pub-5234060487291612`); en AdMob verificá el sitio de desarrollador.
5. Configurá el mensaje de consentimiento (UMP) en AdMob → Privacidad y mensajería (EEE, Reino Unido y Suiza). La app ya lo muestra al iniciar.

## 3. Play Console: prueba cerrada

1. **Crear app**: nombre «HUMAIA Inc.», idioma predeterminado, *Juego*, *Gratuita*. Cuenta de desarrollador «chaccal games».
2. **Ficha de Play Store**: descripción corta y completa, ícono 512×512 (`src/publico/icono-512.png`), gráfico de funciones 1024×500, capturas de teléfono.
3. **Política de privacidad**: `https://humaia.chaccal.com/privacidad.html`.
4. **Contenido de la app**:
   - **Clasificación de contenido**: cuestionario IARC (juego de puzzles, sin violencia ni compras).
   - **Anuncios**: **Sí, contiene anuncios**.
   - **Seguridad de los datos** (declarar lo que usa la app y el SDK de AdMob):
     - Identificadores de dispositivo u otros: ID de dispositivo anónimo (liga/ranking) y **ID de publicidad** (AdMob). Recopilados, no vendidos; finalidad: funcionalidad de la app, publicidad.
     - Información personal: **nombre (opcional)**, el que el jugador elige para la liga.
     - Datos de la app: registros de fallos y diagnósticos (los recopila el SDK de AdMob), interacción con anuncios.
     - Datos cifrados en tránsito: sí. Se puede pedir la eliminación: sí.
   - **URL para eliminar la cuenta**: `https://humaia.chaccal.com/eliminar-cuenta.html` (también se borra desde dentro de la app).
   - **ID de publicidad**: declarar que se usa (la app incluye el permiso `AD_ID`), para publicidad.
   - Público objetivo: 13+ (no dirigido a niños), evita el programa de familias.
5. **Prueba cerrada**: *Pruebas → Prueba cerrada → Crear pista/versión*, subí el `.aab`, completá las notas de la versión y enviá a revisión.

## 4. Testers

1. Creá un **Grupo de Google** (groups.google.com) y agregá los mails de los testers.
2. En la prueba cerrada, **Testers → Crear lista de correo** o agregá el grupo, y copiá el **enlace de aceptación**.
3. Los testers abren el enlace, aceptan y instalan desde Play.
4. Para pasar a producción Google pide **12 testers** que sigan inscriptos **14 días continuos** (corridos). Pedí 15-20 por las dudas: si alguien se baja, el contador se resiente.
5. Pasados los 14 días: **Solicitar acceso a producción** en el panel y contestar el cuestionario.

## 5. Subir una versión nueva

1. Corré de nuevo el workflow con un `version_name` más alto (ej. `1.0.1`). El `versionCode` sube solo.
2. Subí el nuevo `.aab` a la pista de prueba (o producción) como versión nueva.

## Probar en local (opcional)
```
npm install
npm run build:app && npx cap sync android
npx cap open android      # Android Studio (JDK 21 + SDK 35)
```
Si cambiás los íconos: reemplazá `assets/icon.png`, `icon-foreground.png`, `icon-background.png`, `splash.png` y corré `npm run assets`. El ícono de notificaciones es `ic_stat_maia` (blanco, en `android/app/src/main/res/drawable-*`).
