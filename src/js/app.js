// Punto de entrada.
import { cargarDatos } from './datos.js';
import { cargarProgreso } from './progreso.js';
import { cargarLegajo } from './legajo.js';
import { iniciarUI } from './ui.js';
import { iniciarAvisos } from './avisos.js';

async function arrancar() {
  cargarProgreso();
  cargarLegajo();
  const datos = await cargarDatos();
  if (datos.ejemplo) console.info('HUMAIA: usando datos de ejemplo (falta data/niveles.json).');
  iniciarUI(datos, document.getElementById('app'));
  iniciarAvisos(); // notificaciones de MAIA: solo en la app de Capacitor
}

arrancar();
