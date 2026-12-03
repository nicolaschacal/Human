// Todo el arte del juego: SVG inline generado en JS. Sin imágenes externas.
// Paleta (DISENO.md §6)
export const COLOR = {
  tinta: '#2F3A66',
  cielo: '#CFE8EF',
  crema: '#FFF8E8',
  manteca: '#F5D35C',
  durazno: '#EE8F57',
  violeta: '#6E5FA8',
  verdeAzul: '#4DAE97',
  coral: '#EF7A6A',
  lila: '#B9A8EE',
  rubor: '#F59FA6'
};

const T = COLOR.tinta;

// ---------- Actividades: estilo plano aprobado (docs/referencias/tablero-aprobado.html) ----------
// [fondo, ícono, borde]
export const ACT = {
  T: ['#E1F5EE', '#085041', '#0F6E56'],
  R: ['#EEEDFE', '#3C3489', '#534AB7'],
  P: ['#FAEEDA', '#633806', '#854F0B']
};
// Trazos de íconos de línea (24x24, stroke 2, puntas redondas)
export const TRAZO = {
  T: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M12 12v.01M3 13a20 20 0 0 0 18 0"/>',
  R: '<circle cx="9" cy="7" r="4"/><path d="M3 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2M16 3.13a4 4 0 0 1 0 7.75M21 21v-2a4 4 0 0 0-3-3.85"/>',
  P: '<path d="M5 11a2 2 0 0 1 2 2v2h10v-2a2 2 0 1 1 4 0v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2zM5 11V6a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v5M6 19v2M18 19v2"/>'
};
const TRIANGULO = 'M10.363 3.591l-8.106 13.534a1.914 1.914 0 0 0 1.636 2.871h16.214a1.914 1.914 0 0 0 1.636-2.87L13.637 3.59a1.914 1.914 0 0 0-3.274 0z';

export function defsGlobales() {
  const iconos = ['T', 'R', 'P'].map(t =>
    `<symbol id="ico-${t}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${TRAZO[t]}</symbol>`).join('');
  const fichas = ['T', 'R', 'P'].map(t => `
    <symbol id="ficha-${t}" viewBox="0 0 40 40">
      <rect x=".75" y=".75" width="38.5" height="38.5" rx="8" fill="${ACT[t][0]}" stroke="${ACT[t][2]}" stroke-width="1.5"/>
      <g transform="translate(9 9) scale(.9167)" fill="none" stroke="${ACT[t][1]}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${TRAZO[t]}</g>
    </symbol>`).join('');
  return `
<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false">
  <defs>
    <linearGradient id="g-manteca" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FAE29A"/><stop offset="1" stop-color="#F5D673"/></linearGradient>
    <linearGradient id="g-pantalla" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F4FBF8"/><stop offset="1" stop-color="#F4FBF8"/></linearGradient>
    <linearGradient id="g-lila" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#D9D1FA"/><stop offset="1" stop-color="#D9D1FA"/></linearGradient>
    <linearGradient id="g-humano" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#BFE2F6"/><stop offset="1" stop-color="#A9D5F1"/></linearGradient>
    <linearGradient id="g-cinta" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F6BE96"/><stop offset="1" stop-color="#F6BE96"/></linearGradient>
    ${iconos}${fichas}
  </defs>
</svg>`;
}

// Ícono de actividad suelto (hereda el color del texto)
export function iconoAct(tipo, clase = '') {
  return `<svg class="ico ${clase}" viewBox="0 0 24 24" aria-hidden="true"><use href="#ico-${tipo}"/></svg>`;
}

// Ficha completa (fondo + borde + ícono)
export function ficha(tipo, clase = '') {
  return `<svg class="ficha ${clase}" viewBox="0 0 40 40" aria-hidden="true"><use href="#ficha-${tipo}"/></svg>`;
}

// Pastilla de cupo de Reuniones: ícono de personas + número
export function pastillaCupo(n, attrs = '') {
  return `<span class="cupo" ${attrs}>${iconoAct('R')}<b>${n}</b></span>`;
}

// Llamado de atención: triángulo de alerta (contorno; relleno rojo si se usó)
export function llamado(activo) {
  return `<svg class="llamado ${activo ? 'activo' : ''}" viewBox="0 0 24 24" aria-hidden="true">
    <path d="${TRIANGULO}" fill="${activo ? '#E5574F' : 'none'}" stroke="${activo ? '#A32D2D' : '#A8A6A0'}" stroke-width="1.8" stroke-linejoin="round"/>
    <path d="M12 9v4M12 16h.01" fill="none" stroke="${activo ? '#fff' : '#A8A6A0'}" stroke-width="2" stroke-linecap="round"/>
  </svg>`;
}

