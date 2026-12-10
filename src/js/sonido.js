// Sonido de HUMAN: efectos de foley real CC0 (clics, papel, madera; ver tools/audio/generar-efectos.py
// y CREDITOS.md) y música lounge en loop. Los efectos vienen embebidos (audio-datos.js, MP3 en base64, ~82 KB);
// la música (audio-musica.js, también embebida) se decodifica recién cuando se enciende "Música".
// - iOS exige crear/reanudar el AudioContext dentro de un gesto: iniciarSonido() escucha el primero.
// - Cadena: efectos → bus · música → atenuación (ducking) → compresor suave → limitador → salida.
// - Respeta "Sonidos" y "Música" (apagada por defecto). Nada suena fuerte ni agudo: cada archivo ya
//   viene nivelado por categoría (tools/audio/generar-efectos.py) y el limitador es solo una red de seguridad.
// - Criterio: secos, cortos y discretos; acompañan sin robar protagonismo.
// Uso: sonar('colocar', 'T') · sonar('error') · sonar('paso', k) · ver NOMBRES abajo.
import { ajuste, suscribirAjustes } from './ajustes.js';
import { EFECTOS } from './audio-datos.js';
import { MUSICA } from './audio-musica.js';

const VOL_EFECTOS = 0.9, VOL_MUSICA = 0.32, DUCK = 0.38;
let ctx = null, busEfectos = null, busMusica = null, atenuador = null;
let listo = false, decodificando = null;
const buffers = {}; // nombre → { b: AudioBuffer, o: segundos de silencio inicial a saltar }

function crearContexto() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  try {
    ctx = new AC({ latencyHint: 'interactive' });
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.knee.value = 10; comp.ratio.value = 3; comp.attack.value = 0.004; comp.release.value = 0.18;
    const lim = ctx.createDynamicsCompressor();
    lim.threshold.value = -3; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.001; lim.release.value = 0.06;
    const maestro = ctx.createGain(); maestro.gain.value = 0.95;
    comp.connect(lim); lim.connect(maestro); maestro.connect(ctx.destination);
    busEfectos = ctx.createGain(); busEfectos.gain.value = VOL_EFECTOS; busEfectos.connect(comp);
    atenuador = ctx.createGain(); atenuador.gain.value = 1; atenuador.connect(comp);
    busMusica = ctx.createGain(); busMusica.gain.value = 0; busMusica.connect(atenuador);
  } catch (e) { ctx = null; }
  return ctx;
}

const aBytes = b64 => { const s = atob(b64), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u.buffer; };
// decodeAudioData con promesa (Safari viejo solo tiene callbacks)
const decodificar = ab => new Promise((ok, mal) => { const p = ctx.decodeAudioData(ab, ok, mal); if (p && p.then) p.then(ok, mal); });
// El MP3 trae relleno del codificador al principio: se salta hasta el primer sonido audible.
function silencioInicial(b) {
  const d = b.getChannelData(0);
  let pico = 0; for (let i = 0; i < d.length; i++) pico = Math.max(pico, Math.abs(d[i]));
  const u = pico * 0.02;
  let i = 0; while (i < d.length && Math.abs(d[i]) < u) i++;
  return Math.max(0, i - Math.round(b.sampleRate * 0.002)) / b.sampleRate;
}
function cargarEfectos() {
  if (decodificando) return decodificando;
  decodificando = Promise.all(Object.entries(EFECTOS).map(([n, b64]) =>
    decodificar(aBytes(b64)).then(b => { buffers[n] = { b, o: silencioInicial(b) }; }).catch(() => { /* sin ese efecto */ })));
  return decodificando;
}

function desbloquear() {
  const c = crearContexto();
  if (!c) return;
  // iOS deja el contexto en 'interrupted' (no 'suspended') tras un cartel del sistema (ATT, permisos),
  // una llamada, Siri o un anuncio: hay que reanudarlo en cualquier estado que no sea 'running'.
  if (c.state !== 'running') c.resume().catch(() => {});
  try { // buffer mudo: "despierta" la salida en iOS
    const b = c.createBuffer(1, 1, 22050), s = c.createBufferSource();
    s.buffer = b; s.connect(c.destination); s.start(0);
  } catch (e) { /* nada */ }
  if (!listo) {
    listo = true;
    cargarEfectos();
    if (ajuste('musica')) musica(true);
  } else if (ajuste('musica') && !pista) musica(true); // red de seguridad: con "Música" encendida, un toque la arranca
}

