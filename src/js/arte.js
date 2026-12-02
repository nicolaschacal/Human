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

// ---------- Definiciones globales (gradientes y fichas como <symbol>) ----------
export function defsGlobales() {
  return `
<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false">
  <defs>
    <linearGradient id="g-T" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8FDCC8"/><stop offset="1" stop-color="#43A28B"/></linearGradient>
    <linearGradient id="g-R" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#DCD1FB"/><stop offset="1" stop-color="#A491E6"/></linearGradient>
    <linearGradient id="g-P" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFCFA6"/><stop offset="1" stop-color="#EF8F58"/></linearGradient>
    <linearGradient id="g-manteca" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FCE89C"/><stop offset="1" stop-color="#F2C94C"/></linearGradient>
    <linearGradient id="g-pantalla" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F6FCF9"/><stop offset="1" stop-color="#D9EFE7"/></linearGradient>
    <linearGradient id="g-lila" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#D6CBFA"/><stop offset="1" stop-color="#A896E4"/></linearGradient>
    <linearGradient id="g-humano" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#C9E9FA"/><stop offset="1" stop-color="#7DB6E6"/></linearGradient>
    <linearGradient id="g-cinta" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F8B386"/><stop offset="1" stop-color="#E9834B"/></linearGradient>
    <linearGradient id="g-crema" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFDF7"/><stop offset="1" stop-color="#F6EEDC"/></linearGradient>
    ${simboloFicha('T')}${simboloFicha('R')}${simboloFicha('P')}
  </defs>
</svg>`;
}

const BORDE_FICHA = { T: '#2E8A74', R: '#8C78D6', P: '#D9773F' };

function iconoFicha(tipo) {
  if (tipo === 'T') {
    // Laptop con carita
    return `
      <rect x="10.5" y="10.5" width="19" height="13.5" rx="2.6" fill="${COLOR.crema}" stroke="${T}" stroke-width="1.6"/>
      <rect x="12.6" y="12.6" width="14.8" height="9.3" rx="1.6" fill="#DDF3EC"/>
      <circle cx="17.3" cy="16.6" r="1.15" fill="${T}"/><circle cx="22.7" cy="16.6" r="1.15" fill="${T}"/>
      <path d="M18.3 18.9 Q20 20.3 21.7 18.9" fill="none" stroke="${T}" stroke-width="1.05" stroke-linecap="round"/>
      <path d="M7.2 25.2 H32.8 Q32.6 29.4 29.2 29.4 H10.8 Q7.4 29.4 7.2 25.2Z" fill="${COLOR.crema}" stroke="${T}" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M17.5 27.2 H22.5" stroke="${T}" stroke-width="1.1" stroke-linecap="round" opacity=".55"/>`;
  }
  if (tipo === 'R') {
    // Dos globos de diálogo
    return `
      <path d="M12.2 8.6 H19.6 A5 5 0 0 1 24.6 13.6 V15.4 A5 5 0 0 1 19.6 20.4 H13.6 L9.6 23.8 L10.2 19.6 A5 5 0 0 1 7.2 15.4 V13.6 A5 5 0 0 1 12.2 8.6Z" fill="#FFFFFF" stroke="${T}" stroke-width="1.5" stroke-linejoin="round"/>
      <circle cx="12" cy="14.5" r="1.2" fill="${T}"/><circle cx="15.9" cy="14.5" r="1.2" fill="${T}"/><circle cx="19.8" cy="14.5" r="1.2" fill="${T}"/>
      <path d="M21.4 17.2 H28 A4.8 4.8 0 0 1 32.8 22 V23.4 A4.8 4.8 0 0 1 29.8 27.8 L30.4 31.6 L26.6 28.2 H21.4 A4.8 4.8 0 0 1 16.6 23.4 V22 A4.8 4.8 0 0 1 21.4 17.2Z" fill="#FFE48A" stroke="${T}" stroke-width="1.5" stroke-linejoin="round"/>
      <path d="M20.6 21.6 H28.8 M20.6 24.4 H26" stroke="${T}" stroke-width="1.2" stroke-linecap="round"/>`;
  }
  // Pausa: taza humeante
  return `
    <path d="M16.2 13.6 q-2.2 -2.4 0 -4.6 q2.2 -2.3 0 -4.4" fill="none" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round" opacity=".95"/>
    <path d="M21.8 13.6 q-2.2 -2.4 0 -4.6 q2.2 -2.3 0 -4.4" fill="none" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round" opacity=".95"/>
    <ellipse cx="19.4" cy="31" rx="11" ry="2.4" fill="${COLOR.crema}" stroke="${T}" stroke-width="1.4"/>
    <path d="M27.4 18.4 H29.2 A3.4 3.4 0 0 1 29.2 25.2 H27.2" fill="none" stroke="${T}" stroke-width="1.6"/>
    <path d="M10.6 15.8 H28 V24.6 A5.4 5.4 0 0 1 22.6 30 H16 A5.4 5.4 0 0 1 10.6 24.6Z" fill="${COLOR.crema}" stroke="${T}" stroke-width="1.6" stroke-linejoin="round"/>
    <path d="M19.3 25.6 C15.6 23 16.6 19.7 19.3 21.2 C22 19.7 23 23 19.3 25.6Z" fill="${COLOR.coral}"/>`;
}

