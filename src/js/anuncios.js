import { pausarAudio, reanudarAudio } from './sonido.js';
// Anuncios simulados (video con recompensa, ~3 s), dentro de la ficción.
// Se usan para: pista ("Video de capacitación") y reeducación ("Programa de Reeducación Laboral").
// En la web se muestra siempre el anuncio simulado. En la app (Capacitor) se muestra un video con recompensa
// real de AdMob y mostrarAnuncio() resuelve true solo si el SDK confirmó la recompensa (false si lo cerraron antes).
// Si AdMob falla o no hay anuncio disponible, se cae al anuncio simulado para no bloquear a nadie.
import { maia } from './arte.js';
import { t } from './i18n.js';

const DURACION = 3000;

// Android: IDs reales de la app "HUMAIA Inc." en AdMob (cuenta Chaccal Games). iOS: IDs reales de la app iOS "HUMAIA Inc." en AdMob.
// testing:true = anuncios de prueba en todos lados (por ahora). Pasar a false en el build que se manda a revisión. Con false, siete toques en la versión (Ajustes) dejan anuncios de prueba en un teléfono.
export const ADMOB = {
  android: { app: 'ca-app-pub-5234060487291612~6330201981', rewarded: 'ca-app-pub-5234060487291612/9593438385', interstitial: 'ca-app-pub-5234060487291612/7942666550' },
  ios: { app: 'ca-app-pub-5234060487291612~7505953796', rewarded: 'ca-app-pub-5234060487291612/6001300434', interstitial: 'ca-app-pub-5234060487291612/9711259397' },
  testing: true
};
// Anuncios de prueba en un solo teléfono (el del desarrollador): siete toques en la versión, en Ajustes.
// Así la app publicada (y la que ve Apple en la revisión) muestra anuncios reales, y en tus teléfonos no tocás
// anuncios reales (AdMob suspende cuentas por clics propios). Rige desde el próximo arranque.
const CLAVE_PRUEBA = 'human.anunciosPrueba.v1';
export function anunciosDePrueba() { try { return ADMOB.testing || localStorage.getItem(CLAVE_PRUEBA) === '1'; } catch (e) { return ADMOB.testing; } }
export function alternarAnunciosDePrueba() {
  const v = !anunciosDePrueba();
  try { if (v) localStorage.setItem(CLAVE_PRUEBA, '1'); else localStorage.removeItem(CLAVE_PRUEBA); } catch (e) { /* nada */ }
  return v;
}
const nativo = () => !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
const plugin = () => (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.AdMob) || null;
const plataforma = () => (window.Capacitor.getPlatform && window.Capacitor.getPlatform() === 'ios' ? 'ios' : 'android');
let listo = null;
// Espera a que la app esté visible y un instante más (el cartel de rastreo de iOS no sale durante el arranque).
function appActiva() {
  const pausa = () => new Promise(r => setTimeout(r, 800));
  if (document.visibilityState === 'visible') return pausa();
  return new Promise(r => document.addEventListener('visibilitychange', function f() {
    if (document.visibilityState === 'visible') { document.removeEventListener('visibilitychange', f); r(); }
  })).then(pausa);
}

// Consentimiento (UMP) + inicialización de AdMob. Solo en la app; en la web no hace nada.
export function iniciarAnuncios() {
  const A = nativo() && plugin();
  if (!A) return Promise.resolve(false);
  if (listo) return listo;
  listo = (async () => {
    try { const c = await A.requestConsentInfo(); if (c && c.isConsentFormAvailable && c.status === 'REQUIRED') await A.showConsentForm(); } catch (e) { console.warn('UMP', e); }
    // ATT: iOS solo muestra el cartel con la app activa y en primer plano; si se pide antes, no aparece (Apple 5.1.2).
    if (plataforma() === 'ios') try { await appActiva(); const s = await A.trackingAuthorizationStatus(); if (s && s.status === 'notDetermined') await A.requestTrackingAuthorization(); } catch (e) { /* nada */ }
    try { await A.initialize({ initializeForTesting: anunciosDePrueba(), testingDevices: [] }); } catch (e) { console.warn('AdMob init', e); return false; }
    precargar('video'); precargar('inter'); // el próximo anuncio siempre listo
    return true;
  })();
  return listo;
}

