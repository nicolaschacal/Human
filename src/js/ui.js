// Pantallas: inicio, onboarding, mapa, juego, victoria y racha (+ modales).
import { maia, maiaMini, maiaCara, ficha, logotipo, ICONO, sello } from './arte.js';
import {
  crearPartida, ciclar, cerrar, completa, sellosGanados,
  siguientePaso, aplicarPaso, pendientes, vaciarPendientes, azar, NOMBRE
} from './juego.js';
import { crearTablero, etiquetas } from './tablero.js';
import { mostrarAnuncio } from './anuncios.js';
import {
  estrellasDe, registrarVictoria, tutorialVisto, marcarTutorial, memoVisto, marcarMemo,
  mundoDesbloqueado, nivelDesbloqueado, siguientePendiente, sumarKPI,
  registrarDia, rachaDias, mejorRacha, calendarioAsistencia, presenteHoy
} from './progreso.js';
import {
  info, suscribirLegajo, sumarLlamado, reeducar, legajoLleno, formatoCuenta, MAX_OPORTUNIDADES
} from './legajo.js';

const CONFIRMACION_MS = 2600;
// Mapa calendario: columnas (días de la semana) por piso y bajada corta.
const DIAS_CAL = ['LUN', 'MAR', 'MIÉ', 'JUE', 'VIE', 'SÁB', 'DOM'];
const DIAS_LARGOS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
const COLS_PISO = { 5: 5, 6: 6 }; // respaldo para datos viejos (un tamaño por mundo)
const tamDe = (m, nv) => nv.tamano || nv.solucion.length;
// Rango de tamaños de tablero de un piso: "5×5 a 6×6" (o "5×5" si es uno solo).
// Usa el rango configurado del piso: el "jefe" (uno más grande) queda como sorpresa.
function rangoPiso(m) {
  const ts = m.niveles.map(nv => tamDe(m, nv));
  const [lo, hi] = m.tamRango || [Math.min(...ts), Math.max(...ts)];
  return lo === hi ? `${lo}×${lo}` : `${lo}×${lo} a ${hi}×${hi}`;
}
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