function simboloFicha(tipo) {
  return `
  <symbol id="ficha-${tipo}" viewBox="0 0 40 40">
    <rect x="1.2" y="1.2" width="37.6" height="37.6" rx="10.5" fill="url(#g-${tipo})" stroke="${BORDE_FICHA[tipo]}" stroke-width="1.2"/>
    <path d="M7 10.5 Q7.6 5.6 13 5.4 H22" fill="none" stroke="#FFFFFF" stroke-opacity=".6" stroke-width="2.4" stroke-linecap="round"/>
    ${iconoFicha(tipo)}
  </symbol>`;
}

export function ficha(tipo, clase = '') {
  return `<svg class="ficha ${clase}" viewBox="0 0 40 40" aria-hidden="true"><use href="#ficha-${tipo}"/></svg>`;
}

// ---------- ALMA ----------
function caraAlma(estado) {
  const mejillas = `<ellipse cx="39.5" cy="65" rx="5" ry="2.9" fill="${COLOR.rubor}" opacity=".8"/><ellipse cx="80.5" cy="65" rx="5" ry="2.9" fill="${COLOR.rubor}" opacity=".8"/>`;
  const ojo = (cx, cy) => `<ellipse cx="${cx}" cy="${cy}" rx="5.6" ry="7.2" fill="${T}"/><circle cx="${cx + 1.9}" cy="${cy - 2.6}" r="1.9" fill="#fff"/><circle cx="${cx - 1.8}" cy="${cy + 2.6}" r=".9" fill="#fff"/>`;
  if (estado === 'decepcionada') {
    const ojoMedio = (cx) => `<path d="M${cx - 5.8} 54.5 A5.8 6.6 0 0 0 ${cx + 5.8} 54.5Z" fill="${T}"/><path d="M${cx - 6.6} 54.3 H${cx + 6.6}" stroke="${T}" stroke-width="2" stroke-linecap="round"/><circle cx="${cx + 1.6}" cy="57" r="1.1" fill="#fff"/>`;
    return `
      ${ojoMedio(48)}${ojoMedio(72)}
      <path d="M41.5 45.5 L53 47.5 M78.5 45.5 L67 47.5" stroke="${T}" stroke-width="1.8" stroke-linecap="round"/>
      <ellipse cx="39.5" cy="65" rx="4.6" ry="2.6" fill="${COLOR.rubor}" opacity=".45"/><ellipse cx="80.5" cy="65" rx="4.6" ry="2.6" fill="${COLOR.rubor}" opacity=".45"/>
      <path d="M52 69.5 Q56 67.6 60 69.2 Q64 70.8 68 68.8" fill="none" stroke="${T}" stroke-width="1.9" stroke-linecap="round"/>`;
  }
  if (estado === 'sospechosa') {
    return `
      <g class="alma-ojos">
        <ellipse cx="49.5" cy="55" rx="5.4" ry="6.8" fill="${T}"/><circle cx="51.6" cy="52.6" r="1.8" fill="#fff"/>
        <path d="M65.6 55.6 A6 4.2 0 0 0 77.6 55.6Z" fill="${T}"/><circle cx="74" cy="57.2" r="1" fill="#fff"/>
        <path d="M64.6 55 Q71.6 52.6 78.6 55.4" fill="none" stroke="${T}" stroke-width="2" stroke-linecap="round"/>
      </g>
      <path d="M42.5 44.2 Q48 41 54 43.4 M66 48 L78.4 50" stroke="${T}" stroke-width="1.8" stroke-linecap="round" fill="none"/>
      ${mejillas}
      <path d="M50 68.4 Q59 71.6 70.5 64.6" fill="none" stroke="${T}" stroke-width="2" stroke-linecap="round"/>`;
  }
  // feliz: sonrisa amable... demasiado amable
  return `
    <g class="alma-ojos">${ojo(48, 54)}${ojo(72, 54)}</g>
    ${mejillas}
    <path d="M44.5 64.6 Q60 77.5 75.5 64.6 Q60 69.6 44.5 64.6Z" fill="#FFFFFF" stroke="${T}" stroke-width="1.7" stroke-linejoin="round"/>
    <path d="M52 67.6 V70.6 M60 68.9 V72.4 M68 67.6 V70.6" stroke="${T}" stroke-width=".9" opacity=".5"/>`;
}

