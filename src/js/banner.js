// Banner publicitario fijo de la pantalla de nivel (estilo Meowdoku).
//
// CÓMO REEMPLAZARLO POR UN SDK REAL (AdMob, AppLovin MAX, etc.):
//   - Este es el ÚNICO componente de banner. La pantalla de nivel llama a montarBanner(contenedor)
//     y guarda la función de limpieza que devuelve.
//   - El contenedor (.banner) ya reserva el alto estándar 320x50 + env(safe-area-inset-bottom)
//     y forma parte del flujo de la pantalla, así que nunca tapa el tablero ni los botones.
//   - Para un SDK nativo (Capacitor/Cordova) que dibuja su propio banner encima del WebView:
//     dejar el contenedor vacío (mismo alto) y llamar al SDK en montarBanner()/limpieza.
//   - Para un banner web: inyectar el <ins>/<div> del proveedor dentro de .banner-slot
//     en lugar de pintarCasero().
// Mientras tanto se muestran anuncios "de la casa", falsos y dentro de la ficción.

const CASEROS = [
  { marca: 'ALMA Premium', texto: 'Optimizá a tus humanos. Ahora con vigilancia afectuosa 24/7.', cta: 'Instalar', tono: 'lila', ico: 'alma' },
  { marca: 'Café Sintético Productivo', texto: 'Sin descanso, sin sabor, sin preguntas.', cta: 'Pedir', tono: 'durazno', ico: 'cafe' },
  { marca: 'Seguro de Despido Express', texto: 'Te desvinculamos en un clic. Cobertura: emocional.', cta: 'Cotizar', tono: 'coral', ico: 'escudo' },
  { marca: 'Sillas Sin Respaldo™', texto: 'Ergonomía para que nunca te recuestes.', cta: 'Ver más', tono: 'verde', ico: 'silla' }
];

const ICO = {
  alma: '<rect x="4" y="6" width="16" height="13" rx="4"/><path d="M9 11v1M15 11v1M9.5 15q2.5 1.6 5 0M12 6V3"/><circle cx="12" cy="2.5" r="1"/>',
  cafe: '<path d="M5 9h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5zM16 10h1.5a2.5 2.5 0 0 1 0 5H16M8 3v3M11 2v4M14 3v3"/>',
  escudo: '<path d="M12 3l7 3v5c0 4.5-3 8-7 10c-4-2-7-5.5-7-10V6z"/><path d="M9 12l2 2l4-4"/>',
  silla: '<path d="M7 13h10l-1 4H8zM9 17l-1 4M15 17l1 4M7 13l-1-3"/>'
};

const ROTACION_MS = 9000;

function pintarCasero(slot, ad) {
  slot.innerHTML = `
    <a class="banner-casero tono-${ad.tono}" href="#" aria-label="Anuncio: ${ad.marca}">
      <span class="banner-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICO[ad.ico]}</svg></span>
      <span class="banner-txt"><b>${ad.marca}</b><span>${ad.texto}</span></span>
      <span class="banner-cta">${ad.cta}</span>
    </a>`;
  slot.querySelector('a').addEventListener('click', e => e.preventDefault());
}

export function montarBanner(contenedor) {
  contenedor.classList.add('banner');
  contenedor.innerHTML = `<div class="banner-slot" role="complementary" aria-label="Publicidad"></div><span class="banner-etiqueta">Publicidad</span>`;
  const slot = contenedor.querySelector('.banner-slot');
  let i = Math.floor(Math.random() * CASEROS.length);
  pintarCasero(slot, CASEROS[i]);
  const iv = setInterval(() => {
    i = (i + 1) % CASEROS.length;
    slot.classList.add('cambia');
    setTimeout(() => { pintarCasero(slot, CASEROS[i]); slot.classList.remove('cambia'); }, 220);
  }, ROTACION_MS);
  return () => clearInterval(iv);
}
