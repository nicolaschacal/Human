// Anuncios simulados (video con recompensa, ~3 s), dentro de la ficción.
// Se usan para: pista ("Video de capacitación") y reeducación ("Programa de Reeducación Laboral").
// Para un SDK real de rewarded video, reemplazar el cuerpo de la promesa por la llamada al SDK
// y resolver cuando el SDK confirme la recompensa.
import { maia } from './arte.js';
import { t } from './i18n.js';

const DURACION = 3000;
const esc = s => String(s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));

export function mostrarAnuncio({ titulo = t('anuncio.titulo'), subtitulo = '', frase = '', recompensa = '' } = {}) {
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
      resolve();
    });
  });
}