export function alma(estado = 'feliz', clase = '') {
  return `
<svg class="alma ${clase}" data-estado="${estado}" viewBox="0 0 120 150" aria-hidden="true">
  <ellipse cx="60" cy="144" rx="30" ry="4.2" fill="${T}" opacity=".13"/>
  <g class="alma-cuerpo">
    <rect x="41" y="127" width="13" height="10" rx="4.5" fill="#56628F" stroke="${T}" stroke-width="1.6"/>
    <rect x="66" y="127" width="13" height="10" rx="4.5" fill="#56628F" stroke="${T}" stroke-width="1.6"/>
    <path d="M38 103 Q24 108 25.5 121" fill="none" stroke="${T}" stroke-width="8.5" stroke-linecap="round"/>
    <path d="M38 103 Q24 108 25.5 121" fill="none" stroke="${COLOR.manteca}" stroke-width="4.6" stroke-linecap="round"/>
    <path d="M82 103 Q96 108 94.5 121" fill="none" stroke="${T}" stroke-width="8.5" stroke-linecap="round"/>
    <path d="M82 103 Q96 108 94.5 121" fill="none" stroke="${COLOR.manteca}" stroke-width="4.6" stroke-linecap="round"/>
    <circle cx="25.5" cy="122" r="5.2" fill="${COLOR.manteca}" stroke="${T}" stroke-width="1.8"/>
    <circle cx="94.5" cy="122" r="5.2" fill="${COLOR.manteca}" stroke="${T}" stroke-width="1.8"/>
    <rect x="36" y="93" width="48" height="38" rx="14" fill="url(#g-lila)" stroke="${T}" stroke-width="2"/>
    <path d="M41 99 Q42 96 46 96" stroke="#fff" stroke-width="2" stroke-linecap="round" fill="none" opacity=".6"/>
    <path d="M50 94 L57 111 M70 94 L63 111" stroke="${COLOR.coral}" stroke-width="2" stroke-linecap="round"/>
    <rect x="51.5" y="109.5" width="17" height="14" rx="3" fill="#fff" stroke="${T}" stroke-width="1.5"/>
    <circle cx="57" cy="115.5" r="2.6" fill="#A9D6F2" stroke="${T}" stroke-width=".9"/>
    <path d="M61 114.5 H65.5 M61 117.5 H64" stroke="${T}" stroke-width="1" stroke-linecap="round"/>
    <rect x="54" y="85" width="12" height="10" rx="2" fill="#E7C04A" stroke="${T}" stroke-width="1.6"/>
  </g>
  <g class="alma-cabeza">
    <path d="M60 28 V15" stroke="${T}" stroke-width="2" stroke-linecap="round"/>
    <path class="alma-corazon" d="M60 16.5 C51.5 11, 52.5 2.2, 60 6.4 C67.5 2.2, 68.5 11, 60 16.5Z" fill="${COLOR.coral}" stroke="${T}" stroke-width="1.7" stroke-linejoin="round"/>
    <path d="M23.5 52 C23.5 15, 96.5 15, 96.5 52" fill="none" stroke="${T}" stroke-width="8.4" stroke-linecap="round"/>
    <path d="M23.5 52 C23.5 15, 96.5 15, 96.5 52" fill="none" stroke="${COLOR.lila}" stroke-width="4.4" stroke-linecap="round"/>
    <rect x="22" y="26" width="76" height="63" rx="20" fill="url(#g-manteca)" stroke="${T}" stroke-width="2"/>
    <path d="M30 37 Q31.5 30.5 39 30.2" stroke="#fff" stroke-width="2.6" stroke-linecap="round" fill="none" opacity=".7"/>
    <rect x="30.5" y="35" width="59" height="45" rx="13" fill="url(#g-pantalla)" stroke="${T}" stroke-width="1.6"/>
    ${caraAlma(estado)}
    <rect x="13.5" y="44" width="13" height="24" rx="6.5" fill="url(#g-lila)" stroke="${T}" stroke-width="2"/>
    <rect x="93.5" y="44" width="13" height="24" rx="6.5" fill="url(#g-lila)" stroke="${T}" stroke-width="2"/>
    <path d="M19.5 67 C19.5 81, 28 86.5, 40.5 85" fill="none" stroke="${T}" stroke-width="2.2" stroke-linecap="round"/>
    <circle cx="43" cy="84.6" r="3.8" fill="${COLOR.coral}" stroke="${T}" stroke-width="1.5"/>
  </g>
</svg>`;
}

