// Arte en SVG inline: MAIA, fichas de actividad e íconos de interfaz.
// Estilo "Tinta y papel": la interfaz es blanca y azul tinta; el color vive en el tablero y en MAIA.

import { t } from './i18n.js';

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

// ---------- MAIA (MAIA 2.0) ----------
// Cabeza squircle, antena "contorno" (tallo amarillo + corazón rojo con borde), ojos cápsula y mejillas.
// estado: feliz | hablando | sospechosa | decepcionada
// Geometría generada con el generador de MAIA 2.0 (maia_lib.py / comp.py): no editar a mano.
const M2_CABEZA = "M180.00 120.00 L179.93 131.54 L179.73 137.56 L179.40 142.42 L178.94 146.63 L178.34 150.42 L177.60 153.86 L176.74 157.05 L175.73 160.00 L174.60 162.76 L173.32 165.33 L171.91 167.74 L170.36 170.00 L168.66 172.11 L166.83 174.09 L164.84 175.93 L162.71 177.64 L160.42 179.22 L157.97 180.68 L155.35 182.02 L152.56 183.24 L149.57 184.34 L146.38 185.32 L142.95 186.18 L139.26 186.93 L135.26 187.57 L130.88 188.08 L125.99 188.48 L120.36 188.77 L113.38 188.94 L100.00 189.00 L86.62 188.94 L79.64 188.77 L74.01 188.48 L69.12 188.08 L64.74 187.57 L60.74 186.93 L57.05 186.18 L53.62 185.32 L50.43 184.34 L47.44 183.24 L44.65 182.02 L42.03 180.68 L39.58 179.22 L37.29 177.64 L35.16 175.93 L33.17 174.09 L31.34 172.11 L29.64 170.00 L28.09 167.74 L26.68 165.33 L25.40 162.76 L24.27 160.00 L23.26 157.05 L22.40 153.86 L21.66 150.42 L21.06 146.63 L20.60 142.42 L20.27 137.56 L20.07 131.54 L20.00 120.00 L20.07 108.46 L20.27 102.44 L20.60 97.58 L21.06 93.37 L21.66 89.58 L22.40 86.14 L23.26 82.95 L24.27 80.00 L25.40 77.24 L26.68 74.67 L28.09 72.26 L29.64 70.00 L31.34 67.89 L33.17 65.91 L35.16 64.07 L37.29 62.36 L39.58 60.78 L42.03 59.32 L44.65 57.98 L47.44 56.76 L50.43 55.66 L53.62 54.68 L57.05 53.82 L60.74 53.07 L64.74 52.43 L69.12 51.92 L74.01 51.52 L79.64 51.23 L86.62 51.06 L100.00 51.00 L113.38 51.06 L120.36 51.23 L125.99 51.52 L130.88 51.92 L135.26 52.43 L139.26 53.07 L142.95 53.82 L146.38 54.68 L149.57 55.66 L152.56 56.76 L155.35 57.98 L157.97 59.32 L160.42 60.78 L162.71 62.36 L164.84 64.07 L166.83 65.91 L168.66 67.89 L170.36 70.00 L171.91 72.26 L173.32 74.67 L174.60 77.24 L175.73 80.00 L176.74 82.95 L177.60 86.14 L178.34 89.58 L178.94 93.37 L179.40 97.58 L179.73 102.44 L179.93 108.46Z";   // squircle de la cabeza (la luz es la misma forma 5 u. más arriba)
const M2_PANTALLA = "M164.00 115.00 L163.95 124.13 L163.80 128.40 L163.56 131.77 L163.22 134.64 L162.78 137.18 L162.24 139.48 L161.60 141.58 L160.86 143.51 L160.03 145.31 L159.08 146.98 L158.04 148.53 L156.89 149.99 L155.63 151.34 L154.27 152.60 L152.79 153.77 L151.20 154.85 L149.48 155.86 L147.64 156.78 L145.66 157.62 L143.55 158.39 L141.27 159.08 L138.83 159.70 L136.19 160.24 L133.33 160.71 L130.20 161.10 L126.74 161.43 L122.83 161.68 L118.25 161.86 L112.43 161.96 L100.00 162.00 L87.57 161.96 L81.75 161.86 L77.17 161.68 L73.26 161.43 L69.80 161.10 L66.67 160.71 L63.81 160.24 L61.17 159.70 L58.73 159.08 L56.45 158.39 L54.34 157.62 L52.36 156.78 L50.52 155.86 L48.80 154.85 L47.21 153.77 L45.73 152.60 L44.37 151.34 L43.11 149.99 L41.96 148.53 L40.92 146.98 L39.97 145.31 L39.14 143.51 L38.40 141.58 L37.76 139.48 L37.22 137.18 L36.78 134.64 L36.44 131.77 L36.20 128.40 L36.05 124.13 L36.00 115.00 L36.05 105.87 L36.20 101.60 L36.44 98.23 L36.78 95.36 L37.22 92.82 L37.76 90.52 L38.40 88.42 L39.14 86.49 L39.97 84.69 L40.92 83.02 L41.96 81.47 L43.11 80.01 L44.37 78.66 L45.73 77.40 L47.21 76.23 L48.80 75.15 L50.52 74.14 L52.36 73.22 L54.34 72.38 L56.45 71.61 L58.73 70.92 L61.17 70.30 L63.81 69.76 L66.67 69.29 L69.80 68.90 L73.26 68.57 L77.17 68.32 L81.75 68.14 L87.57 68.04 L100.00 68.00 L112.43 68.04 L118.25 68.14 L122.83 68.32 L126.74 68.57 L130.20 68.90 L133.33 69.29 L136.19 69.76 L138.83 70.30 L141.27 70.92 L143.55 71.61 L145.66 72.38 L147.64 73.22 L149.48 74.14 L151.20 75.15 L152.79 76.23 L154.27 77.40 L155.63 78.66 L156.89 80.01 L158.04 81.47 L159.08 83.02 L160.03 84.69 L160.86 86.49 L161.60 88.42 L162.24 90.52 L162.78 92.82 L163.22 95.36 L163.56 98.23 L163.80 101.60 L163.95 105.87Z"; // pantalla (la parte baja es la misma forma 3 u. más abajo)
const M2_ANTENA = "<path d=\"M100 58 L100 47 C100 41 102 39 106 34\" stroke=\"#FFC83D\" stroke-width=\"10\" fill=\"none\" stroke-linecap=\"round\"></path><g class=\"maia-corazon\" transform=\"translate(106 34) rotate(38.7) scale(1.25)\"><path d=\"M0 0 C-3.4 -3 -10.5 -7 -10.5 -13 C-10.5 -18.4 -4.6 -20.6 -1.8 -17.4 C-1 -16.5 0 -15.3 0 -14.2 C0 -15.3 1 -16.5 1.8 -17.4 C4.6 -20.6 10.5 -18.4 10.5 -13 C10.5 -7 3.4 -3 0 0Z\" fill=\"#F2545B\" stroke=\"#FFC83D\" stroke-width=\"5.2\" stroke-linejoin=\"round\"></path></g>" + '<path d="M78 60 Q95 57 95 46 L105 46 Q105 57 122 60 Z" fill="#FFC83D"></path>';
const M2_CUERPO = "<ellipse cx=\"58\" cy=\"200\" rx=\"11\" ry=\"15\" transform=\"rotate(28 58 200)\" fill=\"#F0AE1F\"></ellipse><ellipse cx=\"142\" cy=\"200\" rx=\"11\" ry=\"15\" transform=\"rotate(-28 142 200)\" fill=\"#F0AE1F\"></ellipse><path d=\"M146.00 206.00 L145.96 210.06 L145.83 212.44 L145.62 214.42 L145.33 216.18 L144.95 217.78 L144.49 219.26 L143.94 220.63 L143.31 221.92 L142.59 223.13 L141.79 224.27 L140.91 225.34 L139.94 226.35 L138.88 227.30 L137.74 228.19 L136.51 229.02 L135.19 229.79 L133.78 230.51 L132.28 231.18 L130.68 231.79 L128.98 232.35 L127.17 232.85 L125.25 233.30 L123.21 233.70 L121.03 234.05 L118.68 234.34 L116.14 234.58 L113.36 234.76 L110.21 234.89 L106.44 234.97 L100.00 235.00 L93.56 234.97 L89.79 234.89 L86.64 234.76 L83.86 234.58 L81.32 234.34 L78.97 234.05 L76.79 233.70 L74.75 233.30 L72.83 232.85 L71.02 232.35 L69.32 231.79 L67.72 231.18 L66.22 230.51 L64.81 229.79 L63.49 229.02 L62.26 228.19 L61.12 227.30 L60.06 226.35 L59.09 225.34 L58.21 224.27 L57.41 223.13 L56.69 221.92 L56.06 220.63 L55.51 219.26 L55.05 217.78 L54.67 216.18 L54.38 214.42 L54.17 212.44 L54.04 210.06 L54.00 206.00 L54.04 201.94 L54.17 199.56 L54.38 197.58 L54.67 195.82 L55.05 194.22 L55.51 192.74 L56.06 191.37 L56.69 190.08 L57.41 188.87 L58.21 187.73 L59.09 186.66 L60.06 185.65 L61.12 184.70 L62.26 183.81 L63.49 182.98 L64.81 182.21 L66.22 181.49 L67.72 180.82 L69.32 180.21 L71.02 179.65 L72.83 179.15 L74.75 178.70 L76.79 178.30 L78.97 177.95 L81.32 177.66 L83.86 177.42 L86.64 177.24 L89.79 177.11 L93.56 177.03 L100.00 177.00 L106.44 177.03 L110.21 177.11 L113.36 177.24 L116.14 177.42 L118.68 177.66 L121.03 177.95 L123.21 178.30 L125.25 178.70 L127.17 179.15 L128.98 179.65 L130.68 180.21 L132.28 180.82 L133.78 181.49 L135.19 182.21 L136.51 182.98 L137.74 183.81 L138.88 184.70 L139.94 185.65 L140.91 186.66 L141.79 187.73 L142.59 188.87 L143.31 190.08 L143.94 191.37 L144.49 192.74 L144.95 194.22 L145.33 195.82 L145.62 197.58 L145.83 199.56 L145.96 201.94Z\" fill=\"#F0AE1F\"></path><path d=\"M146.00 203.00 L145.96 207.06 L145.83 209.44 L145.62 211.42 L145.33 213.18 L144.95 214.78 L144.49 216.26 L143.94 217.63 L143.31 218.92 L142.59 220.13 L141.79 221.27 L140.91 222.34 L139.94 223.35 L138.88 224.30 L137.74 225.19 L136.51 226.02 L135.19 226.79 L133.78 227.51 L132.28 228.18 L130.68 228.79 L128.98 229.35 L127.17 229.85 L125.25 230.30 L123.21 230.70 L121.03 231.05 L118.68 231.34 L116.14 231.58 L113.36 231.76 L110.21 231.89 L106.44 231.97 L100.00 232.00 L93.56 231.97 L89.79 231.89 L86.64 231.76 L83.86 231.58 L81.32 231.34 L78.97 231.05 L76.79 230.70 L74.75 230.30 L72.83 229.85 L71.02 229.35 L69.32 228.79 L67.72 228.18 L66.22 227.51 L64.81 226.79 L63.49 226.02 L62.26 225.19 L61.12 224.30 L60.06 223.35 L59.09 222.34 L58.21 221.27 L57.41 220.13 L56.69 218.92 L56.06 217.63 L55.51 216.26 L55.05 214.78 L54.67 213.18 L54.38 211.42 L54.17 209.44 L54.04 207.06 L54.00 203.00 L54.04 198.94 L54.17 196.56 L54.38 194.58 L54.67 192.82 L55.05 191.22 L55.51 189.74 L56.06 188.37 L56.69 187.08 L57.41 185.87 L58.21 184.73 L59.09 183.66 L60.06 182.65 L61.12 181.70 L62.26 180.81 L63.49 179.98 L64.81 179.21 L66.22 178.49 L67.72 177.82 L69.32 177.21 L71.02 176.65 L72.83 176.15 L74.75 175.70 L76.79 175.30 L78.97 174.95 L81.32 174.66 L83.86 174.42 L86.64 174.24 L89.79 174.11 L93.56 174.03 L100.00 174.00 L106.44 174.03 L110.21 174.11 L113.36 174.24 L116.14 174.42 L118.68 174.66 L121.03 174.95 L123.21 175.30 L125.25 175.70 L127.17 176.15 L128.98 176.65 L130.68 177.21 L132.28 177.82 L133.78 178.49 L135.19 179.21 L136.51 179.98 L137.74 180.81 L138.88 181.70 L139.94 182.65 L140.91 183.66 L141.79 184.73 L142.59 185.87 L143.31 187.08 L143.94 188.37 L144.49 189.74 L144.95 191.22 L145.33 192.82 L145.62 194.58 L145.83 196.56 L145.96 198.94Z\" fill=\"#FFC83D\"></path><path d=\"M84 183 L100 197 L116 183\" stroke=\"#1E2140\" stroke-width=\"3.4\" fill=\"none\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path><path d=\"M112.00 205.00 L111.99 206.40 L111.96 207.22 L111.90 207.90 L111.82 208.51 L111.73 209.06 L111.61 209.57 L111.46 210.05 L111.30 210.49 L111.11 210.91 L110.90 211.30 L110.67 211.67 L110.42 212.02 L110.14 212.34 L109.85 212.65 L109.52 212.94 L109.18 213.20 L108.81 213.45 L108.42 213.68 L108.00 213.89 L107.56 214.09 L107.09 214.26 L106.59 214.41 L106.05 214.55 L105.48 214.67 L104.87 214.77 L104.21 214.85 L103.48 214.92 L102.66 214.96 L101.68 214.99 L100.00 215.00 L98.32 214.99 L97.34 214.96 L96.52 214.92 L95.79 214.85 L95.13 214.77 L94.52 214.67 L93.95 214.55 L93.41 214.41 L92.91 214.26 L92.44 214.09 L92.00 213.89 L91.58 213.68 L91.19 213.45 L90.82 213.20 L90.48 212.94 L90.15 212.65 L89.86 212.34 L89.58 212.02 L89.33 211.67 L89.10 211.30 L88.89 210.91 L88.70 210.49 L88.54 210.05 L88.39 209.57 L88.27 209.06 L88.18 208.51 L88.10 207.90 L88.04 207.22 L88.01 206.40 L88.00 205.00 L88.01 203.60 L88.04 202.78 L88.10 202.10 L88.18 201.49 L88.27 200.94 L88.39 200.43 L88.54 199.95 L88.70 199.51 L88.89 199.09 L89.10 198.70 L89.33 198.33 L89.58 197.98 L89.86 197.66 L90.15 197.35 L90.48 197.06 L90.82 196.80 L91.19 196.55 L91.58 196.32 L92.00 196.11 L92.44 195.91 L92.91 195.74 L93.41 195.59 L93.95 195.45 L94.52 195.33 L95.13 195.23 L95.79 195.15 L96.52 195.08 L97.34 195.04 L98.32 195.01 L100.00 195.00 L101.68 195.01 L102.66 195.04 L103.48 195.08 L104.21 195.15 L104.87 195.23 L105.48 195.33 L106.05 195.45 L106.59 195.59 L107.09 195.74 L107.56 195.91 L108.00 196.11 L108.42 196.32 L108.81 196.55 L109.18 196.80 L109.52 197.06 L109.85 197.35 L110.14 197.66 L110.42 197.98 L110.67 198.33 L110.90 198.70 L111.11 199.09 L111.30 199.51 L111.46 199.95 L111.61 200.43 L111.73 200.94 L111.82 201.49 L111.90 202.10 L111.96 202.78 L111.99 203.60Z\" fill=\"#FFF\"></path><rect x=\"94\" y=\"203\" width=\"12\" height=\"3.4\" rx=\"1.7\" fill=\"#1E2140\"></rect>";
const M2_AURICULAR = "<path d=\"M22 116 C22 22 178 22 178 116\" stroke=\"#1E2140\" stroke-width=\"6\" fill=\"none\" stroke-linecap=\"round\"></path><path d=\"M28.00 124.00 L27.99 127.08 L27.96 128.88 L27.92 130.39 L27.85 131.72 L27.77 132.93 L27.67 134.06 L27.55 135.10 L27.41 136.08 L27.26 137.00 L27.09 137.86 L26.89 138.67 L26.68 139.44 L26.45 140.16 L26.20 140.83 L25.94 141.46 L25.65 142.05 L25.34 142.60 L25.02 143.10 L24.67 143.57 L24.30 143.99 L23.91 144.37 L23.49 144.71 L23.05 145.01 L22.57 145.28 L22.06 145.50 L21.51 145.68 L20.90 145.82 L20.22 145.92 L19.40 145.98 L18.00 146.00 L16.60 145.98 L15.78 145.92 L15.10 145.82 L14.49 145.68 L13.94 145.50 L13.43 145.28 L12.95 145.01 L12.51 144.71 L12.09 144.37 L11.70 143.99 L11.33 143.57 L10.98 143.10 L10.66 142.60 L10.35 142.05 L10.06 141.46 L9.80 140.83 L9.55 140.16 L9.32 139.44 L9.11 138.67 L8.91 137.86 L8.74 137.00 L8.59 136.08 L8.45 135.10 L8.33 134.06 L8.23 132.93 L8.15 131.72 L8.08 130.39 L8.04 128.88 L8.01 127.08 L8.00 124.00 L8.01 120.92 L8.04 119.12 L8.08 117.61 L8.15 116.28 L8.23 115.07 L8.33 113.94 L8.45 112.90 L8.59 111.92 L8.74 111.00 L8.91 110.14 L9.11 109.33 L9.32 108.56 L9.55 107.84 L9.80 107.17 L10.06 106.54 L10.35 105.95 L10.66 105.40 L10.98 104.90 L11.33 104.43 L11.70 104.01 L12.09 103.63 L12.51 103.29 L12.95 102.99 L13.43 102.72 L13.94 102.50 L14.49 102.32 L15.10 102.18 L15.78 102.08 L16.60 102.02 L18.00 102.00 L19.40 102.02 L20.22 102.08 L20.90 102.18 L21.51 102.32 L22.06 102.50 L22.57 102.72 L23.05 102.99 L23.49 103.29 L23.91 103.63 L24.30 104.01 L24.67 104.43 L25.02 104.90 L25.34 105.40 L25.65 105.95 L25.94 106.54 L26.20 107.17 L26.45 107.84 L26.68 108.56 L26.89 109.33 L27.09 110.14 L27.26 111.00 L27.41 111.92 L27.55 112.90 L27.67 113.94 L27.77 115.07 L27.85 116.28 L27.92 117.61 L27.96 119.12 L27.99 120.92Z\" fill=\"#1E2140\"></path><path d=\"M192.00 124.00 L191.99 127.08 L191.96 128.88 L191.92 130.39 L191.85 131.72 L191.77 132.93 L191.67 134.06 L191.55 135.10 L191.41 136.08 L191.26 137.00 L191.09 137.86 L190.89 138.67 L190.68 139.44 L190.45 140.16 L190.20 140.83 L189.94 141.46 L189.65 142.05 L189.34 142.60 L189.02 143.10 L188.67 143.57 L188.30 143.99 L187.91 144.37 L187.49 144.71 L187.05 145.01 L186.57 145.28 L186.06 145.50 L185.51 145.68 L184.90 145.82 L184.22 145.92 L183.40 145.98 L182.00 146.00 L180.60 145.98 L179.78 145.92 L179.10 145.82 L178.49 145.68 L177.94 145.50 L177.43 145.28 L176.95 145.01 L176.51 144.71 L176.09 144.37 L175.70 143.99 L175.33 143.57 L174.98 143.10 L174.66 142.60 L174.35 142.05 L174.06 141.46 L173.80 140.83 L173.55 140.16 L173.32 139.44 L173.11 138.67 L172.91 137.86 L172.74 137.00 L172.59 136.08 L172.45 135.10 L172.33 134.06 L172.23 132.93 L172.15 131.72 L172.08 130.39 L172.04 128.88 L172.01 127.08 L172.00 124.00 L172.01 120.92 L172.04 119.12 L172.08 117.61 L172.15 116.28 L172.23 115.07 L172.33 113.94 L172.45 112.90 L172.59 111.92 L172.74 111.00 L172.91 110.14 L173.11 109.33 L173.32 108.56 L173.55 107.84 L173.80 107.17 L174.06 106.54 L174.35 105.95 L174.66 105.40 L174.98 104.90 L175.33 104.43 L175.70 104.01 L176.09 103.63 L176.51 103.29 L176.95 102.99 L177.43 102.72 L177.94 102.50 L178.49 102.32 L179.10 102.18 L179.78 102.08 L180.60 102.02 L182.00 102.00 L183.40 102.02 L184.22 102.08 L184.90 102.18 L185.51 102.32 L186.06 102.50 L186.57 102.72 L187.05 102.99 L187.49 103.29 L187.91 103.63 L188.30 104.01 L188.67 104.43 L189.02 104.90 L189.34 105.40 L189.65 105.95 L189.94 106.54 L190.20 107.17 L190.45 107.84 L190.68 108.56 L190.89 109.33 L191.09 110.14 L191.26 111.00 L191.41 111.92 L191.55 112.90 L191.67 113.94 L191.77 115.07 L191.85 116.28 L191.92 117.61 L191.96 119.12 L191.99 120.92Z\" fill=\"#1E2140\"></path><path d=\"M18 144 C18 168 36 176 60 173\" stroke=\"#1E2140\" stroke-width=\"4.5\" fill=\"none\" stroke-linecap=\"round\"></path><path d=\"M70.50 173.00 L70.49 173.70 L70.48 174.11 L70.45 174.45 L70.40 174.75 L70.35 175.03 L70.29 175.29 L70.21 175.52 L70.12 175.74 L70.02 175.95 L69.91 176.15 L69.78 176.33 L69.64 176.51 L69.49 176.67 L69.33 176.83 L69.16 176.97 L68.97 177.10 L68.77 177.23 L68.56 177.34 L68.33 177.45 L68.09 177.54 L67.84 177.63 L67.57 177.71 L67.28 177.78 L66.97 177.84 L66.64 177.89 L66.28 177.93 L65.89 177.96 L65.44 177.98 L64.91 178.00 L64.00 178.00 L63.09 178.00 L62.56 177.98 L62.11 177.96 L61.72 177.93 L61.36 177.89 L61.03 177.84 L60.72 177.78 L60.43 177.71 L60.16 177.63 L59.91 177.54 L59.67 177.45 L59.44 177.34 L59.23 177.23 L59.03 177.10 L58.84 176.97 L58.67 176.83 L58.51 176.67 L58.36 176.51 L58.22 176.33 L58.09 176.15 L57.98 175.95 L57.88 175.74 L57.79 175.52 L57.71 175.29 L57.65 175.03 L57.60 174.75 L57.55 174.45 L57.52 174.11 L57.51 173.70 L57.50 173.00 L57.51 172.30 L57.52 171.89 L57.55 171.55 L57.60 171.25 L57.65 170.97 L57.71 170.71 L57.79 170.48 L57.88 170.26 L57.98 170.05 L58.09 169.85 L58.22 169.67 L58.36 169.49 L58.51 169.33 L58.67 169.17 L58.84 169.03 L59.03 168.90 L59.23 168.77 L59.44 168.66 L59.67 168.55 L59.91 168.46 L60.16 168.37 L60.43 168.29 L60.72 168.22 L61.03 168.16 L61.36 168.11 L61.72 168.07 L62.11 168.04 L62.56 168.02 L63.09 168.00 L64.00 168.00 L64.91 168.00 L65.44 168.02 L65.89 168.04 L66.28 168.07 L66.64 168.11 L66.97 168.16 L67.28 168.22 L67.57 168.29 L67.84 168.37 L68.09 168.46 L68.33 168.55 L68.56 168.66 L68.77 168.77 L68.97 168.90 L69.16 169.03 L69.33 169.17 L69.49 169.33 L69.64 169.49 L69.78 169.67 L69.91 169.85 L70.02 170.05 L70.12 170.26 L70.21 170.48 L70.29 170.71 L70.35 170.97 L70.40 171.25 L70.45 171.55 L70.48 171.89 L70.49 172.30Z\" fill=\"#1E2140\"></path>";
const M2_SOMBRA = { der: "<g transform=\"translate(3.2 1.4)\"><path d=\"M100 58 L100 47 C100 41 102 39 106 34\" stroke=\"#F0AE1F\" stroke-width=\"10\" fill=\"none\" stroke-linecap=\"round\"></path><g transform=\"translate(106 34) rotate(38.7) scale(1.25)\"><path d=\"M0 0 C-3.4 -3 -10.5 -7 -10.5 -13 C-10.5 -18.4 -4.6 -20.6 -1.8 -17.4 C-1 -16.5 0 -15.3 0 -14.2 C0 -15.3 1 -16.5 1.8 -17.4 C4.6 -20.6 10.5 -18.4 10.5 -13 C10.5 -7 3.4 -3 0 0Z\" fill=\"#F0AE1F\" stroke=\"#F0AE1F\" stroke-width=\"5.2\" stroke-linejoin=\"round\"></path></g><path d=\"M78 60 Q95 57 95 46 L105 46 Q105 57 122 60 Z\" fill=\"#F0AE1F\"></path></g>", izq: "<g transform=\"translate(-3.2 1.4)\"><path d=\"M100 58 L100 47 C100 41 102 39 106 34\" stroke=\"#F0AE1F\" stroke-width=\"10\" fill=\"none\" stroke-linecap=\"round\"></path><g transform=\"translate(106 34) rotate(38.7) scale(1.25)\"><path d=\"M0 0 C-3.4 -3 -10.5 -7 -10.5 -13 C-10.5 -18.4 -4.6 -20.6 -1.8 -17.4 C-1 -16.5 0 -15.3 0 -14.2 C0 -15.3 1 -16.5 1.8 -17.4 C4.6 -20.6 10.5 -18.4 10.5 -13 C10.5 -7 3.4 -3 0 0Z\" fill=\"#F0AE1F\" stroke=\"#F0AE1F\" stroke-width=\"5.2\" stroke-linejoin=\"round\"></path></g><path d=\"M78 60 Q95 57 95 46 L105 46 Q105 57 122 60 Z\" fill=\"#F0AE1F\"></path></g>" };

