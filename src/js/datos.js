// Carga de datos: prefiere data/niveles.json y data/frases.json.
// - En dist/index.html el build los inyecta en window.__HUMAN_DATOS__.
// - En desarrollo (servido por http) se buscan con fetch.
// - Si no hay nada, se usan los datos de ejemplo.
import { nivelesEjemplo, frasesEjemplo } from '../datos-ejemplo.js';
import { ta } from './i18n.js';

async function leerJSON(ruta) {
  try {
    const r = await fetch(ruta, { cache: 'no-store' });
    if (!r.ok) return null;
    return await r.json();
  } catch (e) {
    return null;
  }
}

function nivelesValidos(d) {
  return d && Array.isArray(d.mundos) && d.mundos.length > 0 &&
    d.mundos.every(m => Array.isArray(m.niveles) && m.niveles.length > 0);
}

export async function cargarDatos() {
  const inyectados = (typeof window !== 'undefined' && window.__HUMAN_DATOS__) || null;
  let niveles = inyectados ? inyectados.niveles : null;
  let frases = inyectados ? inyectados.frases : null;
  if (!inyectados && location.protocol !== 'file:') {
    [niveles, frases] = await Promise.all([leerJSON('../data/niveles.json'), leerJSON('../data/frases.json')]);
  }
  if (!nivelesValidos(niveles)) niveles = nivelesEjemplo;
  // Las frases del idioma elegido (diccionario, clave "frases") pisan a las de ejemplo clave por clave.
  const dePack = ta('frases');
  frases = Object.assign({}, frasesEjemplo, frases || {}, dePack && !Array.isArray(dePack) ? dePack : {});
  return { niveles, frases, ejemplo: niveles === nivelesEjemplo };
}
