// Pantallas: inicio, mundo, nivel, tutorial, memos y modales.
import { alma, almaCara, humano, escenaInicio, iconoAct, diagramaRegla, ICONO, llamado, sello } from './arte.js';
import {
  crearPartida, ciclar, cerrar, despedido, reincorporar, completa, sellosGanados,
  siguientePaso, aplicarPaso, pendientes, vaciarPendientes, azar, MAX_LLAMADOS
} from './juego.js';
import { crearTablero } from './tablero.js';
import { mostrarAnuncio } from './anuncios.js';
import {
  estrellasDe, registrarVictoria, tutorialVisto, marcarTutorial, memoVisto, marcarMemo,
  mundoDesbloqueado, nivelDesbloqueado, sellosDeMundo, siguientePendiente
} from './progreso.js';

const CONFIRMACION_MS = 2600;
const DIFICULTAD = { facil: 'Fácil', medio: 'Media', dificil: 'Difícil' };
const TITULOS_REGLAS = [
  'La hora de después no repite la de antes',
  'El día siguiente tampoco',
  'Respetá el cupo de Reuniones'
];

let D = null;          // datos { niveles, frases }
let raiz = null;       // #app
let limpiezaPantalla = null;
let racha = 0;

const esc = s => String(s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
const mundos = () => D.niveles.mundos;

export function iniciarUI(datos, app) {
  D = datos;
  raiz = app;
  pantallaInicio();
  if (!tutorialVisto()) setTimeout(() => abrirTutorial(), 350);
}

function montar(html, clase) {
  if (limpiezaPantalla) { limpiezaPantalla(); limpiezaPantalla = null; }
  document.querySelectorAll('.capa').forEach(c => c.remove());
  raiz.innerHTML = `<main class="pantalla ${clase}">${html}</main>`;
  raiz.scrollTop = 0;
  window.scrollTo(0, 0);
  document.body.dataset.pantalla = clase;
  return raiz.firstElementChild;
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
  const cerrarModal = () => {
    capa.classList.remove('visible');
    setTimeout(() => capa.remove(), 220);
  };
  const caja = capa.querySelector('.modal');
  caja.tabIndex = -1;
  setTimeout(() => caja.focus({ preventScroll: true }), 60);
  return { capa, cerrar: cerrarModal };
}

// ---------- INICIO ----------
function pantallaInicio() {
  const ms = mundos();
  const sig = siguientePendiente(ms);
  const saludo = azar(D.frases.saludo || D.frases.inicioNivel);
  const letras = 'HUMAN'.split('').map((l, i) => `<span class="letra l${i}">${l}</span>`).join('');

  const tarjetas = ms.map((m, i) => {
    const abierto = mundoDesbloqueado(ms, i);
    const sellos = sellosDeMundo(m), total = m.niveles.length * 3;
    const hechos = m.niveles.filter(nv => estrellasDe(nv.id) > 0).length;
    const rango = `${m.dias[0]} a ${m.dias[m.dias.length - 1]}, de ${m.horas[0]} a ${m.horas[m.horas.length - 1]} h`;
    return `
      <button class="mundo-tarjeta ${abierto ? '' : 'bloqueado'}" data-mundo="${i}" ${abierto ? '' : 'aria-disabled="true"'}>
        <span class="mundo-grilla g${m.tamano}" aria-hidden="true">${'<i></i>'.repeat(9)}<b>${m.tamano}×${m.tamano}</b></span>
        <span class="mundo-info">
          <span class="mundo-nombre">${esc(m.nombre)}</span>
          <span class="mundo-rango">${esc(rango)}</span>
          ${abierto
            ? `<span class="mundo-progreso"><span class="barra"><span style="width:${(100 * sellos / total).toFixed(1)}%"></span></span><span class="mundo-sellos">${sello(true, 'mini')}${sellos}<small>/${total}</small></span></span>
               <span class="mundo-hechos">${hechos} de ${m.niveles.length} agendas aprobadas</span>`
            : `<span class="mundo-candado">${ICONO.candado} Aprobá «${esc(ms[i - 1].nombre)}» para entrar</span>`}
        </span>
      </button>`;
  }).join('');

  const nivelSig = ms[sig.mi].niveles[sig.ni];
  const el = montar(`
    <header class="logo">
      <h1 class="logo-titulo" aria-label="HUMAN">${letras}</h1>
      <p class="logo-sub">Recursos Humanos a cargo de ${esc(D.frases.ia.nombre)}, ${esc(D.frases.ia.sigla.charAt(0).toLowerCase() + D.frases.ia.sigla.slice(1))}</p>
    </header>
    <section class="escena-caja">
      <div class="globo globo-escena"><p>${esc(saludo)}</p></div>
      ${escenaInicio()}
    </section>
    <div class="fichar-caja">
      <button class="boton boton-primario boton-fichar">Fichar entrada</button>
      <p class="fichar-sub">Te toca la agenda ${nivelSig.n} de ${esc(ms[sig.mi].nombre)}</p>
    </div>
    <section class="mundos">
      <h2 class="seccion-titulo">Tus semanas laborales</h2>
      ${tarjetas}
    </section>
    <footer class="pie">
      <button class="boton boton-suave boton-reglas">${ICONO.ayuda}<span>Cómo se juega</span></button>
    </footer>
  `, 'inicio');

  el.querySelector('.boton-fichar').addEventListener('click', () => entrarANivel(sig.mi, sig.ni));
  el.querySelector('.boton-reglas').addEventListener('click', () => abrirTutorial());
  el.querySelectorAll('.mundo-tarjeta').forEach(b => b.addEventListener('click', () => {
    const i = +b.dataset.mundo;
    if (!mundoDesbloqueado(ms, i)) {
      b.classList.remove('niega'); void b.offsetWidth; b.classList.add('niega');
      return;
    }
    pantallaMundo(i);
  }));
}

// ---------- MUNDO ----------
function pantallaMundo(mi) {
  const ms = mundos();
  const m = ms[mi];
  const sig = siguientePendiente(ms);
  const botones = m.niveles.map((nv, ni) => {
    const abierto = nivelDesbloqueado(ms, mi, ni);
    const est = estrellasDe(nv.id);
    const actual = sig.mi === mi && sig.ni === ni && est === 0;
    const sellos = [0, 1, 2].map(k => sello(k < est, 'mini')).join('');
    return `<button class="nivel-boton ${abierto ? '' : 'bloqueado'} ${est ? 'aprobado' : ''} ${actual ? 'actual' : ''}" data-nivel="${ni}"
      aria-label="Agenda ${nv.n}${abierto ? (est ? ', ' + est + ' sellos' : '') : ', bloqueada'}" ${abierto ? '' : 'disabled'}>
      ${abierto ? `<span class="nivel-num">${nv.n}</span><span class="nivel-sellos">${sellos}</span>` : `<span class="nivel-candado">${ICONO.candado}</span>`}
    </button>`;
  }).join('');
  const total = m.niveles.length * 3;
  const el = montar(`
    <header class="barra-superior">
      <button class="boton-redondo volver" aria-label="Volver al inicio">${ICONO.atras}</button>
      <div class="barra-centro">
        <h1 class="barra-titulo">${esc(m.nombre)}</h1>
        <p class="barra-sub">Agendas de ${m.tamano}×${m.tamano}, ${m.dias[0]} a ${m.dias[m.dias.length - 1]}</p>
      </div>
      <span class="sellos-total">${sello(true, 'mini')}${sellosDeMundo(m)}<small>/${total}</small></span>
    </header>
    <button class="memo-recordar">
      ${almaCara('feliz')}
      <span><b>Memo de ${esc(D.frases.ia.nombre)}</b><br>${esc(recortar(D.frases.memoMundo[String(m.id)] || '', 70))}</span>
    </button>
    <section class="niveles-grilla">${botones}</section>
  `, 'mundo');
  el.querySelector('.volver').addEventListener('click', pantallaInicio);
  el.querySelector('.memo-recordar').addEventListener('click', () => mostrarMemo(m));
  el.querySelectorAll('.nivel-boton:not(.bloqueado)').forEach(b =>
    b.addEventListener('click', () => entrarANivel(mi, +b.dataset.nivel)));
  if (!memoVisto(m.id)) setTimeout(() => mostrarMemo(m), 250);
  const act = el.querySelector('.nivel-boton.actual');
  if (act) act.scrollIntoView({ block: 'center' });
}

function recortar(t, n) {
  return t.length > n ? t.slice(0, n).replace(/\s+\S*$/, '') + '…' : t;
}

function mostrarMemo(m, alCerrar) {
  marcarMemo(m.id);
  const { capa, cerrar } = abrirModal(`
    <div class="memo">
      <div class="memo-cabeza">
        ${alma('sospechosa', 'alma-memo')}
        <div>
          <p class="memo-tipo">Memo interno</p>
          <p class="memo-meta">De: ${esc(D.frases.ia.nombre)}, RRHH<br>Para: vos</p>
          <p class="memo-asunto">Asunto: ${esc(m.nombre)}</p>
        </div>
      </div>
      <p class="memo-texto">${esc(D.frases.memoMundo[String(m.id)] || '')}</p>
      <button class="boton boton-primario">Firmar de conformidad</button>
    </div>`, 'modal-memo');
  capa.querySelector('button').addEventListener('click', () => { cerrar(); if (alCerrar) alCerrar(); });
}

function entrarANivel(mi, ni) {
  const m = mundos()[mi];
  if (!memoVisto(m.id)) {
    pantallaNivel(mi, ni);
    setTimeout(() => mostrarMemo(m), 200);
    return;
  }
  pantallaNivel(mi, ni);
}

// ---------- TUTORIAL ----------
function abrirTutorial(alCerrar) {
  const pasos = (D.frases.tutorial || []).slice(0, 3);
  let i = 0;
  const { capa, cerrar } = abrirModal(`
    <div class="tuto">
      <div class="tuto-cabeza">
        ${almaCara('feliz', 'tuto-alma')}
        <p class="tuto-intro">${esc(D.frases.ia.nombre)} te explica las políticas de la empresa</p>
      </div>
      <div class="tuto-lamina"></div>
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

// ---------- NIVEL ----------
function pantallaNivel(mi, ni) {
  const m = mundos()[mi];
  const nivel = m.niveles[ni];
  let p = crearPartida(m, nivel);
  let bloqueado = false;
  const timers = new Map();
  const clave = (r, c) => r * 100 + c;

  const tarjetas = TITULOS_REGLAS.map((t, i) =>
    `<button class="regla" data-regla="${i}" aria-label="${esc(t)}">${diagramaRegla(i)}<span>${esc(t)}</span></button>`).join('');

  const el = montar(`
    <header class="barra-superior barra-nivel">
      <button class="boton-redondo volver" aria-label="Volver al mundo">${ICONO.atras}</button>
      <div class="barra-centro">
        <h1 class="barra-titulo">Nivel ${nivel.n}</h1>
        <p class="barra-sub">${esc(m.nombre)} <span class="chip-dif dif-${nivel.dificultad}">${DIFICULTAD[nivel.dificultad] || nivel.dificultad}</span></p>
      </div>
    </header>
    <div class="llamados" aria-live="polite"></div>
    <section class="reglas">${tarjetas}</section>
    <div class="leyenda" aria-label="Actividades">
      <span class="chip cT">${iconoAct('T')}Trabajo</span><span class="chip cR">${iconoAct('R')}Reunión</span><span class="chip cP">${iconoAct('P')}Pausa</span>
    </div>
    <section class="tablero-caja"></section>
    <div class="mensaje" aria-live="polite">
      <div class="mensaje-cara"></div>
      <p class="mensaje-texto"></p>
    </div>
    <nav class="acciones">
      <button class="accion accion-pista" aria-label="Pista: ver video de capacitación">
        <span class="accion-circulo">${ICONO.pista}<span class="insignia-anuncio">${ICONO.play}</span></span><span class="accion-txt">Pista</span>
      </button>
      <button class="accion accion-reiniciar" aria-label="Reiniciar agenda">
        <span class="accion-circulo">${ICONO.reiniciar}</span><span class="accion-txt">Reiniciar</span>
      </button>
      <button class="accion accion-ayuda" aria-label="Ver reglas">
        <span class="accion-circulo">${ICONO.ayuda}</span><span class="accion-txt">Reglas</span>
      </button>
    </nav>
  `, 'nivel');

  const caja = el.querySelector('.tablero-caja');
  const llamadosEl = el.querySelector('.llamados');
  const caraEl = el.querySelector('.mensaje-cara');
  const textoEl = el.querySelector('.mensaje-texto');
  const mensajeEl = el.querySelector('.mensaje');
  let tab = null;

  function decir(texto, estado = 'feliz') {
    caraEl.innerHTML = almaCara(estado);
    textoEl.textContent = texto;
    mensajeEl.dataset.estado = estado;
    mensajeEl.classList.remove('nuevo'); void mensajeEl.offsetWidth; mensajeEl.classList.add('nuevo');
  }

  function pintarLlamados() {
    let h = '';
    for (let k = 0; k < MAX_LLAMADOS; k++) h += llamado(k < p.llamados);
    const quedan = MAX_LLAMADOS - p.llamados;
    const op = quedan === 1 ? '1 oportunidad' : quedan > 0 ? quedan + ' oportunidades' : 'sin oportunidades';
    llamadosEl.innerHTML = `<span class="llamados-txt">Llamados de atención:</span><span class="llamados-iconos">${h}</span><span class="llamados-op">${op}</span>`;
    llamadosEl.setAttribute('aria-label', `Llamados de atención: ${p.llamados} de ${MAX_LLAMADOS}`);
  }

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
    pintarLlamados();
    decir(azar(D.frases.inicioNivel), 'feliz');
  }

  function toque(r, c) {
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
      tab.efecto(r, c, 'brilla', 1000);
      tab.actualizarCupos();
      if (completa(p)) ganar();
      return;
    }
    // Error: se muestra en rojo, tiembla y se vacía
    const b = tab.celdas[r][c];
    b.innerHTML = iconoAct(vMal);
    b.dataset.v = vMal;
    b.classList.remove('pendiente');
    tab.efecto(r, c, 'error', 760);
    setTimeout(() => { tab.actualizarCelda(r, c); tab.actualizarCupos(); }, 760);
    pintarLlamados();
    llamadosEl.classList.remove('sacude'); void llamadosEl.offsetWidth; llamadosEl.classList.add('sacude');
    if (despedido(p)) {
      bloqueado = true;
      limpiarTimers();
      setTimeout(despido, 800);
    } else {
      decir(azar(D.frases.error), 'decepcionada');
    }
  }

  function despido() {
    racha = 0;
    vaciarPendientes(p);
    tab.actualizarTodo();
    const lineaDespido = azar(D.frases.despido);
    decir(lineaDespido, 'decepcionada');
    const { capa, cerrar: cerrarModal } = abrirModal(`
      <div class="despido">
        <div class="despido-escena">
          ${alma('decepcionada', 'alma-despido')}
          <div class="caja-carton" aria-hidden="true">${humano('humano-caja')}<span class="caja-frente"><b>Mis cosas</b></span></div>
        </div>
        <h2 class="modal-titulo">Despido</h2>
        <p class="modal-texto">${esc(lineaDespido)}</p>
        <div class="modal-botones">
          <button class="boton boton-primario reincorporar"><span class="insignia-anuncio en-boton">${ICONO.play}</span>Reincorporarme</button>
          <button class="boton boton-suave reiniciar">Reiniciar agenda</button>
        </div>
      </div>`, 'modal-despido');
    capa.querySelector('.reincorporar').addEventListener('click', async () => {
      cerrarModal();
      await mostrarAnuncio({ subtitulo: 'Video de reincorporación', frase: azar(D.frases.pausaPublicitaria) });
      reincorporar(p);
      bloqueado = false;
      pintarLlamados();
      decir(azar(D.frases.reincorporacion), 'sospechosa');
    });
    capa.querySelector('.reiniciar').addEventListener('click', () => { cerrarModal(); armar(); });
  }

  async function pista() {
    if (bloqueado || completa(p)) return;
    bloqueado = true;
    // se congelan las confirmaciones pendientes mientras dura el anuncio
    const enEspera = pendientes(p);
    limpiarTimers();
    enEspera.forEach(([r, c]) => tab.apagar(r, c));
    await mostrarAnuncio({ subtitulo: azar(D.frases.pista), frase: azar(D.frases.pausaPublicitaria) });
    bloqueado = false;
    const paso = siguientePaso(p);
    enEspera.forEach(([r, c]) => { if (!paso || paso.r !== r || paso.c !== c) programar(r, c); });
    if (!paso) return;
    aplicarPaso(p, paso);
    tab.actualizarCelda(paso.r, paso.c);
    tab.actualizarCupos();
    tab.efecto(paso.r, paso.c, 'pista', 2400);
    decir(paso.porque || 'Esta casilla salía sola. Igual lo anotamos como capacitación.', 'feliz');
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
    tab.el.classList.add('ganado');
    decir(linea, 'feliz');
    setTimeout(() => {
      const { capa, cerrar: cerrarModal } = abrirModal(`
        <div class="victoria">
          <div class="victoria-escena">
            ${alma('feliz', 'alma-victoria')}
            <div class="estampa" aria-hidden="true"><span>APROBADO</span></div>
          </div>
          <h2 class="modal-titulo">Agenda ${nivel.n} aprobada</h2>
          <div class="victoria-sellos" aria-label="${est} de 3 sellos">${[0, 1, 2].map(k => sello(k < est, 'grande s' + k)).join('')}</div>
          <p class="modal-texto">${esc(linea)}</p>
          ${extra ? `<p class="modal-nota">${esc(extra)}</p>` : ''}
          <div class="modal-botones">
            <button class="boton boton-primario siguiente">Siguiente agenda</button>
            <button class="boton boton-suave al-mundo">Volver al mundo</button>
          </div>
        </div>`, 'modal-victoria');
      capa.querySelector('.siguiente').addEventListener('click', () => {
        cerrarModal();
        const ms = mundos();
        if (ni + 1 < m.niveles.length) entrarANivel(mi, ni + 1);
        else if (mi + 1 < ms.length && mundoDesbloqueado(ms, mi + 1)) entrarANivel(mi + 1, 0);
        else pantallaMundo(mi);
      });
      capa.querySelector('.al-mundo').addEventListener('click', () => { cerrarModal(); pantallaMundo(mi); });
    }, 650);
  }

  el.querySelector('.volver').addEventListener('click', () => pantallaMundo(mi));
  el.querySelector('.accion-pista').addEventListener('click', pista);
  el.querySelector('.accion-reiniciar').addEventListener('click', () => { if (!bloqueado || completa(p)) armar(); });
  el.querySelector('.accion-ayuda').addEventListener('click', () => abrirTutorial());
  el.querySelectorAll('.regla').forEach(b => b.addEventListener('click', () => abrirTutorial()));

  armar();
  const ro = new ResizeObserver(() => tab && tab.ajustar());
  ro.observe(el);
  limpiezaPantalla = () => { ro.disconnect(); limpiarTimers(); };

  // Ganchos para QA
  window.__human = { partida: () => p, confirmar, toque };
}
