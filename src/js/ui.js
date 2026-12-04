// Pantallas: inicio, onboarding, mapa, juego, victoria y racha (+ modales).
import { maia, maiaMini, maiaCara, ficha, logotipo, ICONO, sello } from './arte.js';
import {
  crearPartida, ciclar, cerrar, completa, sellosGanados,
  siguientePaso, aplicarPaso, pendientes, vaciarPendientes, azar, NOMBRE
} from './juego.js';
import { crearTablero, etiquetas } from './tablero.js';
import { mostrarAnuncio } from './anuncios.js';
import { obtenerTabla, registrarPuntos, calcularPuntos, formatoCierre } from './ranking.js';
import {
  estrellasDe, registrarVictoria, tutorialVisto, marcarTutorial, memoVisto, marcarMemo,
  mundoDesbloqueado, nivelDesbloqueado, siguientePendiente, sumarKPI,
  registrarDia, rachaDias, mejorRacha, calendarioAsistencia, presenteHoy
} from './progreso.js';
import {
  info, suscribirLegajo, sumarLlamado, reeducar, sumarOportunidad, legajoLleno, formatoCuenta, MAX_OPORTUNIDADES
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
  pantallaInicio();
  bienvenida();
  suscribirLegajo((_, recuperadas) => {
    if (recuperadas > 0) aviso(azar(D.frases.prescripcion));
  });
}

