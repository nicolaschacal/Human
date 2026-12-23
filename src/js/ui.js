// Pantallas: inicio, onboarding, mapa, juego, victoria y racha (+ modales).
import { maia, maiaMini, maiaCuerpo, maiaCara, ficha, logotipo, ICONO, sello, insigniaDivision } from './arte.js';
import {
  crearPartida, ciclar, cerrar, completa, sellosGanados,
  esFija, aplicarPaso, pendientes, vaciarPendientes, azar, NOMBRE
} from './juego.js';
import { crearTablero, etiquetas } from './tablero.js';
import { crearAyuda } from './pistas.js';
import { mostrarAnuncio, intersticialTrasVictoria } from './anuncios.js';
import { obtenerLiga, sincronizarCredencial, registrarPuntos, calcularPuntos, formatoCierre, marcarResultadoVisto, DIVISIONES, NIVELES_OFICINA, ligaGuardada, PUESTOS, CARGOS, cargoPorId } from './ranking.js';
import { oficinaCache, tieneEquipo, esUltimoNivel, obtenerOficina, unirseOficina, salirOficina, marcarOficinaVista, miembrosNuevos, referidoPendiente, olvidarReferido, enlaceReferido, despedirMiembro, asignarPuesto } from './oficina.js';
import {
  estrellasDe, registrarVictoria, tutorialVisto, marcarTutorial, inicioVisto, marcarInicio, memoVisto, marcarMemo,
  mundoDesbloqueado, nivelDesbloqueado, siguientePendiente, sumarKPI, kpiTotal,
  registrarDia, rachaDias, mejorRacha, calendarioAsistencia, presenteHoy, primerDia, agendasGanadas, diasPresentes, ultimos7,
  mundoCompleto, aplicarFrancos, sumarFrancos, hitosGanados, hitoPendiente, ganarHito, hitoVisto, plazosVistos, marcarPlazosVistos } from './progreso.js';
import { AVATARES, MARCOS, avatarHTML, marcoPorId, nombreAvatar, nombreMarco } from './avatares.js';
import { esHumano, decodificarHumano, codificarHumano, humanoArte, fondoSVG, HUMANO_BASE, CAT_H, COLORES_H, DIVS_H } from './humanos.js';
import { claveJugador, estaBloqueado, alternarBloqueo, yaDenunciado, denunciarNombre } from './moderacion.js';
import { nombreInapropiado } from './filtro-nombres.js';
import { perfil, numeroLegajo, guardarCredencial, notarDivision, registrarPartida, nombreMostrado, nombreLegajo, NOMBRE_DEFECTO, NOMBRE_MAX, notarPiso, consumibles, sumarConsumible, gastarConsumible, cobrarUnaVez, premiosVistos, marcarPremiosVistos, fijarTitulo } from './perfil.js';
import { t, tx, tn, ta, lang, LANGS, setLang, fmtNum, diaCorto, horaTxt } from './i18n.js';
import { estadoLogros, revisarLogros, iconoLogro, LOGROS, requisitoCumplido } from './logros.js';
import { cafeEnviadoHoy, mandarCafe, cafesNuevos, marcarCafesVistos } from './cafe.js';
import { estaObservado, alternarObservado, cambiosObservados, MAX_OBSERVADOS } from './observacion.js';
import { demoActivo, subirPisoDemo } from './demo.js';
import { estadoCuenta, iniciarSesion, eliminarCuenta, cerrarSesion, disponible, muestraApple, guardarEnNube } from './cuenta.js';
import { sonar, iniciarSonido } from './sonido.js';
import { vibrar } from './haptica.js';
import { ajuste, cambiarAjuste } from './ajustes.js';
import { pedirPermisoAvisos, pedirPermisoSiFalta, cancelarAvisos } from './avisos.js';
import { activarPush, desactivarPush } from './push.js';
import { guardarPartida, borrarPartida, restaurarPartida, hayPartida } from './guardada.js';
import { esPruebaWeb, pruebaTerminada, TIENDAS, ordenTiendas, LIMITE_AGENDAS } from './prueba-web.js';
import {
  info, suscribirLegajo, sumarLlamado, reeducar, borrarMarca, legajoLleno, formatoCuenta, MAX_OPORTUNIDADES
} from './legajo.js';

const CONFIRMACION_MS = 2600;
// Mapa calendario: columnas (días de la semana) por piso y bajada corta.
// (cabeceras y días largos: dia.cal / dia.largo del diccionario; nombres y bajadas de pisos: mundo.<id>.nombre / .sub)
const COLS_PISO = { 5: 5, 6: 6 }; // respaldo para datos viejos (un tamaño por mundo)
// Nombres de divisiones (div.<id>) y de los compañeros de relleno ("Legajo 1234")
const nombreDivisionId = (id, def) => tx('div.' + id, def);
const nombreDivision = id => nombreDivisionId(id, (DIVISIONES.find(x => x.id === id) || DIVISIONES[0]).nombre);
// Otros jugadores reales sin nombre propio llegan como 'Empleado' con id j<legajo>: se muestran como id + legajo (6 cifras).
const nombreRival = j => (j.nombre === NOMBRE_DEFECTO && /^j(\d+)$/.test(j.id || '') ? nombreLegajo(+j.id.slice(1)) : nombreBot(j.nombre));
const nombreBot = n => String(n).replace(/^Legajo (\d+)$/, 'id$1'); // ligas viejas guardadas con "Legajo 0592"
const nombrePiso = m => tx('mundo.' + m.id + '.nombre', m.nombre);
const MESES_ANO = 12; // del mes 13 en adelante es el año 2 (contrato efectivo)
const etiquetaMes = mi => mi < MESES_ANO ? t('mapa.piso', { n: mi + 1 }) : t('mapa.anoMes', { a: Math.floor(mi / MESES_ANO) + 1, n: mi % MESES_ANO + 1 });
const rellenarTxt = (txt, vars) => String(txt || '').replace(/\{(\w+)\}/g, (x, k) => (vars[k] != null ? vars[k] : x));
const subPiso = m => tx('mundo.' + m.id + '.sub', m.sub || t('mundo.otro'));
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
    if (!b || b.disabled || b.matches('.celda, .cal-dia, .cal-ticket, .nav-tab, [data-sin-sonido]')) return;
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
  { id: 'agendas', txt: 'nav.agendas', ico: 'calendario', ir: () => pantallaMapa(pisoVisto == null ? undefined : pisoVisto) },
  { id: 'liga', txt: 'nav.liga', ico: 'trofeo', ir: () => pantallaRanking({}) },
  { id: 'oficina', txt: 'nav.oficina', ico: 'oficina', ir: () => pantallaOficinaTab() },
  { id: 'legajo', txt: 'nav.legajo', ico: 'perfil', ir: () => pantallaPerfil() }
];
let nav = null, pestanaActual = null;

function crearNav() {
  nav = document.createElement('nav');
  nav.className = 'barra-nav oculta';
  nav.setAttribute('aria-label', t('nav.secciones'));
  nav.innerHTML = '<span class="nav-pastilla" aria-hidden="true"></span>' + PESTANAS.map(p => `
    <button class="nav-tab" data-tab="${p.id}">
      <span class="nav-ico">${ICONO[p.ico]}</span><span class="nav-txt">${t(p.txt)}</span>
      ${p.id === 'liga' ? '<span class="nav-insignia amarilla" hidden></span>' : p.id === 'legajo' ? '<span class="nav-insignia verde" hidden></span>' : p.id === 'oficina' ? '<span class="nav-insignia punto" hidden></span>' : ''}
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
  const pto = nav.querySelector('.nav-insignia.punto');
  if (pto) pto.hidden = !avisoOficina(oficinaCache());
  try {
    const liga = await obtenerLiga();
    const i = liga.jugadores.findIndex(j => j.esVos);
    ponerInsignia(nav.querySelector('.nav-insignia.amarilla'), i >= 0 ? t('liga.ord', { n: i + 1 }) : '');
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

// ---------- Botón "atrás" de Android ----------
// Cierra el modal de más arriba; si no hay, sale del nivel al mapa; si no, minimiza la app. En la web no hace nada.
const modalesAbiertos = [];
function atrasAndroid() {
  const m = modalesAbiertos[modalesAbiertos.length - 1];
  if (m) { m.cerrar(); return true; }
  if (document.querySelector('.capa-anuncio')) return true; // anuncio simulado en curso: no se sale
  const salir = document.querySelector('#app .salir');
  if (salir) { salir.click(); return true; }
  const alMapa = document.querySelector('#app .al-mapa');
  if (alMapa) { alMapa.click(); return true; }
  return false;
}
export function iniciarAtras() {
  const App = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App;
  if (!App || !App.addListener) return;
  App.addListener('backButton', () => {
    if (atrasAndroid()) return;
    if (App.minimizeApp) App.minimizeApp(); else if (App.exitApp) App.exitApp();
  });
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
  const registro = { cerrar: () => cerrarModal() };
  modalesAbiertos.push(registro);
  const cerrarModal = () => {
    if (cerrada) return;
    cerrada = true;
    const k = modalesAbiertos.indexOf(registro); if (k >= 0) modalesAbiertos.splice(k, 1);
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
// Versión instalada (la app de Capacitor la lee del sistema: "1.0.18 (14)"). En la web queda la del build web.
let VERSION = 'web';
try {
  const App = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App;
  if (App && App.getInfo) App.getInfo().then(i => { if (i && i.version) VERSION = i.build ? `${i.version} (${i.build})` : i.version; }).catch(() => {});
} catch (e) { /* nada */ }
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
        <div><h2>${t('ajustes.titulo')}</h2><p>${t('ajustes.sub')}</p></div>
      </div>
      <div class="ajustes-interruptores">
        ${tarjeta('musica', ICONO.musica, t('ajustes.musica'))}
        ${tarjeta('sonidos', ICONO.altavoz, t('ajustes.sonidos'))}
        ${tarjeta('vibracion', ICONO.vibra, t('ajustes.vibracion'))}
        ${tarjeta('avisos', ICONO.destello, t('ajustes.avisos'))}
      </div>
      <div class="ajustes-filas">
        ${fila('guardar', ICONO.nube, t('ajustes.guardar'), (estadoCuenta().vinculada ? '' : `<span class="ajuste-insignia">${t('ajustes.sinGuardar')}</span>`) + chev)}
        ${fila('idioma', ICONO.globo, t('ajustes.idioma'), `<span class="ajuste-valor">${esc(LANGS.find(l => l.code === lang).name)}</span>`)}
        ${fila('como', ICONO.reglas, t('ajustes.como'), chev)}
        ${fila('soporte', ICONO.soporte, t('ajustes.soporte'), chev, 'mailto:support@chaccal.com')}
      </div>
      ${demoActivo() ? `<p class="ajustes-pruebas-tit">PRUEBAS DE LA DEMO</p><div class="ajustes-filas">
        ${fila('d-cero', ICONO.reiniciar, 'Empezar de cero (jugador nuevo)', chev)}
        ${fila('d-oficina', ICONO.oficina, 'Cargar la oficina de ejemplo', chev)}
        ${fila('d-foto', ICONO.perfil, 'Circular de la foto de legajo', chev)}
        ${fila('d-ganar', ICONO.estrella, 'Ganar una agenda', chev)}
        ${fila('d-cierre', ICONO.oficina, 'Cierre de semana de la oficina', chev)}
      </div>` : ''}
      <div class="ajustes-legales">
        <a href="https://humaia.chaccal.com/privacidad.html" target="_blank" rel="noopener">${t('ajustes.privacidad')}</a>
        <a href="https://humaia.chaccal.com/terminos.html" target="_blank" rel="noopener">${t('ajustes.terminos')}</a>
      </div>
      <p class="ajustes-version">${t('ajustes.version', { v: VERSION })}</p>
    </div>`, 'modal-ajustes', { hoja: true });
  m.capa.querySelectorAll('[data-ajuste]').forEach(b => b.addEventListener('click', () => {
    const clave = b.dataset.ajuste;
    let v = cambiarAjuste(clave, !ajuste(clave));
    if (clave === 'avisos') {
      if (v) pedirPermisoAvisos().then(ok => { if (!ok) { cambiarAjuste('avisos', false); b.setAttribute('aria-checked', 'false'); aviso(t('ajustes.avisosNo')); } else activarPush(irAOficina); });
      else { cancelarAvisos(); desactivarPush(); }
    }
    b.setAttribute('aria-checked', String(v));
    sonar('interruptor', v);
    if (clave === 'vibracion' && v) vibrar('medio');
  }));
  m.capa.querySelector('.idioma').addEventListener('click', () => { m.cerrar(); setTimeout(abrirIdiomas, 220); });
  m.capa.querySelector('.como').addEventListener('click', () => { m.cerrar(); setTimeout(abrirReglas, 220); });
  m.capa.querySelector('.guardar').addEventListener('click', () => { m.cerrar(); setTimeout(abrirGuardar, 220); });
  const demo = (sel, fn) => { const b = m.capa.querySelector(sel); if (b) b.addEventListener('click', () => { m.cerrar(); setTimeout(fn, 260); }); };
  const recargar = hash => { try { sessionStorage.clear(); localStorage.removeItem('human.demoOficina.v9'); } catch (e) { /* nada */ } location.hash = hash; location.reload(); };
  demo('.d-cero', () => recargar('#demo-inicio'));
  demo('.d-oficina', () => recargar('#demo-oficina'));
  demo('.d-foto', abrirPoliticaFoto); demo('.d-ganar', ganarAgendaDemo); demo('.d-cierre', () => mostrarCierreDemo(0));
}

// ---------- Idioma (lista de los 8 idiomas, nombres nativos) ----------
function abrirIdiomas() {
  const m = abrirModal(`
    <div class="idiomas-hoja">
      <h2>${t('ajustes.idioma')}</h2>
      <ul class="idiomas-lista">
        ${LANGS.map(l => `<li><button class="idioma-op ${l.code === lang ? 'sel' : ''}" data-lang="${l.code}" lang="${l.code}" aria-pressed="${l.code === lang}"><b>${esc(l.name)}</b><span class="editar-check" aria-hidden="true">${l.code === lang ? ICONO.check : ''}</span></button></li>`).join('')}
      </ul>
    </div>`, 'modal-idiomas', { hoja: true });
  m.capa.querySelectorAll('[data-lang]').forEach(b => b.addEventListener('click', () => {
    if (b.dataset.lang === lang) { m.cerrar(); return; }
    setLang(b.dataset.lang); // guarda y recarga
  }));
}

// ---------- Mi oficina (equipo de amigos por referido) ----------
// Para quien no tiene oficina con gente, la Liga se ve igual que siempre: los botones "Mi grupo / Mi oficina"
// y la línea de la meta después de ganar aparecen recién cuando la oficina tiene 2+ personas.
const ICO_COMPARTIR = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5.5" r="2.6"/><circle cx="6" cy="12" r="2.6"/><circle cx="18" cy="18.5" r="2.6"/><path d="M8.3 10.8l7.4-4M8.3 13.2l7.4 4"/></svg>';
const ICO_COPIAR = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg>';
const ICO_MAS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M12 6v12M6 12h12"/></svg>';
const nombreNivelOficina = n => t('oficina.nivel.' + Math.max(0, Math.min(NIVELES_OFICINA - 1, n)));
const segLigaHTML = (activa, divNombre) => `<div class="seg-liga" role="tablist">
    <button role="tab" class="seg-grupo${activa === 'grupo' ? ' sel' : ''}" aria-selected="${activa === 'grupo'}">${esc(t('oficina.grupo', { div: divNombre }))}</button>
    <button role="tab" class="seg-oficina${activa === 'oficina' ? ' sel' : ''}" aria-selected="${activa === 'oficina'}">${t('oficina.pestana')}</button>
  </div>`;

function metaOficinaHTML(of) {
  if (of.activos < 2) return `<div class="meta-of"><small>${t('oficina.metaSola')}</small></div>`;
  if (esUltimoNivel(of.nivel)) return `<div class="meta-of"><small>${t('oficina.metaMax')}</small></div>`;
  const pct = Math.min(100, Math.round(of.total / Math.max(1, of.meta) * 100));
  return `<div class="meta-of">
      <div class="fila"><span>${t('oficina.meta')}</span><b>${fmtNum(of.total)} / ${fmtNum(of.meta)}</b></div>
      <div class="barra" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"><i style="width:${pct}%"></i></div>
      <small>${esc(t('oficina.metaSub', { nivel: nombreNivelOficina(of.nivel + 1) }))}</small>
    </div>`;
}

// Cargo en la oficina (chip debajo del nombre en la Liga): 'gerente' o un id de CARGOS
const chipCargo = c => !c ? '' : c === 'gerente' ? `<small class="rk-gerente">${t('ficha.gerente')}</small>` : `<small class="rk-puesto-rol">${esc(t('rol.' + c))}</small>`;
// Títulos: 'l:<logro>' o 'c:<cargo>' del historial laboral. Se eligen en el Legajo y se ven en la Liga.
const nombreTitulo = id => !id ? '' : id.startsWith('l:') ? t('titulo.' + id.slice(2)) : id.startsWith('h:') ? t('titulo.h.' + id.slice(2)) : id === 'c:gerente' ? t('ficha.gerente') : t('rol.' + id.slice(2));
const chipTitulo = id => `<small class="rk-puesto-rol rk-titulo">${esc(nombreTitulo(id))}</small>`;
const chipLiga = (titulo, cargo) => titulo ? chipTitulo(titulo) : chipCargo(cargo);
function titulosGanados() {
  const l = estadoLogros(mundos()).filter(x => x.ok).map(x => ({ id: 'l:' + x.id, nombre: t('titulo.' + x.id) }));
  hitosGanados().forEach(h => l.push({ id: 'h:' + h, nombre: nombreTitulo('h:' + h) })); // contrato: período de prueba y efectivo
  (perfil().misCargos || []).forEach(c => l.push({ id: 'c:' + c, nombre: nombreTitulo('c:' + c) }));
  return l;
}
function abrirTitulos(alElegir) {
  const lista = titulosGanados(), actual = perfil().titulo || null;
  const m = abrirModal(`
    <div class="logros-hoja">
      <div class="logros-hoja-cab"><div><h2>${t('tit.titulo')}</h2><span>${t('tit.sub')}</span></div>
        <button class="boton-cerrar" aria-label="${t('cerrar')}">${ICONO.cerrar}</button></div>
      <ul class="tit-lista">
        <li><button class="tit-op ${!actual ? 'sel' : ''}" data-id="">${t('tit.ninguno')}</button></li>
        ${lista.map(x => `<li><button class="tit-op ${x.id === actual ? 'sel' : ''}" data-id="${esc(x.id)}">${esc(x.nombre)}<small>${t(x.id.startsWith('l:') ? 'tit.deLogro' : x.id.startsWith('h:') ? 'tit.deContrato' : 'tit.deCargo')}</small></button></li>`).join('')}
      </ul>
      ${lista.length ? '' : `<p class="texto">${t('tit.vacio')}</p>`}
    </div>`, 'modal-logros', { hoja: true });
  m.capa.querySelector('.boton-cerrar').addEventListener('click', () => { sonar('tap'); m.cerrar(); });
  m.capa.querySelectorAll('.tit-op').forEach(b => b.addEventListener('click', () => {
    sonar('tap'); vibrar('tap');
    fijarTitulo(b.dataset.id || null);
    sincronizarCredencial();
    m.cerrar();
    if (alElegir) alElegir();
  }));
}
function miCargo() {
  const d = oficinaCache(), of = d && d.oficina;
  if (!of || !of.miembros) return null;
  const yo = of.miembros.find(m => m.esVos);
  if (!yo) return null;
  return of.gerente != null && yo.id === of.gerente ? 'gerente' : yo.puesto || null;
}
// Demo web: gana sola la agenda del día 7 del mes 1 (victoria → liga → aporte a la oficina → racha)
function ganarAgendaDemo() {
  entrarANivel(0, 6);
  setTimeout(() => { const ok = document.querySelector('.capa-modal .ok'); if (ok) ok.click(); setTimeout(() => { if (window.__human) window.__human.ganar(); }, 400); }, 700);
}
// Demo web: después de la foto, mostrar cómo se ve ganar como equipo (una vez por sesión, o desde la Oficina)
function mostrarCierreDemo(espera = 0) {
  setTimeout(async () => {
    const d = oficinaCache(), of = d && d.oficina;
    if (!of || modalesAbiertos.length) return;
    try { if (espera && sessionStorage.getItem('human.cierreDemo')) return; sessionStorage.setItem('human.cierreDemo', '1'); } catch (e) { /* nada */ }
    const res = datosCierreDemo(of);
    await abrirCierreEquipo(res);
    subirPisoDemo(res.a);
  }, espera);
}
// ---------- Cierre de semana de la oficina (equipo) ----------
// Secuencia por pasos: 1 meta cumplida y sube de piso · 2 podio y nuevo gerente · 3 premios del equipo · 4 cargos nuevos.
// La arma el servidor al cerrar la semana (of.cierreSemana → datosCierreServidor); en la demo web se arma con los datos locales.
// Si no se llegó a la meta, el paso 1 lo dice; sin meta (menos de 2 jugando) o sin cargos nuevos, esos pasos no aparecen.
function datosCierreDemo(of) {
  const otros = of.miembros.filter(m => !m.esVos).sort((a, b) => b.puntos - a.puntos);
  const vos = of.miembros.find(m => m.esVos);
  const podio = [{ ...vos, puntos: 9120 }, otros[0], otros[1]];
  return { tipo: 'ascenso', de: of.nivel, a: Math.min(NIVELES_OFICINA - 1, of.nivel + 1), total: 19663, meta: 12000, podio,
    premios: [
      { id: 'madrugador', tit: t('ce.p.madrugador.t'), txt: t('ce.p.madrugador.x', { n: 5 }), m: otros[2], ico: 'sol' },
      { id: 'cafe', tit: t('ce.p.cafe.t'), txt: t('ce.p.cafe.x', { n: 14 }), m: otros[1], ico: 'taza' },
      { id: 'calabozo', tit: t('ce.p.calabozo.t'), txt: t('ce.p.calabozo.x', { n: 3 }), m: otros[otros.length - 1], ico: 'rejas' },
      { id: 'racha', tit: t('ce.p.racha.t'), txt: t('ce.p.racha.x', { n: 4, t: of.miembros.length }), n: 4, ico: 'racha' }
    ] };
}
const REJAS = '<svg class="ce-rejas" viewBox="0 0 60 60" aria-hidden="true"><rect x="2" y="3" width="56" height="5" rx="2.5" fill="#1E2140"/><rect x="2" y="52" width="56" height="5" rx="2.5" fill="#1E2140"/><rect x="11" y="5" width="4" height="50" rx="2" fill="#1E2140"/><rect x="23" y="5" width="4" height="50" rx="2" fill="#1E2140"/><rect x="35" y="5" width="4" height="50" rx="2" fill="#1E2140"/><rect x="47" y="5" width="4" height="50" rx="2" fill="#1E2140"/></svg>';
const ICO_PREMIO = {
  sol: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="5" fill="#FFC83D"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2" stroke="#F0AE1F" stroke-width="2.2" stroke-linecap="round"/></svg>',
  taza: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h12v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z" fill="#FF8A5B"/><path d="M16 11h1.5a2.5 2.5 0 0 1 0 5H16" fill="none" stroke="#E2683A" stroke-width="2"/><path d="M8 3q-1.5 2 0 4M12 3q-1.5 2 0 4" fill="none" stroke="#C9CBDA" stroke-width="1.8" stroke-linecap="round"/></svg>',
  rejas: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="9" width="16" height="12" rx="3" fill="#6B7090"/><path d="M8 9V6a4 4 0 0 1 8 0v3" fill="none" stroke="#6B7090" stroke-width="2.4"/></svg>',
  racha: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#1FB59A"/><path d="M7 12.5l3.5 3.5L17 8.5" fill="none" stroke="#FFF" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>'
};
// Arma los datos de la ceremonia con el cierre que mandó el servidor (of.cierreSemana).
// { tipo: ascenso|sin-cambio|sin-meta, de, a, total, meta, podio: [miembros con puntos], premios: [{ id, n, t?, m? }], gerente, gerenteAntes }
const ICO_DE_PREMIO = { madrugador: 'sol', cafe: 'taza', calabozo: 'rejas', racha: 'racha' };
function datosCierreServidor(cs) {
  const premios = (cs.premios || []).filter(p => ICO_DE_PREMIO[p.id]).map(p => ({ id: p.id, m: p.m || null, n: p.n, ico: ICO_DE_PREMIO[p.id],
    tit: t('ce.p.' + p.id + '.t'), txt: t('ce.p.' + p.id + (p.n === 1 ? '.x1' : '.x'), { n: fmtNum(p.n), t: p.t }) }));
  return { ...cs, premios };
}
function abrirCierreEquipo(res) {
  const yo = perfil();
  const bloq = m => !m.esVos && estaBloqueado(claveJugador(m));
  const av = (m, tam) => avatarHTML(m.esVos ? yo.avatar : bloq(m) ? 'maia' : m.avatar, tam);
  const nom = m => esc(m.esVos ? nombreMostrado(yo.nombre) : bloq(m) ? t('mod.bloqueadoNombre') : m.nombre);
  const tipo = res.tipo || 'ascenso';
  const subio = tipo === 'ascenso';
  const nuevos = subio ? CARGOS.filter(c => c.nivel === res.a) : [];
  const pisoFondo = ['subsuelo', 'piso', 'openspace', 'ventana', 'gerencia', 'directorio', 'penthouse'];
  const podio = (res.podio || []).filter(Boolean);
  const [p1, p2, p3] = podio;
  const sigue = p1 && res.gerenteAntes && res.gerenteAntes === p1.id; // el 1° ya era gerente
  const columna = (m, lugar, alto, del) => !m ? '' : `<div class="podio-col l${lugar} pop" style="--del:${del}ms">
      <span class="podio-av">${av(m, lugar === 1 ? 72 : 58)}</span>
      ${lugar === 1 ? `<small class="rk-gerente podio-ger">${t('ficha.gerente')}</small>` : ''}<b class="podio-nom">${nom(m)}</b><span class="podio-pts">${t('ce.pts', { n: fmtNum(m.puntos) })}</span>
      <span class="podio-bloque" style="height:${alto}px">${lugar}</span></div>`;
  const pct = res.meta ? Math.min(100, Math.round(100 * (res.total || 0) / res.meta)) : 100;
  const pasos = [];
  if (subio) pasos.push(`<div class="ce-paso hoja-centro">
       <div class="ce-pisos pop"><span class="ce-piso viejo">${fondoSVG(pisoFondo[res.de])}</span><span class="ce-flecha">${ICONO.flecha}</span><span class="ce-piso nuevo">${fondoSVG(pisoFondo[res.a])}</span></div>
       <p class="etiqueta">${t('ce.cab1')}</p>
       <h2>${esc(t('ce.sube', { p: nombreNivelOficina(res.a) }))}</h2>
       <div class="ce-meta"><div class="ce-meta-num"><b>${fmtNum(res.total)}</b><span>/ ${fmtNum(res.meta)}</span></div><div class="ce-barra"><i></i></div></div>
       <p class="ce-txt">${t('ce.txt1')}</p>
     </div>`);
  else if (tipo === 'sin-cambio' && res.meta) pasos.push(`<div class="ce-paso hoja-centro">
       <div class="ce-pisos pop"><span class="ce-piso nuevo">${fondoSVG(pisoFondo[res.a])}</span></div>
       <p class="etiqueta">${t('ce.cab1No')}</p>
       <h2>${esc(t('ce.queda', { p: nombreNivelOficina(res.a) }))}</h2>
       <div class="ce-meta"><div class="ce-meta-num"><b>${fmtNum(res.total)}</b><span>/ ${fmtNum(res.meta)}</span></div><div class="ce-barra corta"><i style="--pct:${pct}%"></i></div></div>
       <p class="ce-txt">${t('ce.txt1No')}</p>
     </div>`);
  const titPodio = !p1 ? '' : p1.esVos ? t(sigue ? 'ce.vosSigue' : 'ce.vosGerente') : t(sigue ? 'ce.otroSigue' : 'ce.otroGerente', { n: nom(p1) });
  if (p1) pasos.push(`<div class="ce-paso hoja-centro">
       <p class="etiqueta">${t('ce.podio')}</p>
       <h2>${titPodio}</h2>
       <div class="podio">${columna(p2, 2, 62, 120)}${columna(p1, 1, 92, 0)}${columna(p3, 3, 44, 240)}</div>
       <p class="ce-txt">${t('ce.txt2')}</p>
     </div>`);
  if (res.premios && res.premios.length) pasos.push(`<div class="ce-paso">
       <p class="etiqueta ce-centro">${t('ce.premios')}</p>
       <h2 class="ce-centro">${t('ce.semana')}</h2>
       <div class="ce-premios">${res.premios.map((p, k) => `<div class="ce-premio ${p.id} pop" style="--del:${k * 90}ms">
          <span class="ce-premio-arte">${p.m ? av(p.m, 52) : `<span class="ce-premio-n">${p.n}</span>`}${p.id === 'calabozo' ? REJAS : ''}</span>
          <span class="ce-premio-txt"><span class="ce-premio-tit">${ICO_PREMIO[p.ico]}${p.tit}</span><b>${p.m ? nom(p.m) : t('ce.todos')}</b><small>${p.txt}</small></span></div>`).join('')}</div>
     </div>`);
  const conCargos = nuevos.length > 0;
  if (conCargos) pasos.push(`<div class="ce-paso hoja-centro">
       <p class="etiqueta">${esc(t('ce.nuevoEn', { p: nombreNivelOficina(res.a).toUpperCase() }))}</p>
       <h2>${t('ce.cargosN', { n: nuevos.length })}</h2>
       <div class="ce-cargos">${nuevos.map((c, k) => `<div class="ce-cargo pop" style="--del:${k * 120}ms"><span class="ce-cargo-fondo">${fondoSVG(c.fondo)}</span><b>${esc(t('rol.' + c.id))}</b><small>${t('ce.conFondo')}</small></div>`).join('')}</div>
       <p class="ce-txt">${t(p1 && p1.esVos ? 'ce.txtVos' : 'ce.txtOtro')}</p>
     </div>`);
  if (!pasos.length) return Promise.resolve();
  const asignar = conCargos && p1 && p1.esVos; // el gerente nuevo va directo a asignar los cargos
  return new Promise(resolver => {
    const md = abrirModal(`<div class="cierre-equipo"><div class="ce-puntos">${pasos.map((_, k) => `<i data-k="${k}"></i>`).join('')}</div><div class="ce-cuerpo"></div>
      <button class="boton boton-primario ce-siguiente">${t('ce.siguiente')}</button></div>`, 'modal-cierre');
    const cuerpo = md.capa.querySelector('.ce-cuerpo'), boton = md.capa.querySelector('.ce-siguiente');
    let k = -1;
    const ir = () => {
      k++;
      if (k >= pasos.length) {
        md.cerrar(); resolver();
        if (asignar) setTimeout(irAOficina, 320);
        return;
      }
      cuerpo.innerHTML = pasos[k];
      md.capa.querySelectorAll('.ce-puntos i').forEach((x, j) => x.classList.toggle('on', j <= k));
      boton.textContent = k === pasos.length - 1 ? t(asignar ? 'ce.asignar' : 'ce.volver') : t('ce.siguiente');
      const fiesta = (subio && k === 0) || pasos[k].includes('class="podio"');
      if (fiesta) { confeti(md.capa.querySelector('.modal')); sonar(subio && k === 0 ? 'ascenso' : 'sello'); vibrar('exito'); } else sonar('colocar', 'R');
    };
    boton.addEventListener('click', ir);
    ir();
  });
}

// ---------- Otro jugador: denunciar nombre / bloquear ----------
const avatarRival = (j, tam) => (j.foto ? avatarHTML(j.avatar, tam, { marco: j.marco, clase: tam < 50 ? 'rk-av' : '' })
  : `<span class="rk-avatar${tam < 50 ? '' : ' rk-avatar-grande'}" style="--c:${j.color}">${esc(j.iniciales)}</span>`);