// ---------- Precarga ----------
// Siempre hay un video y un intersticial cargados de antemano, así se muestran al instante.
// Al mostrarse uno, se carga el siguiente. Un anuncio cargado vence a la hora (AdMob): se recarga a los 50 min.
const VENCE_MS = 50 * 60 * 1000;
const carga = { video: { ok: false, t: 0, p: null, espera: 0, reintento: null }, inter: { ok: false, t: 0, p: null, espera: 0, reintento: null } };
function precargar(tipo) {
  const A = nativo() && plugin();
  const c = carga[tipo];
  if (!A) return Promise.resolve(false);
  if (c.ok && Date.now() - c.t < VENCE_MS) return Promise.resolve(true);
  if (c.p) return c.p;
  c.ok = false;
  clearTimeout(c.reintento);
  c.p = (async () => {
    try {
      if (tipo === 'video') await A.prepareRewardVideoAd({ adId: ADMOB[plataforma()].rewarded, isTesting: anunciosDePrueba() });
      else await A.prepareInterstitial({ adId: ADMOB[plataforma()].interstitial, isTesting: anunciosDePrueba() });
      c.ok = true; c.t = Date.now(); c.espera = 0;
      return true;
    } catch (e) {
      console.warn('precarga ' + tipo, e);
      c.espera = Math.min((c.espera || 15000) * 2, 5 * 60 * 1000); // reintenta: 30 s, 1 min, 2 min… hasta 5 min
      c.reintento = setTimeout(() => precargar(tipo), c.espera);
      return false;
    } finally { c.p = null; }
  })();
  return c.p;
}
const usar = tipo => { carga[tipo].ok = false; };

// Video con recompensa real. Resuelve true (recompensado), false (cerrado sin recompensa) o null (no se pudo mostrar).
async function videoReal() {
  const A = nativo() && plugin();
  if (!A) return null;
  await iniciarAnuncios();
  const hs = [];
  try {
    return await new Promise(async resolve => {
      let premio = false, fin = false;
      const cerrar = v => { if (!fin) { fin = true; resolve(v); } };
      const on = async (ev, fn) => { try { hs.push(await A.addListener(ev, fn)); } catch (e) { /* nada */ } };
      await on('onRewardedVideoAdReward', () => { premio = true; });
      await on('onRewardedVideoAdDismissed', () => { reanudarAudio(); cerrar(premio); });
      await on('onRewardedVideoAdFailedToLoad', () => { reanudarAudio(); cerrar(premio ? true : null); });
      await on('onRewardedVideoAdFailedToShow', () => { reanudarAudio(); cerrar(premio ? true : null); });
      setTimeout(() => cerrar(premio ? true : null), 20000); // sin respuesta: no dejar al jugador colgado
      try {
        // Normalmente ya está precargado y sale al instante; si no, se carga ahora
        if (!(await precargar('video'))) return cerrar(null);
        usar('video');
        pausarAudio();
        await A.showRewardVideoAd();
      } catch (e) { console.warn('rewarded', e); reanudarAudio(); cerrar(premio ? true : null); }
    });
  } finally {
    hs.forEach(h => { try { h.remove(); } catch (e) { /* nada */ } });
    precargar('video'); // deja listo el próximo
  }
}
const esc = s => String(s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));

