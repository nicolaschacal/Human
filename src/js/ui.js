// Pantallas: inicio, torre (mapa), nivel, tutorial, memos y modales.
import {
  alma, almaCara, humano, escenaInicio, iconoAct, diagramaRegla, ICONO, sello, triangulo,
  planta, dispenser, poster, carpetaLegajo
} from './arte.js';
import {
  crearPartida, ciclar, cerrar, completa, sellosGanados,
  siguientePaso, aplicarPaso, pendientes, vaciarPendientes, azar
} from './juego.js';
import { crearTablero } from './tablero.js';
import { mostrarAnuncio } from './anuncios.js';
import { montarBanner } from './banner.js';
import {
  estrellasDe, registrarVictoria, tutorialVisto, marcarTutorial, memoVisto, marcarMemo,
  mundoDesbloqueado, nivelDesbloqueado, sellosDeMundo, siguientePendiente
} from './progreso.js';
import {
  info, suscribirLegajo, sumarLlamado, reeducar, legajoLleno, formatoCuenta, MAX_OPORTUNIDADES
} from './legajo.js';

const CONFIRMACION_MS = 2600;
// ?pista=arriba: la explicación de la pista va en la burbuja de arriba (versión anterior) en vez de anclada a la casilla
const PISTA_ARRIBA = (() => { try { return new URLSearchParams(location.search).get('pista') === 'arriba'; } catch (e) { return false; } })();
const DIFICULTAD = { facil: 'Fácil', medio: 'Media', dificil: 'Difícil' };
const TITULOS_REGLAS = [
  'La hora de después no repite la de antes',
  'El día siguiente tampoco',
  'Respetá el cupo de Reuniones'
];
// Tonos de cada piso de la torre (se repiten si hay más mundos)
const TONOS = ['verde', 'lila', 'durazno', 'manteca', 'coral'];
const AFICHES = [
  ['Sonreí: te estamos midiendo', '#F5D35C'],
  ['Somos una familia (sin vacaciones)', '#B9A8EE'],
  ['El descanso es un estado mental', '#7CC4A8'],
  ['Tu silla te extraña', '#EE8F57'],
  ['La salida es solo decorativa', '#EF7A6A']
];

let D = null;          // datos { niveles, frases }
let raiz = null;       // #app
let limpiezas = [];    // se ejecutan al cambiar de pantalla
let racha = 0;

const esc = s => String(s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
const mundos = () => D.niveles.mundos;
const movimientoReducido = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

export function iniciarUI(datos, app) {
  D = datos;
  raiz = app;
  pantallaInicio();
  if (!tutorialVisto()) setTimeout(() => abrirTutorial(), 450);
  // Avisos de prescripción en cualquier pantalla
  suscribirLegajo((_, recuperadas) => {
    if (recuperadas > 0) aviso(azar(D.frases.prescripcion), 'bien');
  });
}

function montar(html, clase) {
  limpiezas.forEach(fn => { try { fn(); } catch (e) { /* nada */ } });
  limpiezas = [];
  document.querySelectorAll('.capa').forEach(c => c.remove());
  raiz.innerHTML = `<main class="pantalla ${clase} pantalla-entra">${html}</main>`;
  window.scrollTo(0, 0);
  document.body.dataset.pantalla = clase;
  return raiz.firstElementChild;
}

// ---------- Aviso flotante (toast) ----------
function aviso(texto, tipo = '') {
  if (!texto) return;
  document.querySelectorAll('.aviso').forEach(a => a.remove());
  const a = document.createElement('div');
  a.className = 'aviso ' + tipo;
  a.setAttribute('role', 'status');
  a.innerHTML = `${almaCara(tipo === 'bien' ? 'feliz' : 'sospechosa')}<p>${esc(texto)}</p>`;
  document.body.appendChild(a);
  requestAnimationFrame(() => a.classList.add('visible'));
  setTimeout(() => { a.classList.remove('visible'); setTimeout(() => a.remove(), 400); }, 3600);
}

// ---------- Modal genérico ----------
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
    capa.classList.add('saliendo');
    setTimeout(() => capa.remove(), 260);
  };
  const caja = capa.querySelector('.modal');
  caja.tabIndex = -1;
  setTimeout(() => caja.focus({ preventScroll: true }), 60);
  return { capa, cerrar: cerrarModal, alCerrar: fn => extras.push(fn) };
}

