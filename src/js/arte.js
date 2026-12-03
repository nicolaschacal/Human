// Arte en SVG inline: MAIA, fichas de actividad e íconos de interfaz.
// Estilo "Tinta y papel": la interfaz es blanca y azul tinta; el color vive en el tablero y en MAIA.

export const COLOR = {
  tinta: '#1E2140', tintaOscura: '#0B0D24', niebla: '#F5F4F9', gris: '#6B7090', linea: '#E7E6EE',
  maia: '#FFC83D', maiaOscuro: '#E2A91F', cachete: '#FF8FB1', corazon: '#F2545B',
  T: '#1FB59A', R: '#8B6CF6', P: '#FF8A5B'
};

// Íconos de las actividades (trazo blanco, 24×24)
const ICO_ACT = {
  T: '<rect x="4" y="5" width="16" height="11" rx="2"/><path d="M2 19h20"/>',
  R: '<path d="M3 6.5A2.5 2.5 0 0 1 5.5 4h7A2.5 2.5 0 0 1 15 6.5v4a2.5 2.5 0 0 1-2.5 2.5H8l-3 3v-3h.5A2.5 2.5 0 0 1 3 10.5z"/><path d="M18 8.5h.5A2.5 2.5 0 0 1 21 11v4a2.5 2.5 0 0 1-2.5 2.5V20l-3-2.5H13"/>',
  P: '<path d="M4 10h12v4a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"/><path d="M16 11.5h1.5a2.5 2.5 0 0 1 0 5H15.5"/><path d="M8 3.5v3M12 3.5v3"/>'
};

export function iconoAct(tipo, clase = 'ico-act') {
  if (!ICO_ACT[tipo]) return '';
  return `<svg class="${clase}" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICO_ACT[tipo]}</svg>`;
}

// Ficha suelta (fuera del tablero): onboarding, leyendas, mapa
export function ficha(tipo, tam = 56, clase = '') {
  const t = tipo || 'vacia';
  return `<span class="ficha ficha-${t} ${clase}" style="--t:${tam}px" aria-hidden="true">${iconoAct(t)}</span>`;
}

// ---------- MAIA ----------
// estado: feliz | hablando | sospechosa | decepcionada
function caraMaia(estado) {
  const ojos = '<g class="maia-ojos"><g class="maia-parpado"><rect x="74" y="80" width="14" height="22" rx="7" fill="#FFF"/><rect x="112" y="80" width="14" height="22" rx="7" fill="#FFF"/></g></g>';
  switch (estado) {
    case 'sospechosa':
      return '<g class="maia-ojos"><g class="maia-parpado"><rect x="72" y="89" width="18" height="9" rx="4.5" fill="#FFF"/><rect x="110" y="89" width="18" height="9" rx="4.5" fill="#FFF"/></g></g>' +
        '<path d="M70 81 L92 86 M130 81 L108 86" stroke="#FFF" stroke-width="3.5" stroke-linecap="round"/>' +
        '<path d="M90 117 Q101 120 111 112" stroke="#FFF" stroke-width="4" fill="none" stroke-linecap="round"/>';
    case 'decepcionada':
      return '<path d="M72 95 Q81 87 90 95 M110 95 Q119 87 128 95" stroke="#FFF" stroke-width="4" fill="none" stroke-linecap="round"/>' +
        '<path d="M90 120 Q100 112 110 120" stroke="#FFF" stroke-width="4" fill="none" stroke-linecap="round"/>';
    case 'hablando':
      return ojos + '<path class="maia-boca" d="M90 111 Q100 111 110 111 Q108 124 100 124 Q92 124 90 111z" fill="#FFF"/>';
    default:
      return ojos + '<path d="M89 112 Q100 122 111 112" stroke="#FFF" stroke-width="4" fill="none" stroke-linecap="round"/>';
  }
}

