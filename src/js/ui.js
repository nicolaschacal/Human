// Pantallas: inicio, onboarding, mapa, juego, victoria y racha (+ modales).
import { maia, maiaMini, maiaCara, ficha, logotipo, ICONO, sello, insigniaDivision } from './arte.js';
import {
  crearPartida, ciclar, cerrar, completa, sellosGanados,
  esFija, aplicarPaso, pendientes, vaciarPendientes, azar, NOMBRE
} from './juego.js';
import { crearTablero, etiquetas } from './tablero.js';
import { crearAyuda } from './pistas.js';
import { mostrarAnuncio } from './anuncios.js';
import { obtenerLiga, registrarPuntos, calcularPuntos, formatoCierre, marcarResultadoVisto, nombreDivision, DIVISIONES } from './ranking.js';
import {
  estrellasDe, registrarVictoria, tutorialVisto, marcarTutorial, inicioVisto, marcarInicio, memoVisto, marcarMemo,
  mundoDesbloqueado, nivelDesbloqueado, siguientePendiente, sumarKPI, kpiTotal,
  registrarDia, rachaDias, mejorRacha, calendarioAsistencia, presenteHoy, primerDia
} from './progreso.js';
import { AVATARES, MARCOS, avatarHTML, marcoPorId } from './avatares.js';
import { perfil, numeroLegajo, guardarCredencial, notarDivision, registrarPartida, NOMBRE_MAX } from './perfil.js';
import { estadoLogros, revisarLogros, iconoLogro } from './logros.js';
import { estadoCuenta, iniciarSesion, eliminarCuenta } from './cuenta.js';
import { sonar, iniciarSonido } from './sonido.js';
import { vibrar } from './haptica.js';
import { ajuste, cambiarAjuste } from './ajustes.js';
import {
  info, suscribirLegajo, sumarLlamado, reeducar, borrarMarca, legajoLleno, formatoCuenta, MAX_OPORTUNIDADES
} from './legajo.js';

const CONFIRMACION_MS = 2600;
// Mapa calendario: columnas (días de la semana) por piso y bajada corta.
const DIAS_CAL = ['LUN', 'MAR', 'MIÉ', 'JUE', 'VIE', 'SÁB', 'DOM'];
const DIAS_LARGOS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
const COLS_PISO = { 5: 5, 6: 6 }; // respaldo para datos viejos (un tamaño por mundo)
const SUB_PISO = {
  1: 'Lunes a viernes. Como corresponde.',
  2: 'Ahora la semana tiene seis días.',
  3: 'El domingo también se abolió.',
  4: 'Después del domingo, lunes. Sin nada raro.',
  5: 'De 9 a 17. Voluntariamente.',
};
// Respaldo si data/frases.json no trae 'mapa'
const FRASES_MAPA = { lunes: ['{dia} {n}. Te toca.'], cierre: ['{dia} {n}. Cerramos la semana y te dejo ir. Mentira.'], finde: ['{dia} {n}. Te toca.'], general: ['{dia} {n}. Te toca.'] };
const ESTRELLA_MINI = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.7 19.4l1.2-6L3.4 9.3l6-.7z" fill="currentColor"/></svg>';

let D = null;
let raiz = null;
let limpiezas = [];

