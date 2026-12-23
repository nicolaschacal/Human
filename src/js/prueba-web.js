// Prueba web: en el navegador se pueden ganar LIMITE_AGENDAS agendas; después MAIA pide bajar la app.
// En la app (Capacitor nativo) nada de esto corre: esPruebaWeb() es false y el juego queda igual.
// Tampoco corre en las demos de la landing (#demo-…), que no tienen progreso real.
// En la web también se ocultan PISTA y −1 MARCA (en la app se pagan con un anuncio y en la web no hay anuncios).

// Cantidad de agendas ganadas que se pueden jugar en el navegador. Cambiar acá.
export const LIMITE_AGENDAS = 10;

// Tiendas. publicada:false muestra «Muy pronto en …» (botón apagado). Las dos están publicadas desde dic 2026.
export const TIENDAS = {
  ios: { publicada: true, url: 'https://apps.apple.com/app/id6843851463' },
  android: { publicada: true, url: 'https://play.google.com/store/apps/details?id=com.nicolaschacal.humaia' }
};

const nativo = () => !!(typeof window !== 'undefined' && window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
const demo = () => { try { return /^#demo-/.test(location.hash); } catch (e) { return false; } };

export function esPruebaWeb() {
  if (typeof window === 'undefined' || nativo() || demo()) return false;
  return true;
}

// true cuando ya ganó las agendas de prueba (solo en la web).
export function pruebaTerminada(ganadas) {
  return esPruebaWeb() && ganadas >= LIMITE_AGENDAS;
}

// Qué tienda va primero según el dispositivo (la otra queda abajo).
export function ordenTiendas() {
  let ua = '';
  try { ua = navigator.userAgent || ''; } catch (e) { /* nada */ }
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && typeof navigator !== 'undefined' && navigator.maxTouchPoints > 1);
  return ios || !/Android/.test(ua) ? ['ios', 'android'] : ['android', 'ios'];
}