function montar(html, clase) {
  limpiezas.forEach(fn => { try { fn(); } catch (e) { /* nada */ } });
  limpiezas = [];
  document.querySelectorAll('.capa').forEach(c => c.remove());
  raiz.innerHTML = `<main class="pantalla ${clase}">${html}</main>`;
  window.scrollTo(0, 0);
  document.body.dataset.pantalla = clase.split(' ')[0];
  return raiz.firstElementChild;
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
function abrirModal(html, clase = '') {
  const capa = document.createElement('div');
  capa.className = 'capa capa-modal';
  capa.setAttribute('role', 'dialog');
  capa.setAttribute('aria-modal', 'true');
  capa.innerHTML = `<div class="modal ${clase}">${html}</div>`;
  document.body.appendChild(capa);
  requestAnimationFrame(() => capa.classList.add('visible'));
  const extras = [];
  const cerrarModal = () => {
    extras.forEach(fn => fn());
    capa.classList.remove('visible');
    setTimeout(() => capa.remove(), 260);
  };
  const caja = capa.querySelector('.modal');
  caja.tabIndex = -1;
  setTimeout(() => caja.focus({ preventScroll: true }), 60);
  return { capa, cerrar: cerrarModal, alCerrar: fn => extras.push(fn) };
}

// ---------- Legajo (3 oportunidades) ----------
function puntosLegajo(i) {
  let h = '';
  for (let k = 0; k < MAX_OPORTUNIDADES; k++) h += `<span class="punto-legajo ${k < i.llamados ? 'usado' : ''}"></span>`;
  return h;
}
function enlazarLegajo(el) {
  const pintar = (i) => {
    el.querySelectorAll('[data-legajo]').forEach(w => {
      const pts = w.querySelector('.legajo-puntos');
      if (pts && pts.dataset.n !== String(i.llamados)) {
        const antes = pts.dataset.n;
        pts.innerHTML = puntosLegajo(i);
        pts.dataset.n = i.llamados;
        if (antes !== undefined && +antes < i.llamados) { w.classList.remove('sacude'); void w.offsetWidth; w.classList.add('sacude'); }
      }
      const t = w.querySelector('.legajo-texto');
      if (t) t.textContent = i.vidas >= MAX_OPORTUNIDADES ? '' : formatoCuenta(i.ms);
      w.setAttribute('aria-label', `Legajo: ${i.llamados} llamados de atención de ${MAX_OPORTUNIDADES}`);
    });
  };
  pintar(info());
  limpiezas.push(suscribirLegajo(pintar));
  el.querySelectorAll('[data-legajo]').forEach(w => w.addEventListener('click', () => {
    const i = info();
    if (i.vidas >= MAX_OPORTUNIDADES) { aviso('Tu legajo está impecable. Por ahora.'); return; }
    modalReeducar();
  }));
}
const widgetLegajo = (extra = '') => `<button class="legajo ${extra}" data-legajo><span class="legajo-rotulo">LEGAJO</span><span class="legajo-puntos"></span><span class="legajo-texto"></span></button>`;

async function verReeducacion() {
  await mostrarAnuncio({
    titulo: 'Programa de Reeducación Laboral',
    subtitulo: 'Al terminar, tu legajo queda como nuevo',
    frase: azar(D.frases.pausaPublicitaria),
    recompensa: 'Recompensa: 3 oportunidades'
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
      <h2>Tu legajo tiene ${i.llamados} ${i.llamados === 1 ? 'observación' : 'observaciones'}</h2>
      <p class="texto">Se borra una cada 30 minutos. O podés reeducarte ahora con un video corto.</p>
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
      <p class="cuenta-regresiva">Próxima prescripción en <b class="cr"></b></p>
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
function bienvenida() {
  const s = document.createElement('div');
  s.className = 'bienvenida';
  s.setAttribute('aria-hidden', 'true');
  s.innerHTML = `<div class="bienvenida-cara">${maiaCara('', 'der')}</div><div class="bienvenida-carga"><i></i><i></i><i></i></div><div class="bienvenida-logo">HUMAIA<small> Inc.</small></div>`;
  document.body.appendChild(s);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = '#FFC83D';
  const dur = movimientoReducido() ? 600 : 1900;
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
    if (nuevo) pantallaOnboarding();
    else { const s = siguientePendiente(mundos()); entrarANivel(s.mi, s.ni); }
  });
  el.querySelector('.secundario').addEventListener('click', () => {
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
let pisoVisto = null; // piso que estaba mirando el jugador (para volver del ranking)

function pantallaMapa(pisoInicial) {
  const ms = mundos();
  const sig = siguientePendiente(ms);
  const totalSellos = ms.reduce((s, m) => s + m.niveles.reduce((a, nv) => a + estrellasDe(nv.id), 0), 0);
  const racha = rachaDias();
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
      const clase = actual ? 'actual' : est ? 'hecho' : ab ? 'abierto' : 'bloqueado';
      // El tamaño del tablero es sorpresa: las hechas muestran sus sellos y el resto solo el número.
      const pie = est && !actual ? `<span class="cal-sellos" aria-hidden="true">${ESTRELLA_MINI.repeat(est)}</span>` : '';
      return `<button class="cal-dia ${clase}" data-mundo="${mi}" data-nivel="${ni}" aria-label="Agenda ${nv.n}${est ? ', ' + est + ' sellos' : ''}${ab ? '' : ', bloqueada'}"><b>${nv.n}</b>${pie}</button>`;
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
      <div class="cal-maia">${maia(abierto ? 'hablando' : 'sospechosa', 'flota', 60)}<p class="burbuja cal-burbuja">${esc(linea)}</p></div>`;
  }

  const muchos = ms.length > 12;
  const el = montar(`
    <header class="mapa-barra">
      <div class="mapa-izq">
        <button class="pastilla pastilla-racha" aria-label="${racha} días sin faltar"><span class="punto-racha">${ICONO.check}</span>${racha}</button>
        <button class="pastilla pastilla-sellos" aria-label="${totalSellos} sellos. Ver la tabla de productividad">${ICONO.estrella}${totalSellos}</button>
      </div>
      ${widgetLegajo()}
    </header>
    <nav class="mapa-nav" aria-label="Pisos">
      <button class="boton-icono nav-prev" aria-label="Piso anterior">${ICONO.atras}</button>
      <div class="mapa-puntos">${muchos ? '<span class="mapa-cuenta"></span>' : ms.map((m, i) => `<button class="mapa-punto" data-ir="${i}" aria-label="Piso ${i + 1}: ${esc(m.nombre)}"></button>`).join('')}</div>
      <button class="boton-icono nav-sig" aria-label="Piso siguiente">${ICONO.atras}</button>
    </nav>
    <div class="mapa-pisos">${ms.map((m, mi) => `<section class="mundo piso-pagina ${mundoDesbloqueado(ms, mi) ? '' : 'cerrado'}" data-i="${mi}" aria-label="Piso ${mi + 1}"></section>`).join('')}</div>`, 'mapa');
  enlazarLegajo(el);

  const carril = el.querySelector('.mapa-pisos');
  const paginas = [...carril.children];
  const puntos = [...el.querySelectorAll('.mapa-punto')];
  const prev = el.querySelector('.nav-prev'), next = el.querySelector('.nav-sig');
  let actual = -1;

  function pintarPagina(i) {
    const pg = paginas[i];
    if (!pg || pg.dataset.lista) return;
    pg.innerHTML = paginaPiso(ms[i], i);
    pg.dataset.lista = '1';
    const obj = pg.querySelector('.cal-dia.actual');
    if (obj && obj.offsetTop > pg.clientHeight * 0.6) pg.scrollTop = obj.offsetTop - pg.clientHeight * 0.45;
  }
  function marcar(i) {
    if (i === actual) return;
    actual = i;
    pisoVisto = i;
    for (let k = i - 1; k <= i + 1; k++) pintarPagina(k);
    puntos.forEach((p, k) => { p.classList.toggle('activo', k === i); p.setAttribute('aria-current', k === i ? 'true' : 'false'); });
    const cuenta = el.querySelector('.mapa-cuenta');
    if (cuenta) cuenta.textContent = `PISO ${i + 1} / ${ms.length}`;
    prev.disabled = i === 0;
    next.disabled = i === ms.length - 1;
  }
  const ir = (i, suave = true) => {
    i = Math.max(0, Math.min(ms.length - 1, i));
    pintarPagina(i);
    carril.scrollTo({ left: i * carril.clientWidth, behavior: suave && !movimientoReducido() ? 'smooth' : 'auto' });
  };

  let pendiente = false;
  carril.addEventListener('scroll', () => {
    if (pendiente) return;
    pendiente = true;
    requestAnimationFrame(() => { pendiente = false; marcar(Math.round(carril.scrollLeft / Math.max(1, carril.clientWidth))); });
  }, { passive: true });

  const inicial = Number.isInteger(pisoInicial) ? pisoInicial : sig.mi;
  marcar(inicial);
  carril.scrollLeft = inicial * carril.clientWidth;

  prev.addEventListener('click', () => ir(actual - 1));
  next.addEventListener('click', () => ir(actual + 1));
  puntos.forEach(p => p.addEventListener('click', () => ir(+p.dataset.ir)));

  el.querySelector('.pastilla-racha').addEventListener('click', () => pantallaRacha(() => pantallaMapa(actual)));
  el.querySelector('.pastilla-sellos').addEventListener('click', () => pantallaRanking({ mi: actual, alVolver: () => pantallaMapa(actual) }));
  carril.addEventListener('click', ev => {
    const nodo = ev.target.closest('.cal-dia');
    if (nodo) {
      if (nodo.classList.contains('bloqueado')) { nodo.classList.remove('niega'); void nodo.offsetWidth; nodo.classList.add('niega'); return; }
      entrarANivel(+nodo.dataset.mundo, +nodo.dataset.nivel);
      return;
    }
    const memo = ev.target.closest('[data-memo]');
    if (memo) mostrarMemo(ms[+memo.dataset.memo]);
  });
  // Si cambia el ancho (rotación), quedarse en el mismo piso.
  const ro = new ResizeObserver(() => { carril.scrollLeft = actual * carril.clientWidth; });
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
      <button class="boton boton-secundario vida" aria-label="Ver un video y recuperar una vida">${ICONO.legajoMas}<span>+1 VIDA</span><span class="insignia-video">${ICONO.play}</span></button>
    </nav>`, 'juego');
  enlazarLegajo(el);

  const caja = el.querySelector('.tablero-caja');
  const zona = el.querySelector('.tablero-zona');
  const maiaEl = el.querySelector('.maia-grande');
  const burbuja = el.querySelector('.juego-maia .burbuja');
  const barra = el.querySelector('.progreso span');
  const pistaEl = el.querySelector('.pista-texto');
  const chips = el.querySelector('.reglas-chips');
  let tab = null, estadoMaia = '', timerDecir = null;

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

  function mostrarPista(paso) {
    const { dias, horas } = etiquetas(m, nivel);
    const dia = dias[paso.r] + (paso.r >= 7 ? ' 2' : ''), hora = horas[paso.c];
    pistaEl.querySelector('.pista-titulo').textContent = `Pista: ${dia} a las ${hora} h va ${NOMBRE[paso.v]}`;
    pistaEl.querySelector('.pista-porque').textContent = paso.porque || 'Esta casilla salía sola. Igual lo anotamos como capacitación.';
    pistaEl.hidden = false;
    chips.hidden = true;
    pistaEl.classList.remove('entra'); void pistaEl.offsetWidth; pistaEl.classList.add('entra');
  }
  function ocultarPista() { pistaEl.hidden = true; chips.hidden = false; }
  pistaEl.querySelector('.pista-cerrar').addEventListener('click', ocultarPista);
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
    tab = crearTablero(caja, p, m, toque);
    tab.ajustar();
    actualizarProgreso();
    decir(azar(D.frases.inicioNivel), 'hablando', 'sospechosa', 3500);
  }

  function toque(r, c) {
    if (bloqueado) return;
    tab.mirar(r, c);
    const v = ciclar(p, r, c);
    if (v === null) { tab.efecto(r, c, 'toc', 320); return; }
    tab.actualizarCelda(r, c);
    tab.actualizarCupos();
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
      if (completa(p)) ganar();
      return;
    }
    tab.pintarError(r, c, vMal);
    tab.efecto(r, c, 'error', 760);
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

  async function pista() {
    if (bloqueado || completa(p)) return;
    bloqueado = true;
    const reanudar = pausarPendientes();
    await mostrarAnuncio({ titulo: 'Video de capacitación', subtitulo: azar(D.frases.pista), frase: azar(D.frases.pausaPublicitaria), recompensa: 'Recompensa: 1 pista' });
    bloqueado = false;
    const paso = siguientePaso(p);
    reanudar(paso);
    if (!paso) return;
    aplicarPaso(p, paso);
    tab.actualizarCelda(paso.r, paso.c);
    tab.actualizarCupos();
    tab.efecto(paso.r, paso.c, 'pista', 2600);
    tab.mirar(paso.r, paso.c);
    tab.maiaReacciona('hablando', 2200);
    actualizarProgreso();
    mostrarPista(paso);
    decir(azar(D.frases.pista), 'hablando', 'sospechosa');
    if (completa(p)) ganar();
  }

  // +1 VIDA: video con recompensa que borra una observación del legajo.
  const botonVida = el.querySelector('.vida');
  const pintarVida = (i) => {
    const lleno = i.vidas >= MAX_OPORTUNIDADES;
    botonVida.disabled = lleno;
    botonVida.setAttribute('aria-label', lleno ? 'Vidas completas' : 'Ver un video y recuperar una vida');
  };
  pintarVida(info());
  limpiezas.push(suscribirLegajo(pintarVida));
  async function masVida() {
    if (bloqueado || info().vidas >= MAX_OPORTUNIDADES) return;
    bloqueado = true;
    const reanudar = pausarPendientes();
    await mostrarAnuncio({
      titulo: 'Reeducación express',
      subtitulo: 'Borramos una observación de tu legajo',
      frase: azar(D.frases.pausaPublicitaria),
      recompensa: 'Recompensa: 1 vida'
    });
    bloqueado = false;
    sumarOportunidad();
    reanudar();
    decir(azar(D.frases.vidaExtra || D.frases.reeducacion), 'feliz', 'sospechosa');
  }
  botonVida.addEventListener('click', masVida);

  function ganar() {
    bloqueado = true;
    limpiarTimers();
    const est = sellosGanados(p);
    registrarVictoria(nivel.id, est);
    const seg = Math.round((Date.now() - inicio) / 1000);
    const puntos = calcularPuntos({ tamano: p.n, sellos: est, seg, fallos: p.fallos || 0, pistas: p.pistas || 0 });
    sumarKPI(puntos.total);
    // Se registra ya (aunque el jugador no abra el ranking); la pantalla del ranking espera la respuesta.
    const registro = registrarPuntos(nivel.id, puntos.total).catch(e => { console.warn('Ranking no disponible', e); return null; });
    const nuevoDia = registrarDia();
    tab.ganar();
    const linea = azar((D.frases.victoria && D.frases.victoria[String(est)]) || []);
    decir(linea, 'feliz');
    setTimeout(() => pantallaVictoria({ mi, ni, est, puntos, registro, linea, nuevoDia }), 900);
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

// ---------- VICTORIA ----------
function pantallaVictoria({ mi, ni, est, puntos, registro, linea, nuevoDia }) {
  const filas = puntos.lineas.map((l, k) => `
    <div class="desglose-fila sube" style="--del:${900 + k * 90}ms"><span>${esc(l.texto)}</span><b class="${l.valor < 0 ? 'resta' : l.valor > 0 ? 'suma' : ''}">${l.valor > 0 ? '+' : l.valor < 0 ? '−' : ''}${Math.abs(l.valor)}</b></div>`).join('');
  const el = montar(`
    <div class="victoria-centro">
      <div class="pop">${maia('feliz', 'flota', 120)}</div>
      <h1 class="titulo-grande sube" style="--del:200ms">¡Agenda aprobada!</h1>
      <div class="sellos">${[0, 1, 2].map(k => `<span class="estampa" style="--del:${450 + k * 150}ms">${sello(k < est, 62)}</span>`).join('')}</div>
      <section class="desglose" aria-label="Puntos de productividad">
        ${filas}
        <div class="desglose-total sube" style="--del:${900 + puntos.lineas.length * 90}ms"><span>PUNTOS DE PRODUCTIVIDAD</span><b>+${puntos.total}</b></div>
      </section>
      <div class="cita sube" style="--del:1400ms">“${esc(linea)}”</div>
    </div>
    <div class="botones sube" style="--del:1500ms">
      <button class="boton boton-primario ranking">${ICONO.ranking}VER RANKING</button>
      <button class="boton boton-secundario mapa">VER MAPA</button>
    </div>`, 'victoria');
  confeti(el);
  const alMapa = () => pantallaMapa(mi);
  const seguir = () => { if (nuevoDia) pantallaRacha(alMapa); else alMapa(); };
  el.querySelector('.ranking').addEventListener('click', () => pantallaRanking({ mi, registro, ganados: puntos.total, alVolver: seguir }));
  el.querySelector('.mapa').addEventListener('click', seguir);
}

// ---------- RANKING (Tabla de productividad del piso) ----------
function fraseRanking(antes, despues, zonas, total) {
  const R = Object.assign({ sube: ['Subiste {n} puestos. No te acostumbres.'], igual: ['Mismo puesto. La constancia también se evalúa.'], ascenso: ['Zona de ascenso. Nadie asciende, pero la zona existe.'], riesgo: ['Zona de reestructuración. Es solo una palabra. Por ahora.'], vista: ['Tu piso, ordenado por mérito. El mérito lo defino yo.'] }, D.frases.ranking || {});
  if (!antes) return azar(R.vista);
  const n = antes.puesto - despues.puesto;
  let lista;
  if (despues.puesto > total - zonas.reestructuracion) lista = R.riesgo;
  else if (despues.puesto <= zonas.ascenso && antes.puesto > zonas.ascenso) lista = R.ascenso;
  else lista = n > 0 ? R.sube : R.igual;
  return azar(lista).replace('{n}', n).replace('{puestos}', n === 1 ? 'puesto' : 'puestos');
}

function pantallaRanking({ mi, registro = null, ganados = 0, alVolver }) {
  const m = mundos()[mi];
  const animar = !!registro;
  const el = montar(`
    <header class="rk-barra">
      <button class="boton-icono volver" aria-label="Volver">${animar ? ICONO.cerrar : ICONO.atras}</button>
      <div class="rk-titulos">
        <span class="etiqueta">PISO ${mi + 1} · ${esc(m.nombre.toUpperCase())}</span>
        <h1>Tabla de productividad</h1>
      </div>
    </header>
    <div class="rk-cierre"><span class="rk-reloj">${ICONO.reloj}</span><span class="rk-cierre-txt">Cierre de semana en …</span></div>
    <div class="maia-fila rk-maia">${maia('hablando', 'flota', 56)}<div class="burbuja" aria-live="polite">…</div></div>
    ${animar ? `<div class="rk-ganado"><span>PUNTOS DE ESTA AGENDA</span><b class="rk-ganado-num">+0</b></div>` : ''}
    <ol class="rk-lista" aria-label="Tabla de productividad"></ol>
    <div class="botones"><button class="boton boton-primario seguir">${animar ? 'CONTINUAR' : 'VOLVER AL MAPA'}</button></div>`, 'ranking');
  const lista = el.querySelector('.rk-lista');
  const burbuja = el.querySelector('.rk-maia .burbuja');
  const cierre = el.querySelector('.rk-cierre-txt');
  el.querySelector('.volver').addEventListener('click', alVolver);
  el.querySelector('.seguir').addEventListener('click', alVolver);
  let vivo = true;
  limpiezas.push(() => { vivo = false; });

  const fmt = n => n.toLocaleString('es-AR');
  const filaHTML = (j, puesto, zonas, total) => {
    const zona = puesto <= zonas.ascenso ? 'ascenso' : puesto > total - zonas.reestructuracion ? 'riesgo' : '';
    return `<li class="rk-fila ${j.esVos ? 'vos' : ''} ${zona}" data-id="${esc(j.id)}">
      <span class="rk-puesto">${puesto}</span>
      <span class="rk-avatar" style="--c:${j.color}">${esc(j.iniciales)}</span>
      <span class="rk-nombre">${esc(j.nombre)}</span>
      <span class="rk-puntos">${fmt(j.puntos)}</span>
    </li>`;
  };
  // Pinta la tabla con separadores de zona en sus lugares fijos (después del 5° y antes de los 5 últimos).
  function pintar(jugadores, zonas) {
    const total = jugadores.length;
    let h = '';
    jugadores.forEach((j, k) => {
      if (k === 0) h += `<li class="rk-zona ascenso" aria-hidden="true">${ICONO.sube}CANDIDATOS A ASCENSO</li>`;
      if (k === total - zonas.reestructuracion) h += `<li class="rk-zona riesgo" aria-hidden="true">${ICONO.baja}ZONA DE REESTRUCTURACIÓN</li>`;
      h += filaHTML(j, k + 1, zonas, total);
      if (k === zonas.ascenso - 1) h += '<li class="rk-corte" aria-hidden="true"></li>';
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
    const paso = (t) => {
      if (!vivo) return res();
      const k = Math.min(1, (t - t0) / ms), e = 1 - Math.pow(1 - k, 3);
      nodo.textContent = pre + fmt(Math.round(desde + (hasta - desde) * e));
      if (k < 1) requestAnimationFrame(paso); else res();
    };
    requestAnimationFrame(paso);
  });
  const espera = ms => new Promise(r => setTimeout(r, movimientoReducido() ? 0 : ms));

  (async () => {
    const res = animar ? await registro : null;
    const tabla = res ? res.tabla : await obtenerTabla(m.id);
    if (!vivo) return;
    const pintarCierre = () => { cierre.textContent = `Cierre de semana en ${formatoCierre(tabla.semana.cierre - Date.now())}`; };
    pintarCierre();
    const iv = setInterval(pintarCierre, 30000);
    limpiezas.push(() => clearInterval(iv));
    const total = tabla.jugadores.length;

    if (!res) {
      const g = el.querySelector('.rk-ganado-num');
      if (g) g.textContent = '+' + fmt(ganados);
      pintar(tabla.jugadores, tabla.zonas);
      burbuja.textContent = fraseRanking(null, null, tabla.zonas, total);
      centrar(lista.querySelector('.rk-fila.vos'), false);
      return;
    }
    // Orden de antes: el mismo de ahora, con el jugador en su puesto anterior y con sus puntos anteriores.
    const vos = tabla.jugadores.find(j => j.esVos);
    const otros = tabla.jugadores.filter(j => !j.esVos);
    const previo = otros.slice();
    previo.splice(res.antes.puesto - 1, 0, { ...vos, puntos: res.antes.puntos });
    pintar(previo, tabla.zonas);
    burbuja.textContent = 'Calculando tu aporte a la empresa…';
    centrar(lista.querySelector('.rk-fila.vos'), false);

    await espera(450);
    const filaVos = lista.querySelector('.rk-fila.vos');
    filaVos.classList.add('suma');
    await Promise.all([
      contar(el.querySelector('.rk-ganado-num'), 0, ganados, 900, '+'),
      contar(filaVos.querySelector('.rk-puntos'), res.antes.puntos, res.despues.puntos, 900)
    ]);
    if (!vivo) return;
    await espera(250);

    // FLIP: medir, reordenar, invertir y soltar.
    const antesY = new Map([...lista.querySelectorAll('.rk-fila')].map(f => [f.dataset.id, f.getBoundingClientRect().top]));
    const nodos = new Map([...lista.querySelectorAll('.rk-fila')].map(f => [f.dataset.id, f]));
    const sep = [...lista.querySelectorAll('.rk-zona, .rk-corte')];
    lista.innerHTML = '';
    tabla.jugadores.forEach((j, k) => {
      if (k === 0) lista.appendChild(sep[0]);
      if (k === total - tabla.zonas.reestructuracion) lista.appendChild(sep.find(s => s.classList.contains('riesgo')));
      const f = nodos.get(j.id);
      const zona = k + 1 <= tabla.zonas.ascenso ? 'ascenso' : k + 1 > total - tabla.zonas.reestructuracion ? 'riesgo' : '';
      f.classList.remove('ascenso', 'riesgo'); if (zona) f.classList.add(zona);
      f.querySelector('.rk-puesto').textContent = k + 1;
      lista.appendChild(f);
      if (k === tabla.zonas.ascenso - 1) lista.appendChild(sep.find(s => s.classList.contains('rk-corte')));
    });
    const mover = res.antes.puesto !== res.despues.puesto && !movimientoReducido();
    if (mover) {
      nodos.forEach((f, id) => {
        const dy = antesY.get(id) - f.getBoundingClientRect().top;
        if (dy) { f.style.transition = 'none'; f.style.transform = `translateY(${dy}px)`; }
      });
      void lista.offsetHeight;
      filaVos.classList.add('viaja');
      nodos.forEach(f => {
        if (!f.style.transform) return;
        f.style.transition = f === filaVos ? 'transform 1.1s cubic-bezier(.45,0,.2,1)' : 'transform .9s cubic-bezier(.45,0,.2,1) .1s';
        f.style.transform = '';
      });
      centrar(filaVos, true);
      await espera(1150);
      filaVos.classList.remove('viaja');
    } else centrar(filaVos, false);
    if (!vivo) return;
    filaVos.classList.remove('suma');
    burbuja.textContent = fraseRanking(res.antes, res.despues, tabla.zonas, total);
    burbuja.classList.add('entra');
  })();
}

function confeti(contenedor) {
  if (movimientoReducido()) return;
  const colores = ['#1FB59A', '#8B6CF6', '#FF8A5B', '#FFC83D'];
  const caja = document.createElement('div');
  caja.className = 'confeti';
  caja.setAttribute('aria-hidden', 'true');
  let h = '';
  for (let k = 0; k < 36; k++) {
    const x = Math.random() * 100, dx = (Math.random() - .5) * 120, rot = (Math.random() * 720 - 360) | 0;
    const d = 1.8 + Math.random() * 1.4, del = Math.random() * .5, w = 8 + Math.random() * 8;
    h += `<i style="left:${x.toFixed(1)}%;--dx:${dx.toFixed(0)}px;--rot:${rot}deg;width:${w.toFixed(0)}px;background:${colores[k % 4]};animation-duration:${d.toFixed(2)}s;animation-delay:${del.toFixed(2)}s"></i>`;
  }
  caja.innerHTML = h;
  contenedor.appendChild(caja);
  setTimeout(() => caja.remove(), 3800);
}

// ---------- RACHA (registro de asistencia) ----------
function pantallaRacha(alSeguir) {
  const dias = rachaDias();
  const celdas = calendarioAsistencia();
  const el = montar(`
    <div class="racha-cabeza">
      <div class="pop">${maia(presenteHoy() ? 'feliz' : 'sospechosa', 'flota', 112)}</div>
      <div class="sube" style="--del:150ms">
        <span class="racha-num">${dias}</span>
        <span class="racha-txt">${dias === 1 ? 'día sin faltar' : 'días sin faltar'}</span>
        <span class="racha-mejor">Tu mejor marca: ${mejorRacha()} ${mejorRacha() === 1 ? 'día' : 'días'}</span>
      </div>
    </div>
    <section class="tarjeta-gris asistencia sube" style="--del:250ms">
      <div class="asistencia-cab"><span>REGISTRO DE ASISTENCIA</span><span>5 semanas</span></div>
      <div class="asistencia-grilla">
        ${['L', 'M', 'M', 'J', 'V', 'S', 'D'].map(l => `<b>${l}</b>`).join('')}
        ${celdas.map((c, k) => `<span class="dia dia-${c.estado} pop" style="--del:${200 + k * 18}ms">${c.dia}</span>`).join('')}
      </div>
      <div class="asistencia-ley">
        <span><i class="ley-presente"></i>Presente</span><span><i class="ley-hoy"></i>Hoy</span><span><i class="ley-ausente"></i>Ausente</span>
      </div>
    </section>
    <p class="lema sube" style="--del:500ms"><span class="verde">Disciplina</span> hoy. <span class="violeta">Más disciplina</span> mañana.</p>
    <div class="espaciador"></div>
    <div class="botones sube" style="--del:700ms"><button class="boton boton-primario seguir">SEGUIR TRABAJANDO</button></div>`, 'racha');
  el.querySelector('.seguir').addEventListener('click', alSeguir);
}
