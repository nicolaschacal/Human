// Efectos de sonido sintetizados con WebAudio (sin archivos). Cortos, suaves y alegres.
// - iOS exige crear/reanudar el AudioContext dentro de un gesto: iniciarSonido() escucha el primero.
// - Respeta el ajuste "Sonidos". "Música" controla un pad ambiental muy suave (apagado por defecto).
// Uso: sonar('colocar', 'T') · sonar('error') · ver la lista SONIDOS abajo.
import { ajuste, suscribirAjustes } from './ajustes.js';

let ctx = null, salida = null, ruidoBuf = null;
let listo = false;

function crearContexto() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  try {
    ctx = new AC();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.knee.value = 12; comp.ratio.value = 4;
    salida = ctx.createGain();
    salida.gain.value = 0.9;
    salida.connect(comp); comp.connect(ctx.destination);
  } catch (e) { ctx = null; }
  return ctx;
}

function desbloquear() {
  const c = crearContexto();
  if (!c) return;
  if (c.state === 'suspended') c.resume().catch(() => {});
  try { // buffer mudo: "despierta" la salida en iOS
    const b = c.createBuffer(1, 1, 22050), s = c.createBufferSource();
    s.buffer = b; s.connect(c.destination); s.start(0);
  } catch (e) { /* nada */ }
  if (!listo) {
    listo = true;
    if (ajuste('musica')) musica(true);
  }
}

export function iniciarSonido() {
  const uno = () => {
    desbloquear();
    if (ctx && ctx.state !== 'suspended') ['pointerdown', 'touchend', 'keydown'].forEach(t => document.removeEventListener(t, uno, true));
  };
  ['pointerdown', 'touchend', 'keydown'].forEach(t => document.addEventListener(t, uno, true));
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) ctx.suspend().catch(() => {});
    else if (listo) ctx.resume().catch(() => {});
  });
  suscribirAjustes((clave, valor) => { if (clave === 'musica') musica(valor); });
}

// ---------- Primitivas ----------
function tono({ f, f2 = f, t = 0, dur = 0.12, tipo = 'sine', vol = 0.1, ataque = 0.006, destino = null }) {
  const c = ctx, t0 = c.currentTime + t;
  const o = c.createOscillator(), g = c.createGain();
  o.type = tipo;
  o.frequency.setValueAtTime(f, t0);
  if (f2 !== f) o.frequency.exponentialRampToValueAtTime(f2, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + ataque);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(destino || salida);
  o.start(t0); o.stop(t0 + dur + 0.03);
}

// Campanita: fundamental + armónico suave (suena a "ding" de juego)
function campana(f, t = 0, dur = 0.28, vol = 0.09) {
  tono({ f, t, dur, vol, tipo: 'sine' });
  tono({ f: f * 2, t, dur: dur * 0.6, vol: vol * 0.28, tipo: 'sine' });
  tono({ f: f * 3.01, t, dur: dur * 0.3, vol: vol * 0.1, tipo: 'triangle' });
}