// iOS: al volver de segundo plano el AudioContext viejo puede quedar "running" pero mudo (bug de WebKit),
// así que nunca se reaprovecha: se cierra y el próximo toque arma uno nuevo (efectos y música incluidos).
const esIOS = () => !!(window.Capacitor && window.Capacitor.getPlatform && window.Capacitor.getPlatform() === 'ios');
function descartarContexto() {
  if (!ctx) return;
  const viejo = ctx;
  ctx = null; busEfectos = null; busMusica = null; atenuador = null;
  listo = false; decodificando = null; cargandoMusica = null; pista = null;
  for (const k in buffers) delete buffers[k];
  for (const k in activos) delete activos[k];
  viejo.close().catch(() => {});
}
function alVolver() {
  if (!ctx || enAnuncio) return;
  if (esIOS()) { descartarContexto(); desbloquear(); } // si iOS no deja sin gesto, lo hace el próximo toque
  else if (listo) ctx.resume().catch(() => {});
}

export function iniciarSonido() {
  // El listener queda siempre: si iOS interrumpe el audio más tarde, el próximo toque lo despierta.
  const uno = () => { if (!ctx || ctx.state !== 'running') { if (!enAnuncio || !ctx) desbloquear(); } };
  ['pointerdown', 'touchend', 'keydown'].forEach(t => document.addEventListener(t, uno, true));
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) ctx.suspend().catch(() => {});
    else alVolver();
  });
  window.addEventListener('pageshow', () => { if (!document.hidden) alVolver(); });
  // En la app, el evento nativo de "volvió al frente" es más confiable que visibilitychange.
  const App = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App;
  if (App && App.addListener) App.addListener('appStateChange', e => { if (e && e.isActive) alVolver(); });
  suscribirAjustes((clave, valor) => { if (clave === 'musica') musica(valor); });
  // Sin gesto todavía: se intenta igual (en la app iOS suele dejar arrancar el audio sin tocar nada).
  if (esIOS()) desbloquear();
}

// Publicidad a pantalla completa: el anuncio nativo tapa el juego pero la página sigue "visible",
// así que la música y los efectos se pausan a mano y vuelven al cerrarlo (con un tope por si no llega el aviso).
let enAnuncio = false, topeAnuncio = 0;
export function pausarAudio() {
  enAnuncio = true;
  clearTimeout(topeAnuncio);
  topeAnuncio = setTimeout(reanudarAudio, 120000);
  if (ctx) ctx.suspend().catch(() => {});
}
export function reanudarAudio() {
  if (!enAnuncio) return;
  enAnuncio = false;
  clearTimeout(topeAnuncio);
  if (!ctx || document.hidden) return;
  if (esIOS()) { descartarContexto(); desbloquear(); } // el anuncio nativo también deja el audio mudo en iOS
  else if (listo) ctx.resume().catch(() => {});
}

// ---------- Efectos ----------
// La música baja un poco debajo de los premios y vuelve sola.
function atenuar(seg = 1.2) {
  if (!atenuador) return;
  const t = ctx.currentTime, g = atenuador.gain;
  g.cancelScheduledValues(t);
  g.setTargetAtTime(DUCK, t, 0.04);
  g.setTargetAtTime(1, t + seg, 0.35);
}
const activos = {};
function reproducir(nombre, { vel = 1, vol = 1 } = {}) {
  const e = buffers[nombre];
  if (!e) return;
  if ((activos[nombre] || 0) >= 4) return; // evita amontonar el mismo sonido
  const s = ctx.createBufferSource(), g = ctx.createGain();
  s.buffer = e.b; s.playbackRate.value = vel; g.gain.value = vol;
  s.connect(g); g.connect(busEfectos);
  activos[nombre] = (activos[nombre] || 0) + 1;
  s.onended = () => { activos[nombre]--; try { g.disconnect(); } catch (er) { /* nada */ } };
  s.start(0, e.o);
}
// Variación de altura al azar para que los toques repetidos no cansen (colocar ±3 %, el resto ±1,5 %)
const humano = (r = 0.015) => 1 + (Math.random() - 0.5) * 2 * r;
const PREMIOS = { nivel: 0.9, logro: 0.8, ascenso: 1.2, sube: 0.8, racha: 0.7, linea: 0.4 };
let ultimoTic = 0;
const NOMBRES = {
  colocar: v => 'colocar' + (v === 'R' || v === 'P' ? v : 'T'),
  interruptor: on => 'interruptor' + (on ? 1 : 0),
  selloDing: k => 'selloDing' + Math.max(0, Math.min(2, k | 0)),
  paso: k => 'paso' + (Math.abs(k | 0) % 5)
};
const HUMANOS = new Set(['tap', 'boton', 'fija', 'vaciar', 'pestana', 'error', 'marca', 'borraMarca', 'sello', 'selloVacio']);