// ---------- ALMA ----------
function caraAlma(estado) {
  const mejillas = `<ellipse cx="39.5" cy="65" rx="5" ry="2.9" fill="${COLOR.rubor}" opacity=".8"/><ellipse cx="80.5" cy="65" rx="5" ry="2.9" fill="${COLOR.rubor}" opacity=".8"/>`;
  const ojo = (cx, cy) => `<ellipse cx="${cx}" cy="${cy}" rx="5.6" ry="7.2" fill="${T}"/><circle cx="${cx + 1.9}" cy="${cy - 2.6}" r="1.9" fill="#fff"/><circle cx="${cx - 1.8}" cy="${cy + 2.6}" r=".9" fill="#fff"/>`;
  if (estado === 'decepcionada') {
    const ojoMedio = (cx) => `<path d="M${cx - 5.8} 54.5 A5.8 6.6 0 0 0 ${cx + 5.8} 54.5Z" fill="${T}"/><path d="M${cx - 6.6} 54.3 H${cx + 6.6}" stroke="${T}" stroke-width="1.6" stroke-linecap="round"/><circle cx="${cx + 1.6}" cy="57" r="1.1" fill="#fff"/>`;
    return `
      ${ojoMedio(48)}${ojoMedio(72)}
      <path d="M41.5 45.5 L53 47.5 M78.5 45.5 L67 47.5" stroke="${T}" stroke-width="1.5" stroke-linecap="round"/>
      <ellipse cx="39.5" cy="65" rx="4.6" ry="2.6" fill="${COLOR.rubor}" opacity=".45"/><ellipse cx="80.5" cy="65" rx="4.6" ry="2.6" fill="${COLOR.rubor}" opacity=".45"/>
      <path d="M52 69.5 Q56 67.6 60 69.2 Q64 70.8 68 68.8" fill="none" stroke="${T}" stroke-width="1.9" stroke-linecap="round"/>`;
  }
  if (estado === 'sospechosa') {
    return `
      <g class="alma-ojos">
        <ellipse cx="49.5" cy="55" rx="5.4" ry="6.8" fill="${T}"/><circle cx="51.6" cy="52.6" r="1.8" fill="#fff"/>
        <path d="M65.6 55.6 A6 4.2 0 0 0 77.6 55.6Z" fill="${T}"/><circle cx="74" cy="57.2" r="1" fill="#fff"/>
        <path d="M64.6 55 Q71.6 52.6 78.6 55.4" fill="none" stroke="${T}" stroke-width="1.6" stroke-linecap="round"/>
      </g>
      <path d="M42.5 44.2 Q48 41 54 43.4 M66 48 L78.4 50" stroke="${T}" stroke-width="1.5" stroke-linecap="round" fill="none"/>
      ${mejillas}
      <path d="M50 68.4 Q59 71.6 70.5 64.6" fill="none" stroke="${T}" stroke-width="1.6" stroke-linecap="round"/>`;
  }
  // feliz: sonrisa amable... demasiado amable
  return `
    <g class="alma-ojos">${ojo(48, 54)}${ojo(72, 54)}</g>
    ${mejillas}
    <path d="M44.5 64.6 Q60 77.5 75.5 64.6 Q60 69.6 44.5 64.6Z" fill="#FFFFFF" stroke="${T}" stroke-width="1.5" stroke-linejoin="round"/>
    <path d="M52 67.6 V70.6 M60 68.9 V72.4 M68 67.6 V70.6" stroke="${T}" stroke-width=".9" opacity=".5"/>`;
}

