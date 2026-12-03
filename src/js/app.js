// Punto de entrada.
import { cargarDatos } from './datos.js';
import { cargarProgreso } from './progreso.js';
import { defsGlobales, nube, skyline } from './arte.js';
import { cargarLegajo } from './legajo.js';
import { iniciarUI } from './ui.js';

async function arrancar() {
  document.body.insertAdjacentHTML('afterbegin', defsGlobales());
  const cielo = document.createElement('div');
  cielo.className = 'cielo';
  cielo.setAttribute('aria-hidden', 'true');
  cielo.innerHTML = '<div class="sol"></div>' + nube(170, 'n1') + nube(120, 'n2') + nube(150, 'n3') + nube(100, 'n4') + skyline();
  document.body.prepend(cielo);
  cargarProgreso();
  cargarLegajo();
  const datos = await cargarDatos();
  if (datos.ejemplo) console.info('HUMAN: usando datos de ejemplo (falta data/niveles.json).');
  iniciarUI(datos, document.getElementById('app'));
}

arrancar();