let maiaUid = 0; // ids de clipPath únicos por instancia

const M2_MEJILLAS = '<ellipse cx="56" cy="131" rx="6.5" ry="4.2" fill="#FF8FB1"></ellipse><ellipse cx="144" cy="131" rx="6.5" ry="4.2" fill="#FF8FB1"></ellipse>';
const capsulas = (x1, x2, y, w, h) =>
  `<rect x="${x1}" y="${y}" width="${w}" height="${h}" rx="${w / 2}" fill="#FFF"></rect><rect x="${x2}" y="${y}" width="${w}" height="${h}" rx="${w / 2}" fill="#FFF"></rect>`;

// Cara sobre la pantalla. claseOjos envuelve los ojos (p. ej. 'mini-ojos' para que miren con --mx/--my).
function caraMaia(estado, claseOjos = 'maia-ojos') {
  const ojos = (ovalos, parpadea = true) =>
    `<g class="${claseOjos}">${parpadea ? `<g class="maia-parpado">${ovalos}</g>` : ovalos}</g>`;
  switch (estado) {
    case 'sospechosa':
      return ojos(capsulas(66.5, 116.5, 107, 17, 11)) +
        '<path d="M66 100 L88 105 M134 100 L112 105" stroke="#FFF" stroke-width="4" stroke-linecap="round"></path>' +
        '<path d="M92 135 Q102 138 110 131" stroke="#FFF" stroke-width="4.2" fill="none" stroke-linecap="round"></path>' + M2_MEJILLAS;
    case 'decepcionada':
      return ojos(capsulas(68, 118, 106, 14, 20), false) +
        '<path d="M67 104 L87 98 M133 104 L113 98" stroke="#FFF" stroke-width="4" stroke-linecap="round"></path>' +
        '<path d="M92 137 Q100 130 108 137" stroke="#FFF" stroke-width="4.2" fill="none" stroke-linecap="round"></path>' + M2_MEJILLAS;
    case 'hablando':
      return ojos(capsulas(67.5, 117.5, 99, 15, 26)) +
        '<g class="maia-boca"><path d="M91 130 Q100 130 109 130 Q108 144 100 144 Q92 144 91 130Z" fill="#FFF"></path><path d="M95 140 Q100 137 105 140 Q100 144 95 140Z" fill="#FF8FB1"></path></g>' + M2_MEJILLAS;
    default:
      return ojos(capsulas(67.5, 117.5, 99, 15, 26)) +
        '<path d="M91 131 Q100 140 109 131" stroke="#FFF" stroke-width="4.2" fill="none" stroke-linecap="round"></path>' + M2_MEJILLAS;
  }
}

