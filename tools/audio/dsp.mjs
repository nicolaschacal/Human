// DSP mínimo para sintetizar los sonidos y la música de HUMAN fuera de línea (Node, sin dependencias).
// Todo trabaja con Float32Array a 44,1 kHz. Lo usa tools/audio/generar-audio.mjs.
export const SR = 44100;
export const midi = n => 440 * Math.pow(2, (n - 69) / 12);
export const db = x => 20 * Math.log10(Math.max(1e-12, x));
export const gan = d => Math.pow(10, d / 20);

// Ruido determinístico (para que cada build dé exactamente el mismo audio)
export function azar(semilla = 1) {
  let s = semilla >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}
const rnd = azar(12345);
export const ruidoBlanco = () => rnd() * 2 - 1;

export const nuevo = seg => new Float32Array(Math.max(1, Math.ceil(seg * SR)));
// Suma src en dst a partir de t (segundos), con ganancia. Si circular, lo que se pasa vuelve al principio.
export function mezclar(dst, src, t = 0, g = 1, circular = false) {
  const o = Math.round(t * SR), n = dst.length;
  for (let i = 0; i < src.length; i++) {
    let j = o + i;
    if (circular) j = ((j % n) + n) % n; else if (j < 0 || j >= n) continue;
    dst[j] += src[i] * g;
  }
  return dst;
}

// Filtro de variables de estado TPT (Zavalishin): estable con la frecuencia modulada.
// tipo: 'lp' | 'bp' | 'hp'. fc puede ser número o función del tiempo (s).
export function svf(x, tipo, fc, q = 0.707) {
  const y = new Float32Array(x.length);
  let ic1 = 0, ic2 = 0;
  const fija = typeof fc === 'number';
  let g = 0, k = 1 / q, a1 = 0, a2 = 0, a3 = 0;
  const coef = f => {
    g = Math.tan(Math.PI * Math.min(f, SR * 0.49) / SR);
    a1 = 1 / (1 + g * (g + k)); a2 = g * a1; a3 = g * a2;
  };
  if (fija) coef(fc);
  for (let i = 0; i < x.length; i++) {
    if (!fija && (i & 15) === 0) coef(fc(i / SR));
    const v3 = x[i] - ic2, v1 = a1 * ic1 + a2 * v3, v2 = ic2 + a2 * ic1 + a3 * v3;
    ic1 = 2 * v1 - ic1; ic2 = 2 * v2 - ic2;
    y[i] = tipo === 'lp' ? v2 : tipo === 'bp' ? v1 : x[i] - k * v1 - v2;
  }
  return y;
}
// Pasaaltos de un polo (saca DC)
export function dc(x, f = 25) {
  const a = Math.exp(-2 * Math.PI * f / SR);
  let px = 0, py = 0;
  for (let i = 0; i < x.length; i++) { const v = x[i] - px + a * py; px = x[i]; py = v; x[i] = v; }
  return x;
}

// Fundido final (coseno, 40 ms): ninguna voz termina de golpe (evita clics al cortar la cola)
export function terminar(y, seg = 0.04) {
  const m = Math.min(y.length, Math.round(seg * SR));
  for (let i = 0; i < m; i++) y[y.length - 1 - i] *= 0.5 - 0.5 * Math.cos(Math.PI * i / m);
  return y;
}