// ---------- Legajo: widgets reactivos ----------
function textoLegajo(i) {
  if (i.vidas >= MAX_OPORTUNIDADES) return '3 oportunidades';
  return 'Próxima prescripción en ' + formatoCuenta(i.ms);
}
function trisHTML(i) {
  let h = '';
  for (let k = 0; k < MAX_OPORTUNIDADES; k++) h += triangulo(k < i.llamados);
  return h;
}
// Pinta todos los [data-legajo] dentro de `el` y los mantiene al día.
function enlazarLegajo(el) {
  const pintar = (i) => {
    el.querySelectorAll('[data-legajo]').forEach(w => {
      const tris = w.querySelector('.legajo-tris');
      if (tris && tris.dataset.n !== String(i.llamados)) {
        const antes = tris.dataset.n;
        tris.innerHTML = trisHTML(i);
        tris.dataset.n = i.llamados;
        if (antes !== undefined && +antes < i.llamados) { w.classList.remove('sacude'); void w.offsetWidth; w.classList.add('sacude'); }
        if (antes !== undefined && +antes > i.llamados) { w.classList.remove('recupera'); void w.offsetWidth; w.classList.add('recupera'); }
      }
      w.dataset.vidas = i.vidas;
      const t = w.querySelector('.legajo-texto');
      if (t) {
        const nuevo = w.dataset.legajo === 'corto'
          ? (i.vidas >= MAX_OPORTUNIDADES ? '3 oportunidades' : 'Prescribe en ' + formatoCuenta(i.ms))
          : textoLegajo(i);
        if (t.textContent !== nuevo) t.textContent = nuevo;
      }
      const cta = w.querySelector('.legajo-reeducar');
      if (cta) cta.hidden = i.vidas >= MAX_OPORTUNIDADES;
      w.setAttribute('aria-label', `Legajo: ${i.vidas} de ${MAX_OPORTUNIDADES} oportunidades. ${i.vidas < MAX_OPORTUNIDADES ? textoLegajo(i) : ''}`);
      w.title = textoLegajo(i);
    });
  };
  pintar(info());
  limpiezas.push(suscribirLegajo(pintar));
}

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

// Modal de legajo lleno / suspensión. enNivel: true si interrumpe una agenda en curso.
function modalLegajoLleno({ alReeducar, alPrescribir, alSalir, textoSalir = 'Volver a la torre' } = {}) {
  const linea = azar(D.frases.legajoLleno);
  const m = abrirModal(`
    <div class="suspension">
      <div class="suspension-escena">
        ${alma('decepcionada', 'alma-suspension')}
        ${carpetaLegajo('carpeta-suspension')}
      </div>
      <p class="modal-etiqueta">Recursos Humanos · Notificación</p>
      <h2 class="modal-titulo">Legajo lleno</h2>
      <p class="modal-texto">${esc(linea)}</p>
      <div class="suspension-reloj" data-legajo>
        <span class="reloj-ico">${ICONO.reloj}</span>
        <span class="legajo-tris"></span>
        <span class="legajo-texto"></span>
      </div>
      <div class="modal-botones">
        <button class="boton boton-primario boton-video reeducar"><span class="insignia-video">${ICONO.play}</span>Reeducarme (ver video)</button>
        <button class="boton boton-suave salir">${esc(textoSalir)}</button>
      </div>
    </div>`, 'modal-suspension');
  const { capa, cerrar: cerrarModal, alCerrar } = m;
  const w = capa.querySelector('[data-legajo]');
  const pintar = (i) => {
    w.querySelector('.legajo-tris').innerHTML = trisHTML(i);
    w.querySelector('.legajo-texto').textContent = 'Próxima prescripción en ' + formatoCuenta(i.ms);
    if (i.vidas > 0) { // prescribió con el modal abierto
      cerrarModal();
      if (alPrescribir) alPrescribir();
    }
  };
  pintar(info());
  alCerrar(suscribirLegajo(pintar));
  capa.querySelector('.reeducar').addEventListener('click', async () => {
    cerrarModal();
    const frase = await verReeducacion();
    if (alReeducar) alReeducar(frase);
  });
  capa.querySelector('.salir').addEventListener('click', () => { cerrarModal(); if (alSalir) alSalir(); });
  return m;
}

