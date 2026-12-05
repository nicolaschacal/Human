// Ganchos de demo para la página de revisión de diseño (solo web). Se activan con #demo-cal, #demo-intro o #demo-win.
// No hacen nada en la app de Capacitor ni sin ese hash.
import { cambiarAjuste } from './ajustes.js';

const CLAVE_PROGRESO = 'human.progreso.v1';

export function demoActivo() {
  try { return !window.Capacitor && /^#demo-/.test(location.hash); } catch (e) { return false; }
}

// Meses 1 a 5 hechos y mes 6 hasta el día 24, todo con 3 sellos; tutorial y memos vistos; sin sonido.
export function sembrarDemo(datos) {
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