// ---------- Voces ----------
// Modal (marimba, vibráfono, kalimba, madera): parciales [razón, amplitud, tau(s)] + golpe de maza (ruido filtrado).
export function modal(f, { parciales, dur = 1, ataque = 0.0015, golpe = 0.25, golpeF = null, golpeQ = 1.2, golpeTau = 0.004,
  caida = 0, caidaTau = 0.012, tremolo = 0, tremoloF = 5.5, fase = 0, detune = 0 }) {
  const n = Math.ceil(dur * SR), y = new Float32Array(n);
  for (const [r, a, tau, ph = 0] of parciales) {
    const fr = f * r * Math.pow(2, detune / 1200);
    if (fr > SR * 0.45) continue;
    let p = ph + fase;
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      const fi = fr * (1 + caida * Math.exp(-t / caidaTau));
      p += 2 * Math.PI * fi / SR;
      const env = (1 - Math.exp(-t / ataque)) * Math.exp(-t / tau);
      if (env < 1e-6 && t > 0.05) break;
      y[i] += a * env * Math.sin(p);
    }
  }
  if (golpe > 0) {
    const m = Math.ceil(0.04 * SR), r = new Float32Array(m);
    for (let i = 0; i < m; i++) r[i] = ruidoBlanco() * Math.exp(-i / SR / golpeTau);
    const b = svf(r, 'bp', golpeF || Math.min(f * 3, 6000), golpeQ);
    for (let i = 0; i < m && i < n; i++) y[i] += b[i] * golpe;
  }
  if (tremolo) for (let i = 0; i < n; i++) y[i] *= 1 - tremolo * (0.5 + 0.5 * Math.sin(2 * Math.PI * tremoloF * i / SR));
  return terminar(y, Math.min(0.12, dur * 0.25));
}
export const marimba = (f, o = {}) => modal(f, {
  dur: o.dur || 0.9,
  parciales: [[1, 1, (o.tau || 0.42) * Math.pow(440 / f, 0.35)], [3.99, 0.32, 0.07], [9.86, 0.08, 0.022], [2.0, 0.05, 0.12]],
  golpe: o.golpe ?? 0.35, golpeF: Math.min(f * 2.4, 5000), caida: 0.012, ...o
});
export const kalimba = (f, o = {}) => modal(f, {
  dur: o.dur || 1.2,
  parciales: [[1, 1, (o.tau || 0.55) * Math.pow(523 / f, 0.25)], [5.95, 0.18, 0.05], [3.01, 0.04, 0.1], [8.9, 0.035, 0.02]],
  golpe: o.golpe ?? 0.22, golpeF: Math.min(f * 4, 7000), golpeQ: 2, caida: 0.006, ...o
});
export const vibrafono = (f, o = {}) => modal(f, {
  dur: o.dur || 2.2,
  parciales: [[1, 1, o.tau || 1.6], [4.0, 0.18, 0.28], [10.0, 0.03, 0.05]],
  golpe: 0.12, golpeF: Math.min(f * 3, 5000), ataque: 0.002, ...o
});
// Campana FM (celesta/glockenspiel suave): portadora 1, moduladora 3.5 con índice que cae rápido.
// Dos voces apenas desafinadas (coro) para que no suene a oscilador pelado.
export function campana(f, { dur = 1.2, tau = 0.6, indice = 2.2, indiceTau = 0.06, razon = 3.5, ataque = 0.002, brillo = 0.18 } = {}) {
  const n = Math.ceil(dur * SR), y = new Float32Array(n);
  for (const [cents, a] of [[-3, 0.5], [3, 0.5]]) {
    const fc = f * Math.pow(2, cents / 1200);
    let pc = rnd() * 6.28, pm = rnd() * 6.28, p2 = 0;
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      pm += 2 * Math.PI * fc * razon / SR;
      pc += 2 * Math.PI * fc / SR;
      p2 += 2 * Math.PI * fc * 2.0 / SR;
      const I = indice * Math.exp(-t / indiceTau) + 0.15;
      const env = (1 - Math.exp(-t / ataque)) * Math.exp(-t / tau);
      y[i] += a * env * (Math.sin(pc + I * Math.sin(pm)) + brillo * Math.exp(-t / (tau * 0.35)) * Math.sin(p2));
    }
  }
  return terminar(svf(y, 'lp', Math.min(9000, f * 6), 0.6), Math.min(0.15, dur * 0.25));
}
// Ruido filtrado con barrido (soplido, brillo, papel). fc: número o función.
export function soplo({ dur = 0.3, tipo = 'bp', fc = 1500, q = 0.9, ataque = 0.05, tau = null, forma = null, color = 'rosa' }) {
  const n = Math.ceil(dur * SR), r = new Float32Array(n);
  let b0 = 0, b1 = 0, b2 = 0;
  for (let i = 0; i < n; i++) {
    const w = ruidoBlanco();
    if (color === 'rosa') { b0 = 0.99765 * b0 + w * 0.099; b1 = 0.963 * b1 + w * 0.2965; b2 = 0.57 * b2 + w * 1.0527; r[i] = (b0 + b1 + b2 + w * 0.1848) * 0.25; } else r[i] = w;
  }
  const y = svf(r, tipo, fc, q);
  for (let i = 0; i < n; i++) {
    const t = i / SR, k = t / dur;
    const env = forma ? forma(k) : (1 - Math.exp(-t / ataque)) * (tau ? Math.exp(-t / tau) : Math.sin(Math.PI * Math.min(1, k)));
    y[i] *= env;
  }
  return y;
}
// Golpe grave (sello, ruido sordo): seno con caída de tono
export function golpeGrave(f0, f1, { dur = 0.25, tau = 0.08, ptau = 0.03, ataque = 0.001 } = {}) {
  const n = Math.ceil(dur * SR), y = new Float32Array(n);
  let p = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR, f = f1 + (f0 - f1) * Math.exp(-t / ptau);
    p += 2 * Math.PI * f / SR;
    y[i] = Math.sin(p) * (1 - Math.exp(-t / ataque)) * Math.exp(-t / tau);
  }
  return terminar(y, Math.min(0.08, dur * 0.3));
}
// Zumbido suave: triángulos desafinados detrás de un pasabajos (para el error, sin aspereza)
export function zumbido(f, { dur = 0.22, fc = 700, ataque = 0.012 } = {}) {
  const n = Math.ceil(dur * SR), x = new Float32Array(n);
  for (const [r, a] of [[1, 0.6], [1.035, 0.5], [0.5, 0.35]]) {
    let p = rnd();
    for (let i = 0; i < n; i++) { p += f * r / SR; p -= Math.floor(p); x[i] += a * (4 * Math.abs(p - 0.5) - 1); }
  }
  const y = svf(x, 'lp', fc, 0.6);
  for (let i = 0; i < n; i++) { const t = i / SR, k = t / dur; y[i] *= (1 - Math.exp(-t / ataque)) * Math.pow(1 - k, 2); }
  return y;
}
// Piano eléctrico (Rhodes) FM: portadora 1:1 con índice que decae (el "bark"), ping de lengüeta y caída larga.
export function rhodes(f, { dur = 1, vel = 0.7, total = null } = {}) {
  const largo = total || dur + 0.6, n = Math.ceil(largo * SR), y = new Float32Array(n);
  const tau = 1.9 * Math.pow(220 / f, 0.4);
  let pc = 0, pm = 0, pt = 0;
  const I0 = 0.6 + 1.6 * vel;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    pc += 2 * Math.PI * f / SR; pm += 2 * Math.PI * f / SR; pt += 2 * Math.PI * f * 7.1 / SR;
    const I = I0 * Math.exp(-t / 0.18) + 0.25;
    let env = (1 - Math.exp(-t / 0.002)) * Math.exp(-t / tau);
    if (t > dur) env *= Math.exp(-(t - dur) / 0.09);
    y[i] = env * vel * (Math.sin(pc + I * Math.sin(pm)) + 0.06 * Math.exp(-t / 0.012) * Math.sin(pt));
  }
  return terminar(y, 0.1);
}
// Bajo (dedos): seno + armónicos que se apagan rápido, un poco de saturación
export function bajo(f, { dur = 0.5, vel = 0.8 } = {}) {
  const n = Math.ceil((dur + 0.15) * SR), y = new Float32Array(n);
  let p = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    p += 2 * Math.PI * f / SR;
    const brillo = Math.exp(-t / 0.05);
    let env = (1 - Math.exp(-t / 0.004)) * Math.exp(-t / 1.2);
    if (t > dur) env *= Math.exp(-(t - dur) / 0.04);
    const s = Math.sin(p) + (0.3 + 0.3 * brillo) * Math.sin(2 * p) + 0.18 * brillo * Math.sin(3 * p) + 0.08 * brillo * Math.sin(4 * p);
    y[i] = Math.tanh(1.3 * s * vel * env) * 0.8;
  }
  return terminar(svf(y, 'lp', 1100, 0.6), 0.05);
}