// ---------- INICIO ----------
function pantallaInicio() {
  const ms = mundos();
  const sig = siguientePendiente(ms);
  const saludo = azar(D.frases.saludo || D.frases.inicioNivel);
  const letras = 'HUMAN'.split('').map((l, i) => `<span class="letra l${i}">${l}</span>`).join('');
  const nivelSig = ms[sig.mi].niveles[sig.ni];
  const totalSellos = ms.reduce((s, m) => s + sellosDeMundo(m), 0);

  const el = montar(`
    <div class="inicio-cuerpo">
      <header class="inicio-top">
        <span class="chip-hud">${sello(true, 'mini')}<b>${totalSellos}</b></span>
        <span class="credencial" aria-hidden="true"><i></i>Empleado Nº ${String(4000 + totalSellos).padStart(5, '0')}</span>
      </header>
      <header class="logo">
        <h1 class="logo-titulo" aria-label="HUMAN">${letras}</h1>
        <p class="logo-sub">Recursos Humanos a cargo de <b>${esc(D.frases.ia.nombre)}</b></p>
      </header>
      <section class="escena-caja">
        <div class="globo globo-escena"><p>${esc(saludo)}</p></div>
        ${escenaInicio()}
      </section>
      <section class="legajo-tarjeta" data-legajo>
        <span class="legajo-carpeta" aria-hidden="true">${ICONO.carpeta}</span>
        <span class="legajo-info">
          <span class="legajo-rotulo">Tu legajo <span class="legajo-tris"></span></span>
          <span class="legajo-texto"></span>
        </span>
        <button class="legajo-reeducar" hidden aria-label="Reeducarme: ver video y recuperar las 3 oportunidades">${ICONO.play}</button>
      </section>
      <div class="fichar-caja">
        <button class="boton boton-primario boton-fichar">
          <span class="fichar-txt">Fichar entrada</span>
          <span class="fichar-sub">Agenda ${nivelSig.n} · ${esc(ms[sig.mi].nombre)}</span>
        </button>
        <div class="inicio-secundarios">
          <button class="boton boton-suave boton-mapa">${ICONO.mapa}<span>Torre de RRHH</span></button>
          <button class="boton boton-suave boton-reglas">${ICONO.ayuda}<span>Cómo se juega</span></button>
        </div>
      </div>
    </div>
  `, 'inicio');

  enlazarLegajo(el);
  el.querySelector('.boton-fichar').addEventListener('click', () => entrarANivel(sig.mi, sig.ni));
  el.querySelector('.boton-mapa').addEventListener('click', () => pantallaMapa(sig.mi));
  el.querySelector('.boton-reglas').addEventListener('click', () => abrirTutorial());
  el.querySelector('.legajo-reeducar').addEventListener('click', async () => {
    const frase = await verReeducacion();
    aviso(frase, 'bien');
  });
}

// ---------- TORRE (mapa de progreso) ----------
function pantallaMapa(foco = null) {
  const ms = mundos();
  const sig = siguientePendiente(ms);
  const totalSellos = ms.reduce((s, m) => s + sellosDeMundo(m), 0);
  const totalPosibles = ms.reduce((s, m) => s + m.niveles.length * 3, 0);

  const el = montar(`
    <header class="mapa-barra">
      <button class="boton-redondo volver" aria-label="Volver al inicio">${ICONO.atras}</button>
      <div class="mapa-titulo">
        <h1>Torre de RRHH</h1>
        <p>${sello(true, 'mini')}<b>${totalSellos}</b><small>/${totalPosibles}</small></p>
      </div>
      <div class="legajo-pill" data-legajo="corto">
        <span class="legajo-tris"></span>
        <span class="legajo-texto"></span>
      </div>
    </header>
    <div class="mapa-scroll">
      <div class="torre">
        <div class="azotea" aria-hidden="true">
          <div class="azotea-cartel"><span class="corazon"></span>${esc(D.frases.ia.nombre)} · RRHH</div>
          <div class="azotea-antena"></div>
        </div>
        <div class="pisos"></div>
        <div class="recepcion" aria-hidden="true">
          <div class="recepcion-puerta"><i></i><i></i></div>
          <span class="recepcion-cartel">Recepción</span>
          ${planta('rp1')}${planta('rp2')}
          <div class="felpudo">BIENVENIDO, RECURSO</div>
        </div>
      </div>
    </div>
  `, 'mapa');
  enlazarLegajo(el);
  el.querySelector('.volver').addEventListener('click', pantallaInicio);

  const pisos = el.querySelector('.pisos');
  const ancho = pisos.clientWidth || 360;

  // Del último piso (arriba) al primero (abajo)
  for (let mi = ms.length - 1; mi >= 0; mi--) {
    pisos.appendChild(crearPiso(ms, mi, sig, ancho));
  }

  pisos.addEventListener('click', ev => {
    const nodo = ev.target.closest('.nodo');
    if (nodo) {
      if (nodo.classList.contains('bloqueado')) {
        nodo.classList.remove('niega'); void nodo.offsetWidth; nodo.classList.add('niega');
        return;
      }
      entrarANivel(+nodo.dataset.mundo, +nodo.dataset.nivel);
      return;
    }
    const memo = ev.target.closest('.piso-memo');
    if (memo) mostrarMemo(ms[+memo.dataset.mundo]);
    const cand = ev.target.closest('.piso-restringido');
    if (cand) { cand.classList.remove('niega'); void cand.offsetWidth; cand.classList.add('niega'); }
  });

  // Llevar la vista al nivel actual (o al piso pedido)
  const scroller = el.querySelector('.mapa-scroll');
  requestAnimationFrame(() => {
    let objetivo = el.querySelector('.nodo.actual');
    if (foco !== null && (!objetivo || +objetivo.dataset.mundo !== foco)) {
      objetivo = el.querySelector(`.piso[data-mundo="${foco}"] .nodo.actual`) || el.querySelector(`.piso[data-mundo="${foco}"] .piso-cartel`);
    }
    if (!objetivo) objetivo = el.querySelector('.recepcion');
    const r = objetivo.getBoundingClientRect(), rs = scroller.getBoundingClientRect();
    scroller.scrollTop += r.top - rs.top - scroller.clientHeight * 0.55;
  });
}

