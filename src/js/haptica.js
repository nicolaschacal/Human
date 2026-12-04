// Hápticos. Hoy usa navigator.vibrate (Android/Chrome; iOS Safari lo ignora).
// En la app nativa (Capacitor) usa el plugin Haptics si está: window.Capacitor.Plugins.Haptics.
// Respeta el ajuste "Vibración".
import { ajuste } from './ajustes.js';

const PATRONES = {
  tap: 8,
  medio: 14,
  exito: [12, 40, 12],
  error: [30, 30, 30],
  sello: [6, 30, 18]
};
// Equivalencias para @capacitor/haptics
const NATIVO = {
  tap: h => h.impact({ style: 'LIGHT' }),
  medio: h => h.impact({ style: 'MEDIUM' }),
  sello: h => h.impact({ style: 'HEAVY' }),
  exito: h => h.notification({ type: 'SUCCESS' }),
  error: h => h.notification({ type: 'ERROR' })
};

function plugin() {
  try { return (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Haptics) || null; } catch (e) { return null; }
}

export function vibrar(tipo = 'tap') {
  if (!ajuste('vibracion')) return;
  const h = plugin();
  if (h && NATIVO[tipo]) {
    try { const r = NATIVO[tipo](h); if (r && r.catch) r.catch(() => {}); } catch (e) { /* nada */ }
    return;
  }
  try {
    if (typeof navigator.vibrate !== 'function') return;
    // Chrome bloquea (y avisa en consola) vibrar antes del primer gesto del usuario.
    if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
    navigator.vibrate(PATRONES[tipo] || PATRONES.tap);
  } catch (e) { /* nada */ }
}
