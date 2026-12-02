// Anuncios simulados: "Pausa publicitaria obligatoria" (~3 s), dentro de la ficción.
import { alma } from './arte.js';

const DURACION = 3000;

export function mostrarAnuncio({ titulo = 'Pausa publicitaria obligatoria', subtitulo = '', frase = '' } = {}) {
  return new Promise(resolve => {
    const capa = document.createElement('div');
    capa.className = 'capa capa-anuncio';
    capa.setAttribute('role', 'dialog');
    capa.setAttribute('aria-modal', 'true');
    capa.setAttribute('aria-label', titulo);
    capa.innerHTML = `
      <div class="anuncio">
        <p class="anuncio-titulo">${titulo}</p>
        ${subtitulo ? `<p class="anuncio-sub">${subtitulo}</p>` : ''}
        <div class="anuncio-tele">
          <div class="anuncio-pantalla">
            <div class="anuncio-confeti" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></div>
            ${alma('feliz', 'alma-baila')}
          </div>
          <div class="anuncio-barra"><span></span></div>
        </div>
        <p class="anuncio-frase">${frase}</p>
        <button class="boton boton-primario anuncio-seguir" disabled>
          <span class="anuncio-cuenta">Podés continuar en 3</span>
        </button>
      </div>`;
    document.body.appendChild(capa);
    requestAnimationFrame(() => capa.classList.add('visible'));
    const boton = capa.querySelector('.anuncio-seguir');
    const cuenta = capa.querySelector('.anuncio-cuenta');
    capa.querySelector('.anuncio-barra span').style.animationDuration = DURACION + 'ms';
    let quedan = Math.round(DURACION / 1000);
    const iv = setInterval(() => {
      quedan--;
      if (quedan > 0) {
        cuenta.textContent = 'Podés continuar en ' + quedan;
      } else {
        clearInterval(iv);
        cuenta.textContent = 'Continuar';
        boton.disabled = false;
        boton.focus();
      }
    }, 1000);
    boton.addEventListener('click', () => {
      capa.classList.remove('visible');
      setTimeout(() => capa.remove(), 220);
      resolve();
    });
  });
}