export function maia(estado = 'feliz', clase = '', tam = 160) {
  return `<svg class="maia maia-${estado} ${clase}" viewBox="0 0 200 200" width="${tam}" height="${tam}" role="img" aria-label="MAIA, la IA de Recursos Humanos">
    <g class="maia-cuerpo">
      <rect x="78" y="146" width="44" height="10" rx="5" fill="#E2A91F"/>
      <rect x="68" y="150" width="64" height="40" rx="18" fill="#FFC83D"/>
      <path d="M84 152 L100 162 L116 152" stroke="#1E2140" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
      <rect x="88" y="160" width="24" height="20" rx="5" fill="#FFF" stroke="#1E2140" stroke-width="2.5"/>
      <path d="M94 171 H106" stroke="#1E2140" stroke-width="2.5" stroke-linecap="round"/>
      <path d="M100 42 V24" stroke="#1E2140" stroke-width="5" stroke-linecap="round"/>
      <path class="maia-corazon" d="M100 16 c-2-5-10-5-10 1 c0 5 6 8 10 11 c4-3 10-6 10-11 c0-6-8-6-10-1z" fill="#F2545B"/>
      <rect x="32" y="40" width="136" height="112" rx="42" fill="#FFC83D"/>
      <rect x="32" y="120" width="136" height="32" rx="16" fill="#F5B92A" opacity=".55"/>
      <ellipse cx="72" cy="55" rx="20" ry="6" fill="#FFF" opacity=".5"/>
      <rect x="50" y="60" width="100" height="72" rx="26" fill="#1E2140"/>
      ${caraMaia(estado)}
      <circle cx="64" cy="114" r="6" fill="#FF8FB1" opacity=".9"/>
      <circle cx="136" cy="114" r="6" fill="#FF8FB1" opacity=".9"/>
      <path d="M24 96 C24 6 176 6 176 96" stroke="#1E2140" stroke-width="6" fill="none" stroke-linecap="round"/>
      <rect x="15" y="78" width="18" height="36" rx="9" fill="#1E2140"/>
      <rect x="167" y="78" width="18" height="36" rx="9" fill="#1E2140"/>
      <path d="M24 112 C24 138 46 146 62 142" stroke="#1E2140" stroke-width="4" fill="none" stroke-linecap="round"/>
      <circle cx="65" cy="141" r="6" fill="#1E2140"/>
    </g>
  </svg>`;
}

// MAIA en miniatura para la esquina del tablero (estilo del ícono B: cabeza amarilla sobre tinta).
// Los ojos se pueden desplazar (mirar hacia la casilla tocada) con --mx / --my.
export function maiaMini(estado = 'sospechosa') {
  let cara;
  if (estado === 'decepcionada') {
    cara = '<path d="M36 50 Q40.5 45 45 50 M55 50 Q59.5 45 64 50" stroke="#FFF" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M44 64 Q50 59 56 64" stroke="#FFF" stroke-width="2.6" fill="none" stroke-linecap="round"/>';
  } else if (estado === 'sospechosa') {
    cara = '<g class="mini-ojos"><g class="maia-parpado"><rect x="36" y="48" width="9" height="5" rx="2.5" fill="#FFF"/><rect x="55" y="48" width="9" height="5" rx="2.5" fill="#FFF"/></g></g><path d="M44 63 Q50 65 56 61" stroke="#FFF" stroke-width="2.6" fill="none" stroke-linecap="round"/>';
  } else if (estado === 'hablando') {
    cara = '<g class="mini-ojos"><g class="maia-parpado"><rect x="37" y="44" width="7" height="12" rx="3.5" fill="#FFF"/><rect x="56" y="44" width="7" height="12" rx="3.5" fill="#FFF"/></g></g><path d="M45 61 H55 Q54 68 50 68 Q46 68 45 61z" fill="#FFF"/>';
  } else {
    cara = '<g class="mini-ojos"><g class="maia-parpado"><rect x="37" y="44" width="7" height="12" rx="3.5" fill="#FFF"/><rect x="56" y="44" width="7" height="12" rx="3.5" fill="#FFF"/></g></g><path d="M44 62 Q50 67 56 62" stroke="#FFF" stroke-width="2.6" fill="none" stroke-linecap="round"/>';
  }
  return `<svg class="maia-mini" viewBox="10 4 80 86" aria-hidden="true">
    <path d="M50 26 V15" stroke="#1E2140" stroke-width="4" stroke-linecap="round"/>
    <path class="maia-corazon" d="M50 11 c-1-3-6-3-6 1 c0 3 3.5 5 6 7 c2.5-2 6-4 6-7 c0-4-5-4-6-1z" fill="#F2545B"/>
    <rect x="15" y="25" width="70" height="62" rx="22" fill="#FFC83D"/>
    <rect x="25" y="35" width="50" height="40" rx="14" fill="#1E2140"/>
    ${cara}
    <circle cx="32" cy="66" r="3" fill="#FF8FB1"/><circle cx="68" cy="66" r="3" fill="#FF8FB1"/>
  </svg>`;
}