export function alma(estado = 'feliz', clase = '') {
  return `
<svg class="alma ${clase}" data-estado="${estado}" viewBox="0 0 120 150" aria-hidden="true">
  <ellipse cx="60" cy="144" rx="30" ry="4.2" fill="${T}" opacity=".13"/>
  <g class="alma-cuerpo">
    <rect x="41" y="127" width="13" height="10" rx="4.5" fill="#56628F" stroke="${T}" stroke-width="1.6"/>
    <rect x="66" y="127" width="13" height="10" rx="4.5" fill="#56628F" stroke="${T}" stroke-width="1.6"/>
    <path d="M38 103 Q24 108 25.5 121" fill="none" stroke="${T}" stroke-width="7.2" stroke-linecap="round"/>
    <path d="M38 103 Q24 108 25.5 121" fill="none" stroke="${COLOR.manteca}" stroke-width="4.6" stroke-linecap="round"/>
    <path d="M82 103 Q96 108 94.5 121" fill="none" stroke="${T}" stroke-width="7.2" stroke-linecap="round"/>
    <path d="M82 103 Q96 108 94.5 121" fill="none" stroke="${COLOR.manteca}" stroke-width="4.6" stroke-linecap="round"/>
    <circle cx="25.5" cy="122" r="5.2" fill="${COLOR.manteca}" stroke="${T}" stroke-width="1.5"/>
    <circle cx="94.5" cy="122" r="5.2" fill="${COLOR.manteca}" stroke="${T}" stroke-width="1.5"/>
    <rect x="36" y="93" width="48" height="38" rx="14" fill="url(#g-lila)" stroke="${T}" stroke-width="1.6"/>
    <path d="M50 94 L57 111 M70 94 L63 111" stroke="${COLOR.coral}" stroke-width="1.6" stroke-linecap="round"/>
    <rect x="51.5" y="109.5" width="17" height="14" rx="3" fill="#fff" stroke="${T}" stroke-width="1.5"/>
    <circle cx="57" cy="115.5" r="2.6" fill="#A9D6F2" stroke="${T}" stroke-width=".9"/>
    <path d="M61 114.5 H65.5 M61 117.5 H64" stroke="${T}" stroke-width="1" stroke-linecap="round"/>
    <rect x="54" y="85" width="12" height="10" rx="2" fill="#E7C04A" stroke="${T}" stroke-width="1.6"/>
  </g>
  <g class="alma-cabeza">
    <path d="M60 28 V15" stroke="${T}" stroke-width="1.6" stroke-linecap="round"/>
    <path class="alma-corazon" d="M60 16.5 C51.5 11, 52.5 2.2, 60 6.4 C67.5 2.2, 68.5 11, 60 16.5Z" fill="${COLOR.coral}" stroke="${T}" stroke-width="1.5" stroke-linejoin="round"/>
    <path d="M23.5 52 C23.5 15, 96.5 15, 96.5 52" fill="none" stroke="${T}" stroke-width="7.2" stroke-linecap="round"/>
    <path d="M23.5 52 C23.5 15, 96.5 15, 96.5 52" fill="none" stroke="${COLOR.lila}" stroke-width="4.4" stroke-linecap="round"/>
    <rect x="22" y="26" width="76" height="63" rx="20" fill="url(#g-manteca)" stroke="${T}" stroke-width="1.6"/>
    <rect x="30.5" y="35" width="59" height="45" rx="13" fill="url(#g-pantalla)" stroke="${T}" stroke-width="1.6"/>
    ${caraAlma(estado)}
    <rect x="13.5" y="44" width="13" height="24" rx="6.5" fill="url(#g-lila)" stroke="${T}" stroke-width="1.6"/>
    <rect x="93.5" y="44" width="13" height="24" rx="6.5" fill="url(#g-lila)" stroke="${T}" stroke-width="1.6"/>
    <path d="M19.5 67 C19.5 81, 28 86.5, 40.5 85" fill="none" stroke="${T}" stroke-width="2.2" stroke-linecap="round"/>
    <circle cx="43" cy="84.6" r="3.8" fill="${COLOR.coral}" stroke="${T}" stroke-width="1.5"/>
  </g>
</svg>`;
}

// Solo la cabeza (para el globo de diálogo)
export function almaCara(estado = 'feliz', clase = '') {
  return `
<svg class="alma alma-mini ${clase}" data-estado="${estado}" viewBox="10 2 100 90" aria-hidden="true">
  <path d="M60 28 V15" stroke="${T}" stroke-width="1.6" stroke-linecap="round"/>
  <path class="alma-corazon" d="M60 16.5 C51.5 11, 52.5 2.2, 60 6.4 C67.5 2.2, 68.5 11, 60 16.5Z" fill="${COLOR.coral}" stroke="${T}" stroke-width="1.5"/>
  <path d="M23.5 52 C23.5 15, 96.5 15, 96.5 52" fill="none" stroke="${T}" stroke-width="7.2" stroke-linecap="round"/>
  <path d="M23.5 52 C23.5 15, 96.5 15, 96.5 52" fill="none" stroke="${COLOR.lila}" stroke-width="4.4" stroke-linecap="round"/>
  <rect x="22" y="26" width="76" height="63" rx="20" fill="url(#g-manteca)" stroke="${T}" stroke-width="1.6"/>
  <rect x="30.5" y="35" width="59" height="45" rx="13" fill="url(#g-pantalla)" stroke="${T}" stroke-width="1.6"/>
  ${caraAlma(estado)}
  <rect x="13.5" y="44" width="13" height="24" rx="6.5" fill="url(#g-lila)" stroke="${T}" stroke-width="1.6"/>
  <rect x="93.5" y="44" width="13" height="24" rx="6.5" fill="url(#g-lila)" stroke="${T}" stroke-width="1.6"/>
  <path d="M19.5 67 C19.5 79, 27 83.5, 38.5 82.5" fill="none" stroke="${T}" stroke-width="2.2" stroke-linecap="round"/>
  <circle cx="41" cy="82.2" r="3.6" fill="${COLOR.coral}" stroke="${T}" stroke-width="1.5"/>
</svg>`;
}

