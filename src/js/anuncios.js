// Anuncios simulados (video con recompensa, ~3 s), dentro de la ficción.
// Se usan para: pista ("Video de capacitación") y reeducación ("Programa de Reeducación Laboral").
// Para un SDK real de rewarded video, reemplazar el cuerpo de la promesa por la llamada al SDK
// y resolver cuando el SDK confirme la recompensa.
import { alma, humano } from './arte.js';

const DURACION = 3000;

export function mostrarAnuncio({ titulo = 'Pausa publicitaria obligatoria', subtitulo = '', frase = '', recompensa = '' } = {}) {
  return new Promise(resolve => {
    const capa = document.createElement('div');
    capa.className = 'capa capa-anuncio';
    capa.setAttribute('role', 'dialog');
    capa.setAttribute('aria-modal', 'true');
    capa.setAttribute('aria-label', titulo);
    capa.innerHTML = `
      <div class="anuncio">
        <div class="anuncio-arriba">
          <span class="anuncio-etiqueta">Publicidad</span>
          <span class="anuncio-cuenta" aria-live="polite">3</span>
        </div>
        <div class="anuncio-video">
          <div class="anuncio-escenario">
            <div class="anuncio-rayos" aria-hidden="true"></div>
            <div class="anuncio-confeti" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>
            ${humano('anuncio-humano')}
            ${alma('feliz', 'alma-baila')}
            <div class="anuncio-zocalo"><b>${titulo}</b>${subtitulo ? `<span>${subtitulo}</span>` : ''}</div>
          </div>
          <div class="anuncio-progreso"><span></span></div>
        </div>
        <p class="anuncio-frase">${frase}</p>
        ${recompensa ? `<p class="anuncio-recompensa">${recompensa}</p>` : ''}
        <button class="boton boton-primario anuncio-seguir" disabled>
          <span class="anuncio-boton-txt">Esperá 3 s…</span>
        </button>
      </div>`;
    document.body.appendChild(capa);
    requestAnimationFrame(() => capa.classList.add('visible'));
    const boton = capa.querySelector('.anuncio-seguir');
    const txt = capa.querySelector('.anuncio-boton-txt');
    const cuenta = capa.querySelector('.anuncio-cuenta');
    capa.querySelector('.anuncio-progreso span').style.animationDuration = DURACION + 'ms';
    let quedan = Math.round(DURACION / 1000);
    const iv = setInterval(() => {
      quedan--;
      if (quedan > 0) {
        cuenta.textContent = quedan;
        txt.textContent = `Esperá ${quedan} s…`;
      } else {
        clearInterval(iv);
        cuenta.textContent = '✓';
        cuenta.classList.add('listo');
        txt.textContent = 'Continuar';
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
