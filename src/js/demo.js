// Ganchos de demo para la página de revisión de diseño (solo web). Se activan con #demo-cal, #demo-intro o #demo-win.
// No hacen nada en la app de Capacitor ni sin ese hash.
import { cambiarAjuste } from './ajustes.js';

const CLAVE_PROGRESO = 'human.progreso.v1';

export function demoActivo() {
  try { return !window.Capacitor && /^#demo-/.test(location.hash); } catch (e) { return false; }
}

// #demo-oficina: jugador real recién llegado a una oficina de 4 (datos de ejemplo, sin servidor). Mes 1 hasta el
// día 6, vino ayer y anteayer (hoy todavía no fichó), un café pendiente de LeopC. Con sonido.
const CLAVE_OFICINA = 'human.oficina.v1';
function claveDe(diasAtras) { const f = new Date(); f.setDate(f.getDate() - diasAtras); return f.getFullYear() + '-' + String(f.getMonth() + 1).padStart(2, '0') + '-' + String(f.getDate()).padStart(2, '0'); }
function sembrarOficina(datos) {
  const estrellas = {};
  const m1 = (datos.niveles.mundos || [])[0];
  if (m1) m1.niveles.forEach(nv => { if (nv.n <= 6) estrellas[nv.id] = nv.n % 3 ? 3 : 2; });
  try {
    if (localStorage.getItem('human.demoOficina.v6')) return; // sembrado una vez: lo que juegues queda
    localStorage.setItem('human.demoOficina.v6', '1');
    localStorage.setItem(CLAVE_PROGRESO, JSON.stringify({ estrellas, tutorialVisto: true, inicioVisto: true, memosVistos: m1 ? [String(m1.id)] : [], kpi: 1320, sonido: true, dias: [claveDe(2), claveDe(1)], mejorRacha: 2 }));
    localStorage.removeItem('human.partida.v1');
    const semana = d => [6, 5, 4, 3, 2, 1, 0].map(k => d.includes(k));
    const miembros = [
      { id: 101, legajo: 4112, puesto: 'reuniones', nombre: 'LeopC', avatar: 'impresora', marco: 'junior', puntos: 8348, propio: true,
        ficha: { sinFaltar: 12, semana: semana([6, 5, 4, 3, 2, 1, 0]), dias: 41, sellos: 318, agendas: 96, division: 'junior', kpi: 41200, desde: claveDe(48), hoy: true,
          logros: ['primer-fichaje', 'cero-errores', 'semana-completa', 'racha-7', 'sellos-100', 'madrugador', 'ascenso'] } },
      { id: 'yo', esVos: true, nombre: '', avatar: 'maia', marco: 'ninguno', puntos: 1320 },
      { id: 102, legajo: 5930, nombre: 'Paula', avatar: 'cafetera', marco: 'ninguno', puntos: 905, propio: true,
        ficha: { sinFaltar: 0, semana: semana([6, 5, 3, 1]), dias: 17, sellos: 121, agendas: 44, division: 'pasante', kpi: 9800, desde: claveDe(23), hoy: false,
          logros: ['primer-fichaje', 'semana-completa'] } },
      { id: 103, legajo: 6021, nombre: 'DonPuntual', avatar: 'reloj', marco: 'ninguno', puntos: 640, propio: true,
        ficha: { sinFaltar: 5, semana: semana([4, 3, 2, 1, 0]), dias: 9, sellos: 70, agendas: 25, division: 'pasante', kpi: 5300, desde: claveDe(11), hoy: true,
          logros: ['primer-fichaje'] } }
    ];
    const total = miembros.reduce((a, m) => a + m.puntos, 0);
    const oficina = { id: 900, nivel: 0, miembros, total, meta: 12000, activos: 4, cierre: Date.now() + 4 * 864e5, resultado: null, gerente: 'yo', completa: 3, corto: { nombre: 'Paula', fecha: claveDe(4) },
      cafes: [{ id: 'c6', de: 101, nombre: 'LeopC', avatar: 'impresora', marco: 'junior' }] };
    localStorage.setItem(CLAVE_OFICINA, JSON.stringify({ datos: { codigo: '003186', oficina }, vistos: miembros.map(m => m.id) }));
  } catch (e) { /* nada */ }
}

// Meses 1 a 5 hechos y mes 6 hasta el día 24, todo con 3 sellos; tutorial y memos vistos; sin sonido.
export function sembrarDemo(datos) {
  if (location.hash === '#demo-oficina') { sembrarOficina(datos); return; }
  const estrellas = {};
  (datos.niveles.mundos || []).forEach((m, mi) => {
    m.niveles.forEach(nv => { if (mi < 5 || (mi === 5 && nv.n <= 24)) estrellas[nv.id] = 3; });
  });
  const memosVistos = (datos.niveles.mundos || []).map(m => String(m.id));
  try {
    localStorage.setItem(CLAVE_PROGRESO, JSON.stringify({ estrellas, tutorialVisto: true, inicioVisto: true, memosVistos, kpi: 0, sonido: false, dias: [], mejorRacha: 0 }));
    localStorage.removeItem('human.partida.v1');
  } catch (e) { /* nada */ }
  ['sonidos', 'musica', 'vibracion', 'avisos'].forEach(k => cambiarAjuste(k, false));
}

export function ejecutarDemo({ pantallaMapa, entrarANivel }) {
  const modo = location.hash.slice(6);
  const MES6 = 5, DIA28 = 27;
  if (modo === 'cal') pantallaMapa(MES6);
  // Espera a que salga la bienvenida para que la animación se vea completa
  const listo = () => { document.documentElement.dataset.demo = modo; };
  const tras = fn => {
    const esperar = () => { if (document.querySelector('.bienvenida')) setTimeout(esperar, 60); else fn(); };
    setTimeout(esperar, 60);
  };
  tras(() => {
    if (modo === 'intro') entrarANivel(MES6, DIA28);
    else if (modo === 'win') {
      entrarANivel(MES6, DIA28);
      setTimeout(() => {
        const ok = document.querySelector('.capa-modal .ok');
        if (ok) ok.click();
        setTimeout(() => { if (window.__human) window.__human.ganar(); listo(); }, 350);
      }, 600);
      return;
    }
    listo();
  });
}
