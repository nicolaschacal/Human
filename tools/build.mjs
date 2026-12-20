// Build sin dependencias: genera dist/index.html autocontenido.
//   node tools/build.mjs
// - Junta los módulos ES de src/ en un solo <script type="module"> (cada módulo en su propio ámbito).
// - Inyecta src/estilos.css en un <style>.
// - Inyecta data/niveles.json y data/frases.json si existen (si no, quedan los datos de ejemplo).
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, copyFileSync } from 'node:fs';
import { dirname, resolve, relative, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..');

// Regla de niveles: ningún nivel puede necesitar un "si fuera…" para resolverse (ver tools/regla-pistas.mjs).
{
  const { revisarArchivo } = await import('./regla-pistas.mjs');
  const malos = revisarArchivo(join(RAIZ, 'data', 'niveles.json'));
  if (malos.length) {
    console.error(`Build cancelado: ${malos.length} niveles rompen la regla de pistas (${malos.slice(0, 8).map((x) => x.id).join(', ')}…).`);
    console.error('Corré: node tools/generar-niveles.mjs --reparar');
    process.exit(1);
  }
}
const SRC = join(RAIZ, 'src');
const DIST = join(RAIZ, 'dist');
const ENTRADA = join(SRC, 'js', 'app.js');

const RE_IMPORT = /^\s*import\s*\{([^}]*)\}\s*from\s*['"]([^'"]+)['"]\s*;?/gm;
const RE_IMPORT_CUALQUIERA = /^\s*import\s/m;

const modulos = new Map(); // ruta -> { id, codigo, deps }
const orden = [];

function idDe(ruta) {
  return '__m_' + relative(SRC, ruta).replace(/[^a-zA-Z0-9]/g, '_');
}

function visitar(ruta, pila = []) {
  if (modulos.has(ruta)) return;
  if (pila.includes(ruta)) throw new Error('Import circular: ' + [...pila, ruta].join(' -> '));
  const fuente = readFileSync(ruta, 'utf8');
  const deps = [];
  let codigo = fuente.replace(RE_IMPORT, (_, nombres, desde) => {
    const destino = resolve(dirname(ruta), desde);
    if (/\bas\b/.test(nombres)) throw new Error(`"import ... as" no soportado en ${ruta}`);
    deps.push(destino);
    const lista = nombres.split(',').map(s => s.trim()).filter(Boolean).join(', ');
    return `const { ${lista} } = ${idDe(destino)};`;
  });
  if (RE_IMPORT_CUALQUIERA.test(codigo)) throw new Error('Forma de import no soportada en ' + ruta);
  const exportados = [];
  codigo = codigo.replace(/^export\s+(async\s+function|function|const|let|class)\s+([A-Za-z_$][\w$]*)/gm, (_, tipo, nombre) => {
    exportados.push(nombre);
    return `${tipo} ${nombre}`;
  });
  if (/^export\s/m.test(codigo)) throw new Error('Forma de export no soportada en ' + ruta);
  for (const d of deps) visitar(d, [...pila, ruta]);
  modulos.set(ruta, { id: idDe(ruta), codigo, exportados });
  orden.push(ruta);
}

visitar(ENTRADA);

let js = '';
for (const ruta of orden) {
  const m = modulos.get(ruta);
  js += `// ---- ${relative(SRC, ruta)} ----\nconst ${m.id} = (() => {\n${m.codigo}\nreturn { ${m.exportados.join(', ')} };\n})();\n\n`;
}

// Verificación de sintaxis
const tmp = join(tmpdir(), 'human-bundle-check.mjs');
writeFileSync(tmp, js);
execFileSync(process.execPath, ['--check', tmp], { stdio: 'inherit' });

const css = readFileSync(join(SRC, 'estilos.css'), 'utf8');

function leerDato(nombre) {
  const ruta = join(RAIZ, 'data', nombre);
  if (!existsSync(ruta)) return null;
  try {
    return JSON.parse(readFileSync(ruta, 'utf8'));
  } catch (e) {
    console.warn(`! ${nombre} no es JSON válido, se ignora: ${e.message}`);
    return null;
  }
}
// Solo viajan al juego los campos que se usan en runtime: las pistas se calculan en vivo (src/js/pistas.js),
// así que `pasos`, `dificultad` y los metadatos de generación (tamMin/tamMax/tamRango) quedan solo en data/niveles.json.
const CAMPOS_NIVEL = ['id', 'n', 'tamano', 'dias', 'horas', 'dadas', 'solucion', 'cupoFilas', 'cupoCols', 'evento', 'plazos'];
const CAMPOS_MUNDO = ['id', 'nombre', 'sub', 'cols', 'tamano', 'dias', 'horas'];
function podar(datos) {
  if (!datos || !Array.isArray(datos.mundos)) return datos;
  const elegir = (o, campos) => Object.fromEntries(campos.filter(k => o[k] !== undefined).map(k => [k, o[k]]));
  return { ...datos, mundos: datos.mundos.map(m => ({ ...elegir(m, CAMPOS_MUNDO), niveles: (m.niveles || []).map(l => elegir(l, CAMPOS_NIVEL)) })) };
}
const niveles = podar(leerDato('niveles.json'));
const frases = leerDato('frases.json');
const seguro = s => s.replace(/</g, '\\u003c');
// Diccionarios (data/i18n/<código>.json): cada uno va en su <script type="application/json"> y el juego parsea SOLO el del idioma elegido.
// Las frases de MAIA viven dentro del diccionario (clave "frases"); si no hay diccionarios, se inyecta data/frases.json como antes.
const dirI18n = join(RAIZ, 'data', 'i18n');
const idiomas = existsSync(dirI18n) ? readdirSync(dirI18n).filter(f => f.endsWith('.json')).map(f => f.slice(0, -5)).sort() : [];
const i18nScripts = idiomas.map(c => `<script type="application/json" id="i18n-${c}">${seguro(JSON.stringify(leerDato('i18n/' + c + '.json') || {}))}</script>`).join('\n');
const datosScript = `<script>window.__HUMAN_DATOS__ = ${seguro(JSON.stringify({ niveles, frases: idiomas.length ? null : frases }))};</script>\n${i18nScripts}`;

let html = readFileSync(join(SRC, 'index.html'), 'utf8');
const conCSS = html.replace(/<link rel="stylesheet" href="estilos\.css">/, () => `<style>\n${css}\n</style>`);
if (conCSS === html) throw new Error('No encontré el <link> de estilos.css en src/index.html');
html = conCSS;
const conJS = html.replace(/<script type="module" src="js\/app\.js"><\/script>/,
  () => `${datosScript}\n<script type="module">\n${js.replace(/<\/script/gi, '<\\/script')}</script>`);
if (conJS === html) throw new Error('No encontré el <script> de js/app.js en src/index.html');
html = conJS;

mkdirSync(DIST, { recursive: true });
writeFileSync(join(DIST, 'index.html'), html);
// Archivos públicos (íconos de la app, manifest) se copian tal cual a dist/
const PUBLICO = join(SRC, 'publico');
if (existsSync(PUBLICO)) for (const f of readdirSync(PUBLICO)) copyFileSync(join(PUBLICO, f), join(DIST, f));
const kb = (Buffer.byteLength(html) / 1024).toFixed(1);
console.log(`dist/index.html (${kb} KB) — módulos: ${orden.length}, niveles: ${niveles ? 'data/niveles.json' : 'ejemplo'}, frases: ${frases ? 'data/frases.json' : 'ejemplo'}, idiomas: ${idiomas.join(',') || '-'}`);