// ---------- El humano: blob celeste, cansado pero simpático ----------
export function humano(clase = '') {
  return `
<svg class="humano ${clase}" viewBox="0 0 84 104" aria-hidden="true">
  <ellipse cx="42" cy="99" rx="26" ry="3.6" fill="${T}" opacity=".13"/>
  <ellipse cx="30" cy="94" rx="8" ry="4.6" fill="#6FA6D8" stroke="${T}" stroke-width="1.5"/>
  <ellipse cx="54" cy="94" rx="8" ry="4.6" fill="#6FA6D8" stroke="${T}" stroke-width="1.5"/>
  <path d="M42 8 C64 8 72 28 72 52 C72 78 64 93 42 93 C20 93 12 78 12 52 C12 28 20 8 42 8Z" fill="url(#g-humano)" stroke="${T}" stroke-width="1.6"/>
  <path d="M41 8.4 Q42 2.5 47 3.6" stroke="${T}" stroke-width="1.5" fill="none" stroke-linecap="round"/>
  <g class="humano-ojos">
    <ellipse cx="32" cy="41" rx="7.6" ry="8.8" fill="#fff" stroke="${T}" stroke-width="1.5"/>
    <ellipse cx="52" cy="41" rx="7.6" ry="8.8" fill="#fff" stroke="${T}" stroke-width="1.5"/>
    <ellipse cx="33.4" cy="43.4" rx="3.9" ry="4.6" fill="${T}"/><ellipse cx="53.4" cy="43.4" rx="3.9" ry="4.6" fill="${T}"/>
    <circle cx="34.8" cy="41.6" r="1.4" fill="#fff"/><circle cx="54.8" cy="41.6" r="1.4" fill="#fff"/>
    <path d="M24.2 39.6 A7.8 8.6 0 0 1 39.8 39.6Z" fill="#B3DCF4" stroke="${T}" stroke-width="1.5" stroke-linejoin="round"/>
    <path d="M44.2 39.6 A7.8 8.6 0 0 1 59.8 39.6Z" fill="#B3DCF4" stroke="${T}" stroke-width="1.5" stroke-linejoin="round"/>
  </g>
  <path d="M27.5 53.2 Q32 55 36.5 53.2 M47.5 53.2 Q52 55 56.5 53.2" stroke="${T}" stroke-width="1" fill="none" opacity=".45" stroke-linecap="round"/>
  <ellipse cx="24" cy="55" rx="4.4" ry="2.5" fill="${COLOR.rubor}" opacity=".75"/><ellipse cx="60" cy="55" rx="4.4" ry="2.5" fill="${COLOR.rubor}" opacity=".75"/>
  <path d="M38 59 Q42 61.6 46 59" stroke="${T}" stroke-width="1.5" fill="none" stroke-linecap="round"/>
  <path d="M39 66 H45 L47 79 L42 84 L37 79Z" fill="${COLOR.coral}" stroke="${T}" stroke-width="1.5" stroke-linejoin="round"/>
  <path d="M15 63 Q5 68 9 77" fill="none" stroke="${T}" stroke-width="7" stroke-linecap="round"/>
  <path d="M15 63 Q5 68 9 77" fill="none" stroke="#9CCDEE" stroke-width="4.2" stroke-linecap="round"/>
  <path d="M69 63 Q79 68 75 77" fill="none" stroke="${T}" stroke-width="7" stroke-linecap="round"/>
  <path d="M69 63 Q79 68 75 77" fill="none" stroke="#9CCDEE" stroke-width="4.2" stroke-linecap="round"/>
</svg>`;
}

// ---------- Escena de inicio: fábrica, cinta, humano y ALMA ----------
export function escenaInicio() {
  const tipos = ['T', 'R', 'P', 'R', 'T', 'P', 'T', 'R'];
  let items = '';
  tipos.forEach((t, i) => {
    items += `<use href="#ficha-${t}" x="${-60 + i * 58}" y="108" width="34" height="34"/>`;
  });
  let rodillos = '';
  for (let x = 30; x <= 330; x += 30) {
    rodillos += `<circle cx="${x}" cy="157" r="4.6" fill="#FCD3B4" stroke="${COLOR.violeta}" stroke-width="1.8"/>`;
  }
  let ventanas = '';
  for (let f = 0; f < 3; f++) for (let c = 0; c < 9; c++) {
    ventanas += `<rect x="${32 + c * 34}" y="${14 + f * 26}" width="20" height="16" rx="4" fill="none" stroke="#B8D8E2" stroke-width="1.5"/>`;
  }
  return `
<svg class="escena" viewBox="0 0 360 214" aria-hidden="true">
  <g opacity=".85">${ventanas}</g>
  <g class="engranaje"><path d="${engranaje(206, 62, 11, 8)}" fill="${COLOR.coral}" stroke="${T}" stroke-width="1.6"/><circle cx="206" cy="62" r="3.6" fill="${COLOR.crema}" stroke="${T}" stroke-width="1.4"/></g>
  <g class="engranaje lento"><path d="${engranaje(184, 84, 8, 7)}" fill="${COLOR.manteca}" stroke="${T}" stroke-width="1.6"/><circle cx="184" cy="84" r="2.6" fill="${COLOR.crema}" stroke="${T}" stroke-width="1.3"/></g>
  <!-- cinta -->
  <rect x="44" y="166" width="7" height="34" rx="2" fill="#9C90CC" stroke="${T}" stroke-width="1.6"/>
  <rect x="300" y="166" width="7" height="34" rx="2" fill="#9C90CC" stroke="${T}" stroke-width="1.6"/>
  <svg x="14" y="80" width="330" height="80" viewBox="14 80 330 80" overflow="hidden">
    <g class="cinta-items">${items}</g>
  </svg>
  <rect x="14" y="143" width="330" height="28" rx="14" fill="url(#g-cinta)" stroke="${COLOR.violeta}" stroke-width="1.8"/>
  <path class="cinta-rayas" d="M28 148 H330" stroke="#fff" stroke-opacity=".55" stroke-width="2.2" stroke-dasharray="8 12" stroke-linecap="round"/>
  ${rodillos}
  <rect x="0" y="200" width="360" height="14" rx="7" fill="#BFDCE5"/>
  <g transform="translate(6 98) scale(1)">${humanoEnEscena()}</g>
  <g transform="translate(262 52) scale(.78)">${almaEnEscena()}</g>
</svg>`;
}

