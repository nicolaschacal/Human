// Genera los efectos de sonido y la música de HUMAN fuera de línea (síntesis por capas en Node).
//   node tools/audio/generar-audio.mjs [carpeta-para-wav]
// Salidas (se versionan; el build no necesita ffmpeg):
//   src/js/audio-datos.js       → efectos en MP3 (mono, 32 kHz) como base64, embebidos en el HTML
//   src/publico/musica.mp3      → loop de música (estéreo), se carga solo si la Música está encendida
// Requiere ffmpeg (libmp3lame) solo para regenerar.
// Paleta: todo en Do mayor pentatónico (C D E G A), que entra entero en Fa mayor (la tonalidad de la música),
// así los éxitos suenan como frases que suben y nunca chocan con el fondo.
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

// [nombre, categoría, función que devuelve el audio seco]
const IR = respuestaImpulso({ dur: 1.0, rt60: 0.75, predelay: 0.01, brillo0: 7000, brillo1: 1500 });
const CAT = { // nivel (rms máx. en 50 ms, dBFS) y mezcla de reverb
  ui: { rms: -31, wet: 0.05, cola: -42 }, tic: { rms: -40, wet: 0, cola: -36 }, juego: { rms: -25, wet: 0.12, cola: -46 }, error: { rms: -26, wet: 0.06, cola: -44 },
  premio: { rms: -20, wet: 0.22, cola: -50 }, sello: { rms: -22, wet: 0.1, cola: -44 }, pista: { rms: -27, wet: 0.26, cola: -46 }, paso: { rms: -29, wet: 0.16, cola: -44 }
};
const EFECTOS = [
  ['tap', 'ui', () => capa(0.15, [[marimba(f(A6), { tau: 0.045, golpe: 0.5, dur: 0.15 })]])],
  ['boton', 'ui', () => capa(0.3, [[marimba(f(G5), { tau: 0.11, dur: 0.3 })], [golpeGrave(260, 160, { dur: 0.09, tau: 0.025 }), 0, 0.5]])],
  ['pestana', 'ui', () => capa(0.35, [[kalimba(f(E6), { tau: 0.16, dur: 0.3 })], [kalimba(f(A6), { tau: 0.18, dur: 0.3 }), 0.045, 0.75]])],
  ['hojaAbre', 'ui', () => capa(0.42, [[soplo({ dur: 0.28, fc: t => 420 * Math.pow(5.5, t / 0.28), q: 1.1, forma: k => Math.pow(Math.sin(Math.PI * k), 1.5) }), 0, 1.6], [marimba(f(C6), { tau: 0.08, dur: 0.2 }), 0.17, 0.35]])],
  ['hojaCierra', 'ui', () => capa(0.38, [[soplo({ dur: 0.24, fc: t => 2300 * Math.pow(0.2, t / 0.24), q: 1.1, forma: k => Math.pow(Math.sin(Math.PI * k), 1.5) }), 0, 1.6], [marimba(f(G5), { tau: 0.08, dur: 0.2 }), 0.15, 0.3]])],
  ['interruptor1', 'ui', () => capa(0.3, [[marimba(f(G5), { tau: 0.06, dur: 0.2 })], [marimba(f(C6), { tau: 0.1, dur: 0.25 }), 0.055]])],
  ['interruptor0', 'ui', () => capa(0.3, [[marimba(f(C6), { tau: 0.05, dur: 0.2 }), 0, 0.8], [marimba(f(G5), { tau: 0.08, dur: 0.25 }), 0.055, 0.8]])],
  // Tablero: marimba de madera; la altura depende de la actividad (Trabajo Do, Reunión Mi, Pausa Sol)
  ['colocarT', 'juego', () => marimba(f(C5), { tau: 0.34, dur: 0.6 })],
  ['colocarR', 'juego', () => marimba(f(E5), { tau: 0.32, dur: 0.6 })],
  ['colocarP', 'juego', () => marimba(f(G5), { tau: 0.3, dur: 0.6 })],
  ['vaciar', 'ui', () => svf(marimba(f(G4), { tau: 0.05, golpe: 0.25, dur: 0.18 }), 'lp', 1400, 0.7)],
  ['fija', 'juego', () => capa(0.6, [[kalimba(f(C6), { tau: 0.3, dur: 0.6 }), 0, 0.8], [marimba(f(C5), { tau: 0.2, dur: 0.4 }), 0, 0.25]])],
  ['linea', 'premio', () => capa(0.9, [[kalimba(f(E6), { tau: 0.3, dur: 0.6 }), 0, 0.8], [kalimba(f(A6), { tau: 0.45, dur: 0.8 }), 0.085], [campana(f(A6), { tau: 0.35, indice: 1.2, dur: 0.7 }), 0.085, 0.18], [brillito(0.45, 0.12), 0.08]])],
  ['error', 'error', () => capa(0.4, [[golpeGrave(150, 68, { dur: 0.32, tau: 0.09, ptau: 0.035 })], [zumbido(98, { dur: 0.22, fc: 620 }), 0.012, 0.32], [svf(soplo({ dur: 0.08, tipo: 'lp', fc: 500, ataque: 0.002, tau: 0.02 }), 'lp', 500), 0, 0.8]])],
  ['pista', 'pista', () => capa(1.0, [[soplo({ dur: 0.7, fc: t => 3500 * Math.pow(2, t / 0.7), q: 2.2, forma: k => Math.pow(Math.sin(Math.PI * k), 2) }), 0, 0.45],
    [campana(f(C6), { tau: 0.5, indice: 1.0, dur: 0.9 }), 0.02, 0.45], [campana(f(G6), { tau: 0.45, indice: 0.8, dur: 0.8 }), 0.09, 0.3], [campana(f(C7), { tau: 0.4, indice: 0.6, dur: 0.7 }), 0.16, 0.18]])],
  ['nivel', 'premio', () => capa(1.8, [
    ...[C5, E5, G5, C6].map((n, k) => [marimba(f(n), { tau: 0.4, dur: 0.8 }), k * 0.075, 0.75]),
    [campana(f(E6), { tau: 0.8, dur: 1.4 }), 0.3, 0.5], [campana(f(C6), { tau: 0.9, dur: 1.4 }), 0.3, 0.45],
    [vibrafono(f(C5), { tau: 1.0, dur: 1.4, tremolo: 0.25 }), 0.3, 0.35], [vibrafono(f(G4), { tau: 1.0, dur: 1.4, tremolo: 0.25 }), 0.3, 0.25],
    [brillito(0.8, 0.12), 0.28]])],
  ['tic', 'tic', () => capa(0.05, [[soplo({ dur: 0.03, tipo: 'bp', fc: 2400, q: 2.5, ataque: 0.0005, tau: 0.004, color: 'blanco' }), 0, 1], [marimba(f(A6), { tau: 0.01, golpe: 0, dur: 0.04 }), 0, 0.6]])],
  ['sube', 'premio', () => capa(1.3, [[soplo({ dur: 0.42, fc: t => 300 * Math.pow(12, t / 0.42), q: 1.3, forma: k => Math.pow(Math.sin(Math.PI * k * 0.85), 2) }), 0, 1.4],
    ...[C6, D6, E6, G6, A6].map((n, k) => [kalimba(f(n), { tau: k === 4 ? 0.5 : 0.22, dur: 0.8 }), 0.2 + k * 0.05, 0.55 + k * 0.08]),
    [campana(f(C7), { tau: 0.5, indice: 1, dur: 0.8 }), 0.42, 0.18], [brillito(0.5, 0.1), 0.4]])],
  ['ascenso', 'premio', () => capa(2.0, [
    [marimba(f(G5), { tau: 0.15, dur: 0.3 }), 0, 0.7], [marimba(f(G5), { tau: 0.15, dur: 0.3 }), 0.1, 0.6], [marimba(f(A5), { tau: 0.15, dur: 0.3 }), 0.2, 0.65],
    ...[C6, E6, G6].map((n, k) => [campana(f(n), { tau: 0.9, dur: 1.6, indice: 1.8 }), 0.32 + k * 0.012, 0.38]),
    [marimba(f(C5), { tau: 0.5, dur: 1 }), 0.32, 0.6], [vibrafono(f(C4), { tau: 1.2, dur: 1.6, tremolo: 0.2 }), 0.32, 0.5], [vibrafono(f(E5), { tau: 1.0, dur: 1.5, tremolo: 0.2 }), 0.32, 0.3],
    [brillito(0.9, 0.14), 0.3]])],
  ['sello', 'sello', () => capa(0.4, [[golpeGrave(170, 55, { dur: 0.3, tau: 0.08 })], [soplo({ dur: 0.06, tipo: 'lp', fc: 1800, ataque: 0.001, tau: 0.015 }), 0, 0.9], [marimba(f(G4), { tau: 0.04, dur: 0.15 }), 0.004, 0.3]])],
  ['racha', 'premio', () => capa(1.3, [...[G5, C6, E6].map((n, k) => [kalimba(f(n), { tau: 0.35, dur: 0.9 }), k * 0.08, 0.75]), [campana(f(G6), { tau: 0.6, dur: 1 }), 0.24, 0.3], [brillito(0.5, 0.07), 0.22]])],
  ...[E6, G6, C7].map((n, k) => ['selloDing' + k, 'premio', () => capa(1.0, [[golpeGrave(200, 80, { dur: 0.15, tau: 0.045 }), 0, 0.45], [campana(f(n), { tau: 0.5, dur: 0.9 }), 0.01, 0.6], [kalimba(f(n), { tau: 0.3, dur: 0.6 }), 0.01, 0.35]])]),
  ['logro', 'premio', () => capa(1.5, [...[C6, E6, G6].map((n, k) => [campana(f(n), { tau: 0.55, dur: 1.1, indice: 2 }), k * 0.07, 0.55]),
    ...[C6, E6, G6].map((n, k) => [kalimba(f(n), { tau: 0.25, dur: 0.6 }), k * 0.07, 0.3]),
    [campana(f(C7), { tau: 0.6, dur: 1.1, indice: 1 }), 0.21, 0.22], [brillito(0.5, 0.09, 5500), 0.18]])],
  ['selloVacio', 'sello', () => capa(0.25, [[svf(marimba(f(G4), { tau: 0.05, golpe: 0.2, dur: 0.2 }), 'lp', 900, 0.7)], [golpeGrave(160, 90, { dur: 0.12, tau: 0.04 }), 0, 0.5]])],
  ['marca', 'error', () => capa(0.45, [[golpeGrave(130, 52, { dur: 0.35, tau: 0.11 })], [zumbido(87, { dur: 0.26, fc: 560 }), 0.03, 0.38], [soplo({ dur: 0.06, tipo: 'lp', fc: 1500, ataque: 0.001, tau: 0.015 }), 0, 0.6]])],
  ['borraMarca', 'premio', () => capa(0.9, [[soplo({ dur: 0.2, fc: t => 2600 * Math.pow(0.35, t / 0.2), q: 1, forma: k => Math.sin(Math.PI * k) }), 0, 1.1], [kalimba(f(C6), { tau: 0.25, dur: 0.6 }), 0.08, 0.7], [kalimba(f(G6), { tau: 0.4, dur: 0.7 }), 0.16, 0.6]])],
  // Una nota por compañero que pasás en la tabla (sube por la pentatónica)
  ...[C6, D6, E6, G6, A6].map((n, k) => ['paso' + k, 'paso', () => kalimba(f(n), { tau: 0.2, dur: 0.45 })])
];

