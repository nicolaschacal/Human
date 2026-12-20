// Tablero (la agenda): render y actualización de casillas, cupos y la MAIA de la esquina.
import { iconoAct, maiaMini, ICONO } from './arte.js';
import { conteoReuniones, NOMBRE } from './juego.js';
import { t, diaCorto, horaTxt } from './i18n.js';

const GAPS = { 5: 6, 6: 5, 7: 4, 8: 4, 9: 3, 10: 3 };
const ESQUINA = 30;          // ancho de la columna de días (y de la MAIA de la esquina)
const CABECERA = 44;         // alto de la fila de horas
export const SOLO_COLOR_DESDE = Infinity; // las fichas siempre llevan ícono (poner 8 para probar solo color desde 8×8)

// Cada nivel trae su tamaño y sus etiquetas (días/horas); los datos viejos las tenían en el mundo.
export function etiquetas(mundo, nivel) {
  return { dias: nivel.dias || mundo.dias, horas: nivel.horas || mundo.horas };
}

export function crearTablero(envoltura, p, mundo, onToque) {
  const n = p.n;
  const { dias, horas } = etiquetas(mundo, p.nivel);
  const soloColor = n >= SOLO_COLOR_DESDE;
  const el = document.createElement('div');
  el.className = 'tablero recien' + (soloColor ? ' solo-color' : '') + (n >= 8 ? ' chico' : '');
  setTimeout(() => el.classList.remove('recien'), 2 * n * 30 + 600);
  el.style.setProperty('--n', n);
  el.setAttribute('role', 'grid');
  el.setAttribute('aria-label', t('tablero.aria'));

  let html = `<div class="esquina" title="${t('tablero.maiaSupervisa')}" aria-hidden="true">${maiaMini('sospechosa')}</div>`;
  for (let c = 0; c < n; c++) {
    html += `<div class="cab cab-hora" role="columnheader"><span class="cab-txt">${horas[c]}</span><span class="cupo" data-col="${c}">${p.nivel.cupoCols[c]}</span></div>`;
  }
  for (let r = 0; r < n; r++) {
    html += `<div class="cab cab-dia" role="rowheader"><span class="cab-txt">${diaCorto(dias[r])}</span><span class="cupo" data-fila="${r}">${p.nivel.cupoFilas[r]}</span></div>`;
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
  const esquina = el.querySelector('.esquina');

  el.addEventListener('click', ev => {
    const b = ev.target.closest('.celda');
    if (!b) return;
    onToque(+b.dataset.r, +b.dataset.c);
  });

  // ---- MAIA de la esquina: parpadea, mira la casilla tocada y cambia de cara ----
  let estadoBase = 'sospechosa', timerCara = null;
  function pintarMaia(estado) {
    if (esquina.dataset.estado === estado) return;
    esquina.dataset.estado = estado;
    esquina.innerHTML = maiaMini(estado);
  }
  function maiaReacciona(estado, ms = 1400) {
    clearTimeout(timerCara);
    pintarMaia(estado);
    esquina.classList.remove('salta'); void esquina.offsetWidth; esquina.classList.add('salta');
    if (ms) timerCara = setTimeout(() => pintarMaia(estadoBase), ms);
  }
  function maiaBase(estado) { estadoBase = estado; pintarMaia(estado); }
  function mirar(r, c) {
    const mx = n > 1 ? (c / (n - 1)) * 5 + 1 : 3;
    const my = n > 1 ? (r / (n - 1)) * 5 + 1 : 3;
    esquina.style.setProperty('--mx', mx.toFixed(1) + 'px');
    esquina.style.setProperty('--my', my.toFixed(1) + 'px');
    clearTimeout(esquina._mira);
    esquina._mira = setTimeout(() => { esquina.style.setProperty('--mx', '0px'); esquina.style.setProperty('--my', '0px'); }, 1600);
  }
  pintarMaia('sospechosa');

  function contenido(v) {
    if (!v) return '';
    return soloColor ? (v === 'R' ? '<span class="punto"></span>' : '') : iconoAct(v);
  }

  function actualizarCelda(r, c) {
    const cel = p.celdas[r][c];
    const b = celdas[r][c];
    if ((b.dataset.v || '') !== cel.v) {
      b.innerHTML = contenido(cel.v);
      b.dataset.v = cel.v;
    }
    b.classList.toggle('dada', cel.estado === 'dada');
    b.classList.toggle('fija', cel.estado === 'fija');
    b.classList.toggle('pendiente', cel.estado === 'pendiente');
    const dia = diaCorto(dias[r]), hora = horaTxt(horas[c]);
    const que = cel.v ? NOMBRE[cel.v] : t('tablero.vacia');
    b.setAttribute('aria-label', `${dia}, ${hora}: ${que}${cel.estado === 'dada' || cel.estado === 'fija' ? t('tablero.fija') : ''}`);
  }

  // Muestra el valor equivocado (en rojo) antes de vaciar la casilla
  function pintarError(r, c, v) {
    const b = celdas[r][c];
    b.innerHTML = contenido(v);
    b.dataset.v = v;
    b.classList.remove('pendiente');
  }

  function actualizarCupos() {
    const { filas, cols } = conteoReuniones(p);
    const pinta = (nodo, tiene, cupo) => {
      const antes = nodo.classList.contains('completo');
      if (tiene === cupo && !antes && nodo.dataset.pintado) {
        nodo.classList.remove('salta'); void nodo.offsetWidth; nodo.classList.add('salta');
      }
      nodo.dataset.pintado = '1';
      nodo.classList.toggle('completo', tiene === cupo);
      nodo.classList.toggle('excedido', tiene > cupo);
      nodo.title = t('tablero.cupo', { n: tiene, c: cupo });
      nodo.setAttribute('aria-label', nodo.title);
    };
    cuposF.forEach((nodo, i) => pinta(nodo, filas[i], p.nivel.cupoFilas[i]));
    cuposC.forEach((nodo, i) => pinta(nodo, cols[i], p.nivel.cupoCols[i]));
  }

  function actualizarTodo() {
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) actualizarCelda(r, c);
    actualizarCupos();
  }

  // Titileo de confirmación (lento → rápido, 2,6 s)
  function titilar(r, c) {
    const b = celdas[r][c];
    b.classList.remove('titila'); void b.offsetWidth; b.classList.add('titila');
  }
  function apagar(r, c) { celdas[r][c].classList.remove('titila'); }

  function efecto(r, c, clase, ms) {
    const b = celdas[r][c];
    b.classList.remove(clase); void b.offsetWidth; b.classList.add(clase);
    setTimeout(() => b.classList.remove(clase), ms);
  }

  // Brillo que recorre un día (fila) y/o una hora (columna) completos, desde la casilla recién fijada
  function barrido(r, c, fila, col) {
    const marcar = (b, dist) => {
      b.style.setProperty('--sd', dist * 45 + 'ms');
      b.classList.remove('destella'); void b.offsetWidth; b.classList.add('destella');
      setTimeout(() => b.classList.remove('destella'), 700 + dist * 45);
    };
    if (fila) for (let k = 0; k < n; k++) marcar(celdas[r][k], Math.abs(k - c));
    if (col) for (let k = 0; k < n; k++) if (!fila || k !== r) marcar(celdas[k][c], Math.abs(k - r));
  }

  // Zona de pista: brillo amarillo suave en las casillas y en los cupos de la fila/columna
  function resaltarZona(zona, fila, colu) {
    limpiarZona();
    zona.forEach(([r, c]) => celdas[r][c].classList.add('zona'));
    if (fila != null) cuposF[fila].classList.add('zona');
    if (colu != null) cuposC[colu].classList.add('zona');
  }
  function limpiarZona() {
    el.querySelectorAll('.zona').forEach(x => x.classList.remove('zona'));
  }

  function ganar() { el.classList.add('ganado'); maiaBase('feliz'); }

  // ---- Días con plazo de entrega (año 2) ----
  // eje 'f' = un día (fila), 'c' = una hora (columna). El cupo de esa línea lleva un aro amarillo que se vacía
  // (--p de 100 a 0) y un relojito; las casillas vacías de la línea, un borde amarillo suave.
  const lineaDe = (eje, i) => Array.from({ length: n }, (_, k) => (eje === 'f' ? celdas[i][k] : celdas[k][i]));
  const cupoDe = (eje, i) => (eje === 'f' ? cuposF[i] : cuposC[i]);
  function plazo(eje, i, estado, pct = 100) {
    const cu = cupoDe(eje, i), cab = cu.parentElement;
    if (!cu.querySelector('.cupo-marca')) cu.insertAdjacentHTML('beforeend', '<span class="cupo-marca" aria-hidden="true"></span>');
    const marca = cu.querySelector('.cupo-marca');
    const activo = estado === 'activo';
    cu.classList.toggle('plazo', activo);
    cab.classList.toggle('con-plazo', activo);
    cab.classList.toggle('urge', activo && pct <= 15);
    if (activo) cu.style.setProperty('--p', Math.max(0, Math.min(100, pct)).toFixed(1));
    const tipo = activo ? 'reloj' : estado === 'entregado' ? 'candado' : '';
    if (marca.dataset.tipo !== tipo) {
      marca.dataset.tipo = tipo;
      marca.className = 'cupo-marca' + (tipo ? ' ' + tipo : '');
      marca.innerHTML = tipo ? ICONO[tipo] : '';
    }
    lineaDe(eje, i).forEach(b => b.classList.toggle('en-plazo', activo));
  }
  // Se venció: las fichas puestas a mano se desarman en cascada. Devuelve cuánto dura (ms).
  function desarmar(lista) {
    lista.forEach(([r, c], k) => {
      const b = celdas[r][c];
      b.style.setProperty('--sd', k * 70 + 'ms');
      b.classList.remove('desarma'); void b.offsetWidth; b.classList.add('desarma');
    });
    const ms = 420 + lista.length * 70;
    setTimeout(() => lista.forEach(([r, c]) => celdas[r][c].classList.remove('desarma')), ms + 40);
    return ms;
  }
  // Sello derecho sobre la línea (ENTREGADO), que se va solo
  function sellar(eje, i, texto) {
    const linea = lineaDe(eje, i), a = linea[0], z = linea[n - 1];
    const s = document.createElement('div');
    s.className = 'sello-linea';
    s.textContent = texto;
    s.setAttribute('aria-hidden', 'true');
    el.appendChild(s);
    if (eje === 'f') { s.style.left = ((a.offsetLeft + z.offsetLeft + z.offsetWidth) / 2 - s.offsetWidth / 2) + 'px'; s.style.top = (a.offsetTop + a.offsetHeight / 2 - s.offsetHeight / 2) + 'px'; }
    else { s.style.left = (a.offsetLeft + a.offsetWidth / 2 - s.offsetWidth / 2) + 'px'; s.style.top = ((a.offsetTop + z.offsetTop + z.offsetHeight) / 2 - s.offsetHeight / 2) + 'px'; }
    setTimeout(() => s.remove(), 2200);
  }

  // Tamaño de casilla: todo el ancho disponible, sin pasarse del alto libre
  function ajustar() {
    const W = envoltura.clientWidth;
    const zonaEl = envoltura.closest('.tablero-zona');
    const H = zonaEl ? zonaEl.clientHeight - 24 : 0;
    if (!W) return;
    const gap = GAPS[n] || 3;
    const porAncho = (W - ESQUINA - gap * n) / n;
    const porAlto = H ? (H - CABECERA - gap * n) / n : porAncho;
    const lado = Math.max(24, Math.min(66, Math.floor(Math.min(porAncho, porAlto))));
    el.style.setProperty('--celda', lado + 'px');
    el.style.setProperty('--gap', gap + 'px');
    el.style.setProperty('--esq', ESQUINA + 'px');
  }

  actualizarTodo();
  return {
    el, celdas, actualizarCelda, actualizarCupos, actualizarTodo, titilar, apagar, efecto, ajustar,
    pintarError, resaltarZona, limpiarZona, ganar, maiaReacciona, maiaBase, mirar, barrido, plazo, desarmar, sellar
  };
}