function ruido({ t = 0, dur = 0.25, vol = 0.06, f1 = 600, f2 = 3000, q = 0.9 }) {
  const c = ctx, t0 = c.currentTime + t;
  if (!ruidoBuf) {
    ruidoBuf = c.createBuffer(1, c.sampleRate * 0.6, c.sampleRate);
    const d = ruidoBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const s = c.createBufferSource(), bp = c.createBiquadFilter(), g = c.createGain();
  s.buffer = ruidoBuf;
  bp.type = 'bandpass'; bp.Q.value = q;
  bp.frequency.setValueAtTime(f1, t0);
  bp.frequency.exponentialRampToValueAtTime(f2, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + dur * 0.35);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  s.connect(bp); bp.connect(g); g.connect(salida);
  s.start(t0); s.stop(t0 + dur + 0.02);
}

// Notas (Hz)
const N = { G4: 392, A4: 440, C5: 523.25, D5: 587.33, E5: 659.25, G5: 783.99, A5: 880, C6: 1046.5, D6: 1174.7, E6: 1318.5, G6: 1568, C7: 2093 };
const ALTURA_ACT = { T: N.C5, R: N.E5, P: N.G5 };

let ultimoTic = 0;
const SONIDOS = {
  // Interfaz
  tap: () => tono({ f: 1400, f2: 1000, dur: 0.035, vol: 0.05, tipo: 'sine' }),
  boton: () => { tono({ f: 520, f2: 380, dur: 0.06, vol: 0.07, tipo: 'triangle' }); tono({ f: 2200, dur: 0.02, vol: 0.02 }); },
  pestana: () => { tono({ f: 660, f2: 990, dur: 0.07, vol: 0.06, tipo: 'sine' }); tono({ f: 1320, t: 0.03, dur: 0.06, vol: 0.025 }); },
  hojaAbre: () => ruido({ dur: 0.22, vol: 0.035, f1: 500, f2: 2600 }),
  hojaCierra: () => ruido({ dur: 0.2, vol: 0.03, f1: 2400, f2: 450 }),
  interruptor: (on) => tono({ f: on ? 880 : 620, f2: on ? 1180 : 460, dur: 0.07, vol: 0.06, tipo: 'triangle' }),
  // Tablero
  colocar: (v) => {
    const f = ALTURA_ACT[v] || N.C5;
    tono({ f: f * 1.5, f2: f, dur: 0.11, vol: 0.09, tipo: 'triangle', ataque: 0.003 });
    tono({ f: f * 2, dur: 0.05, vol: 0.025, tipo: 'sine' });
  },
  vaciar: () => tono({ f: 420, f2: 300, dur: 0.06, vol: 0.04, tipo: 'sine' }),
  fija: () => campana(N.C6, 0, 0.18, 0.045),
  linea: () => { campana(N.E6, 0, 0.2, 0.07); campana(N.A5 * 2, 0.09, 0.32, 0.08); },
  error: () => {
    tono({ f: 150, f2: 120, dur: 0.24, vol: 0.06, tipo: 'sawtooth' });
    tono({ f: 153, f2: 118, dur: 0.24, vol: 0.05, tipo: 'square' });
    tono({ f: 300, f2: 240, dur: 0.12, vol: 0.03, tipo: 'sine' });
  },
  pista: () => [N.E6, N.G6, N.C7, N.G6 * 1.5].forEach((f, k) => tono({ f, t: k * 0.055, dur: 0.16, vol: 0.045, tipo: 'sine' })),
  nivel: () => {
    [N.C5, N.E5, N.G5, N.C6].forEach((f, k) => campana(f, k * 0.085, 0.3, 0.08));
    campana(N.E6, 0.36, 0.6, 0.07);
    tono({ f: N.G5, t: 0.36, dur: 0.6, vol: 0.03, tipo: 'triangle' });
  },
  // Contadores y liga
  tic: () => {
    const ahora = performance.now();
    if (ahora - ultimoTic < 55) return;
    ultimoTic = ahora;
    tono({ f: 2400 + Math.random() * 300, dur: 0.018, vol: 0.018, tipo: 'sine', ataque: 0.002 });
  },
  sube: () => { ruido({ dur: 0.38, vol: 0.05, f1: 350, f2: 3800, q: 1.2 }); campana(N.A5 * 2, 0.34, 0.4, 0.07); },
  ascenso: () => {
    [[N.G4, 0], [N.C5, 0.11], [N.E5, 0.22]].forEach(([f, t]) => tono({ f, t, dur: 0.14, vol: 0.07, tipo: 'triangle' }));
    tono({ f: N.G5, t: 0.33, dur: 0.55, vol: 0.08, tipo: 'triangle' });
    campana(N.C6, 0.33, 0.6, 0.05);
  },
  sello: () => { tono({ f: 180, f2: 70, dur: 0.16, vol: 0.12, tipo: 'sine' }); ruido({ dur: 0.07, vol: 0.04, f1: 2000, f2: 900 }); campana(N.E6, 0.06, 0.25, 0.04); },
  racha: () => { campana(N.G5, 0, 0.25, 0.07); campana(N.C6, 0.09, 0.3, 0.07); campana(N.E6, 0.18, 0.5, 0.07); ruido({ t: 0.16, dur: 0.3, vol: 0.03, f1: 3000, f2: 6000 }); },
  // Sellos de la victoria: un "ding" por sello ganado, cada uno un poco más agudo (k = 0, 1, 2).
  // Los que faltan suenan apagados (golpe sordo, sin campana).
  selloDing: (k = 0) => {
    const f = [N.E6, N.G6, N.C7][Math.max(0, Math.min(2, k))];
    tono({ f: 200, f2: 90, dur: 0.1, vol: 0.07, tipo: 'sine' });
    campana(f, 0.02, 0.42, 0.075);
    tono({ f: f * 1.5, t: 0.05, dur: 0.12, vol: 0.02, tipo: 'sine' });
  },
  // Logro desbloqueado: arpegio brillante (C–E–G–C) + destello
  logro: () => { [N.C6, N.E6, N.G6, N.C7].forEach((f, k) => campana(f, k * 0.075, 0.42, 0.06)); ruido({ t: 0.22, dur: 0.35, vol: 0.025, f1: 3500, f2: 7000 }); },
  selloVacio: () => tono({ f: 240, f2: 150, dur: 0.09, vol: 0.05, tipo: 'triangle' }),
  // Marcas del legajo: marca nueva (zumbido de error + golpe de sello) y marca borrada (sube alegre)
  marca: () => {
    tono({ f: 180, f2: 80, dur: 0.14, vol: 0.1, tipo: 'sine' });
    tono({ f: 146, f2: 116, dur: 0.22, vol: 0.05, tipo: 'sawtooth', t: 0.03 });
    tono({ f: 150, f2: 118, dur: 0.22, vol: 0.04, tipo: 'square', t: 0.03 });
  },
  borraMarca: () => { ruido({ dur: 0.18, vol: 0.03, f1: 2600, f2: 900 }); tono({ f: N.C5, f2: N.G5, t: 0.08, dur: 0.12, vol: 0.06, tipo: 'sine' }); campana(N.C6, 0.18, 0.3, 0.07); }
};

export function sonar(nombre, arg) {
  if (!ajuste('sonidos') || !ctx || !listo || ctx.state !== 'running') return;
  const fn = SONIDOS[nombre];
  if (!fn) return;
  try { fn(arg); } catch (e) { /* un sonido nunca rompe el juego */ }
}

// ---------- Música: pad ambiental sintetizado, muy suave ----------
// Cuatro acordes que cambian lento; cada voz son dos senos apenas desafinados detrás de un pasabajos.
const ACORDES = [[261.6, 329.6, 392.0, 493.9], [220.0, 261.6, 329.6, 392.0], [174.6, 220.0, 261.6, 329.6], [196.0, 246.9, 293.7, 392.0]];
let pad = null;

function musica(encender) {
  if (!ctx || !listo) return;
  if (encender && !pad) {
    const g = ctx.createGain(), lp = ctx.createBiquadFilter();
    g.gain.value = 0.0001;
    lp.type = 'lowpass'; lp.frequency.value = 700; lp.Q.value = 0.4;
    lp.connect(g); g.connect(salida);
    const voces = [];
    ACORDES[0].forEach(f => [-4, 4].forEach(cents => {
      const o = ctx.createOscillator();
      o.type = 'sine'; o.frequency.value = f; o.detune.value = cents;
      const gv = ctx.createGain(); gv.gain.value = 0.12;
      o.connect(gv); gv.connect(lp); o.start();
      voces.push(o);
    }));
    g.gain.setTargetAtTime(0.05, ctx.currentTime, 1.5);
    let k = 0;
    const iv = setInterval(() => {
      k = (k + 1) % ACORDES.length;
      voces.forEach((o, i) => o.frequency.setTargetAtTime(ACORDES[k][i >> 1], ctx.currentTime, 1.2));
    }, 7000);
    pad = { g, voces, iv };
  } else if (!encender && pad) {
    const { g, voces, iv } = pad;
    pad = null;
    clearInterval(iv);
    g.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.4);
    setTimeout(() => voces.forEach(o => { try { o.stop(); } catch (e) { /* nada */ } }), 2000);
  }
}