function crearPiso(ms, mi, sig, ancho) {
  const m = ms[mi];
  const abierto = mundoDesbloqueado(ms, mi);
  const tono = TONOS[mi % TONOS.length];
  const n = m.niveles.length;
  const COLS = 3, FILA = 84, PAD_ARR = 34, PAD_ABA = 34;
  const filas = Math.ceil(n / COLS);
  const alto = PAD_ARR + filas * FILA + PAD_ABA;
  const margen = Math.round(ancho * 0.22), paso = (ancho - 2 * margen) / (COLS - 1);

  // Posiciones (de abajo hacia arriba, en serpentina)
  const pos = m.niveles.map((_, ni) => {
    const f = Math.floor(ni / COLS), k = ni % COLS;
    const col = f % 2 === 0 ? k : COLS - 1 - k;
    return { x: margen + col * paso, y: alto - PAD_ABA - FILA / 2 - f * FILA };
  });
  const tramo = (a, b) => {
    if (Math.abs(a.y - b.y) < 1) return ` L${b.x.toFixed(1)} ${b.y}`;
    const dir = a.x > ancho / 2 ? 1 : -1, d = 46 * dir;
    return ` C${(a.x + d).toFixed(1)} ${a.y} ${(b.x + d).toFixed(1)} ${b.y} ${b.x.toFixed(1)} ${b.y}`;
  };
  let camino = `M${pos[0].x.toFixed(1)} ${alto}` + ` L${pos[0].x.toFixed(1)} ${pos[0].y}`;
  let progreso = camino;
  let hechos = 0;
  m.niveles.forEach((nv, ni) => { if (estrellasDe(nv.id) > 0) hechos++; });
  // el tramo coloreado llega hasta el último desbloqueado
  let ultimoAbierto = -1;
  m.niveles.forEach((_, ni) => { if (nivelDesbloqueado(ms, mi, ni)) ultimoAbierto = ni; });
  for (let i = 1; i < n; i++) {
    const t = tramo(pos[i - 1], pos[i]);
    camino += t;
    if (i <= ultimoAbierto) progreso += t;
  }

  const nodos = m.niveles.map((nv, ni) => {
    const ab = nivelDesbloqueado(ms, mi, ni);
    const est = estrellasDe(nv.id);
    const actual = sig.mi === mi && sig.ni === ni && est === 0 && ab;
    const cls = ['nodo', ab ? '' : 'bloqueado', est ? 'aprobado' : '', actual ? 'actual' : '', ''].join(' ');
    const sellos = est ? `<span class="nodo-sellos">${[0, 1, 2].map(k => sello(k < est, 'mini')).join('')}</span>` : '';
    return `<button class="${cls}" style="left:${pos[ni].x.toFixed(1)}px;top:${pos[ni].y}px" data-mundo="${mi}" data-nivel="${ni}"
        aria-label="Agenda ${nv.n}${ab ? (est ? ', ' + est + ' sellos' : '') : ', bloqueada'}">
        <span class="nodo-boton">${ab ? `<b>${nv.n}</b>` : ICONO.candado}</span>${sellos}
        ${actual ? `<span class="nodo-yo" aria-hidden="true">${humano()}</span>` : ''}
      </button>`;
  }).join('');

  const af = AFICHES[mi % AFICHES.length];
  const luces = '<i></i><i></i><i></i>';
  const sec = document.createElement('section');
  sec.className = `piso tono-${tono} ${abierto ? '' : 'bloqueado'}`;
  sec.dataset.mundo = mi;
  sec.innerHTML = `
    <div class="piso-pared" aria-hidden="true">
      <div class="piso-techo">${luces}</div>
      <div class="pared-fila">
        <span class="ventana"></span>
        ${poster(esc(af[0]), af[1])}
        <span class="ventana"></span>
        <span class="reloj-pared"><i></i><i></i></span>
      </div>
      <span class="zocalo"></span>
    </div>
    <div class="piso-deco" aria-hidden="true">
      ${planta('pl-' + (mi % 2 ? 'izq' : 'der'))}
      ${mi % 2 ? dispenser('dp-der') : ''}
    </div>
    <div class="piso-camino" style="height:${alto}px">
      <svg class="camino" width="${ancho}" height="${alto}" viewBox="0 0 ${ancho} ${alto}" aria-hidden="true">
        <path d="${camino}" class="camino-base"/>
        <path d="${camino}" class="camino-linea"/>
        ${abierto ? `<path d="${progreso}" class="camino-progreso"/>` : ''}
      </svg>
      ${nodos}
    </div>
    ${abierto ? '' : `<div class="piso-restringido"><span>${ICONO.candado}</span><b>Piso restringido</b><small>Aprobá «${esc(ms[mi - 1].nombre)}» para subir</small></div>`}
    <header class="piso-cartel">
      <span class="piso-num"><small>Piso</small>${mi + 1}</span>
      <span class="piso-info">
        <b>${esc(m.nombre)}</b>
        <small>${m.tamano}×${m.tamano} · ${esc(m.dias[0])} a ${esc(m.dias[m.dias.length - 1])} · ${hechos}/${n}</small>
        <span class="piso-barra"><span style="width:${(100 * hechos / n).toFixed(1)}%"></span></span>
      </span>
      ${abierto ? `<button class="piso-memo" data-mundo="${mi}" aria-label="Leer memo del piso">${almaCara('feliz')}</button>` : ''}
    </header>`;
  return sec;
}