// Toque (o Enter) en una fila .tocable de la lista
function tocarFilas(lista, fn) {
  const ir = ev => { const f = ev.target.closest('.rk-fila.tocable'); if (f && lista.contains(f)) { sonar('tap'); vibrar('tap'); fn(f); } };
  lista.addEventListener('click', ir);
  lista.addEventListener('keydown', ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); ir(ev); } });
}
// Hoja inferior de otro jugador: su ficha de empleado (días sin faltar, sellos, agendas, logros, oficina) con
// "Mandar un café" si es compañero de oficina; Denunciar nombre / Bloquear quedan chiquitos al pie.
// f (opcional, del servidor): { sinFaltar, semana: [7 bool], dias, sellos, agendas, logros: [ids], desde, hoy, division }
// of (opcional): { id, aporte } cuando es de tu oficina. alCambiar: repintar la lista (bloqueo o café).
function abrirHojaJugador({ clave, nombre, avatar, denunciable, legajo = null, f = null, of = null, semana = null }, alCambiar) {
  if (!clave) return;
  const bloq = estaBloqueado(clave);
  const denunciado = yaDenunciado(clave);
  const cafeHecho = of && cafeEnviadoHoy(of.id);
  const dato = (clase, ico, valor, rotulo) => `<div class="perfil-dato ${clase}"><span class="perfil-ico">${ico}</span><b>${valor}</b><span>${rotulo}</span></div>`;
  const logros = f && Array.isArray(f.logros) ? f.logros.map(id => LOGROS.find(l => l.id === id)).filter(Boolean) : [];
  const fichaHTML = bloq || !f ? '' : `
      <div class="fh-asist">
        <span class="racha-insignia">${ICONO.check}</span>
        <div class="fh-asist-txt"><b>${fmtNum(f.sinFaltar || 0)}</b><span>${tn('racha.sinFaltar', f.sinFaltar || 0)}</span></div>
        ${Array.isArray(f.semana) ? `<div class="fh-semana" aria-label="${t('ficha.semanaAria', { n: f.semana.filter(Boolean).length })}">${(f.sinFaltar || 0) > 7 ? '<b class="fh-mas7" aria-hidden="true">+</b>' : ''}${f.semana.map(x => `<i class="${x ? 'si' : ''}"></i>`).join('')}</div>` : ''}
      </div>
      <section class="perfil-datos fh-datos">
        ${dato('d-racha', ICONO.check, fmtNum(f.dias || 0), t('ficha.dias'))}
        ${dato('d-sellos', ICONO.estrella, fmtNum(f.sellos || 0), t('perfil.sellos'))}
        ${dato('d-agendas', ICONO.calendario, fmtNum(f.agendas || 0), tn('perfil.agendas', f.agendas || 0))}
        ${dato('d-kpi', ICONO.rayo, fmtNum(f.kpi || 0), t('perfil.productividad'))}
      </section>
      <div class="logros-cab fh-logros-cab"><span>${t('perfil.logros', { a: logros.length, b: LOGROS.length })}</span></div>
      ${logros.length ? `<div class="fh-logros" aria-label="${t('perfil.logrosAria')}">${logros.slice(-5).reverse().map(l => `<span class="logro-ico" style="--c:${l.color}" title="${esc(l.nombre)}">${iconoLogro(l.ico)}</span>`).join('')}${logros.length > 5 ? `<span class="fh-mas">+${logros.length - 5}</span>` : ''}</div>` : ''}`;
  const m = abrirModal(`
    <div class="guardar-hoja jugador-hoja ficha-hoja">
      <div class="fh-cab">
        <div class="jh-av pop">${bloq ? avatarHTML('maia', 88) : avatar}</div>
        <div class="fh-cab-txt">
          ${!bloq && legajo != null ? `<span class="cred-num">${t('perfil.legajoN', { n: String(legajo).padStart(6, '0') })}</span>` : ''}
          <h2>${esc(bloq ? t('mod.bloqueadoNombre') : nombre)}</h2>
          ${!bloq && (f || semana) ? `<div class="fh-chips">${(f && f.division != null) || semana ? `<span class="fh-chip liga">${esc(t('perfil.liga', { div: nombreDivision(f && f.division != null ? f.division : semana.division) }))}</span>` : ''}${f && f.hoy ? `<span class="fh-chip hoy">${t('ficha.fichoHoy')}</span>` : ''}${of && of.gerente ? `<span class="fh-chip gerente">${t('ficha.gerente')}</span>` : ''}${of && of.puesto ? `<span class="fh-chip rol">${esc(t('rol.' + of.puesto))}</span>` : ''}</div>` : ''}
          ${!bloq && semana && !f ? `<span class="cred-ingreso">${t('ficha.ajeno')}</span>` : ''}
          ${!bloq && f && f.desde ? `<span class="cred-ingreso">${t('perfil.ingreso', { f: fechaCorta(new Date(f.desde + 'T12:00:00')) })}</span>` : ''}
        </div>
      </div>
      ${bloq ? `<p>${t('mod.subBloqueado')}</p>` : ''}
      ${fichaHTML}
      ${!bloq && semana && !f ? `
      <span class="etiqueta fh-etq">${t('ficha.semanaCab')}</span>
      <section class="perfil-datos fh-datos">
        ${dato('d-sellos', ICONO.trofeo, t('liga.ord', { n: semana.puesto }), t('ficha.puesto'))}
        ${dato('d-kpi', ICONO.rayo, fmtNum(semana.puntos || 0), t('ficha.prod'))}
      </section>` : ''}
      ${!bloq && of ? `<div class="fh-oficina"><span class="perfil-ico">${ICO_OFICINA}</span><div><b>${t('ficha.tuOficina')}</b><span>${t('ficha.aporte', { p: fmtNum(of.aporte || 0) })}</span></div></div>` : ''}
      ${!bloq && of && of.cafe ? `<button class="boton boton-primario cafe" ${cafeHecho ? 'disabled' : ''}>${ICO_CAFE}${t(cafeHecho ? 'cafe.enviado' : 'cafe.mandar')}</button>` : ''}
      ${!bloq && !of && semana ? `<button class="boton ${estaObservado(clave) ? 'boton-secundario' : 'boton-primario'} observar">${ICO_OJO}${t(estaObservado(clave) ? 'obs.quitar' : 'obs.poner')}</button>` : ''}
      ${!bloq && !of && semana ? `<p class="fh-nota">${t(estaObservado(clave) ? 'obs.notaSi' : 'obs.nota')}</p>` : ''}
      <div class="fh-mod">
        ${denunciable && !bloq ? `<button class="denunciar" ${denunciado ? 'disabled' : ''}>${ICO_BANDERA}${t(denunciado ? 'mod.denunciado' : 'mod.denunciar')}</button><i aria-hidden="true"></i>` : ''}
        <button class="bloquear">${ICO_BLOQUEO}${t(bloq ? 'mod.desbloquear' : 'mod.bloquear')}</button>
      </div>
      ${of && of.despedible ? `<div class="fh-gerencia"><button class="fh-rol">${ICONO.lapiz}${t(of.puesto ? 'rol.cambiar' : 'rol.asignar')}</button><i aria-hidden="true"></i><button class="fh-despedir">${t('desp.boton')}</button></div>` : ''}
    </div>`, 'modal-guardar', { hoja: true });
  const c = m.capa;
  const bCafe = c.querySelector('.cafe');
  if (bCafe) bCafe.addEventListener('click', async () => {
    bCafe.disabled = true;
    const ok = await mandarCafe(of.id);
    if (!ok) { bCafe.disabled = false; sonar('error'); aviso(t('cod.error')); return; }
    sonar('sello'); vibrar('exito');
    m.cerrar();
    if (alCambiar) alCambiar();
    aviso(t('cafe.enviadoAviso', { n: nombre }));
  });
  const bRol = c.querySelector('.fh-rol');
  if (bRol) bRol.addEventListener('click', () => { m.cerrar(); elegirPuesto(of.id, nombre, of.puesto, alCambiar); });
  const bDesp = c.querySelector('.fh-despedir');
  if (bDesp) bDesp.addEventListener('click', () => { m.cerrar(); confirmarDespido(of.id, nombre, alCambiar); });
  const bObs = c.querySelector('.observar');
  if (bObs) bObs.addEventListener('click', () => {
    const r = alternarObservado(clave);
    if (r === null) { sonar('error'); aviso(t('obs.lleno', { n: MAX_OBSERVADOS })); return; }
    sonar(r ? 'sello' : 'tap'); vibrar(r ? 'exito' : 'tap');
    m.cerrar();
    if (alCambiar) alCambiar();
    aviso(t(r ? 'obs.puesto' : 'obs.quitado', { n: nombre }));
  });
  const bDen = c.querySelector('.denunciar');
  if (bDen) bDen.addEventListener('click', async () => {
    bDen.disabled = true;
    const ok = await denunciarNombre(clave);
    if (!ok) { bDen.disabled = false; sonar('error'); aviso(t('cod.error')); return; }
    sonar('sello'); vibrar('exito');
    m.cerrar();
    aviso(t('mod.gracias'));
  });
  c.querySelector('.bloquear').addEventListener('click', () => {
    const ahora = alternarBloqueo(clave);
    vibrar('medio');
    m.cerrar();
    if (alCambiar) alCambiar();
    aviso(t(ahora ? 'mod.bloqueadoAviso' : 'mod.desbloqueadoAviso'));
  });
}
// Ficha de un bot de la liga: números verosímiles y fijos (salen de su nombre), para que la ficha de un bot
// no se distinga de la de un jugador real. Los reales usan siempre lo que manda el servidor.
function hashTxt(txt) { let h = 2166136261; for (const ch of String(txt)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return h >>> 0; }
function azarDe(txt) { let h = hashTxt(txt); return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; }; }
const legajoBot = j => 1000 + (hashTxt('leg|' + j.nombre) % 9000);
function fichaBot(j, division) {
  const r = azarDe('ficha|' + j.nombre);
  const dias = 3 + Math.floor(r() * 70);
  const sinFaltar = Math.min(dias, Math.floor(r() * r() * 25));
  const agendas = Math.round(dias * (1.2 + r() * 1.6));
  const sellos = Math.round(agendas * (2.2 + r() * 0.75));
  const ids = LOGROS.map(l => l.id).filter(id => (id !== 'ascenso' || division !== 'pasante') && (id !== 'racha-7' || sinFaltar >= 7));
  const nLog = Math.min(ids.length, 1 + Math.floor(dias / 9 + r() * 2));
  const f = new Date(); f.setDate(f.getDate() - dias - Math.floor(r() * 20));
  const semana = Array.from({ length: 7 }, (_, k) => 6 - k < sinFaltar || r() < 0.55);
  return { sinFaltar, semana, dias, agendas, sellos, kpi: agendas * (90 + Math.floor(r() * 80)), division, hoy: semana[6] && sinFaltar > 0,
    desde: f.getFullYear() + '-' + String(f.getMonth() + 1).padStart(2, '0') + '-' + String(f.getDate()).padStart(2, '0'), logros: ids.slice(0, nLog) };
}
const ICO_OJO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
const ICO_CAFE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9h13v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"/><path d="M17 11h1a2 2 0 0 1 0 4h-1M8 3v3M12 3v3"/></svg>';
const ICO_OFICINA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16M16 9h2a2 2 0 0 1 2 2v10M3 21h18M8 7h4M8 11h4M8 15h4"/></svg>';
const ICO_BANDERA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 21V4"/><path d="M5 4h11l-2 4 2 4H5"/></svg>';
const ICO_BLOQUEO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M6 6l12 12"/></svg>';

// Pestaña Oficina: con compañeros, la oficina; sola o sin oficina, la invitación a armar una.
// Desde un aviso push de café: abre la pestaña Oficina.
// Cafés que llegan por push (juego abierto, al tocar el aviso o al volver de segundo plano). Sin consultas periódicas:
// los datos vienen en el aviso; solo si el aviso no los trae se pide la oficina una vez.
// Nunca en medio de una agenda ni encima de otro cartel: espera a que el jugador vuelva al mapa (hasta ~10 min).
let cafesEnEspera = [], esperandoCafe = false;
export function cafeEnVivo(lista) {
  if (!lista) { obtenerOficina().then(d => { if (d && d.oficina) cafeEnVivo(d.oficina.cafes || []); }).catch(() => {}); return; }
  const ya = new Set(cafesEnEspera.map(c => String(c.id)));
  cafesEnEspera.push(...lista.filter(c => c && !ya.has(String(c.id))));
  if (esperandoCafe || !cafesEnEspera.length) return;
  esperandoCafe = true;
  const intentar = (n = 0) => {
    if (document.querySelector('.capa, .bienvenida, .juego-botones') && n < 300) { setTimeout(() => intentar(n + 1), 2000); return; }
    const cafes = cafesEnEspera; cafesEnEspera = []; esperandoCafe = false;
    revisarCafes({ oficina: { cafes } }); // ya vistos (al entrar o por otro aviso) se descartan solos
  };
  intentar();
}
export function irAOficina() { try { pantallaOficinaTab(); } catch (e) { /* nada */ } }

function pantallaOficinaTab() {
  if (tieneEquipo(oficinaCache())) pantallaOficina(); else pantallaOficinaVacia();
}
// Hay algo para ver en la oficina: un café sin abrir, o ya fichaste y falta alguien.
function avisoOficina(datos) {
  if (!tieneEquipo(datos)) return false;
  const of = datos.oficina;
  if (of.cierreSemana) return true; // cierre de semana sin ver
  if (cafesNuevos(of).length) return true;
  if (of.completa == null) return false;
  return presenteHoy() && of.miembros.some(m => !m.esVos && !(m.hoy || (m.ficha && m.ficha.hoy)) && !estaBloqueado(claveJugador(m)));
}
function pantallaOficinaVacia() {
  const fila = (ico, clase, txt) => `<li><span class="perfil-ico ${clase}">${ico}</span><span>${txt}</span></li>`;
  const el = montar(`
    <header class="perfil-cab sube">
      <span class="etiqueta">${t('rrhh')} · ${t('ofv.cab')}</span>
      <h1>${t('ofv.tit')}</h1>
    </header>
    <div class="ofv-maia pop">${maia('sospechosa', 'flota', 120)}</div>
    <p class="ofv-texto sube" style="--del:120ms">${t('ofv.texto')}</p>
    <ul class="novedad-lista ofv-lista sube" style="--del:200ms">
      ${fila(ICO_OFICINA, 'd-racha', t('ofv.b1'))}
      ${fila(ICONO.check, 'd-agendas', t('ofv.b2'))}
      ${fila(ICO_CAFE, 'd-sellos', t('ofv.b3'))}
    </ul>
    <div class="espaciador"></div>
    <div class="botones sube" style="--del:300ms">
      <button class="boton boton-primario recomendar">${ICO_COMPARTIR}${t('oficina.recomendar')}</button>
      <p class="guardar-nota">${t('ofv.nota')}</p>
    </div>`, 'oficina-vacia', { pestana: 'oficina' });
  el.querySelector('.recomendar').addEventListener('click', () => abrirRecomendar());
  let vivo = true;
  limpiezas.push(() => { vivo = false; });
  obtenerOficina().then(d => { if (vivo && tieneEquipo(d)) pantallaOficina(); });
}

function pantallaOficina() {
  const yo = perfil();
  const el = montar(`
    <header class="rk-cab">
      <span class="etiqueta rk-etiqueta"><span class="rk-liga of-cab-txt"></span></span>
      <h1 class="of-nivel"></h1>
    </header>
    <div class="of-panel"></div>
    <ol class="rk-lista" aria-label="${t('oficina.pestana')}"></ol>
    <div class="botones of-botones">
      <button class="boton boton-primario of-boton recomendar">${ICO_COMPARTIR}${t('oficina.recomendar')}</button>
      <button class="of-salir salir">${t('oficina.salir')}</button>
    </div>`, 'ranking rk-pestana oficina', { pestana: 'oficina' });
  let vivo = true;
  limpiezas.push(() => { vivo = false; });
  const liga = ligaGuardada();
  const divNombre = liga ? nombreDivisionId(liga.division.id, liga.division.nombre) : nombreDivision(0);

  el.querySelector('.recomendar').addEventListener('click', () => abrirRecomendar());
  el.querySelector('.salir').addEventListener('click', confirmarSalirOficina);
  const pintar = datos => {
    if (!vivo) return;
    const of = datos && datos.oficina;
    if (!tieneEquipo(datos)) { pantallaOficinaVacia(); return; }
    el.querySelector('.of-cab-txt').textContent = t('oficina.cab', { n: tn('oficina.personas', of.miembros.length).toUpperCase() });
    el.querySelector('.of-nivel').textContent = nombreNivelOficina(of.nivel);
    el.querySelector('.of-panel').innerHTML = panelOficinaHTML(of);
    cobrarBonos(of);
    actualizarInsignias();
    miembros = of.miembros;
    pintarMiembros();
  };
  // Tocar a otro empleado: hoja con Denunciar nombre / Bloquear (tu fila no se toca)
  let miembros = [];
  let gerenteId = null;
  const pintarMiembros = () => {
    const d0 = oficinaCache(); gerenteId = d0 && d0.oficina ? d0.oficina.gerente : null;
    const asis = !!(d0 && d0.oficina && d0.oficina.completa != null); // el servidor manda la asistencia de hoy
    const cafeOn = !!(d0 && d0.oficina && Array.isArray(d0.oficina.cafes));
    el.querySelector('.rk-lista').innerHTML = miembros.map((m, k) => {
      const bloq = !m.esVos && estaBloqueado(claveJugador(m));
      const vino = asis && (m.esVos ? presenteHoy() : !!(m.hoy || (m.ficha && m.ficha.hoy)));
      const estado = !asis ? '' : vino ? `<small class="rk-estado ok">${ICONO.check}${t('aof.fichoHoy')}</small>`
        : m.esVos ? '' : `<small class="rk-estado">${t('aof.faltaCorto')}</small>`; // tu fila ya tiene FICHAR
      let accion = '';
      if (!asis) accion = '';
      else if (!vino && m.esVos) accion = `<button class="rk-accion fichar">${t('aof.fichar')}</button>`;
      else if (!vino && !bloq && cafeOn) accion = cafeEnviadoHoy(m.id)
        ? `<span class="rk-accion hecho" title="${t('aof.cafeOk')}" aria-label="${t('aof.cafeOk')}">${ICO_CAFE}${ICONO.check}</span>`
        : `<button class="rk-accion cafe" data-id="${esc(String(m.id))}" aria-label="${esc(t('cafe.mandarA', { n: m.nombre }))}">${ICO_CAFE}</button>`;
      return `<li class="rk-fila of-fila ${m.esVos ? 'vos' : 'tocable'} ${bloq ? 'bloq' : ''} ${vino ? 'vino' : 'falta'}" data-k="${k}" style="--n:${k}"${m.esVos ? '' : ' role="button" tabindex="0"'}>
        ${m.esVos ? '<i class="rk-sombra" aria-hidden="true"></i>' : ''}
        <span class="rk-puesto">${k + 1}</span>
        <span class="rk-av-hoy">${bloq ? avatarHTML('maia', 38, { clase: 'rk-av' }) : avatarHTML(m.esVos ? yo.avatar : m.avatar, 38, { marco: m.esVos ? yo.marco : m.marco, clase: 'rk-av' })}${vino ? `<i class="hoy-ok">${ICONO.check}</i>` : ''}</span>
        <span class="rk-nombre of-nombre"><span class="of-n1"><span class="of-n1-txt">${esc(m.esVos ? nombreMostrado(yo.nombre) : bloq ? t('mod.bloqueadoNombre') : m.nombre)}</span>${m.puesto && m.id !== gerenteId ? `<small class="rk-puesto-rol">${esc(t('rol.' + m.puesto))}</small>` : ''}</span><span class="of-sub">${m.id === gerenteId ? `<small class="rk-gerente">${t('ficha.gerente')}</small>` : ''}${estado}</span></span>
        ${accion}
        <span class="rk-puntos">${fmtNum(m.puntos)}</span>
      </li>`;
    }).join('');
  };
  // Meta, asistencia, bonos y cierre: cada tarjeta abre su explicación (la pantalla queda sin textos largos)
  el.querySelector('.of-panel').addEventListener('click', ev => {
    const b = ev.target.closest('[data-det]');
    const d = oficinaCache();
    if (!b || !d || !d.oficina) return;
    sonar('tap');
    detalleOficina(b.dataset.det, d.oficina);
  });
  // Café y fichar desde la fila (antes que el toque que abre la ficha)
  el.querySelector('.rk-lista').addEventListener('click', async ev => {
    const b = ev.target.closest('.rk-accion');
    if (!b) return;
    ev.stopPropagation();
    if (b.classList.contains('fichar')) { sonar('tap'); const sg = siguientePendiente(mundos()); entrarANivel(sg.mi, sg.ni); return; }
    if (!b.classList.contains('cafe')) return;
    const m = miembros.find(x => String(x.id) === b.dataset.id);
    if (!m) return;
    b.disabled = true;
    const ok = await mandarCafe(m.id);
    if (!ok) { b.disabled = false; sonar('error'); aviso(t('cod.error')); return; }
    sonar('sello'); vibrar('exito');
    aviso(t('cafe.enviadoAviso', { n: m.nombre }));
    pintarMiembros();
  }, true);
  tocarFilas(el.querySelector('.rk-lista'), f => {
    const m = miembros[+f.dataset.k];
    if (!m || m.esVos) return;
    abrirFichaMiembro(m, () => { const d = oficinaCache(); if (d && d.oficina) { miembros = d.oficina.miembros; pintarMiembros(); } });
  });
  pintar(oficinaCache());
  const tour = () => { if (vivo && tieneEquipo(oficinaCache())) return recorridoOficina(el); return Promise.resolve(); };
  tour();
  obtenerOficina().then(datos => { pintar(datos); if (vivo) tour().then(() => { if (vivo) revisarOficina(datos); }); });
}

// ---------- Panel de Mi oficina: meta a lo ancho y tres tarjetas chicas (asistencia, bonos, cierre) ----------
const ICO_BONO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="8" width="17" height="4.5" rx="1"/><path d="M5.5 12.5V20h13v-7.5M12 8v12M12 8S10.5 3.6 8 4.6 9 8 12 8zM12 8s1.5-4.4 4-3.4S15 8 12 8z"/></svg>';
// Bonos de productividad: 5 escalones de la meta semanal. Los 4 primeros dan consumibles; el último es el ascenso.
const BONOS = [{ id: 'taza', pct: 0.2, tipo: 'pista', n: 1 }, { id: 'silla', pct: 0.4, tipo: 'vida', n: 1 }, { id: 'muro', pct: 0.6, tipo: 'pista', n: 1 },
  { id: 'casual', pct: 0.8, tipo: 'pista', n: 2 }, { id: 'ascenso', pct: 1 }];
const premioBono = b => b.tipo ? tn(b.tipo === 'vida' ? 'bono.vidas' : 'bono.pistas', b.n) : t('bono.subir');
function bonosDe(of) {
  if (!of || of.activos < 2 || esUltimoNivel(of.nivel) || !of.meta) return null;
  return { lista: BONOS.map(b => ({ ...b, nombre: t('bono.' + b.id), puntos: Math.round(of.meta * b.pct), ok: of.total >= Math.round(of.meta * b.pct), premio: premioBono(b) })) };
}
// Cobra (una vez por semana y escalón) los bonos alcanzados, si fichaste esta semana. Avisa lo que sumó.
function cobrarBonos(of) {
  const b = bonosDe(of), yo = of && of.miembros && of.miembros.find(m => m.esVos);
  if (!b || !yo || !(yo.puntos > 0)) return;
  const nuevos = b.lista.filter(x => x.ok && x.tipo && cobrarUnaVez(`bono:${of.id}:${of.cierre}:${x.id}`));
  nuevos.forEach(x => sumarConsumible(x.tipo, x.n));
  if (nuevos.length) aviso(t('bono.cobrado', { b: nuevos.map(x => x.nombre).join(' · '), p: nuevos.map(x => x.premio).join(' · ') }));
}
function cierreCorto(ms) {
  const h = Math.max(0, Math.floor(ms / 36e5)), d = Math.floor(h / 24);
  return d ? `${d}<small>${t('ofp.d')}</small> ${h % 24}<small>${t('ofp.h')}</small>` : `${h}<small>${t('ofp.h')}</small>`;
}
function panelOficinaHTML(of) {
  const pct = Math.min(100, Math.round(of.total / Math.max(1, of.meta) * 100));
  const sinMeta = of.activos < 2 || esUltimoNivel(of.nivel);
  const meta = `<button class="of-meta" data-det="meta" aria-label="${esc(t('oficina.meta'))}">
      <span class="of-fila-et"><span class="etiqueta rk-etiqueta">${t('oficina.meta')}</span>${sinMeta ? '' : `<b>${fmtNum(of.total)} / ${fmtNum(of.meta)}</b>`}</span>
      ${sinMeta ? `<small>${t(of.activos < 2 ? 'oficina.metaSola' : 'oficina.metaMax')}</small>` : `<span class="of-barra-meta"><i style="width:${pct}%"></i></span>`}
    </button>`;
  const bonos = bonosDe(of);
  const ganados = bonos ? bonos.lista.filter(x => x.ok).length : 0;
  const caja = (det, clase, ico, et, valor) => `<button class="of-stat ${clase}" data-det="${det}">
      <span class="etiqueta rk-etiqueta">${et}</span><span class="of-stat-v">${ico}<b>${valor}</b></span></button>`;
  const cajas = [
    of.completa != null ? caja('asistencia', 'st-asis', ICONO.asistencia, t('ofp.asistencia'), `${fmtNum(of.completa || 0)}<small>${t(of.completa === 1 ? 'ofp.dia' : 'ofp.dias')}</small>`) : '',
    bonos ? caja('bonos', 'st-bonos', ICO_BONO, t('ofp.bonos'), `${ganados}<small>/${bonos.lista.length}</small>`) : '',
    caja('cierre', 'st-cierre', ICONO.reloj, t('ofp.cierre'), cierreCorto(of.cierre - Date.now()))
  ].filter(Boolean);
  return meta + `<div class="of-stats" style="--n:${cajas.length}">${cajas.join('')}</div>`;
}
function detalleOficina(det, of) {
  let cuerpo = '';
  if (det === 'meta') {
    const sinMeta = of.activos < 2 || esUltimoNivel(of.nivel);
    const pct = Math.min(100, Math.round(of.total / Math.max(1, of.meta) * 100));
    cuerpo = `<p class="etiqueta">${t('oficina.meta')}</p>
      <h2>${sinMeta ? t('ofp.metaTit0') : t('ofp.metaTit', { n: fmtNum(of.meta) })}</h2>
      ${sinMeta ? `<p class="texto">${t(of.activos < 2 ? 'oficina.metaSola' : 'oficina.metaMax')}</p>` : `
      <div class="of-det-meta"><span class="of-barra-meta"><i style="width:${pct}%"></i></span><b>${fmtNum(of.total)} / ${fmtNum(of.meta)}</b></div>
      <p class="texto">${esc(t('oficina.metaSub', { nivel: nombreNivelOficina(of.nivel + 1) }))}</p>
      <p class="texto">${t('ofp.metaComo')}</p>`}`;
  } else if (det === 'asistencia') {
    cuerpo = `<p class="etiqueta">${t('aof.cab')}</p>${resumenAsistenciaHTML(of)}`;
  } else if (det === 'bonos') {
    const b = bonosDe(of);
    if (!b) return;
    cuerpo = `<p class="etiqueta">${t('ofp.bonosCab')}</p><h2>${t('ofp.bonosTit')}</h2>
      <ol class="of-bonos">${b.lista.map(x => `<li class="${x.ok ? 'gano' : ''}"><span class="of-bono-ico">${x.ok ? ICONO.check : ICO_BONO}</span>
        <span class="of-bono-txt">${esc(x.nombre)}<small>${esc(x.premio)}</small></span><b>${fmtNum(x.puntos)}</b></li>`).join('')}</ol>
      <p class="texto">${t('bono.nota')}</p>`;
  } else {
    cuerpo = `<p class="etiqueta">${t('ofp.cierreCab')}</p><h2>${esc(t('oficina.cierre', { t: formatoCierre(of.cierre - Date.now()) }))}</h2>
      <p class="texto">${t('ofp.cierreTxt')}</p>`;
  }
  const md = abrirModal(`<div class="hoja-centro of-det">${cuerpo}<div class="botones"><button class="boton boton-primario ok">${t('entendido')}</button></div></div>`, '', { hoja: true });
  md.capa.querySelector('.ok').addEventListener('click', () => { sonar('tap'); md.cerrar(); });
}

// Recorrido de la oficina (una vez): MAIA señala cada zona con un foco sobre la pantalla real.
const CLAVE_RECORRIDO_OF = 'human.recorrido.oficina.v1';
function recorridoOficina(el) {
  try { if (localStorage.getItem(CLAVE_RECORRIDO_OF)) return Promise.resolve(); } catch (e) { return Promise.resolve(); }
  if (document.querySelector('.capa, .of-tour')) return Promise.resolve();
  const pasos = [
    { sel: '.of-meta', k: 'meta' },
    { sel: '.of-stats', k: 'tarjetas' },
    { sel: '.rk-lista', k: 'personal', alto: 3 },
    { sel: '.of-botones .recomendar', k: 'recomendar' }
  ].filter(p => el.querySelector(p.sel));
  if (!pasos.length) return Promise.resolve();
  try { localStorage.setItem(CLAVE_RECORRIDO_OF, '1'); localStorage.setItem(CLAVE_NOVEDAD_OF, '1'); } catch (e) { /* nada */ }
  return new Promise(resolver => {
    const capa = document.createElement('div');
    capa.className = 'of-tour';
    capa.innerHTML = `<div class="of-tour-foco"></div>
      <div class="of-tour-globo" role="dialog" aria-live="polite">
        <div class="of-tour-maia">${maia('feliz', '', 56)}</div>
        <div class="of-tour-txt"><b></b><p></p></div>
        <div class="of-tour-pie"><span class="of-tour-n"></span><button class="of-tour-saltar">${t('ofp.tourSaltar')}</button><button class="boton boton-primario of-tour-sig"></button></div>
      </div>`;
    document.body.appendChild(capa);
    const foco = capa.querySelector('.of-tour-foco'), globo = capa.querySelector('.of-tour-globo');
    let i = 0;
    const cerrar = () => { capa.classList.remove('visible'); setTimeout(() => capa.remove(), 260); resolver(); };
    const mostrar = () => {
      const p = pasos[i];
      const z = el.querySelector(p.sel);
      if (p.sel === '.rk-lista') z.scrollTop = 0;
      let r = z.getBoundingClientRect();
      if (p.alto) { const filas = z.querySelectorAll('.rk-fila'); const u = filas[Math.min(p.alto, filas.length) - 1]; if (u) r = { left: r.left, top: r.top, width: r.width, height: u.getBoundingClientRect().bottom - r.top + 6 }; }
      const m = 6;
      Object.assign(foco.style, { left: r.left - m + 'px', top: r.top - m + 'px', width: r.width + m * 2 + 'px', height: r.height + m * 2 + 'px' });
      capa.querySelector('.of-tour-txt b').textContent = t('ofp.tour.' + p.k + '.tit');
      capa.querySelector('.of-tour-txt p').textContent = t('ofp.tour.' + p.k + '.txt');
      capa.querySelector('.of-tour-n').textContent = `${i + 1}/${pasos.length}`;
      capa.querySelector('.of-tour-sig').textContent = i === pasos.length - 1 ? t('entendido') : t('ofp.tourSig');
      capa.querySelector('.of-tour-saltar').style.visibility = i === pasos.length - 1 ? 'hidden' : '';
      const alto = window.innerHeight, abajo = r.top + r.height / 2 < alto * 0.5;
      globo.classList.toggle('abajo', abajo);
      globo.style.top = abajo ? Math.min(r.top + r.height + m + 14, alto - 260) + 'px' : '';
      globo.style.bottom = abajo ? '' : Math.max(alto - r.top + m + 14, 20) + 'px';
      globo.classList.remove('entra'); void globo.offsetWidth; globo.classList.add('entra');
    };
    capa.querySelector('.of-tour-sig').addEventListener('click', () => { sonar('tap'); if (++i >= pasos.length) cerrar(); else mostrar(); });
    capa.querySelector('.of-tour-saltar').addEventListener('click', () => { sonar('tap'); cerrar(); });
    // Espera a que la pantalla termine de entrar (su animación mueve todo) antes de medir dónde va el foco
    setTimeout(() => { capa.classList.add('visible'); mostrar(); }, 420);
    const alCambiar = () => { if (capa.isConnected) mostrar(); else window.removeEventListener('resize', alCambiar); };
    window.addEventListener('resize', alCambiar);
  });
}