// Solo la cabeza (para el globo de diálogo)
export function almaCara(estado = 'feliz', clase = '') {
  return `
<svg class="alma alma-mini ${clase}" data-estado="${estado}" viewBox="10 2 100 90" aria-hidden="true">
  <path d="M60 28 V15" stroke="${T}" stroke-width="2" stroke-linecap="round"/>
  <path class="alma-corazon" d="M60 16.5 C51.5 11, 52.5 2.2, 60 6.4 C67.5 2.2, 68.5 11, 60 16.5Z" fill="${COLOR.coral}" stroke="${T}" stroke-width="1.7"/>
  <path d="M23.5 52 C23.5 15, 96.5 15, 96.5 52" fill="none" stroke="${T}" stroke-width="8.4" stroke-linecap="round"/>
  <path d="M23.5 52 C23.5 15, 96.5 15, 96.5 52" fill="none" stroke="${COLOR.lila}" stroke-width="4.4" stroke-linecap="round"/>
  <rect x="22" y="26" width="76" height="63" rx="20" fill="url(#g-manteca)" stroke="${T}" stroke-width="2"/>
  <rect x="30.5" y="35" width="59" height="45" rx="13" fill="url(#g-pantalla)" stroke="${T}" stroke-width="1.6"/>
  ${caraAlma(estado)}
  <rect x="13.5" y="44" width="13" height="24" rx="6.5" fill="url(#g-lila)" stroke="${T}" stroke-width="2"/>
  <rect x="93.5" y="44" width="13" height="24" rx="6.5" fill="url(#g-lila)" stroke="${T}" stroke-width="2"/>
  <path d="M19.5 67 C19.5 79, 27 83.5, 38.5 82.5" fill="none" stroke="${T}" stroke-width="2.2" stroke-linecap="round"/>
  <circle cx="41" cy="82.2" r="3.6" fill="${COLOR.coral}" stroke="${T}" stroke-width="1.5"/>
</svg>`;
}

