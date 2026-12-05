// Anuncios simulados (video con recompensa, ~3 s), dentro de la ficción.
// Se usan para: pista ("Video de capacitación") y reeducación ("Programa de Reeducación Laboral").
// En la web se muestra siempre el anuncio simulado. En la app (Capacitor) se muestra un video con recompensa
// real de AdMob y mostrarAnuncio() resuelve true solo si el SDK confirmó la recompensa (false si lo cerraron antes).
// Si AdMob falla o no hay anuncio disponible, se cae al anuncio simulado para no bloquear a nadie.
import { maia } from './arte.js';
import { t } from './i18n.js';

const DURACION = 3000;

// Android: IDs reales de la app "HUMAIA Inc." en AdMob (cuenta Chaccal Games). iOS: IDs de prueba de Google hasta crear la app de iOS.
// testing:true = modo prueba (anuncios de prueba aunque los IDs sean reales). Pasar a false al publicar en producción.
export const ADMOB = {
  android: { app: 'ca-app-pub-5234060487291612~6330201981', rewarded: 'ca-app-pub-5234060487291612/9593438385', interstitial: 'ca-app-pub-5234060487291612/7942666550' },
  ios: { app: 'ca-app-pub-3940256099942544~1458002511', rewarded: 'ca-app-pub-3940256099942544/1712485313', interstitial: 'ca-app-pub-3940256099942544/4411468910' },
  testing: true
};
const nativo = () => !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
const plugin = () => (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.AdMob) || null;
const plataforma = () => (window.Capacitor.getPlatform && window.Capacitor.getPlatform() === 'ios' ? 'ios' : 'android');
let listo = null;

// Consentimiento (UMP) + inicialización de AdMob. Solo en la app; en la web no hace nada.
export function iniciarAnuncios() {
  const A = nativo() && plugin();
  if (!A) return Promise.resolve(false);
  if (listo) return listo;
  listo = (async () => {
    try { const c = await A.requestConsentInfo(); if (c && c.isConsentFormAvailable && c.status === 'REQUIRED') await A.showConsentForm(); } catch (e) { console.warn('UMP', e); }
    if (plataforma() === 'ios') try { const s = await A.trackingAuthorizationStatus(); if (s && s.status === 'notDetermined') await A.requestTrackingAuthorization(); } catch (e) { /* nada */ }
    try { await A.initialize({ initializeForTesting: ADMOB.testing, testingDevices: [] }); return true; } catch (e) { console.warn('AdMob init', e); return false; }
  })();
  return listo;
}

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
      await on('onRewardedVideoAdDismissed', () => cerrar(premio));
      await on('onRewardedVideoAdFailedToLoad', () => cerrar(premio ? true : null));
      await on('onRewardedVideoAdFailedToShow', () => cerrar(premio ? true : null));
      setTimeout(() => cerrar(premio ? true : null), 20000); // sin respuesta: no dejar al jugador colgado
      try {
        await A.prepareRewardVideoAd({ adId: ADMOB[plataforma()].rewarded, isTesting: ADMOB.testing });
        await A.showRewardVideoAd();
      } catch (e) { console.warn('rewarded', e); cerrar(premio ? true : null); }
    });
  } finally { hs.forEach(h => { try { h.remove(); } catch (e) { /* nada */ } }); }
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
      await on('interstitialAdDismissed', () => cerrar(true));
      await on('interstitialAdFailedToLoad', () => cerrar(false));
      await on('interstitialAdFailedToShow', () => cerrar(false));
      setTimeout(() => cerrar(false), 8000); // si no carga rápido, se sigue jugando
      try {
        await A.prepareInterstitial({ adId: ADMOB[plataforma()].interstitial, isTesting: ADMOB.testing });
        await A.showInterstitial();
      } catch (e) { console.warn('interstitial', e); cerrar(false); }
    });
  } finally { hs.forEach(h => { try { h.remove(); } catch (e) { /* nada */ } }); }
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
