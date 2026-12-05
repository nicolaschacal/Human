// Punto de entrada.
import { cargarDatos } from './datos.js';
import { cargarProgreso } from './progreso.js';
import { cargarLegajo } from './legajo.js';
import { iniciarUI, iniciarAtras } from './ui.js';
import { iniciarAvisos } from './avisos.js';
import { iniciarAnuncios } from './anuncios.js';

async function arrancar() {
  cargarProgreso();
  cargarLegajo();
  const datos = await cargarDatos();
  if (datos.ejemplo) console.info('HUMAIA: usando datos de ejemplo (falta data/niveles.json).');
  iniciarUI(datos, document.getElementById('app'));
  iniciarAtras(); // botón atrás de Android (solo en la app)
  iniciarAnuncios(); // consentimiento (UMP) + AdMob: solo en la app
  iniciarAvisos(); // notificaciones de MAIA: solo en la app de Capacitor
}

arrancar();