// Ficha de un compañero de oficina (desde Mi oficina, el Legajo o Asistencia). El gerente (quien creó la oficina)
// puede despedir a los demás.
// Puestos que el gerente puede asignar (lista cerrada: nada de texto libre). Textos en i18n: rol.<id>
function elegirPuesto(id, nombre, actual, alCambiar) {
  const d0 = oficinaCache(), nivelOf = d0 && d0.oficina ? d0.oficina.nivel || 0 : 0;
  const md = abrirModal(`
    <div class="guardar-hoja puestos-hoja">
      <h2>${esc(t('rol.tit', { n: nombre }))}</h2>
      <p>${t('cg.sub')}</p>
      <div class="cargos-grilla">${CARGOS.map(c => {
        const libre = c.nivel <= nivelOf;
        return `<button class="cargo-op ${c.id === actual ? 'sel' : ''} ${libre ? '' : 'bloq'}" data-p="${c.id}" data-nivel="${c.nivel}">
          <span class="cargo-fondo">${fondoSVG(c.fondo)}${libre ? '' : `<span class="cargo-candado">${ICONO.candado}</span>`}</span>
          <b>${esc(t('rol.' + c.id))}</b><small>${libre ? t(c.id === actual ? 'cg.asignado' : 'cg.disponible') : esc(t('cg.piso', { p: nombreNivelOficina(c.nivel) }))}</small></button>`;
      }).join('')}</div>
      ${actual ? `<button class="boton boton-fantasma quitar">${t('rol.quitar')}</button>` : ''}
    </div>`, 'modal-guardar', { hoja: true });
  const elegir = async p => {
    const ok = await asignarPuesto(id, p);
    md.cerrar();
    if (!ok) { sonar('error'); aviso(t('cod.error')); return; }
    sonar('sello'); vibrar('exito');
    if (alCambiar) alCambiar();
    aviso(p ? t('rol.aviso', { n: nombre, p: t('rol.' + p) }) : t('rol.quitado', { n: nombre }));
  };
  md.capa.querySelectorAll('.cargo-op').forEach(b => b.addEventListener('click', () => {
    if (b.classList.contains('bloq')) { reiniciarClase(b, 'sacude'); sonar('selloVacio'); vibrar('error'); aviso(t('cg.bloq', { p: nombreNivelOficina(Number(b.dataset.nivel)) })); return; }
    elegir(b.dataset.p);
  }));
  const q = md.capa.querySelector('.quitar');
  if (q) q.addEventListener('click', () => elegir(null));
}
function abrirFichaMiembro(m, alCambiar) {
  const datos = oficinaCache();
  const of = datos && datos.oficina;
  const yoGerente = !!(of && of.gerente != null && of.miembros.some(x => x.esVos && x.id === of.gerente));
  abrirHojaJugador({ clave: claveJugador(m), nombre: m.nombre, avatar: avatarHTML(m.avatar, 88, { marco: m.marco }),
    denunciable: m.propio !== false, legajo: m.legajo, f: m.ficha || null,
    of: { id: m.id, aporte: m.puntos, puesto: m.puesto || null, cafe: !!(of && Array.isArray(of.cafes)),
      gerente: !!(of && of.gerente != null && m.id === of.gerente), despedible: yoGerente && m.id !== of.gerente } }, alCambiar);
}
function confirmarDespido(id, nombre, alCambiar) {
  const md = abrirModal(`
    <div class="hoja-centro eliminar-hoja">
      <div class="pop">${maia('sospechosa', '', 96)}</div>
      <h2>${esc(t('desp.tit', { n: nombre }))}</h2>
      <p class="texto">${t('desp.txt')}</p>
      <div class="botones">
        <button class="boton boton-peligro si">${t('desp.ok')}</button>
        <button class="boton boton-fantasma no">${t('volver')}</button>
      </div>
    </div>`, 'modal-eliminar');
  md.capa.querySelector('.no').addEventListener('click', md.cerrar);
  md.capa.querySelector('.si').addEventListener('click', async ev => {
    ev.currentTarget.disabled = true;
    const r = await despedirMiembro(id);
    md.cerrar();
    if (!r) { sonar('error'); aviso(t('cod.error')); return; }
    sonar('sello'); vibrar('medio');
    if (alCambiar) alCambiar();
    aviso(t('desp.aviso', { n: nombre }));
  });
}

// Una sola vez: qué hay de nuevo en la oficina (ficha de compañeros, café, asistencia de la oficina)
const CLAVE_NOVEDAD_OF = 'human.novedad.oficina.v1';
function novedadesOficina() {
  const d = oficinaCache();
  if (!d || !d.oficina || d.oficina.completa == null) return Promise.resolve(); // el servidor todavía no manda asistencia
  try { if (localStorage.getItem(CLAVE_NOVEDAD_OF)) return Promise.resolve(); localStorage.setItem(CLAVE_NOVEDAD_OF, '1'); } catch (e) { return Promise.resolve(); }
  return new Promise(resolver => {
    const fila = (ico, clase, txt) => `<li><span class="perfil-ico ${clase}">${ico}</span><span>${txt}</span></li>`;
    const md = abrirModal(`
      <div class="hoja-centro novedad-of">
        <div class="pop">${maia('feliz', 'flota', 96)}</div>
        <p class="etiqueta">${t('novOf.cab')}</p>
        <h2>${t('novOf.tit')}</h2>
        <ul class="novedad-lista">
          ${fila(ICONO.check, 'd-racha', t('novOf.ficha'))}
          ${fila(ICO_CAFE, 'd-sellos', t('novOf.cafe'))}
          ${fila(ICONO.calendario, 'd-agendas', t('novOf.asist'))}
        </ul>
        <button class="boton boton-primario ok">${t('entendido')}</button>
      </div>`);
    md.capa.querySelector('.ok').addEventListener('click', () => { sonar('tap'); md.cerrar(); resolver(); });
  });
}

// Cafés que te mandaron tus compañeros (uno por persona y día; se muestran una vez)
function revisarCafes(datos) {
  const of = datos && datos.oficina;
  const nuevos = cafesNuevos(of);
  if (!nuevos.length || document.querySelector('.capa')) return;
  marcarCafesVistos(nuevos);
  const c0 = nuevos[0];
  const nombres = nuevos.map(c => c.nombre).join(', ');
  const md = abrirModal(`
    <div class="hoja-centro cafe-recibido">
      <div class="cafe-avs pop">${nuevos.slice(0, 3).map(c => avatarHTML(c.avatar, 72, { marco: c.marco })).join('')}<span class="cafe-taza">${ICO_CAFE}</span></div>
      <p class="etiqueta">${t('cafe.cab')}</p>
      <h2>${esc(nuevos.length === 1 ? t('cafe.recibido1', { n: c0.nombre }) : t('cafe.recibidoN', { n: nombres }))}</h2>
      <p class="memo-texto">${t('cafe.maia')}</p>
      <button class="boton boton-primario ok">${t('cafe.gracias')}</button>
    </div>`);
  sonar('sello'); vibrar('exito');
  md.capa.querySelector('.ok').addEventListener('click', () => { sonar('tap'); md.cerrar(); });
}

function confirmarSalirOficina() {
  const m = abrirModal(`
    <div class="hoja-centro eliminar-hoja">
      <div class="pop">${maia('sospechosa', '', 96)}</div>
      <h2>${t('oficina.salirTit')}</h2>
      <p class="texto">${t('oficina.salirTxt')}</p>
      <div class="botones">
        <button class="boton boton-peligro si">${t('oficina.salirOk')}</button>
        <button class="boton boton-fantasma no">${t('volver')}</button>
      </div>
    </div>`, 'modal-eliminar');
  m.capa.querySelector('.no').addEventListener('click', m.cerrar);
  m.capa.querySelector('.si').addEventListener('click', async ev => {
    ev.currentTarget.disabled = true;
    const r = await salirOficina();
    m.cerrar();
    if (!r.ok) { aviso(t('cod.error')); return; }
    pantallaRanking({});
  });
}

// Botones "Mi grupo / Mi oficina" en la pestaña Liga (solo con oficina de 2+ personas)
function ponerSegLiga(el, divNombre, datos) {
  return; // la oficina tiene su propia pestaña
  const slot = el.querySelector('.seg-slot');
  if (!slot || !tieneEquipo(datos)) return;
  slot.innerHTML = segLigaHTML('grupo', divNombre);
  slot.querySelector('.seg-oficina').addEventListener('click', () => { sonar('tap'); pantallaOficina(); });
}

// Línea de la meta después de ganar: "Oficina · +1.240 a la meta  ▬▬▬  73%"
function lineaOficinaTrasGanar(el, delta) {
  const datos = oficinaCache();
  if (!tieneEquipo(datos) || !delta) return;
  const of = datos.oficina;
  const slot = el.querySelector('.rk-cab');
  const pct = Math.min(100, Math.round((of.total + delta) / Math.max(1, of.meta) * 100));
  slot.insertAdjacentHTML('beforeend', `<div class="of-linea sube"><span>${t('oficina.linea', { p: fmtNum(delta) })}</span>${of.activos >= 2 && !esUltimoNivel(of.nivel) ? `<span class="mini"><i style="width:${pct}%"></i></span><b>${pct}%</b>` : ''}</div>`);
  obtenerOficina(); // actualiza la copia local
}

// Avisos de la oficina al entrar a la Liga o al Legajo: alguien se sumó · la oficina ascendió
async function revisarOficina(datos) {
  const of = datos && datos.oficina;
  if (!of) return;
  const nuevos = miembrosNuevos(of);
  if (nuevos.length) aviso(t('oficina.nuevo', { n: nuevos.map(m => m.nombre).join(', ') }));
  if (document.querySelector('.capa')) return;
  // Cierre de semana completo (servidor nuevo): sube o no de piso, podio con el gerente nuevo y premios del equipo
  const cs = of.cierreSemana;
  if (cs && cs.semana && Array.isArray(cs.podio) && cs.podio.length) {
    marcarOficinaVista(cs.semana, true);
    await abrirCierreEquipo(datosCierreServidor(cs));
    return;
  }
  if (of.resultado && of.resultado.tipo === 'ascenso') await modalAscensoOficina(of.resultado);
}

function modalAscensoOficina(res) {
  return new Promise(resolver => {
    const md = abrirModal(`
      <div class="hoja-centro liga-resultado">
        <div class="liga-resultado-arte">${maia('feliz', '', 96)}</div>
        <p class="etiqueta">${t('asc.cab')}</p>
        <div class="nivel-of"><span>${esc(nombreNivelOficina(res.de))}</span><b>${esc(nombreNivelOficina(res.a))}</b></div>
        <p class="memo-texto">${t('asc.texto')}</p>
        <button class="boton boton-primario ok">${t('entendido')}</button>
      </div>`);
    sonar('ascenso'); vibrar('exito');
    marcarOficinaVista(res.semana);
    md.capa.querySelector('.ok').addEventListener('click', () => { md.cerrar(); resolver(); });
  });
}

// Tarjeta "Mi oficina" del Legajo
function tarjetaOficinaHTML(datos) {
  const of = datos && datos.oficina;
  const equipo = tieneEquipo(datos);
  const caras = equipo ? of.miembros.filter(m => !m.esVos).slice(0, 5).map(m => `<button class="of-cara" data-id="${esc(String(m.id))}" aria-label="${esc(m.nombre)}">${avatarHTML(estaBloqueado(claveJugador(m)) ? 'maia' : m.avatar, 40, { marco: m.marco })}</button>`).join('') : '';
  return `<section class="of-tarjeta sube" style="--del:220ms">
      <div class="of-cab"><span>${esc(t('oficina.tarjeta', { nivel: nombreNivelOficina(of ? of.nivel : 0).toUpperCase() }))}</span><b>${tn('oficina.personas', of ? of.miembros.length : 1)}</b></div>
      <div class="of-caras">${caras}<span class="of-vacio">${ICO_MAS}</span></div>
      <button class="boton boton-primario of-boton recomendar">${ICO_COMPARTIR}${t('oficina.recomendar')}</button>
    </section>`;
}
function conectarTarjetaOficina(el) {
  const tj = el.querySelector('.of-tarjeta');
  if (!tj) return;
  tj.querySelector('.recomendar').addEventListener('click', () => abrirRecomendar());
  tj.querySelector('.of-vacio').addEventListener('click', () => abrirRecomendar());
  tj.querySelectorAll('.of-cara').forEach(bt => bt.addEventListener('click', () => {
    const datos = oficinaCache();
    const m = datos && datos.oficina && datos.oficina.miembros.find(x => String(x.id) === bt.dataset.id);
    if (!m) return;
    sonar('tap'); vibrar('tap');
    abrirFichaMiembro(m, () => { tj.outerHTML = tarjetaOficinaHTML(oficinaCache()).replace(' sube"', '"'); conectarTarjetaOficina(el); });
  }));
}

// Hoja "Recomendar personal": enlace propio + compartir
function abrirRecomendar() {
  const codigo = (oficinaCache() && oficinaCache().codigo) || numeroLegajo();
  const url = enlaceReferido(codigo);
  const m = abrirModal(`
    <div class="guardar-hoja">
      <div class="guardar-maia pop">${maia('sospechosa', 'flota', 104)}</div>
      <h2>${t('rec.titulo')}</h2>
      <p>${t('rec.texto')}</p>
      <div class="codigo-caja"><span><small>${t('rec.enlace')}</small>${esc(url.replace('https://', ''))}</span><button class="copiar" aria-label="${t('rec.copiar')}">${ICO_COPIAR}</button></div>
      <button class="boton boton-primario of-boton compartir">${ICO_COMPARTIR}${t('rec.compartir')}</button>
      <button class="boton boton-fantasma ahora-no">${t('guardar.ahoraNo')}</button>
    </div>`, 'modal-guardar', { hoja: true });
  const texto = t('rec.mensaje', { url });
  const copiar = async () => {
    try { await navigator.clipboard.writeText(texto); aviso(t('rec.copiado')); } catch (e) { aviso(url); }
  };
  m.capa.querySelector('.ahora-no').addEventListener('click', m.cerrar);
  m.capa.querySelector('.copiar').addEventListener('click', copiar);
  m.capa.querySelector('.compartir').addEventListener('click', async () => {
    const P = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Share;
    try {
      if (P && P.share) { await P.share({ text: texto, dialogTitle: t('rec.titulo') }); return; }
      if (navigator.share) { await navigator.share({ text: texto }); return; }
    } catch (e) { return; /* canceló */ }
    copiar();
  });
}

function modalBienvenidaOficina(referente) {
  const md = abrirModal(`
    <div class="guardar-hoja">
      <div class="guardar-maia pop">${maia('feliz', 'flota', 104)}</div>
      <h2>${esc(referente ? t('bienv.titulo', { n: referente }) : t('bienv.tituloSin'))}</h2>
      <p>${t('bienv.texto')}</p>
      <button class="boton boton-primario ok">${t('entendido')}</button>
    </div>`, 'modal-guardar', { hoja: true });
  sonar('ascenso'); vibrar('exito');
  md.capa.querySelector('.ok').addEventListener('click', () => {
    md.cerrar();
    if (document.body.dataset.pantalla === 'perfil') pantallaPerfil();
  });
}

// Código de referido pendiente (Install Referrer): se aplica al llegar al mapa después del tutorial
async function aplicarReferidoPendiente() {
  const codigo = referidoPendiente();
  if (!codigo) return false;
  const r = await unirseOficina(codigo);
  if (r.ok || r.error !== 'red') olvidarReferido();
  if (r.ok) { if (!document.querySelector('.capa')) modalBienvenidaOficina(r.referente); return true; }
  if (r.error === 'ya-en-oficina') { if (!document.querySelector('.capa')) modalCambiarOficina(codigo, r.referente); return true; }
  if (r.error !== 'red') aviso(tx('cod.err.' + r.error, t('cod.error')));
  return false;
}
// Ya está en una oficina con gente y abrió el enlace de otra persona: explica y deja pasarse en un paso
function modalCambiarOficina(codigo, referente) {
  const actual = oficinaCache() && oficinaCache().oficina;
  const n = actual ? actual.miembros.length - 1 : 0;
  const m = abrirModal(`
    <div class="guardar-hoja">
      <div class="guardar-maia pop">${maia('sospechosa', 'flota', 104)}</div>
      <h2>${esc(t('cambio.titulo', { n: referente || '' }))}</h2>
      <p>${esc(tn('cambio.texto', n, { n }))}</p>
      <button class="boton boton-primario pasarme">${esc(t('cambio.si', { n: referente || '' }))}</button>
      <button class="boton boton-fantasma quedarme">${t('cambio.no')}</button>
    </div>`, 'modal-guardar', { hoja: true });
  m.capa.querySelector('.quedarme').addEventListener('click', m.cerrar);
  m.capa.querySelector('.pasarme').addEventListener('click', async ev => {
    ev.currentTarget.disabled = true;
    const r = await unirseOficina(codigo, { cambiar: true });
    m.cerrar();
    if (!r.ok) { aviso(tx('cod.err.' + r.error, t('cod.error'))); return; }
    setTimeout(() => modalBienvenidaOficina(r.referente), 250);
  });
}
// Enlace abierto con el juego ya instalado: se aplica ya si está en una pantalla tranquila (sin hoja abierta ni partida)
export function enlaceReferidoAbierto() {
  const p = document.body.dataset.pantalla;
  if (!tutorialVisto() || p === 'juego' || document.querySelector('.capa')) return; // se aplica al volver al mapa
  aplicarReferidoPendiente();
}

// Invitación ocasional de MAIA: "RR.HH. busca personal" (sin oficina con gente, desde la 10.ª agenda ganada,
// cada 14 días como mínimo y hasta 3 veces en total).
const CLAVE_BUSCA = 'human.buscaPersonal.v1';
function tocaBuscaPersonal() {
  if (tieneEquipo(oficinaCache()) || agendasGanadas() < 10) return false;
  let d = {};
  try { d = JSON.parse(localStorage.getItem(CLAVE_BUSCA)) || {}; } catch (e) { /* nada */ }
  return (d.veces || 0) < 3 && Date.now() - (d.ultima || 0) > 14 * 864e5;
}
function invitarBuscaPersonal() {
  try {
    const d = JSON.parse(localStorage.getItem(CLAVE_BUSCA)) || {};
    localStorage.setItem(CLAVE_BUSCA, JSON.stringify({ veces: (d.veces || 0) + 1, ultima: Date.now() }));
  } catch (e) { /* nada */ }
  const m = abrirModal(`
    <div class="guardar-hoja">
      <div class="guardar-maia pop">${maia('sospechosa', 'flota', 112)}</div>
      <h2>${t('busca.titulo')}</h2>
      <p>${t('busca.texto')}</p>
      <button class="boton boton-primario of-boton recomendar">${ICO_COMPARTIR}${t('busca.boton')}</button>
      <button class="boton boton-fantasma ahora-no">${t('guardar.ahoraNo')}</button>
    </div>`, 'modal-guardar', { hoja: true });
  m.capa.querySelector('.ahora-no').addEventListener('click', m.cerrar);
  m.capa.querySelector('.recomendar').addEventListener('click', () => { m.cerrar(); setTimeout(abrirRecomendar, 250); });
}

// Al llegar al mapa: primero un referido pendiente; si no, a lo sumo una invitación (guardar o buscar personal)
function invitacionesDelMapa() {
  setTimeout(async () => {
    if (document.querySelector('.capa')) return;
    if (await aplicarReferidoPendiente()) return;
    if (document.querySelector('.capa')) return;
    if (tocaInvitarAGuardar()) invitarAGuardar();
    else if (tocaBuscaPersonal()) invitarBuscaPersonal();
  }, 900);
}

// ---------- Guardar progreso (cuenta) ----------
// Punto rojo en el engranaje mientras el legajo no está guardado (solo en la app, donde se puede guardar).
const faltaGuardar = () => (disponible('google') || disponible('apple')) && !estadoCuenta().vinculada;
// Invitación de MAIA a guardar: una vez al ganar la 5.ª agenda y, si dijo «Ahora no», otra al completar el mes 1. Nunca más.
const CLAVE_INVITA = 'human.invitaGuardar.v1';
function tocaInvitarAGuardar() {
  if (!faltaGuardar()) return false;
  let veces = 0;
  try { veces = (JSON.parse(localStorage.getItem(CLAVE_INVITA)) || {}).veces || 0; } catch (e) { /* nada */ }
  const g = agendasGanadas();
  return (veces === 0 && g >= 5) || (veces === 1 && g >= 31);
}
function invitarAGuardar() {
  try {
    const v = (JSON.parse(localStorage.getItem(CLAVE_INVITA)) || {}).veces || 0;
    localStorage.setItem(CLAVE_INVITA, JSON.stringify({ veces: v + 1, ultima: Date.now() }));
  } catch (e) { /* nada */ }
  const m = abrirModal(`
    <div class="guardar-hoja invita-guardar">
      <div class="guardar-maia pop">${maia('sospechosa', 'flota', 112)}</div>
      <h2>${t('guardar.invitaTitulo')}</h2>
      <p>${t('guardar.invitaTexto', { n: agendasGanadas() })}</p>
      ${disponible('apple') ? `<button class="boton boton-apple" data-prov="apple">${LOGO_APPLE}${t('guardar.apple')}</button>` : ''}
      ${disponible('google') ? `<button class="boton boton-google" data-prov="google">${LOGO_GOOGLE}${t('guardar.google')}</button>` : ''}
      <button class="boton boton-fantasma ahora-no">${t('guardar.ahoraNo')}</button>
    </div>`, 'modal-guardar', { hoja: true });
  m.capa.querySelector('.ahora-no').addEventListener('click', () => m.cerrar());
  m.capa.querySelectorAll('[data-prov]').forEach(el => el.addEventListener('click', async ev => {
    const b = ev.currentTarget;
    b.disabled = true;
    const r = await iniciarSesion(b.dataset.prov);
    b.disabled = false;
    if (r.ok && r.restaurado) { sonar('ascenso'); vibrar('exito'); m.cerrar(); recargarConAviso('guardar.restaurado'); return; }
    if (r.ok) {
      sonar('ascenso'); vibrar('exito'); m.cerrar(); aviso(t('guardar.ok'));
      document.querySelectorAll('.boton-ajustes .punto-alerta').forEach(p => p.remove());
      return;
    }
    if (r.motivo === 'cancelado') return;
    vibrar('tap');
    aviso(t('guardar.error') + (r.detalle ? ` (${String(r.detalle).slice(0, 80)})` : ''));
  }));
}
// Después de recuperar un legajo se recarga el juego (todo el estado se lee al arrancar) y se avisa al volver.
function recargarConAviso(clave) {
  try { sessionStorage.setItem('humaia.avisoInicio', clave); } catch (e) { /* nada */ }
  setTimeout(() => location.reload(), 300);
}
export function avisoPendienteInicio() {
  let clave = null;
  try { clave = sessionStorage.getItem('humaia.avisoInicio'); sessionStorage.removeItem('humaia.avisoInicio'); } catch (e) { /* nada */ }
  if (clave) setTimeout(() => aviso(t(clave)), 1200);
}
const LOGO_APPLE = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M16.4 12.7c0-2.4 2-3.5 2-3.6-1.1-1.6-2.8-1.8-3.4-1.8-1.4-.1-2.8.9-3.5.9s-1.8-.8-3-.8c-1.5 0-3 .9-3.8 2.3-1.6 2.8-.4 7 1.2 9.3.8 1.1 1.7 2.4 2.9 2.3 1.2 0 1.6-.7 3-.7s1.8.7 3 .7c1.3 0 2.1-1.1 2.8-2.3.9-1.3 1.3-2.6 1.3-2.6s-2.5-1-2.5-3.7zM14.2 5.6c.6-.8 1.1-1.9 1-3-1 0-2.1.7-2.8 1.5-.6.7-1.2 1.8-1 2.9 1.1.1 2.1-.6 2.8-1.4z"/></svg>';
const LOGO_GOOGLE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21.6 12.2c0-.7-.1-1.3-.2-1.9H12v3.7h5.4a4.6 4.6 0 0 1-2 3v2.5h3.2c1.9-1.7 3-4.3 3-7.3z" fill="#4285F4"/><path d="M12 22c2.7 0 5-.9 6.6-2.5l-3.2-2.5c-.9.6-2 1-3.4 1-2.6 0-4.8-1.8-5.6-4.1H3.1v2.6A10 10 0 0 0 12 22z" fill="#34A853"/><path d="M6.4 13.9a6 6 0 0 1 0-3.8V7.5H3.1a10 10 0 0 0 0 9z" fill="#FBBC05"/><path d="M12 6c1.5 0 2.8.5 3.8 1.5l2.8-2.8A10 10 0 0 0 3.1 7.5l3.3 2.6C7.2 7.8 9.4 6 12 6z" fill="#EA4335"/></svg>';
function botonesCuenta(apple, google) {
  return `${muestraApple() ? `<button class="boton boton-apple" data-prov="apple">${LOGO_APPLE}${apple}</button>` : ''}
      ${muestraApple() && !disponible('google') ? '' : `<button class="boton boton-google" data-prov="google">${LOGO_GOOGLE}${google}</button>`}`;
}
// Apple / Google: guarda el legajo de este teléfono en la cuenta o, si la cuenta ya tenía uno, lo recupera.
function conectarBotonesCuenta(m) {
  m.capa.querySelectorAll('[data-prov]').forEach(b => b.addEventListener('click', async () => {
    b.disabled = true;
    const r = await iniciarSesion(b.dataset.prov);
    b.disabled = false;
    if (r.ok && r.restaurado) { sonar('ascenso'); vibrar('exito'); m.cerrar(); recargarConAviso('guardar.restaurado'); return; }
    if (r.ok) { sonar('ascenso'); vibrar('exito'); m.cerrar(); aviso(t('guardar.ok')); document.querySelectorAll('.boton-ajustes .punto-alerta').forEach(p => p.remove()); return; }
    if (r.motivo === 'cancelado') return;
    vibrar('tap');
    aviso(r.motivo === 'no-disponible' ? t('guardar.noDisp') : t('guardar.error') + (r.detalle ? ` (${String(r.detalle).slice(0, 80)})` : ''));
  }));
}

// Guardar progreso. Sin cuenta: guardar con Apple/Google y "¿Ya tenés legajo?" (entrar con la cuenta donde guardaste).
// Con cuenta: estado, cerrar sesión y eliminar cuenta (sin repetir los botones de Apple/Google).
export function abrirGuardar() {
  const c = estadoCuenta();
  const prov = c.proveedor === 'apple' ? 'Apple' : 'Google';
  const m = abrirModal(c.vinculada ? `
    <div class="guardar-hoja">
      <div class="guardar-maia pop">${maia('feliz', 'flota', 112)}</div>
      <h2>${t('ajustes.guardar')}</h2>
      <div class="guardar-estado">${c.proveedor === 'apple' ? LOGO_APPLE : LOGO_GOOGLE}<span>${t('guardar.estado', { prov })}</span><i>${ICONO.check}</i></div>
      <p>${t('guardar.vinculadaSub')}</p>
      <button class="boton boton-fantasma-borde guardar-salir">${t('sesion.cerrar')}</button>
      <button class="guardar-eliminar">${t('guardar.eliminar')}</button>
      <p class="guardar-nota">${t('guardar.nota')}</p>
    </div>` : `
    <div class="guardar-hoja">
      <div class="guardar-maia pop">${maia('sospechosa', 'flota', 112)}</div>
      <h2>${t('ajustes.guardar')}</h2>
      <p>${t('guardar.invita')}</p>
      ${botonesCuenta(t('guardar.conApple'), t('guardar.conGoogle'))}
      <div class="guardar-ya"><span>${t('guardar.yaTengo')}</span><button class="guardar-entrar">${t('guardar.entrar')}</button></div>
    </div>`, 'modal-guardar', { hoja: true });
  conectarBotonesCuenta(m);
  if (demoActivo()) {
    // Demo web: selector arriba para ver la hoja sin cuenta y con cuenta (Google o Apple)
    const sel = document.createElement('div');
    sel.className = 'demo-switch';
    sel.innerHTML = [['', 'Sin cuenta'], ['google', 'Con Google'], ['apple', 'Con Apple']].map(([v, n]) => `<button data-v="${v}" class="${(window.__demoCuenta || '') === v ? 'on' : ''}">${n}</button>`).join('');
    m.capa.querySelector('.guardar-hoja').prepend(sel);
    sel.addEventListener('click', ev => { const b = ev.target.closest('button'); if (!b) return; window.__demoCuenta = b.dataset.v; m.cerrar(); setTimeout(abrirGuardar, 240); });
  }
  const bEntrar = m.capa.querySelector('.guardar-entrar');
  if (bEntrar) bEntrar.addEventListener('click', () => { m.cerrar(); setTimeout(abrirEntrar, 220); });
  const bElim = m.capa.querySelector('.guardar-eliminar');
  if (bElim) bElim.addEventListener('click', () => { m.cerrar(); setTimeout(confirmarEliminar, 220); });
  const bSalir = m.capa.querySelector('.guardar-salir');
  if (bSalir) bSalir.addEventListener('click', () => { m.cerrar(); setTimeout(() => confirmarCerrarSesion(c.proveedor), 220); });
}

// "Ya tengo legajo" desde Ajustes: entrar con la cuenta donde se guardó (reemplaza el progreso de este teléfono).
function abrirEntrar() {
  const m = abrirModal(`
    <div class="guardar-hoja">
      <div class="guardar-maia pop">${maia('feliz', 'flota', 112)}</div>
      <h2>${t('entrar.titulo')}</h2>
      <p>${t('entrar.texto')}</p>
      ${botonesCuenta(t('guardar.apple'), t('guardar.google'))}
      <button class="guardar-volver">${t('entrar.volver')}</button>
    </div>`, 'modal-guardar', { hoja: true });
  conectarBotonesCuenta(m);
  m.capa.querySelector('.guardar-volver').addEventListener('click', () => { m.cerrar(); setTimeout(abrirGuardar, 220); });
}

// Cerrar sesión: el legajo queda en la cuenta; este teléfono arranca de cero (como un jugador nuevo).
function confirmarCerrarSesion(proveedor) {
  const prov = proveedor === 'apple' ? 'Apple' : 'Google';
  const m = abrirModal(`
    <div class="hoja-centro eliminar-hoja">
      <div class="pop">${maia('sospechosa', '', 96)}</div>
      <h2>${t('sesion.titulo')}</h2>
      <p class="texto">${t('sesion.texto', { prov })}</p>
      <div class="botones">
        <button class="boton boton-primario si">${t('sesion.si')}</button>
        <button class="boton boton-fantasma no">${t('eliminar.no')}</button>
      </div>
    </div>`, 'modal-eliminar');
  m.capa.querySelector('.no').addEventListener('click', m.cerrar);
  m.capa.querySelector('.si').addEventListener('click', async ev => {
    ev.currentTarget.disabled = true;
    sonar('tap');
    await desactivarPush(); // este teléfono deja de recibir avisos de la cuenta
    await cerrarSesion(); // sube el progreso a la cuenta y borra lo local
    setTimeout(() => { location.href = location.pathname; }, 250);
  });
}

function confirmarEliminar() {
  const m = abrirModal(`
    <div class="hoja-centro eliminar-hoja">
      <div class="pop">${maia('decepcionada', '', 96)}</div>
      <h2>${t('eliminar.titulo')}</h2>
      <p class="texto">${t('eliminar.texto')}</p>
      <div class="botones">
        <button class="boton boton-peligro si">${t('eliminar.si')}</button>
        <button class="boton boton-fantasma no">${t('eliminar.no')}</button>
      </div>
    </div>`, 'modal-eliminar');
  m.capa.querySelector('.no').addEventListener('click', m.cerrar);
  m.capa.querySelector('.si').addEventListener('click', async ev => {
    ev.currentTarget.disabled = true;
    vibrar('error');
    sonar('error');
    await eliminarCuenta(); // avisa al servidor (si hay red) y borra lo local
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
      const txt = w.querySelector('.legajo-texto');
      if (txt) txt.textContent = i.marcas <= 0 ? '' : formatoCuenta(i.ms);
      w.setAttribute('aria-label', t('legajo.aria', { m: i.marcas, max: MAX_OPORTUNIDADES }));
    });
  };
  pintar(info());
  limpiezas.push(suscribirLegajo(pintar));
  el.querySelectorAll('[data-legajo]').forEach(w => w.addEventListener('click', () => {
    const i = info();
    if (i.marcas <= 0) { aviso(t('legajo.impecable')); return; }
    modalReeducar();
  }));
}
const widgetLegajo = (extra = '') => `<button class="legajo ${extra}" data-legajo><span class="legajo-rotulo">${t('legajo.rotulo')}</span><span class="legajo-puntos"></span><span class="legajo-texto"></span></button>`;

async function verReeducacion() {
  const visto = await mostrarAnuncio({
    titulo: t('reeduc.titulo'),
    subtitulo: t('reeduc.sub'),
    frase: azar(D.frases.pausaPublicitaria),
    recompensa: t('reeduc.recompensa')
  });
  if (!visto) return azar(D.frases.pausaPublicitaria); // cerró el video antes de tiempo: sin recompensa
  reeducar();
  return azar(D.frases.reeducacion);
}