function mostrarMemo(m, alCerrar) {
  marcarMemo(m.id);
  const { capa, cerrar } = abrirModal(`
    <div class="memo">
      <div class="memo-clip" aria-hidden="true"></div>
      <div class="memo-cabeza">
        ${alma('sospechosa', 'alma-memo')}
        <div>
          <p class="memo-tipo">Memo interno</p>
          <p class="memo-meta"><span>De</span> ${esc(D.frases.ia.nombre)}, RRHH<br><span>Para</span> vos<br><span>Asunto</span> ${esc(m.nombre)}</p>
        </div>
      </div>
      <p class="memo-texto">${esc(D.frases.memoMundo[String(m.id)] || '')}</p>
      <div class="memo-firma" aria-hidden="true"><span class="memo-sello">Confidencial</span><span class="memo-linea">Firma del recurso</span></div>
      <button class="boton boton-primario">Firmar de conformidad</button>
    </div>`, 'modal-memo');
  capa.querySelector('button').addEventListener('click', () => { cerrar(); if (alCerrar) alCerrar(); });
}

function entrarANivel(mi, ni) {
  const m = mundos()[mi];
  if (legajoLleno()) {
    modalLegajoLleno({
      alReeducar: (frase) => { aviso(frase, 'bien'); entrarANivel(mi, ni); },
      alPrescribir: () => entrarANivel(mi, ni),
      textoSalir: 'Esperar'
    });
    return;
  }
  pantallaNivel(mi, ni);
  if (!memoVisto(m.id)) setTimeout(() => mostrarMemo(m), 280);
}

// ---------- TUTORIAL ----------
function abrirTutorial(alCerrar) {
  const pasos = (D.frases.tutorial || []).slice(0, 3);
  let i = 0;
  const { capa, cerrar } = abrirModal(`
    <div class="tuto">
      <div class="tuto-cabeza">
        ${almaCara('feliz', 'tuto-alma')}
        <p class="tuto-intro"><b>${esc(D.frases.ia.nombre)}</b> te explica las políticas de la empresa</p>
      </div>
      <div class="tuto-lamina"></div>
      <p class="tuto-paso"></p>
      <h2 class="tuto-titulo"></h2>
      <p class="tuto-texto"></p>
      <div class="tuto-puntos" aria-hidden="true">${pasos.map(() => '<i></i>').join('')}</div>
      <div class="tuto-botones">
        <button class="boton boton-suave tuto-saltear">Saltear</button>
        <button class="boton boton-primario tuto-seguir">Siguiente</button>
      </div>
    </div>`, 'modal-tuto');

  const pintar = () => {
    capa.querySelector('.tuto-lamina').innerHTML = diagramaRegla(i, true);
    capa.querySelector('.tuto-paso').textContent = `Política ${i + 1} de ${pasos.length}`;
    capa.querySelector('.tuto-titulo').textContent = TITULOS_REGLAS[i];
    capa.querySelector('.tuto-texto').textContent = pasos[i] ? pasos[i].texto : '';
    capa.querySelectorAll('.tuto-puntos i').forEach((p, k) => p.classList.toggle('on', k === i));
    capa.querySelector('.tuto-seguir').textContent = i === pasos.length - 1 ? 'Entendido' : 'Siguiente';
    const lam = capa.querySelector('.tuto-lamina');
    lam.classList.remove('entra'); void lam.offsetWidth; lam.classList.add('entra');
  };
  const terminar = () => { marcarTutorial(); cerrar(); if (alCerrar) alCerrar(); };
  capa.querySelector('.tuto-saltear').addEventListener('click', terminar);
  capa.querySelector('.tuto-seguir').addEventListener('click', () => {
    if (i < pasos.length - 1) { i++; pintar(); } else terminar();
  });
  pintar();
}