const esc = s => String(s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
const mundos = () => D.niveles.mundos;
const nombreIA = () => (D.frases.ia && D.frases.ia.nombre) || 'MAIA';
const movimientoReducido = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

export function iniciarUI(datos, app) {
  D = datos;
  raiz = app;
  iniciarSonido();
  crearNav();
  // Respuesta al tocar cualquier botón: clic suave + háptico liviano (las casillas y pestañas tienen el suyo).
  document.addEventListener('pointerdown', ev => {
    const b = ev.target.closest('button, a[href]');
    if (!b || b.disabled || b.matches('.celda, .cal-dia, .nav-tab, [data-sin-sonido]')) return;
    sonar('boton');
    vibrar('tap');
  }, true);
  document.addEventListener('touchstart', () => {}, { passive: true }); // iOS: habilita :active
  // Primer arranque: bienvenida → pantalla de título (y de ahí al onboarding).
  // Los siguientes: bienvenida amarilla → directo al mapa (pestaña Agendas).
  finBienvenida = performance.now() + DUR_BIENVENIDA();
  revisarLogros(mundos()); // primera vez: línea base (no festeja lo ya ganado)
  // (si cerró la app en medio del onboarding, retoma el onboarding sin pasar por el título)
  if (!inicioVisto()) pantallaInicio();
  else if (!tutorialVisto()) pantallaOnboarding();
  else pantallaMapa();
  bienvenida();
  suscribirLegajo((_, recuperadas) => {
    if (recuperadas > 0) aviso(azar(D.frases.prescripcion));
  });
}

// ---------- Barra inferior (4 pestañas) ----------
const PESTANAS = [
  { id: 'agendas', txt: 'Agendas', ico: 'calendario', ir: () => pantallaMapa(pisoVisto == null ? undefined : pisoVisto) },
  { id: 'liga', txt: 'Liga', ico: 'trofeo', ir: () => pantallaRanking({}) },
  { id: 'asistencia', txt: 'Asistencia', ico: 'asistencia', ir: () => pantallaRacha() },
  { id: 'legajo', txt: 'Legajo', ico: 'perfil', ir: () => pantallaPerfil() }
];
let nav = null, pestanaActual = null;

function crearNav() {
  nav = document.createElement('nav');
  nav.className = 'barra-nav oculta';
  nav.setAttribute('aria-label', 'Secciones');
  nav.innerHTML = '<span class="nav-pastilla" aria-hidden="true"></span>' + PESTANAS.map(p => `
    <button class="nav-tab" data-tab="${p.id}">
      <span class="nav-ico">${ICONO[p.ico]}</span><span class="nav-txt">${p.txt}</span>
      ${p.id === 'liga' ? '<span class="nav-insignia amarilla" hidden></span>' : p.id === 'asistencia' ? '<span class="nav-insignia verde" hidden></span>' : ''}
    </button>`).join('');
  raiz.appendChild(nav);
  nav.addEventListener('click', ev => {
    const b = ev.target.closest('.nav-tab');
    if (!b) return;
    const p = PESTANAS.find(x => x.id === b.dataset.tab);
    vibrar('tap');
    if (p.id === pestanaActual) { reiniciarClase(b.querySelector('.nav-ico'), 'rebota'); return; }
    sonar('pestana');
    p.ir();
  });
}

function reiniciarClase(nodo, clase) {
  if (!nodo) return;
  nodo.classList.remove(clase); void nodo.offsetWidth; nodo.classList.add(clase);
}

function marcarNav(id) {
  nav.classList.toggle('oculta', !id);
  nav.inert = !id;
  document.body.dataset.nav = id ? '1' : '';
  if (!id) { pestanaActual = null; return; }
  const i = PESTANAS.findIndex(p => p.id === id);
  nav.style.setProperty('--activa', i);
  nav.querySelectorAll('.nav-tab').forEach((b, k) => {
    const activa = k === i;
    if (activa && !b.classList.contains('activa')) reiniciarClase(b.querySelector('.nav-ico'), 'rebota');
    b.classList.toggle('activa', activa);
    if (activa) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  });
  pestanaActual = id;
  actualizarInsignias();
}

function ponerInsignia(nodo, texto) {
  if (!nodo) return;
  const antes = nodo.textContent;
  nodo.hidden = !texto;
  if (texto && antes !== texto) {
    nodo.textContent = texto;
    if (antes) reiniciarClase(nodo, 'salta');
  }
}
async function actualizarInsignias() {
  const r = rachaDias();
  ponerInsignia(nav.querySelector('.nav-insignia.verde'), r > 0 ? String(r) : '');
  try {
    const liga = await obtenerLiga();
    const i = liga.jugadores.findIndex(j => j.esVos);
    ponerInsignia(nav.querySelector('.nav-insignia.amarilla'), i >= 0 ? `${i + 1}°` : '');
  } catch (e) { /* sin liga: sin insignia */ }
}

// Monta una pantalla con transición suave: la anterior sale (fundido/deslizamiento) y la nueva entra.
// Entre pestañas se desliza hacia el lado de la pestaña elegida.
let indicePrevio = -1;
function montar(html, clase, { pestana = null } = {}) {
  limpiezas.forEach(fn => { try { fn(); } catch (e) { /* nada */ } });
  limpiezas = [];
  document.querySelectorAll('.capa').forEach(c => c.remove());
  const viejo = raiz.querySelector('.pantalla:not(.saliendo)');
  const idx = pestana ? PESTANAS.findIndex(p => p.id === pestana) : -1;
  let entra = 'entra', sale = 'sale';
  if (idx >= 0 && indicePrevio >= 0 && idx !== indicePrevio) {
    entra = idx > indicePrevio ? 'entra-der' : 'entra-izq';
    sale = idx > indicePrevio ? 'sale-izq' : 'sale-der';
  }
  const main = document.createElement('main');
  main.className = `pantalla ${clase}${pestana ? ' con-nav' : ''}`;
  main.innerHTML = html;
  raiz.insertBefore(main, nav);
  if (viejo) {
    if (movimientoReducido()) viejo.remove();
    else {
      viejo.classList.add('saliendo', sale);
      viejo.inert = true;
      viejo.setAttribute('aria-hidden', 'true');
      setTimeout(() => viejo.remove(), 300);
      main.classList.add(entra);
      main.addEventListener('animationend', function fin(e) {
        if (e.target !== main) return;
        main.classList.remove(entra);
        main.removeEventListener('animationend', fin);
      });
    }
  }
  window.scrollTo(0, 0);
  document.body.dataset.pantalla = clase.split(' ')[0];
  marcarNav(pestana);
  indicePrevio = idx;
  return main;
}

// ---------- Aviso flotante ----------
function aviso(texto) {
  if (!texto) return;
  document.querySelectorAll('.aviso').forEach(a => a.remove());
  const a = document.createElement('div');
  a.className = 'aviso';
  a.setAttribute('role', 'status');
  a.innerHTML = `<span class="aviso-maia">${maiaMini('feliz')}</span><p>${esc(texto)}</p>`;
  document.body.appendChild(a);
  requestAnimationFrame(() => a.classList.add('visible'));
  setTimeout(() => { a.classList.remove('visible'); setTimeout(() => a.remove(), 400); }, 3600);
}

// ---------- Modal (hoja inferior) ----------
// hoja: true → asa para arrastrar, cierra al tocar el fondo o al deslizar hacia abajo.
function abrirModal(html, clase = '', { hoja = false } = {}) {
  const capa = document.createElement('div');
  capa.className = 'capa capa-modal';
  capa.setAttribute('role', 'dialog');
  capa.setAttribute('aria-modal', 'true');
  capa.innerHTML = `<div class="modal ${clase}">${hoja ? '<div class="hoja-asa" aria-hidden="true"></div>' : ''}${html}</div>`;
  document.body.appendChild(capa);
  requestAnimationFrame(() => capa.classList.add('visible'));
  sonar('hojaAbre');
  const extras = [];
  let cerrada = false;
  const caja = capa.querySelector('.modal');
  const cerrarModal = () => {
    if (cerrada) return;
    cerrada = true;
    extras.forEach(fn => fn());
    caja.style.transition = '';
    caja.style.transform = '';
    capa.classList.remove('visible');
    sonar('hojaCierra');
    setTimeout(() => capa.remove(), 300);
  };
  caja.tabIndex = -1;
  setTimeout(() => caja.focus({ preventScroll: true }), 60);
  if (hoja) {
    capa.addEventListener('click', ev => { if (ev.target === capa) cerrarModal(); });
    // Deslizar hacia abajo para cerrar (sigue al dedo; suelta con resorte si no llega al umbral)
    let y0 = null, dy = 0, arrastra = false, id = null;
    const mover = ev => {
      if (y0 === null || ev.pointerId !== id) return;
      dy = Math.max(0, ev.clientY - y0);
      if (!arrastra && dy > 8) { arrastra = true; caja.style.transition = 'none'; }
      if (arrastra) caja.style.transform = `translateY(${dy}px)`;
    };
    const soltar = ev => {
      if (y0 === null || ev.pointerId !== id) return;
      y0 = null;
      if (!arrastra) return;
      arrastra = false;
      if (dy > 90) { cerrarModal(); return; }
      caja.style.transition = '';
      caja.style.transform = '';
    };
    caja.addEventListener('pointerdown', ev => {
      if (caja.scrollTop > 0) return;
      y0 = ev.clientY; dy = 0; id = ev.pointerId;
    });
    // Si un arrastre terminó, el clic que lo sigue no debe activar botones
    caja.addEventListener('click', ev => { if (dy > 8) { ev.stopPropagation(); ev.preventDefault(); dy = 0; } }, true);
    window.addEventListener('pointermove', mover);
    window.addEventListener('pointerup', soltar);
    window.addEventListener('pointercancel', soltar);
    extras.push(() => {
      window.removeEventListener('pointermove', mover);
      window.removeEventListener('pointerup', soltar);
      window.removeEventListener('pointercancel', soltar);
    });
  }
  return { capa, cerrar: cerrarModal, alCerrar: fn => extras.push(fn) };
}

// ---------- Ajustes (hoja del engranaje) ----------
const VERSION = '0.9';
function abrirAjustes() {
  const tarjeta = (clave, ico, txt) => `
    <button class="ajuste-tarjeta" role="switch" aria-checked="${ajuste(clave)}" data-ajuste="${clave}" data-sin-sonido>
      ${ico}<span>${txt}</span><span class="interruptor" aria-hidden="true"><i></i></span>
    </button>`;
  const fila = (clase, ico, txt, der, href) => href
    ? `<a class="ajuste-fila ${clase}" href="${href}"><span class="ajuste-ico">${ico}</span><b>${txt}</b>${der}</a>`
    : `<button class="ajuste-fila ${clase}"><span class="ajuste-ico">${ico}</span><b>${txt}</b>${der}</button>`;
  const chev = `<span class="ajuste-chev">${ICONO.chevron}</span>`;
  const m = abrirModal(`
    <div class="ajustes">
      <div class="ajustes-cab">
        <span class="ajustes-maia">${maiaMini('feliz')}</span>
        <div><h2>Ajustes</h2><p>Cambiá lo que quieras. Nosotros también.</p></div>
      </div>
      <div class="ajustes-interruptores">
        ${tarjeta('musica', ICONO.musica, 'Música')}
        ${tarjeta('sonidos', ICONO.altavoz, 'Sonidos')}
        ${tarjeta('vibracion', ICONO.vibra, 'Vibración')}
      </div>
      <div class="ajustes-filas">
        ${fila('guardar', ICONO.nube, 'Guardar progreso', (estadoCuenta().vinculada ? '' : '<span class="ajuste-insignia">Sin guardar</span>') + chev)}
        ${fila('idioma', ICONO.globo, 'Idioma', '<span class="ajuste-valor">Español</span>')}
        ${fila('como', ICONO.reglas, 'Cómo se juega', chev)}
        ${fila('soporte', ICONO.soporte, 'Soporte', chev, 'mailto:support@chaccal.com')}
      </div>
      <div class="ajustes-legales">
        <a href="https://chaccal.com/privacidad" target="_blank" rel="noopener">Privacidad</a>
        <a href="https://chaccal.com/terminos" target="_blank" rel="noopener">Términos</a>
      </div>
      <p class="ajustes-version">HUMAIA Inc. · versión ${VERSION}</p>
    </div>`, 'modal-ajustes', { hoja: true });
  m.capa.querySelectorAll('[data-ajuste]').forEach(b => b.addEventListener('click', () => {
    const clave = b.dataset.ajuste;
    const v = cambiarAjuste(clave, !ajuste(clave));
    b.setAttribute('aria-checked', String(v));
    sonar('interruptor', v);
    if (clave === 'vibracion' && v) vibrar('medio');
  }));
  m.capa.querySelector('.idioma').addEventListener('click', () => aviso('Por ahora, solo español. Lo decidió el algoritmo.'));
  m.capa.querySelector('.como').addEventListener('click', () => { m.cerrar(); setTimeout(abrirReglas, 220); });
  m.capa.querySelector('.guardar').addEventListener('click', () => { m.cerrar(); setTimeout(abrirGuardar, 220); });
}

// ---------- Guardar progreso (cuenta) ----------
const LOGO_APPLE = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M16.4 12.7c0-2.4 2-3.5 2-3.6-1.1-1.6-2.8-1.8-3.4-1.8-1.4-.1-2.8.9-3.5.9s-1.8-.8-3-.8c-1.5 0-3 .9-3.8 2.3-1.6 2.8-.4 7 1.2 9.3.8 1.1 1.7 2.4 2.9 2.3 1.2 0 1.6-.7 3-.7s1.8.7 3 .7c1.3 0 2.1-1.1 2.8-2.3.9-1.3 1.3-2.6 1.3-2.6s-2.5-1-2.5-3.7zM14.2 5.6c.6-.8 1.1-1.9 1-3-1 0-2.1.7-2.8 1.5-.6.7-1.2 1.8-1 2.9 1.1.1 2.1-.6 2.8-1.4z"/></svg>';
const LOGO_GOOGLE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21.6 12.2c0-.7-.1-1.3-.2-1.9H12v3.7h5.4a4.6 4.6 0 0 1-2 3v2.5h3.2c1.9-1.7 3-4.3 3-7.3z" fill="#4285F4"/><path d="M12 22c2.7 0 5-.9 6.6-2.5l-3.2-2.5c-.9.6-2 1-3.4 1-2.6 0-4.8-1.8-5.6-4.1H3.1v2.6A10 10 0 0 0 12 22z" fill="#34A853"/><path d="M6.4 13.9a6 6 0 0 1 0-3.8V7.5H3.1a10 10 0 0 0 0 9z" fill="#FBBC05"/><path d="M12 6c1.5 0 2.8.5 3.8 1.5l2.8-2.8A10 10 0 0 0 3.1 7.5l3.3 2.6C7.2 7.8 9.4 6 12 6z" fill="#EA4335"/></svg>';
function abrirGuardar() {
  const c = estadoCuenta();
  const m = abrirModal(`
    <div class="guardar-hoja">
      <div class="guardar-maia pop">${maia('sospechosa', 'flota', 112)}</div>
      <h2>Guardar progreso</h2>
      <p>${c.vinculada ? `Tu legajo está guardado con ${c.proveedor === 'apple' ? 'Apple' : 'Google'}. Lo vigilamos de cerca.` : 'Si cambiás de teléfono, tu legajo viene con vos.<br>Todo. Absolutamente todo.'}</p>
      <button class="boton boton-apple" data-prov="apple">${LOGO_APPLE}Continuar con Apple</button>
      <button class="boton boton-google" data-prov="google">${LOGO_GOOGLE}Continuar con Google</button>
      <button class="guardar-eliminar">Eliminar cuenta</button>
      <p class="guardar-nota">Borra tu legajo de nuestros servidores. No hay vuelta atrás.</p>
    </div>`, 'modal-guardar', { hoja: true });
  m.capa.querySelectorAll('[data-prov]').forEach(b => b.addEventListener('click', async () => {
    b.disabled = true;
    const r = await iniciarSesion(b.dataset.prov);
    b.disabled = false;
    if (r.ok) { sonar('ascenso'); vibrar('exito'); m.cerrar(); aviso('Legajo guardado. Ahora te seguimos a todos lados.'); return; }
    if (r.motivo === 'cancelado') return;
    vibrar('tap');
    aviso(r.motivo === 'no-disponible' ? 'Disponible en la app. Acá todavía confiamos en tu memoria.' : 'No pudimos guardar. Probá de nuevo.');
  }));
  m.capa.querySelector('.guardar-eliminar').addEventListener('click', () => { m.cerrar(); setTimeout(confirmarEliminar, 220); });
}

function confirmarEliminar() {
  const m = abrirModal(`
    <div class="hoja-centro eliminar-hoja">
      <div class="pop">${maia('decepcionada', '', 96)}</div>
      <h2>¿Eliminar tu cuenta?</h2>
      <p class="texto">Se borra todo: agendas, sellos, liga, logros y tu credencial. Volvés a tu primer día. No hay vuelta atrás.</p>
      <div class="botones">
        <button class="boton boton-peligro si">ELIMINAR TODO</button>
        <button class="boton boton-fantasma no">CANCELAR</button>
      </div>
    </div>`, 'modal-eliminar');
  m.capa.querySelector('.no').addEventListener('click', m.cerrar);
  m.capa.querySelector('.si').addEventListener('click', async () => {
    vibrar('error');
    sonar('error');
    await eliminarCuenta();
    // Arranca de cero, como la primera vez (sin parámetros de depuración)
    setTimeout(() => { location.href = location.pathname; }, 250);
  });
}

// ---------- Legajo (marcas) ----------
// Los 3 puntos arrancan vacíos (grises): cada error deja una marca roja en tu legajo; con 3, afuera.
// Marca nueva: el punto se llena de rojo con un pop y el legajo tiembla (+ sonido de error).
// Marca borrada (video o prescripción): el rojo se apaga a gris con un rebote (+ sonido positivo).
function puntosLegajo(i) {
  let h = '';
  for (let k = 0; k < MAX_OPORTUNIDADES; k++) h += `<span class="punto-legajo ${k < i.marcas ? 'marca' : ''}"></span>`;
  return h;
}
function enlazarLegajo(el) {
  const pintar = (i) => {
    el.querySelectorAll('[data-legajo]').forEach(w => {
      const pts = w.querySelector('.legajo-puntos');
      if (pts && pts.dataset.m !== String(i.marcas)) {
        const antes = pts.dataset.m === undefined ? null : +pts.dataset.m;
        pts.dataset.m = i.marcas;
        if (antes === null) pts.innerHTML = puntosLegajo(i);
        else {
          const puntos = [...pts.children];
          puntos.forEach((d, k) => d.classList.toggle('marca', k < i.marcas));
          if (i.marcas > antes) {
            for (let k = antes; k < i.marcas; k++) { puntos[k].classList.remove('borra'); reiniciarClase(puntos[k], 'nueva'); }
            reiniciarClase(w, 'sacude');
            setTimeout(() => sonar('marca'), 120);
          } else if (i.marcas < antes) {
            for (let k = i.marcas; k < antes; k++) { puntos[k].classList.remove('nueva'); puntos[k].style.setProperty('--del', (antes - 1 - k) * 120 + 'ms'); reiniciarClase(puntos[k], 'borra'); }
            reiniciarClase(w, 'festeja');
            sonar('borraMarca');
            vibrar('exito');
          }
        }
      }
      const t = w.querySelector('.legajo-texto');
      if (t) t.textContent = i.marcas <= 0 ? '' : formatoCuenta(i.ms);
      w.setAttribute('aria-label', `Legajo: ${i.marcas} de ${MAX_OPORTUNIDADES} marcas`);
    });
  };
  pintar(info());
  limpiezas.push(suscribirLegajo(pintar));
  el.querySelectorAll('[data-legajo]').forEach(w => w.addEventListener('click', () => {
    const i = info();
    if (i.marcas <= 0) { aviso('Tu legajo está impecable. Por ahora.'); return; }
    modalReeducar();
  }));
}
const widgetLegajo = (extra = '') => `<button class="legajo ${extra}" data-legajo><span class="legajo-rotulo">LEGAJO</span><span class="legajo-puntos"></span><span class="legajo-texto"></span></button>`;

async function verReeducacion() {
  await mostrarAnuncio({
    titulo: 'Programa de Reeducación Laboral',
    subtitulo: 'Al terminar, tu legajo queda como nuevo',
    frase: azar(D.frases.pausaPublicitaria),
    recompensa: 'Recompensa: legajo sin marcas'
  });
  reeducar();
  return azar(D.frases.reeducacion);
}

function modalReeducar() {
  const i = info();
  const m = abrirModal(`
    <div class="hoja-centro">
      ${maia('sospechosa', '', 120)}
      <p class="etiqueta">RECURSOS HUMANOS</p>
      <h2>Tu legajo tiene ${i.marcas} ${i.marcas === 1 ? 'marca' : 'marcas'}</h2>
      <p class="texto">Con 3, afuera. Se borra una cada 30 minutos. O podés reeducarte ahora con un video corto.</p>
      <div class="botones">
        <button class="boton boton-primario si">${ICONO.play}REEDUCARME</button>
        <button class="boton boton-secundario no">AHORA NO</button>
      </div>
    </div>`);
  m.capa.querySelector('.si').addEventListener('click', async () => { m.cerrar(); aviso(await verReeducacion()); });
  m.capa.querySelector('.no').addEventListener('click', m.cerrar);
}

function modalLegajoLleno({ alReeducar, alPrescribir, alSalir, textoSalir = 'VOLVER AL MAPA' } = {}) {
  const m = abrirModal(`
    <div class="hoja-centro">
      ${maia('decepcionada', '', 130)}
      <p class="etiqueta">RECURSOS HUMANOS · NOTIFICACIÓN</p>
      <h2>Legajo lleno</h2>
      <p class="texto">${esc(azar(D.frases.legajoLleno))}</p>
      <p class="cuenta-regresiva">Se borra una marca en <b class="cr"></b></p>
      <div class="botones">
        <button class="boton boton-primario si">${ICONO.play}REEDUCARME (VIDEO)</button>
        <button class="boton boton-secundario no">${esc(textoSalir)}</button>
      </div>
    </div>`, 'modal-suspension');
  const cr = m.capa.querySelector('.cr');
  const pintar = (i) => {
    cr.textContent = formatoCuenta(i.ms);
    if (i.vidas > 0) { m.cerrar(); if (alPrescribir) alPrescribir(); }
  };
  pintar(info());
  m.alCerrar(suscribirLegajo(pintar));
  m.capa.querySelector('.si').addEventListener('click', async () => {
    m.cerrar();
    const frase = await verReeducacion();
    if (alReeducar) alReeducar(frase);
  });
  m.capa.querySelector('.no').addEventListener('click', () => { m.cerrar(); if (alSalir) alSalir(); });
  return m;
}

// ---------- BIENVENIDA (pantalla amarilla al abrir la app) ----------
const DUR_BIENVENIDA = () => movimientoReducido() ? 600 : 1900;
let finBienvenida = 0; // performance.now() en que sale la bienvenida (las entradas animadas la esperan)
function bienvenida() {
  const s = document.createElement('div');
  s.className = 'bienvenida';
  s.setAttribute('aria-hidden', 'true');
  s.innerHTML = `<div class="bienvenida-cara">${maiaCara('', 'der')}</div><div class="bienvenida-carga"><i></i><i></i><i></i></div><div class="bienvenida-logo">HUMAIA<small> Inc.</small></div>`;
  document.body.appendChild(s);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = '#FFC83D';
  const dur = Math.max(0, finBienvenida - performance.now());
  setTimeout(() => {
    s.classList.add('sale');
    if (meta) meta.content = '#FFFFFF';
    setTimeout(() => s.remove(), 450);
  }, dur);
}

// ---------- INICIO ----------
function pantallaInicio() {
  const nuevo = !tutorialVisto();
  const el = montar(`
    <div class="inicio-centro">
      <div class="inicio-fichas">
        <span class="pop" style="--del:0ms">${ficha('T', 22)}</span>
        <span class="pop" style="--del:60ms">${ficha('R', 22)}</span>
        <span class="pop" style="--del:120ms">${ficha('P', 22)}</span>
      </div>
      <div class="pop" style="--del:150ms">${maia('feliz', 'flota', 210)}</div>
      <div class="sube" style="--del:350ms">
        <h1 class="inicio-titulo">${logotipo('grande')}</h1>
        <p class="inicio-sub">Un puzzle de agendas.<br>Tu jefa es una IA.</p>
      </div>
    </div>
    <div class="botones sube" style="--del:500ms">
      <button class="boton boton-primario principal">${nuevo ? 'EMPEZAR' : 'SEGUIR TRABAJANDO'}</button>
      <button class="boton boton-secundario secundario">${nuevo ? 'YA TENGO LEGAJO' : 'VER MAPA'}</button>
    </div>`, 'inicio');
  el.querySelector('.principal').addEventListener('click', () => {
    marcarInicio();
    if (nuevo) pantallaOnboarding();
    else { const s = siguientePendiente(mundos()); entrarANivel(s.mi, s.ni); }
  });
  el.querySelector('.secundario').addEventListener('click', () => {
    marcarInicio();
    if (nuevo) marcarTutorial();
    pantallaMapa();
  });
}

// ---------- ONBOARDING (6 pasos, estilo Duolingo) ----------
function burbujaMaia(estado, texto, tam = 100) {
  return `<div class="maia-fila sube">${maia(estado, 'flota', tam)}<div class="burbuja">${esc(texto)}</div></div>`;
}
function filaFichas(tipos, tam, extra = '') {
  return `<div class="fila-fichas ${extra}">${tipos.map((t, k) => `<span class="pop" style="--del:${150 + k * 150}ms">${ficha(t, tam)}</span>`).join('')}</div>`;
}

function pantallaOnboarding() {
  const el = montar(`
    <div class="onb-barra">
      <button class="boton-icono volver" aria-label="Volver">${ICONO.atras}</button>
      <div class="progreso"><span></span></div>
    </div>
    <div class="onb-paso"></div>
    <div class="onb-pie"></div>`, 'onboarding');
  const barra = el.querySelector('.onb-barra');
  const prog = el.querySelector('.progreso span');
  const paso = el.querySelector('.onb-paso');
  const pie = el.querySelector('.onb-pie');
  let i = 1;
  let celda = '', intentos = 0;
  const CICLO = { '': 'T', T: 'R', R: 'P', P: '' };

  const boton = (txt, activo = true) => `<button class="boton ${activo ? 'boton-primario' : 'boton-apagado'} seguir" ${activo ? '' : 'disabled'}>${txt}</button>`;

  function pintar() {
    barra.hidden = i === 1 || i === 6;
    prog.style.width = Math.round(((i - 1) / 5) * 100) + '%';
    if (i === 1) {
      paso.innerHTML = `<div class="onb-centro sube">${maia('hablando', 'flota', 190)}<div class="burbuja burbuja-centro">¡Hola! Soy ${esc(nombreIA())}, el Departamento de Recursos Humanos. Desde hoy organizo tu vida. Con cariño.</div></div>`;
      pie.innerHTML = boton('CONTINUAR');
    } else if (i === 2) {
      paso.innerHTML = burbujaMaia('hablando', 'Tu trabajo es simple: completar agendas. Cada casilla es una hora.') + `
        <div class="onb-centro">
          <div class="fila-fichas grande">
            ${['T', 'R', 'P'].map((t, k) => `<span class="pop con-nombre" style="--del:${150 + k * 150}ms">${ficha(t, 84)}<b>${NOMBRE[t]}</b></span>`).join('')}
          </div>
          <div class="tarjeta-gris sube" style="--del:700ms">
            <div class="ciclo">${ficha('vacia', 36)}<i>${ICONO.flecha}</i>${ficha('T', 36)}<i>${ICONO.flecha}</i>${ficha('R', 36)}<i>${ICONO.flecha}</i>${ficha('P', 36)}</div>
            <p>Tocá una casilla para cambiar su actividad.</p>
          </div>
        </div>`;
      pie.innerHTML = boton('CONTINUAR');
    } else if (i === 3) {
      paso.innerHTML = burbujaMaia('sospechosa', 'Regla 1: nunca dos iguales seguidas. La monotonía está prohibida.') + `
        <div class="onb-centro estirado">
          <div class="ejemplo mal sube" style="--del:150ms">
            <p>${ICONO.cerrar}Dos Trabajos seguidos: exceso de pasión</p>
            <div class="fila-fichas tiembla"><span class="par-malo">${ficha('T', 62)}${ficha('T', 62)}</span>${ficha('R', 62)}</div>
          </div>
          <div class="ejemplo bien sube" style="--del:400ms">
            <p>${ICONO.check}Así sí: cada hora cambia</p>
            <div class="fila-fichas">${ficha('T', 62)}${ficha('R', 62)}${ficha('T', 62)}</div>
          </div>
          <p class="nota sube" style="--del:600ms">Vale de izquierda a derecha → y de arriba hacia abajo ↓</p>
        </div>`;
      pie.innerHTML = boton('CONTINUAR');
    } else if (i === 4) {
      paso.innerHTML = burbujaMaia('hablando', 'Regla 2: cada día tiene su cupo de Reuniones. Ni una más. Ni una menos.') + `
        <div class="onb-centro">
          <div class="tarjeta-gris fila-cupo sube" style="--del:150ms">
            <span class="cupo-demo pop" style="--del:1100ms">2</span>
            ${['R', 'T', 'R', 'P'].map((t, k) => `<span class="pop" style="--del:${300 + k * 150}ms">${ficha(t, 54)}</span>`).join('')}
          </div>
          <p class="nota sube" style="--del:400ms">El número al costado de cada día y arriba de cada hora dice cuántas Reuniones lleva. Se pone verde al completarse.</p>
        </div>`;
      pie.innerHTML = boton('CONTINUAR');
    } else if (i === 5) {
      const ok = celda === 'P', mal = celda === 'T' || celda === 'R';
      const estado = mal ? 'decepcionada' : ok ? 'feliz' : 'hablando';
      const cls = mal ? (intentos % 2 ? 'tiembla-a' : 'tiembla-b') : (celda ? '' : 'brilla-ring');
      paso.innerHTML = burbujaMaia(estado, 'Tu primera agenda. Sin presión. Bueno, un poco.') + `
        <div class="onb-centro">
          <div class="mini-agenda">
            <span></span><b>9 h</b><b>10 h</b><b>11 h</b>
            <b>Lun</b>${ficha('P', 72)}${ficha('R', 72)}${ficha('T', 72)}
            <b>Mar</b>${ficha('T', 72)}${ficha('P', 72)}${ficha('R', 72)}
            <b>Mié</b>${ficha('R', 72)}${ficha('T', 72)}
            <button class="celda-prueba ${cls}" aria-label="Miércoles a las 11: tocá para cambiar">${ficha(celda || 'vacia', 72)}</button>
          </div>
        </div>
        ${!celda ? '<div class="feedback neutro">Tocá la casilla vacía hasta dar con la actividad correcta.</div>' : ''}
        ${mal ? '<div class="feedback mal">Al lado hay Trabajo y arriba hay Reunión. No se repite: probá la que falta.</div>' : ''}
        ${ok ? '<div class="feedback bien pop">¡Correcto! Queda Pausa. Tu legajo sonríe.</div>' : ''}`;
      paso.querySelector('.celda-prueba').addEventListener('click', () => { celda = CICLO[celda]; intentos++; pintar(); });
      pie.innerHTML = boton('CONTINUAR', ok);
    } else {
      paso.innerHTML = `
        <div class="onb-centro sube">
          <div class="pop">${maia('feliz', 'flota', 190)}</div>
          <h2 class="titulo-grande">¡Bienvenido a la Inducción!</h2>
          <p class="texto-centro">Tu legajo ya está abierto. Ahí anotamos todo lo bueno. Y todo lo otro.</p>
          <div class="sellos">${[0, 1, 2].map(k => `<span class="pop" style="--del:${300 + k * 150}ms">${sello(true, 60)}</span>`).join('')}</div>
        </div>`;
      pie.innerHTML = boton('IR AL MAPA');
    }
    const b = pie.querySelector('.seguir');
    if (b && !b.disabled) b.addEventListener('click', () => {
      if (i < 6) { i++; pintar(); } else { marcarTutorial(); pantallaMapa(); }
    });
  }
  el.querySelector('.volver').addEventListener('click', () => { if (i > 1) { i--; celda = ''; pintar(); } });
  pintar();
}

// ---------- Reglas (modal) ----------
function abrirReglas() {
  const m = abrirModal(`
    <div class="reglas-hoja">
      <div class="maia-fila">${maia('hablando', '', 72)}<div class="burbuja">Las políticas de la empresa. Son tres. Por ahora.</div></div>
      <div class="regla-item"><div class="fila-fichas">${ficha('T', 40)}${ficha('R', 40)}${ficha('T', 40)}</div><div><b>Nunca dos iguales seguidas</b><p>La hora de después no repite a la de antes →</p></div></div>
      <div class="regla-item"><div class="col-fichas">${ficha('P', 40)}${ficha('T', 40)}</div><div><b>El día siguiente tampoco</b><p>Misma hora, de arriba hacia abajo ↓</p></div></div>
      <div class="regla-item"><div class="fila-fichas"><span class="cupo-demo chico">2</span>${ficha('R', 40)}${ficha('P', 40)}${ficha('R', 40)}</div><div><b>Respetá el cupo de Reuniones</b><p>El número dice cuántas lleva cada día y cada hora.</p></div></div>
      <button class="boton boton-primario ok">ENTENDIDO</button>
    </div>`);
  m.capa.querySelector('.ok').addEventListener('click', m.cerrar);
}

// ---------- MAPA (un piso por página, deslizando de costado) ----------
// Cada piso es una página del carrusel (scroll-snap horizontal). Solo se pinta el contenido
// de la página visible y sus vecinas, así que agregar pisos no encarece el mapa.
let pisoVisto = null; // piso que estaba mirando el jugador (para volver desde otras pestañas)
let recienAprobada = null; // agenda recién aprobada por primera vez: al volver al mapa se "sella"

function pantallaMapa(pisoInicial) {
  const ms = mundos();
  const sig = siguientePendiente(ms);
  const sellar = recienAprobada;
  recienAprobada = null;
  const F = Object.assign({}, FRASES_MAPA, D.frases.mapa || {});
  const fraseMapa = (col, cols, n) => {
    const lista = col === 0 ? F.lunes : col === cols - 1 ? F.cierre : col >= 5 ? F.finde : F.general;
    return lista[n % lista.length].replace('{dia}', DIAS_LARGOS[col]).replace('{n}', n);
  };

  function paginaPiso(m, mi) {
    const abierto = mundoDesbloqueado(ms, mi);
    const cols = m.cols || COLS_PISO[m.tamano] || 7;
    const hechos = m.niveles.filter(nv => estrellasDe(nv.id) > 0).length;
    let actualCol = -1, actualN = 0;
    const celdas = m.niveles.map((nv, ni) => {
      const ab = nivelDesbloqueado(ms, mi, ni);
      const est = estrellasDe(nv.id);
      const actual = sig.mi === mi && sig.ni === ni && ab;
      if (actual) { actualCol = ni % cols; actualN = nv.n; }
      const sella = sellar === nv.id && est > 0 && !actual;
      const clase = (actual ? 'actual' : est ? 'hecho' : ab ? 'abierto' : 'bloqueado') + (sella ? ' sellando' : '') + (actual && sellar ? ' llega' : '');
      // El tamaño del tablero es sorpresa: las hechas muestran sus sellos y el resto solo el número.
      const pie = est && !actual ? `<span class="cal-sellos" aria-hidden="true">${Array.from({ length: est }, (_, k) => `<i style="--s:${k}">${ESTRELLA_MINI}</i>`).join('')}</span>` : '';
      return `<button class="cal-dia ${clase}" style="--k:${ni}" data-mundo="${mi}" data-nivel="${ni}" aria-label="Agenda ${nv.n}${est ? ', ' + est + ' sellos' : ''}${ab ? '' : ', bloqueada'}"><b>${nv.n}</b>${pie}</button>`;
    }).join('');
    // Línea de MAIA: la agenda actual si está en este piso; si no, la primera pendiente del piso.
    let linea;
    if (actualCol >= 0) linea = fraseMapa(actualCol, cols, actualN);
    else if (!abierto) linea = azar(F.cerrado || ['Piso cerrado. Terminá el anterior y hablamos.']);
    else if (hechos === m.niveles.length) linea = azar(F.completo || ['Piso completo. Nadie te lo pidió, pero gracias.']);
    else {
      const ni = m.niveles.findIndex(nv => !estrellasDe(nv.id));
      linea = fraseMapa(ni % cols, cols, m.niveles[ni].n);
    }
    const sub = m.sub || SUB_PISO[m.id] || 'Otro piso. Mismo sueldo.';
    return `
      <header class="mundo-tarjeta">
        <div>
          <span class="mundo-etiqueta">PISO ${mi + 1}</span>
          <b>${esc(m.nombre)}</b>
          <span class="mundo-sub">${esc(sub)}</span>
        </div>
        <div class="mundo-acciones">
          <span class="mundo-avance">${hechos}/${m.niveles.length}</span>
          ${abierto ? `<button class="boton-memo" data-memo="${mi}" aria-label="Leer el memo de ${esc(m.nombre)}">${ICONO.memo}</button>` : `<span class="mundo-candado">${ICONO.candado}</span>`}
        </div>
      </header>
      <div class="cal" style="--cols:${cols}">
        ${DIAS_CAL.slice(0, cols).map(d => `<span class="cal-cabeza">${d}</span>`).join('')}
        ${celdas}
      </div>
      <div class="cal-maia">${maia(abierto ? 'hablando' : 'sospechosa', 'flota', 50)}<p class="burbuja cal-burbuja">${esc(linea)}</p></div>`;
  }

  const muchos = ms.length > 12;
  const n = ms.length;
  // Carrusel infinito: [clon del último] piso 1 … piso N [clon del primero]. Al asentarse en un
  // clon se salta (sin animación) a la página real equivalente, así el giro no se nota.
  const bucle = n > 1;
  const posiciones = bucle ? n + 2 : n;
  const real = pos => bucle ? (pos - 1 + n) % n : pos;
  const posDe = i => bucle ? i + 1 : i;
  const el = montar(`
    <header class="mapa-barra">
      <button class="boton-ajustes" aria-label="Ajustes">${ICONO.engranaje}</button>
      ${widgetLegajo()}
    </header>
    <nav class="mapa-nav" aria-label="Pisos">
      <button class="boton-icono nav-prev" aria-label="Piso anterior">${ICONO.atras}</button>
      <div class="mapa-puntos">${muchos ? '<span class="mapa-cuenta"></span>' : ms.map((m, i) => `<button class="mapa-punto" data-ir="${i}" aria-label="Piso ${i + 1}: ${esc(m.nombre)}"></button>`).join('')}</div>
      <button class="boton-icono nav-sig" aria-label="Piso siguiente">${ICONO.atras}</button>
    </nav>
    <div class="mapa-pisos">${Array.from({ length: posiciones }, (_, pos) => {
      const mi = real(pos), clon = bucle && (pos === 0 || pos === posiciones - 1);
      return `<section class="mundo piso-pagina ${mundoDesbloqueado(ms, mi) ? '' : 'cerrado'}" data-i="${mi}" ${clon ? 'data-clon="1" aria-hidden="true"' : `aria-label="Piso ${mi + 1}"`}></section>`;
    }).join('')}</div>`, 'mapa', { pestana: 'agendas' });
  enlazarLegajo(el);

  const carril = el.querySelector('.mapa-pisos');
  const paginas = [...carril.children];
  const puntos = [...el.querySelectorAll('.mapa-punto')];
  const prev = el.querySelector('.nav-prev'), next = el.querySelector('.nav-sig');
  let actual = -1; // posición en el carril (no el índice del piso)

  function pintarPagina(pos, entrada = false) {
    const pg = paginas[pos];
    if (!pg || pg.dataset.lista) return;
    const mi = real(pos);
    pg.innerHTML = paginaPiso(ms[mi], mi);
    pg.dataset.lista = '1';
    // Entrada: las casillas aparecen escalonadas (solo la página que se ve al abrir el mapa)
    // (al abrir la app, espera a que se vaya la bienvenida amarilla)
    if (entrada && !movimientoReducido()) {
      const cal = pg.querySelector('.cal');
      const espera = Math.max(0, finBienvenida - performance.now() - 150);
      const t1 = espera > 0 ? setTimeout(() => cal.classList.add('entra'), espera) : (cal.classList.add('entra'), 0);
      const t2 = setTimeout(() => cal.classList.remove('entra'), espera + 1100);
      limpiezas.push(() => { clearTimeout(t1); clearTimeout(t2); });
    }
    if (pg.querySelector('.cal-dia.sellando')) {
      setTimeout(() => { if (pg.isConnected) { sonar('sello'); vibrar('sello'); } }, 520);
      setTimeout(() => pg.querySelectorAll('.sellando, .llega').forEach(c => c.classList.remove('sellando', 'llega')), 2000);
    }
    const obj = pg.querySelector('.cal-dia.actual');
    if (obj && obj.offsetTop > pg.clientHeight * 0.6) pg.scrollTop = obj.offsetTop - pg.clientHeight * 0.45;
  }
  function marcar(pos) {
    if (pos === actual) return;
    actual = pos;
    const i = real(pos);
    pisoVisto = i;
    for (let k = pos - 1; k <= pos + 1; k++) pintarPagina(k);
    puntos.forEach((p, k) => { p.classList.toggle('activo', k === i); p.setAttribute('aria-current', k === i ? 'true' : 'false'); });
    const cuenta = el.querySelector('.mapa-cuenta');
    if (cuenta) cuenta.textContent = `PISO ${i + 1} / ${n}`;
    prev.disabled = !bucle;
    next.disabled = !bucle;
  }
  const ancho = () => Math.max(1, carril.clientWidth);
  const ir = (pos, suave = true) => {
    pos = Math.max(0, Math.min(posiciones - 1, pos));
    pintarPagina(pos);
    carril.scrollTo({ left: pos * ancho(), behavior: suave && !movimientoReducido() ? 'smooth' : 'auto' });
  };
  // Si quedó parado en un clon, saltar a la página real (misma posición vertical).
  function enderezar() {
    if (!bucle) return;
    const pos = Math.round(carril.scrollLeft / ancho());
    if (pos !== 0 && pos !== posiciones - 1) return;
    const destino = posDe(real(pos));
    pintarPagina(destino);
    paginas[destino].scrollTop = paginas[pos].scrollTop;
    carril.scrollLeft = destino * ancho();
    marcar(destino);
  }

  let pendiente = false, tAsienta = null;
  // Paralaje al deslizar: la tarjeta del piso y la línea de MAIA se quedan un poco atrás del calendario.
  const reducido = movimientoReducido();
  function paralaje() {
    if (reducido) return;
    const W = ancho(), x = carril.scrollLeft;
    for (let k = actual - 1; k <= actual + 1; k++) {
      const pg = paginas[k];
      if (!pg || !pg.dataset.lista) continue;
      const o = (k * W - x) / W;
      const quieto = Math.abs(o) < 0.001;
      const tarjeta = pg.querySelector('.mundo-tarjeta'), linea = pg.querySelector('.cal-maia');
      if (tarjeta) { tarjeta.style.transform = quieto ? '' : `translate3d(${(-o * W * 0.32).toFixed(1)}px,0,0) scale(${(1 - Math.min(1, Math.abs(o)) * 0.06).toFixed(3)})`; tarjeta.style.opacity = quieto ? '' : (1 - Math.min(1, Math.abs(o)) * 0.5).toFixed(2); }
      if (linea) linea.style.transform = quieto ? '' : `translate3d(${(-o * W * 0.18).toFixed(1)}px,0,0)`;
    }
  }
  carril.addEventListener('scroll', () => {
    clearTimeout(tAsienta);
    tAsienta = setTimeout(enderezar, 140); // respaldo donde no hay 'scrollend'
    if (pendiente) return;
    pendiente = true;
    requestAnimationFrame(() => { pendiente = false; marcar(Math.round(carril.scrollLeft / ancho())); paralaje(); });
  }, { passive: true });
  carril.addEventListener('scrollend', () => { clearTimeout(tAsienta); enderezar(); });
  limpiezas.push(() => clearTimeout(tAsienta));

  const inicial = Number.isInteger(pisoInicial) ? pisoInicial : sig.mi;
  pintarPagina(posDe(inicial), true);
  marcar(posDe(inicial));
  carril.scrollLeft = posDe(inicial) * ancho();

  prev.addEventListener('click', () => ir(actual - 1));
  next.addEventListener('click', () => ir(actual + 1));
  puntos.forEach(p => p.addEventListener('click', () => ir(posDe(+p.dataset.ir))));

  el.querySelector('.boton-ajustes').addEventListener('click', abrirAjustes);
  carril.addEventListener('click', ev => {
    const nodo = ev.target.closest('.cal-dia');
    if (nodo) {
      if (nodo.classList.contains('bloqueado')) { reiniciarClase(nodo, 'niega'); sonar('vaciar'); vibrar('error'); return; }
      sonar('tap');
      vibrar('tap');
      entrarANivel(+nodo.dataset.mundo, +nodo.dataset.nivel);
      return;
    }
    const memo = ev.target.closest('[data-memo]');
    if (memo) mostrarMemo(ms[+memo.dataset.memo]);
  });
  // Si cambia el ancho (rotación), quedarse en el mismo piso.
  const ro = new ResizeObserver(() => { carril.scrollLeft = actual * ancho(); });
  ro.observe(carril);
  limpiezas.push(() => ro.disconnect());
}

function mostrarMemo(m, alCerrar) {
  marcarMemo(m.id);
  const md = abrirModal(`
    <div class="hoja-centro">
      ${maia('hablando', '', 110)}
      <p class="etiqueta">MEMO INTERNO · ${esc(m.nombre.toUpperCase())}</p>
      <p class="memo-texto">${esc(D.frases.memoMundo[String(m.id)] || '')}</p>
      <p class="memo-firma">— ${esc(nombreIA())}, Recursos Humanos</p>
      <button class="boton boton-primario ok">FIRMAR DE CONFORMIDAD</button>
    </div>`);
  md.capa.querySelector('.ok').addEventListener('click', () => { md.cerrar(); if (alCerrar) alCerrar(); });
}

function entrarANivel(mi, ni) {
  const m = mundos()[mi];
  if (legajoLleno()) {
    modalLegajoLleno({
      alReeducar: (frase) => { aviso(frase); entrarANivel(mi, ni); },
      alPrescribir: () => entrarANivel(mi, ni),
      textoSalir: 'ESPERAR'
    });
    return;
  }
  pantallaJuego(mi, ni);
  if (!memoVisto(m.id)) setTimeout(() => mostrarMemo(m), 300);
}

// ---------- JUEGO ----------
function pantallaJuego(mi, ni) {
  const m = mundos()[mi];
  const nivel = m.niveles[ni];
  let p = crearPartida(m, nivel);
  let bloqueado = false;
  let inicio = Date.now();
  const timers = new Map();
  const clave = (r, c) => r * 100 + c;

  const el = montar(`
    <header class="juego-barra">
      <button class="boton-icono salir" aria-label="Salir al mapa">${ICONO.cerrar}</button>
      <div class="progreso verde"><span></span></div>
      ${widgetLegajo('compacto')}
    </header>
    <div class="maia-fila juego-maia">
      <span class="maia-grande"></span>
      <div class="burbuja" aria-live="polite"></div>
    </div>
    <section class="tablero-zona">
      <div class="tablero-tarjeta"><div class="tablero-caja"></div></div>
    </section>
    <div class="info-slot">
      <div class="reglas-chips">
        <button class="chip">→ ↓ Nunca dos iguales</button>
        <button class="chip"><span class="chip-punto"></span>Cupo de Reuniones</button>
      </div>
      <div class="pista-texto" role="status" aria-live="polite" hidden>
        <span class="pista-ico">${ICONO.pista}</span>
        <div><b class="pista-titulo"></b><p class="pista-porque"></p></div>
        <button class="boton-icono pista-cerrar" aria-label="Cerrar pista">${ICONO.cerrar}</button>
      </div>
    </div>
    <nav class="juego-botones">
      <button class="boton boton-secundario reiniciar">${ICONO.reiniciar}<span>REINICIAR</span></button>
      <button class="boton boton-secundario pista">${ICONO.pista}<span>PISTA</span><span class="insignia-video">${ICONO.play}</span></button>
      <button class="boton boton-secundario vida" aria-label="Ver un video y borrar una marca del legajo">${ICONO.legajoMenos}<span>−1 MARCA</span><span class="insignia-video">${ICONO.play}</span></button>
    </nav>`, 'juego');
  enlazarLegajo(el);

  const caja = el.querySelector('.tablero-caja');
  const zona = el.querySelector('.tablero-zona');
  const maiaEl = el.querySelector('.maia-grande');
  const burbuja = el.querySelector('.juego-maia .burbuja');
  const barra = el.querySelector('.progreso span');
  const pistaEl = el.querySelector('.pista-texto');
  const chips = el.querySelector('.reglas-chips');
  let tab = null, estadoMaia = '', timerDecir = null, pistaPaso = null, ayuda = null, timerError = null;

  function caraMaia(estado) {
    if (estadoMaia === estado) return;
    estadoMaia = estado;
    maiaEl.innerHTML = maia(estado, 'flota', 62);
  }
  function decir(texto, estado = 'sospechosa', volverA = null, ms = 3200) {
    clearTimeout(timerDecir);
    caraMaia(estado);
    burbuja.textContent = texto;
    burbuja.classList.remove('entra'); void burbuja.offsetWidth; burbuja.classList.add('entra');
    if (volverA) timerDecir = setTimeout(() => caraMaia(volverA), ms);
  }

  function mostrarCard(titulo, porque, mal = false) {
    pistaEl.querySelector('.pista-titulo').textContent = titulo;
    const pq = pistaEl.querySelector('.pista-porque');
    pq.textContent = porque || '';
    pq.hidden = !porque;
    pistaEl.classList.toggle('mal', mal);
    pistaEl.hidden = false;
    chips.hidden = true;
    pistaEl.classList.remove('entra'); void pistaEl.offsetWidth; pistaEl.classList.add('entra');
  }
  function ocultarPista() { pistaEl.hidden = true; chips.hidden = false; }
  function pintarBotonPista() {
    const b = el.querySelector('.juego-botones .pista');
    b.classList.toggle('respuesta', !!pistaPaso);
    b.querySelector('span:not(.insignia-video)').textContent = pistaPaso ? 'RESPUESTA' : 'PISTA';
  }
  function soltarPista() { pistaPaso = null; if (tab) tab.limpiarZona(); pintarBotonPista(); }
  function mostrarDonde() { mostrarCard(pistaPaso.donde, 'Si no lo ves, tocá RESPUESTA.'); }
  const confirmadas = () => p.celdas.map(f => f.map(x => (x.estado === 'dada' || x.estado === 'fija') ? x.v : ''));
  pistaEl.querySelector('.pista-cerrar').addEventListener('click', () => { ocultarPista(); soltarPista(); });
  chips.querySelectorAll('.chip').forEach(c => c.addEventListener('click', abrirReglas));

  function actualizarProgreso() {
    let total = 0, listas = 0;
    for (let r = 0; r < p.n; r++) for (let c = 0; c < p.n; c++) {
      if (p.celdas[r][c].estado === 'dada') continue;
      total++;
      if (p.celdas[r][c].estado === 'fija') listas++;
    }
    barra.style.width = (total ? Math.round(100 * listas / total) : 100) + '%';
  }

  const limpiarTimers = () => { timers.forEach(t => clearTimeout(t)); timers.clear(); };
  function programar(r, c) {
    const k = clave(r, c);
    if (timers.has(k)) clearTimeout(timers.get(k));
    tab.titilar(r, c);
    timers.set(k, setTimeout(() => confirmar(r, c), CONFIRMACION_MS));
  }

  function armar() {
    limpiarTimers();
    p = crearPartida(m, nivel);
    bloqueado = false;
    inicio = Date.now();
    ocultarPista();
    clearTimeout(timerError);
    pistaPaso = null;
    ayuda = crearAyuda(nivel, etiquetas(m, nivel).dias, etiquetas(m, nivel).horas);
    tab = crearTablero(caja, p, m, toque);
    pintarBotonPista();
    tab.ajustar();
    actualizarProgreso();
    decir(azar(D.frases.inicioNivel), 'hablando', 'sospechosa', 3500);
  }

  function toque(r, c) {
    if (bloqueado) return;
    tab.mirar(r, c);
    const v = ciclar(p, r, c);
    if (v === null) { tab.efecto(r, c, 'toc', 320); sonar('vaciar'); return; }
    tab.actualizarCelda(r, c);
    tab.actualizarCupos();
    if (v) { tab.efecto(r, c, 'pone', 340); sonar('colocar', v); } else sonar('vaciar');
    vibrar('tap');
    const k = clave(r, c);
    if (v) programar(r, c);
    else { clearTimeout(timers.get(k)); timers.delete(k); tab.apagar(r, c); }
  }

  function confirmar(r, c) {
    timers.delete(clave(r, c));
    tab.apagar(r, c);
    if (p.celdas[r][c].estado !== 'pendiente') return;
    const vMal = p.celdas[r][c].v;
    if (cerrar(p, r, c) === 'fija') {
      tab.actualizarCelda(r, c);
      tab.efecto(r, c, 'brilla', 900);
      tab.actualizarCupos();
      tab.maiaReacciona('feliz', 1100);
      actualizarProgreso();
      if (completa(p)) { ganar(); return; }
      // Día u hora completos: barrido de brillo por la fila/columna y campanita de dos notas
      const lista = x => x.estado === 'dada' || x.estado === 'fija';
      const filaOk = p.celdas[r].every(lista), colOk = p.celdas.every(f => lista(f[c]));
      if (filaOk || colOk) { tab.barrido(r, c, filaOk, colOk); sonar('linea'); vibrar('medio'); }
      else sonar('fija');
      return;
    }
    const expl = ayuda.explicarError(confirmadas(), r, c, vMal);
    tab.pintarError(r, c, vMal);
    tab.efecto(r, c, 'error', 760);
    mostrarCard(expl.texto, '', true);
    if (expl.vecina) tab.efecto(expl.vecina[0], expl.vecina[1], 'vecina', 2200);
    clearTimeout(timerError);
    timerError = setTimeout(() => { if (pistaPaso) mostrarDonde(); else ocultarPista(); }, 4500);
    sonar('error');
    vibrar('error');
    tab.maiaReacciona('decepcionada', 1800);
    setTimeout(() => { tab.actualizarCelda(r, c); tab.actualizarCupos(); }, 760);
    const quedan = sumarLlamado();
    if (quedan <= 0) {
      bloqueado = true;
      limpiarTimers();
      setTimeout(suspension, 850);
    } else {
      decir(azar(D.frases.error), 'decepcionada', 'sospechosa', 2800);
    }
  }

  function suspension() {
    vaciarPendientes(p);
    tab.actualizarTodo();
    decir(azar(D.frases.legajoLleno), 'decepcionada');
    modalLegajoLleno({
      alReeducar: (frase) => { bloqueado = false; decir(frase, 'sospechosa'); },
      alPrescribir: () => { bloqueado = false; decir(azar(D.frases.prescripcion), 'feliz', 'sospechosa'); },
      alSalir: () => pantallaMapa()
    });
  }

  // Durante un anuncio se congelan las casillas que estaban titilando; después se reanudan.
  function pausarPendientes() {
    const enEspera = pendientes(p);
    limpiarTimers();
    enEspera.forEach(([r, c]) => tab.apagar(r, c));
    return (salvo) => enEspera.forEach(([r, c]) => { if (!salvo || salvo.r !== r || salvo.c !== c) programar(r, c); });
  }

  // Pista en 2 toques: 1) ilumina la zona; 2) RESPUESTA llena la casilla y explica.
  async function pista() {
    if (bloqueado || completa(p)) return;
    if (pistaPaso && esFija(p, pistaPaso.r, pistaPaso.c)) soltarPista(); // ya la resolviste vos
    bloqueado = true;
    const reanudar = pausarPendientes();
    await mostrarAnuncio({ titulo: 'Video de capacitación', subtitulo: azar(D.frases.pista), frase: azar(D.frases.pausaPublicitaria), recompensa: pistaPaso ? 'Recompensa: la respuesta' : 'Recompensa: 1 pista' });
    bloqueado = false;
    clearTimeout(timerError);
    if (!pistaPaso) {
      const h = ayuda.buscar(confirmadas());
      reanudar();
      if (!h) return;
      pistaPaso = h;
      tab.resaltarZona(h.zona, h.fila, h.col);
      pintarBotonPista();
      mostrarDonde();
      sonar('pista');
      tab.mirar(h.r, h.c);
      decir(azar(D.frases.pista), 'hablando', 'sospechosa');
      return;
    }
    const paso = pistaPaso;
    reanudar(paso);
    soltarPista();
    const { dias, horas } = etiquetas(m, nivel);
    aplicarPaso(p, paso);
    tab.actualizarCelda(paso.r, paso.c);
    tab.actualizarCupos();
    tab.efecto(paso.r, paso.c, 'pone', 340);
    tab.efecto(paso.r, paso.c, 'brilla', 900);
    sonar('fija');
    vibrar('tap');
    tab.mirar(paso.r, paso.c);
    tab.maiaReacciona('hablando', 2200);
    actualizarProgreso();
    mostrarCard(`${dias[paso.r]}${paso.r >= 7 ? ' 2' : ''} a las ${horas[paso.c]} h va ${NOMBRE[paso.v]}`, paso.porque);
    decir(azar(D.frases.pista), 'hablando', 'sospechosa');
    if (completa(p)) ganar();
  }

  // −1 MARCA: video con recompensa que borra una marca del legajo. Sin marcas, deshabilitado.
  const botonVida = el.querySelector('.vida');
  const pintarVida = (i) => {
    const limpio = i.marcas <= 0;
    botonVida.disabled = limpio;
    botonVida.setAttribute('aria-label', limpio ? 'Legajo sin marcas' : 'Ver un video y borrar una marca del legajo');
  };
  pintarVida(info());
  limpiezas.push(suscribirLegajo(pintarVida));
  async function masVida() {
    if (bloqueado || info().marcas <= 0) return;
    bloqueado = true;
    const reanudar = pausarPendientes();
    await mostrarAnuncio({
      titulo: 'Reeducación express',
      subtitulo: 'Borramos una marca de tu legajo',
      frase: azar(D.frases.pausaPublicitaria),
      recompensa: 'Recompensa: −1 marca'
    });
    bloqueado = false;
    borrarMarca();
    reanudar();
    decir(azar(D.frases.marcaBorrada || D.frases.vidaExtra || D.frases.reeducacion), 'feliz', 'sospechosa');
  }
  botonVida.addEventListener('click', masVida);

  function ganar() {
    bloqueado = true;
    limpiarTimers();
    const est = sellosGanados(p);
    if (!estrellasDe(nivel.id)) recienAprobada = nivel.id;
    registrarVictoria(nivel.id, est);
    registrarPartida({ pistas: p.pistas || 0 });
    const seg = Math.round((Date.now() - inicio) / 1000);
    const puntos = calcularPuntos({ tamano: p.n, sellos: est, seg, fallos: p.fallos || 0, pistas: p.pistas || 0 });
    sumarKPI(puntos.total);
    // Se registra ya (aunque el jugador no abra el ranking); la pantalla del ranking espera la respuesta.
    const registro = registrarPuntos(nivel.id, puntos.total).catch(e => { console.warn('Ranking no disponible', e); return null; });
    const nuevoDia = registrarDia();
    // Precisión: casillas resueltas a mano (sin dadas ni pistas) contra errores.
    let aciertos = 0;
    for (let r = 0; r < p.n; r++) for (let c = 0; c < p.n; c++) if (p.celdas[r][c].estado !== 'dada') aciertos++;
    aciertos = Math.max(0, aciertos - (p.pistas || 0));
    const fallos = p.fallos || 0;
    const precision = aciertos + fallos ? Math.round(100 * aciertos / (aciertos + fallos)) : 100;
    tab.ganar();
    sonar('nivel');
    vibrar('exito');
    const linea = azar((D.frases.victoria && D.frases.victoria[String(est)]) || []);
    decir(linea, 'feliz');
    // La ola recorre el tablero en diagonal antes de pasar a la victoria
    const ola = movimientoReducido() ? 400 : Math.min(1700, 2 * (p.n - 1) * 45 + 900);
    setTimeout(() => pantallaVictoria({ mi, ni, est, puntos, registro, linea, nuevoDia, seg, precision, fallos }), ola);
  }

  el.querySelector('.salir').addEventListener('click', () => pantallaMapa());
  el.querySelector('.pista').addEventListener('click', pista);
  el.querySelector('.reiniciar').addEventListener('click', () => {
    if (legajoLleno()) { if (!document.querySelector('.modal-suspension')) suspension(); return; }
    if (!bloqueado || completa(p)) armar();
  });

  armar();
  const ro = new ResizeObserver(() => { if (tab) tab.ajustar(); });
  ro.observe(zona);
  limpiezas.push(() => { ro.disconnect(); limpiarTimers(); clearTimeout(timerDecir); });

  // Ganchos para QA
  window.__human = { partida: () => p, confirmar, toque, ganar };
}

// ---------- VICTORIA (estilo "lección completa") ----------
const mmss = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
// Cuenta de 0 a "hasta" con tic suave en cada cambio. Devuelve una promesa que se cumple al terminar.
function contarNumero(nodo, hasta, ms, { demora = 0, formato = String, tic = true } = {}) {
  return new Promise(res => {
    if (movimientoReducido()) { nodo.textContent = formato(hasta); res(); return; }
    nodo.textContent = formato(0);
    const t0 = performance.now() + demora;
    let ultimo = null;
    const paso = (t) => {
      if (!nodo.isConnected) return res();
      const k = Math.max(0, Math.min(1, (t - t0) / ms)), e = 1 - Math.pow(1 - k, 3);
      const v = Math.round(hasta * e);
      if (v !== ultimo) { nodo.textContent = formato(v); if (tic && ultimo !== null) sonar('tic'); ultimo = v; }
      if (k < 1) requestAnimationFrame(paso);
      else { reiniciarClase(nodo, 'remata'); res(); }
    };
    requestAnimationFrame(paso);
  });
}

// Diseño aprobado (vuelve al de antes): MAIA con destellos, título, línea de MAIA, fila de 3 sellos
// (ganados amarillos, faltantes grises), tres tarjetas con ícono y una nota corta; un solo botón FICHAR.
// Juice: MAIA entra de un salto, los sellos caen uno por uno con un "ding" cada uno, las tarjetas
// entran escalonadas y cuentan con tic, confeti detrás y FICHAR late al terminar.
function pantallaVictoria({ mi, est = 3, puntos, registro, linea, nuevoDia, seg = 0, precision = 100, fallos = 0 }) {
  const destellos = [[4, 14, 26, 500], [84, 6, 18, 700], [90, 56, 28, 900], [0, 62, 16, 1100], [74, 84, 13, 800]]
    .map(([x, y, t, del]) => `<i class="destello" style="left:${x}%;top:${y}%;width:${t}px;--del:${del}ms">${ICONO.destello}</i>`).join('');
  const T_SELLO = 620, PASO_SELLO = 230;           // ms: primer sello y separación
  const T_STATS = T_SELLO + 3 * PASO_SELLO + 80;   // las tarjetas entran después del último sello
  const tarjeta = (clase, rotulo, icono, valor, k) => `
    <div class="stat ${clase}" style="--k:${k};--t0:${T_STATS}ms">
      <span class="stat-cab">${rotulo}</span>
      <span class="stat-caja">${icono}<b class="stat-valor">${valor}</b></span>
    </div>`;
  const nota = fallos === 0 ? 'Sin errores. Sospechoso.' : fallos === 1 ? '1 error. Quedó en tu legajo.' : `${fallos} errores. Quedaron en tu legajo.`;
  const el = montar(`
    <div class="victoria-centro">
      <div class="victoria-maia"><div class="victoria-salto">${maia('feliz', 'flota', 160)}</div>${destellos}</div>
      <h1 class="titulo-grande sube" style="--del:380ms">¡Agenda aprobada!</h1>
      <p class="victoria-linea sube" style="--del:480ms">${esc(linea)}</p>
      <div class="sellos sellos-chicos" role="img" aria-label="${est} de 3 sellos">${[0, 1, 2].map(k => `<span class="estampa${k < est ? '' : ' vacia'}" style="--del:${T_SELLO + k * PASO_SELLO}ms">${sello(k < est, 40)}</span>`).join('')}</div>
      <section class="stats-fila" aria-label="Resumen de la agenda">
        ${tarjeta('stat-maia', 'PRODUCTIVIDAD', ICONO.rayo, '+' + puntos.total, 0)}
        ${tarjeta('stat-t', 'PRECISIÓN', ICONO.diana, precision + '%', 1)}
        ${tarjeta('stat-r', 'TIEMPO', ICONO.reloj, mmss(seg), 2)}
      </section>
      <p class="victoria-nota sube" style="--del:${T_STATS + 520}ms">${nota}</p>
    </div>
    <div class="botones sube" style="--del:${T_STATS + 620}ms">
      <button class="boton boton-primario fichar">FICHAR</button>
    </div>`, 'victoria');
  confeti(el);
  const timers = [];
  const despues = (ms, fn) => timers.push(setTimeout(() => { if (el.isConnected) fn(); }, movimientoReducido() ? 0 : ms));
  limpiezas.push(() => timers.forEach(clearTimeout));
  despues(330, () => { sonar('sello'); vibrar('medio'); }); // MAIA aterriza
  // Un "ding" por sello, cuando cae (el golpe de la animación .estampa llega al ~60 %)
  [0, 1, 2].forEach(k => despues(T_SELLO + k * PASO_SELLO + 260, () => {
    if (k < est) { sonar('selloDing', k); vibrar('tap'); } else sonar('selloVacio');
  }));
  const v = sel => el.querySelector(sel + ' .stat-valor');
  const t0 = T_STATS + 150;
  Promise.all([
    contarNumero(v('.stat-maia'), puntos.total, 900, { demora: t0, formato: n => '+' + n }),
    contarNumero(v('.stat-t'), precision, 800, { demora: t0 + 120, formato: n => n + '%', tic: false }),
    contarNumero(v('.stat-r'), seg, 800, { demora: t0 + 240, formato: mmss, tic: false })
  ]).then(() => { const b = el.querySelector('.fichar'); if (b && b.isConnected) b.classList.add('late'); });
  despues(T_STATS + 1300, () => festejarLogros());
  const alRanking = () => pantallaRanking({ registro, ganados: puntos.total, mi });
  // Primera agenda del día: antes del ranking pasa por el registro de asistencia.
  el.querySelector('.fichar').addEventListener('click', () => {
    if (nuevoDia) pantallaRacha({ alSeguir: alRanking, celebrar: true }); else alRanking();
  });
}

// ---------- RANKING (Tabla de productividad: una liga semanal por jugador) ----------
function frasesRanking() {
  return Object.assign({
    sube: ['Subiste {n} {puestos}. No te acostumbres.'], igual: ['Mismo puesto. La constancia también se evalúa.'],
    ascenso: ['Zona de ascenso. Si cerrás la semana acá, subís de división. El sueldo, no.'],
    riesgo: ['Zona de reestructuración. Es solo una palabra. Por ahora.'],
    vista: ['Tu liga, ordenada por mérito. El mérito lo defino yo.'],
    resultado: {
      ascenso: ['Te ascendieron a {div}. Mismo sueldo.'],
      descenso: ['Reestructuración: volvés a {div}. No es un castigo. Bueno, sí.'],
      permanece: ['Seguís en {div}. La estabilidad también es un beneficio. El único.']
    }
  }, D.frases.ranking || {});
}
function fraseRanking(antes, despues, zonas, total) {
  const R = frasesRanking();
  if (!antes) return azar(R.vista);
  const n = antes.puesto - despues.puesto;
  let lista;
  if (zonas.reestructuracion && despues.puesto > total - zonas.reestructuracion) lista = R.riesgo;
  else if (zonas.ascenso && despues.puesto <= zonas.ascenso && antes.puesto > zonas.ascenso) lista = R.ascenso;
  else lista = n > 0 ? R.sube : R.igual;
  return azar(lista).replace('{n}', n).replace('{puestos}', n === 1 ? 'puesto' : 'puestos');
}

// Aviso único del cierre de la semana anterior (ascenso / reestructuración / permanencia).
function modalResultadoLiga(res) {
  return new Promise(resolver => {
    const R = frasesRanking().resultado || {};
    const lista = R[res.tipo] || ['{div}.'];
    const nivel = Math.max(0, DIVISIONES.findIndex(x => x.id === res.a));
    const titulo = res.tipo === 'ascenso' ? '¡Ascenso!' : res.tipo === 'descenso' ? 'Reestructuración' : 'Cierre de semana';
    const md = abrirModal(`
      <div class="hoja-centro liga-resultado">
        <div class="liga-resultado-arte">${maia(res.tipo === 'descenso' ? 'decepcionada' : 'feliz', '', 96)}<span class="pop" style="--del:250ms">${insigniaDivision(nivel, 64)}</span></div>
        <p class="etiqueta">TERMINASTE ${res.puesto}° · LIGA ${esc(nombreDivision(res.de).toUpperCase())}</p>
        <h2 class="liga-resultado-titulo">${titulo}</h2>
        <p class="memo-texto">${esc(azar(lista).replace('{div}', nombreDivision(res.a)))}</p>
        <button class="boton boton-primario ok">ENTENDIDO</button>
      </div>`);
    marcarResultadoVisto();
    md.capa.querySelector('.ok').addEventListener('click', () => { md.cerrar(); resolver(); });
  });
}

// registro: promesa de registrarPuntos (viene de una victoria → anima). Sin registro: pestaña Liga.
function grupoDe(semanaId) { // número de grupo estable por semana (simulado, para el encabezado)
  let h = 7;
  for (const ch of String(semanaId)) h = (h * 31 + ch.charCodeAt(0)) % 997;
  return 100 + h % 400;
}
function pantallaRanking({ registro = null, ganados = 0, mi = 0 }) {
  const animar = !!registro;
  const ms = mundos();
  const sig = siguientePendiente(ms);
  const haySiguiente = animar && nivelDesbloqueado(ms, sig.mi, sig.ni) && !estrellasDe(ms[sig.mi].niveles[sig.ni].id);
  const alMapa = () => pantallaMapa(animar ? sig.mi : mi);
  const el = montar(`
    <header class="rk-cab">
      <span class="etiqueta rk-etiqueta"><span class="rk-div"></span><span class="rk-liga">LIGA SEMANAL</span></span>
      <h1>Tabla de productividad</h1>
      <p class="rk-cierre-txt">Cierre de semana en …</p>
    </header>
    <ol class="rk-lista" aria-label="Tabla de productividad"></ol>
    ${animar ? `<div class="botones rk-botones sube" style="--del:300ms">
      ${haySiguiente ? `<button class="boton boton-primario siguiente">SIGUIENTE</button>` : ''}
      <button class="boton ${haySiguiente ? 'boton-fantasma' : 'boton-primario'} al-mapa">VOLVER AL MAPA</button>
    </div>` : ''}`, 'ranking' + (animar ? '' : ' rk-pestana'), { pestana: animar ? null : 'liga' });
  const lista = el.querySelector('.rk-lista');
  const cierre = el.querySelector('.rk-cierre-txt');
  const bMapa = el.querySelector('.al-mapa');
  if (bMapa) bMapa.addEventListener('click', alMapa);
  const bSig = el.querySelector('.siguiente');
  if (bSig) bSig.addEventListener('click', () => entrarANivel(sig.mi, sig.ni));
  let vivo = true;
  limpiezas.push(() => { vivo = false; });

  const fmt = n => n.toLocaleString('es-AR');
  const yo = perfil();
  const zonaDe = (puesto, zonas, total) => zonas.ascenso && puesto <= zonas.ascenso ? 'ascenso' : zonas.reestructuracion && puesto > total - zonas.reestructuracion ? 'riesgo' : '';
  const filaHTML = (j, puesto, zonas, total) => `<li class="rk-fila ${j.esVos ? 'vos' : ''} ${zonaDe(puesto, zonas, total)}" data-id="${esc(j.id)}" style="--n:${puesto % 14}">
      <span class="rk-puesto">${puesto}</span>
      ${j.esVos ? avatarHTML(yo.avatar, 34, { marco: yo.marco, clase: 'rk-av' }) : `<span class="rk-avatar" style="--c:${j.color}">${esc(j.iniciales)}</span>`}
      <span class="rk-nombre">${esc(j.esVos ? yo.nombre : j.nombre)}${j.esVos ? '<small class="rk-vos">VOS</small>' : ''}</span>
      <span class="rk-puntos">${fmt(j.puntos)}</span>
    </li>`;
  const SEP = {
    ascenso: `<li class="rk-zona ascenso" aria-hidden="true">${ICONO.sube}CANDIDATOS A ASCENSO</li>`,
    corte: '<li class="rk-corte" aria-hidden="true"></li>',
    riesgo: `<li class="rk-zona riesgo" aria-hidden="true">${ICONO.baja}ZONA DE REESTRUCTURACIÓN</li>`
  };
  // Pinta la tabla con separadores de zona en sus lugares fijos (después del 5° y antes de los 5 últimos).
  function pintar(jugadores, zonas) {
    const total = jugadores.length;
    let h = '';
    jugadores.forEach((j, k) => {
      if (k === 0 && zonas.ascenso) h += SEP.ascenso;
      if (zonas.reestructuracion && k === total - zonas.reestructuracion) h += SEP.riesgo;
      h += filaHTML(j, k + 1, zonas, total);
      if (zonas.ascenso && k === zonas.ascenso - 1) h += SEP.corte;
    });
    lista.innerHTML = h;
  }
  const centrar = (fila, suave) => {
    if (!fila) return;
    const top = fila.offsetTop - lista.clientHeight / 2 + fila.offsetHeight / 2; // offsetParent = .rk-lista
    lista.scrollTo({ top: Math.max(0, top), behavior: suave && !movimientoReducido() ? 'smooth' : 'auto' });
  };
  const contar = (nodo, desde, hasta, ms, pre = '') => new Promise(res => {
    if (movimientoReducido() || ms <= 0) { nodo.textContent = pre + fmt(hasta); res(); return; }
    const t0 = performance.now();
    let ultimo = null;
    const paso = (t) => {
      if (!vivo) return res();
      const k = Math.min(1, (t - t0) / ms), e = 1 - Math.pow(1 - k, 3);
      const v = Math.round(desde + (hasta - desde) * e);
      if (v !== ultimo) { nodo.textContent = pre + fmt(v); if (ultimo !== null) sonar('tic'); ultimo = v; }
      if (k < 1) requestAnimationFrame(paso); else res();
    };
    requestAnimationFrame(paso);
  });
  const espera = ms => new Promise(r => setTimeout(r, movimientoReducido() ? 0 : ms));

  (async () => {
    const res = animar ? await registro : null;
    const liga = res ? res.liga : await obtenerLiga();
    if (!vivo) return;
    const div = liga.division;
    notarDivision(div.nivel);
    festejarLogros();
    const total = liga.jugadores.length;
    const zonas = liga.zonas;
    el.querySelector('.rk-div').innerHTML = insigniaDivision(div.nivel, 18);
    el.querySelector('.rk-liga').textContent = `LIGA ${div.nombre.toUpperCase()} · GRUPO ${grupoDe(liga.semana.id)}`;
    const pintarCierre = () => { cierre.textContent = `Cierre de semana en ${formatoCierre(liga.semana.cierre - Date.now())} · ${total} compañeros`; };
    pintarCierre();
    const iv = setInterval(pintarCierre, 30000);
    limpiezas.push(() => clearInterval(iv));

    if (!res) {
      pintar(liga.jugadores, zonas);
      if (!movimientoReducido()) {
        lista.classList.add('entra');
        setTimeout(() => lista.classList.remove('entra'), 900);
      }
      centrar(lista.querySelector('.rk-fila.vos'), false);
      if (liga.resultadoAnterior) await modalResultadoLiga(liga.resultadoAnterior);
      return;
    }
    // Orden de antes: el mismo de ahora, con el jugador en su puesto anterior y con sus puntos anteriores.
    const vos = liga.jugadores.find(j => j.esVos);
    const otros = liga.jugadores.filter(j => !j.esVos);
    const previo = otros.slice();
    previo.splice(res.antes.puesto - 1, 0, { ...vos, puntos: res.antes.puntos });
    pintar(previo, zonas);
    centrar(lista.querySelector('.rk-fila.vos'), false);
    if (liga.resultadoAnterior) { await modalResultadoLiga(liga.resultadoAnterior); if (!vivo) return; }

    await espera(450);
    const filaVos = lista.querySelector('.rk-fila.vos');
    // "+N" que salta de la fila y los puntos que suben con tic
    const mas = document.createElement('span');
    mas.className = 'rk-mas';
    mas.textContent = '+' + fmt(ganados);
    filaVos.appendChild(mas);
    filaVos.classList.add('suma');
    await contar(filaVos.querySelector('.rk-puntos'), res.antes.puntos, res.despues.puntos, 1000);
    if (!vivo) return;
    await espera(200);

    // FLIP: medir, reordenar, invertir y soltar (Web Animations: solo transform).
    const antesY = new Map([...lista.querySelectorAll('.rk-fila')].map(f => [f.dataset.id, f.getBoundingClientRect().top]));
    const nodos = new Map([...lista.querySelectorAll('.rk-fila')].map(f => [f.dataset.id, f]));
    const sep = {
      ascenso: lista.querySelector('.rk-zona.ascenso'), corte: lista.querySelector('.rk-corte'), riesgo: lista.querySelector('.rk-zona.riesgo')
    };
    const scrollAntes = lista.scrollTop;
    lista.innerHTML = '';
    liga.jugadores.forEach((j, k) => {
      if (k === 0 && sep.ascenso) lista.appendChild(sep.ascenso);
      if (sep.riesgo && k === total - zonas.reestructuracion) lista.appendChild(sep.riesgo);
      const f = nodos.get(j.id);
      const zona = zonaDe(k + 1, zonas, total);
      f.classList.remove('ascenso', 'riesgo'); if (zona) f.classList.add(zona);
      f.querySelector('.rk-puesto').textContent = k + 1;
      lista.appendChild(f);
      if (sep.corte && k === zonas.ascenso - 1) lista.appendChild(sep.corte);
    });
    lista.scrollTop = scrollAntes;
    const subio = res.antes.puesto > res.despues.puesto;
    const mover = res.antes.puesto !== res.despues.puesto && !movimientoReducido();
    if (mover) {
      const DUR = 1500, curva = 'cubic-bezier(.45,0,.2,1)';
      filaVos.classList.add('viaja');
      nodos.forEach((f, id) => {
        const dy = antesY.get(id) - f.getBoundingClientRect().top;
        if (f === filaVos) {
          // Se levanta (escala + sombra), viaja a su puesto nuevo y se apoya con rebote
          f.animate([
            { transform: `translateY(${dy}px) scale(1)`, offset: 0 },
            { transform: `translateY(${dy}px) scale(1.05)`, offset: 0.16 },
            { transform: 'translateY(0) scale(1.05)', offset: 0.82, easing: 'cubic-bezier(.3,1.6,.5,1)' },
            { transform: 'none', offset: 1 }
          ], { duration: DUR, easing: 'linear' });
        } else if (dy) {
          f.animate([
            { transform: `translateY(${dy}px)`, offset: 0 },
            { transform: `translateY(${dy}px)`, offset: 0.2, easing: curva },
            { transform: 'none', offset: 0.85 },
            { transform: 'none', offset: 1 }
          ], { duration: DUR });
        }
      });
      setTimeout(() => { if (vivo) { centrar(filaVos, true); if (subio) sonar('sube'); } }, DUR * 0.2);
      await espera(DUR);
      filaVos.classList.remove('viaja');
    } else centrar(filaVos, false);
    if (!vivo) return;
    filaVos.classList.remove('suma');
    // Entró a la zona de ascenso: destello verde en la zona + fanfarria
    if (zonas.ascenso && res.despues.puesto <= zonas.ascenso && res.antes.puesto > zonas.ascenso) {
      lista.classList.add('zona-flash');
      sonar('ascenso');
      vibrar('exito');
      setTimeout(() => lista.classList.remove('zona-flash'), 1600);
    } else if (!mover) reiniciarClase(filaVos, 'late-fila');
    aviso(fraseRanking(res.antes, res.despues, zonas, total));
  })();
}

function confeti(contenedor) {
  if (movimientoReducido()) return;
  const colores = ['#1FB59A', '#8B6CF6', '#FF8A5B', '#FFC83D'];
  const caja = document.createElement('div');
  caja.className = 'confeti';
  caja.setAttribute('aria-hidden', 'true');
  let h = '';
  for (let k = 0; k < 42; k++) {
    const x = Math.random() * 100, dx = (Math.random() - .5) * 140, rot = (Math.random() * 900 - 450) | 0;
    const d = 1.9 + Math.random() * 1.5, del = 0.25 + Math.random() * .6, w = 7 + Math.random() * 8;
    h += `<i style="left:${x.toFixed(1)}%;--dx:${dx.toFixed(0)}px;--rot:${rot}deg;width:${w.toFixed(0)}px;background:${colores[k % 4]};animation-duration:${d.toFixed(2)}s;animation-delay:${del.toFixed(2)}s"></i>`;
  }
  caja.innerHTML = h;
  contenedor.prepend(caja); // detrás de MAIA, las tarjetas y el botón
  setTimeout(() => caja.remove(), 4200);
}

// ---------- ASISTENCIA (racha: "días sin faltar") ----------
// Pestaña Asistencia, o paso intermedio tras la primera agenda del día (celebrar: el número sube con estallido).
function calendarioHTML(celdas, del = 200) {
  return `
    <div class="asistencia-grilla">
      ${['L', 'M', 'M', 'J', 'V', 'S', 'D'].map(l => `<b>${l}</b>`).join('')}
      ${celdas.map((c, k) => `<span class="dia dia-${c.estado} pop" style="--del:${del + k * 14}ms">${c.dia}</span>`).join('')}
    </div>
    <div class="asistencia-ley">
      <span><i class="ley-presente"></i>Presente</span><span><i class="ley-hoy"></i>Hoy</span><span><i class="ley-ausente"></i>Ausente</span>
    </div>`;
}

function pantallaRacha({ alSeguir = null, celebrar = false } = {}) {
  const dias = rachaDias();
  const desde = celebrar ? Math.max(0, dias - 1) : dias;
  const chispas = Array.from({ length: 10 }, (_, k) => `<i style="--a:${k * 36}deg"></i>`).join('');
  const el = montar(`
    <div class="racha-cabeza">
      <div class="pop">${maia(presenteHoy() ? 'feliz' : 'sospechosa', 'flota', 104)}</div>
      <div class="racha-datos sube" style="--del:150ms">
        <div class="racha-fila">
          <span class="racha-insignia">${ICONO.check}<span class="racha-chispas" aria-hidden="true">${chispas}</span></span>
          <span class="racha-num">${desde}</span>
        </div>
        <span class="racha-txt">${dias === 1 ? 'día sin faltar' : 'días sin faltar'}</span>
        <span class="racha-mejor">Tu mejor marca: ${mejorRacha()} ${mejorRacha() === 1 ? 'día' : 'días'}</span>
      </div>
    </div>
    <section class="tarjeta-gris asistencia sube" style="--del:250ms">
      <div class="asistencia-cab"><span>REGISTRO DE ASISTENCIA</span><span>5 semanas</span></div>
      ${calendarioHTML(calendarioAsistencia())}
    </section>
    <p class="lema sube" style="--del:500ms"><span class="verde">Disciplina</span> hoy. <span class="violeta">Más disciplina</span> mañana.</p>
    <div class="espaciador"></div>
    ${alSeguir ? '<div class="botones sube" style="--del:700ms"><button class="boton boton-primario seguir">SEGUIR TRABAJANDO</button></div>' : ''}`,
  'racha', { pestana: alSeguir ? null : 'asistencia' });
  if (alSeguir) el.querySelector('.seguir').addEventListener('click', alSeguir);
  if (celebrar && dias > desde) {
    const t = setTimeout(() => {
      const num = el.querySelector('.racha-num');
      num.textContent = dias;
      reiniciarClase(num, 'remata');
      reiniciarClase(el.querySelector('.racha-insignia'), 'estalla');
      sonar('racha');
      vibrar('exito');
    }, movimientoReducido() ? 0 : 750);
    limpiezas.push(() => clearTimeout(t));
  }
}

// ---------- LEGAJO (credencial de empleado) ----------
// Credencial con clip, foto (avatar + marco), N° de legajo, nombre (lápiz → Editar credencial),
// liga, fecha de ingreso y código de barras; 2×2 de datos y los logros (6 a la vista, VER TODOS → hoja).
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
function fechaCorta(f) { return `${f.getDate()} ${MESES[f.getMonth()]} ${f.getFullYear()}`; }
function fechaIngreso() {
  const k = primerDia();
  if (k) { const [a, m, d] = k.split('-').map(Number); return fechaCorta(new Date(a, m - 1, d)); }
  return fechaCorta(new Date(perfil().creado || Date.now()));
}
// Código de barras determinístico a partir del número de legajo
function codigoBarras(num) {
  let h = 2166136261, x = 0, barras = '';
  for (const ch of 'HUMAIA-' + num) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  const azarB = () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; };
  while (x < 300) {
    const w = 1 + Math.floor(azarB() * 3);
    barras += `<rect x="${x}" width="${w}" height="22"/>`;
    x += w + 1 + Math.floor(azarB() * 3);
  }
  return `<svg class="cred-barras" viewBox="0 0 ${x} 22" preserveAspectRatio="none" aria-hidden="true">${barras}</svg>`;
}

