// Internacionalización: 8 idiomas (es, en, pt, fr, de, it, ja, ko), mismo esquema que Paper Voyager.
// El build mete los diccionarios (data/i18n/<código>.json) dentro de dist/index.html como
// <script type="application/json" id="i18n-<código>"> y acá se parsea SOLO el del idioma elegido (funciona offline).
// Cambiar de idioma guarda la elección y recarga. Sin idioma guardado: navigator.languages, y si no hay, inglés.
export const LANGS = [
  { code: 'es', name: 'Español' }, { code: 'en', name: 'English' }, { code: 'pt', name: 'Português' },
  { code: 'fr', name: 'Français' }, { code: 'de', name: 'Deutsch' }, { code: 'it', name: 'Italiano' },
  { code: 'ja', name: '日本語' }, { code: 'ko', name: '한국어' }
];
const KEY = 'human.lang';
const CODES = LANGS.map(l => l.code);
const LOCALES = { es: 'es-AR', en: 'en-US', pt: 'pt-BR', fr: 'fr-FR', de: 'de-DE', it: 'it-IT', ja: 'ja-JP', ko: 'ko-KR' };
const hayDOM = typeof document !== 'undefined' && typeof localStorage !== 'undefined';

function guardado() {
  try { const v = JSON.parse(localStorage.getItem(KEY)); return CODES.includes(v) ? v : null; } catch (e) { return null; }
}
export function detectLang() {
  const lista = typeof navigator !== 'undefined' ? (navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || '']) : [];
  for (const l of lista) {
    const c = String(l).toLowerCase().split(/[-_]/)[0];
    if (CODES.includes(c)) return c;
  }
  return 'en';
}
export const lang = hayDOM ? (guardado() || detectLang()) : 'es';

function leerDict(code) {
  try {
    const n = hayDOM && document.getElementById('i18n-' + code);
    if (n) return JSON.parse(n.textContent);
    if (hayDOM && location.protocol !== 'file:') { // desarrollo sin build: src/index.html → ../data/i18n
      const x = new XMLHttpRequest();
      x.open('GET', '../data/i18n/' + code + '.json', false);
      x.send();
      if (x.status === 200) return JSON.parse(x.responseText);
    }
  } catch (e) { /* sin diccionario */ }
  return {};
}
const dict = leerDict(lang);
let respaldo = null; // español, solo si falta alguna clave en el idioma elegido
const buscar = key => {
  if (dict[key] !== undefined) return dict[key];
  if (lang === 'es') return undefined;
  if (!respaldo) respaldo = leerDict('es');
  return respaldo[key];
};

const rellenar = (s, vars) => vars ? s.replace(/\{(\w+)\}/g, (m, k) => vars[k] != null ? vars[k] : m) : s;
export function t(key, vars) {
  const s = buscar(key);
  return typeof s === 'string' ? rellenar(s, vars) : key;
}
// Con valor por defecto si falta la clave (p. ej. nombres de pisos nuevos).
export function tx(key, def) { const s = buscar(key); return typeof s === 'string' ? s : def; }
// Singular / plural: usa key + '.1' cuando n === 1 y key + '.n' en el resto.
export function tn(key, n, vars) { return t(key + (n === 1 ? '.1' : '.n'), { n, ...(vars || {}) }); }
// Valores no string del diccionario (listas, objetos): días, frases de MAIA…
export function ta(key) { const v = buscar(key); return v === undefined ? [] : v; }

export const fmtNum = n => Number(n).toLocaleString(LOCALES[lang]);
export const diaCorto = d => tx('dia.c.' + d, d);
export const horaTxt = h => t('hora', { h });

export function setLang(code) {
  if (!CODES.includes(code) || code === lang) return;
  try { localStorage.setItem(KEY, JSON.stringify(code)); } catch (e) { /* nada */ }
  location.reload();
}
if (hayDOM) {
  document.documentElement.lang = lang;
  const titulo = tx('meta.titulo', null);
  if (titulo) document.title = titulo;
}