// Dibujo completo en coordenadas 0 0 200 192 (cabeza) / 0 0 200 238 (con cuerpo)
function maiaDibujo(estado, { cuerpo = false, auricular = false, sombra = null, claseOjos } = {}) {
  const id = 'maia' + (++maiaUid);
  return (cuerpo ? M2_CUERPO : '') +
    (sombra && M2_SOMBRA[sombra] ? M2_SOMBRA[sombra] : '') +
    M2_ANTENA +
    `<clipPath id="${id}-cab"><path d="${M2_CABEZA}"></path></clipPath>` +
    `<path d="${M2_CABEZA}" fill="#F0AE1F"></path>` +
    `<g clip-path="url(#${id}-cab)"><path d="${M2_CABEZA}" transform="translate(0 -5)" fill="#FFC83D"></path></g>` +
    (auricular ? M2_AURICULAR : '') +
    `<clipPath id="${id}-pan"><path d="${M2_PANTALLA}"></path></clipPath>` +
    `<path d="${M2_PANTALLA}" fill="#14172E"></path>` +
    `<g clip-path="url(#${id}-pan)"><path d="${M2_PANTALLA}" transform="translate(0 3)" fill="#1E2140"></path></g>` +
    caraMaia(estado, claseOjos);
}

// MAIA de cuerpo entero con auricular (pantallas, burbujas, victoria…)
export function maia(estado = 'feliz', clase = '', tam = 160) {
  return `<svg class="maia maia-${estado} ${clase}" viewBox="-19 0 238 238" width="${tam}" height="${tam}" role="img" aria-label="${t('arte.maia')}">
    <g class="maia-cuerpo">${maiaDibujo(estado, { cuerpo: true, auricular: true })}</g>
  </svg>`;
}

