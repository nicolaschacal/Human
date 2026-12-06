# Genera el ícono adaptativo y los splash de Android a partir del arte del juego.
#   python3 tools/iconos-android.py        (necesita Pillow y rsvg-convert, y node para leer src/js/arte.js)
#
# Ícono: el foreground es assets/icon.png entero (fondo + MAIA) ocupando la zona visible del ícono
#   adaptativo (72 de 108 dp), así se ve igual que en iOS y en la web. El background es el violeta de la grilla.
# Splash: amarillo con la cara de MAIA de la bienvenida, igual que la pantalla amarilla del juego,
#   para que al abrir no haya un salto entre el splash nativo y la bienvenida web.
import os, subprocess, tempfile
from PIL import Image

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RES = os.path.join(RAIZ, 'android', 'app', 'src', 'main', 'res')
AMARILLO = (0xFF, 0xC8, 0x3D)
DENS = {'mdpi': 1, 'hdpi': 1.5, 'xhdpi': 2, 'xxhdpi': 3, 'xxxhdpi': 4}
CARA_DP = 188  # mismo ancho que .bienvenida-cara en estilos.css

icono = Image.open(os.path.join(RAIZ, 'assets', 'icon.png')).convert('RGBA')

# ---- Cara de MAIA (la misma SVG que usa la bienvenida) ----
tmp = tempfile.mkdtemp()
svg = subprocess.check_output(['node', '-e', """
import('./src/js/arte.js').then(m => process.stdout.write(
  m.maiaCara('', 'der').replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ')));
"""], cwd=RAIZ).decode()
open(os.path.join(tmp, 'cara.svg'), 'w').write(svg)
subprocess.check_call(['rsvg-convert', '-w', '1600', os.path.join(tmp, 'cara.svg'), '-o', os.path.join(tmp, 'cara.png')])
cara = Image.open(os.path.join(tmp, 'cara.png')).convert('RGBA')

def cara_en(ancho_svg):
    """Cara escalada a ese ancho de SVG; devuelve (imagen, centro de su contenido)."""
    f = cara.resize((round(ancho_svg), round(ancho_svg * cara.height / cara.width)), Image.LANCZOS)
    x0, y0, x1, y1 = f.split()[-1].getbbox()
    return f, ((x0 + x1) / 2, (y0 + y1) / 2)

for d, k in DENS.items():
    carpeta = os.path.join(RES, f'mipmap-{d}')
    # Foreground adaptativo: lienzo de 108 dp, arte en los 72 dp centrales (como el ícono de iOS)
    lado = round(108 * k)
    arte = round(72 * k)
    fg = Image.new('RGBA', (lado, lado), (0, 0, 0, 0))
    fg.paste(icono.resize((arte, arte), Image.LANCZOS), ((lado - arte) // 2, (lado - arte) // 2))
    fg.save(os.path.join(carpeta, 'ic_launcher_foreground.png'))
    # Íconos para Android < 8 (cuadrado redondeado y círculo)
    l48 = round(48 * k)
    base = icono.resize((l48, l48), Image.LANCZOS)
    from PIL import ImageDraw
    for nombre, forma in (('ic_launcher', 'rect'), ('ic_launcher_round', 'circ')):
        m = Image.new('L', (l48 * 4, l48 * 4), 0)
        dr = ImageDraw.Draw(m)
        if forma == 'rect': dr.rounded_rectangle((0, 0, l48 * 4 - 1, l48 * 4 - 1), radius=l48 * 4 * 0.18, fill=255)
        else: dr.ellipse((0, 0, l48 * 4 - 1, l48 * 4 - 1), fill=255)
        out = Image.new('RGBA', (l48, l48), (0, 0, 0, 0))
        out.paste(base, (0, 0), m.resize((l48, l48), Image.LANCZOS))
        out.save(os.path.join(carpeta, nombre + '.png'))
    vieja = os.path.join(carpeta, 'ic_launcher_background.png')
    if os.path.exists(vieja): os.remove(vieja)

    # Ícono del splash de Android 12+: lienzo de 288 dp (se recorta a un círculo de 192 dp)
    lado = round(288 * k)
    f, (cx, cy) = cara_en(CARA_DP * k)
    sp = Image.new('RGBA', (lado, lado), (0, 0, 0, 0))
    sp.paste(f, (round(lado / 2 - cx), round(lado / 2 - cy)), f)
    os.makedirs(os.path.join(RES, f'drawable-{d}'), exist_ok=True)
    sp.save(os.path.join(RES, f'drawable-{d}', 'splash_icon.png'))

# Splash de Android < 12 (imagen a pantalla completa, todas las variantes que ya existen)
for raiz, _, archivos in os.walk(RES):
    if 'splash.png' not in archivos: continue
    ruta = os.path.join(raiz, 'splash.png')
    w, h = Image.open(ruta).size
    lienzo = Image.new('RGB', (w, h), AMARILLO)
    f, (cx, cy) = cara_en(min(w, h) * CARA_DP / 360)
    lienzo.paste(f, (round(w / 2 - cx), round(h / 2 - cy)), f)
    lienzo.save(ruta)
print('Íconos y splash de Android listos.')