function modalReeducar() {
  const i = info();
  const m = abrirModal(`
    <div class="hoja-centro">
      ${maia('sospechosa', '', 120)}
      <p class="etiqueta">${t('rrhh')}</p>
      <h2>${tn('reeduc.tiene', i.marcas)}</h2>
      <p class="texto">${t('reeduc.texto')}</p>
      <div class="botones">
        <button class="boton boton-primario si">${ICONO.play}${t('reeduc.si')}</button>
        <button class="boton boton-secundario no">${t('reeduc.no')}</button>
      </div>
    </div>`);
  m.capa.querySelector('.si').addEventListener('click', async () => { m.cerrar(); aviso(await verReeducacion()); });
  m.capa.querySelector('.no').addEventListener('click', m.cerrar);
}

function modalLegajoLleno({ alReeducar, alPrescribir, alSalir, textoSalir = t('lleno.volver') } = {}) {
  const m = abrirModal(`
    <div class="hoja-centro">
      ${maia('decepcionada', '', 130)}
      <p class="etiqueta">${t('rrhh')} · ${t('lleno.notif')}</p>
      <h2>${t('lleno.titulo')}</h2>
      <p class="texto">${esc(azar(D.frases.legajoLleno))}</p>
      <p class="cuenta-regresiva">${t('lleno.cuenta', { t: '<b class="cr"></b>' })}</p>
      <div class="botones">
        <button class="boton boton-primario si">${ICONO.play}${t('lleno.reeducar')}</button>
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
  // En la app, el splash nativo ya muestra esta misma cara: sin animación de entrada, para que el cambio no se note
  const splash = window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()
    && window.Capacitor.Plugins && window.Capacitor.Plugins.SplashScreen;
  s.className = 'bienvenida' + (splash ? ' desde-splash' : '');
  s.setAttribute('aria-hidden', 'true');
  s.innerHTML = `<div class="bienvenida-cara">${maiaCara('', 'der')}</div><div class="bienvenida-carga"><i></i><i></i><i></i></div><div class="bienvenida-logo">HUMAIA<small> Inc.</small></div>`;
  document.body.appendChild(s);
  // Cierra el splash nativo recién cuando la bienvenida ya está pintada (dos frames)
  if (splash) requestAnimationFrame(() => requestAnimationFrame(() => {
    try { splash.hide({ fadeOutDuration: 150 }); } catch (e) { /* se cierra solo a los 4 s */ }
    // Al cerrarse el splash, Android reaplica las barras del tema: se vuelve a pedir pantalla completa
    const P = window.Capacitor.Plugins.Pantalla;
    if (P && P.completa) [0, 250, 700, 1500].forEach(ms => setTimeout(() => P.completa().catch(() => {}), ms));
  }));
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
        <p class="inicio-sub">${t('inicio.sub')}</p>
      </div>
    </div>
    <div class="botones sube" style="--del:500ms">
      <button class="boton boton-primario principal">${nuevo ? t('inicio.empezar') : t('inicio.seguir')}</button>
      <button class="boton boton-secundario secundario">${nuevo ? t('inicio.yaTengo') : t('inicio.verMapa')}</button>
    </div>`, 'inicio');
  el.querySelector('.principal').addEventListener('click', () => {
    marcarInicio();
    if (nuevo) pantallaOnboarding();
    else { const s = siguientePendiente(mundos()); entrarANivel(s.mi, s.ni); }
  });
  el.querySelector('.secundario').addEventListener('click', async ev => {
    // "Ya tengo legajo": en la app se recupera con Google (Android) o Apple (iOS); con las dos, se elige en la hoja
    const provs = ['apple', 'google'].filter(disponible);
    if (nuevo && provs.length > 1) { abrirGuardar(); return; }
    if (nuevo && provs.length) {
      const b = ev.currentTarget;
      b.disabled = true;
      const r = await iniciarSesion(provs[0]);
      b.disabled = false;
      if (r.ok && r.restaurado) { vibrar('exito'); recargarConAviso('guardar.restaurado'); return; }
      if (r.ok) { aviso(t('guardar.sinLegajo')); marcarInicio(); pantallaOnboarding(); return; }
      if (r.motivo !== 'cancelado') { vibrar('tap'); aviso(t('guardar.error') + (r.detalle ? ` (${String(r.detalle).slice(0, 80)})` : '')); }
      return;
    }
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
      <button class="boton-icono volver" aria-label="${t('volver')}">${ICONO.atras}</button>
      <div class="progreso" role="progressbar" aria-valuemin="0" aria-valuemax="5"><span></span></div>
    </div>
    <div class="onb-paso"></div>
    <div class="onb-pie"><button class="boton boton-primario seguir"></button></div>`, 'onboarding');
  const barra = el.querySelector('.onb-barra');
  const progEl = el.querySelector('.progreso');
  const prog = progEl.querySelector('span');
  const paso = el.querySelector('.onb-paso');
  const btn = el.querySelector('.seguir');
  const reducido = movimientoReducido();
  let i = 1;
  let celda = '', intentos = 0;
  const CICLO = { '': 'T', T: 'R', R: 'P', P: '' };

  // El botón del pie es uno solo para todos los pasos: cambia texto y estado sin saltar.
  function ponerBoton(txt, activo = true) {
    if (btn.textContent !== txt) btn.textContent = txt;
    btn.disabled = !activo;
    btn.classList.toggle('boton-primario', activo);
    btn.classList.toggle('boton-apagado', !activo);
  }

  function contenido() {
    if (i === 1) return `<div class="onb-centro">${`<div class="pop" style="--del:40ms">${maia('hablando', 'flota', 190)}</div>`}<div class="burbuja burbuja-centro globo" style="--del:140ms">${esc(t('onb.hola', { ia: nombreIA() }))}</div></div>`;
    if (i === 2) return burbujaMaia('hablando', t('onb.2')) + `
        <div class="onb-centro">
          <div class="fila-fichas grande">
            ${['T', 'R', 'P'].map((t, k) => `<span class="pop con-nombre" style="--del:${160 + k * 90}ms">${ficha(t, 84)}<b>${NOMBRE[t]}</b></span>`).join('')}
          </div>
          <div class="tarjeta-gris sube" style="--del:460ms">
            <div class="ciclo">${ficha('vacia', 36)}<i>${ICONO.flecha}</i>${ficha('T', 36)}<i>${ICONO.flecha}</i>${ficha('R', 36)}<i>${ICONO.flecha}</i>${ficha('P', 36)}</div>
            <p>${t('onb.2b')}</p>
          </div>
        </div>`;
    if (i === 3) return burbujaMaia('sospechosa', t('onb.3')) + `
        <div class="onb-centro estirado">
          <div class="ejemplo mal sube" style="--del:140ms">
            <p>${ICONO.cerrar}${t('onb.3mal')}</p>
            <div class="fila-fichas tiembla"><span class="par-malo">${ficha('T', 62)}${ficha('T', 62)}</span>${ficha('R', 62)}</div>
          </div>
          <div class="ejemplo bien sube" style="--del:300ms">
            <p>${ICONO.check}${t('onb.3bien')}</p>
            <div class="fila-fichas">${ficha('T', 62)}${ficha('R', 62)}${ficha('T', 62)}</div>
          </div>
          <p class="nota sube" style="--del:440ms">${t('onb.3nota')}</p>
        </div>`;
    if (i === 4) return burbujaMaia('hablando', t('onb.4')) + `
        <div class="onb-centro">
          <div class="tarjeta-gris fila-cupo sube" style="--del:120ms">
            <span class="cupo-demo pop" style="--del:760ms">2</span>
            ${['R', 'T', 'R', 'P'].map((t, k) => `<span class="pop" style="--del:${240 + k * 100}ms">${ficha(t, 54)}</span>`).join('')}
          </div>
          <p class="nota sube" style="--del:320ms">${t('onb.4nota')}</p>
        </div>`;
    if (i === 5) return burbujaMaia('hablando', t('onb.5')) + `
        <div class="onb-centro">
          <div class="mini-agenda sube" style="--del:100ms">
            <span></span><b>${horaTxt(9)}</b><b>${horaTxt(10)}</b><b>${horaTxt(11)}</b>
            <b>${diaCorto('Lun')}</b>${ficha('P', 72)}${ficha('R', 72)}${ficha('T', 72)}
            <b>${diaCorto('Mar')}</b>${ficha('T', 72)}${ficha('P', 72)}${ficha('R', 72)}
            <b>${diaCorto('Mié')}</b>${ficha('R', 72)}${ficha('T', 72)}
            <button class="celda-prueba brilla-ring" aria-label="${t('onb.5aria')}" data-sin-sonido>${ficha('vacia', 72)}</button>
          </div>
        </div>
        <div class="feedback-caja" aria-live="polite"><div class="feedback neutro">${t('onb.5neutro')}</div></div>`;
    return `
        <div class="onb-centro">
          <div class="pop">${maia('feliz', 'flota', 190)}</div>
          <h2 class="titulo-grande sube" style="--del:120ms">${t('onb.6')}</h2>
          <p class="texto-centro sube" style="--del:200ms">${t('onb.6b')}</p>
          <div class="sellos">${[0, 1, 2].map(k => `<span class="pop" style="--del:${300 + k * 120}ms">${sello(true, 60)}</span>`).join('')}</div>
        </div>`;
  }

  // Paso 5: la casilla de prueba se actualiza en el lugar (sin volver a pintar el paso: nada salta).
  function enlazarPrueba(hoja) {
    const b = hoja.querySelector('.celda-prueba');
    const caja = hoja.querySelector('.feedback-caja');
    const fila = hoja.querySelector('.maia-fila');
    b.addEventListener('click', () => {
      celda = CICLO[celda]; intentos++;
      const ok = celda === 'P', mal = celda === 'T' || celda === 'R';
      b.innerHTML = ficha(celda || 'vacia', 72);
      b.classList.remove('brilla-ring', 'tiembla-a', 'tiembla-b', 'acierta');
      void b.offsetWidth;
      b.classList.add(mal ? (intentos % 2 ? 'tiembla-a' : 'tiembla-b') : ok ? 'acierta' : 'brilla-ring');
      if (celda) { sonar('colocar', celda); vibrar(mal ? 'error' : 'tap'); } else sonar('vaciar');
      if (ok) { setTimeout(() => { sonar('fija'); vibrar('medio'); }, 120); }
      const viejaMaia = fila.querySelector('svg');
      const estado = mal ? 'decepcionada' : ok ? 'feliz' : 'hablando';
      if (fila.dataset.estado !== estado) {
        fila.dataset.estado = estado;
        const tmp = document.createElement('div');
        tmp.innerHTML = maia(estado, 'flota', 100);
        viejaMaia.replaceWith(tmp.firstElementChild);
      }
      const clase = mal ? 'mal' : ok ? 'bien' : 'neutro';
      const texto = mal ? t('onb.5mal') : ok ? t('onb.5bien') : t('onb.5neutro');
      const actual = caja.querySelector('.feedback');
      if (!actual || actual.dataset.clase !== clase) {
        const nuevo = document.createElement('div');
        nuevo.className = 'feedback ' + clase + ' cambia';
        nuevo.dataset.clase = clase;
        nuevo.innerHTML = texto;
        caja.replaceChildren(nuevo);
      } else reiniciarClase(actual, 'cambia');
      ponerBoton(t('continuar'), ok);
      if (ok) reiniciarClase(btn, 'aparece');
    });
  }

  // Tipeo de MAIA: el texto completo ya ocupa su lugar (no hay saltos); se va revelando letra por letra.
  function tipear(globo) {
    if (!globo || reducido) return;
    const texto = globo.textContent;
    const ya = document.createElement('span'), falta = document.createElement('span');
    falta.className = 'tipeo-falta';
    globo.replaceChildren(ya, falta);
    let k = 0;
    const porLetra = Math.max(9, Math.min(22, 900 / texto.length));
    const t0 = performance.now() + (parseFloat(globo.style.getPropertyValue('--del')) || 120) + 90;
    let raf = 0;
    const tic = ahora => {
      if (!globo.isConnected) return;
      const n = Math.max(0, Math.min(texto.length, Math.floor((ahora - t0) / porLetra)));
      if (n !== k) { k = n; ya.textContent = texto.slice(0, k); falta.textContent = texto.slice(k); }
      if (k < texto.length) raf = requestAnimationFrame(tic);
    };
    ya.textContent = ''; falta.textContent = texto;
    raf = requestAnimationFrame(tic);
    const completar = () => { cancelAnimationFrame(raf); k = texto.length; ya.textContent = texto; falta.textContent = ''; };
    globo.addEventListener('pointerdown', completar, { once: true });
    limpiezas.push(() => cancelAnimationFrame(raf));
  }

  let hojaActual = null;
  function pintar(dir = 0) {
    barra.classList.toggle('oculta', i === 1 || i === 6);
    prog.style.transform = `scaleX(${((i - 1) / 5).toFixed(3)})`;
    progEl.setAttribute('aria-valuenow', String(i - 1));
    if (dir > 0 && i > 1 && i < 6) reiniciarClase(progEl, 'avanza');
    const hoja = document.createElement('div');
    hoja.className = 'onb-hoja';
    hoja.innerHTML = contenido();
    hoja.querySelectorAll('.burbuja').forEach(b => b.classList.add('globo'));
    const vieja = hojaActual;
    hojaActual = hoja;
    paso.appendChild(hoja);
    if (vieja) {
      if (reducido || !dir) vieja.remove();
      else {
        vieja.classList.add('saliendo', dir > 0 ? 'sale-izq' : 'sale-der');
        vieja.inert = true;
        hoja.classList.add(dir > 0 ? 'entra-der' : 'entra-izq');
        setTimeout(() => vieja.remove(), 240);
      }
    }
    tipear(hoja.querySelector('.burbuja'));
    if (i === 5) { celda = ''; intentos = 0; enlazarPrueba(hoja); ponerBoton(t('continuar'), false); }
    else ponerBoton(i === 6 ? t('onb.aTrabajar') : t('continuar'));
  }
  btn.addEventListener('click', () => {
    if (btn.disabled) return;
    if (i < 6) { i++; pintar(1); }
    else { marcarTutorial(); const s = siguientePendiente(mundos()); entrarANivel(s.mi, s.ni); }
  });
  el.querySelector('.volver').addEventListener('click', () => { if (i > 1) { i--; pintar(-1); } });
  pintar();
}

// ---------- Reglas (modal) ----------
function abrirReglas() {
  const m = abrirModal(`
    <div class="reglas-hoja">
      <div class="maia-fila">${maia('hablando', '', 72)}<div class="burbuja">${t('reglas.intro')}</div></div>
      <div class="regla-item"><div class="fila-fichas">${ficha('T', 40)}${ficha('R', 40)}${ficha('T', 40)}</div><div><b>${t('reglas.1')}</b><p>${t('reglas.1b')}</p></div></div>
      <div class="regla-item"><div class="col-fichas">${ficha('P', 40)}${ficha('T', 40)}</div><div><b>${t('reglas.2')}</b><p>${t('reglas.2b')}</p></div></div>
      <div class="regla-item"><div class="fila-fichas"><span class="cupo-demo chico">2</span>${ficha('R', 40)}${ficha('P', 40)}${ficha('R', 40)}</div><div><b>${t('reglas.3')}</b><p>${t('reglas.3b')}</p></div></div>
      <button class="boton boton-primario ok">${t('entendido')}</button>
    </div>`);
  m.capa.querySelector('.ok').addEventListener('click', m.cerrar);
}

// ---------- MAPA (un piso por página, deslizando de costado) ----------
// Cada piso es una página del carrusel (scroll-snap horizontal). Solo se pinta el contenido
// de la página visible y sus vecinas, así que agregar pisos no encarece el mapa.
let pisoVisto = null; // piso que estaba mirando el jugador (para volver desde otras pestañas)
let recienAprobada = null; // agenda recién aprobada por primera vez: al volver al mapa se "sella"

// Cafés de tus compañeros: se muestran al entrar al juego (en Agendas), una vez por sesión y sin pisar otro aviso.
let cafesRevisados = false;
function revisarCafesAlEntrar() {
  if (cafesRevisados) return;
  cafesRevisados = true;
  const intentar = (datos, n = 0) => {
    if (document.querySelector('.capa, .bienvenida')) { if (n < 40) setTimeout(() => intentar(datos, n + 1), 500); return; }
    revisarCafes(datos);
  };
  setTimeout(() => intentar(oficinaCache()), 900);
  obtenerOficina().then(d => { if (d && cafesNuevos(d.oficina).length) setTimeout(() => intentar(d), 1400); });
}

export function pantallaMapa(pisoInicial) {
  if (politicaFotoPendiente()) setTimeout(() => { if (!modalesAbiertos.length && politicaFotoPendiente()) abrirPoliticaFoto(); }, 1400);
  // Días de franco: si faltaste y te alcanzan, la racha sigue (se avisa una vez).
  const usados = aplicarFrancos();
  if (usados) setTimeout(() => aviso(tn('franco.usado', usados)), 900);
  // Hitos del contrato (también para quien ya había terminado esos meses antes de esta versión)
  otorgarHitos();
  if (hitoPendiente()) setTimeout(mostrarHitoPendiente, 1200);
  revisarCafesAlEntrar();
  const ms = mundos();
  const sig = siguientePendiente(ms);
  const sellar = recienAprobada;
  recienAprobada = null;
  const F = Object.assign({}, FRASES_MAPA, D.frases.mapa || {});
  const fraseMapa = (col, cols, n) => {
    const lista = col === 0 ? F.lunes : col === cols - 1 ? F.cierre : col >= 5 ? F.finde : F.general;
    return lista[n % lista.length].replace('{dia}', ta('dia.largo')[col]).replace('{n}', n);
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
      const clase = (actual ? 'actual' : est ? 'hecho' : ab ? 'abierto' : 'bloqueado') + (ab && hayPartida(nv.id) ? ' en-curso' : '') + (sella ? ' sellando' : '') + (actual && sellar ? ' llega' : '');
      // El tamaño del tablero es sorpresa: las hechas muestran sus sellos y el resto solo el número.
      const pie = est && !actual ? `<span class="cal-sellos" aria-hidden="true">${Array.from({ length: est }, (_, k) => `<i style="--s:${k}">${ESTRELLA_MINI}</i>`).join('')}</span>` : '';
      const esEval = nv.evento === 'evaluacion';
      const extraEval = esEval ? `<small class="cal-rotulo" aria-hidden="true">${esc(t('eval.cal.rotulo'))}</small>${'<i class="ev-brillo" aria-hidden="true"></i>'}` : '';
      const reloj = nv.plazos && !est ? `<i class="cal-reloj" aria-hidden="true">${ICONO.reloj}</i>` : '';
      return `<button class="cal-dia ${clase}${esEval ? ' evento' : ''}" style="--k:${ni};--d:${Math.floor(ni / cols) + ni % cols};grid-row:${Math.floor(ni / cols) + 2};grid-column:${ni % cols + 1}" data-mundo="${mi}" data-nivel="${ni}" aria-label="${t('mapa.agenda', { n: nv.n })}${est ? t('mapa.sellos', { n: est }) : ''}${ab ? '' : t('mapa.bloqueada')}${clase.includes('en-curso') ? t('mapa.enCurso') : ''}${esEval ? t('eval.mapa') : ''}${nv.plazos ? t('plazo.mapa') : ''}"${esEval ? ` title="${esc(t('eval.nombre'))}"` : ''}><b>${nv.n}</b>${pie}${extraEval}${reloj}</button>`;
    }).join('')
      // Siempre 5 semanas (35 casillas): todos los meses miden lo mismo; las que sobran son huecos que no se tocan
      + Array.from({ length: Math.max(0, Math.ceil(Math.max(35, m.niveles.length) / cols) * cols - m.niveles.length) }, (_, k) => { const ni = m.niveles.length + k; return `<span class="cal-dia vacio" style="grid-row:${Math.floor(ni / cols) + 2};grid-column:${ni % cols + 1}" aria-hidden="true"></span>`; }).join('');
    // Línea de MAIA: la agenda actual si está en este piso; si no, la primera pendiente del piso.
    let linea;
    // Semana de la evaluación (de lunes a domingo, hasta que se aprueba): MAIA avisa con memos del evento.
    const iEval = m.niveles.findIndex(nv => nv.evento === 'evaluacion');
    const enSemanaEval = actualCol >= 0 && iEval >= 0 && actualN - 1 >= iEval - (iEval % cols) && actualN - 1 <= iEval;
    if (enSemanaEval) { const memos = ta('eval.memo'); linea = memos.length ? memos[(actualN - 1 - (iEval - (iEval % cols)) + mi) % memos.length] : fraseMapa(actualCol, cols, actualN); }
    else if (actualCol >= 0) linea = fraseMapa(actualCol, cols, actualN);
    else if (!abierto) linea = azar(F.cerrado || [t('mapa.cerrado')]);
    else if (hechos === m.niveles.length) linea = azar(F.completo || [t('mapa.completo')]);
    else {
      const ni = m.niveles.findIndex(nv => !estrellasDe(nv.id));
      linea = fraseMapa(ni % cols, cols, m.niveles[ni].n);
    }
    const sub = subPiso(m);
    // Evento del mes: ticket dorado con cuenta regresiva mientras la evaluación no esté aprobada.
    let ticket = '', banda = '';
    if (iEval >= 0) {
      const nvE = m.niveles[iEval];
      // El ticket solo se ve durante la semana del evento (desde el lunes 22 hasta aprobarla).
      const lunes = iEval - (iEval % cols);
      const enSemana = sig.mi === mi && sig.ni >= lunes && sig.ni <= iEval;
      if (!estrellasDe(nvE.id) && enSemana) {
        // La banda de la semana, igual que el ticket, solo mientras estás en esa semana y no la aprobaste.
        banda = `<i class="cal-semana" style="grid-row:${Math.floor(iEval / cols) + 2}" aria-hidden="true"></i>`;
        const faltan = Math.max(0, nvE.n - m.niveles[sig.ni].n);
        const cuando = faltan === 0 ? t('eval.cal.hoy') : faltan === 1 ? t('eval.cal.falta1') : t('eval.cal.faltan', { n: faltan });
        const cerrado = !nivelDesbloqueado(ms, mi, iEval);
        // Tocarlo lleva a la agenda pendiente más próxima de la semana (o a la evaluación si ya toca).
        ticket = `<button class="cal-ticket${cerrado && sig.ni === iEval ? ' cerrado' : ''}" data-mundo="${mi}" data-nivel="${sig.ni}" aria-label="${esc(t('eval.nombre') + '. ' + cuando)}"><span class="tk-maia">${maiaMini('sospechosa')}</span><span class="tk-t"><small>${esc(t('eval.tag'))}</small><b>${esc(t('eval.nombre'))}</b><span>${esc(cuando)}</span></span><i class="tk-x2" aria-hidden="true">×2</i><i class="tk-brillo" aria-hidden="true"></i></button>`;
      }
    }
    return `
      <header class="mundo-tarjeta">
        <div>
          <span class="mundo-etiqueta">${etiquetaMes(mi)}</span>
          <b class="${nombrePiso(m).length > 20 ? 'largo' : ''}">${esc(nombrePiso(m))}</b>
          <span class="mundo-sub">${esc(sub)}</span>
        </div>
        <div class="mundo-acciones">
          <span class="mundo-avance">${hechos}/${m.niveles.length}</span>
          ${abierto ? `<button class="boton-memo" data-memo="${mi}" aria-label="${esc(t('mapa.leerMemo', { nombre: nombrePiso(m) }))}">${ICONO.memo}</button>` : `<span class="mundo-candado">${ICONO.candado}</span>`}
        </div>
      </header>
      ${ticket}
      <div class="cal" style="--cols:${cols}">
        ${ta('dia.cal').slice(0, cols).map(d => `<span class="cal-cabeza" style="grid-row:1">${d}</span>`).join('')}
        ${banda}${celdas}
      </div>
      <div class="cal-maia">${maia(abierto ? 'hablando' : 'sospechosa', 'flota', 50)}<p class="burbuja cal-burbuja">${esc(linea)}</p></div>`;
  }

  const n = ms.length;
  const bucle = n > 1;
  // Los puntos son los 12 meses del año que se está mirando (con el año 2, los mismos puntos pasan a ser sus meses).
  const np = Math.min(n, MESES_ANO);
  // Carrusel propio (sin scroll nativo): cada mes es una página absoluta que se mueve con transform.
  // `pos` es continuo y sin tope (gira infinito: después del 12 viene el 1). Arrastre con impulso,
  // y al soltar un resorte crítico-amortiguado (con un pelito de rebote) lo asienta en el mes.
  const el = montar(`
    <header class="mapa-barra">
      <button class="boton-ajustes" aria-label="${t('ajustes.titulo')}">${ICONO.engranaje}${faltaGuardar() ? '<span class="punto-alerta" aria-hidden="true"></span>' : ''}</button>
      ${widgetLegajo()}
    </header>
    <nav class="mapa-nav" aria-label="${t('mapa.pisos')}">
      <button class="boton-icono nav-prev" aria-label="${t('mapa.anterior')}">${ICONO.atras}</button>
      <div class="mapa-puntos" style="--n:${np}">${ms.slice(0, np).map((m, i) => `<button class="mapa-punto" data-ir="${i}"></button>`).join('')}<i class="mapa-gusano" aria-hidden="true"></i></div>
      <button class="boton-icono nav-sig" aria-label="${t('mapa.siguiente')}">${ICONO.atras}</button>
    </nav>
    <div class="mapa-pisos">${ms.map((m, mi) => `<section class="mundo piso-pagina ${mundoDesbloqueado(ms, mi) ? '' : 'cerrado'}" data-i="${mi}" aria-label="${t('mapa.piso1', { n: mi + 1 })}" hidden></section>`).join('')}</div>`, 'mapa', { pestana: 'agendas' });
  enlazarLegajo(el);

  const carril = el.querySelector('.mapa-pisos');
  const paginas = [...carril.children];
  const puntos = [...el.querySelectorAll('.mapa-punto')];
  const gusano = el.querySelector('.mapa-gusano');
  const prev = el.querySelector('.nav-prev'), next = el.querySelector('.nav-sig');
  const reducido = movimientoReducido();
  const mod = k => ((k % n) + n) % n;
  let pos = 0, actual = -1, W = Math.max(1, carril.clientWidth);
  const visibles = new Set();

  function pintarPagina(mi, entrada = false) {
    const pg = paginas[mi];
    if (!pg || pg.dataset.lista) return;
    pg.innerHTML = paginaPiso(ms[mi], mi);
    pg.dataset.lista = '1';
    // Entrada: las casillas aparecen escalonadas (solo la página que se ve al abrir el mapa)
    // (al abrir la app, espera a que se vaya la bienvenida amarilla)
    if (entrada && !reducido) {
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
  }
  // Las casillas del mes que asoma entran en cascada (diagonal, ~24 ms por paso, opacidad + escala)
  function asomar(mi) {
    if (reducido) return;
    const cal = paginas[mi].querySelector('.cal');
    if (!cal || cal.classList.contains('entra')) return;
    cal.classList.remove('asoma');
    void cal.offsetWidth;
    cal.classList.add('asoma');
    clearTimeout(cal._t);
    cal._t = setTimeout(() => cal.classList.remove('asoma'), 700);
  }
  // Coloca las páginas visibles (la actual y las que asoman) según `pos`, con paralaje en la tarjeta y la línea de MAIA.
  function pintar() {
    const base = Math.floor(pos);
    const ahora = new Set();
    for (let k = base - 1; k <= base + 2; k++) {
      const o = k - pos;
      if (Math.abs(o) >= 0.999 || (!bucle && (k < 0 || k >= n))) continue;
      const mi = mod(k);
      if (ahora.has(mi)) continue;
      ahora.add(mi);
      const pg = paginas[mi];
      if (!visibles.has(mi)) { pintarPagina(mi); pg.hidden = false; if (actual >= 0 && Math.abs(o) > 0.02) asomar(mi); }
      pg.style.transform = `translate3d(${(o * W).toFixed(2)}px,0,0)`;
      const a = Math.min(1, Math.abs(o));
      const tarjeta = pg.querySelector('.mundo-tarjeta'), linea = pg.querySelector('.cal-maia');
      if (reducido || a < 0.001) {
        if (tarjeta) { tarjeta.style.transform = ''; tarjeta.style.opacity = ''; }
        if (linea) linea.style.transform = '';
      } else {
        // Profundidad: la tarjeta (capa de adelante) se adelanta al calendario y se achica un poco; la línea de
        // MAIA va a medio camino. Se adelanta (no se atrasa) para que el recorte de la página quede fuera de pantalla.
        if (tarjeta) { tarjeta.style.transform = `translate3d(${(o * W * 0.22).toFixed(1)}px,0,0) scale(${(1 - a * 0.05).toFixed(3)})`; tarjeta.style.opacity = (1 - a * 0.3).toFixed(2); }
        if (linea) linea.style.transform = `translate3d(${(o * W * 0.12).toFixed(1)}px,0,0)`;
      }
    }
    for (const mi of visibles) if (!ahora.has(mi)) { paginas[mi].hidden = true; paginas[mi].style.transform = ''; }
    visibles.clear();
    ahora.forEach(mi => visibles.add(mi));
    // Gusano de los puntos: la cabeza se adelanta y la cola la sigue (solo transform)
    const f = pos - base, i0 = mod(base) % np;
    let cola, cabeza;
    if (!bucle) { cola = cabeza = mod(Math.round(pos)) % np; }
    else if (i0 === np - 1) { // giro 12 → 1 (fin de año): se encoge en el último y crece en el primero
      cola = cabeza = f < 0.5 ? np - 1 : 0;
    } else { cabeza = i0 + Math.min(1, f * 2); cola = i0 + Math.max(0, f * 2 - 1); }
    const ancho = (cabeza - cola) * 22 + 22;
    const giro = bucle && i0 === np - 1 ? Math.abs(f - 0.5) * 2 : 1;
    gusano.style.transform = `translate3d(${(cola * 22).toFixed(2)}px,0,0) scaleX(${(ancho / 22).toFixed(3)})`;
    gusano.style.opacity = (0.25 + 0.75 * giro).toFixed(2);
    marcar(mod(Math.round(pos)));
  }
  function marcar(i) {
    if (i === actual) return;
    const primera = actual < 0;
    actual = i;
    pisoVisto = i;
    // Las vecinas quedan pintadas (ocultas) para que el arrastre no tenga que construir nada
    if (bucle) { pintarPagina(mod(i - 1)); pintarPagina(mod(i + 1)); }
    const ano = Math.floor(i / np) * np;
    puntos.forEach((p, k) => {
      const mi = ano + k;
      p.classList.toggle('activo', mi === i);
      p.setAttribute('aria-current', mi === i ? 'true' : 'false');
      p.hidden = mi >= n;
      if (ms[mi]) p.setAttribute('aria-label', t('mapa.pisoN', { n: mi + 1, nombre: nombrePiso(ms[mi]) }));
    });
    paginas.forEach((p, k) => p.setAttribute('aria-hidden', k === i ? 'false' : 'true'));
    if (!primera) { sonar('pagina'); vibrar('tap'); }
  }

  // ---- Resorte (física simple; ~60 fps, solo transform) ----
  let anim = 0, vel = 0, destino = 0;
  const RIGIDEZ = 420, AMORT = 36; // ζ ≈ 0,88: asienta en ~300 ms con un rebote apenas perceptible
  function parar() { cancelAnimationFrame(anim); anim = 0; }
  function asentar(k, v0 = vel) {
    destino = k;
    parar();
    if (reducido) { pos = destino; vel = 0; pintar(); return; }
    vel = v0;
    let previo = performance.now();
    const paso = ahora => {
      const dt = Math.min(0.032, (ahora - previo) / 1000);
      previo = ahora;
      // dos subpasos para estabilidad con dt grandes
      for (let s = 0; s < 2; s++) {
        const h = dt / 2, acc = -RIGIDEZ * (pos - destino) - AMORT * vel;
        vel += acc * h; pos += vel * h;
      }
      if (Math.abs(pos - destino) < 0.0005 && Math.abs(vel) < 0.01) { pos = destino; vel = 0; anim = 0; normalizar(); pintar(); return; }
      pintar();
      anim = requestAnimationFrame(paso);
    };
    anim = requestAnimationFrame(paso);
  }
  // Mantiene `pos` cerca de 0..n-1 (el giro infinito no acumula números grandes)
  function normalizar() { if (!bucle) return; const m = mod(Math.round(pos)); const d = m - Math.round(pos); pos += d; destino += d; }
  function ir(k) {
    if (!bucle) k = Math.max(0, Math.min(n - 1, k));
    asentar(k, vel);
  }
  const irA = i => { // al punto i por el camino más corto (girando si conviene)
    const base = Math.round(destino);
    let d = mod(i - base);
    if (bucle && d > n / 2) d -= n;
    ir(base + d);
  };

  // ---- Arrastre con impulso ----
  let toque = null, arrastro = false;
  carril.addEventListener('pointerdown', ev => {
    if (ev.button > 0 || !bucle) return;
    toque = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, p0: pos, eje: null, hist: [[performance.now(), ev.clientX]] };
    arrastro = false;
  });
  carril.addEventListener('pointermove', ev => {
    if (!toque || ev.pointerId !== toque.id) return;
    const dx = ev.clientX - toque.x, dy = ev.clientY - toque.y;
    if (!toque.eje) {
      if (Math.abs(dx) < 7 && Math.abs(dy) < 7) return;
      toque.eje = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
      if (toque.eje === 'y') { toque = null; return; }
      parar();
      toque.p0 = pos; toque.x = ev.clientX;
      arrastro = true;
      try { carril.setPointerCapture(ev.pointerId); } catch (e) { /* nada */ }
      carril.classList.add('arrastrando');
    }
    const ddx = ev.clientX - toque.x;
    let p = toque.p0 - ddx / W;
    if (!bucle) { const min = 0, max = n - 1; if (p < min) p = min - (min - p) * 0.35; if (p > max) p = max + (p - max) * 0.35; }
    pos = p;
    const h = toque.hist; h.push([performance.now(), ev.clientX]); if (h.length > 6) h.shift();
    pintar();
  });
  function soltar(ev) {
    if (!toque || ev.pointerId !== toque.id) return;
    const t0 = toque;
    toque = null;
    carril.classList.remove('arrastrando');
    if (!arrastro) return;
    const h = t0.hist, a = h[0], b = h[h.length - 1];
    const dt = Math.max(16, b[0] - a[0]);
    const v = performance.now() - b[0] > 90 ? 0 : -(b[1] - a[1]) / dt * 1000 / W; // páginas por segundo
    const base = Math.round(t0.p0);
    let k = base;
    const recorrido = pos - base;
    if (Math.abs(v) > 0.45) k = base + Math.sign(v);
    else if (Math.abs(recorrido) > 0.22) k = base + Math.sign(recorrido);
    asentar(k, Math.max(-6, Math.min(6, v)));
  }
  carril.addEventListener('pointerup', soltar);
  carril.addEventListener('pointercancel', soltar);
  // Un arrastre no es un toque: que no abra la agenda que quedó abajo del dedo
  carril.addEventListener('click', ev => { if (arrastro) { ev.stopPropagation(); ev.preventDefault(); arrastro = false; } }, true);

  const inicial = Number.isInteger(pisoInicial) ? pisoInicial : sig.mi;
  pos = destino = inicial;
  pintarPagina(inicial, true);
  pintar();
  {
    const pg = paginas[inicial], obj = pg.querySelector('.cal-dia.actual');
    if (obj && obj.offsetTop > pg.clientHeight * 0.6) pg.scrollTop = obj.offsetTop - pg.clientHeight * 0.45;
  }
  prev.disabled = next.disabled = !bucle;

  const empujar = (b, d) => { reiniciarClase(b, d < 0 ? 'empuja-izq' : 'empuja-der'); ir(Math.round(destino) + d); };
  prev.addEventListener('click', () => empujar(prev, -1));
  next.addEventListener('click', () => empujar(next, 1));
  puntos.forEach(p => p.addEventListener('click', () => irA(Math.floor(actual / np) * np + +p.dataset.ir)));
  const teclas = ev => {
    if (document.querySelector('.capa')) return;
    if (ev.key === 'ArrowLeft') ir(Math.round(destino) - 1);
    else if (ev.key === 'ArrowRight') ir(Math.round(destino) + 1);
  };
  document.addEventListener('keydown', teclas);
  limpiezas.push(() => { parar(); document.removeEventListener('keydown', teclas); });

  el.querySelector('.boton-ajustes').addEventListener('click', abrirAjustes);
  invitacionesDelMapa();
  carril.addEventListener('click', ev => {
    const nodo = ev.target.closest('.cal-dia, .cal-ticket');
    if (nodo) {
      if (nodo.classList.contains('vacio')) return;
      if (nodo.classList.contains('bloqueado') || nodo.classList.contains('cerrado')) { reiniciarClase(nodo, 'niega'); sonar('vaciar'); vibrar('error'); return; }
      sonar('tap');
      vibrar('tap');
      entrarANivel(+nodo.dataset.mundo, +nodo.dataset.nivel);
      return;
    }
    const memo = ev.target.closest('[data-memo]');
    if (memo) mostrarMemo(ms[+memo.dataset.memo]);
  });
  // Si cambia el ancho (rotación), quedarse en el mismo mes.
  const ro = new ResizeObserver(() => { W = Math.max(1, carril.clientWidth); pintar(); });
  ro.observe(carril);
  limpiezas.push(() => ro.disconnect());
}

// ---------- HITOS DEL CONTRATO ----------
// Período de prueba (mes 3 completo): título «Personal contratado», 1 día de franco y 1 pista.
// Contrato efectivo (mes 12 completo): licencia anual (7 días de franco), aguinaldo (3 pistas) y título «Personal efectivo».
const HITOS = {
  prueba: { mes: 3, francos: 1, pistas: 1 },
  efectivo: { mes: 12, francos: 7, pistas: 3 }
};
function otorgarHitos() {
  const ms = mundos();
  for (const [id, h] of Object.entries(HITOS)) {
    const m = ms[h.mes - 1];
    if (m && mundoCompleto(m) && ganarHito(id)) { sumarFrancos(h.francos); sumarConsumible('pista', h.pistas); }
  }
}
function mostrarHitoPendiente() {
  const id = hitoPendiente();
  if (!id || modalesAbiertos.length || document.querySelector('.capa, .of-tour') || !document.querySelector('.mapa')) { if (id) setTimeout(mostrarHitoPendiente, 1500); return; }
  const h = HITOS[id];
  const pz = (ico, nombre, tipo, k) => `<div class="pz pop" style="--del:${450 + k * 90}ms"><span class="pz-fig"><span class="pz-ico">${ico}</span></span><b>${esc(nombre)}</b><small>${esc(tipo)}</small></div>`;
  const premios = id === 'prueba'
    ? pz(ICONO.memo, '«' + t('titulo.h.prueba') + '»', t('pz.tipo.titulo'), 0) + pz(ICONO.calendario, tn('hito.francos', h.francos), t('hito.beneficio'), 1) + pz(ICONO.pista, tn('hito.pistas', h.pistas), t('hito.premio'), 2)
    : pz(ICONO.calendario, t('hito.licencia'), tn('hito.francos', h.francos), 0) + pz(ICONO.pista, t('hito.aguinaldo'), tn('hito.pistas', h.pistas), 1) + pz(ICONO.memo, '«' + t('titulo.h.efectivo') + '»', t('pz.tipo.titulo'), 2);
  const md = abrirModal(`
    <div class="hoja-centro liga-resultado pz-logro">
      <div class="liga-resultado-arte">${maia('feliz', id === 'efectivo' ? 'flota' : '', id === 'efectivo' ? 110 : 96)}</div>
      ${id === 'efectivo' ? `<span class="eval-tag">${esc(t('hito.efectivo.tag'))}</span>` : `<p class="etiqueta">${esc(t('hito.prueba.rot'))}</p>`}
      <h2 class="liga-resultado-titulo">${esc(t('hito.' + id + '.tit'))}</h2>
      <p class="texto">${esc(t('hito.' + id + '.txt'))}</p>
      <p class="etiqueta pz-cab">${esc(id === 'efectivo' ? t('hito.beneficios') : t('pz.desbloqueaste'))}</p>
      <div class="pz-grilla">${premios}</div>
      <button class="boton boton-primario ok">${esc(t(id === 'efectivo' ? 'hito.firmarContrato' : 'hito.firmar'))}</button>
    </div>`);
  hitoVisto(id);
  sonar('ascenso'); vibrar('exito');
  md.capa.querySelector('.ok').addEventListener('click', () => { md.cerrar(); if (hitoPendiente()) setTimeout(mostrarHitoPendiente, 500); });
}

function mostrarMemo(m, alCerrar) {
  marcarMemo(m.id);
  const md = abrirModal(`
    <div class="hoja-centro">
      ${maia('hablando', '', 110)}
      <p class="etiqueta">${t('memo.rot')} · ${esc(nombrePiso(m).toUpperCase())}</p>
      <p class="memo-texto">${esc(D.frases.memoMundo[String(m.id)] || subPiso(m))}</p>
      <p class="memo-firma">${esc(t('memo.firma', { ia: nombreIA() }))}</p>
      <button class="boton boton-primario ok">${t('memo.firmar')}</button>
    </div>`);
  md.capa.querySelector('.ok').addEventListener('click', () => { md.cerrar(); if (alCerrar) alCerrar(); });
}

// Prueba web terminada (solo en el navegador, ver prueba-web.js): MAIA pide bajar la app.
// Las insignias oficiales de las tiendas, iguales a las de la landing (que sirve las de Google en /img/tiendas/). Sin modificar ni animar.
function modalPruebaTerminada() {
  const loc = { es: 'es-mx', en: 'en-us', pt: 'pt-br', fr: 'fr-fr', de: 'de-de', it: 'it-it', ja: 'ja-jp', ko: 'ko-kr' };
  const l = loc[lang] ? lang : 'en';
  const insignia = { ios: 'https://toolbox.marketingtools.apple.com/api/v2/badges/download-on-the-app-store/black/' + loc[l], android: `/img/tiendas/google-play-${l}.svg` };
  const tienda = (id) => {
    const d = TIENDAS[id];
    const nombre = id === 'ios' ? 'App Store' : 'Google Play';
    if (!d.publicada || !d.url) return `<button class="boton boton-tienda" disabled><span>${esc(t('prueba.pronto', { tienda: nombre }))}</span></button>`;
    return `<a class="insignia-tienda" href="${esc(d.url)}" target="_blank" rel="noopener"><img src="${insignia[id]}" alt="${nombre}"></a>`;
  };
  const m = abrirModal(`
    <div class="hoja-centro prueba-hoja">
      ${maia('hablando', 'flota', 120)}
      <p class="etiqueta">${t('rrhh')} · ${t('lleno.notif')}</p>
      <h2>${esc(t('prueba.titulo'))}</h2>
      <p class="texto">${esc(t('prueba.texto', { n: LIMITE_AGENDAS }))}</p>
      <div class="botones">
        <div class="tiendas">${ordenTiendas().map(tienda).join('')}</div>
        <button class="boton boton-fantasma no">${t('lleno.volver')}</button>
      </div>
    </div>`, 'modal-prueba');
  m.capa.querySelector('.no').addEventListener('click', m.cerrar);
  return m;
}

export function entrarANivel(mi, ni) {
  const m = mundos()[mi];
  if (pruebaTerminada(agendasGanadas())) { modalPruebaTerminada(); return; }
  if (legajoLleno()) {
    modalLegajoLleno({
      alReeducar: (frase) => { aviso(frase); entrarANivel(mi, ni); },
      alPrescribir: () => entrarANivel(mi, ni),
      textoSalir: t('lleno.esperar')
    });
    return;
  }
  // Primera agenda con plazo (año 2): antes, la Política de entregas (una sola vez).
  if (m.niveles[ni].plazos && !plazosVistos()) { pantallaPolitica(() => { marcarPlazosVistos(); entrarANivel(mi, ni); }); return; }
  pantallaJuego(mi, ni);
  if (!memoVisto(m.id)) setTimeout(() => mostrarMemo(m), 300);
}

// ---------- POLÍTICA DE ENTREGAS (días con plazo, año 2) ----------
// Mismo formato que el tutorial: MAIA arriba, una tarjeta de ejemplo y un solo botón abajo. Tres pasos.
function pantallaPolitica(alTerminar) {
  const el = montar(`
    <div class="onb-barra">
      <button class="boton-icono volver" aria-label="${t('volver')}">${ICONO.atras}</button>
      <div class="progreso" role="progressbar" aria-valuemin="0" aria-valuemax="3"><span></span></div>
    </div>
    <div class="onb-paso"></div>
    <div class="onb-pie"><button class="boton boton-primario seguir"></button></div>`, 'onboarding');
  const prog = el.querySelector('.progreso span'), paso = el.querySelector('.onb-paso'), btn = el.querySelector('.seguir');
  const reducido = movimientoReducido();
  let i = 1, hojaActual = null;
  const dia = diaCorto('Lun');
  const cab = (pct, marca = '', gris = false) => `<span class="pol-cab"><b class="${gris ? '' : 'con'}">${esc(dia)}</b><span class="cupo-demo pol-cupo${pct != null ? ' plazo' : ''}" style="--p:${pct ?? 100}">2${marca}</span></span>`;
  const reloj = `<span class="cupo-marca reloj">${ICONO.reloj}</span>`, candado = `<span class="cupo-marca candado">${ICONO.candado}</span>`;
  const vacia = k => `<span class="pop" style="--del:${240 + k * 90}ms">${ficha('vacia', 54, 'pol-libre')}</span>`;
  const f = (v, k, extra = '') => `<span class="pop ${extra}" style="--del:${240 + k * 90}ms">${ficha(v, 54)}</span>`;
  function contenido() {
    if (i === 1) return burbujaMaia('hablando', t('pol.1')) + `
      <div class="onb-centro">
        <div class="tarjeta-gris fila-cupo sube" style="--del:120ms">${cab(70, reloj)}${f('R', 0)}${vacia(1)}${vacia(2)}${vacia(3)}</div>
        <p class="nota sube" style="--del:320ms">${esc(t('pol.1nota'))}</p>
      </div>`;
    if (i === 2) return burbujaMaia('hablando', t('pol.2')) + `
      <div class="onb-centro estirado">
        <div class="ejemplo bien sube" style="--del:140ms">
          <p>${ICONO.check}${esc(t('pol.2bien'))}</p>
          <div class="fila-fichas pol-fila">${cab(null, candado, true)}${f('R', 0)}${f('T', 1)}${f('R', 2)}${f('P', 3)}</div>
        </div>
      </div>`;
    return burbujaMaia('sospechosa', t('pol.3')) + `
      <div class="onb-centro estirado">
        <div class="ejemplo mal sube" style="--del:140ms">
          <p>${ICONO.cerrar}${esc(t('pol.3mal'))}</p>
          <div class="fila-fichas pol-fila">${cab(0, reloj)}${f('R', 0)}${f('T', 1, 'pol-cae')}${f('R', 2, 'pol-cae')}${vacia(3)}</div>
        </div>
        <p class="nota sube" style="--del:320ms">${esc(t('pol.3nota'))}</p>
      </div>`;
  }
  function pintar(dir = 0) {
    prog.style.transform = `scaleX(${(i / 3).toFixed(3)})`;
    const hoja = document.createElement('div');
    hoja.className = 'onb-hoja';
    hoja.innerHTML = contenido();
    hoja.querySelectorAll('.burbuja').forEach(b => b.classList.add('globo'));
    const vieja = hojaActual;
    hojaActual = hoja;
    paso.appendChild(hoja);
    if (vieja) {
      if (reducido || !dir) vieja.remove();
      else {
        vieja.classList.add('saliendo', dir > 0 ? 'sale-izq' : 'sale-der');
        vieja.inert = true;
        hoja.classList.add(dir > 0 ? 'entra-der' : 'entra-izq');
        setTimeout(() => vieja.remove(), 240);
      }
    }
    btn.textContent = i === 3 ? t('pol.empezar') : t('continuar');
  }
  btn.addEventListener('click', () => { sonar('tap'); if (i < 3) { i++; pintar(1); } else alTerminar(); });
  el.querySelector('.volver').addEventListener('click', () => { if (i > 1) { i--; pintar(-1); } else pantallaMapa(); });
  pintar();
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
      <button class="boton-icono salir" aria-label="${t('juego.salir')}">${ICONO.cerrar}</button>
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
        <button class="chip">${t('juego.chip1')}</button>
        <button class="chip"><span class="chip-punto"></span>${t('juego.chip2')}</button>
      </div>
      <div class="pista-texto" role="status" aria-live="polite" hidden>
        <span class="pista-ico">${ICONO.pista}</span>
        <div><b class="pista-titulo"></b><p class="pista-porque"></p></div>
        <button class="boton-icono pista-cerrar" aria-label="${t('juego.cerrarPista')}">${ICONO.cerrar}</button>
      </div>
    </div>
    <nav class="juego-botones">
      <button class="boton boton-secundario reiniciar">${ICONO.reiniciar}<span>${t('juego.reiniciar')}</span></button>
      <button class="boton boton-secundario pista">${ICONO.pista}<span>${t('juego.pista')}</span><span class="insignia-video">${ICONO.play}</span></button>
      <button class="boton boton-secundario vida" aria-label="${t('juego.vidaAria')}">${ICONO.legajoMenos}<span>${t('juego.menosMarca')}</span><span class="insignia-video">${ICONO.play}</span></button>
    </nav>`, 'juego');
  enlazarLegajo(el);
  // Web (prueba): sin PISTA ni −1 MARCA, que en la app se pagan con un anuncio.
  if (esPruebaWeb()) el.querySelectorAll('.juego-botones .pista, .juego-botones .vida').forEach(b => { b.hidden = true; b.style.display = 'none'; });

  const caja = el.querySelector('.tablero-caja');
  const zona = el.querySelector('.tablero-zona');
  const maiaEl = el.querySelector('.maia-grande');
  const burbuja = el.querySelector('.juego-maia .burbuja');
  const barra = el.querySelector('.progreso span');
  const pistaEl = el.querySelector('.pista-texto');
  const chips = el.querySelector('.reglas-chips');
  let tab = null, estadoMaia = '', timerDecir = null, pistaPaso = null, ayuda = null, timerError = null;
  // Días con plazo de entrega (año 2). El reloj arranca con el primer toque y se pausa con anuncios o en segundo plano.
  // Si se vence: las fichas puestas a mano en esa línea se desarman, no suma marcas y el reloj vuelve a correr.
  let plazos = [], relojVivo = false, ultimoTic = 0, nVencidos = 0;
  const lineaTxt = pz => pz.eje === 'f' ? { dia: ayuda.dia(pz.i) } : { hora: ayuda.hora(pz.i) };
  const casillasDe = pz => Array.from({ length: p.n }, (_, k) => (pz.eje === 'f' ? [pz.i, k] : [k, pz.i]));
  function pintarPlazos() { plazos.forEach(pz => tab.plazo(pz.eje, pz.i, pz.estado, 100 * pz.resta / pz.total)); }
  function arrancarReloj() { if (plazos.length && !relojVivo) { relojVivo = true; ultimoTic = Date.now(); } }
  function revisarPlazos() {
    for (const pz of plazos) {
      if (pz.estado !== 'activo' || !casillasDe(pz).every(([r, c]) => esFija(p, r, c))) continue;
      pz.estado = 'entregado';
      tab.plazo(pz.eje, pz.i, 'entregado');
      tab.sellar(pz.eje, pz.i, t('plazo.sello'));
      if (!completa(p)) decir(pz.limpio ? t('plazo.ok.' + pz.eje, lineaTxt(pz)) : t('plazo.tarde'), 'feliz', 'sospechosa');
    }
  }
  function vencer(pz) {
    pz.limpio = false;
    pz.resta = pz.total;
    pz.aviso = false;
    const lista = casillasDe(pz).filter(([r, c]) => p.celdas[r][c].estado === 'fija' || p.celdas[r][c].estado === 'pendiente');
    lista.forEach(([r, c]) => { const k = clave(r, c); clearTimeout(timers.get(k)); timers.delete(k); tab.apagar(r, c); p.celdas[r][c] = { v: '', estado: 'vacia' }; });
    if (pistaPaso && lista.some(([r, c]) => r === pistaPaso.r && c === pistaPaso.c)) soltarPista();
    const ms = tab.desarmar(lista);
    setTimeout(() => { if (!el.isConnected) return; lista.forEach(([r, c]) => tab.actualizarCelda(r, c)); tab.actualizarCupos(); actualizarProgreso(); }, ms);
    const frases = ta('plazo.vence.' + pz.eje);
    decir(rellenarTxt(frases.length ? frases[nVencidos++ % frases.length] : '', lineaTxt(pz)), 'decepcionada', 'sospechosa');
    tab.maiaReacciona('decepcionada', 1600);
    sonar('vaciar');
    vibrar('medio');
    guardar();
  }
  const relojId = setInterval(() => {
    const ahora = Date.now(), dt = ahora - ultimoTic;
    ultimoTic = ahora;
    if (!relojVivo || bloqueado || completa(p) || document.visibilityState === 'hidden' || document.querySelector('.capa')) return;
    for (const pz of plazos) {
      if (pz.estado !== 'activo') continue;
      pz.resta -= dt;
      if (!pz.aviso && pz.resta < pz.total / 2) { pz.aviso = true; decir(t('plazo.mitad.' + pz.eje, { ...lineaTxt(pz), t: mmss(Math.ceil(pz.resta / 1000)) }), 'sospechosa'); }
      if (pz.resta <= 0) vencer(pz);
      tab.plazo(pz.eje, pz.i, pz.estado, 100 * pz.resta / pz.total);
    }
  }, 200);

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
    b.querySelector('span:not(.insignia-video)').textContent = pistaPaso ? t('juego.respuesta') : t('juego.pista');
    pintarGratis();
  }
  // Pistas y «borrar marca» gratis (premios): la insignia muestra cuántas quedan en vez del video
  function pintarGratis() {
    const c = consumibles();
    [['.juego-botones .pista', c.pistas], ['.juego-botones .vida', c.vidas]].forEach(([s, n]) => {
      const i = el.querySelector(s + ' .insignia-video');
      if (!i) return;
      i.classList.toggle('gratis', n > 0);
      i.innerHTML = n > 0 ? `<b>${n}</b>` : ICONO.play;
    });
  }
  function soltarPista() { pistaPaso = null; if (tab) tab.limpiarZona(); pintarBotonPista(); }
  function mostrarDonde() { mostrarCard(pistaPaso.donde, t('juego.siNoLoVes')); }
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

  function armar(retomar = false) {
    limpiarTimers();
    p = crearPartida(m, nivel);
    bloqueado = false;
    inicio = Date.now();
    const previo = retomar ? restaurarPartida(nivel.id, p) : null;
    if (previo !== null) inicio -= previo;
    else borrarPartida(nivel.id);
    ocultarPista();
    clearTimeout(timerError);
    pistaPaso = null;
    ayuda = crearAyuda(nivel, etiquetas(m, nivel).dias, etiquetas(m, nivel).horas);
    tab = crearTablero(caja, p, m, toque);
    pintarBotonPista();
    tab.ajustar();
    actualizarProgreso();
    if (previo !== null) tab.actualizarTodo();
    plazos = (nivel.plazos || []).map(x => ({ eje: x.eje, i: x.i, total: x.s * 1000, resta: x.s * 1000, estado: 'activo', limpio: true, aviso: false }));
    relojVivo = false;
    pintarPlazos();
    revisarPlazos(); // una línea ya completa al retomar cuenta como entregada
    if (plazos.length === 1) decir(t('plazo.inicio.' + plazos[0].eje, lineaTxt(plazos[0])), 'hablando', 'sospechosa', 4500);
    else if (plazos.length) decir(t('plazo.inicio2', { n: plazos.length }), 'hablando', 'sospechosa', 4500);
    else decir(azar(D.frases.inicioNivel), 'hablando', 'sospechosa', 3500);
  }

  // Partida sin terminar: se guarda en cada jugada y al salir o ir a segundo plano (solo local).
  let guardando = true;
  function guardar() {
    if (!guardando || bloqueado || p.terminada || completa(p)) return;
    guardarPartida(nivel.id, p, Date.now() - inicio);
  }
  const alOcultar = () => { if (document.visibilityState === 'hidden') guardar(); };
  document.addEventListener('visibilitychange', alOcultar);
  window.addEventListener('pagehide', guardar);

  function toque(r, c) {
    if (bloqueado) return;
    arrancarReloj();
    tab.mirar(r, c);
    const v = ciclar(p, r, c);
    if (v === null) { tab.efecto(r, c, 'toc', 320); sonar('vaciar'); return; }
    tab.actualizarCelda(r, c);
    tab.actualizarCupos();
    guardar();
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
      guardar();
      if (completa(p)) { ganar(); return; }
      revisarPlazos();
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
      borrarPartida(nivel.id); // suspensión: la agenda no se retoma
      limpiarTimers();
      setTimeout(suspension, 850);
    } else {
      guardar();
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
    const visto = gastarConsumible('pista') || await mostrarAnuncio({ titulo: t('pista.video'), subtitulo: azar(D.frases.pista), frase: azar(D.frases.pausaPublicitaria), recompensa: pistaPaso ? t('pista.recRespuesta') : t('pista.rec1') });
    pintarGratis();
    bloqueado = false;
    clearTimeout(timerError);
    if (!visto) { reanudar(); return; } // cerró el video antes de tiempo: sin pista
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
    guardar();
    tab.actualizarCelda(paso.r, paso.c);
    tab.actualizarCupos();
    tab.efecto(paso.r, paso.c, 'pone', 340);
    tab.efecto(paso.r, paso.c, 'brilla', 900);
    sonar('fija');
    vibrar('tap');
    tab.mirar(paso.r, paso.c);
    tab.maiaReacciona('hablando', 2200);
    actualizarProgreso();
    arrancarReloj();
    revisarPlazos();
    mostrarCard(t('pista.va', { dia: diaCorto(dias[paso.r]) + (paso.r >= 7 ? ' 2' : ''), hora: horaTxt(horas[paso.c]), act: NOMBRE[paso.v] }), paso.porque);
    decir(azar(D.frases.pista), 'hablando', 'sospechosa');
    if (completa(p)) ganar();
  }

  // −1 MARCA: video con recompensa que borra una marca del legajo. Sin marcas, deshabilitado.
  const botonVida = el.querySelector('.vida');
  const pintarVida = (i) => {
    const limpio = i.marcas <= 0;
    botonVida.disabled = limpio;
    botonVida.setAttribute('aria-label', limpio ? t('juego.sinMarcas') : t('juego.vidaAria'));
  };
  pintarVida(info());
  pintarGratis();
  limpiezas.push(suscribirLegajo(pintarVida));
  async function masVida() {
    if (bloqueado || info().marcas <= 0) return;
    bloqueado = true;
    const reanudar = pausarPendientes();
    const visto = gastarConsumible('vida') || await mostrarAnuncio({
      titulo: t('vida.titulo'),
      subtitulo: t('vida.sub'),
      frase: azar(D.frases.pausaPublicitaria),
      recompensa: t('vida.rec')
    });
    pintarGratis();
    bloqueado = false;
    if (!visto) { reanudar(); return; } // cerró el video antes de tiempo: sin recompensa
    borrarMarca();
    reanudar();
    decir(azar(D.frases.marcaBorrada || D.frases.vidaExtra || D.frases.reeducacion), 'feliz', 'sospechosa');
  }
  botonVida.addEventListener('click', masVida);

  // Evaluación de desempeño: hoja de información (mismo formato que las reglas), una vez por intento.
  // El reloj arranca recién cuando se cierra. Entrada escalonada: MAIA, globo, filas (con tic) y botón.
  function introEvaluacion() {
    bloqueado = true;
    const n = p.n;
    const minitablero = `<div class="eval-mini">${['T', 'R', 'P', 'R', 'P', 'T', 'P', 'T', 'R'].map(f => ficha(f, 18)).join('')}</div>`;
    const m = abrirModal(`
      <div class="reglas-hoja eval-hoja">
        <div class="maia-fila"><span class="eval-pop" style="--del:230ms">${maia('hablando', '', 72)}</span><div class="burbuja globo" style="--del:380ms">${esc(t('eval.intro.maia'))}</div></div>
        <div class="regla-item eval-fila" style="--del:520ms"><div class="eval-ico-caja">${minitablero}</div><div><b>${esc(t('eval.intro.1', { n }))}</b><p>${esc(t('eval.intro.1b'))}</p></div></div>
        <div class="regla-item eval-fila" style="--del:610ms"><div class="eval-ico-caja"><i class="eval-x2" aria-hidden="true">×2</i></div><div><b>${esc(t('eval.intro.2'))}</b><p>${esc(t('eval.intro.2b'))}</p></div></div>
        <div class="regla-item eval-fila" style="--del:700ms"><div class="eval-ico-caja"><span class="sello lleno eval-sello" style="--t:44px" aria-hidden="true">${ICONO.check}</span></div><div><b>${esc(t('eval.intro.3'))}</b><p>${esc(t('eval.intro.3b'))}</p></div></div>
        <button class="boton boton-primario ok eval-boton" style="--del:800ms">${esc(t('eval.empezar'))}</button>
      </div>`, 'eval-modal');
    let cerrada = false;
    const arrancar = () => { if (cerrada) return; cerrada = true; bloqueado = false; inicio = Date.now(); };
    m.alCerrar(arrancar);
    m.capa.querySelector('.ok').addEventListener('click', m.cerrar);
    // Un tic suave por cada fila que entra
    if (!movimientoReducido()) [520, 610, 700].forEach(ms => { const id = setTimeout(() => { if (!cerrada) sonar('tic'); }, ms + 120); limpiezas.push(() => clearTimeout(id)); });
    limpiezas.push(() => { arrancar(); m.cerrar(); });
  }

  function ganar() {
    guardando = false;
    borrarPartida(nivel.id);
    bloqueado = true;
    limpiarTimers();
    const est = sellosGanados(p);
    if (!estrellasDe(nivel.id)) recienAprobada = nivel.id;
    registrarVictoria(nivel.id, est);
    guardarEnNube();
    registrarPartida({ pistas: p.pistas || 0 });
    const seg = Math.round((Date.now() - inicio) / 1000);
    clearInterval(relojId);
    plazos.forEach(pz => { if (pz.estado === 'activo') { pz.estado = 'entregado'; tab.plazo(pz.eje, pz.i, 'entregado'); } });
    const cumplidos = plazos.filter(pz => pz.limpio).length;
    const puntos = calcularPuntos({ tamano: p.n, sellos: est, seg, fallos: p.fallos || 0, pistas: p.pistas || 0, mult: nivel.evento === 'evaluacion' ? 2 : 1, plazos: cumplidos });
    sumarKPI(puntos.total);
    // Se registra ya (aunque el jugador no abra el ranking); la pantalla del ranking espera la respuesta.
    const ofAntes = oficinaCache(); // para la pantalla de aporte a la oficina (antes de que se actualice)
    const nuevoDia = registrarDia(); // antes de mandar la ficha: hoy ya cuenta
    const registro = registrarPuntos(nivel.id, puntos.total, undefined, fichaPropia()).catch(e => { console.warn('Ranking no disponible', e); return null; });
    if (nuevoDia) pedirPermisoSiFalta().then(() => activarPush(irAOficina));
    // Precisión: casillas resueltas a mano (sin dadas ni pistas) contra errores.
    let aciertos = 0;
    for (let r = 0; r < p.n; r++) for (let c = 0; c < p.n; c++) if (p.celdas[r][c].estado !== 'dada') aciertos++;
    aciertos = Math.max(0, aciertos - (p.pistas || 0));
    const fallos = p.fallos || 0;
    const precision = aciertos + fallos ? Math.round(100 * aciertos / (aciertos + fallos)) : 100;
    tab.ganar();
    sonar('nivel');
    vibrar('exito');
    // Hitos del contrato: último día del mes 3 (período de prueba) y del mes 12 (contrato efectivo).
    otorgarHitos();
    const finAno = mi === 11 && ni === m.niveles.length - 1;
    const linea = finAno ? t('vic.finAno') : plazos.length && cumplidos < plazos.length ? t('plazo.victoria') : azar((D.frases.victoria && D.frases.victoria[String(est)]) || []);
    decir(linea, 'feliz');
    // La ola recorre el tablero en diagonal antes de pasar a la victoria
    const ola = movimientoReducido() ? 400 : Math.min(1700, 2 * (p.n - 1) * 45 + 900);
    const resumenPlazos = plazos.length ? { ok: cumplidos, total: plazos.length } : null;
    setTimeout(() => pantallaVictoria({ mi, ni, est, puntos, registro, linea, nuevoDia, ofAntes, seg, precision, fallos, evaluacion: nivel.evento === 'evaluacion', plazos: resumenPlazos }), ola);
  }

  el.querySelector('.salir').addEventListener('click', () => { guardar(); pantallaMapa(); });
  el.querySelector('.pista').addEventListener('click', pista);
  el.querySelector('.reiniciar').addEventListener('click', () => {
    if (legajoLleno()) { if (!document.querySelector('.modal-suspension')) suspension(); return; }
    if (!bloqueado || completa(p)) armar();
  });

  const hayPrevia = hayPartida(nivel.id);
  armar(true);
  if (nivel.evento === 'evaluacion' && !hayPrevia) introEvaluacion();
  const ro = new ResizeObserver(() => { if (tab) tab.ajustar(); });
  ro.observe(zona);
  limpiezas.push(() => { document.removeEventListener('visibilitychange', alOcultar); window.removeEventListener('pagehide', guardar); ro.disconnect(); limpiarTimers(); clearTimeout(timerDecir); clearInterval(relojId); });

  // Ganchos para QA
  window.__human = { partida: () => p, confirmar, toque, ganar };
}