function humanoEnEscena() {
  // el humano empujando la primera ficha
  return humano().replace('<svg class="humano "', '<svg class="humano" width="84" height="104"');
}
function almaEnEscena() {
  return alma('feliz').replace('<svg class="alma "', '<svg class="alma" width="120" height="150"');
}

function engranaje(cx, cy, r, dientes) {
  let d = '';
  const n = dientes * 2;
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2;
    const rr = i % 2 === 0 ? r + 3 : r;
    const p0 = [cx + rr * Math.cos(a0), cy + rr * Math.sin(a0)];
    const p1 = [cx + rr * Math.cos(a1), cy + rr * Math.sin(a1)];
    d += (i === 0 ? 'M' : 'L') + p0[0].toFixed(1) + ' ' + p0[1].toFixed(1) + ' L' + p1[0].toFixed(1) + ' ' + p1[1].toFixed(1) + ' ';
  }
  return d + 'Z';
}

// ---------- Nubes de fondo ----------
export function nube(ancho = 160, clase = '') {
  return `
<svg class="nube ${clase}" viewBox="0 0 160 64" width="${ancho}" aria-hidden="true">
  <path d="M18 60 C4 60 2 42 16 38 C14 22 34 16 44 26 C50 8 78 4 88 22 C96 12 116 14 118 30 C134 26 150 38 142 52 C150 56 146 60 140 60Z" fill="#FFF7E2"/>
  <path d="M18 60 C4 60 2 42 16 38" fill="none" stroke="#F3E4BF" stroke-width="2" stroke-linecap="round"/>
</svg>`;
}

// ---------- Diagramas de reglas (tarjetas y tutorial) ----------
function marca(x, y, ok, r = 5.4) {
  if (ok) {
    return `<circle cx="${x}" cy="${y}" r="${r}" fill="#E1F5EE" stroke="#0F6E56" stroke-width="1.3"/>
      <path d="M${x - r * 0.42} ${y + r * 0.02} L${x - r * 0.1} ${y + r * 0.36} L${x + r * 0.46} ${y - r * 0.34}" fill="none" stroke="#0F6E56" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>`;
  }
  return `<circle cx="${x}" cy="${y}" r="${r}" fill="#FCEBEB" stroke="#A32D2D" stroke-width="1.3"/>
    <path d="M${x - r * 0.34} ${y - r * 0.34} L${x + r * 0.34} ${y + r * 0.34} M${x + r * 0.34} ${y - r * 0.34} L${x - r * 0.34} ${y + r * 0.34}" stroke="#A32D2D" stroke-width="1.5" stroke-linecap="round"/>`;
}

function flecha(x1, y1, x2, y2, color = '#6B6A66') {
  const ang = Math.atan2(y2 - y1, x2 - x1);
  const L = 4.5;
  const a1 = ang + Math.PI * 0.8, a2 = ang - Math.PI * 0.8;
  return `<path d="M${x1} ${y1} L${x2} ${y2} M${(x2 + L * Math.cos(a1)).toFixed(2)} ${(y2 + L * Math.sin(a1)).toFixed(2)} L${x2} ${y2} L${(x2 + L * Math.cos(a2)).toFixed(2)} ${(y2 + L * Math.sin(a2)).toFixed(2)}" fill="none" stroke="${color}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>`;
}

const fichaUse = (t, x, y, s) => `<use href="#ficha-${t}" x="${x}" y="${y}" width="${s}" height="${s}"/>`;
const etiqueta = (txt, x, y, anchor = 'middle') => `<text x="${x}" y="${y}" text-anchor="${anchor}" class="diag-txt">${txt}</text>`;