// ---------- El humano: blob celeste, cansado pero simpático ----------
export function humano(clase = '') {
  return `
<svg class="humano ${clase}" viewBox="0 0 84 104" aria-hidden="true">
  <ellipse cx="42" cy="99" rx="26" ry="3.6" fill="${T}" opacity=".13"/>
  <ellipse cx="30" cy="94" rx="8" ry="4.6" fill="#6FA6D8" stroke="${T}" stroke-width="1.8"/>
  <ellipse cx="54" cy="94" rx="8" ry="4.6" fill="#6FA6D8" stroke="${T}" stroke-width="1.8"/>
  <path d="M42 8 C64 8 72 28 72 52 C72 78 64 93 42 93 C20 93 12 78 12 52 C12 28 20 8 42 8Z" fill="url(#g-humano)" stroke="${T}" stroke-width="2"/>
  <path d="M22 30 Q25 17 36 13.5" stroke="#fff" stroke-width="3" stroke-linecap="round" fill="none" opacity=".6"/>
  <path d="M41 8.4 Q42 2.5 47 3.6" stroke="${T}" stroke-width="1.8" fill="none" stroke-linecap="round"/>
  <g class="humano-ojos">
    <ellipse cx="32" cy="41" rx="7.6" ry="8.8" fill="#fff" stroke="${T}" stroke-width="1.7"/>
    <ellipse cx="52" cy="41" rx="7.6" ry="8.8" fill="#fff" stroke="${T}" stroke-width="1.7"/>
    <ellipse cx="33.4" cy="43.4" rx="3.9" ry="4.6" fill="${T}"/><ellipse cx="53.4" cy="43.4" rx="3.9" ry="4.6" fill="${T}"/>
    <circle cx="34.8" cy="41.6" r="1.4" fill="#fff"/><circle cx="54.8" cy="41.6" r="1.4" fill="#fff"/>
    <path d="M24.2 39.6 A7.8 8.6 0 0 1 39.8 39.6Z" fill="#B3DCF4" stroke="${T}" stroke-width="1.5" stroke-linejoin="round"/>
    <path d="M44.2 39.6 A7.8 8.6 0 0 1 59.8 39.6Z" fill="#B3DCF4" stroke="${T}" stroke-width="1.5" stroke-linejoin="round"/>
  </g>
  <path d="M27.5 53.2 Q32 55 36.5 53.2 M47.5 53.2 Q52 55 56.5 53.2" stroke="${T}" stroke-width="1" fill="none" opacity=".45" stroke-linecap="round"/>
  <ellipse cx="24" cy="55" rx="4.4" ry="2.5" fill="${COLOR.rubor}" opacity=".75"/><ellipse cx="60" cy="55" rx="4.4" ry="2.5" fill="${COLOR.rubor}" opacity=".75"/>
  <path d="M38 59 Q42 61.6 46 59" stroke="${T}" stroke-width="1.8" fill="none" stroke-linecap="round"/>
  <path d="M39 66 H45 L47 79 L42 84 L37 79Z" fill="${COLOR.coral}" stroke="${T}" stroke-width="1.5" stroke-linejoin="round"/>
  <path d="M15 63 Q5 68 9 77" fill="none" stroke="${T}" stroke-width="8" stroke-linecap="round"/>
  <path d="M15 63 Q5 68 9 77" fill="none" stroke="#9CCDEE" stroke-width="4.2" stroke-linecap="round"/>
  <path d="M69 63 Q79 68 75 77" fill="none" stroke="${T}" stroke-width="8" stroke-linecap="round"/>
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
  <rect x="14" y="143" width="330" height="28" rx="14" fill="url(#g-cinta)" stroke="${COLOR.violeta}" stroke-width="2.6"/>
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
function marca(x, y, ok, r = 5.6) {
  if (ok) {
    return `<circle cx="${x}" cy="${y}" r="${r}" fill="${COLOR.verdeAzul}" stroke="#fff" stroke-width="1.6"/>
      <path d="M${x - r * 0.45} ${y + r * 0.02} L${x - r * 0.08} ${y + r * 0.4} L${x + r * 0.5} ${y - r * 0.38}" fill="none" stroke="#fff" stroke-width="${r * 0.32}" stroke-linecap="round" stroke-linejoin="round"/>`;
  }
  return `<circle cx="${x}" cy="${y}" r="${r}" fill="${COLOR.coral}" stroke="#fff" stroke-width="1.6"/>
    <path d="M${x - r * 0.36} ${y - r * 0.36} L${x + r * 0.36} ${y + r * 0.36} M${x + r * 0.36} ${y - r * 0.36} L${x - r * 0.36} ${y + r * 0.36}" stroke="#fff" stroke-width="${r * 0.32}" stroke-linecap="round"/>`;
}

function flecha(x1, y1, x2, y2) {
  const ang = Math.atan2(y2 - y1, x2 - x1);
  const L = 5;
  const a1 = ang + Math.PI * 0.8, a2 = ang - Math.PI * 0.8;
  return `<path d="M${x1} ${y1} L${x2} ${y2} M${x2 + L * Math.cos(a1)} ${y2 + L * Math.sin(a1)} L${x2} ${y2} L${x2 + L * Math.cos(a2)} ${y2 + L * Math.sin(a2)}" fill="none" stroke="${COLOR.violeta}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`;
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
  // cupo de Reuniones: el 2 se pone verde con dos Reuniones no pegadas
  const s = 22;
  return `<svg class="diagrama" viewBox="0 0 100 ${alto}" aria-hidden="true">
    <circle cx="11" cy="25" r="9" fill="${COLOR.verdeAzul}" stroke="#fff" stroke-width="1.6"/>
    <text x="11" y="29.4" text-anchor="middle" class="diag-num">2</text>
    ${fichaUse('R', 24, 14, s)}${fichaUse('T', 48, 14, s)}${fichaUse('R', 72, 14, s)}
    ${grande ? etiqueta('Reunión', 35, 48) + etiqueta('Reunión', 83, 48) : ''}
  </svg>`;
}

