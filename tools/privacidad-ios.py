#!/usr/bin/env python3
"""Revisa los PrivacyInfo.xcprivacy dentro de la app archivada y deja uno válido en la raíz (ITMS-91064).

Apple rechaza la revisión de TestFlight si NSPrivacyTracking y NSPrivacyTrackingDomains no coinciden: con dominios,
tracking tiene que ser true; con tracking true, tiene que haber al menos un dominio (TN3181). La app en sí no rastrea:
el rastreo para anuncios (con permiso ATT) lo declara el propio SDK de Google en su manifiesto, así que el nuestro
va con NSPrivacyTracking false y sin dominios (si los declaráramos, iOS bloquearía esos dominios sin permiso ATT). Algún SDK (vía Swift Package Manager) puede copiar su propio PrivacyInfo.xcprivacy a la
raíz de App.app y pisar el nuestro. Este paso: lista todos los manifiestos, y en la raíz escribe el nuestro
(ios/App/App/PrivacyInfo.xcprivacy) sumándole los dominios y las APIs que declaraba el que estaba ahí.
Se corre después del archive y antes del export (el export vuelve a firmar la app).
Uso: python3 tools/privacidad-ios.py <ruta a App.app> <ruta a nuestro PrivacyInfo.xcprivacy>
"""
import plistlib, sys, pathlib

app, nuestro = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])
malos = 0
for f in sorted(app.rglob('PrivacyInfo.xcprivacy')):
    d = plistlib.loads(f.read_bytes())
    dom = d.get('NSPrivacyTrackingDomains') or []
    ok = bool(dom) == (d.get('NSPrivacyTracking') is True) or (not dom and d.get('NSPrivacyTracking') is not True)
    malos += 0 if ok else 1
    print(f"{'OK ' if ok else 'MAL'} {f.relative_to(app)}  tracking={d.get('NSPrivacyTracking')} dominios={len(dom)}")

raiz = app / 'PrivacyInfo.xcprivacy'
base = plistlib.loads(nuestro.read_bytes())
if raiz.exists():
    actual = plistlib.loads(raiz.read_bytes())
    dom = sorted(set(base.get('NSPrivacyTrackingDomains') or []) | set(actual.get('NSPrivacyTrackingDomains') or []))
    if dom: base['NSPrivacyTrackingDomains'] = dom
    apis = {a.get('NSPrivacyAccessedAPIType'): a for a in (actual.get('NSPrivacyAccessedAPITypes') or [])}
    for a in base.get('NSPrivacyAccessedAPITypes') or []:
        t = a.get('NSPrivacyAccessedAPIType')
        if t in apis:
            apis[t] = {**a, 'NSPrivacyAccessedAPITypeReasons': sorted(set(a.get('NSPrivacyAccessedAPITypeReasons', [])) | set(apis[t].get('NSPrivacyAccessedAPITypeReasons', [])))}
        else:
            apis[t] = a
    if apis: base['NSPrivacyAccessedAPITypes'] = list(apis.values())
if base.get('NSPrivacyTrackingDomains'): base['NSPrivacyTracking'] = True
else:
    base.pop('NSPrivacyTrackingDomains', None)
    base['NSPrivacyTracking'] = False  # tracking true sin dominios también es inválido
raiz.write_bytes(plistlib.dumps(base, fmt=plistlib.FMT_XML))
print(f"raíz reescrita: tracking={base.get('NSPrivacyTracking')} dominios={len(base.get('NSPrivacyTrackingDomains') or [])} (había {malos} manifiesto(s) inválido(s))")

# Manifiestos inválidos dentro de frameworks/bundles: sin dominios cuando no hay tracking (no cambia lo que hacen)
for f in sorted(app.rglob('PrivacyInfo.xcprivacy')):
    if f == raiz: continue
    d = plistlib.loads(f.read_bytes())
    if (d.get('NSPrivacyTrackingDomains') or []) and d.get('NSPrivacyTracking') is not True:
        d['NSPrivacyTracking'] = True
        f.write_bytes(plistlib.dumps(d, fmt=plistlib.FMT_XML))
        print(f"corregido (tracking=true por tener dominios): {f.relative_to(app)}")