export function diagramaRegla(i, grande = false) {
  const alto = grande && i !== 1 ? 62 : 50;
  if (i === 0) {
    // un día, leído de izquierda a derecha: antes → después
    const s = 22, y = 16;
    return `<svg class="diagrama" viewBox="0 0 100 ${alto}" aria-hidden="true">
      ${flecha(12, 6, 88, 6)}
      ${fichaUse('T', 10, y, s)}${fichaUse('T', 39, y, s)}${fichaUse('R', 68, y, s)}
      ${marca(35.5, y + s / 2, false)}${marca(64.5, y + s / 2, true)}
      ${grande ? etiqueta('antes', 10, 52, 'start') + etiqueta('después', 90, 52, 'end') : ''}
    </svg>`;
  }
  if (i === 1) {
    // una hora, leída de arriba hacia abajo: día anterior ↓ día siguiente
    const s = 22;
    const col = (x, a, b, ok) => fichaUse(a, x, 2, s) + fichaUse(b, x, 26, s) + marca(x + s / 2, 25, ok);
    return `<svg class="diagrama" viewBox="${grande ? '-34 0 134' : '0 0 100'} ${alto}" aria-hidden="true">
      ${flecha(14, 3, 14, 47)}
      ${col(30, 'P', 'P', false)}${col(64, 'P', 'T', true)}
      ${grande ? etiqueta('día anterior', 7, 15, 'end') + etiqueta('día siguiente', 7, 40, 'end') : ''}
    </svg>`;
  }
  // cupo de Reuniones: la pastilla 2 se pone verde con dos Reuniones no pegadas
  const s = 22;
  return `<svg class="diagrama" viewBox="0 0 100 ${alto}" aria-hidden="true">
    <rect x="0" y="16" width="23" height="16" rx="5" fill="#E1F5EE"/>
    <use href="#ico-R" x="2.5" y="19.5" width="9" height="9" style="color:#085041"/>
    <text x="17" y="28.2" text-anchor="middle" class="diag-num">2</text>
    ${fichaUse('R', 27, 13, s)}${fichaUse('T', 51, 13, s)}${fichaUse('R', 75, 13, s)}
    ${grande ? etiqueta('cupo', 11.5, 44) + etiqueta('Reunión', 38, 46) + etiqueta('Reunión', 86, 46) : ''}
  </svg>`;
}

// ---------- Íconos de interfaz ----------
const ic = (cuerpo) => `<svg class="icono" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${cuerpo}</svg>`;

export const ICONO = {
  atras: ic('<path d="M15 6l-6 6l6 6"/>'),
  pista: ic('<path d="M3 12h1m8-9v1m8 8h1M5.6 5.6l.7.7m12.1-.7l-.7.7M9 16a5 5 0 1 1 6 0a3.5 3.5 0 0 0-1 3a2 2 0 0 1-4 0a3.5 3.5 0 0 0-1-3M9.7 17h4.6"/>'),
  reiniciar: ic('<path d="M20 11A8.1 8.1 0 0 0 4.5 9M4 5v4h4M4 13a8.1 8.1 0 0 0 15.5 2m.5 4v-4h-4"/>'),
  ayuda: ic('<circle cx="12" cy="12" r="9"/><path d="M12 17v.01M12 13.5a1.5 1.5 0 0 1 1-1.5a2.6 2.6 0 1 0-3-4"/>'),
  candado: ic('<rect x="5" y="11" width="14" height="10" rx="2"/><circle cx="12" cy="16" r="1"/><path d="M8 11V7a4 4 0 1 1 8 0v4"/>'),
  play: '<svg class="icono" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5L18.5 12L8 18.5Z" fill="currentColor" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>',
  cerrar: ic('<path d="M7 7l10 10M17 7L7 17"/>'),
  mapa: ic('<path d="M4 21V7l8-4l8 4v14M9 21v-4h6v4M8 10h1M15 10h1M8 14h1M15 14h1M12 10h.01M12 14h.01"/>'),
  casa: ic('<path d="M4 11l8-7l8 7M6 10v10h12V10M10 20v-5h4v5"/>'),
  reloj: ic('<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9 2h6"/>'),
  carpeta: ic('<path d="M4 6a2 2 0 0 1 2-2h4l2 2h6a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/>'),
  ajustes: ic('<path d="M10.3 4.3c.4-1.8 3-1.8 3.4 0a1.7 1.7 0 0 0 2.6 1.1c1.5-.9 3.3.8 2.4 2.4a1.7 1.7 0 0 0 1 2.5c1.8.4 1.8 3 0 3.4a1.7 1.7 0 0 0-1 2.6c.9 1.5-.9 3.3-2.4 2.4a1.7 1.7 0 0 0-2.6 1c-.4 1.8-3 1.8-3.4 0a1.7 1.7 0 0 0-2.6-1c-1.5.9-3.3-.9-2.4-2.4a1.7 1.7 0 0 0-1-2.6c-1.8-.4-1.8-3 0-3.4a1.7 1.7 0 0 0 1-2.5c-.9-1.6.9-3.3 2.4-2.4a1.7 1.7 0 0 0 2.6-1.1z"/><circle cx="12" cy="12" r="3"/>'),
  cafe: ic('<path d="M4 10h12v4a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM16 11h1.5a2.5 2.5 0 0 1 0 5H16M8 3v3M12 3v3"/>'),
  sonido: ic('<path d="M15 8a5 5 0 0 1 0 8M17.7 5a9 9 0 0 1 0 14M6 15H4a1 1 0 0 1-1-1v-4a1 1 0 0 1 1-1h2l3.5-4.5A.8.8 0 0 1 11 5v14a.8.8 0 0 1-1.5.5z"/>'),
  ascensor: ic('<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M12 3v18M8.5 9l1.5-2l1.5 2M12.5 15l1.5 2l1.5-2"/>')
};