// MAIA de cuerpo entero para avatares (credencial del Legajo): ancho tam, alto proporcional.
export function maiaCuerpo(estado = 'feliz', tam = 80, auricular = false) {
  const vb = auricular ? '-19 0 238 238' : '0 0 200 238';
  const alto = Math.round(tam * 238 / (auricular ? 238 : 200));
  return `<svg class="maia-av" viewBox="${vb}" width="${tam}" height="${alto}" aria-hidden="true" style="display:block;overflow:visible">${maiaDibujo(estado, { cuerpo: true, auricular })}</svg>`;
}

// MAIA en miniatura (solo la cabeza) para la esquina del tablero y los avisos.
// Los ojos se pueden desplazar (mirar hacia la casilla tocada) con --mx / --my.
export function maiaMini(estado = 'sospechosa') {
  return `<svg class="maia-mini" viewBox="12 4 176 190" aria-hidden="true">${maiaDibujo(estado, { claseOjos: 'mini-ojos' })}</svg>`;
}

// MAIA de la pantalla de bienvenida: cabeza completa, feliz, con la sombra de la antena a la derecha
export function maiaCara(clase = '', sombra = 'der') {
  return `<svg class="maia-cara ${clase}" viewBox="0 0 200 192" role="img" aria-label="MAIA">${maiaDibujo('feliz', { sombra })}</svg>`;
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
  // Evaluación de desempeño: planilla con tilde y un sello (estilo de línea, igual que memo/trofeo)
  evaluacion: svg('<rect x="4.5" y="3.5" width="15" height="17.5" rx="3"/><path d="M9 3.5V2.2h6v1.3"/><path d="M8.5 12.5l2.5 2.5 4.5-5"/><path d="M8.5 18h7"/>', 'stroke-width="2.2"'),
  memo: svg('<rect x="5" y="3" width="14" height="18" rx="3"/><path d="M9 8h6M9 12h6M9 16h3"/>', 'stroke-width="2.2"'),
  // Legajo (carpeta) con un "−": borrar una marca del legajo
  legajoMenos: svg('<path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2.2h7a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/><path d="M9 13.5h6"/>', 'stroke-width="2.3"'),
  // (viejo) carpeta con "+"
  legajoMas: svg('<path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2.2h7a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/><path d="M12 10.5v6M9 13.5h6"/>', 'stroke-width="2.3"'),
  ranking: svg('<rect x="3.5" y="12" width="5" height="8" rx="1.5"/><rect x="9.5" y="6" width="5" height="14" rx="1.5"/><rect x="15.5" y="9.5" width="5" height="10.5" rx="1.5"/>', 'stroke-width="2.2"'),
  reloj: svg('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>', 'stroke-width="2.4"'),
  sube: svg('<path d="M6 14l6-6 6 6"/>', 'stroke-width="3"'),
  baja: svg('<path d="M6 10l6 6 6-6"/>', 'stroke-width="3"'),
  rayo: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13.5 2.5L5 13.2h6l-1.2 8.3 8.7-11h-6.1z" fill="currentColor" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg>',
  diana: svg('<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.2"/><circle cx="12" cy="12" r=".6" fill="currentColor"/>', 'stroke-width="2.4"'),
  destello: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.5c.7 5.4 2.3 7.6 9.5 10.5-7.2 2.9-8.8 5.1-9.5 10.5-.7-5.4-2.3-7.6-9.5-10.5C9.7 9.1 11.3 6.9 12 1.5z" fill="currentColor"/></svg>',
  reglas: svg('<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.6M12 17.5v.01"/>', 'stroke-width="2.2"'),
  // Navegación (barra inferior y ajustes)
  engranaje: svg('<circle cx="12" cy="12" r="3.2"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>', 'stroke-width="2"'),
  calendario: svg('<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>', 'stroke-width="2.2"'),
  trofeo: svg('<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4v1a3 3 0 0 0 3 3M17 6h3v1a3 3 0 0 1-3 3"/>', 'stroke-width="2.2"'),
  asistencia: svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>', 'stroke-width="2.6"'),
  oficina: svg('<path d="M4 21V5.5A1.5 1.5 0 0 1 5.5 4h8A1.5 1.5 0 0 1 15 5.5V21M15 9.5h3.5A1.5 1.5 0 0 1 20 11v10M2.5 21h19M8 8h3M8 12h3M8 16h3"/>', 'stroke-width="2.2"'),
  perfil: svg('<rect x="4" y="4" width="16" height="17" rx="3"/><circle cx="12" cy="10.5" r="2.8"/><path d="M7.5 17.5c1-2 2.6-3 4.5-3s3.5 1 4.5 3"/>', 'stroke-width="2.2"'),
  musica: svg('<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>', 'stroke-width="2.2"'),
  altavoz: svg('<path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/>', 'stroke-width="2.2"'),
  vibra: svg('<rect x="7" y="3" width="10" height="18" rx="2.5"/><path d="M3 9v6M21 9v6"/>', 'stroke-width="2.2"'),
  globo: svg('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>', 'stroke-width="2.2"'),
  soporte: svg('<path d="M4 6h16v10H8l-4 4z"/>', 'stroke-width="2.2"'),
  nube: svg('<path d="M7 18h10a4 4 0 0 0 .5-8 6 6 0 0 0-11.4 1.6A3.3 3.3 0 0 0 7 18z"/><path d="M12 11v5M9.8 13.2 12 11l2.2 2.2"/>', 'stroke-width="2.2"'),
  lapiz: svg('<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>', 'stroke-width="2.2"'),
  chevron: svg('<path d="M9 5l7 7-7 7"/>', 'stroke-width="2.6"')
};