// ---------- FFT y convolución (para la reverb) ----------
function fft(re, im, inv = false) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = 2 * Math.PI / len * (inv ? 1 : -1), wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = i + k, b = a + len / 2;
        const tr = re[b] * cr - im[b] * ci, ti = re[b] * ci + im[b] * cr;
        re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti;
        const ncr = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = ncr;
      }
    }
  }
  if (inv) for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
}
// circular: el resultado tiene el largo de x y la cola vuelve al principio (para loops perfectos)
export function convolucionar(x, h, circular = false) {
  const largo = x.length + h.length - 1;
  let n = 1; while (n < largo) n <<= 1;
  const ar = new Float64Array(n), ai = new Float64Array(n), br = new Float64Array(n), bi = new Float64Array(n);
  ar.set(x); br.set(h);
  fft(ar, ai); fft(br, bi);
  for (let i = 0; i < n; i++) { const r = ar[i] * br[i] - ai[i] * bi[i]; ai[i] = ar[i] * bi[i] + ai[i] * br[i]; ar[i] = r; }
  fft(ar, ai, true);
  if (circular) {
    const y = new Float32Array(x.length);
    for (let i = 0; i < largo; i++) y[i % x.length] += ar[i];
    return y;
  }
  const y = new Float32Array(largo);
  for (let i = 0; i < largo; i++) y[i] = ar[i];
  return y;
}
// Respuesta al impulso generada: ruido que decae y se oscurece, con unas reflexiones tempranas.
export function respuestaImpulso({ dur = 1.2, rt60 = 0.9, predelay = 0.012, brillo0 = 9000, brillo1 = 1800, semilla = 7 } = {}) {
  const r = azar(semilla), n = Math.ceil(dur * SR), y = new Float32Array(n);
  const o = Math.round(predelay * SR);
  let lp = 0;
  for (let i = o; i < n; i++) {
    const t = (i - o) / SR, k = t / (dur - predelay);
    const fc = brillo0 * Math.pow(brillo1 / brillo0, Math.min(1, k * 1.4));
    const a = 1 - Math.exp(-2 * Math.PI * fc / SR);
    lp += a * ((r() * 2 - 1) - lp);
    y[i] = lp * Math.exp(-6.9 * t / rt60) * (1 - Math.exp(-t / 0.004)) * Math.min(1, (n - i) / (0.05 * SR));
  }
  for (const [ms, g] of [[7, 0.5], [13, -0.35], [19, 0.3], [29, -0.22], [41, 0.16]]) {
    const j = o + Math.round(ms * SR / 1000); if (j < n) y[j] += g * 0.6;
  }
  let e = 0; for (let i = 0; i < n; i++) e += y[i] * y[i];
  const k = 1 / Math.sqrt(e);
  for (let i = 0; i < n; i++) y[i] *= k;
  return y;
}