// ---------- VICTORIA (estilo "lección completa") ----------
const mmss = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
// Cuenta de 0 a "hasta" con tic suave en cada cambio. Devuelve una promesa que se cumple al terminar.
function contarNumero(nodo, hasta, ms, { demora = 0, formato = String, tic = true, ctl = null, desde = 0 } = {}) {
  return new Promise(res => {
    if (movimientoReducido()) { nodo.textContent = formato(hasta); res(); return; }
    nodo.textContent = formato(desde);
    const t0 = performance.now() + demora;
    let ultimo = null;
    const paso = (t) => {
      if (!nodo.isConnected) return res();
      if (ctl && ctl.saltando) { nodo.textContent = formato(hasta); res(); return; }
      const k = Math.max(0, Math.min(1, (t - t0) / ms)), e = 1 - Math.pow(1 - k, 3);
      const v = Math.round(desde + (hasta - desde) * e);
      if (v !== ultimo) { nodo.textContent = formato(v); if (tic && ultimo !== null) sonar('tic'); ultimo = v; }
      if (k < 1) requestAnimationFrame(paso);
      else { reiniciarClase(nodo, 'remata'); res(); }
    };
    requestAnimationFrame(paso);
  });
}

// Evaluación de desempeño: el distintivo ×2 se estampa sobre la tarjeta (sacudida + onda dorada) y los puntos suben al doble.
async function momentoX2(tarjeta, valor, base, total, ctl) {
  const x2 = tarjeta && tarjeta.querySelector('.stat-x2');
  if (!x2 || !tarjeta.isConnected) { if (valor) valor.textContent = '+' + total; return; }
  await ctl.espera(320);
  if (!tarjeta.isConnected) return;
  x2.classList.add('visto');
  if (!ctl.saltando && !movimientoReducido()) {
    // Mismas curvas que --resorte (var() no vale dentro de WAAPI)
    ctl.anim(x2, [
      { transform: 'rotate(-16deg) scale(3.6)', opacity: 0 },
      { transform: 'rotate(-16deg) scale(3.2)', opacity: 1, offset: .22 },
      { transform: 'rotate(6deg) scale(1)', opacity: 1 }
    ], { duration: 440, easing: 'cubic-bezier(.3,1.6,.5,1)' });
    await ctl.espera(230); // el golpe cae a ~55 % de la animación
    if (!tarjeta.isConnected) return;
    sonar('sello'); vibrar('exito');
    const onda = document.createElement('i');
    onda.className = 'stat-onda';
    onda.setAttribute('aria-hidden', 'true');
    tarjeta.appendChild(onda);
    ctl.anim(onda, [{ transform: 'scale(.92)', opacity: 1 }, { transform: 'scale(1.18, 1.3)', opacity: .9, offset: .35 }, { transform: 'scale(1.45, 1.7)', opacity: 0 }], { duration: 620, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'forwards' });
    setTimeout(() => onda.remove(), 700);
    ctl.anim(tarjeta, [
      { transform: 'translate3d(0,0,0) scale(1)' },
      { transform: 'translate3d(-6px,3px,0) rotate(-1.6deg) scale(1.07)', offset: .16 },
      { transform: 'translate3d(5px,-2px,0) rotate(1.2deg) scale(1.05)', offset: .34 },
      { transform: 'translate3d(-3px,1px,0) rotate(-.6deg) scale(1.03)', offset: .54 },
      { transform: 'translate3d(2px,0,0) scale(1.01)', offset: .74 },
      { transform: 'translate3d(0,0,0) scale(1)' }
    ], { duration: 480, easing: 'ease-out' });
    ctl.anim(tarjeta.querySelector('.stat-caja'), [
      { boxShadow: '0 0 0 0 rgba(255,200,61,0)', backgroundColor: '#FFF4D2' },
      { boxShadow: '0 0 0 6px rgba(255,200,61,.55)', backgroundColor: '#FFE9A8', offset: .3 },
      { boxShadow: '0 0 0 0 rgba(255,200,61,0)', backgroundColor: '#FFFFFF' }
    ], { duration: 640, easing: 'ease-out' });
    await ctl.espera(200);
  }
  await contarNumero(valor, total, 760, { formato: n => '+' + n, ctl, desde: base });
}

