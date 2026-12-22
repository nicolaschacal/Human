// Fotos de legajo de la oficina de ejemplo para la landing (landing/img/equipo/NN.svg).
// Son las mismas personas, con el mismo arte, que la oficina de #demo-oficina del juego (src/js/demo.js).
//   node tools/sitio/equipo.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { humanoDeSemilla, decodificarHumano, humanoArte, fondoSVG } from '../../src/js/humanos.js';

const OUT = join(resolve(dirname(fileURLToPath(import.meta.url)), '..', '..'), 'landing', 'img', 'equipo');
const NOMBRES = ['LeopC', 'Paula', 'DonPuntual', 'MartinaLaRapida', 'Bruno_88', 'Sole', 'KevinTurnoNoche', 'Cami.R', 'Nacho', 'LuliPM', 'Fede22', 'Agus', 'Vale.exe', 'Tomi', 'Romi_K', 'Juancho', 'Flor', 'Seba.dev', 'Mica', 'Rodri', 'Pau.L', 'Gonza', 'Euge', 'Leo', 'Caro', 'Maxi', 'Belu', 'Santi', 'Ine'];
mkdirSync(OUT, { recursive: true });
let total = 0;
NOMBRES.forEach((n, i) => {
  const c = decodificarHumano(humanoDeSemilla(n));
  // mismo encuadre que avatarHTML: el busto apoyado abajo, al centro
  const ANCHO = 104, ALTO = Math.round(ANCHO * 140 / 124);
  const busto = humanoArte(c, ANCHO).replace('<svg ', `<svg x="${(120 - ANCHO) / 2}" y="${120 - ALTO}" `);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="120" height="120">${fondoSVG(c.fondo, '').replace('<svg ', '<svg width="120" height="120" ')}${busto}</svg>`;
  total += svg.length;
  writeFileSync(join(OUT, String(i + 1).padStart(2, '0') + '.svg'), svg);
});
console.log(`${NOMBRES.length} fotos, ${Math.round(total / 1024)} KB`);