// Recorta la cola por debajo de "cola" dB del pico (lo que ya no se oye a ese volumen), con fundido
function recortar(x, cola = -50) {
  let p = 0; for (const v of x) p = Math.max(p, Math.abs(v));
  const u = p * gan(cola);
  let fin = x.length - 1; while (fin > 0 && Math.abs(x[fin]) < u) fin--;
  const y = x.slice(0, Math.min(x.length, fin + Math.round(0.01 * SR)));
  const fade = Math.min(Math.round(0.06 * SR), y.length >> 2);
  for (let i = 0; i < fade && i < y.length; i++) y[y.length - 1 - i] *= i / fade;
  return y;
}

const datos = {};
const informe = [];
let totalBytes = 0;
for (const [nombre, cat, fn] of EFECTOS) {
  const c = CAT[cat];
  let seco = dc(fn());
  let y = seco;
  if (c.wet) {
    const h = convolucionar(seco, IR);
    y = new Float32Array(h.length);
    for (let i = 0; i < h.length; i++) y[i] = (seco[i] || 0) + h[i] * c.wet;
  }
  y = recortar(svf(y, 'lp', 10000, 0.6), c.cola);
  // Volumen: nivel por categoría (rms en 50 ms) y techo de pico en −4 dBFS
  const m = medir(y);
  let g = gan(c.rms - m.rmsMax);
  if (m.pico + 20 * Math.log10(g) > -4) g = gan(-4 - m.pico);
  for (let i = 0; i < y.length; i++) y[i] *= g;
  const wavIn = join(TMP, nombre + '.wav'), mp3 = join(TMP, nombre + '.mp3');
  writeFileSync(wavIn, wav([y]));
  if (SALIDA_WAV) writeFileSync(join(SALIDA_WAV, 'efectos', nombre + '.wav'), wav([y]));
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', wavIn, '-ac', '1', '-ar', '32000', '-c:a', 'libmp3lame', '-b:a', '40k', mp3]);
  const b = readFileSync(mp3);
  totalBytes += b.length;
  datos[nombre] = b.toString('base64');
  const mf = medir(y);
  informe.push(`${nombre.padEnd(13)} ${cat.padEnd(7)} ${mf.dur.toFixed(2)} s  pico ${mf.pico.toFixed(1)} dBFS  rms50 ${mf.rmsMax.toFixed(1)}  centroide ${Math.round(centroide(y))} Hz  ${(b.length / 1024).toFixed(1)} KB`);
}
console.log(informe.join('\n'));
console.log(`Efectos: ${EFECTOS.length}, ${(totalBytes / 1024).toFixed(1)} KB en MP3`);

writeFileSync(join(RAIZ, 'src', 'js', 'audio-datos.js'),
  `// GENERADO por tools/audio/generar-audio.mjs — no editar a mano.\n// Efectos de sonido en MP3 (mono, 32 kHz, 40 kb/s) en base64. Total: ${(totalBytes / 1024).toFixed(1)} KB.\n` +
  `export const EFECTOS = {\n${Object.entries(datos).map(([k, v]) => `  ${k}: '${v}'`).join(',\n')}\n};\n`);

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
mkdirSync(join(RAIZ, 'src', 'publico'), { recursive: true });
const mp3 = join(RAIZ, 'src', 'publico', 'musica.mp3');
execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', mw, '-ar', '32000', '-c:a', 'libmp3lame', '-b:a', '64k', '-joint_stereo', '1', mp3]);
console.log(`musica.mp3: ${(readFileSync(mp3).length / 1024).toFixed(1)} KB · loop ${L} s`);
writeFileSync(join(RAIZ, 'src', 'js', 'audio-musica.js'), `// GENERADO por tools/audio/generar-audio.mjs — no editar a mano.\nexport const MUSICA = { archivo: 'musica.mp3', loop: ${L}, inicio: 0.3 };\n`);
