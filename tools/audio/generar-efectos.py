#!/usr/bin/env python3
"""Efectos de sonido de HUMAN a partir de foley real CC0 (Kenney, ver CREDITOS.md).

    python3 tools/audio/generar-efectos.py [carpeta-para-wav]

Baja (git clone --depth 1) los packs CC0 de Kenney a una caché, recorta/filtra/capas cada efecto,
normaliza por pico según categoría y escribe src/js/audio-datos.js (MP3 mono 44,1 kHz en base64).
Requiere numpy, scipy y ffmpeg (libmp3lame). La música la genera aparte tools/audio/generar-audio.mjs.

Criterio: secos (sin reverb), cortos (casi todos < 150 ms), sin melodías, familia táctil
(clics de plástico, papel, madera). UI con picos ~−20 a −16 dBFS, premios ~−12 dBFS.
"""
import base64, os, subprocess, sys, tempfile
import numpy as np
from scipy.signal import butter, sosfilt

SR = 44100
RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
CACHE = os.environ.get('KENNEY_DIR', os.path.join(tempfile.gettempdir(), 'human-kenney'))
REPOS = {  # nombre local → repo público (todos CC0 1.0)
    'interfaz': ('https://github.com/Calinou/kenney-interface-sounds', 'addons/kenney_interface_sounds'),
    'ui': ('https://github.com/Calinou/kenney-ui-audio', 'addons/kenney_ui_audio'),
    'impacto': ('https://github.com/Boyquotes/kenney-impact-sounds-for-godot', None),
    'rpg': ('https://github.com/Boyquotes/kenney-rpg-audio-for-godot', None),
}

def ruta(pack, archivo):
    url, sub = REPOS[pack]
    dst = os.path.join(CACHE, pack)
    if not os.path.isdir(dst):
        os.makedirs(CACHE, exist_ok=True)
        subprocess.run(['git', 'clone', '-q', '--depth', '1', url, dst], check=True)
    for base, _, fs in os.walk(os.path.join(dst, sub) if sub else dst):
        if archivo in fs:
            return os.path.join(base, archivo)
    raise FileNotFoundError(pack + '/' + archivo)

_mem = {}
def cargar(pack, archivo):
    k = (pack, archivo)
    if k not in _mem:
        raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', ruta(pack, archivo), '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'],
                             capture_output=True, check=True).stdout
        x = np.frombuffer(raw, dtype=np.float32).astype(np.float64)
        _mem[k] = x / (np.max(np.abs(x)) + 1e-12)
    return _mem[k].copy()

def db(x): return 20 * np.log10(max(x, 1e-12))
def gan(d): return 10 ** (d / 20)

def filtro(x, tipo, fc, orden=2):
    return sosfilt(butter(orden, fc, btype=tipo, fs=SR, output='sos'), x)

def velocidad(x, r):
    """Reproducción a otra velocidad (altura y duración juntas, como un sampler)."""
    if abs(r - 1) < 1e-6: return x
    n = int(len(x) / r)
    return np.interp(np.arange(n) * r, np.arange(len(x)), x)

