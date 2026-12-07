// Genera la música de HUMAN fuera de línea (síntesis por capas en Node).
// (Los efectos los genera tools/audio/generar-efectos.py a partir de foley CC0.)
//   node tools/audio/generar-audio.mjs [carpeta-para-wav]
// Salidas (se versionan; el build no necesita ffmpeg):
//   src/js/audio-musica.js      → loop de música (estéreo, embebido), se decodifica solo si la Música está encendida
// Requiere ffmpeg (libmp3lame) solo para regenerar.
import { writeFileSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import {
  SR, midi, gan, nuevo, mezclar, svf, dc, marimba, kalimba, vibrafono, campana, soplo, golpeGrave, zumbido,
  rhodes, bajo, convolucionar, respuestaImpulso, medir, centroide, wav, azar
} from './dsp.mjs';

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const SALIDA_WAV = process.argv[2] || null;
const TMP = join(tmpdir(), 'human-audio');
rmSync(TMP, { recursive: true, force: true });
mkdirSync(TMP, { recursive: true });
if (SALIDA_WAV) mkdirSync(join(SALIDA_WAV, 'efectos'), { recursive: true });

// Notas (pentatónica de Do)
const C4 = 60, G4 = 67, C5 = 72, D5 = 74, E5 = 76, G5 = 79, A5 = 81, C6 = 84, D6 = 86, E6 = 88, G6 = 91, A6 = 93, C7 = 96;
const f = midi;
const capa = (largo, partes) => { const y = nuevo(largo); for (const [x, t = 0, g = 1] of partes) mezclar(y, x, t, g); return y; };
const brillito = (dur, g = 1, fc = 6000) => soplo({ dur, tipo: 'hp', fc, q: 0.7, forma: k => Math.pow(Math.sin(Math.PI * Math.min(1, k)), 2) * (1 - k) }).map(v => v * g);

// Los efectos de sonido ya no se sintetizan acá: salen de foley CC0 real (tools/audio/generar-efectos.py).

// ---------- MÚSICA: lounge de ascensor/oficina (bossa suave, Fa mayor, 120 bpm, 16 compases) ----------
// Loop perfecto: todo se escribe en circular (las colas vuelven al principio) y las modulaciones
// (trémolo, paneo) tienen un número entero de ciclos dentro del loop.
const BPM = 120, PULSO = 60 / BPM, COMPAS = 4 * PULSO, COMPASES = 16;
const L = COMPASES * COMPAS;
const N = Math.round(L * SR);
const ciclo = hz => Math.round(hz * L) / L;
const izq = new Float32Array(N), der = new Float32Array(N);
const envioL = new Float32Array(N), envioR = new Float32Array(N);
const r = azar(99);
const humano = (s = 0.006) => (r() - 0.5) * 2 * s;
function poner(x, t, g, pan = 0, rev = 0.2) {
  const gl = g * Math.cos((pan + 1) * Math.PI / 4), gr = g * Math.sin((pan + 1) * Math.PI / 4);
  mezclar(izq, x, t, gl, true); mezclar(der, x, t, gr, true);
  if (rev) { mezclar(envioL, x, t, gl * rev, true); mezclar(envioR, x, t, gr * rev, true); }
}
// Acordes: [bajo (midi), voces sin fundamental]
const AC = {
  Fmaj9: [41, [57, 60, 64, 67]], Dm9: [38, [53, 57, 60, 64]], Gm9: [43, [53, 57, 58, 62]], C13: [36, [58, 62, 64, 69]],
  Am7: [45, [55, 60, 64, 67]], D9: [38, [60, 64, 66, 69]], Bbmaj9: [46, [57, 60, 62, 65]], Bbm6: [46, [55, 58, 61, 65]]
};
const PROG = ['Fmaj9', 'Dm9', 'Gm9', 'C13', 'Fmaj9', 'Dm9', 'Gm9', 'C13', 'Am7', 'Dm9', 'Bbmaj9', 'Bbm6', 'Am7', 'D9', 'Gm9', 'C13'];
// Rhodes: comping de bossa (en corcheas), alterna dos compases
const COMP = [[[0, 1.4, 0.62], [1.5, 1.2, 0.5], [3, 0.9, 0.48]], [[1, 1.0, 0.52], [2.5, 1.4, 0.55]]];
// Rhodes con trémolo estéreo (paneo lento, entero en el loop)
const trem = ciclo(4.2);
const rhL = new Float32Array(N), rhR = new Float32Array(N);
PROG.forEach((nombre, c) => {
  const [raiz, voces] = AC[nombre];
  const t0 = c * COMPAS;
  for (const [b, d, v] of COMP[c % 2]) {
    voces.forEach((n, k) => {
      const x = rhodes(f(n), { dur: d * PULSO, vel: v * (0.85 + 0.15 * r()), total: d * PULSO + 1.2 });
      const t = t0 + b * PULSO + humano(0.004) + k * 0.004; // rasgueo mínimo
      mezclar(rhL, x, t, 0.16, true); mezclar(rhR, x, t, 0.16, true);
    });
  }
  // Bajo bossa: fundamental (1), quinta (2y), quinta (3), fundamental (4y)
  const quinta = raiz + 7 > 50 ? raiz - 5 : raiz + 7;
  for (const [b, n, d, v] of [[0, raiz, 1.4, 0.95], [1.5, quinta, 0.45, 0.6], [2, quinta, 1.4, 0.85], [3.5, raiz, 0.45, 0.55]]) {
    poner(bajo(f(n), { dur: d * PULSO, vel: v }), t0 + b * PULSO + humano(0.003), 0.3, 0, 0.04);
  }
});
for (let i = 0; i < N; i++) {
  const s = Math.sin(2 * Math.PI * trem * i / SR) * 0.22;
  izq[i] += rhL[i] * (1 + s); der[i] += rhR[i] * (1 - s);
  envioL[i] += rhL[i] * 0.22; envioR[i] += rhR[i] * 0.22;
}
// Vibráfono: melodía chiquita y tranquila (corporativa, un poco cómica)
const MEL = [
  [0, 1, 69, .5], [0, 1.5, 72, .5], [0, 2, 76, 1.5],
  [1, .5, 74, .5], [1, 1, 72, .5], [1, 1.5, 69, 2],
  [2, 1, 70, .5], [2, 1.5, 74, .5], [2, 2, 77, 1.5],
  [3, 0, 76, 1], [3, 1, 74, .5], [3, 1.5, 69, 2],
  [4, 1, 72, .5], [4, 1.5, 76, .5], [4, 2, 79, 1.5],
  [5, .5, 77, .5], [5, 1, 76, .5], [5, 1.5, 74, 2],
  [6, 1, 74, .5], [6, 1.5, 77, .5], [6, 2, 81, 1], [6, 3, 79, 1],
  [7, 0, 76, 3],
  [8, 1, 76, .5], [8, 1.5, 79, .5], [8, 2, 81, 1.5],
  [9, .5, 77, .5], [9, 1, 76, .5], [9, 1.5, 72, 2],
  [10, 1, 74, .5], [10, 1.5, 77, .5], [10, 2, 81, 1.5],
  [11, 0, 79, 1], [11, 1, 77, .5], [11, 1.5, 73, 2],
  [12, 1, 72, .5], [12, 1.5, 76, .5], [12, 2, 79, 1.5],
  [13, .5, 78, .5], [13, 1, 76, .5], [13, 1.5, 74, 2],
  [14, 1, 74, .5], [14, 1.5, 77, .5], [14, 2, 74, 1], [14, 3, 72, 1],
  [15, 0, 70, 1], [15, 1, 69, .5], [15, 2, 67, 2]
];
const motor = ciclo(5.2);
for (const [c, b, n, d] of MEL) {
  const t = c * COMPAS + b * PULSO + humano(0.005);
  const x = vibrafono(f(n), { dur: Math.min(2.4, d * PULSO + 1.4), tau: 1.1, tremolo: 0, golpe: 0.08 });
  // Apagador: corta suave al terminar la nota (+ un poco de pedal)
  const fin = Math.round((d * PULSO + 0.25) * SR);
  for (let i = fin; i < x.length; i++) x[i] *= Math.exp(-(i - fin) / SR / 0.12);
  // Trémolo del motor sincronizado al loop: se aplica según el tiempo absoluto
  const o = Math.round(t * SR);
  for (let i = 0; i < x.length; i++) x[i] *= 1 - 0.28 * (0.5 + 0.5 * Math.sin(2 * Math.PI * motor * (o + i) / SR));
  poner(x, t, 0.085 * (0.9 + 0.2 * r()), 0.28, 0.4);
}
// Percusión: shaker en semicorcheas, escobilla en 2 y 4, aro (cross-stick) de bossa, bombo muy suave
const shaker = (v) => soplo({ dur: 0.09, tipo: 'bp', fc: 6500, q: 0.8, ataque: 0.008, tau: 0.03, color: 'blanco' }).map(s => s * v);
const escobilla = () => soplo({ dur: 0.32, tipo: 'bp', fc: 3200, q: 0.6, ataque: 0.03, tau: 0.09 });
const aro = () => { const a = soplo({ dur: 0.06, tipo: 'bp', fc: 1750, q: 5, ataque: 0.0005, tau: 0.012, color: 'blanco' }); const b = golpeGrave(900, 780, { dur: 0.06, tau: 0.012 }); for (let i = 0; i < a.length; i++) a[i] = a[i] * 1.6 + b[i] * 0.35; return a; };
const bombo = () => golpeGrave(110, 48, { dur: 0.35, tau: 0.14, ptau: 0.025 });
const ACENTO = [0.5, 0.22, 0.8, 0.3];
const ARO = [[0, 0], [0, 1.5], [0, 3], [1, 1], [1, 2.5]]; // clave de bossa en 2 compases
for (let c = 0; c < COMPASES; c++) {
  const t0 = c * COMPAS;
  for (let s = 0; s < 16; s++) poner(shaker(ACENTO[s % 4] * (0.85 + 0.3 * r())), t0 + s * PULSO / 4 + humano(0.004), 0.05, 0.45, 0.12);
  for (const b of [1, 3]) poner(escobilla(), t0 + b * PULSO + humano(0.006), 0.05, -0.2, 0.2);
  for (const [cc, b] of ARO) if (c % 2 === cc) poner(aro(), t0 + b * PULSO + humano(0.003), 0.07, -0.35, 0.18);
  for (const b of [0, 2.5, 3]) poner(bombo(), t0 + b * PULSO, b === 0 ? 0.22 : 0.12, 0, 0);
}
// Reverb estéreo (dos respuestas decorrelacionadas), en circular
const irL = respuestaImpulso({ dur: 2.0, rt60: 1.6, predelay: 0.018, brillo0: 6500, brillo1: 1200, semilla: 21 });
const irR = respuestaImpulso({ dur: 2.0, rt60: 1.6, predelay: 0.022, brillo0: 6500, brillo1: 1200, semilla: 42 });
const revL = convolucionar(envioL, irL, true), revR = convolucionar(envioR, irR, true);
let L2 = new Float32Array(N), R2 = new Float32Array(N);
for (let i = 0; i < N; i++) { L2[i] = izq[i] + revL[i] * 0.55; R2[i] = der[i] + revR[i] * 0.55; }
// Calidez: pasabajos suave del bus y fuera DC
L2 = dc(svf(L2, 'lp', 9500, 0.6)); R2 = dc(svf(R2, 'lp', 9500, 0.6));
// Nivel: rms ~ −19 dBFS, pico ≤ −3 dBFS (compresión suave de picos con tanh)
const mm = medir(L2), mr = medir(R2);
let g = gan(-19 - Math.max(mm.rms, mr.rms));
for (let i = 0; i < N; i++) { L2[i] = Math.tanh(L2[i] * g * 1.2) / 1.2; R2[i] = Math.tanh(R2[i] * g * 1.2) / 1.2; }
const pk = Math.max(...[L2, R2].map(x => x.reduce((a, v) => Math.max(a, Math.abs(v)), 0)));
if (pk > gan(-3)) { const k = gan(-3) / pk; for (let i = 0; i < N; i++) { L2[i] *= k; R2[i] *= k; } }
console.log(`Música: ${L.toFixed(2)} s, L ${JSON.stringify(medir(L2))}, centroide ${Math.round(centroide(L2.subarray(0, 1 << 16)))} Hz`);
// Archivo: loop + 0,75 s del principio (la app hace loopStart = 0,3 s, loopEnd = 0,3 s + L: inmune al relleno del MP3)
const EXTRA = Math.round(0.75 * SR);
const conCola = x => { const y = new Float32Array(N + EXTRA); y.set(x); y.set(x.subarray(0, EXTRA), N); return y; };
const mw = join(TMP, 'musica.wav');
writeFileSync(mw, wav([conCola(L2), conCola(R2)]));
if (SALIDA_WAV) {
  // Para escuchar: dos vueltas seguidas del loop
  const dos = x => { const y = new Float32Array(2 * N); y.set(x); y.set(x, N); return y; };
  writeFileSync(join(SALIDA_WAV, 'musica-lounge-2-vueltas.wav'), wav([dos(L2), dos(R2)]));
}
// La música va embebida en el bundle (base64), igual que los efectos: en iOS el fetch() del archivo
// suelto fallaba en silencio y no sonaba. 44,1 kHz porque es la frecuencia que mejor decodifica Safari.
const mp3 = join(TMP, 'musica.mp3');
execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', mw, '-ar', '44100', '-c:a', 'libmp3lame', '-b:a', '64k', '-joint_stereo', '1', mp3]);
const b64 = readFileSync(mp3).toString('base64');
console.log(`musica: ${(readFileSync(mp3).length / 1024).toFixed(1)} KB · loop ${L} s`);
writeFileSync(join(RAIZ, 'src', 'js', 'audio-musica.js'), `// GENERADO por tools/audio/generar-audio.mjs — no editar a mano.\n// Música lounge en loop: MP3 estéreo 44,1 kHz 64 kb/s, base64.\nexport const MUSICA = { loop: ${L}, inicio: 0.3, b64: '${b64}' };\n`);