// Ícono de llamado de atención compacto para pastillas (usado / libre)
export function triangulo(usado, clase = '') {
  return `<svg class="tri ${usado ? 'usado' : 'libre'} ${clase}" viewBox="0 0 24 24" aria-hidden="true">
    <path d="${TRIANGULO}" class="tri-fondo"/>
    <path d="M12 9v4M12 16.2h.01" class="tri-signo"/>
  </svg>`;
}

// ---------- Escenografía: skyline de oficinas (fondo de menús) ----------
export function skyline() {
  const edificio = (x, w, h, tono, filas, cols) => {
    let v = '';
    const y0 = 300 - h;
    for (let f = 0; f < filas; f++) for (let c = 0; c < cols; c++) {
      const vx = x + 8 + c * ((w - 16) / cols), vy = y0 + 14 + f * 18;
      if (vy > 288) continue;
      v += `<rect x="${vx.toFixed(1)}" y="${vy}" width="${((w - 16) / cols - 5).toFixed(1)}" height="9" rx="2" fill="#fff" opacity="${(f * 7 + c * 3) % 5 === 0 ? .85 : .38}"/>`;
    }
    return `<rect x="${x}" y="${y0}" width="${w}" height="${h}" rx="8" fill="${tono}"/>${v}`;
  };
  return `<svg class="skyline" viewBox="0 0 400 300" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <g opacity=".55">${edificio(-10, 70, 150, '#BCDDE7', 7, 3)}${edificio(300, 110, 170, '#BCDDE7', 8, 4)}${edificio(70, 60, 110, '#C5E2EB', 5, 2)}</g>
    <g>
      <rect x="168" y="30" width="80" height="270" rx="10" fill="#B2D5E1"/>
      <rect x="178" y="8" width="60" height="26" rx="6" fill="#B2D5E1"/>
      <path d="M208 8V-12" stroke="#B2D5E1" stroke-width="3"/>
      ${edificio(168, 80, 270, '#B2D5E1', 14, 3)}
      <rect x="186" y="14" width="44" height="14" rx="4" fill="#fff" opacity=".7"/>
      <text x="208" y="25" text-anchor="middle" font-family="Fredoka, sans-serif" font-weight="600" font-size="10" fill="#7FB3C5">RRHH</text>
    </g>
    ${edificio(110, 54, 140, '#C1DFE9', 7, 2)}${edificio(256, 50, 120, '#C1DFE9', 6, 2)}
  </svg>`;
}

// ---------- Utilería de oficina para el mapa ----------
export function planta(clase = '') {
  return `<svg class="utileria planta ${clase}" viewBox="0 0 40 56" aria-hidden="true">
    <path d="M20 34 C10 30 6 18 9 10 C16 14 20 24 20 34Z" fill="#7CC4A8" stroke="${T}" stroke-width="1.3"/>
    <path d="M20 34 C30 30 34 16 30 7 C23 12 20 24 20 34Z" fill="#5FB394" stroke="${T}" stroke-width="1.3"/>
    <path d="M20 34 C17 24 19 12 21 4 C25 12 24 26 20 34Z" fill="#8DD3B6" stroke="${T}" stroke-width="1.3"/>
    <path d="M11 34 H29 L26 54 H14Z" fill="#EE8F57" stroke="${T}" stroke-width="1.4" stroke-linejoin="round"/>
    <path d="M10 33 H30" stroke="${T}" stroke-width="3.4" stroke-linecap="round"/><path d="M10 33 H30" stroke="#F6B48A" stroke-width="1.8" stroke-linecap="round"/>
  </svg>`;
}