// ---------- Medidas ----------
export function medir(x) {
  let pico = 0;
  for (let i = 0; i < x.length; i++) pico = Math.max(pico, Math.abs(x[i]));
  const v = Math.round(0.05 * SR);
  let rmsMax = 0, acc = 0;
  for (let i = 0; i < x.length; i++) {
    acc += x[i] * x[i]; if (i >= v) acc -= x[i - v] * x[i - v];
    if (i >= v - 1 || i === x.length - 1) rmsMax = Math.max(rmsMax, Math.sqrt(Math.max(0, acc) / Math.min(v, i + 1)));
  }
  let tot = 0; for (let i = 0; i < x.length; i++) tot += x[i] * x[i];
  return { pico: db(pico), rmsMax: db(rmsMax), rms: db(Math.sqrt(tot / x.length)), dur: x.length / SR };
}
// Centroide espectral aproximado (Hz) — para vigilar que nada sea chillón
export function centroide(x) {
  let n = 1; while (n < Math.min(x.length, 1 << 16)) n <<= 1;
  const re = new Float64Array(n), im = new Float64Array(n);
  for (let i = 0; i < Math.min(n, x.length); i++) re[i] = x[i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / n));
  fft(re, im);
  let num = 0, den = 0;
  for (let i = 1; i < n / 2; i++) { const m = Math.hypot(re[i], im[i]); num += m * i * SR / n; den += m; }
  return den ? num / den : 0;
}

// ---------- WAV ----------
export function wav(canales, sr = SR) {
  const ch = canales.length, n = canales[0].length;
  const b = Buffer.alloc(44 + n * ch * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * ch * 2, 4); b.write('WAVE', 8); b.write('fmt ', 12);
  b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(ch, 22); b.writeUInt32LE(sr, 24);
  b.writeUInt32LE(sr * ch * 2, 28); b.writeUInt16LE(ch * 2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * ch * 2, 40);
  let o = 44;
  for (let i = 0; i < n; i++) for (let c = 0; c < ch; c++) {
    // dither TPDF suave
    const d = (rnd() - rnd()) / 32768;
    b.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round((canales[c][i] + d) * 32767))), o); o += 2;
  }
  return b;
}