// ---------- Confeti de papelitos (victoria) ----------
function confeti(capa) {
  if (movimientoReducido()) return;
  const colores = ['#4DAE97', '#B9A8EE', '#EE8F57', '#F5D35C', '#EF7A6A', '#8FC9E8', '#FFFFFF'];
  const caja = document.createElement('div');
  caja.className = 'confeti';
  caja.setAttribute('aria-hidden', 'true');
  let h = '';
  for (let k = 0; k < 46; k++) {
    const x = Math.random() * 100, dx = (Math.random() - .5) * 120, rot = (Math.random() * 900 - 450) | 0;
    const d = 1.6 + Math.random() * 1.6, del = Math.random() * .5;
    const w = 6 + Math.random() * 6, hh = w * (Math.random() < .5 ? .5 : 1.4);
    h += `<i style="left:${x.toFixed(1)}%;--dx:${dx.toFixed(0)}px;--rot:${rot}deg;width:${w.toFixed(1)}px;height:${hh.toFixed(1)}px;background:${colores[k % colores.length]};animation-duration:${d.toFixed(2)}s;animation-delay:${del.toFixed(2)}s"></i>`;
  }
  caja.innerHTML = h;
  capa.appendChild(caja);
  setTimeout(() => caja.remove(), 3800);
}

