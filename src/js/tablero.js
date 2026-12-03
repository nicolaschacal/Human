// Tablero (la agenda): render y actualización de casillas y cupos.
import { iconoAct, pastillaCupo, esquinaTablero } from './arte.js';
import { conteoReuniones, NOMBRE } from './juego.js';

// Separación entre casillas según el tamaño de la agenda
const GAPS = { 5: 5, 6: 5, 7: 4, 8: 3, 9: 3, 10: 3 };
const conRotulo = n => n <= 5; // a 5×5 las fichas llevan nombre; de 6×6 en adelante, solo ícono

export function crearTablero(envoltura, p, mundo, onToque) {
  const n = p.n;
  const el = document.createElement('div');
  el.className = 'tablero tablero-' + n + (conRotulo(n) ? ' con-rotulo' : '');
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
      html += `<button class="celda" data-r="${r}" data-c="${c}" role="gridcell" style="--d:${r + c}"></button>`;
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
      b.innerHTML = contenido(cel.v);
      b.dataset.v = cel.v;
    }
    b.classList.toggle('dada', cel.estado === 'dada');
    b.classList.toggle('fija', cel.estado === 'fija');
    b.classList.toggle('pendiente', cel.estado === 'pendiente');
    const dia = mundo.dias[r], hora = mundo.horas[c] + ' h';
    const qué = cel.v ? NOMBRE[cel.v] : 'vacía';
    b.setAttribute('aria-label', `${dia}, ${hora}: ${qué}${cel.estado === 'dada' || cel.estado === 'fija' ? ', fija' : ''}`);
  }

  function contenido(v) {
    if (!v) return '';
    return `<span class="ficha-cara">${iconoAct(v)}${conRotulo(n) ? `<span class="rot">${NOMBRE[v]}</span>` : ''}</span>`;
  }

  // Muestra un valor equivocado (en rojo) antes de vaciar la casilla
  function pintarError(r, c, v) {
    const b = celdas[r][c];
    b.innerHTML = contenido(v);
    b.dataset.v = v;
    b.classList.remove('pendiente');
  }

  function ganar() {
    el.classList.add('ganado');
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
    const pantalla = envoltura.closest('.nivel');
    const marco = envoltura.closest('.tablero-marco') || envoltura;
    const W = envoltura.clientWidth;
    if (!W || !pantalla) return;
    const cs = getComputedStyle(pantalla);
    const gapP = parseFloat(cs.rowGap) || 0;
    let ocupado = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
    const hijos = [...pantalla.children].filter(h => getComputedStyle(h).position !== 'absolute' && getComputedStyle(h).display !== 'none');
    for (const h of hijos) if (h !== marco) ocupado += h.offsetHeight;
    ocupado += marco.offsetHeight - envoltura.offsetHeight; // pestaña y relleno del marco
    ocupado += gapP * (hijos.length - 1) + 4;
    // Diseño M1: el marco crece (flex) y su alto ya es el espacio libre para el tablero
    const H = pantalla.classList.contains('m1') ? marco.clientHeight - 6 : pantalla.clientHeight - ocupado;
    const gap = GAPS[n] || 2;
    const etiqueta = 26;
    const cabecera = 31;
    const porAncho = (W - etiqueta - gap * n) / n;
    const porAlto = (H - cabecera - gap * n) / n;
    const lado = Math.max(24, Math.min(76, Math.floor(Math.min(porAncho, porAlto))));
    el.style.setProperty('--celda', lado + 'px');
    el.style.setProperty('--gap', gap + 'px');
    el.style.setProperty('--etiqueta', etiqueta + 'px');
    el.style.setProperty('--cabecera', cabecera + 'px');
    el.dataset.talla = lado < 34 ? 's' : lado < 54 ? 'm' : 'l';
  }

  actualizarTodo();
  return { el, celdas, actualizarCelda, actualizarCupos, actualizarTodo, titilar, apagar, efecto, ajustar, pintarError, ganar };
}