// ---------- Íconos de interfaz ----------
const ic = (cuerpo, vb = '0 0 24 24') => `<svg class="icono" viewBox="${vb}" aria-hidden="true">${cuerpo}</svg>`;
const st = `fill="none" stroke="${T}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"`;

export const ICONO = {
  atras: ic(`<path d="M14.5 5.5 L8 12 L14.5 18.5" ${st}/>`),
  pista: ic(`<path d="M12 3.2 a6.2 6.2 0 0 0 -3.6 11.3 c.6 .5 .9 1.1 .9 1.9 v.6 h5.4 v-.6 c0-.8 .3-1.4 .9-1.9 A6.2 6.2 0 0 0 12 3.2Z" fill="#FCE89C" stroke="${T}" stroke-width="1.8" stroke-linejoin="round"/><path d="M9.6 19.6 h4.8 M10.4 21.6 h3.2" ${st} stroke-width="1.8"/><path d="M9.6 8.6 q1-2 3-2.2" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/>`),
  reiniciar: ic(`<path d="M19 12 a7 7 0 1 1 -2.1 -5" ${st}/><path d="M17.6 3.4 V7.6 H13.4" ${st}/>`),
  ayuda: ic(`<path d="M9 9.2 a3.1 3.1 0 1 1 4.3 2.9 c-.9 .4 -1.3 1 -1.3 1.9 v.6" ${st}/><circle cx="12" cy="18.2" r="1.35" fill="${T}"/>`),
  candado: ic(`<rect x="5.5" y="10.5" width="13" height="10" rx="3" fill="#E3DDF3" stroke="${T}" stroke-width="1.8"/><path d="M8.5 10.5 V8 a3.5 3.5 0 0 1 7 0 v2.5" ${st} stroke-width="1.8"/><circle cx="12" cy="15.4" r="1.4" fill="${T}"/>`),
  play: ic(`<path d="M8 5.5 L18.5 12 L8 18.5Z" fill="#fff" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/>`),
  cerrar: ic(`<path d="M7 7 L17 17 M17 7 L7 17" ${st}/>`)
};

// Llamado de atención: memo con "!"
export function llamado(activo) {
  return `<svg class="llamado ${activo ? 'activo' : ''}" viewBox="0 0 22 26" aria-hidden="true">
    <path d="M3 3.5 Q3 2 4.5 2 H14 L19 7 V22.5 Q19 24 17.5 24 H4.5 Q3 24 3 22.5Z" fill="${activo ? COLOR.coral : '#FFFFFF'}" stroke="${activo ? '#C9574A' : '#C9C3DD'}" stroke-width="1.5" stroke-linejoin="round" ${activo ? '' : 'stroke-dasharray="3 2.4"'}/>
    ${activo ? `<path d="M14 2 V7 H19" fill="#F7A598" stroke="#C9574A" stroke-width="1.3" stroke-linejoin="round"/><path d="M11 8.6 V15.4" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/><circle cx="11" cy="19.2" r="1.45" fill="#fff"/>` : ''}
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
    <path d="${d}" fill="${COLOR.coral}" stroke="#C9574A" stroke-width="1.4" stroke-linejoin="round"/>
    <circle cx="20" cy="20" r="11" fill="none" stroke="#FFE2DC" stroke-width="1.5"/>
    <path d="M14.6 20.4 L18.4 24 L25.6 16.4" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M9.5 14 Q11 9.5 15.5 8" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity=".6"/>
  </svg>`;
}

// Esquina del tablero: días ↓, horas →
export function esquinaTablero() {
  return `<svg class="esquina" viewBox="0 0 34 34" aria-hidden="true">
    ${flecha(9, 9, 29, 9).replace(/stroke-width="2.2"/, 'stroke-width="1.8"')}
    ${flecha(9, 9, 9, 29).replace(/stroke-width="2.2"/, 'stroke-width="1.8"')}
    <circle cx="9" cy="9" r="2.6" fill="${COLOR.violeta}"/>
  </svg>`;
}
