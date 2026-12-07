# Genera el ícono y la imagen del splash de iOS a partir del arte del juego (igual que tools/iconos-android.py).
#   python3 tools/iconos-ios.py        (necesita Pillow y rsvg-convert, y node para leer src/js/arte.js)
#
# Ícono: assets/icon.png en un solo tamaño (1024×1024, sin transparencia: App Store rechaza íconos con alfa).
# Splash: LaunchScreen.storyboard pinta el fondo amarillo y centra la imagen "Splash" a 188 pt de ancho
#   (el mismo ancho que .bienvenida-cara en estilos.css), así al abrir no hay salto con la bienvenida web.
#   Acá solo se genera esa cara recortada a su contenido, en @1x/@2x/@3x.
import os, json, subprocess, tempfile
from PIL import Image

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
XCASSETS = os.path.join(RAIZ, 'ios', 'App', 'App', 'Assets.xcassets')
CARA_PT = 188  # mismo ancho que .bienvenida-cara en estilos.css (y que CARA_DP en iconos-android.py)

def escribir_json(ruta, datos):
    with open(ruta, 'w') as f:
        json.dump(datos, f, indent=2)
        f.write('\n')

# ---- Ícono (1024, sin alfa) ----
carpeta = os.path.join(XCASSETS, 'AppIcon.appiconset')
os.makedirs(carpeta, exist_ok=True)
for viejo in os.listdir(carpeta):
    if viejo.endswith('.png'): os.remove(os.path.join(carpeta, viejo))
icono = Image.open(os.path.join(RAIZ, 'assets', 'icon.png')).convert('RGBA')
fondo = Image.new('RGB', icono.size, (255, 255, 255))
fondo.paste(icono, (0, 0), icono)
fondo.resize((1024, 1024), Image.LANCZOS).save(os.path.join(carpeta, 'AppIcon-1024.png'))
escribir_json(os.path.join(carpeta, 'Contents.json'), {
    'images': [{'filename': 'AppIcon-1024.png', 'idiom': 'universal', 'platform': 'ios', 'size': '1024x1024'}],
    'info': {'author': 'xcode', 'version': 1}
})

# ---- Cara de MAIA (la misma SVG que usa la bienvenida) ----
tmp = tempfile.mkdtemp()
svg = subprocess.check_output(['node', '-e', """
import('./src/js/arte.js').then(m => process.stdout.write(
  m.maiaCara('', 'der').replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ')));
"""], cwd=RAIZ).decode()
open(os.path.join(tmp, 'cara.svg'), 'w').write(svg)
ancho_svg = CARA_PT * 3
subprocess.check_call(['rsvg-convert', '-w', str(ancho_svg * 2), os.path.join(tmp, 'cara.svg'), '-o', os.path.join(tmp, 'cara.png')])
cara = Image.open(os.path.join(tmp, 'cara.png')).convert('RGBA')
# Escala para que el SVG entero mida 188 pt; después se recorta al contenido (el storyboard lo centra)
caja = cara.split()[-1].getbbox()

carpeta = os.path.join(XCASSETS, 'Splash.imageset')
os.makedirs(carpeta, exist_ok=True)
for viejo in os.listdir(carpeta):
    if viejo.endswith('.png'): os.remove(os.path.join(carpeta, viejo))
imagenes = []
for k in (1, 2, 3):
    f = CARA_PT * k / cara.width
    recorte = cara.crop(caja)
    w, h = round(recorte.width * f), round(recorte.height * f)
    nombre = f'splash@{k}x.png' if k > 1 else 'splash.png'
    recorte.resize((w, h), Image.LANCZOS).save(os.path.join(carpeta, nombre))
    imagenes.append({'filename': nombre, 'idiom': 'universal', 'scale': f'{k}x'})
    if k == 1: tam_pt = (w, h)
escribir_json(os.path.join(carpeta, 'Contents.json'), {'images': imagenes, 'info': {'author': 'xcode', 'version': 1}})

# El storyboard fija el tamaño de la imagen en pt: se actualiza por si cambió el arte
import re
sb = os.path.join(RAIZ, 'ios', 'App', 'App', 'Base.lproj', 'LaunchScreen.storyboard')
t = open(sb).read()
t = re.sub(r'(firstAttribute="width" constant=")[\d.]+(" id="Wd1-Sp-Ca1")', rf'\g<1>{tam_pt[0]}\g<2>', t)
t = re.sub(r'(firstAttribute="height" constant=")[\d.]+(" id="Ht1-Sp-Ca1")', rf'\g<1>{tam_pt[1]}\g<2>', t)
t = re.sub(r'(<image name="Splash" width=")[\d.]+(" height=")[\d.]+(")', rf'\g<1>{tam_pt[0]}\g<2>{tam_pt[1]}\g<3>', t)
t = re.sub(r'(id="snD-IY-ifK">\s*<rect key="frame" x=")[\d.]+(" y=")[\d.]+(" width=")[\d.]+(" height=")[\d.]+(")',
           lambda m: f'{m.group(1)}{(375 - tam_pt[0]) / 2:g}{m.group(2)}{(667 - tam_pt[1]) / 2:g}{m.group(3)}{tam_pt[0]}{m.group(4)}{tam_pt[1]}{m.group(5)}', t)
open(sb, 'w').write(t)
print(f'Íconos y splash de iOS listos (cara del splash: {tam_pt[0]}×{tam_pt[1]} pt).')
