# Enlace de referido en iPhone (Universal Links)

El enlace de «Mi oficina» es `https://humaia.chaccal.com/r/{legajo}` (1–8 dígitos). Cómo se comporta:

| Dónde se toca | App instalada | App no instalada |
|---|---|---|
| Android | App Links (`assetlinks.json`) abre el juego | `vercel.json` redirige (user-agent Android) a Play con `referrer=r%3D{legajo}`; si no, `r.html` hace `location.replace` a la misma URL |
| iPhone / iPad | Universal Link (`apple-app-site-association`) abre el juego | `r.html`: «Descargar en App Store» copia el enlace al portapapeles y abre la App Store; en el primer arranque el juego lo lee (iOS pregunta «¿Permitir pegar?») y entra a la oficina. Respaldo: «Ya lo instalé, abrir» |
| Computadora | — | `r.html` con los dos stores |

`/r/N` se sirve con `landing/r.html` por un *rewrite* de `vercel.json` (sin funciones serverless). Para probar en local:
`/r.html?c=482917`.

## iPhone sin Install Referrer: el enlace viaja en el portapapeles

iOS no le pasa nada a la app que se instala desde un enlace. Para no obligar a volver a la página:

1. `r.html` (solo iPhone/iPad, con `APP_STORE_ID` cargado y un legajo en el enlace): al tocar «Descargar en App Store»
   copia `https://humaia.chaccal.com/r/{legajo}` al portapapeles en el mismo toque (`execCommand('copy')`, que es
   síncrono y deja que el enlace abra la App Store directo; si falla, `navigator.clipboard.writeText` y después navega).
2. La app, **solo en el primer arranque** (`localStorage` `human.referidoPortapapeles.v1`) y solo si no llegó ya un
   referido (el Universal Link gana, incluido el enlace con el que se abrió la app), llama a
   `leerReferidoPortapapeles()` (src/js/oficina.js) → plugin nativo `Portapapeles.revisar`
   (`ios/App/App/PortapapelesPlugin.swift`, registrado en `ViewController.swift`, que es el controlador de `Main.storyboard`).
3. El plugin mira `UIPasteboard.general.hasURLs` / `hasStrings` y `detectPatterns(.probableWebURL)`: **no leen el
   contenido ni muestran el cartel** de iOS 16+. Solo si parece haber un enlace lee `string`; ahí iOS muestra una vez
   «HUMAIA Inc. quiere pegar desde Safari» (Permitir / No permitir). Devuelve el texto únicamente si empieza con
   `https://humaia.chaccal.com/r/N` (o `abrir.`); si no, nada. No se manda a ningún lado ni se borra el portapapeles.
4. Con el código guardado como referido pendiente, sigue el flujo de siempre: después del tutorial, en el mapa,
   `aplicarReferidoPendiente` lo une a la oficina y muestra «Te recomendó {n}».

Si el jugador toca «No permitir», copió otra cosa entretanto o el portapapeles no tenía un enlace, no pasa nada: queda
«Ya lo instalé, abrir» en la página y el código a mano en «Mi oficina». Android y web no usan nada de esto.

## Por qué «Ya lo instalé, abrir» apunta a `abrir.humaia.chaccal.com`

Es el respaldo del portapapeles: abre el enlace con la app ya instalada. Safari **no abre la app** cuando tocás un Universal Link que va al **mismo dominio** de la página que estás
viendo (lo toma como navegación dentro del sitio), y tampoco con redirecciones por JavaScript sin un toque del
usuario. Así que el botón de `r.html` apunta al **otro host** (`abrir.humaia.chaccal.com/r/N`, y viceversa si ya
estás en ese host), que también está en el AASA y en los Associated Domains de la app: para Safari es otro dominio y
abre el juego. Es el mismo truco del «dominio alternativo» que usan Branch y similares.

Respaldo: con `APP_STORE_ID` cargado, `r.html` agrega el Smart App Banner (`<meta name="apple-itunes-app">` con
`app-argument=https://humaia.chaccal.com/r/N`). Si la app está instalada, el banner dice «Abrir» y le pasa el enlace a
la app (llega por `appUrlOpen`, que ya lee `escucharEnlacesReferido`). Solo aparece en Safari.

Limitación conocida: navegadores dentro de otras apps (Instagram, Facebook) a veces no abren Universal Links; ahí el
usuario puede usar «Abrir en Safari». WhatsApp y Mensajes abren los enlaces en Safari / la app sin problema.

## Pendiente antes de publicar en iPhone

1. **Team ID** (Apple Developer › Membership): reemplazar `TEAMID` en `landing/.well-known/apple-app-site-association`
   (`"appIDs": ["ABCDE12345.com.nicolaschacal.humaia"]`). `npm run build:site` avisa mientras siga el placeholder.
2. **App Store id** (App Store Connect › App Information › Apple ID, numérico): ponerlo en `APP_STORE_ID` al principio
   de `landing/r.html`. Vacío = botón deshabilitado «Próximamente en App Store».
3. **Dominio alternativo**: en Vercel, agregar `abrir.humaia.chaccal.com` al mismo proyecto (CNAME a Vercel). Ya está
   en `vercel.json`: en ese host todo lo que no sea `/r/*` ni `/.well-known/*` redirige a `humaia.chaccal.com`.
4. **App iOS** (Xcode › Signing & Capabilities › Associated Domains):
   `applinks:humaia.chaccal.com` y `applinks:abrir.humaia.chaccal.com`.
5. Verificar: `curl -I https://humaia.chaccal.com/.well-known/apple-app-site-association` (y en `abrir.`) tiene que dar
   200, `Content-Type: application/json`, sin redirecciones. Apple lo lee por su CDN:
   `https://app-site-association.cdn-apple.com/a/v1/humaia.chaccal.com`.

`assetlinks.json` no cambia; Android sigue reclamando `/r/` en el intent filter con `autoVerify`.