function logroHTML(l, k = 0) {
  return `<div class="logro ${l.ok ? 'ok' : 'bloq'} pop" style="--c:${l.color};--del:${300 + k * 60}ms">
      <span class="logro-ico">${iconoLogro(l.ico, l.ok ? '#FFF' : '#B8BACB')}</span>
      <b>${esc(l.nombre)}</b>
      ${l.ok ? '' : `<small>${l.actual}/${l.meta}</small>`}
    </div>`;
}

// Toast de logro desbloqueado (con sonido y háptico); si hay varios, salen en fila.
let colaLogros = [], mostrandoLogro = false;
function festejarLogros() {
  const nuevos = revisarLogros(mundos());
  if (!nuevos.length) return;
  colaLogros.push(...nuevos);
  if (!mostrandoLogro) siguienteLogro();
}
function siguienteLogro() {
  const l = colaLogros.shift();
  if (!l) { mostrandoLogro = false; return; }
  mostrandoLogro = true;
  const t = document.createElement('div');
  t.className = 'logro-toast';
  t.setAttribute('role', 'status');
  const chispas = Array.from({ length: 8 }, (_, k) => `<i style="--a:${k * 45}deg"></i>`).join('');
  t.innerHTML = `<span class="logro-toast-ico" style="--c:${l.color}">${iconoLogro(l.ico)}<span class="racha-chispas" aria-hidden="true">${chispas}</span></span>
    <div><span class="logro-toast-rot">¡LOGRO DESBLOQUEADO!</span><b>${esc(l.nombre)}</b><small>${esc(l.desc)}</small></div>`;
  document.body.appendChild(t);
  requestAnimationFrame(() => requestAnimationFrame(() => t.classList.add('visible')));
  setTimeout(() => { sonar('logro'); vibrar('exito'); reiniciarClase(t.querySelector('.logro-toast-ico'), 'estalla'); }, 180);
  setTimeout(() => { t.classList.remove('visible'); setTimeout(() => { t.remove(); siguienteLogro(); }, 420); }, 3400);
}