// Insignia de división de la liga (escudo con el número de la división, 1 = Pasante).
const COLOR_DIVISION = ['#8A8EA8', '#1FB59A', '#8B6CF6', '#FF8A5B', '#1E2140', '#F0AE1F', '#FFC83D'];
const SOMBRA_DIVISION = ['#6B7090', '#14917A', '#6A4BD8', '#E2683A', '#0B0D24', '#C99410', '#E2A91F'];
export function insigniaDivision(nivel, tam = 28, clase = '') {
  const c = COLOR_DIVISION[nivel] || COLOR_DIVISION[0], s = SOMBRA_DIVISION[nivel] || SOMBRA_DIVISION[0];
  const txt = nivel === 6 ? '#1E2140' : '#FFFFFF';
  return `<svg class="insignia-div ${clase}" viewBox="0 0 32 36" width="${tam}" height="${Math.round(tam * 36 / 32)}" aria-hidden="true">
    <path d="M16 2l12 4.2v11.3c0 7.6-5.2 13.2-12 16.5C9.2 30.7 4 25.1 4 17.5V6.2z" fill="${s}"/>
    <path d="M16 2l12 4.2v10.3c0 7.6-5.2 13.2-12 16.5C9.2 29.7 4 24.1 4 16.5V6.2z" fill="${c}"/>
    <text x="16" y="22.5" text-anchor="middle" font-family="Nunito, system-ui, sans-serif" font-size="15" font-weight="900" fill="${txt}">${nivel + 1}</text>
  </svg>`;
}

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
