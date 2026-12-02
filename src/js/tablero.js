// Tablero (la agenda): render y actualización de casillas y cupos.
import { iconoAct, pastillaCupo, esquinaTablero } from './arte.js';
import { conteoReuniones, NOMBRE } from './juego.js';

const GAP = 4;

export function crearTablero(envoltura, p, mundo, onToque) {
  const n = p.n;
  const el = document.createElement('div');
  el.className = 'tablero tablero-' + n;
  el.style.setProperty('--n', n);
  el.setAttribute('role', 'grid');
  el.setAttribute('aria-label', 'Agenda: filas son días, columnas son horas');

  let html = `<div class="esquina-celda" title="Días hacia abajo, horas hacia la derecha">${esquinaTablero()}</div>`;
  for (let c = 0; c < n; c++) {
    html += `<div class="cabecera cabecera-hora" role="columnheader"><span class="cab-txt">${mundo.horas[c]}h</span>${pastillaCupo(p.nivel.cupoCols[c], `data-col="${c}"`)}</div>`;
  }
  for (let r = 0; r < n; r++) {
    html += `<div class="cabecera cabecera-dia" role="rowheader"><span class="cab-txt">${mundo.dias[r]}</span>${pastillaCupo(p.nivel.cupoFilas[r], `data-fila="${r}"`)}</div>`;
    for (let c = 0; c < n; c++) {
      html += `<button class="celda" data-r="${r}" data-c="${c}" role="gridcell"></button>`;
    }
  }
  el.innerHTML = html;
  envoltura.innerHTML = '';
  envoltura.appendChild(el);

  const celdas = [];
  for (let r = 0; r < n; r++) {
    celdas.push([]);
    for (let c = 0; c < n; c++) celdas[r].push(el.querySelector(`.celda[data-r="${r}"][data-c="${c}"]`));
  }
  const cuposF = [...el.querySelectorAll('.cupo[data-fila]')];
  const cuposC = [...el.querySelectorAll('.cupo[data-col]')];

  el.addEventListener('click', ev => {
    const b = ev.target.closest('.celda');
    if (!b) return;
    onToque(+b.dataset.r, +b.dataset.c);
  });

  function actualizarCelda(r, c) {
    const cel = p.celdas[r][c];
    const b = celdas[r][c];
    const tipoPrevio = b.dataset.v || '';
    if (tipoPrevio !== cel.v) {
      b.innerHTML = cel.v ? iconoAct(cel.v) : '';
      b.dataset.v = cel.v;
    }
    b.classList.toggle('dada', cel.estado === 'dada');
    b.classList.toggle('fija', cel.estado === 'fija');
    b.classList.toggle('pendiente', cel.estado === 'pendiente');
    const dia = mundo.dias[r], hora = mundo.horas[c] + ' h';
    const qué = cel.v ? NOMBRE[cel.v] : 'vacía';
    b.setAttribute('aria-label', `${dia}, ${hora}: ${qué}${cel.estado === 'dada' || cel.estado === 'fija' ? ', fija' : ''}`);
  }

  function actualizarCupos() {
    const { filas, cols } = conteoReuniones(p);
    const pinta = (nodo, tiene, cupo) => {
      nodo.classList.toggle('completo', tiene === cupo);
      nodo.classList.toggle('excedido', tiene > cupo);
      nodo.title = `Cupo de Reuniones: ${tiene} de ${cupo}`;
      nodo.setAttribute('aria-label', nodo.title);
    };
    cuposF.forEach((nodo, i) => pinta(nodo, filas[i], p.nivel.cupoFilas[i]));
    cuposC.forEach((nodo, i) => pinta(nodo, cols[i], p.nivel.cupoCols[i]));
  }

  function actualizarTodo() {
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) actualizarCelda(r, c);
    actualizarCupos();
  }

  // Reinicia el titileo de confirmación (lento → rápido, 2,6 s)
  function titilar(r, c) {
    const b = celdas[r][c];
    b.classList.remove('titila');
    void b.offsetWidth;
    b.classList.add('titila');
  }
  function apagar(r, c) {
    celdas[r][c].classList.remove('titila');
  }

  // Efecto temporal (clase CSS que se quita sola)
  function efecto(r, c, clase, ms) {
    const b = celdas[r][c];
    b.classList.remove(clase);
    void b.offsetWidth;
    b.classList.add(clase);
    setTimeout(() => b.classList.remove(clase), ms);
  }

  // Tamaño de casilla: el tablero ocupa el lugar que dejan los demás bloques de la pantalla
  function ajustar() {
    const pantalla = envoltura.closest('.nivel') || envoltura.parentElement;
    const W = envoltura.clientWidth;
    if (!W || !pantalla) return;
    const cs = getComputedStyle(pantalla);
    const gapP = parseFloat(cs.rowGap) || 0;
    let ocupado = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
    const hijos = [...pantalla.children].filter(h => getComputedStyle(h).position !== 'absolute');
    for (const h of hijos) if (h !== envoltura) ocupado += h.offsetHeight;
    ocupado += gapP * (hijos.length - 1) + 16; // aire mínimo
    const H = pantalla.clientHeight - ocupado;
    const etiqueta = 40;
    const cabecera = 40;
    const gap = n >= 7 ? GAP - 1 : GAP;
    const porAncho = (W - etiqueta - gap * n - 2) / n;
    const porAlto = (H - cabecera - gap * n) / n;
    const lado = Math.max(28, Math.min(64, Math.floor(Math.min(porAncho, porAlto))));
    el.style.setProperty('--celda', lado + 'px');
    el.style.setProperty('--etiqueta', etiqueta + 'px');
    el.style.setProperty('--cabecera', cabecera + 'px');
  }

  actualizarTodo();
  return { el, celdas, actualizarCelda, actualizarCupos, actualizarTodo, titilar, apagar, efecto, ajustar };
}