// ---------- NIVEL ----------
function pantallaNivel(mi, ni) {
  const m = mundos()[mi];
  const nivel = m.niveles[ni];
  let p = crearPartida(m, nivel);
  let bloqueado = false;
  const timers = new Map();
  const clave = (r, c) => r * 100 + c;

  const tarjetas = TITULOS_REGLAS.map((t, i) =>
    `<button class="regla" data-regla="${i}" aria-label="${esc(t)}"><span class="regla-dibujo">${diagramaRegla(i)}</span><span class="regla-txt">${esc(t)}</span></button>`).join('');

  const el = montar(`
    <header class="nivel-barra">
      <button class="boton-redondo volver" aria-label="Volver a la torre">${ICONO.atras}</button>
      <div class="nivel-titulo">
        <h1>Agenda ${nivel.n}</h1>
        <p><span class="nivel-mundo">${esc(m.nombre)}</span><span class="chip-dif dif-${nivel.dificultad}">${DIFICULTAD[nivel.dificultad] || esc(nivel.dificultad)}</span></p>
      </div>
      <div class="legajo-pill legajo-nivel" data-legajo="corto" aria-live="polite">
        <span class="legajo-tris"></span>
        <span class="legajo-texto"></span>
      </div>
    </header>
    <section class="reglas">${tarjetas}</section>
    <section class="tablero-marco">
      <div class="tablero-caja"></div>
    </section>
    <nav class="acciones">
      <button class="accion accion-reiniciar" aria-label="Reiniciar agenda">
        <span class="accion-circulo">${ICONO.reiniciar}</span><span class="accion-txt">Reiniciar</span>
      </button>
      <button class="accion accion-pista" aria-label="Pista: ver video de capacitación">
        <span class="accion-circulo">${ICONO.pista}<span class="insignia-video">${ICONO.play}</span></span><span class="accion-txt">Pista</span>
      </button>
      <button class="accion accion-ayuda" aria-label="Ver reglas">
        <span class="accion-circulo">${ICONO.ayuda}</span><span class="accion-txt">Reglas</span>
      </button>
    </nav>
    <footer class="banner-caja"></footer>
    <div class="burbuja" role="status" aria-live="polite" hidden>
      <span class="burbuja-cara"></span><p class="burbuja-texto"></p><i class="burbuja-cola" aria-hidden="true"></i>
    </div>
  `, 'nivel');

  enlazarLegajo(el);
  limpiezas.push(montarBanner(el.querySelector('.banner-caja')));

  const caja = el.querySelector('.tablero-caja');
  const burbuja = el.querySelector('.burbuja');
  const caraEl = burbuja.querySelector('.burbuja-cara');
  const textoEl = burbuja.querySelector('.burbuja-texto');
  let burbujaTimer = null, burbujaDesde = 0;
  let tab = null;

  // ALMA habla con una burbuja pasajera (no empuja el layout).
  // - Por defecto va arriba del tablero; si no hay lugar (pantallas bajas) se apoya sobre su borde superior.
  // - opts.celda: [r, c] ancla la burbuja a esa casilla (cola apuntándola, arriba o abajo según el lugar,
  //   sin taparla). Se usa para la pista salvo con ?pista=arriba.
  // - opts.fija: queda hasta que se toque.
  let anclaActual = null;
  function decir(texto, estado = 'feliz', opts = {}) {
    if (!texto) return;
    clearTimeout(burbujaTimer);
    caraEl.innerHTML = almaCara(estado);
    textoEl.textContent = texto;
    burbuja.dataset.estado = estado;
    burbuja.classList.toggle('fija', !!opts.fija);
    anclaActual = opts.celda || null;
    burbuja.hidden = false;
    ubicarBurbuja();
    burbuja.classList.remove('visible'); void burbuja.offsetWidth; burbuja.classList.add('visible');
    burbujaDesde = Date.now();
    if (!opts.fija) burbujaTimer = setTimeout(callar, opts.ms || 3500);
  }
  function ubicarBurbuja() {
    if (burbuja.hidden) return;
    const base = el.getBoundingClientRect();
    const marco = el.querySelector('.tablero-marco').getBoundingClientRect();
    const reglas = el.querySelector('.reglas').getBoundingClientRect();
    const MARGEN = 8, SEP = 16;
    burbuja.classList.remove('anclada', 'debajo', 'sobre-tablero');
    burbuja.style.left = burbuja.style.top = burbuja.style.width = '';
    if (anclaActual && tab) {
      const cel = tab.celdas[anclaActual[0]][anclaActual[1]].getBoundingClientRect();
      const ancho = Math.min(320, base.width - 2 * MARGEN);
      burbuja.classList.add('anclada');
      burbuja.style.width = ancho + 'px';
      const h = burbuja.offsetHeight;
      const cx = cel.left + cel.width / 2 - base.left;
      const left = Math.max(MARGEN, Math.min(base.width - ancho - MARGEN, cx - ancho / 2));
      const arriba = cel.top - base.top - h - 14;
      const minTop = parseFloat(getComputedStyle(el).paddingTop) || MARGEN;
      let top;
      if (arriba >= minTop) top = arriba;
      else { top = cel.bottom - base.top + 14; burbuja.classList.add('debajo'); }
      top = Math.min(top, base.height - h - MARGEN);
      burbuja.style.left = left + 'px';
      burbuja.style.top = top + 'px';
      burbuja.style.setProperty('--cola', Math.max(20, Math.min(ancho - 20, cx - left)) + 'px');
      return;
    }
    const h = burbuja.offsetHeight;
    let top = marco.top - base.top - h - SEP;
    if (top < reglas.bottom - base.top + 4) { // no hay lugar: se apoya sobre el borde del tablero
      top = marco.top - base.top + 6;
      burbuja.classList.add('sobre-tablero');
    }
    burbuja.style.top = top + 'px';
  }
  function callar() {
    clearTimeout(burbujaTimer);
    if (burbuja.hidden || !burbuja.classList.contains('visible')) return;
    burbuja.classList.remove('visible');
    burbujaTimer = setTimeout(() => { burbuja.hidden = true; anclaActual = null; }, 260);
  }
  burbuja.addEventListener('click', callar);

  function limpiarTimers() {
    timers.forEach(t => clearTimeout(t));
    timers.clear();
  }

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
    tab = crearTablero(caja, p, m, toque);
    tab.ajustar();
    decir(azar(D.frases.inicioNivel), 'feliz');
  }

  function toque(r, c) {
    if (!burbuja.hidden && (!burbuja.classList.contains('fija') || Date.now() - burbujaDesde > 1200)) callar();
    if (bloqueado) return;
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
    const res = cerrar(p, r, c);
    if (res === 'fija') {
      tab.actualizarCelda(r, c);
      tab.efecto(r, c, 'brilla', 900);
      tab.actualizarCupos();
      if (completa(p)) ganar();
      return;
    }
    // Error: se muestra en rojo, tiembla y se vacía. El llamado queda en el legajo (persistente).
    tab.pintarError(r, c, vMal);
    tab.efecto(r, c, 'error', 760);
    setTimeout(() => { tab.actualizarCelda(r, c); tab.actualizarCupos(); }, 760);
    const quedan = sumarLlamado();
    if (quedan <= 0) {
      bloqueado = true;
      limpiarTimers();
      setTimeout(suspension, 850);
    } else {
      decir(azar(D.frases.error), 'decepcionada', { ms: 2600 });
    }
  }

  // Legajo lleno a mitad de agenda: suspensión (reemplaza al despido)
  function suspension() {
    racha = 0;
    vaciarPendientes(p);
    tab.actualizarTodo();
    decir(azar(D.frases.legajoLleno), 'decepcionada');
    const retomar = (frase, estado) => {
      bloqueado = false;
      decir(frase, estado);
    };
    modalLegajoLleno({
      alReeducar: (frase) => retomar(frase, 'sospechosa'),
      alPrescribir: () => retomar(azar(D.frases.prescripcion), 'feliz'),
      alSalir: () => pantallaMapa(mi)
    });
  }

  async function pista() {
    if (bloqueado || completa(p)) return;
    bloqueado = true;
    // se congelan las confirmaciones pendientes mientras dura el anuncio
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
    tab.efecto(paso.r, paso.c, 'pista', 2400);
    decir(paso.porque || 'Esta casilla salía sola. Igual lo anotamos como capacitación.', 'feliz', { fija: true, celda: PISTA_ARRIBA ? null : [paso.r, paso.c] });
    if (completa(p)) ganar();
  }

  function ganar() {
    bloqueado = true;
    limpiarTimers();
    const est = sellosGanados(p);
    registrarVictoria(nivel.id, est);
    racha++;
    const extra = racha >= 3 ? azar(D.frases.racha) : (p.pistas === 0 ? azar(D.frases.sinPistas) : '');
    const lista = (D.frases.victoria && D.frases.victoria[String(est)]) || [];
    const linea = azar(lista);
    tab.ganar();
    decir(linea, 'feliz');
    setTimeout(() => {
      const { capa, cerrar: cerrarModal } = abrirModal(`
        <div class="victoria">
          <div class="victoria-escena">
            <div class="rayos" aria-hidden="true"></div>
            ${alma('feliz', 'alma-victoria')}
            <div class="estampa" aria-hidden="true"><span>Aprobado</span></div>
          </div>
          <p class="modal-etiqueta">${esc(m.nombre)}</p>
          <h2 class="modal-titulo">Agenda ${nivel.n} aprobada</h2>
          <div class="victoria-sellos" aria-label="${est} de 3 sellos">${[0, 1, 2].map(k => sello(k < est, 'grande s' + k)).join('')}</div>
          <p class="modal-texto">${esc(linea)}</p>
          ${extra ? `<p class="modal-nota">${esc(extra)}</p>` : ''}
          <div class="modal-botones">
            <button class="boton boton-primario siguiente">Siguiente agenda</button>
            <button class="boton boton-suave al-mundo">Volver a la torre</button>
          </div>
        </div>`, 'modal-victoria');
      confeti(capa);
      capa.querySelector('.siguiente').addEventListener('click', () => {
        cerrarModal();
        const ms = mundos();
        if (ni + 1 < m.niveles.length) entrarANivel(mi, ni + 1);
        else if (mi + 1 < ms.length && mundoDesbloqueado(ms, mi + 1)) entrarANivel(mi + 1, 0);
        else pantallaMapa(mi);
      });
      capa.querySelector('.al-mundo').addEventListener('click', () => { cerrarModal(); pantallaMapa(mi); });
    }, 700);
  }

  el.querySelector('.volver').addEventListener('click', () => pantallaMapa(mi));
  el.querySelector('.accion-pista').addEventListener('click', pista);
  el.querySelector('.accion-reiniciar').addEventListener('click', () => {
    if (legajoLleno()) { if (!document.querySelector('.modal-suspension')) suspension(); return; }
    if (!bloqueado || completa(p)) armar();
  });
  el.querySelector('.accion-ayuda').addEventListener('click', () => abrirTutorial());
  el.querySelectorAll('.regla').forEach(b => b.addEventListener('click', () => abrirTutorial()));

  armar();
  const ro = new ResizeObserver(() => { if (tab) tab.ajustar(); ubicarBurbuja(); });
  ro.observe(el);
  limpiezas.push(() => { ro.disconnect(); limpiarTimers(); });

  // Ganchos para QA
  window.__human = { partida: () => p, confirmar, toque };
}