// Cara de MAIA para la pantalla de bienvenida (dibujo del ícono A, sin fondo)
export function maiaCara(clase = '') {
  return `<svg class="maia-cara ${clase}" viewBox="2 4 96 84" role="img" aria-label="MAIA">
    <path d="M50 27 V17" stroke="#1E2140" stroke-width="3" stroke-linecap="round"/>
    <path class="maia-corazon" d="M50 13 c-1-3-6-3-6 1 c0 3 3.5 5 6 7 c2.5-2 6-4 6-7 c0-4-5-4-6-1z" fill="#F2545B"/>
    <path d="M12 48 C12 14 88 14 88 48" stroke="#1E2140" stroke-width="3.5" fill="none" stroke-linecap="round"/>
    <rect x="6" y="40" width="10" height="22" rx="5" fill="#1E2140"/>
    <rect x="84" y="40" width="10" height="22" rx="5" fill="#1E2140"/>
    <rect x="20" y="27" width="60" height="48" rx="17" fill="#1E2140"/>
    <g class="maia-parpado"><rect x="35" y="39" width="8" height="14" rx="4" fill="#FFF"/><rect x="57" y="39" width="8" height="14" rx="4" fill="#FFF"/></g>
    <path d="M42 62 Q50 68 58 62" stroke="#FFF" stroke-width="3" fill="none" stroke-linecap="round"/>
    <circle cx="29" cy="62" r="3.5" fill="#FF8FB1"/><circle cx="71" cy="62" r="3.5" fill="#FF8FB1"/>
    <path d="M11 61 C11 76 22 82 32 81" stroke="#1E2140" stroke-width="2.5" fill="none" stroke-linecap="round"/>
    <circle cx="34" cy="81" r="3.5" fill="#1E2140"/>
  </svg>`;
}

// Logotipo: HU + MAIA (resaltado) + Inc.
export function logotipo(clase = '') {
  return `<span class="logotipo ${clase}" aria-label="HUMAIA Inc."><span>HU</span><span class="logo-maia">MAIA</span><small>Inc.</small></span>`;
}