// Intersticial después de ganar: cada CADA victorias, nunca en las primeras MIN_VICTORIAS
// ni si el jugador acaba de ver un video con recompensa. Solo en la app (en la web no hace nada).
const INTER = { CADA: 3, MIN_VICTORIAS: 5, PAUSA_MS: 2 * 60 * 1000, CLAVE: 'human.anuncios.v1' };
let ultimoVideo = 0;
function leerCont() { try { return JSON.parse(localStorage.getItem(INTER.CLAVE)) || { victorias: 0 }; } catch (e) { return { victorias: 0 }; } }
export async function intersticialTrasVictoria() {
  const A = nativo() && plugin();
  const c = leerCont();
  c.victorias = (c.victorias || 0) + 1;
  try { localStorage.setItem(INTER.CLAVE, JSON.stringify(c)); } catch (e) { /* nada */ }
  if (!A || c.victorias < INTER.MIN_VICTORIAS || c.victorias % INTER.CADA) return false;
  if (Date.now() - ultimoVideo < INTER.PAUSA_MS) return false;
  if (!(await iniciarAnuncios())) return false;
  const hs = [];
  try {
    return await new Promise(async resolve => {
      let fin = false;
      const cerrar = v => { if (!fin) { fin = true; resolve(v); } };
      const on = async (ev, fn) => { try { hs.push(await A.addListener(ev, fn)); } catch (e) { /* nada */ } };
      await on('interstitialAdDismissed', () => { reanudarAudio(); cerrar(true); });
      await on('interstitialAdFailedToLoad', () => { reanudarAudio(); cerrar(false); });
      await on('interstitialAdFailedToShow', () => { reanudarAudio(); cerrar(false); });
      setTimeout(() => cerrar(false), 8000); // si no responde, se sigue jugando
      try {
        // Solo se muestra si ya está precargado: nunca hace esperar al jugador entre partidas
        const c = carga.inter;
        if (!c.ok || Date.now() - c.t >= VENCE_MS) { precargar('inter'); return cerrar(false); }
        usar('inter');
        pausarAudio();
        await A.showInterstitial();
      } catch (e) { console.warn('interstitial', e); reanudarAudio(); cerrar(false); }
    });
  } finally {
    hs.forEach(h => { try { h.remove(); } catch (e) { /* nada */ } });
    precargar('inter'); // deja listo el próximo
  }
}

// Devuelve una promesa que resuelve true si corresponde dar la recompensa.
export async function mostrarAnuncio(opts = {}) {
  ultimoVideo = Date.now();
  const r = await videoReal();
  if (r !== null) return r;
  return simulado(opts);
}

function simulado({ titulo = t('anuncio.titulo'), subtitulo = '', frase = '', recompensa = '' } = {}) {
  return new Promise(resolve => {
    const capa = document.createElement('div');
    capa.className = 'capa capa-anuncio';
    capa.setAttribute('role', 'dialog');
    capa.setAttribute('aria-modal', 'true');
    capa.setAttribute('aria-label', titulo);
    capa.innerHTML = `
      <div class="anuncio">
        <div class="anuncio-arriba">
          <span class="anuncio-etiqueta">${t('anuncio.publicidad')}</span>
          <span class="anuncio-cuenta" aria-live="polite">3</span>
        </div>
        <div class="anuncio-centro">
          ${maia('hablando', 'flota', 180)}
          <h2>${esc(titulo)}</h2>
          ${subtitulo ? `<p class="anuncio-sub">${esc(subtitulo)}</p>` : ''}
          ${frase ? `<p class="anuncio-frase">${esc(frase)}</p>` : ''}
        </div>
        <div class="anuncio-progreso"><span></span></div>
        ${recompensa ? `<p class="anuncio-recompensa">${esc(recompensa)}</p>` : ''}
        <button class="boton boton-claro anuncio-seguir" disabled>${t('anuncio.espera', { n: 3 })}</button>
      </div>`;
    document.body.appendChild(capa);
    requestAnimationFrame(() => capa.classList.add('visible'));
    const boton = capa.querySelector('.anuncio-seguir');
    const cuenta = capa.querySelector('.anuncio-cuenta');
    capa.querySelector('.anuncio-progreso span').style.animationDuration = DURACION + 'ms';
    let quedan = Math.round(DURACION / 1000);
    const iv = setInterval(() => {
      quedan--;
      if (quedan > 0) {
        cuenta.textContent = quedan;
        boton.textContent = t('anuncio.espera', { n: quedan });
      } else {
        clearInterval(iv);
        cuenta.textContent = '✓';
        boton.textContent = t('anuncio.continuar');
        boton.disabled = false;
        boton.focus();
      }
    }, 1000);
    boton.addEventListener('click', () => {
      capa.classList.remove('visible');
      setTimeout(() => capa.remove(), 260);
      resolve(true);
    });
  });
}