def inicio(x, umbral=-45):
    """Saca el silencio inicial (deja 1 ms antes del primer sonido)."""
    u = np.max(np.abs(x)) * gan(umbral)
    i = int(np.argmax(np.abs(x) > u))
    return x[max(0, i - SR // 1000):]

def S(pack, archivo, r=1.0, lp=None, hp=None, ms=None, desde=0, rev=False, g=0.0, t=0.0):
    """Una capa: fuente + velocidad + filtros + recorte; g en dB, t = desplazamiento en s."""
    x = inicio(cargar(pack, archivo))
    if rev: x = inicio(x[::-1])
    x = velocidad(x, r)
    if hp: x = filtro(x, 'highpass', hp)
    if lp: x = filtro(x, 'lowpass', lp)
    x = x[int(desde * SR / 1000):]
    if ms:
        x = x[:int(ms * SR / 1000)]
        f = min(len(x) // 3, int(0.025 * SR))  # salida suave del recorte
        x[-f:] *= np.cos(np.linspace(0, np.pi / 2, f)) ** 2
    return (x * gan(g), t)

def capas(*cs):
    largo = max(int(t * SR) + len(x) for x, t in cs)
    y = np.zeros(largo)
    for x, t in cs:
        i = int(t * SR); y[i:i + len(x)] += x
    return y

def terminar(y, nivel, cola=-48):
    y = filtro(y, 'highpass', 70)                     # nada de subgraves que el teléfono no reproduce
    y = inicio(y)
    u = np.max(np.abs(y)) * gan(cola)                  # cola: corta donde ya no se oye
    fin = len(y) - int(np.argmax(np.abs(y[::-1]) > u))
    y = y[:min(len(y), fin + int(0.004 * SR))]
    a = int(0.0025 * SR)                               # ataque limpio de 2,5 ms
    y[:a] *= np.sin(np.linspace(0, np.pi / 2, a)) ** 2
    f = min(len(y) // 4, int(0.012 * SR))
    y[-f:] *= np.linspace(1, 0, f) ** 2
    # Sonoridad pareja: nivel por rms máx. en 50 ms (lo que el oído percibe en sonidos cortos),
    # con techo de pico para que nada salte.
    objetivo, techo = nivel
    y = y * gan(objetivo - db(rms50(y)))
    p = db(np.max(np.abs(y)))
    return y * gan(min(0, techo - p))

def rms50(y):
    v = 2205
    if len(y) <= v: return np.sqrt(np.mean(y ** 2))
    return max(np.sqrt(np.mean(y[i:i + v] ** 2)) for i in range(0, len(y) - v, 220))

# Niveles por categoría: (rms máx. en 50 ms, techo de pico) en dBFS
UI, TIC, JUEGO, ERROR, PREMIO = (-34, -16), (-42, -24), (-30, -14), (-28, -13), (-22, -11)
def m(c, d): return (c[0] + d, c[1] + d)  # variante más baja/alta de una categoría
I, U, IM, R = 'interfaz', 'ui', 'impacto', 'rpg'

def colocar(archivo, r, clic):  # "tok" de madera chico + un clic plástico que le da definición
    return capas(S(IM, archivo, r=r, hp=180, lp=5000, ms=110), S(I, clic, lp=7000, g=-15))

def sello(r, brillo):  # sello de goma sobre papel + un roce de vidrio casi inaudible que sube por sello
    return capas(S(R, 'book_place_3.ogg', r=r, lp=4200, ms=170),
                 S(I, 'glass_006.wav', r=brillo, lp=6000, g=-17, t=0.004))

chispa = lambda g, t=0.0, ms=260: S(R, 'handle_coins_2.ogg', r=1.15, hp=5200, lp=12000, ms=ms, g=g, t=t)

EFECTOS = [
    # nombre, pico dBFS, audio
    ('tap', m(UI, -1), lambda: capas(S(I, 'click_002.wav', lp=6000))),
    ('boton', UI, lambda: capas(S(I, 'click_003.wav', lp=6500), S(IM, 'impact_wood_light_002.ogg', r=1.6, hp=250, ms=60, g=-12))),
    ('pestana', m(UI, -2), lambda: capas(S(I, 'tick_002.wav', lp=6500))),
    ('hojaAbre', m(UI, -2), lambda: capas(S(R, 'book_flip_3.ogg', r=1.05, hp=400, lp=7000, ms=170))),
    ('hojaCierra', m(UI, -2), lambda: capas(S(R, 'book_flip_3.ogg', r=0.9, hp=350, lp=5500, ms=170))),
    ('interruptor1', UI, lambda: capas(S(U, 'switch13.wav', lp=7000))),
    ('interruptor0', m(UI, -1), lambda: capas(S(U, 'switch14.wav', r=0.92, lp=6000))),
    # Tablero: tres "toks" de madera distintos (toma y altura) por actividad
    ('colocarT', JUEGO, lambda: colocar('impact_wood_light_001.ogg', 1.25, 'click_003.wav')),
    ('colocarR', JUEGO, lambda: colocar('impact_wood_light_002.ogg', 1.36, 'click_005.wav')),
    ('colocarP', JUEGO, lambda: colocar('impact_wood_light_004.ogg', 1.14, 'click_002.wav')),
    ('vaciar', m(UI, -4), lambda: capas(S(I, 'tick_002.wav', rev=True, lp=4000, ms=40))),
    ('fija', JUEGO, lambda: capas(S(I, 'drop_002.wav', lp=6000, ms=90), S(IM, 'impact_wood_light_003.ogg', r=1.3, hp=200, ms=70, g=-10))),
    ('linea', m(PREMIO, -3), lambda: capas(S(I, 'drop_003.wav', lp=6000, ms=80, g=-6), S(I, 'glass_002.wav', lp=7000, ms=120, t=0.012))),
    ('error', ERROR, lambda: capas(S(IM, 'impact_plank_medium_004.ogg', r=0.95, lp=1400, ms=130),
                                   S(I, 'error_008.wav', lp=1500, ms=110, g=-7, t=0.01))),
    ('pista', m(UI, -1), lambda: capas(S(I, 'open_001.wav', r=0.7, hp=900, lp=5500, ms=200))),
    ('nivel', PREMIO, lambda: capas(S(I, 'drop_004.wav', lp=6000, ms=110), S(I, 'glass_001.wav', lp=7500, ms=200, g=-3, t=0.03),
                                    chispa(-10, 0.04, 300))),
    ('tic', TIC, lambda: capas(S(I, 'tick_001.wav', lp=6000))),
    ('sube', m(PREMIO, -1), lambda: capas(S(I, 'open_002.wav', r=0.8, hp=600, lp=5000, ms=220, g=-4),
                                       S(I, 'drop_002.wav', r=1.12, lp=6000, ms=90, t=0.17))),
    # Ascenso: el único "musical" (arpegio corto y grave del pack) + soplo + chispa, < 900 ms
    ('ascenso', PREMIO, lambda: capas(S(I, 'open_002.wav', r=0.8, hp=600, lp=5000, ms=200, g=-6),
                                      S(I, 'confirmation_001.wav', lp=6000, t=0.12), chispa(-12, 0.3, 320))),
    ('sello', m(PREMIO, -2), lambda: capas(S(R, 'book_place_1.ogg', lp=4200, ms=170))),
    ('racha', m(PREMIO, -1), lambda: capas(S(I, 'drop_004.wav', lp=6000, ms=110), S(I, 'glass_002.wav', r=1.12, lp=7000, ms=110, g=-4, t=0.05))),
    *[(f'selloDing{k}', m(PREMIO, -1), (lambda k=k: sello(1 + 0.05 * k, 1 + 0.06 * k))) for k in range(3)],
    ('logro', PREMIO, lambda: capas(S(I, 'drop_004.wav', lp=6500, ms=110), S(I, 'glass_005.wav', r=1.12, lp=8000, g=-5, t=0.04),
                                    chispa(-9, 0.05, 360))),
    ('selloVacio', m(UI, -2), lambda: capas(S(R, 'book_place_1.ogg', r=0.85, lp=1500, ms=150))),
    ('marca', m(ERROR, +1), lambda: capas(S(R, 'book_place_2.ogg', r=0.95, lp=3800, ms=170))),
    ('borraMarca', m(UI, -1), lambda: capas(S(I, 'scratch_001.wav', r=0.8, hp=500, lp=3800, ms=110),
                                         S(I, 'scratch_002.wav', r=0.85, hp=500, lp=3800, ms=110, g=-4, t=0.08))),
    # Contador de puestos en la liga: clics suaves que suben un pelito
    *[(f'paso{k}', m(UI, -2), (lambda k=k: capas(S(I, 'tick_002.wav', r=1 + 0.04 * k, lp=6500)))) for k in range(5)],
]

def wav16(y):
    import wave, io
    b = io.BytesIO()
    with wave.open(b, 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((np.clip(y, -1, 1) * 32767).astype('<i2').tobytes())
    return b.getvalue()

def main():
    salida = sys.argv[1] if len(sys.argv) > 1 else None
    if salida: os.makedirs(salida, exist_ok=True)
    tmp = tempfile.mkdtemp()
    datos, total, informe = {}, 0, []
    for nombre, nivel, fn in EFECTOS:
        y = terminar(fn(), nivel)
        w = wav16(y)
        if salida:
            open(os.path.join(salida, nombre + '.wav'), 'wb').write(w)
        p_in, p_mp3 = os.path.join(tmp, nombre + '.wav'), os.path.join(tmp, nombre + '.mp3')
        open(p_in, 'wb').write(w)
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', p_in, '-ac', '1', '-ar', str(SR), '-c:a', 'libmp3lame', '-b:a', '80k', p_mp3], check=True)
        b = open(p_mp3, 'rb').read()
        total += len(b)
        datos[nombre] = base64.b64encode(b).decode()
        rms = rms50(y)
        informe.append(f'{nombre:13s} {len(y) / SR * 1000:5.0f} ms  pico {db(np.max(np.abs(y))):6.1f} dBFS  rms50 {db(rms):6.1f}  {len(b) / 1024:4.1f} KB')
    print('\n'.join(informe))
    print(f'Efectos: {len(EFECTOS)}, {total / 1024:.1f} KB en MP3 ({total * 4 / 3 / 1024:.1f} KB en base64)')
    with open(os.path.join(RAIZ, 'src', 'js', 'audio-datos.js'), 'w') as f:
        f.write('// GENERADO por tools/audio/generar-efectos.py — no editar a mano.\n'
                f'// Efectos de sonido (foley CC0 de Kenney, ver tools/audio/CREDITOS.md) en MP3 mono 44,1 kHz 80 kb/s, base64. Total: {total / 1024:.1f} KB.\n'
                'export const EFECTOS = {\n' + ',\n'.join(f"  {k}: '{v}'" for k, v in datos.items()) + '\n};\n')

if __name__ == '__main__':
    main()