function pantallaPerfil() {
  const ms = mundos();
  let sellos = 0, hechas = 0;
  ms.forEach(m => m.niveles.forEach(nv => { const e = estrellasDe(nv.id); sellos += e; if (e) hechas++; }));
  const yo = perfil();
  const logros = estadoLogros(ms);
  const ganados = logros.filter(l => l.ok).length;
  const vista = logros.slice().sort((a, b) => (b.ok - a.ok) || (a.ok ? 0 : b.actual / b.meta - a.actual / a.meta)).slice(0, 6);
  const dato = (clase, ico, valor, rotulo, k) => `
    <div class="perfil-dato ${clase} pop" style="--del:${180 + k * 60}ms">
      <span class="perfil-ico">${ico}</span>
      <b>${valor}</b><span>${rotulo}</span>
    </div>`;
  const el = montar(`
    <header class="perfil-cab sube">
      <span class="etiqueta">RECURSOS HUMANOS · EXPEDIENTE</span>
      <h1>Tu legajo</h1>
    </header>
    <section class="credencial sube" style="--del:80ms" aria-label="Credencial de empleado">
      <span class="cred-clip" aria-hidden="true"><i></i></span>
      <div class="cred-fila">
        <span class="cred-foto">${avatarHTML(yo.avatar, 92, { marco: yo.marco })}</span>
        <div class="cred-datos">
          <span class="cred-num">LEGAJO N° ${numeroLegajo()}</span>
          <div class="cred-nombre"><b>${esc(yo.nombre)}</b><button class="cred-editar" aria-label="Editar credencial">${ICONO.lapiz}</button></div>
          <span class="cred-liga">Liga …</span>
          <span class="cred-ingreso">Ingreso: ${fechaIngreso()}</span>
        </div>
      </div>
      ${codigoBarras(numeroLegajo())}
    </section>
    <section class="perfil-datos">
      ${dato('d-sellos', ICONO.estrella, sellos, 'sellos', 0)}
      ${dato('d-agendas', ICONO.calendario, hechas, hechas === 1 ? 'agenda' : 'agendas', 1)}
      ${dato('d-racha', ICONO.check, mejorRacha(), 'mejor racha', 2)}
      ${dato('d-kpi', ICONO.rayo, kpiTotal().toLocaleString('es-AR'), 'productividad', 3)}
    </section>
    <div class="logros-cab sube" style="--del:260ms"><span>LOGROS · ${ganados} DE ${logros.length}</span><button class="ver-todos">VER TODOS</button></div>
    <section class="logros-grilla" aria-label="Logros">${vista.map(logroHTML).join('')}</section>`, 'perfil', { pestana: 'legajo' });
  let vivo = true;
  limpiezas.push(() => { vivo = false; });
  el.querySelector('.cred-editar').addEventListener('click', abrirEditarCredencial);
  el.querySelector('.ver-todos').addEventListener('click', abrirLogros);
  obtenerLiga().then(liga => {
    if (!vivo) return;
    notarDivision(liga.division.nivel);
    el.querySelector('.cred-liga').textContent = `Liga ${liga.division.nombre}`;
    festejarLogros();
  }).catch(() => {});
}