// ---------- MAPA ----------
function pantallaMapa() {
  const ms = mundos();
  const sig = siguientePendiente(ms);
  const totalSellos = ms.reduce((s, m) => s + m.niveles.reduce((a, nv) => a + estrellasDe(nv.id), 0), 0);
  const racha = rachaDias();

  const fraseMapa = (col, cols, n) => {
    const F = Object.assign({}, FRASES_MAPA, D.frases.mapa || {});
    const lista = col === 0 ? F.lunes : col === cols - 1 ? F.cierre : col >= 5 ? F.finde : F.general;
    return lista[n % lista.length].replace('{dia}', DIAS_LARGOS[col]).replace('{n}', n);
  };

  let cuerpo = '';
  ms.forEach((m, mi) => {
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
      const t = tamDe(m, nv);
      // hechas: sus sellos; el resto: el tamaño del tablero, para anticipar las grandes
      const pie = est && !actual
        ? `<span class="cal-sellos" aria-hidden="true">${ESTRELLA_MINI.repeat(est)}</span>`
        : `<span class="cal-tam" aria-hidden="true">${t}×${t}</span>`;
      return `<button class="cal-dia ${clase}" data-mundo="${mi}" data-nivel="${ni}" aria-label="Agenda ${nv.n}, ${t} por ${t}${est ? ', ' + est + ' sellos' : ''}${ab ? '' : ', bloqueada'}"><b>${nv.n}</b>${pie}</button>`;
    }).join('');
    const sub = m.sub || SUB_PISO[m.id] || 'Otro piso. Mismo sueldo.';
    cuerpo += `
      <section class="mundo ${abierto ? '' : 'cerrado'}" data-mundo="${mi}">
        <header class="mundo-tarjeta">
          <div>
            <span class="mundo-etiqueta">PISO ${mi + 1} · ${rangoPiso(m)}</span>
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
        ${actualCol >= 0 ? `<div class="cal-maia">${maia('hablando', 'flota', 60)}<p class="burbuja cal-burbuja">${esc(fraseMapa(actualCol, cols, actualN))}</p></div>` : ''}
      </section>`;
  });

  const el = montar(`
    <header class="mapa-barra">
      <button class="pastilla pastilla-racha" aria-label="${racha} días sin faltar"><span class="punto-racha">${ICONO.check}</span>${racha}</button>
      <span class="pastilla pastilla-sellos" aria-label="${totalSellos} sellos">${ICONO.estrella}${totalSellos}</span>
      ${widgetLegajo()}
    </header>
    <div class="mapa-scroll">${cuerpo}</div>`, 'mapa');
  enlazarLegajo(el);

  el.querySelector('.pastilla-racha').addEventListener('click', () => pantallaRacha(() => pantallaMapa()));
  el.querySelector('.mapa-scroll').addEventListener('click', ev => {
    const nodo = ev.target.closest('.cal-dia');
    if (nodo) {
      if (nodo.classList.contains('bloqueado')) { nodo.classList.remove('niega'); void nodo.offsetWidth; nodo.classList.add('niega'); return; }
      entrarANivel(+nodo.dataset.mundo, +nodo.dataset.nivel);
      return;
    }
    const memo = ev.target.closest('[data-memo]');
    if (memo) mostrarMemo(ms[+memo.dataset.memo]);
  });

  const scroller = el.querySelector('.mapa-scroll');
  requestAnimationFrame(() => {
    const obj = el.querySelector('.cal-dia.actual');
    if (!obj) return;
    const r = obj.getBoundingClientRect(), rs = scroller.getBoundingClientRect();
    scroller.scrollTop += r.top - rs.top - scroller.clientHeight * 0.45;
  });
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
      <button class="boton boton-secundario reiniciar">${ICONO.reiniciar}REINICIAR</button>
      <button class="boton boton-secundario pista">${ICONO.pista}PISTA<span class="insignia-video">${ICONO.play}</span></button>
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

  async function pista() {
    if (bloqueado || completa(p)) return;
    bloqueado = true;
    const enEspera = pendientes(p);
    limpiarTimers();
    enEspera.forEach(([r, c]) => tab.apagar(r, c));
    await mostrarAnuncio({ titulo: 'Video de capacitación', subtitulo: azar(D.frases.pista), frase: azar(D.frases.pausaPublicitaria), recompensa: 'Recompensa: 1 pista' });
    bloqueado = false;
    const paso = siguientePaso(p);
    enEspera.forEach(([r, c]) => { if (!paso || paso.r !== r || paso.c !== c) programar(r, c); });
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

  function ganar() {
    bloqueado = true;
    limpiarTimers();
    const est = sellosGanados(p);
    registrarVictoria(nivel.id, est);
    sumarKPI(p.n, p.fallos || 0, p.pistas || 0);
    const nuevoDia = registrarDia();
    tab.ganar();
    const linea = azar((D.frases.victoria && D.frases.victoria[String(est)]) || []);
    decir(linea, 'feliz');
    const seg = Math.round((Date.now() - inicio) / 1000);
    setTimeout(() => pantallaVictoria({ mi, ni, est, fallos: p.fallos, pistas: p.pistas, seg, linea, nuevoDia }), 900);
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
function siguienteAgenda(mi, ni) {
  const ms = mundos(), m = ms[mi];
  if (ni + 1 < m.niveles.length) return () => entrarANivel(mi, ni + 1);
  if (mi + 1 < ms.length && mundoDesbloqueado(ms, mi + 1)) return () => entrarANivel(mi + 1, 0);
  return () => pantallaMapa();
}

function pantallaVictoria({ mi, ni, est, fallos, pistas, seg, linea, nuevoDia }) {
  const tiempo = `${Math.floor(seg / 60)}:${String(seg % 60).padStart(2, '0')}`;
  const el = montar(`
    <div class="victoria-centro">
      <div class="pop">${maia('feliz', 'flota', 170)}</div>
      <h1 class="titulo-grande sube" style="--del:200ms">¡Agenda aprobada!</h1>
      <div class="sellos">${[0, 1, 2].map(k => `<span class="estampa" style="--del:${450 + k * 150}ms">${sello(k < est, 70)}</span>`).join('')}</div>
      <div class="stats sube" style="--del:900ms">
        <div><span>ERRORES</span><b class="${fallos ? '' : 'verde'}">${fallos}</b></div>
        <div><span>TIEMPO</span><b>${tiempo}</b></div>
        <div><span>PISTAS</span><b>${pistas}</b></div>
      </div>
      <div class="cita sube" style="--del:1100ms">“${esc(linea)}”</div>
    </div>
    <div class="botones sube" style="--del:1200ms">
      <button class="boton boton-primario continuar">CONTINUAR</button>
      <button class="boton boton-secundario mapa">VER MAPA</button>
    </div>`, 'victoria');
  confeti(el);
  const sig = siguienteAgenda(mi, ni);
  el.querySelector('.continuar').addEventListener('click', () => {
    if (nuevoDia) pantallaRacha(sig); else sig();
  });
  el.querySelector('.mapa').addEventListener('click', () => pantallaMapa());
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
