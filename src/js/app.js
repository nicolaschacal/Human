// Punto de entrada.
import { cargarDatos } from './datos.js';
import { cargarProgreso } from './progreso.js';
import { cargarLegajo } from './legajo.js';
import { iniciarUI, iniciarAtras, pantallaMapa, entrarANivel, avisoPendienteInicio, enlaceReferidoAbierto, irAOficina, cafeEnVivo, iniciarCafeEnVivo, abrirGuardar } from './ui.js';
import { activarPush } from './push.js';
import { iniciarGuardadoNube } from './cuenta.js';
import { leerInstallReferrer, leerReferidoPortapapeles, escucharEnlacesReferido } from './oficina.js';
import { demoActivo, sembrarDemo, ejecutarDemo } from './demo.js';
import { iniciarAvisos } from './avisos.js';
import { iniciarAnuncios } from './anuncios.js';

async function arrancar() {
  cargarProgreso();
  cargarLegajo();
  const datos = await cargarDatos();
  if (datos.ejemplo) console.info('HUMAIA: usando datos de ejemplo (falta data/niveles.json).');
  if (demoActivo()) { sembrarDemo(datos); cargarProgreso(); cargarLegajo(); } // solo web con #demo-…
  iniciarUI(datos, document.getElementById('app'));
  iniciarAtras(); // botón atrás de Android (solo en la app)
  iniciarAnuncios(); // consentimiento (UMP) + AdMob: solo en la app
  iniciarAvisos(); // notificaciones de MAIA: solo en la app de Capacitor
  iniciarCafeEnVivo(); // cafés que llegan con el juego abierto o al volver a la app (con o sin push)
  activarPush(irAOficina, cafeEnVivo); // aviso de café (push): solo si ya hay permiso de avisos; con el juego abierto lo muestra el juego
  iniciarGuardadoNube(); // con cuenta de Google: sube el progreso al salir del juego
  escucharEnlacesReferido(() => setTimeout(enlaceReferidoAbierto, 1200)); // enlace /r/N con el juego instalado
  leerInstallReferrer(); // ¿lo recomendó alguien? (Install Referrer de Google Play, una sola vez)
  leerReferidoPortapapeles(); // lo mismo en iPhone: enlace /r/N que copió r.html (una sola vez)
  avisoPendienteInicio(); // p. ej. «legajo recuperado» después de iniciar sesión
  if (demoActivo()) ejecutarDemo({ pantallaMapa, entrarANivel, abrirGuardar });
}

arrancar();