export function dispenser(clase = '') {
  return `<svg class="utileria dispenser ${clase}" viewBox="0 0 34 64" aria-hidden="true">
    <path d="M9 4 h16 a3 3 0 0 1 3 3 v14 h-22 v-14 a3 3 0 0 1 3-3z" fill="#BFE6F5" stroke="${T}" stroke-width="1.3"/>
    <path d="M11 8 v9" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".8"/>
    <rect x="5" y="21" width="24" height="40" rx="4" fill="#F4F1EA" stroke="${T}" stroke-width="1.3"/>
    <rect x="11" y="28" width="5" height="4" rx="1" fill="#EF7A6A"/><rect x="18" y="28" width="5" height="4" rx="1" fill="#6FA6D8"/>
    <rect x="9" y="40" width="16" height="10" rx="2" fill="#E6E1D6"/>
  </svg>`;
}

export function poster(texto, tono = '#F5D35C', clase = '') {
  return `<div class="poster ${clase}" style="--tono:${tono}"><span>${texto}</span></div>`;
}

// Carpeta de legajo desbordada con sello SUSPENDIDO
export function carpetaLegajo(clase = '') {
  return `<svg class="carpeta-legajo ${clase}" viewBox="0 0 160 120" aria-hidden="true">
    <ellipse cx="80" cy="114" rx="58" ry="5" fill="${T}" opacity=".1"/>
    <path d="M22 30 a6 6 0 0 1 6-6 h32 l8 8 h64 a6 6 0 0 1 6 6 v66 a6 6 0 0 1-6 6 H28 a6 6 0 0 1-6-6z" fill="#E9B872" stroke="${T}" stroke-width="1.6"/>
    <g class="hojas">
      <rect x="36" y="14" width="78" height="72" rx="4" fill="#fff" stroke="${T}" stroke-width="1.3" transform="rotate(-7 75 50)"/>
      <rect x="44" y="10" width="78" height="72" rx="4" fill="#FFFDF6" stroke="${T}" stroke-width="1.3" transform="rotate(5 83 46)"/>
      <path d="M56 26 h44 M56 34 h52 M56 42 h36" stroke="#C9C3B5" stroke-width="2.4" stroke-linecap="round" transform="rotate(5 83 46)"/>
    </g>
    <path d="M18 48 a6 6 0 0 1 6-6 h112 a6 6 0 0 1 6 6 l-6 54 a6 6 0 0 1-6 6 H30 a6 6 0 0 1-6-6z" fill="#F5CB86" stroke="${T}" stroke-width="1.6"/>
    <rect x="58" y="56" width="44" height="12" rx="3" fill="#FFF6E2" stroke="${T}" stroke-width="1"/>
    <path d="M64 62 h32" stroke="#C9A86B" stroke-width="2" stroke-linecap="round"/>
    <g class="sello-suspendido" transform="rotate(-11 80 86)">
      <rect x="26" y="73" width="108" height="26" rx="6" fill="rgba(255,255,255,.55)" stroke="#D2463E" stroke-width="2.6"/>
      <text x="80" y="91.5" text-anchor="middle" font-family="Fredoka, sans-serif" font-weight="600" font-size="13" letter-spacing="1" fill="#D2463E">SUSPENDIDO</text>
    </g>
  </svg>`;
}

// Sello de aprobación (estrella del juego)
export function sello(lleno, clase = '') {
  const n = 16, cx = 20, cy = 20;
  let d = '';
  for (let i = 0; i < n * 2; i++) {
    const a = (i / (n * 2)) * Math.PI * 2 - Math.PI / 2;
    const r = i % 2 === 0 ? 17.5 : 15.6;
    d += (i === 0 ? 'M' : 'L') + (cx + r * Math.cos(a)).toFixed(2) + ' ' + (cy + r * Math.sin(a)).toFixed(2);
  }
  d += 'Z';
  if (!lleno) {
    return `<svg class="sello vacio ${clase}" viewBox="0 0 40 40" aria-hidden="true"><path d="${d}" fill="#EFEBF7" stroke="#D3CCE6" stroke-width="1.4" stroke-linejoin="round"/><circle cx="20" cy="20" r="10.5" fill="none" stroke="#D3CCE6" stroke-width="1.4" stroke-dasharray="2.6 2.4"/></svg>`;
  }
  return `<svg class="sello lleno ${clase}" viewBox="0 0 40 40" aria-hidden="true">
    <path d="${d}" fill="#F5C4B3" stroke="#D85A30" stroke-width="1.4" stroke-linejoin="round"/>
    <circle cx="20" cy="20" r="11" fill="none" stroke="#D85A30" stroke-width="1" opacity=".5"/>
    <path d="M14.6 20.4 L18.4 24 L25.6 16.4" fill="none" stroke="#993C1D" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`;
}

// Esquina del tablero: días ↓, horas →
export function esquinaTablero() {
  return `<svg class="esquina" viewBox="0 0 34 34" aria-hidden="true">
    ${flecha(9, 9, 29, 9, '#A8A6A0')}
    ${flecha(9, 9, 9, 29, '#A8A6A0')}
    <circle cx="9" cy="9" r="2.2" fill="#A8A6A0"/>
  </svg>`;
}