export function sonar(nombre, arg) {
  if (!ajuste('sonidos') || !ctx || !listo || ctx.state !== 'running') return;
  try {
    if (nombre === 'tic') { // contadores: clic muy suave, limitado (máx. ~14 por segundo) y con altura al azar
      const ahora = performance.now();
      if (ahora - ultimoTic < 70) return;
      ultimoTic = ahora;
      reproducir('tic', { vel: 0.95 + Math.random() * 0.1, vol: 0.7 + Math.random() * 0.3 });
      return;
    }
    if (nombre === 'pagina') { // cambio de mes en el mapa: la hoja, bajita y un poco más aguda
      reproducir('hojaAbre', { vel: 1.12 * humano(0.03), vol: 0.32 });
      return;
    }
    const real = NOMBRES[nombre] ? NOMBRES[nombre](arg) : nombre;
    if (nombre === 'selloDing') atenuar(0.5);
    else if (PREMIOS[nombre]) atenuar(PREMIOS[nombre]);
    reproducir(real, { vel: nombre === 'colocar' ? humano(0.03) : HUMANOS.has(nombre) ? humano() : 1 });
  } catch (e) { /* un sonido nunca rompe el juego */ }
}

// ---------- Música: lounge de oficina en loop (bossa suave, Fa mayor) ----------
// El archivo trae el loop + 0,75 s extra: loopStart/loopEnd exactos lo hacen continuo sin costura.
let pista = null, cargandoMusica = null, musicaPedida = false;
function cargarMusica() {
  if (!cargandoMusica) {
    // Embebida como los efectos: el fetch() de un archivo suelto no sonaba en iOS.
    cargandoMusica = decodificar(aBytes(MUSICA.b64)).catch(() => { cargandoMusica = null; return null; });
  }
  return cargandoMusica;
}
function musica(encender) {
  if (!ctx || !listo) return;
  musicaPedida = encender;
  const g = busMusica.gain, t = ctx.currentTime;
  if (encender && !pista) {
    // iOS descarta el AudioContext al arrancar/volver (descartarContexto) mientras la música todavía se decodifica.
    // Si esta carga es de un contexto viejo, se ignora: antes arrancaba la pista en el bus nuevo (volumen 0) con el
    // fundido aplicado al bus viejo, y quedaba muda hasta apagar y prender "Música".
    const c = ctx;
    cargarMusica().then(b => {
      if (!b || c !== ctx || !musicaPedida || pista) return;
      const g = busMusica.gain;
      const s = ctx.createBufferSource();
      s.buffer = b; s.loop = true;
      s.loopStart = MUSICA.inicio; s.loopEnd = Math.min(b.duration, MUSICA.inicio + MUSICA.loop);
      s.connect(busMusica);
      s.start(0, MUSICA.inicio);
      pista = s;
      const t0 = ctx.currentTime;
      g.cancelScheduledValues(t0); g.setValueAtTime(0.0001, t0);
      g.setTargetAtTime(VOL_MUSICA, t0, 0.9); // entra con un fundido de ~3 s
    });
  } else if (!encender && pista) {
    const s = pista;
    pista = null;
    g.cancelScheduledValues(t); g.setTargetAtTime(0.0001, t, 0.18);
    setTimeout(() => { try { s.stop(); s.disconnect(); } catch (e) { /* nada */ } }, 1200);
  }
}

// Para QA (render fuera de línea de los efectos)
if (typeof window !== 'undefined') window.__humanAudio = { EFECTOS, MUSICA };