// ---------- Íconos de interfaz (trazo, currentColor) ----------
const svg = (d, extra = '') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${d}</svg>`;
export const ICONO = {
  atras: svg('<path d="M15 5l-7 7 7 7"/>'),
  cerrar: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
  check: svg('<path d="M5 12.5l4.5 4.5L19 7"/>', 'stroke-width="3.2"'),
  candado: svg('<rect x="5" y="10.5" width="14" height="10" rx="3"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/>', 'stroke-width="2.4"'),
  reiniciar: svg('<path d="M20 12a8 8 0 1 1-2.6-5.9"/><path d="M20 4v5h-5"/>', 'stroke-width="2.4"'),
  pista: svg('<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>', 'stroke-width="2.4"'),
  play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5v14l12-7z" fill="currentColor"/></svg>',
  flecha: svg('<path d="M5 12h14M13 6l6 6-6 6"/>'),
  estrella: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.7 19.4l1.2-6L3.4 9.3l6-.7z" fill="currentColor"/></svg>',
  memo: svg('<rect x="5" y="3" width="14" height="18" rx="3"/><path d="M9 8h6M9 12h6M9 16h3"/>', 'stroke-width="2.2"'),
  reglas: svg('<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.6M12 17.5v.01"/>', 'stroke-width="2.2"')
};

// Estrella / sello de aprobación (victoria)
export function sello(lleno, tam = 70, clase = '') {
  return `<span class="sello ${lleno ? 'lleno' : ''} ${clase}" style="--t:${tam}px" aria-hidden="true">${ICONO.estrella}</span>`;
}

// ---------- Decoración del mapa (oficina de MAIA) ----------
const FONDO = '<circle cx="40" cy="40" r="38" fill="#F5F4F9"/>';
const DECOS = {
  planta: `<rect x="25" y="50" width="30" height="20" rx="7" fill="#FF8A5B"/><rect x="25" y="63" width="30" height="7" rx="3.5" fill="#E2683A"/>
    <path d="M40 51 C40 33 27 27 20 32 C24 42 32 48 40 51z" fill="#1FB59A"/><path d="M40 51 C40 29 53 21 61 26 C57 38 48 47 40 51z" fill="#14917A"/>
    <path d="M40 51 C37 36 39 21 43 14 C48 24 46 41 40 51z" fill="#1FB59A"/>`,
  taza: `<path d="M30 27 q-4 -5 0 -10 M40 27 q-4 -5 0 -10" stroke="#C9CBDA" stroke-width="3" fill="none" stroke-linecap="round"/>
    <path d="M54 42 h4 a7 7 0 0 1 0 14 h-4" fill="none" stroke="#FFFFFF" stroke-width="5"/>
    <rect x="18" y="32" width="38" height="36" rx="11" fill="#FFFFFF"/><rect x="18" y="60" width="38" height="8" rx="4" fill="#E7E6EE"/>
    <rect x="28" y="40" width="18" height="14" rx="5" fill="#1E2140"/><rect x="32" y="43.5" width="3" height="6" rx="1.5" fill="#FFF"/><rect x="39" y="43.5" width="3" height="6" rx="1.5" fill="#FFF"/>`,
  reloj: `<circle cx="40" cy="40" r="25" fill="#FFFFFF"/><circle cx="40" cy="40" r="25" fill="none" stroke="#E7E6EE" stroke-width="5"/>
    <circle cx="40" cy="21" r="2" fill="#C9CBDA"/><circle cx="59" cy="40" r="2" fill="#C9CBDA"/><circle cx="40" cy="59" r="2" fill="#C9CBDA"/><circle cx="21" cy="40" r="2" fill="#C9CBDA"/>
    <path d="M40 40 V27 M40 40 L50 45" stroke="#1E2140" stroke-width="4" stroke-linecap="round"/><circle cx="40" cy="40" r="4" fill="#FFC83D"/>`,
  legajo: `<path d="M16 24 h16 l5 5 h27 a4 4 0 0 1 4 4 v30 a4 4 0 0 1 -4 4 H16 a4 4 0 0 1 -4 -4 V28 a4 4 0 0 1 4 -4z" fill="#E2A91F"/>
    <rect x="18" y="27" width="40" height="26" rx="3" fill="#FFFFFF"/><path d="M24 34 h22 M24 40 h16" stroke="#E7E6EE" stroke-width="3" stroke-linecap="round"/>
    <path d="M12 40 h56 v23 a4 4 0 0 1 -4 4 H16 a4 4 0 0 1 -4 -4z" fill="#FFC83D"/><rect x="30" y="49" width="20" height="8" rx="3" fill="#FFFFFF" opacity=".85"/>`,
  monitor: `<rect x="13" y="17" width="54" height="38" rx="9" fill="#1E2140"/><rect x="19" y="23" width="42" height="26" rx="6" fill="#2B3060"/>
    <rect x="31" y="28" width="5" height="10" rx="2.5" fill="#FFF"/><rect x="44" y="28" width="5" height="10" rx="2.5" fill="#FFF"/>
    <path d="M35 42 Q40 46 45 42" stroke="#FFF" stroke-width="2.5" fill="none" stroke-linecap="round"/>
    <rect x="36" y="55" width="8" height="8" fill="#C9CBDA"/><rect x="26" y="62" width="28" height="6" rx="3" fill="#C9CBDA"/>`,
  calendario: `<rect x="14" y="19" width="52" height="48" rx="10" fill="#FFFFFF"/><path d="M14 31 v-2 a10 10 0 0 1 10 -10 h32 a10 10 0 0 1 10 10 v2z" fill="#8B6CF6"/>
    <rect x="26" y="14" width="5" height="10" rx="2.5" fill="#1E2140"/><rect x="49" y="14" width="5" height="10" rx="2.5" fill="#1E2140"/>
    <circle cx="28" cy="42" r="4" fill="#1FB59A"/><circle cx="40" cy="42" r="4" fill="#FF8A5B"/><circle cx="52" cy="42" r="4" fill="#8B6CF6"/>
    <circle cx="28" cy="55" r="4" fill="#E7E6EE"/><circle cx="40" cy="55" r="4" fill="#FFC83D"/><circle cx="52" cy="55" r="4" fill="#E7E6EE"/>`,
  cartel: `<rect x="9" y="20" width="62" height="42" rx="9" fill="#FFFFFF"/><circle cx="40" cy="20" r="4" fill="#F2545B"/>
    <text x="40" y="40" text-anchor="middle" font-family="Nunito, sans-serif" font-size="12" font-weight="900" fill="#1E2140">SONREÍ</text>
    <text x="40" y="53" text-anchor="middle" font-family="Nunito, sans-serif" font-size="8.5" font-weight="800" fill="#6B7090">te medimos</text>`,
  sello: `<g transform="rotate(-14 40 40)"><circle cx="40" cy="40" r="25" fill="#FFFFFF"/><circle cx="40" cy="40" r="25" fill="none" stroke="#1FB59A" stroke-width="4"/>
    <circle cx="40" cy="40" r="19" fill="none" stroke="#1FB59A" stroke-width="1.5" stroke-dasharray="3 3"/>
    <text x="40" y="43.5" text-anchor="middle" font-family="Nunito, sans-serif" font-size="9" font-weight="900" fill="#1FB59A" textLength="32" lengthAdjust="spacingAndGlyphs">APROBADO</text></g>`
};
export const TIPOS_DECO = Object.keys(DECOS);
export function deco(tipo) {
  return `<svg class="deco-svg" viewBox="0 0 80 80" aria-hidden="true">${FONDO}${DECOS[tipo] || ''}</svg>`;
}