// Estallido de chispas doradas detrás de MAIA (cuadrados y rombos chicos, salen en todas direcciones y caen)
function rafagaDorada(contenedor) {
  if (!contenedor || movimientoReducido()) return;
  const caja = document.createElement('div');
  caja.className = 'rafaga rafaga-dorada';
  caja.setAttribute('aria-hidden', 'true');
  const colores = ['#FFC83D', '#FFE08A', '#F0AE1F', '#FFFFFF'];
  for (let k = 0; k < 30; k++) {
    const i = document.createElement('i');
    i.style.background = colores[k % 4];
    if (k % 3 === 0) i.style.borderRadius = '50%';
    i.style.left = '50%';
    const ang = (k / 30) * Math.PI * 2 + Math.random() * .4, v = 70 + Math.random() * 90;
    const dx = Math.cos(ang) * v * 1.15, dy = Math.sin(ang) * v * .9 - 20, rot = (Math.random() * 540 - 270) | 0;
    i.animate([
      { transform: 'translate3d(0,0,0) rotate(0) scale(.3)', opacity: 1 },
      { transform: `translate3d(${dx.toFixed(0)}px,${dy.toFixed(0)}px,0) rotate(${rot / 2}deg) scale(1.1)`, opacity: 1, offset: .5 },
      { transform: `translate3d(${(dx * 1.15).toFixed(0)}px,${(dy + 80).toFixed(0)}px,0) rotate(${rot}deg) scale(.7)`, opacity: 0 }
    ], { duration: 1000 + Math.random() * 400, easing: 'cubic-bezier(.2,.7,.4,1)', fill: 'forwards', delay: Math.random() * 80 });
    caja.appendChild(i);
  }
  const aro = document.createElement('i');
  aro.className = 'aro-dorado';
  aro.animate([{ transform: 'translate(-50%,-50%) scale(.35)', opacity: .9 }, { transform: 'translate(-50%,-50%) scale(2.3)', opacity: 0 }], { duration: 760, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'forwards' });
  caja.prepend(aro);
  contenedor.appendChild(caja);
  setTimeout(() => caja.remove(), 1700);
}

// Diseño aprobado (vuelve al de antes): MAIA con destellos, título, línea de MAIA, fila de 3 sellos
// (ganados amarillos, faltantes grises), tres tarjetas con ícono y una nota corta; un solo botón FICHAR.
// Juice: MAIA entra de un salto, los sellos caen uno por uno con un "ding" cada uno, las tarjetas
// entran escalonadas y cuentan con tic, confeti detrás y FICHAR late al terminar.
function pantallaVictoria({ mi, est = 3, puntos, registro, linea, nuevoDia, ofAntes = null, seg = 0, precision = 100, fallos = 0, evaluacion = false, plazos = null }) {
  const destellos = [[4, 14, 26, 500], [84, 6, 18, 700], [90, 56, 28, 900], [0, 62, 16, 1100], [74, 84, 13, 800]]
    .map(([x, y, t, del]) => `<i class="destello" style="left:${x}%;top:${y}%;width:${t}px;--del:${del}ms">${ICONO.destello}</i>`).join('');
  const T_SELLO = 500, PASO_SELLO = 190;           // ms: primer sello y separación
  const T_STATS = T_SELLO + 3 * PASO_SELLO + 40;   // las tarjetas entran después del último sello
  const T_BOTON = 1150;                            // FICHAR nunca espera más de ~1,2 s
  const tarjeta = (clase, rotulo, icono, valor, k) => `
    <div class="stat ${clase}" style="--k:${k};--t0:${T_STATS}ms">
      <span class="stat-cab">${rotulo}</span>
      <span class="stat-caja">${icono}<b class="stat-valor">${valor}</b></span>
    </div>`;
  const nota = fallos === 0 ? t('vic.sinErrores') : tn('vic.errores', fallos);
  const el = montar(`
    <div class="victoria-centro">
      <div class="victoria-maia"><div class="victoria-salto">${maia('feliz', 'flota', 160)}</div>${destellos}</div>
      ${evaluacion ? `<span class="eval-tag sube" style="--del:240ms">${esc(t('eval.nombre'))}</span>` : ''}
      <h1 class="titulo-grande sube" style="--del:300ms">${evaluacion ? t('eval.aprobada.titulo') : t('vic.titulo')}</h1>
      <p class="victoria-linea sube" style="--del:380ms">${esc(evaluacion ? t('eval.aprobada.linea') : linea)}</p>
      <div class="sellos sellos-chicos" role="img" aria-label="${t('vic.sellosAria', { n: est })}">${[0, 1, 2].map(k => `<span class="estampa${k < est ? '' : ' vacia'}" style="--del:${T_SELLO + k * PASO_SELLO}ms">${sello(k < est, 40)}</span>`).join('')}</div>
      <section class="stats-fila" aria-label="${t('vic.resumen')}">
        ${tarjeta('stat-maia', t('vic.productividad'), ICONO.rayo, '+' + puntos.total, 0).replace('</span>\n    </div>', `</span>${evaluacion ? '<i class="stat-x2" aria-hidden="true">×2</i>' : ''}\n    </div>`)}
        ${tarjeta('stat-t', t('vic.precision'), ICONO.diana, precision + '%', 1)}
        ${plazos ? tarjeta('stat-r', t('vic.plazos'), ICONO.reloj, plazos.ok + '/' + plazos.total, 2) : tarjeta('stat-r', t('vic.tiempo'), ICONO.reloj, mmss(seg), 2)}
      </section>
      <p class="victoria-nota sube" style="--del:${T_STATS + 420}ms">${evaluacion ? esc(t('eval.puntos')) + ' · ' : ''}${nota}</p>
    </div>
    <div class="botones sube" style="--del:${T_BOTON}ms">
      <button class="boton boton-primario fichar">${t('vic.fichar')}</button>
    </div>`, 'victoria');
  confeti(el);
  const ctl = lineaDeTiempo();
  limpiezas.push(() => ctl.saltar());
  const despues = (ms, fn) => ctl.despues(movimientoReducido() ? 0 : ms, () => { if (el.isConnected && !ctl.saltando) fn(); });
  despues(330, () => { sonar('sello'); vibrar('medio'); }); // MAIA aterriza
  if (evaluacion) despues(360, () => rafagaDorada(el.querySelector('.victoria-maia'))); // estallido dorado detrás de MAIA
  // Un "ding" por sello, cuando cae (el golpe de la animación .estampa llega al ~60 %)
  [0, 1, 2].forEach(k => despues(T_SELLO + k * PASO_SELLO + 250, () => {
    if (k < est) { sonar('selloDing', k); vibrar('tap'); } else sonar('selloVacio');
  }));
  const v = sel => el.querySelector(sel + ' .stat-valor');
  const t0 = T_STATS + 120;
  // Evaluación: primero cuenta hasta los puntos base, el ×2 cae sobre la tarjeta y recién ahí sube al doble.
  const conteoPuntos = evaluacion
    ? contarNumero(v('.stat-maia'), puntos.total / 2, 800, { demora: t0, formato: n => '+' + n, ctl })
      .then(() => momentoX2(el.querySelector('.stat-maia'), v('.stat-maia'), puntos.total / 2, puntos.total, ctl))
    : contarNumero(v('.stat-maia'), puntos.total, 800, { demora: t0, formato: n => '+' + n, ctl });
  Promise.all([
    conteoPuntos,
    contarNumero(v('.stat-t'), precision, 700, { demora: t0 + 100, formato: n => n + '%', tic: false, ctl }),
    plazos ? Promise.resolve() : contarNumero(v('.stat-r'), seg, 700, { demora: t0 + 200, formato: mmss, tic: false, ctl })
  ]).then(() => { const b = el.querySelector('.fichar'); if (b && b.isConnected) b.classList.add('late'); });
  // Los logros entran en cuanto caen los sellos, mientras cuentan las tarjetas: nunca se espera quieto.
  let logrosHechos = false;
  const logros = () => { if (!logrosHechos && el.isConnected) { logrosHechos = true; festejarLogros(); } };
  ctl.despues(movimientoReducido() ? 0 : T_SELLO + 3 * PASO_SELLO + 120, logros);
  // Tocar en cualquier lado (menos el botón) adelanta todo: sellos, tarjetas y números quedan en su lugar.
  el.addEventListener('pointerdown', ev => {
    if (ev.target.closest('button') || ctl.saltando) return;
    ctl.saltar();
    if (el.getAnimations) el.getAnimations({ subtree: true }).forEach(a => {
      try { if (a.effect.getTiming().iterations !== Infinity && !(a.effect.target && a.effect.target.closest('.confeti'))) a.finish(); } catch (e) { /* nada */ }
    });
    logros();
  });
  // Después del ranking: aporte a la oficina (si tenés oficina) y racha (primera agenda del día).
  const premios = [];
  if (tieneEquipo(ofAntes)) premios.push('oficina');
  if (nuevoDia) premios.push('racha');
  el.querySelector('.fichar').addEventListener('click', () => pantallaRanking({ registro, ganados: puntos.total, mi, premios, ofAntes }));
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
  return azar(lista).replace('{n}', n).replace('{puestos}', t(n === 1 ? 'liga.puesto.1' : 'liga.puesto.n'));
}

// Aviso único del cierre de la semana anterior (ascenso / reestructuración / permanencia).
function modalResultadoLiga(res) {
  return new Promise(resolver => {
    const R = frasesRanking().resultado || {};
    const lista = R[res.tipo] || ['{div}.'];
    const nivel = Math.max(0, DIVISIONES.findIndex(x => x.id === res.a));
    const titulo = t(res.tipo === 'ascenso' ? 'liga.res.ascenso' : res.tipo === 'descenso' ? 'liga.res.descenso' : 'liga.res.cierre');
    const premios = res.tipo === 'ascenso' ? premiosDivision(nivel) : [];
    const probar = premios.some(x => x.campo !== 'pista');
    const md = abrirModal(`
      <div class="hoja-centro liga-resultado">
        <div class="liga-resultado-arte">${maia(res.tipo === 'descenso' ? 'decepcionada' : 'feliz', '', 96)}<span class="pop" style="--del:250ms">${insigniaDivision(nivel, 64)}</span></div>
        <p class="etiqueta">${esc(t('liga.terminaste', { p: t('liga.ord', { n: res.puesto }), div: nombreDivision(res.de).toUpperCase() }))}</p>
        <h2 class="liga-resultado-titulo">${titulo}</h2>
        <p class="memo-texto">${esc(azar(lista).replace('{div}', nombreDivision(res.a)))}</p>
        ${premios.length ? `<p class="etiqueta pz-cab">${t('pz.desbloqueaste')}</p><div class="pz-grilla">${premios.map(premioHTML).join('')}</div>` : ''}
        ${probar ? `<div class="botones"><button class="boton boton-primario probar">${t('pz.probar')}</button><button class="boton boton-fantasma ok">${t('pz.ahoraNo')}</button></div>`
          : `<button class="boton boton-primario ok">${t('entendido')}</button>`}
      </div>`);
    marcarResultadoVisto();
    if (res.tipo === 'ascenso') {
      sonar('ascenso'); vibrar('exito');
      if (cobrarUnaVez(`asc:${res.semana || ''}:${res.de}:${res.a}`)) sumarConsumible('pista', 1); // pista gratis por ascender
      marcarPremiosVistos(premios.filter(x => x.valor).map(x => x.campo + ':' + x.valor));
    }
    md.capa.querySelector('.ok').addEventListener('click', () => { md.cerrar(); resolver(); });
    const pb = md.capa.querySelector('.probar');
    if (pb) pb.addEventListener('click', () => { sonar('tap'); md.cerrar(); setTimeout(() => { abrirEditarCredencial(); resolver(); }, 260); });
  });
}