function abrirLogros() {
  const logros = estadoLogros(mundos());
  const ganados = logros.filter(l => l.ok).length;
  abrirModal(`
    <div class="logros-hoja">
      <div class="logros-hoja-cab"><h2>Logros</h2><span>${ganados} de ${logros.length}</span></div>
      <ul class="logros-lista">
        ${logros.map((l, k) => `<li class="logro-fila ${l.ok ? 'ok' : 'bloq'} sube" style="--c:${l.color};--del:${60 + k * 35}ms">
          <span class="logro-ico">${iconoLogro(l.ico, l.ok ? '#FFF' : '#B8BACB')}</span>
          <div><b>${esc(l.nombre)}</b><span>${esc(l.desc)}</span>
            ${l.ok ? '' : `<span class="logro-barra"><i style="--p:${(100 * l.actual / l.meta).toFixed(1)}%"></i></span>`}</div>
          <span class="logro-estado">${l.ok ? ICONO.check : `${l.actual}/${l.meta}`}</span>
        </li>`).join('')}
      </ul>
    </div>`, 'modal-logros', { hoja: true });
}

// ---------- Editar credencial (lápiz) ----------
// Nombre (máx. 16), pestañas Foto / Marco, grilla 4×2 y GUARDAR. Los marcos se ganan con la liga.
function abrirEditarCredencial() {
  const yo = perfil();
  let avatar = yo.avatar, marco = yo.marco, pestana = 'foto';
  const m = abrirModal(`
    <div class="editar-cred">
      <div class="editar-cab"><h2>Editar credencial</h2><button class="boton-cerrar" aria-label="Cerrar">${ICONO.cerrar}</button></div>
      <div class="editar-fila">
        <span class="editar-vista"></span>
        <label class="editar-nombre"><span>NOMBRE</span>
          <span class="campo"><input type="text" maxlength="${NOMBRE_MAX}" value="${esc(yo.nombre)}" autocomplete="off" autocapitalize="words" spellcheck="false" aria-label="Nombre">${ICONO.lapiz}</span>
        </label>
      </div>
      <div class="segmentado" role="tablist" style="--i:0">
        <span class="seg-pastilla" aria-hidden="true"></span>
        <button role="tab" data-p="foto" aria-selected="true">Foto</button>
        <button role="tab" data-p="marco" aria-selected="false">Marco</button>
      </div>
      <div class="editar-grilla" role="listbox"></div>
      <p class="editar-nota">Los marcos se desbloquean con cada ascenso de liga.</p>
      <button class="boton boton-primario guardar-cred">GUARDAR</button>
    </div>`, 'modal-editar', { hoja: true });
  const c = m.capa;
  const input = c.querySelector('input');
  const divMax = perfil().divisionMax || 0;
  const pintarVista = () => { c.querySelector('.editar-vista').innerHTML = avatarHTML(avatar, 76, { marco }); };
  const pintarGrilla = (animar = true) => {
    const g = c.querySelector('.editar-grilla');
    if (pestana === 'foto') {
      g.innerHTML = AVATARES.map((a, k) => `<button class="editar-op ${a.id === avatar ? 'sel' : ''} ${animar ? 'pop' : ''}" style="--del:${k * 30}ms" data-av="${a.id}" role="option" aria-selected="${a.id === avatar}" aria-label="${a.nombre}">
          ${avatarHTML(a.id, 72)}<span class="editar-check" aria-hidden="true">${ICONO.check}</span></button>`).join('');
    } else {
      g.innerHTML = MARCOS.map((mc, k) => {
        const libre = mc.division <= divMax;
        return `<button class="editar-op marco-op ${mc.id === marco ? 'sel' : ''} ${libre ? '' : 'bloq'} ${animar ? 'pop' : ''}" style="--del:${k * 30}ms" data-marco="${mc.id}" role="option" aria-selected="${mc.id === marco}" aria-label="${mc.nombre}${libre ? '' : ' (bloqueado)'}">
          ${libre ? avatarHTML(avatar, 72, { marco: mc.id }) : `<span class="av av-bloq" style="--t:72px">${ICONO.candado}</span>`}
          <small>${mc.nombre}</small><span class="editar-check" aria-hidden="true">${ICONO.check}</span></button>`;
      }).join('');
    }
  };
  pintarVista(); pintarGrilla(false);
  c.querySelectorAll('[role="tab"]').forEach((b, i) => b.addEventListener('click', () => {
    if (b.dataset.p === pestana) return;
    pestana = b.dataset.p;
    sonar('pestana'); vibrar('tap');
    c.querySelector('.segmentado').style.setProperty('--i', i);
    c.querySelectorAll('[role="tab"]').forEach(x => x.setAttribute('aria-selected', String(x === b)));
    pintarGrilla();
  }));
  c.querySelector('.editar-grilla').addEventListener('click', ev => {
    const b = ev.target.closest('.editar-op');
    if (!b) return;
    if (b.classList.contains('bloq')) {
      const mc = marcoPorId(b.dataset.marco);
      reiniciarClase(b, 'sacude'); sonar('selloVacio'); vibrar('error');
      aviso(`Se desbloquea al llegar a Liga ${mc.nombre}. Seguí rindiendo.`);
      return;
    }
    if (b.dataset.av) avatar = b.dataset.av; else marco = b.dataset.marco;
    sonar('colocar', b.dataset.av ? 'R' : 'P'); vibrar('tap');
    c.querySelectorAll('.editar-op').forEach(x => { const s2 = x === b; x.classList.toggle('sel', s2); x.setAttribute('aria-selected', String(s2)); });
    pintarVista();
    reiniciarClase(c.querySelector('.editar-vista'), 'salta');
  });
  // El input no debe arrastrar la hoja
  input.addEventListener('pointerdown', ev => ev.stopPropagation());
  input.addEventListener('keydown', ev => { if (ev.key === 'Enter') input.blur(); });
  c.querySelector('.boton-cerrar').addEventListener('click', m.cerrar);
  c.querySelector('.guardar-cred').addEventListener('click', () => {
    guardarCredencial({ nombre: input.value, avatar, marco });
    sonar('sello'); vibrar('exito');
    m.cerrar();
    if (pestanaActual === 'legajo') setTimeout(() => {
      pantallaPerfil();
      const f = raiz.querySelector('.pantalla:not(.saliendo) .cred-foto');
      if (f) reiniciarClase(f, 'salta');
    }, 120);
  });
}