// registro: promesa de registrarPuntos (viene de una victoria → anima). Sin registro: pestaña Liga.
function grupoDe(semanaId) { // número de grupo estable por semana (simulado, para el encabezado)
  let h = 7;
  for (const ch of String(semanaId)) h = (h * 31 + ch.charCodeAt(0)) % 997;
  return 100 + h % 400;
}
function pantallaRanking({ registro = null, ganados = 0, mi = 0, premios = [], ofAntes = null }) {
  const animar = !!registro;
  const ms = mundos();
  const sig = siguientePendiente(ms);
  const haySiguiente = animar && nivelDesbloqueado(ms, sig.mi, sig.ni) && !estrellasDe(ms[sig.mi].niveles[sig.ni].id);
  // Después de una victoria, al salir de la tabla puede tocar un intersticial (cada tantas victorias, solo en la app).
  let interPend = animar ? null : Promise.resolve();
  let yendo = false;
  const trasInter = fn => { if (yendo) return; yendo = true; if (!interPend) interPend = intersticialTrasVictoria().catch(() => false); interPend.then(fn); };
  const alMapa = () => trasInter(() => pantallaMapa(animar ? sig.mi : mi));
  // Después de la primera agenda aprobada, MAIA pide la foto de legajo antes de seguir (circular → editor → sigue)
  const conPolitica = fn => () => { if (animar && politicaFotoPendiente()) abrirPoliticaFoto(fn); else fn(); };
  const fin = { haySiguiente, irSiguiente: conPolitica(() => trasInter(() => entrarANivel(sig.mi, sig.ni))), irMapa: conPolitica(alMapa) };
  const conPremios = animar && premios.length > 0;
  const el = montar(`
    <header class="rk-cab">
      <span class="etiqueta rk-etiqueta"><span class="rk-div"></span><span class="rk-liga">${t('liga.semanal')}</span></span>
      <h1>${t('liga.tabla')}</h1>
      <p class="rk-cierre-txt">${t('liga.cierreCarga')}</p>
      ${animar ? '' : '<div class="seg-slot"></div>'}
      ${animar ? `<div class="rk-reaccion" aria-live="polite"><span class="rk-reaccion-maia">${maiaMini('feliz')}</span><div><b class="rk-reaccion-tit"></b><small class="rk-reaccion-sub"></small></div></div>` : ''}
    </header>
    <ol class="rk-lista" aria-label="${t('liga.tabla')}"></ol>
    ${conPremios ? `<div class="botones rk-botones sube" style="--del:200ms"><button class="boton boton-primario continuar">${t('inicio.seguir')}</button></div>` : animar ? `<div class="botones rk-botones sube" style="--del:200ms">
      ${haySiguiente ? `<button class="boton boton-primario siguiente">${t('liga.siguiente')}</button>` : ''}
      <button class="boton ${haySiguiente ? 'boton-fantasma' : 'boton-primario'} al-mapa">${t('lleno.volver')}</button>
    </div>` : ''}`, 'ranking' + (animar ? ' rk-anima' : ' rk-pestana'), { pestana: animar ? null : 'liga' });
  const lista = el.querySelector('.rk-lista');
  const cierre = el.querySelector('.rk-cierre-txt');
  const bMapa = el.querySelector('.al-mapa');
  if (bMapa) bMapa.addEventListener('click', fin.irMapa);
  const bSig = el.querySelector('.siguiente');
  if (bSig) bSig.addEventListener('click', fin.irSiguiente);
  const bCont = el.querySelector('.continuar');
  let registroRes = null;
  if (bCont) bCont.addEventListener('click', () => seguirPremios(premios, { fin, registro: registroRes || registro, ofAntes }));
  let vivo = true;
  let fichasOn = false; // después de ganar, las filas se vuelven tocables cuando termina la animación
  const ctl = lineaDeTiempo();
  limpiezas.push(() => { vivo = false; ctl.saltar(); });
  // Tocar en cualquier lado (menos los botones) adelanta la animación hasta el final
  if (animar) el.addEventListener('pointerdown', ev => { if (!ev.target.closest('button')) ctl.saltar(); });

  const fmt = fmtNum;
  const yo = perfil();
  const zonaDe = (puesto, zonas, total) => zonas.ascenso && puesto <= zonas.ascenso ? 'ascenso' : zonas.reestructuracion && puesto > total - zonas.reestructuracion ? 'riesgo' : '';
  // Bloqueados: siguen en su puesto, pero sin nombre ni foto (solo en este dispositivo)
  const filaHTML = (j, puesto, zonas, total) => {
    const bloq = !j.esVos && estaBloqueado(claveJugador(j));
    const tocable = (!animar || fichasOn) && !j.esVos;
    return `<li class="rk-fila ${j.esVos ? 'vos' : ''} ${tocable ? 'tocable' : ''} ${bloq ? 'bloq' : ''} ${zonaDe(puesto, zonas, total)}" data-id="${esc(j.id)}" style="--n:${puesto % 14}"${tocable ? ' role="button" tabindex="0"' : ''}>
      ${j.esVos ? '<i class="rk-sombra" aria-hidden="true"></i>' : ''}
      <span class="rk-puesto">${puesto}</span>
      ${j.esVos ? avatarHTML(yo.avatar, 34, { marco: yo.marco, clase: 'rk-av' }) : bloq ? avatarHTML('maia', 34, { clase: 'rk-av' }) : avatarRival(j, 34)}
      <span class="rk-nombre of-nombre"><span class="of-n1"><span class="of-n1-txt">${esc(j.esVos ? nombreMostrado(yo.nombre) : bloq ? t('mod.bloqueadoNombre') : nombreRival(j))}</span>${j.esVos ? `<small class="rk-vos">${t('liga.vos')}</small>` : ''}${!j.esVos && !bloq && estaObservado(claveJugador(j)) ? `<i class="rk-obs" title="${t('obs.en')}">${ICO_OJO}</i>` : ''}${bloq ? '' : j.esVos ? chipLiga(perfil().titulo, miCargo()) : chipLiga(j.titulo, j.cargo)}</span></span>
      <span class="rk-puntos">${fmt(j.puntos)}</span>
    </li>`;
  };
  const SEP = {
    ascenso: `<li class="rk-zona ascenso" aria-hidden="true">${ICONO.sube}${t('liga.candidatos')}</li>`,
    corte: '<li class="rk-corte" aria-hidden="true"></li>',
    riesgo: `<li class="rk-zona riesgo" aria-hidden="true">${ICONO.baja}${t('liga.reestructuracion')}</li>`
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
  const scrollPara = (fila, y) => Math.max(0, Math.min(lista.scrollHeight - lista.clientHeight, fila.offsetTop + fila.offsetHeight / 2 - y));
  const centrar = fila => { if (fila) lista.scrollTop = scrollPara(fila, lista.clientHeight / 2); };
  // Encabezado: "¡Subiste 3 puestos!" + la reacción de MAIA
  const reaccion = el.querySelector('.rk-reaccion');
  function reaccionar(titulo, sub, estado = 'feliz') {
    if (!reaccion) return;
    reaccion.querySelector('.rk-reaccion-maia').innerHTML = maiaMini(estado);
    reaccion.querySelector('.rk-reaccion-tit').textContent = titulo;
    reaccion.querySelector('.rk-reaccion-sub').textContent = sub || '';
    reaccion.classList.add('visible');
    reiniciarClase(reaccion.querySelector('.rk-reaccion-maia'), 'rebota');
  }

  (async () => {
    const res = animar ? await registro : null;
    const liga = res ? res.liga : await obtenerLiga();
    if (!vivo) return;
    const div = liga.division;
    notarDivision(div.nivel);
    const total = liga.jugadores.length;
    const zonas = liga.zonas;
    el.querySelector('.rk-div').innerHTML = insigniaDivision(div.nivel, 18);
    el.querySelector('.rk-liga').textContent = t('liga.cab', { div: nombreDivisionId(div.id, div.nombre).toUpperCase(), g: grupoDe(liga.semana.id) });
    const pintarCierre = () => { cierre.textContent = t('liga.cierre', { t: formatoCierre(liga.semana.cierre - Date.now()), n: total }); };
    pintarCierre();
    const iv = setInterval(pintarCierre, 30000);
    limpiezas.push(() => clearInterval(iv));

    if (!res) {
      festejarLogros();
      const divNombre = nombreDivisionId(div.id, div.nombre);
      ponerSegLiga(el, divNombre, oficinaCache());
      const pedidoOficina = obtenerOficina().then(d => { if (vivo) ponerSegLiga(el, divNombre, d); return d; });
      pintar(liga.jugadores, zonas);
      cambiosObservados(liga.jugadores, claveJugador, nombreRival).slice(0, 2).forEach((cb, k) =>
        setTimeout(() => { if (vivo) aviso(t(cb.paso === 'te-supero' ? 'obs.teSupero' : 'obs.loSuperaste', { n: cb.nombre })); }, 700 + k * 2600));
      tocarFichas(liga, zonas, div);
      if (!movimientoReducido()) {
        lista.classList.add('entra');
        setTimeout(() => lista.classList.remove('entra'), 900);
      }
      centrar(lista.querySelector('.rk-fila.vos'));
      if (liga.resultadoAnterior) await modalResultadoLiga(liga.resultadoAnterior);
      const datosOf = await pedidoOficina;
      if (vivo) await revisarOficina(datosOf);
      return;
    }
    registroRes = Promise.resolve(res);
    if (!conPremios || premios[0] !== 'oficina') lineaOficinaTrasGanar(el, res.delta);
    await animarLiga(res, liga, zonas, total);
    if (vivo) { festejarLogros(); tocarFichas(liga, zonas, div); } // también después de ganar: tocar un jugador abre su ficha
  })();

  // Tocar una fila (que no sea la tuya) abre la ficha del jugador. Pestaña Liga y ranking después de ganar.
  function tocarFichas(liga, zonas, div) {
    fichasOn = true;
    lista.querySelectorAll('.rk-fila:not(.vos)').forEach(f => { f.classList.add('tocable'); f.setAttribute('role', 'button'); f.tabIndex = 0; });
    tocarFilas(lista, f => {
      const j = liga.jugadores.find(x => x.id === f.dataset.id);
      if (!j || j.esVos) return;
      // Bots: solo bloquear (no hay a quién denunciar). Reales sin nombre propio (id + legajo): tampoco.
      abrirHojaJugador({ clave: claveJugador(j), nombre: nombreRival(j), avatar: avatarRival(j, 88),
        f: j.ficha || (j.bot && (liga.fichas || demoActivo()) ? fichaBot(j, div.id) : null), legajo: j.ficha ? j.legajo : j.bot && (liga.fichas || demoActivo()) ? legajoBot(j) : null,
        semana: { puesto: liga.jugadores.indexOf(j) + 1, puntos: j.puntos, division: div.id }, denunciable: j.nombre !== NOMBRE_DEFECTO /* también bots: que no se note quién es bot (el servidor responde 422 y se toma como enviada) */ }, () => {
        const y = lista.scrollTop; pintar(liga.jugadores, zonas); lista.scrollTop = y;
      });
    });
  }

  // ---------- Momento de la liga después de ganar (estilo Duolingo, ~2–3 s, se puede saltar) ----------
  // 1) la tabla aparece con tu fila centrada · 2) tu fila se levanta y los puntos giran como un cuentakilómetros
  // 3) tu fila sube con resorte pasando a los que superaste (se agachan y destellan; cada uno suma una nota)
  // 4) el puesto gira al número nuevo con un pop, el avatar rebota · 5) zona de ascenso: brillo + confeti.
  async function animarLiga(res, liga, zonas, total) {
    const reducido = movimientoReducido();
    const vos = liga.jugadores.find(j => j.esVos);
    const otros = liga.jugadores.filter(j => !j.esVos);
    const previo = otros.slice();
    previo.splice(res.antes.puesto - 1, 0, { ...vos, puntos: res.antes.puntos });
    pintar(previo, zonas);
    const filaVos = lista.querySelector('.rk-fila.vos');
    const subio = res.antes.puesto > res.despues.puesto;
    const n = Math.max(0, res.antes.puesto - res.despues.puesto);
    // Cámara: tu fila arranca un poco abajo del centro y termina un poco arriba (el resto lo hace el scroll)
    const paso = (() => { const fs = lista.querySelectorAll('.rk-fila'); return fs.length > 1 ? fs[1].offsetTop - fs[0].offsetTop : 60; })();
    const viaje = Math.min(n * paso, lista.clientHeight * 0.4);
    lista.scrollTop = scrollPara(filaVos, lista.clientHeight / 2 + viaje / 2);
    if (!reducido) { lista.classList.add('entra'); setTimeout(() => lista.classList.remove('entra'), 700); }
    if (liga.resultadoAnterior) { await modalResultadoLiga(liga.resultadoAnterior); if (!vivo) return; }
    const mejoro = res.mejora !== false && res.despues.puntos > res.antes.puntos;
    const entroZona = zonas.ascenso && res.despues.puesto <= zonas.ascenso && res.antes.puesto > zonas.ascenso;
    const ord = p => t('liga.ord', { n: p });
    const titulo = !mejoro ? t('liga.sinMejora') : entroZona ? t('liga.zonaAscenso') : subio ? tn('liga.subiste', n) : t('liga.mantenes', { p: ord(res.despues.puesto) });
    const frase = mejoro ? fraseRanking(res.antes, res.despues, zonas, total) : '';

    if (reducido) { // sin movimiento: estado final directo
      pintar(liga.jugadores, zonas);
      centrar(lista.querySelector('.rk-fila.vos'));
      reaccionar(titulo, frase, mejoro ? 'feliz' : 'sospechosa');
      if (entroZona) { sonar('ascenso'); vibrar('exito'); } else if (subio) sonar('sube');
      return;
    }
    await ctl.espera(320);
    if (!vivo) return;
    // 2) Se levanta (escala + sombra) y suma con cuentakilómetros
    const ESCALA = 1.045;
    filaVos.classList.add('alzada');
    ctl.anim(filaVos, resorteKF(v => `scale(${1 + (ESCALA - 1) * v})`, { ms: 420, zeta: 0.5 }), { duration: 420, fill: 'forwards' });
    if (mejoro) {
      const mas = document.createElement('span');
      mas.className = 'rk-mas';
      mas.textContent = '+' + fmt(res.delta != null ? res.delta : ganados);
      filaVos.appendChild(mas);
      await ctl.espera(120);
      await odometro(filaVos.querySelector('.rk-puntos'), res.antes.puntos, res.despues.puntos, 700, ctl);
    } else await ctl.espera(500);
    if (!vivo) return;

    // 3) FLIP: medir, reordenar el DOM, invertir y soltar (solo transform/opacity)
    const antesY = new Map([...lista.querySelectorAll('.rk-fila')].map(f => [f.dataset.id, f.offsetTop]));
    const nodos = new Map([...lista.querySelectorAll('.rk-fila')].map(f => [f.dataset.id, f]));
    const sep = { ascenso: lista.querySelector('.rk-zona.ascenso'), corte: lista.querySelector('.rk-corte'), riesgo: lista.querySelector('.rk-zona.riesgo') };
    const S0 = lista.scrollTop;
    const pantallaVos = antesY.get(filaVos.dataset.id) - S0;
    const puestosNuevos = new Map();
    const frag = document.createDocumentFragment();
    liga.jugadores.forEach((j, k) => {
      if (k === 0 && sep.ascenso) frag.appendChild(sep.ascenso);
      if (sep.riesgo && k === total - zonas.reestructuracion) frag.appendChild(sep.riesgo);
      const f = nodos.get(j.id);
      const zona = zonaDe(k + 1, zonas, total);
      f.classList.remove('ascenso', 'riesgo'); if (zona) f.classList.add(zona);
      puestosNuevos.set(j.id, k + 1);
      if (f !== filaVos && !subio) f.querySelector('.rk-puesto').textContent = k + 1;
      frag.appendChild(f);
      if (sep.corte && k === zonas.ascenso - 1) frag.appendChild(sep.corte);
    });
    lista.appendChild(frag);
    lista.scrollTop = S0;
    if (subio) {
      const dyVos = antesY.get(filaVos.dataset.id) - filaVos.offsetTop;
      const DUR = Math.max(700, Math.min(1250, 520 + 80 * n));
      const S1 = Math.max(0, Math.min(lista.scrollHeight - lista.clientHeight, filaVos.offsetTop - (pantallaVos - Math.min(dyVos, lista.clientHeight * 0.4))));
      filaVos.classList.add('viaja');
      // Resorte con un poco de rebote: x va de 1 a 0 (pasa apenas de largo y vuelve)
      const x = resorte(0.62);
      const kf = resorteKF(v => `translate3d(0,${(dyVos * (1 - v)).toFixed(1)}px,0) scale(${ESCALA})`, { ms: DUR, zeta: 0.62 });
      ctl.anim(filaVos, kf, { duration: DUR, fill: 'forwards' });
      sonar('sube');
      vibrar('medio');
      // La cámara acompaña con scroll suave
      ctl.raf(DUR * 0.85, k => { lista.scrollTop = S0 + (S1 - S0) * (k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2); }, () => { lista.scrollTop = S1; });
      // El puesto gira hacia el número nuevo mientras sube
      odometro(filaVos.querySelector('.rk-puesto'), res.antes.puesto, res.despues.puesto, DUR * 0.7, ctl, { tic: false, formato: false })
        .then(() => reiniciarClase(filaVos.querySelector('.rk-puesto'), 'remata'));
      // Los superados: se quedan en su lugar hasta que pasás, entonces bajan un lugar, se agachan y destellan
      const superados = liga.jugadores.slice(res.despues.puesto, res.antes.puesto).map(j => nodos.get(j.id));
      superados.forEach((f, k) => {
        const dy = antesY.get(f.dataset.id) - f.offsetTop; // negativo: bajan
        const cruce = Math.min(0.95, (superados.length - k - 0.5) / superados.length); // k=último: el primero que pasás
        const tCruce = x.tiempoPara(1 - cruce) * DUR;
        ctl.anim(f, [
          { transform: `translate3d(0,${dy}px,0)` },
          { transform: `translate3d(0,${(dy * 0.35).toFixed(1)}px,0) scale(.96,.9)`, offset: 0.45 },
          { transform: 'none' }
        ], { duration: 300, delay: tCruce, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' });
        ctl.despues(tCruce, () => {
          f.classList.add('pasada');
          const pn = f.querySelector('.rk-puesto');
          pn.textContent = puestosNuevos.get(f.dataset.id);
          if (ctl.saltando) return;
          ctl.anim(pn, [{ transform: 'translate3d(0,-60%,0)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 220, easing: 'cubic-bezier(.3,1.4,.5,1)' });
          const orden = superados.length - 1 - k;
          if (orden < 6) sonar('paso', orden);
        });
      });
      // Las filas que cruzan un separador de zona sin ser superadas (o los separadores) no se mueven: el resto queda quieto.
      await ctl.espera(DUR);
      if (!vivo) return;
      superados.forEach(f => f.classList.remove('pasada'));
    } else {
      lista.scrollTop = S0;
    }
    // 4) Aterriza: baja la escala con resorte, el avatar rebota
    filaVos.classList.remove('viaja', 'alzada');
    ctl.anim(filaVos, resorteKF(v => `scale(${ESCALA - (ESCALA - 1) * v})`, { ms: 480, zeta: 0.42 }), { duration: 480, fill: 'forwards' });
    reiniciarClase(filaVos.querySelector('.rk-av') || filaVos, 'rebota');
    filaVos.querySelector('.rk-puesto').textContent = res.despues.puesto;
    reaccionar(titulo, frase, mejoro ? 'feliz' : 'sospechosa');
    // 5) Entró a la zona de ascenso: el divisor brilla y un poco de confeti
    if (entroZona) {
      [sep.ascenso, sep.corte].forEach(s => s && reiniciarClase(s, 'brilla'));
      lista.classList.add('zona-flash');
      setTimeout(() => lista.classList.remove('zona-flash'), 1400);
      if (sep.corte) confetiRafaga(lista, sep.corte.offsetTop);
      sonar('ascenso');
      vibrar('exito');
    } else if (subio) vibrar('tap');
    await ctl.espera(500);
    filaVos.querySelectorAll('.rk-mas').forEach(m => m.remove());
    ctl.limpiar();
  }
}

// ---------- Línea de tiempo que se puede adelantar (tocar = saltar al final) ----------
function lineaDeTiempo() {
  const esperas = new Set(), anims = new Set(), timers = new Set(), finales = new Set();
  const ctl = {
    saltando: false,
    espera(ms) {
      if (ctl.saltando || movimientoReducido()) return Promise.resolve();
      return new Promise(res => { const id = setTimeout(() => { esperas.delete(fin); res(); }, ms); const fin = () => { clearTimeout(id); res(); }; esperas.add(fin); });
    },
    anim(nodo, kf, op) {
      if (!nodo.animate) return null;
      const a = nodo.animate(kf, op);
      anims.add(a);
      a.finished.then(() => anims.delete(a), () => anims.delete(a));
      if (ctl.saltando) try { a.finish(); } catch (e) { /* nada */ }
      return a;
    },
    despues(ms, fn) {
      if (ctl.saltando) { fn(); return; }
      const id = setTimeout(() => { timers.delete(par); fn(); }, ms);
      const par = [id, fn];
      timers.add(par);
    },
    // Bucle con requestAnimationFrame: paso(k) con k de 0 a 1; final() al terminar o al saltar
    raf(ms, paso, final) {
      return new Promise(res => {
        const t0 = performance.now();
        const listo = () => { finales.delete(listo); final && final(); res(); };
        finales.add(listo);
        const cuadro = t => {
          if (!finales.has(listo)) return;
          const k = Math.min(1, Math.max(0, (t - t0) / ms));
          paso(k);
          if (k < 1) requestAnimationFrame(cuadro); else listo();
        };
        if (ctl.saltando) listo(); else requestAnimationFrame(cuadro);
      });
    },
    saltar() {
      if (ctl.saltando) return;
      ctl.saltando = true;
      timers.forEach(([id, fn]) => { clearTimeout(id); fn(); }); timers.clear();
      finales.forEach(f => f());
      anims.forEach(a => { try { a.finish(); } catch (e) { /* nada */ } });
      esperas.forEach(f => f()); esperas.clear();
    },
    limpiar() { anims.forEach(a => { try { a.cancel(); } catch (e) { /* nada */ } }); anims.clear(); }
  };
  return ctl;
}

// Resorte amortiguado: x(u) de 1 a 0 con u en [0, 1] (pasa apenas de largo según zeta).
function resorte(zeta = 0.6) {
  const w = Math.log(400) / zeta; // en u = 1 la envolvente quedó en 1/400
  const wd = w * Math.sqrt(Math.max(0.0001, 1 - zeta * zeta));
  const x = u => Math.exp(-zeta * w * u) * (Math.cos(wd * u) + (zeta * w / wd) * Math.sin(wd * u));
  // primer u en el que x llega a "valor" (para sincronizar cosas con el recorrido)
  x.tiempoPara = valor => { for (let u = 0; u <= 1; u += 0.005) if (x(u) <= valor) return u; return 1; };
  return x;
}
// Fotogramas para Web Animations a partir de un resorte: fn(v) con v de 0 a 1 (con rebote) → transform
function resorteKF(fn, { zeta = 0.6, ms = 500 } = {}) {
  const x = resorte(zeta), n = Math.max(16, Math.round(ms / 16));
  return Array.from({ length: n + 1 }, (_, i) => ({ transform: fn(1 - x(i / n)), offset: i / n }));
}
// Cuentakilómetros: cada dígito es una tira 0–9 que gira (los de arriba giran cuando pasa el de abajo).
// Funciona subiendo y bajando. formato: true usa separador de miles del idioma.
// Cuenta de "desde" a "hasta" con tic. (Antes eran columnas giratorias: en algunos teléfonos se trababan.)
function odometro(nodo, desde, hasta, ms, ctl, { tic = true, formato = true } = {}) {
  const f = formato ? fmtNum : String;
  if (!nodo) return Promise.resolve();
  if (movimientoReducido() || ctl.saltando) { nodo.textContent = f(hasta); return Promise.resolve(); }
  nodo.classList.add('cuenta');
  let ultimo = null;
  const pintar = v => {
    const n = Math.round(v);
    if (n === ultimo) return;
    nodo.textContent = f(n);
    if (tic && ultimo !== null) sonar('tic');
    ultimo = n;
  };
  return ctl.raf(ms, k => pintar(desde + (hasta - desde) * (1 - Math.pow(1 - k, 3))), () => { pintar(hasta); nodo.textContent = f(hasta); });
}
// Ráfaga chica de confeti en un punto de la lista (y = offsetTop dentro de la lista)
function confetiRafaga(lista, y) {
  if (movimientoReducido()) return;
  const caja = document.createElement('div');
  caja.className = 'rafaga';
  caja.style.top = y + 'px';
  caja.setAttribute('aria-hidden', 'true');
  const colores = ['#1FB59A', '#8B6CF6', '#FF8A5B', '#FFC83D'];
  for (let k = 0; k < 22; k++) {
    const i = document.createElement('i');
    i.style.background = colores[k % 4];
    i.style.left = (8 + Math.random() * 84) + '%';
    caja.appendChild(i);
    const ang = -Math.PI / 2 + (Math.random() - 0.5) * 1.8, v = 50 + Math.random() * 70;
    const dx = Math.cos(ang) * v, dy = Math.sin(ang) * v, rot = (Math.random() * 540 - 270) | 0;
    i.animate([
      { transform: 'translate3d(0,0,0) rotate(0) scale(.4)', opacity: 1 },
      { transform: `translate3d(${dx.toFixed(0)}px,${dy.toFixed(0)}px,0) rotate(${rot / 2}deg) scale(1)`, opacity: 1, offset: 0.45 },
      { transform: `translate3d(${(dx * 1.3).toFixed(0)}px,${(dy + 70).toFixed(0)}px,0) rotate(${rot}deg) scale(.9)`, opacity: 0 }
    ], { duration: 900 + Math.random() * 300, easing: 'cubic-bezier(.2,.7,.4,1)', fill: 'forwards' });
  }
  lista.appendChild(caja);
  setTimeout(() => caja.remove(), 1400);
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
      ${ta('dia.letras').map(l => `<b>${l}</b>`).join('')}
      ${celdas.map((c, k) => `<span class="dia dia-${c.estado} pop" style="--del:${del + k * 14}ms">${c.dia}</span>`).join('')}
    </div>
    <div class="asistencia-ley">
      <span><i class="ley-presente"></i>${t('racha.presente')}</span><span><i class="ley-hoy"></i>${t('racha.hoy')}</span><span><i class="ley-ausente"></i>${t('racha.ausente')}</span>
    </div>`;
}

function pantallaRacha({ alSeguir = null, celebrar = false } = {}) {
  const conOficina = false; // la asistencia de la oficina vive en la pestaña Oficina
  const dias = rachaDias();
  const desde = celebrar ? Math.max(0, dias - 1) : dias;
  const chispas = Array.from({ length: 10 }, (_, k) => `<i style="--a:${k * 36}deg"></i>`).join('');
  const el = montar(`
    <div class="racha-cabeza">
      <div class="pop">${maia(presenteHoy() ? 'feliz' : 'sospechosa', 'flota', conOficina ? 80 : 104)}</div>
      <div class="racha-datos sube" style="--del:150ms">
        <div class="racha-fila">
          <span class="racha-insignia">${ICONO.check}<span class="racha-chispas" aria-hidden="true">${chispas}</span></span>
          <span class="racha-num">${desde}</span>
        </div>
        <span class="racha-txt">${tn('racha.sinFaltar', dias)}</span>
        <span class="racha-mejor">${t('racha.mejor', { d: tn('racha.dia', mejorRacha(), { n: mejorRacha() }) })}</span>
      </div>
    </div>
    <section class="tarjeta-gris asistencia sube" style="--del:250ms">
      <div class="asistencia-cab"><span>${t('racha.registro')}</span><span>${t('racha.semanas')}</span></div>
      ${calendarioHTML(calendarioAsistencia())}
    </section>
    ${`<p class="lema sube" style="--del:500ms">${t('racha.lema').replace(/<g>(.*?)<\/g>/, '<span class="verde">$1</span>').replace(/<v>(.*?)<\/v>/, '<span class="violeta">$1</span>')}</p>`}
    <div class="espaciador"></div>
    ${alSeguir ? `<div class="botones sube" style="--del:420ms"><button class="boton boton-primario seguir">${t('inicio.seguir')}</button></div>` : ''}`,
  conOficina ? 'racha con-oficina' : 'racha', { pestana: alSeguir ? null : 'asistencia' });
  if (alSeguir) el.querySelector('.seguir').addEventListener('click', alSeguir);
  conectarAsistenciaOficina(el);
  if (celebrar && dias > desde) {
    // El número gira al nuevo (cuentakilómetros) mientras la insignia estalla. Tocar adelanta.
    const ctl = lineaDeTiempo();
    limpiezas.push(() => ctl.saltar());
    el.addEventListener('pointerdown', ev => { if (!ev.target.closest('button')) ctl.saltar(); });
    ctl.despues(movimientoReducido() ? 0 : 480, () => {
      const num = el.querySelector('.racha-num');
      reiniciarClase(el.querySelector('.racha-insignia'), 'estalla');
      sonar('racha');
      vibrar('exito');
      odometro(num, desde, dias, 420, ctl, { tic: false, formato: false }).then(() => reiniciarClase(num, 'remata'));
    });
  }
}

// ---------- Premios después del ranking (mismo estilo que victoria y ranking, sin confeti) ----------
// premios: ['oficina', 'racha'] en ese orden. La última pantalla muestra SIGUIENTE AGENDA / VOLVER.
function seguirPremios(cola, ctx) {
  const [p, ...resto] = cola;
  const alSeguir = resto.length ? () => seguirPremios(resto, ctx) : null;
  if (p === 'oficina') pantallaPremioOficina({ ...ctx, alSeguir });
  else if (p === 'racha') pantallaPremioRacha({ ...ctx, alSeguir });
  else if (ctx.fin.haySiguiente) ctx.fin.irSiguiente(); else ctx.fin.irMapa();
}
function botonesPremio(alSeguir, fin) {
  if (alSeguir) return `<div class="botones sube" style="--del:900ms"><button class="boton boton-primario seguir">${t('inicio.seguir')}</button></div>`;
  return `<div class="botones sube" style="--del:900ms">
      ${fin.haySiguiente ? `<button class="boton boton-primario siguiente">${t('liga.siguiente')}</button>` : ''}
      <button class="boton ${fin.haySiguiente ? 'boton-fantasma' : 'boton-primario'} al-mapa">${t('lleno.volver')}</button>
    </div>`;
}
function conectarBotonesPremio(el, alSeguir, fin) {
  const b = sel => el.querySelector(sel);
  if (b('.seguir')) b('.seguir').addEventListener('click', alSeguir);
  if (b('.siguiente')) b('.siguiente').addEventListener('click', fin.irSiguiente);
  if (b('.al-mapa')) b('.al-mapa').addEventListener('click', fin.irMapa);
}

// Aporte a la oficina: +puntos que suma tu agenda, la meta de la semana que avanza y quién fichó hoy.
// ofAntes: la oficina antes de esta agenda (para animar desde ahí). Toda la oficina presente: se marca el día.
function pantallaPremioOficina({ registro, ofAntes, alSeguir, fin }) {
  const of = ofAntes.oficina;
  const MAX_AV = 12;
  const miembros = of.miembros.slice().sort((a, b) => (b.esVos - a.esVos));
  const vino = m => (m.esVos ? false : !!(m.hoy || (m.ficha && m.ficha.hoy)));
  const asis = of.completa != null;
  const visibles = miembros.slice(0, MAX_AV);
  const meta = of.activos >= 2 && !esUltimoNivel(of.nivel);
  const el = montar(`
    <header class="po-cab sube" style="--del:60ms">
      <span class="etiqueta">${t('po.cab', { o: nombreNivelOficina(of.nivel).toUpperCase() })}</span>
      <h1>${t('po.titulo')}</h1>
    </header>
    <div class="po-aporte pop" style="--del:160ms">
      <span class="po-ico">${ICONO.oficina}</span>
      <b class="po-num">+0</b>
      <span class="po-txt">${t('po.puntos')}</span>
    </div>
    ${meta ? `<section class="tarjeta-gris po-meta sube" style="--del:280ms">
      <div class="fila"><span>${t('oficina.meta')}</span><b><span class="po-total">${fmtNum(of.total)}</span> / ${fmtNum(of.meta)}</b></div>
      <div class="barra po-barra"><i style="width:${Math.min(100, of.total / Math.max(1, of.meta) * 100)}%"></i></div>
      <small class="po-meta-sub">${esc(t('oficina.metaSub', { nivel: nombreNivelOficina(of.nivel + 1) }))}</small>
    </section>` : ''}
    ${asis ? `<section class="tarjeta-gris po-asis sube" style="--del:380ms">
      <div class="fila"><span>${t('po.hoy')}</span><b class="po-hoy-n"></b></div>
      <div class="po-caras">${visibles.map(m => `<span class="po-cara${vino(m) ? ' vino' : ''}${m.esVos ? ' vos' : ''}">${m.esVos ? avatarHTML(perfil().avatar, 38, { marco: perfil().marco }) : avatarHTML(m.avatar, 38, { marco: m.marco })}<i class="po-ok">${ICONO.check}</i></span>`).join('')}${miembros.length > MAX_AV ? `<span class="po-mas">+${miembros.length - MAX_AV}</span>` : ''}</div>
      <p class="po-asis-txt"></p>
    </section>` : ''}
    <div class="po-maia sube" style="--del:500ms"><span class="rk-reaccion-maia">${maiaMini('feliz')}</span><p class="po-linea"></p></div>
    <div class="espaciador"></div>
    ${botonesPremio(alSeguir, fin)}`, 'premio-oficina');
  conectarBotonesPremio(el, alSeguir, fin);
  const ctl = lineaDeTiempo();
  limpiezas.push(() => ctl.saltar());
  el.addEventListener('pointerdown', ev => { if (!ev.target.closest('button')) ctl.saltar(); });
  const hoyN = el.querySelector('.po-hoy-n'), asisTxt = el.querySelector('.po-asis-txt'), linea = el.querySelector('.po-linea');
  const presentes = () => miembros.filter(vino).length;
  const pintarHoy = n => { if (hoyN) hoyN.textContent = `${n} / ${miembros.length}`; };
  pintarHoy(presentes());
  (async () => {
    const res = await Promise.resolve(registro).catch(() => null);
    const delta = (res && res.delta) || 0;
    if (!el.isConnected) return;
    await ctl.espera(movimientoReducido() ? 0 : 380);
    // 1) +puntos
    await contarNumero(el.querySelector('.po-num'), delta, 700, { formato: n => '+' + fmtNum(n), ctl });
    if (!el.isConnected) return;
    // 2) la meta avanza
    const nuevo = of.total + delta;
    if (meta) {
      const barra = el.querySelector('.po-barra i');
      const pct = Math.min(100, nuevo / Math.max(1, of.meta) * 100);
      if (!ctl.saltando && !movimientoReducido()) ctl.anim(barra, [{ width: barra.style.width }, { width: pct + '%' }], { duration: 700, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'forwards' });
      barra.style.width = pct + '%';
      await contarNumero(el.querySelector('.po-total'), nuevo, 700, { desde: of.total, formato: fmtNum, tic: false, ctl });
      if (of.total < of.meta && nuevo >= of.meta) {
        el.querySelector('.po-meta').classList.add('cumplida');
        el.querySelector('.po-meta-sub').textContent = t('po.metaOk', { nivel: nombreNivelOficina(of.nivel + 1) });
        sonar('ascenso'); vibrar('exito');
      }
    }
    // 3) tu cara se marca: fichaste
    if (asis) {
      await ctl.espera(movimientoReducido() ? 0 : 200);
      const cara = el.querySelector('.po-cara.vos');
      if (cara) { cara.classList.add('vino'); reiniciarClase(cara, 'marca'); }
      sonar('sello'); vibrar('medio');
      const n = presentes() + 1;
      pintarHoy(n);
      const faltan = miembros.length - n;
      asisTxt.textContent = faltan > 0 ? tn('po.faltan', faltan, { d: (of.completa || 0) + 1 }) : t('po.completa', { d: (of.completa || 0) + 1 });
      if (!faltan) { el.querySelector('.po-asis').classList.add('cumplida'); sonar('racha'); }
    }
    linea.textContent = azar(ta('po.maia').length ? ta('po.maia') : [t('po.titulo')]);
    reiniciarClase(el.querySelector('.po-maia .rk-reaccion-maia'), 'rebota');
    obtenerOficina().then(d => { if (d && d.oficina) cobrarBonos(d.oficina); }); // copia local al día + bonos alcanzados
  })();
}

// Racha: primera agenda del día. Mantiene (2+ días), arranca (primer día) o vuelve (la había perdido).
// Número que sube, franja de los últimos 7 días y el de hoy que se marca con un sello.
function pantallaPremioRacha({ alSeguir, fin }) {
  const dias = rachaDias(), mejor = mejorRacha(), total = diasPresentes();
  const tipo = dias > 1 ? 'sigue' : total <= 1 ? 'primera' : 'vuelve';
  const cal = calendarioAsistencia();
  const iHoy = cal.findIndex(c => c.estado === 'hoy' || c.estado === 'pendiente');
  const semana = (iHoy >= 6 ? cal.slice(iHoy - 6, iHoy + 1) : cal.slice(0, 7));
  const letras = ta('dia.letras');
  const dowHoy = (new Date().getDay() + 6) % 7;
  const letrasSemana = Array.from({ length: 7 }, (_, k) => letras[(dowHoy - 6 + k + 7) % 7]);
  const chispas = Array.from({ length: 10 }, (_, k) => `<i style="--a:${k * 36}deg"></i>`).join('');
  const el = montar(`
    <div class="pr-centro">
      <div class="pr-insignia pop" style="--del:120ms"><span class="racha-insignia">${ICONO.check}<span class="racha-chispas" aria-hidden="true">${chispas}</span></span></div>
      <b class="pr-num">${Math.max(0, dias - 1)}</b>
      <span class="pr-txt">${tn('racha.sinFaltar', dias)}</span>
      <h1 class="pr-titulo sube" style="--del:300ms">${t('pr.' + tipo + '.t', { n: dias })}</h1>
      <p class="pr-sub sube" style="--del:380ms">${esc(t('pr.' + tipo + '.s', { m: tn('racha.dia', mejor, { n: mejor }) }))}</p>
      <section class="tarjeta-gris asistencia pr-semana sube" style="--del:460ms">
        <div class="asistencia-grilla">${letrasSemana.map(l => `<b>${l}</b>`).join('')}${semana.map((c, k) => `<span class="dia dia-${k === 6 ? 'pendiente' : c.estado}${k === 6 ? ' pr-hoy' : ''}">${c.dia}</span>`).join('')}</div>
      </section>
    </div>
    ${botonesPremio(alSeguir, fin)}`, 'premio-racha');
  conectarBotonesPremio(el, alSeguir, fin);
  const ctl = lineaDeTiempo();
  limpiezas.push(() => ctl.saltar());
  el.addEventListener('pointerdown', ev => { if (!ev.target.closest('button')) ctl.saltar(); });
  ctl.despues(movimientoReducido() ? 0 : 750, () => {
    const hoy = el.querySelector('.pr-hoy');
    if (hoy) { hoy.className = 'dia dia-hoy pr-hoy'; reiniciarClase(hoy, 'marca'); }
    sonar('sello'); vibrar('medio');
  });
  ctl.despues(movimientoReducido() ? 0 : 1050, () => {
    const num = el.querySelector('.pr-num');
    reiniciarClase(el.querySelector('.racha-insignia'), 'estalla');
    sonar('racha'); vibrar('exito');
    contarNumero(num, dias, 420, { desde: Math.max(0, dias - 1), tic: false, ctl }).then(() => reiniciarClase(num, 'remata'));
  });
}

// Asistencia de la oficina (pestaña Asistencia): días seguidos en que fichó toda la oficina, quién fichó hoy
// y un café para el que falta. Solo con oficina de 2+ personas. of.completa: lo calcula el servidor.
// Resumen de la asistencia arriba de la lista de la oficina: días con la oficina completa y quiénes ficharon hoy
// Resumen del legajo propio que ven los demás en la ficha (se manda con cada agenda aprobada).
function fichaPropia() {
  const ms = mundos();
  let sellos = 0, agendas = 0;
  ms.forEach(m => m.niveles.forEach(nv => { const e = estrellasDe(nv.id); sellos += e; if (e) agendas++; }));
  return { sinFaltar: rachaDias(), semana: ultimos7(), dias: diasPresentes(), sellos, agendas, kpi: kpiTotal(), desde: primerDia(),
    logros: estadoLogros(ms).filter(l => l.ok).map(l => l.id) };
}

function resumenAsistenciaHTML(of) {
  const vino = m => (m.esVos ? presenteHoy() : !!(m.hoy || (m.ficha && m.ficha.hoy)));
  const n = of.completa || 0;
  const total = of.miembros.length;
  const faltan = of.miembros.filter(m => !vino(m));
  const hoy = total - faltan.length;
  const pct = Math.round(hoy / Math.max(1, total) * 100);
  const nombres = faltan.map(m => (m.esVos ? t('aof.vosMin') : m.nombre));
  const quien = nombres.length <= 2 ? nombres.join(t('aof.y')) : t('aof.yMas', { a: nombres.slice(0, 2).join(', '), n: nombres.length - 2 });
  return `<section class="of-resumen">
      <div class="of-res-num"><b>${fmtNum(n)}</b><span>${tn('aof.dias', n)}</span></div>
      <div class="of-res-hoy">
        <div class="barra of-barra" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"><i style="width:${pct}%"></i></div>
        <span><b>${hoy}</b>/${total}</span>
      </div>
      <p>${faltan.length ? esc(tn('aof.faltanHoy', faltan.length, { q: quien })) + ' ' + t('aof.regla', { n: n + 1 }) : t('aof.todos')}</p>
    </section>`;
}
function asistenciaOficinaHTML(datos, { enOficina = false } = {}) {
  if (!tieneEquipo(datos)) return '';
  const of = datos.oficina;
  const yo = perfil();
  const vino = m => (m.esVos ? presenteHoy() : !!(m.hoy || (m.ficha && m.ficha.hoy)));
  const n = of.completa || 0;
  const todos = of.miembros.every(vino);
  const MAX_FICHAS = 10;
  const lista = of.miembros.length > MAX_FICHAS ? of.miembros.slice(0, MAX_FICHAS - 1) : of.miembros;
  const resto = of.miembros.length - lista.length;
  const filas = lista.map(m => {
    const bloq = !m.esVos && estaBloqueado(claveJugador(m));
    const ok = vino(m);
    let accion = `<small class="ao-estado ok">${t('aof.ficho')}</small>`;
    if (!ok && m.esVos) accion = `<button class="ao-chip ao-fichar">${t('aof.fichar')}</button>`;
    else if (!ok && bloq) accion = `<small class="ao-estado">${t('aof.falta')}</small>`;
    else if (!ok) accion = cafeEnviadoHoy(m.id) ? `<small class="ao-estado">${t('aof.cafeOk')}</small>` : `<button class="ao-chip ao-cafe" data-id="${esc(String(m.id))}">${ICO_CAFE}${t('aof.cafe')}</button>`;
    const av = `<span class="rk-av-hoy">${bloq ? avatarHTML('maia', 46) : avatarHTML(m.esVos ? yo.avatar : m.avatar, 46, { marco: m.esVos ? yo.marco : m.marco })}${ok ? `<i class="hoy-ok">${ICONO.check}</i>` : ''}</span>`;
    return `<li class="ao-ficha ${ok ? 'vino' : 'falta'}">
        ${m.esVos ? `<span class="ao-cara">${av}</span>` : `<button class="ao-cara" data-id="${esc(String(m.id))}" aria-label="${esc(bloq ? t('mod.bloqueadoNombre') : m.nombre)}">${av}</button>`}
        <b>${esc(m.esVos ? t('aof.vos') : bloq ? t('mod.bloqueadoNombre') : m.nombre)}</b>
        ${accion}
      </li>`;
  }).join('') + (resto > 0 ? `<li class="ao-ficha"><button class="ao-cara ao-resto" aria-label="${t('oficina.pestana')}">+${resto}</button></li>` : '');
  const corto = of.corto && of.corto.nombre ? t('aof.corto', { n: of.corto.nombre, f: fechaCorta(new Date(of.corto.fecha + 'T12:00:00')) }) : '';
  return `
    <section class="tarjeta-gris asistencia-of sube" style="--del:380ms">
      <div class="asistencia-cab"><span>${t(enOficina ? 'aof.cabHoy' : 'aof.cab')}</span>${enOficina ? '' : `<span>${esc(nombreNivelOficina(of.nivel))}</span>`}</div>
      <div class="ao-total"><b>${fmtNum(n)}</b><span>${tn('aof.dias', n)}</span></div>
      <p class="ao-regla">${t(todos ? 'aof.todos' : 'aof.regla', { n: n + 1 })}</p>
      <ul class="ao-grilla">${filas}</ul>
      ${corto ? `<p class="ao-corto">${esc(corto)}</p>` : ''}
    </section>`;
}
function conectarAsistenciaOficina(el) {
  const f = el.querySelector('.ao-fichar');
  if (f) f.addEventListener('click', () => { sonar('tap'); const s = siguientePendiente(mundos()); entrarANivel(s.mi, s.ni); });
  const r = el.querySelector('.ao-resto');
  if (r) r.addEventListener('click', () => { sonar('tap'); pantallaOficina(); });
  el.querySelectorAll('.ao-cara[data-id]').forEach(bt => bt.addEventListener('click', () => {
    const datos = oficinaCache();
    const m = datos && datos.oficina && datos.oficina.miembros.find(x => String(x.id) === bt.dataset.id);
    if (!m) return;
    sonar('tap'); vibrar('tap');
    abrirFichaMiembro(m, () => { const of2 = oficinaCache(); if (el.querySelector('.ao-slot')) { pantallaOficinaTab(); return; } const sec = el.querySelector('.asistencia-of'); if (sec) { sec.outerHTML = asistenciaOficinaHTML(of2).replace(' sube"', '"'); conectarAsistenciaOficina(el); } });
  }));
  el.querySelectorAll('.ao-cafe').forEach(b => b.addEventListener('click', async () => {
    const datos = oficinaCache();
    const m = datos && datos.oficina && datos.oficina.miembros.find(x => String(x.id) === b.dataset.id);
    if (!m) return;
    b.disabled = true;
    const ok = await mandarCafe(m.id);
    if (!ok) { b.disabled = false; sonar('error'); aviso(t('cod.error')); return; }
    sonar('sello'); vibrar('exito');
    aviso(t('cafe.enviadoAviso', { n: m.nombre }));
    const sec = el.querySelector('.asistencia-of');
    if (sec) { sec.outerHTML = asistenciaOficinaHTML(oficinaCache(), { enOficina: !!el.querySelector('.ao-slot') }).replace(' sube"', '"'); conectarAsistenciaOficina(el); }
  }));
}

// ---------- LEGAJO (credencial de empleado) ----------
// Credencial con clip, foto (avatar + marco), N° de legajo, nombre (lápiz → Editar credencial),
// liga, fecha de ingreso y código de barras; 2×2 de datos y los logros (6 a la vista, VER TODOS → hoja).
function fechaCorta(f) { return t('fecha', { d: f.getDate(), m: ta('meses')[f.getMonth()], y: f.getFullYear() }); }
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

// ---------- Premios que se desbloquean: foto de legajo, pistas y títulos ----------
const REQ_LOGRO = { 'racha-7': 'Racha 7 días', 'empleado-del-mes': 'Empleado del mes', ascenso: 'Subir de liga', 'piso-completo': 'Piso completo', madrugador: 'Madrugador', 'horas-extra': 'Horas extra' };
function premiosDe(req) {
  const out = [];
  ['animo', 'ropa', 'accCabeza', 'accCuerpo', 'fondo'].forEach(campo => CAT_H[campo].forEach(([k, n, r]) => {
    if (r === req && !(campo === 'fondo' && PISOS_FONDO.includes(k))) out.push({ campo, valor: k, nombre: nombreOpcion(campo, k, n) });
  }));
  return out;
}
function premiosDivision(nivel) {
  const l = premiosDe(nivel);
  l.push({ campo: 'pista', nombre: t('pz.pista') });
  return l;
}
function premiosLogro(id) {
  const l = REQ_LOGRO[id] ? premiosDe(REQ_LOGRO[id]) : [];
  l.push({ campo: 'titulo', tituloId: 'l:' + id, nombre: t('titulo.' + id) });
  return l;
}
function premioHTML(p, k = 0) {
  const yo = perfil();
  const base = esHumano(yo.avatar) ? decodificarHumano(yo.avatar) : Object.assign({}, HUMANO_BASE);
  let fig;
  if (p.campo === 'fondo') fig = fondoSVG(p.valor);
  else if (p.campo === 'pista') fig = `<span class="pz-ico">${ICONO.pista}</span>`;
  else if (p.campo === 'titulo') fig = `<span class="pz-ico pz-ico-tit">${ICONO.memo}</span>`;
  else fig = fondoSVG('crema') + humanoArte(Object.assign({}, base, { [p.campo]: p.valor }), 64);
  return `<div class="pz pop" style="--del:${450 + k * 90}ms"><span class="pz-fig">${fig}</span><b>${esc(p.campo === 'titulo' ? '«' + p.nombre + '»' : p.nombre)}</b><small>${t('pz.tipo.' + p.campo)}</small></div>`;
}
// Logro con premio: después del aviso de arriba, una hoja con la insignia y lo que se ganó.
function modalPremioLogro(l) {
  const premios = premiosLogro(l.id);
  if (!premios.length) return Promise.resolve();
  const probar = premios.some(x => !['pista', 'titulo'].includes(x.campo));
  return new Promise(resolver => {
    const chispas = Array.from({ length: 10 }, (_, k) => `<i style="--a:${k * 36}deg"></i>`).join('');
    const md = abrirModal(`
      <div class="hoja-centro liga-resultado pz-logro">
        <span class="logro-toast-ico pz-insignia pop estalla" style="--c:${l.color};--del:120ms">${iconoLogro(l.ico)}<span class="racha-chispas" aria-hidden="true">${chispas}</span></span>
        <p class="etiqueta">${t('logro.desbloqueado')}</p>
        <h2 class="liga-resultado-titulo">${esc(l.nombre)}</h2>
        <p class="memo-texto">${esc(l.desc)}</p>
        <p class="etiqueta pz-cab">${t('pz.desbloqueaste')}</p>
        <div class="pz-grilla">${premios.map(premioHTML).join('')}</div>
        ${probar ? `<div class="botones"><button class="boton boton-primario probar">${t('pz.probar')}</button><button class="boton boton-fantasma ok">${t('pz.ahoraNo')}</button></div>`
          : `<button class="boton boton-primario ok">${t('entendido')}</button>`}
      </div>`);
    sonar('ascenso'); vibrar('exito');
    marcarPremiosVistos(premios.map(idPremio));
    md.capa.querySelector('.ok').addEventListener('click', () => { md.cerrar(); resolver(); });
    const pb = md.capa.querySelector('.probar');
    if (pb) pb.addEventListener('click', () => { sonar('tap'); md.cerrar(); setTimeout(() => { abrirEditarCredencial(); resolver(); }, 260); });
  });
}
// Id estable de un premio para recordar cuáles ya se anunciaron
const idPremio = p => p.campo === 'titulo' ? 't:' + p.tituloId : p.campo + ':' + p.valor;
// Todo lo que ya ganaste y que no se anunció: premios especiales, fondos de pisos y títulos.
function premiosGanados() {
  const ms = mundos(), out = [];
  const pisoMax = Math.max(perfil().pisoMax || 0, (oficinaCache() && oficinaCache().oficina && oficinaCache().oficina.nivel) || 0);
  ['animo', 'ropa', 'accCabeza', 'accCuerpo', 'fondo'].forEach(campo => CAT_H[campo].forEach(([k, n, r]) => {
    const piso = campo === 'fondo' ? PISOS_FONDO.indexOf(k) : -1;
    const gana = piso > 0 ? piso <= pisoMax : typeof r === 'string' && requisitoCumplido(r, ms);
    if (gana) out.push({ campo, valor: k, nombre: nombreOpcion(campo, k, n) });
  }));
  titulosGanados().forEach(x => out.push({ campo: 'titulo', tituloId: x.id, nombre: x.nombre }));
  return out;
}
// «Nuevo en tu legajo»: una hoja con lo ganado que todavía no viste (la primera vez, todo lo que ya tenías).
function avisarPremiosNuevos() {
  if (modalesAbiertos.length || document.querySelector('.capa, .of-tour')) return;
  const vistos = new Set(premiosVistos() || []);
  const nuevos = premiosGanados().filter(p => !vistos.has(idPremio(p)));
  if (!nuevos.length) return;
  const muestra = nuevos.slice(0, 9);
  const probar = nuevos.some(x => x.campo !== 'titulo');
  const md = abrirModal(`
    <div class="hoja-centro liga-resultado pz-logro">
      <div class="liga-resultado-arte">${maia('feliz', '', 88)}</div>
      <p class="etiqueta">${t('pz.nuevoCab')}</p>
      <h2 class="liga-resultado-titulo">${t('pz.nuevoTit')}</h2>
      <div class="pz-grilla">${muestra.map(premioHTML).join('')}</div>
      ${nuevos.length > muestra.length ? `<p class="memo-texto">${t('pz.yMas', { n: nuevos.length - muestra.length })}</p>` : ''}
      ${probar ? `<div class="botones"><button class="boton boton-primario probar">${t('pz.probar')}</button><button class="boton boton-fantasma ok">${t('pz.ahoraNo')}</button></div>`
        : `<button class="boton boton-primario ok">${t('entendido')}</button>`}
    </div>`);
  sonar('ascenso'); vibrar('exito');
  marcarPremiosVistos(nuevos.map(idPremio));
  md.capa.querySelector('.ok').addEventListener('click', () => md.cerrar());
  const pb = md.capa.querySelector('.probar');
  if (pb) pb.addEventListener('click', () => { sonar('tap'); md.cerrar(); setTimeout(abrirEditarCredencial, 260); });
}
// Después de los avisos de logro: la hoja de premio de cada logro nuevo y, al final, lo demás que se ganó.
let logrosConPremio = [];
async function premiosTrasLogros() {
  while (logrosConPremio.length) {
    if (modalesAbiertos.length) { setTimeout(premiosTrasLogros, 1500); return; }
    await modalPremioLogro(logrosConPremio.shift());
  }
  setTimeout(avisarPremiosNuevos, 300);
}
// Vista previa: botones para ver las pantallas de premios sin jugar (no existe en las apps)
if (typeof window !== 'undefined' && window.__PREVIEW) {
  window.__verPremios = {
    liga: n => modalResultadoLiga({ tipo: 'ascenso', de: DIVISIONES[Math.max(0, n - 1)].id, a: DIVISIONES[n].id, puesto: 2 }),
    logro: id => { const l = estadoLogros(mundos()).find(x => x.id === id); if (l) modalPremioLogro(l); },
    oficina: () => mostrarCierreDemo(0)
  };
}

function logroHTML(l, k = 0) {
  return `<div class="logro ${l.ok ? 'ok' : 'bloq'} pop" style="--c:${l.color};--del:${300 + k * 60}ms">
      <span class="logro-ico">${iconoLogro(l.ico, l.ok ? '#FFF' : '#B8BACB')}</span>
      <b>${esc(l.nombre)}</b>
      ${l.ok ? '' : `<small>${l.actual}/${l.meta}</small>`}
    </div>`;
}

// Logro desbloqueado: la tarjeta cae de arriba con resorte, la insignia entra volando con rebote,
// un brillo la cruza y salta una ráfaga de chispas (~1,1 s cada uno). Si hay varios, se encadenan
// rápido y se apilan (la anterior se va hacia atrás). Tocar la tarjeta la adelanta. Nunca tapa el botón.
let colaLogros = [], mostrandoLogro = false, logroActual = null;
const ESTADA_LOGRO = 1150, SOLAPE_LOGRO = 620;
function festejarLogros() {
  const nuevos = revisarLogros(mundos());
  if (!nuevos.length) { if (!mostrandoLogro) setTimeout(avisarPremiosNuevos, 600); return; }
  logrosConPremio.push(...nuevos);
  colaLogros.push(...nuevos);
  if (!mostrandoLogro) siguienteLogro();
}
function siguienteLogro() {
  const l = colaLogros.shift();
  if (!l) { mostrandoLogro = false; setTimeout(premiosTrasLogros, 500); return; }
  mostrandoLogro = true;
  const quieto = movimientoReducido();
  if (logroActual) logroActual.atras();
  const toast = document.createElement('div');
  toast.className = 'logro-toast';
  toast.setAttribute('role', 'status');
  const chispas = Array.from({ length: 10 }, (_, k) => `<i style="--a:${k * 36}deg"></i>`).join('');
  toast.innerHTML = `<span class="logro-toast-ico" style="--c:${l.color}">${iconoLogro(l.ico)}<span class="racha-chispas" aria-hidden="true">${chispas}</span></span>
    <div><span class="logro-toast-rot">${t('logro.desbloqueado')}</span><b>${esc(l.nombre)}</b><small>${esc(l.desc)}</small></div>
    <i class="logro-brillo" aria-hidden="true"></i>`;
  document.body.appendChild(toast);
  const ico = toast.querySelector('.logro-toast-ico');
  let fuera = false, tSig = null, tSale = null;
  const salir = (rapido = false) => {
    if (fuera) return;
    fuera = true;
    clearTimeout(tSale);
    toast.style.pointerEvents = 'none';
    const a = toast.animate([{ opacity: 1 }, { transform: 'translate3d(-50%,-24px,0) scale(.96)', opacity: 0 }],
      { duration: rapido ? 140 : 220, easing: 'cubic-bezier(.4,0,1,1)', fill: 'forwards' });
    a.onfinish = () => toast.remove();
  };
  const seguir = () => { clearTimeout(tSig); tSig = null; siguienteLogro(); };
  logroActual = {
    atras: () => { // otro logro entra encima: este se va hacia atrás y se apaga
      toast.classList.add('atras');
      setTimeout(() => salir(), 260);
    }
  };
  if (quieto) {
    toast.classList.add('visible');
    sonar('logro'); vibrar('exito');
    tSale = setTimeout(salir, 1800);
    tSig = setTimeout(seguir, 1900);
  } else {
    // Tarjeta: cae con resorte (sobre el transform de base -50% en X)
    toast.animate(resorteKF(v => `translate3d(-50%,${(-130 + 130 * v).toFixed(1)}%,0) scale(${(0.9 + 0.1 * v).toFixed(3)})`, { ms: 520, zeta: 0.55 }),
      { duration: 520, fill: 'backwards' });
    toast.classList.add('visible');
    // Insignia: entra volando y girando, se pasa de tamaño y rebota
    ico.animate(resorteKF(v => `translate3d(${(-26 * (1 - v)).toFixed(1)}px,0,0) rotate(${(-35 * (1 - v)).toFixed(1)}deg) scale(${(0.2 + 0.8 * v).toFixed(3)})`, { ms: 620, zeta: 0.38 }),
      { duration: 620, delay: 70, fill: 'backwards' });
    setTimeout(() => { if (!fuera) { sonar('logro'); vibrar('exito'); ico.classList.add('estalla'); toast.classList.add('brilla'); } }, 150);
    tSale = setTimeout(salir, ESTADA_LOGRO);
    tSig = setTimeout(seguir, colaLogros.length ? SOLAPE_LOGRO : ESTADA_LOGRO + 120);
  }
  // Tocar la tarjeta: se va ya y entra el siguiente
  toast.addEventListener('pointerdown', ev => { ev.stopPropagation(); salir(true); if (tSig) { clearTimeout(tSig); setTimeout(seguir, 90); } });
}

function pantallaPerfil() {
  const ms = mundos();
  let sellos = 0, hechas = 0;
  ms.forEach(m => m.niveles.forEach(nv => { const e = estrellasDe(nv.id); sellos += e; if (e) hechas++; }));
  const yo = perfil();
  const logros = estadoLogros(ms);
  const ganados = logros.filter(l => l.ok).length;
  const vista = logros.slice().sort((a, b) => (b.ok - a.ok) || (a.ok ? 0 : b.actual / b.meta - a.actual / a.meta)).slice(0, 8);
  const cal = calendarioAsistencia();
  const iHoy = cal.findIndex(c => c.estado === 'hoy' || c.estado === 'pendiente');
  const semanaActual = cal.slice(iHoy - 6, iHoy + 1);
  const letras = ta('dia.letras');
  const dowHoy = (new Date().getDay() + 6) % 7;
  const letrasSemana = Array.from({ length: 7 }, (_, k) => letras[(dowHoy - 6 + k + 7) % 7]);
  const dato = (clase, ico, valor, rotulo, k) => `
    <div class="perfil-dato ${clase} pop" style="--del:${180 + k * 60}ms">
      <span class="perfil-ico">${ico}</span>
      <b>${valor}</b><span>${rotulo}</span>
    </div>`;
  const el = montar(`
    <header class="perfil-cab sube">
      <span class="etiqueta">${t('rrhh')} · ${t('perfil.expediente')}</span>
      <h1>${t('perfil.titulo')}</h1>
    </header>
    <section class="credencial sube" style="--del:80ms" aria-label="${t('perfil.credencial')}">
      <span class="cred-clip" aria-hidden="true"><i></i></span>
      <div class="cred-fila">
        <button class="cred-foto" aria-label="${t('fl.editar')}">${avatarHTML(yo.avatar, 92, { marco: yo.marco })}<span class="cred-foto-lapiz" aria-hidden="true">${ICONO.lapiz}</span></button>
        <div class="cred-datos">
          <span class="cred-num">${t('perfil.legajoN', { n: numeroLegajo() })}</span>
          <div class="cred-nombre"><b>${esc(nombreMostrado(yo.nombre))}</b><button class="cred-editar" aria-label="${t('perfil.editar')}">${ICONO.lapiz}</button></div>
          <button class="cred-titulo ${yo.titulo ? '' : 'vacio'}">${yo.titulo ? esc(nombreTitulo(yo.titulo)) : t('tit.elegir')}</button>
          <span class="cred-liga">${t('perfil.liga', { div: '…' })}</span>
          <span class="cred-ingreso">${t('perfil.ingreso', { f: fechaIngreso() })}</span>
        </div>
      </div>
      ${codigoBarras(numeroLegajo())}
    </section>
    <section class="tarjeta-gris asistencia leg-asis sube" style="--del:140ms">
      <div class="leg-asis-cab">
        <span class="racha-insignia">${ICONO.check}</span>
        <div class="fh-asist-txt"><b>${fmtNum(rachaDias())}</b><span>${tn('racha.sinFaltar', rachaDias())}</span></div>
        <span class="racha-mejor">${t('racha.mejor', { d: tn('racha.dia', mejorRacha(), { n: mejorRacha() }) })}</span>
      </div>
      <div class="asistencia-cab"><span>${t('leg.semana')}</span><span>${t('leg.semanaN', { n: semanaActual.filter(c => c.estado === 'presente' || c.estado === 'hoy').length })}</span></div>
      <div class="asistencia-grilla">${letrasSemana.map(l => `<b>${l}</b>`).join('')}${semanaActual.map((c, k) => `<span class="dia dia-${c.estado} pop" style="--del:${200 + k * 14}ms">${c.dia}</span>`).join('')}</div>
    </section>
    <section class="perfil-datos">
      ${dato('d-sellos', ICONO.estrella, sellos, t('perfil.sellos'), 0)}
      ${dato('d-agendas', ICONO.calendario, hechas, tn('perfil.agendas', hechas), 1)}
      ${dato('d-racha', ICONO.check, fmtNum(diasPresentes()), t('ficha.dias'), 2)}
      ${dato('d-kpi', ICONO.rayo, fmtNum(kpiTotal()), t('perfil.productividad'), 3)}
    </section>
    <div class="logros-cab sube" style="--del:260ms"><span>${t('perfil.logros', { a: ganados, b: logros.length })}</span><button class="ver-todos">${t('perfil.verTodos')}</button></div>
    <section class="logros-grilla" aria-label="${t('perfil.logrosAria')}">${vista.map(logroHTML).join('')}</section>`, 'perfil', { pestana: 'legajo' });
  let vivo = true;
  limpiezas.push(() => { vivo = false; });
  el.querySelector('.cred-editar').addEventListener('click', abrirEditarCredencial);
  el.querySelector('.cred-foto').addEventListener('click', abrirEditarCredencial);
  el.querySelector('.ver-todos').addEventListener('click', abrirLogros);
  el.querySelector('.cred-titulo').addEventListener('click', () => { sonar('tap'); abrirTitulos(() => {
    const b = el.querySelector('.cred-titulo'), id = perfil().titulo;
    b.classList.toggle('vacio', !id); b.textContent = id ? nombreTitulo(id) : t('tit.elegir');
  }); });
  if (politicaFotoPendiente()) setTimeout(() => { if (vivo && !modalesAbiertos.length) abrirPoliticaFoto(); }, 500);
  obtenerOficina().then(datos => {
    if (!vivo || !datos) return;
    revisarOficina(datos);
  });
  obtenerLiga().then(liga => {
    if (!vivo) return;
    notarDivision(liga.division.nivel);
    el.querySelector('.cred-liga').textContent = t('perfil.liga', { div: nombreDivisionId(liga.division.id, liga.division.nombre) });
    // el servidor puede haber asignado otro N° de legajo (ranking.js lo guarda en el perfil)
    const num = el.querySelector('.cred-num');
    if (num && num.textContent !== t('perfil.legajoN', { n: numeroLegajo() })) {
      num.textContent = t('perfil.legajoN', { n: numeroLegajo() });
      const bc = el.querySelector('.cred-barras');
      if (bc) bc.outerHTML = codigoBarras(numeroLegajo());
    }
    festejarLogros();
  }).catch(() => {});
}

function abrirLogros() {
  const logros = estadoLogros(mundos());
  const ganados = logros.filter(l => l.ok).length;
  const m = abrirModal(`
    <div class="logros-hoja">
      <div class="logros-hoja-cab"><div><h2>${t('perfil.logrosAria')}</h2><span>${t('perfil.ganados', { a: ganados, b: logros.length })}</span></div>
        <button class="boton-cerrar" aria-label="${t('cerrar')}">${ICONO.cerrar}</button></div>
      <ul class="logros-lista">
        ${logros.map((l, k) => `<li class="logro-fila ${l.ok ? 'ok' : 'bloq'} sube" style="--c:${l.color};--del:${60 + k * 35}ms">
          <span class="logro-ico">${iconoLogro(l.ico, l.ok ? '#FFF' : '#B8BACB')}</span>
          <div><b>${esc(l.nombre)}</b><span>${esc(l.desc)}</span>
            ${l.ok ? '' : `<span class="logro-barra"><i style="--p:${(100 * l.actual / l.meta).toFixed(1)}%"></i></span>`}</div>
          <span class="logro-estado">${l.ok ? ICONO.check : `${l.actual}/${l.meta}`}</span>
        </li>`).join('')}
      </ul>
    </div>`, 'modal-logros', { hoja: true });
  m.capa.querySelector('.boton-cerrar').addEventListener('click', () => { sonar('tap'); m.cerrar(); });
}

// ---------- Editar credencial (lápiz) ----------
// Foto de legajo armable (humanos v4): vista con fondo, nombre, pestañas con íconos por categoría,
// grillas de opciones con candado (división, racha o evento) y GUARDAR. Los marcos siguen ganándose con la liga.
const ED_ICO = {
  piel: '<path d="M5 8 Q5 4 12 4 Q19 4 19 8 V14 Q19 20 12 20 Q5 20 5 14Z"/>',
  pelo: '<path d="M5 13 Q4 4 12 4 Q20 4 19 13"/><path d="M8 8 Q12 11 16 8"/>',
  cara: '<rect x="4" y="4" width="16" height="16" rx="6"/><path d="M9 10v1M15 10v1M9 15q3 2 6 0"/>',
  vello: '<path d="M5 11 Q7 18 12 18 Q17 18 19 11"/><path d="M8 13 Q12 10 16 13"/>',
  ropa: '<path d="M8 4 L4 7 L6 11 L8 10 V20 H16 V10 L18 11 L20 7 L16 4 Q12 7 8 4Z"/>',
  acc: '<rect x="3" y="9" width="7" height="6" rx="2.5"/><rect x="14" y="9" width="7" height="6" rx="2.5"/><path d="M10 11h4"/>',
  fondo: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M4 16l5-5 4 4 3-3 4 4"/>',
};
const ED_CATS = ['piel', 'pelo', 'cara', 'vello', 'ropa', 'acc', 'fondo'];
// Requisitos de desbloqueo que no son una división (textos en i18n: req.*)
const REQ_KEYS = { 'Racha 7 días': 'racha7', 'Racha 14 días': 'racha14', 'Racha 30 días': 'racha30', 'Evaluación 3 sellos': 'eval3', 'Evento de diciembre': 'diciembre',
  'Empleado del mes': 'empleado', '10 agendas sin error': 'agendas10', 'Madrugador': 'madrugador', 'Horas extra': 'horasExtra', 'Subir de liga': 'subirLiga', 'Piso completo': 'pisoCompleto' };
const PISOS_FONDO = ['subsuelo', 'piso', 'openspace', 'ventana', 'gerencia', 'directorio', 'penthouse'];
// Nombre de una opción de la foto (aria-label): los pisos usan el nombre del piso de la oficina
const nombreOpcion = (campo, id, def) => campo === 'fondo' && PISOS_FONDO.includes(id) ? nombreNivelOficina(PISOS_FONDO.indexOf(id)) : tx('h.' + campo + '.' + id, def);
const icoEd = k => `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ED_ICO[k]}</svg>`;

// Bienvenida de RR.HH.: MAIA pide la foto de legajo (una vez, mientras no haya foto armada)
const CLAVE_POLITICA = 'human.politicaFoto.v1';
function politicaFotoPendiente() {
  // Después de la primera agenda aprobada (no en la bienvenida ni en el tutorial)
  try { return agendasGanadas() >= 1 && !esHumano(perfil().avatar) && !sessionStorage.getItem(CLAVE_POLITICA); } catch (e) { return false; }
}
// alTerminar: se llama cuando se cierra la circular, o el editor si eligió armar la foto (para seguir el flujo).
function abrirPoliticaFoto(alTerminar = null) {
  try { sessionStorage.setItem(CLAVE_POLITICA, '1'); } catch (e) { /* nada */ }
  const m = abrirModal(`
    <div class="politica-foto">
      <div class="pf-maia">${maiaCuerpo('hablando', 150, true)}</div>
      <span class="etiqueta">${t('rrhh')} · ${t('pf.etiqueta')}</span>
      <h2>${t('pf.titulo')}</h2>
      <p>${t('pf.texto')}</p>
      <button class="boton boton-primario pf-armar">${t('pf.armar')}</button>
      <button class="boton-texto pf-luego">${t('pf.luego')}</button>
    </div>`, 'modal-politica', { hoja: true });
  let eligio = false;
  const alCerrarse = (capa, fn) => { const iv = setInterval(() => { if (!capa.isConnected) { clearInterval(iv); fn(); } }, 250); };
  m.capa.querySelector('.pf-armar').addEventListener('click', () => {
    eligio = true; m.cerrar();
    setTimeout(() => { const ed = abrirEditarCredencial(); if (alTerminar && ed) alCerrarse(ed.capa, () => setTimeout(alTerminar, 300)); }, 260);
  });
  m.capa.querySelector('.pf-luego').addEventListener('click', m.cerrar);
  if (alTerminar) alCerrarse(m.capa, () => { if (!eligio) alTerminar(); });
}

function abrirEditarCredencial() {
  const yo = perfil();
  let cfg = esHumano(yo.avatar) ? decodificarHumano(yo.avatar) : Object.assign({}, HUMANO_BASE);
  let pestana = 'pelo';
  const m = abrirModal(`
    <div class="editar-cred edh">
      <div class="editar-cab"><h2>${t('fl.titulo')}</h2><button class="boton-cerrar" aria-label="${t('cerrar')}">${ICONO.cerrar}</button></div>
      <div class="edh-vista"><span class="edh-fondo"></span><span class="edh-arte"></span></div>
      <label class="editar-nombre edh-nombre"><span>${t('editar.nombre')}</span>
        <span class="campo"><input type="text" maxlength="${NOMBRE_MAX}" value="${esc(nombreMostrado(yo.nombre))}" autocomplete="off" autocapitalize="words" spellcheck="false" aria-label="${t('editar.nombreAria')}">${ICONO.lapiz}</span>
      </label>
      <div class="editar-error" role="alert" hidden><span class="aviso-maia">${maiaMini('sospechosa')}</span><p>${t('editar.nombreInapropiado')}</p></div>
      <div class="edh-tabs" role="tablist">${ED_CATS.map(k => `<button role="tab" data-p="${k}" aria-label="${t('fl.cat.' + k)}" aria-selected="${k === pestana}">${icoEd(k)}</button>`).join('')}</div>
      <div class="edh-panel"></div>
      <button class="boton boton-primario guardar-cred">${t('editar.guardar')}</button>
    </div>`, 'modal-editar modal-edh', { hoja: true });
  const c = m.capa;
  const input = c.querySelector('input');
  const divMax = perfil().divisionMax || 0;
  // req: número = división mínima; texto = logro especial (racha, evento) todavía no ganado
  // número = división mínima de la Liga · 'piso:N' = piso de la oficina · texto = requisito especial (rachas, logros, evento)
  const pisoMax = Math.max(perfil().pisoMax || 0, (oficinaCache() && oficinaCache().oficina && oficinaCache().oficina.nivel) || 0);
  const fondoPuesto = esHumano(yo.avatar) ? decodificarHumano(yo.avatar).fondo : null;
  const bloqueo = req => {
    if (typeof req === 'string' && req.startsWith('piso:')) { const n = +req.slice(5); return n > pisoMax ? t('req.piso', { p: nombreNivelOficina(n) }) : ''; }
    if (typeof req === 'string') return requisitoCumplido(req, mundos()) ? '' : tx('req.' + REQ_KEYS[req], req);
    return req > divMax ? nombreDivision(DIVISIONES[req].id) : '';
  };
  const pintarVista = () => {
    c.querySelector('.edh-fondo').innerHTML = fondoSVG(cfg.fondo);
    c.querySelector('.edh-arte').innerHTML = humanoArte(cfg, 150);
  };
  const op = (campo, valor, interior, req, rotulo) => {
    const lock = bloqueo(req || 0), sel = cfg[campo] === valor;
    return `<button class="edh-op ${sel ? 'sel' : ''} ${lock ? 'bloq' : ''}" data-campo="${campo}" data-valor="${esc(String(valor))}" data-lock="${esc(lock)}" role="option" aria-selected="${sel}" aria-label="${esc(rotulo)}${lock ? ' · ' + esc(lock) : ''}">
      ${interior}${lock ? `<span class="edh-candado">${ICONO.candado}<small>${esc(lock)}</small></span>` : ''}</button>`;
  };
  const mini = (extra) => { const x = Object.assign({}, cfg, extra); return `<span class="edh-mini">${fondoSVG('crema')}${humanoArte(x, 50)}</span>`; };
  const seccion = (titulo, nota, items) => `<section class="edh-sec"><div class="edh-sec-cab"><b>${titulo}</b><span>${nota}</span></div><div class="edh-grilla">${items.join('')}</div></section>`;
  const opsArte = (campo, lista) => lista.map(([k, n, req]) => op(campo, k, mini({ [campo]: k }), req, nombreOpcion(campo, k, n)));
  const opsColor = (campo, cols) => cols.map((col, i) => op(campo, i, `<span class="edh-color" style="background:${col}"></span>`, 0, t('fl.color', { n: i + 1 })));
  const cargoYo = miCargo(), fondoCargo = cargoYo === 'gerente' ? 'gerencia' : (cargoPorId(cargoYo) || {}).fondo;
  // Fondos de pisos: se ganan con el piso más alto de tu oficina (el que ya tenías puesto no se pierde)
  const reqFondo = (k, req) => k === fondoCargo || k === fondoPuesto ? 0 : PISOS_FONDO.includes(k) ? 'piso:' + PISOS_FONDO.indexOf(k) : req;
  const opsFondo = lista => lista.map(([k, n, req]) => op('fondo', k, `<span class="edh-mini">${fondoSVG(k)}</span>${k === fondoCargo ? `<span class="edh-sello">${t('fl.tuCargo')}</span>` : ''}`, reqFondo(k, req), nombreOpcion('fondo', k, n)));
  const pintarPanel = () => {
    const P = pestana, s = [];
    const S = (k, nota, items) => seccion(t('fl.sec.' + k), t('fl.nota.' + nota), items);
    if (P === 'piel') s.push(S('piel', 'libre', opsColor('piel', COLORES_H.piel)));
    if (P === 'pelo') { s.push(S('peinado', 'libre', opsArte('peinado', CAT_H.peinado))); s.push(S('colorPelo', 'libre', opsColor('colorPelo', COLORES_H.pelo))); }
    if (P === 'cara') s.push(S('animo', 'liga', opsArte('animo', CAT_H.animo)));
    if (P === 'vello') s.push(S('vello', 'libre', opsArte('vello', CAT_H.vello)));
    if (P === 'ropa') { s.push(S('ropa', 'liga', opsArte('ropa', CAT_H.ropa))); if (cfg.ropa === 'estandar') s.push(S('colorCamisa', 'libre', opsColor('colorCamisa', COLORES_H.camisa))); }
    if (P === 'acc') { s.push(S('cabeza', 'rachas', opsArte('accCabeza', CAT_H.accCabeza))); s.push(S('cuerpo', 'rachas', opsArte('accCuerpo', CAT_H.accCuerpo))); }
    if (P === 'fondo') { s.push(S('lisos', 'libres', opsFondo(CAT_H.fondo.slice(0, 6)))); s.push(S('pisos', 'oficina', opsFondo(CAT_H.fondo.slice(6, 13)))); s.push(S('especiales', 'especiales', opsFondo(CAT_H.fondo.slice(13)))); }
    const panel = c.querySelector('.edh-panel');
    panel.innerHTML = s.join('');
    panel.scrollTop = 0;
  };
  pintarVista(); pintarPanel();
  c.querySelector('.edh-tabs').addEventListener('click', ev => {
    const b = ev.target.closest('[role="tab"]');
    if (!b || b.dataset.p === pestana) return;
    pestana = b.dataset.p;
    sonar('pestana'); vibrar('tap');
    c.querySelectorAll('.edh-tabs [role="tab"]').forEach(x => x.setAttribute('aria-selected', String(x === b)));
    pintarPanel();
  });
  c.querySelector('.edh-panel').addEventListener('click', ev => {
    const b = ev.target.closest('.edh-op');
    if (!b) return;
    if (b.classList.contains('bloq')) {
      reiniciarClase(b, 'sacude'); sonar('selloVacio'); vibrar('error');
      aviso(t('fl.desbloquea', { r: b.dataset.lock }));
      return;
    }
    const campo = b.dataset.campo, v = b.dataset.valor;
    cfg = Object.assign({}, cfg, { [campo]: ['piel', 'colorPelo', 'colorCamisa'].includes(campo) ? Number(v) : v });
    sonar('colocar', 'R'); vibrar('tap');
    pintarVista(); pintarPanel();
    reiniciarClase(c.querySelector('.edh-vista'), 'salta');
  });
  // El input no debe arrastrar la hoja
  input.addEventListener('pointerdown', ev => ev.stopPropagation());
  input.addEventListener('keydown', ev => { if (ev.key === 'Enter') input.blur(); });
  c.querySelector('.boton-cerrar').addEventListener('click', m.cerrar);
  // Filtro de RR.HH.: el mismo que usa el servidor (src/js/filtro-nombres.js), antes de mandar nada
  const error = c.querySelector('.editar-error');
  const rechazarNombre = () => {
    error.hidden = false;
    reiniciarClase(error, 'pop');
    reiniciarClase(c.querySelector('.editar-nombre .campo'), 'sacude');
    sonar('error'); vibrar('error');
  };
  input.addEventListener('input', () => { error.hidden = true; });
  c.querySelector('.guardar-cred').addEventListener('click', async ev => {
    const boton = ev.currentTarget;
    const antes = perfil();
    if (nombreInapropiado(input.value)) { rechazarNombre(); return; }
    const ahora = guardarCredencial({ nombre: input.value, avatar: codificarHumano(cfg), marco: 'ninguno' });
    if (ahora.nombre !== antes.nombre && ahora.nombre !== NOMBRE_DEFECTO) {
      // Nombre propio nuevo: el servidor confirma que no lo tiene otro jugador; si está en uso, se conserva el anterior.
      boton.disabled = true;
      const r = await sincronizarCredencial();
      boton.disabled = false;
      if (r === 'inapropiado') {
        guardarCredencial({ nombre: antes.nombre, avatar: antes.avatar, marco: antes.marco });
        rechazarNombre();
        return;
      }
      if (r === 'en-uso' || perfil().nombre !== ahora.nombre) {
        guardarCredencial({ nombre: antes.nombre, avatar: antes.avatar, marco: antes.marco });
        input.value = nombreMostrado(antes.nombre);
        sonar('error'); vibrar('error');
        aviso(t('editar.nombreEnUso'));
        return;
      }
    }
    sonar('sello'); vibrar('exito');
    m.cerrar();
    if (demoActivo()) mostrarCierreDemo(1500);
    if (pestanaActual === 'legajo') setTimeout(() => {
      pantallaPerfil();
      const f = raiz.querySelector('.pantalla:not(.saliendo) .cred-foto');
      if (f) reiniciarClase(f, 'salta');
    }, 120);
  });
  return m;
}
