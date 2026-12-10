// Ganchos de demo para la página de revisión de diseño (solo web). Se activan con #demo-cal, #demo-intro, #demo-win,
// #demo-oficina o #demo-premios.
// No hacen nada en la app de Capacitor ni sin ese hash.
import { cambiarAjuste } from './ajustes.js';
import { humanoDeSemilla } from './humanos.js';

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
    if (localStorage.getItem('human.demoOficina.v9')) return; // sembrado una vez: lo que juegues queda
    localStorage.setItem('human.demoOficina.v9', '1');
    localStorage.setItem(CLAVE_PROGRESO, JSON.stringify({ estrellas, tutorialVisto: true, inicioVisto: true, memosVistos: m1 ? [String(m1.id)] : [], kpi: 1320, sonido: true, dias: [claveDe(2), claveDe(1)], mejorRacha: 2 }));
    localStorage.removeItem('human.partida.v1');
    const semana = d => [6, 5, 4, 3, 2, 1, 0].map(k => d.includes(k));
    const miembros = [
      { id: 101, legajo: 4112, puesto: 'reuniones', nombre: 'LeopC', avatar: humanoDeSemilla('LeopC'), marco: 'junior', puntos: 8348, propio: true,
        ficha: { sinFaltar: 12, semana: semana([6, 5, 4, 3, 2, 1, 0]), dias: 41, sellos: 318, agendas: 96, division: 'junior', kpi: 41200, desde: claveDe(48), hoy: true,
          logros: ['primer-fichaje', 'cero-errores', 'semana-completa', 'racha-7', 'sellos-100', 'madrugador', 'ascenso'] } },
      { id: 'yo', esVos: true, nombre: '', avatar: 'maia', marco: 'ninguno', puntos: 1320 },
      { id: 102, legajo: 5930, puesto: 'cafe', nombre: 'Paula', avatar: humanoDeSemilla('Paula'), marco: 'ninguno', puntos: 905, propio: true,
        ficha: { sinFaltar: 0, semana: semana([6, 5, 3, 1]), dias: 17, sellos: 121, agendas: 44, division: 'pasante', kpi: 9800, desde: claveDe(23), hoy: false,
          logros: ['primer-fichaje', 'semana-completa'] } },
      { id: 103, legajo: 6021, puesto: 'recepcion', nombre: 'DonPuntual', avatar: humanoDeSemilla('DonPuntual'), marco: 'ninguno', puntos: 640, propio: true,
        ficha: { sinFaltar: 5, semana: semana([4, 3, 2, 1, 0]), dias: 9, sellos: 70, agendas: 25, division: 'pasante', kpi: 5300, desde: claveDe(11), hoy: true,
          logros: ['primer-fichaje'] } }
    ];
    // 26 empleados más: oficina llena (30, el máximo)
    const NOMBRES = ['MartinaLaRapida', 'Bruno_88', 'Sole', 'KevinTurnoNoche', 'Cami.R', 'Nacho', 'LuliPM', 'Fede22', 'Agus', 'Vale.exe', 'Tomi', 'Romi_K', 'Juancho', 'Flor', 'Seba.dev', 'Mica', 'Rodri', 'Pau.L', 'Gonza', 'Euge', 'Leo', 'Caro', 'Maxi', 'Belu', 'Santi', 'Ine'];
    const AVS = ['archivo', 'bidon', 'maia-sospechosa', 'reloj', 'cafetera', 'impresora', 'maia-auricular', 'maia'];
    const PUESTOS = ['cafe', 'recepcion', 'pasante', null, 'fotocopias', null, 'pasante', 'reuniones', null, 'pasante'];
    const IDS = ['primer-fichaje', 'cero-errores', 'semana-completa', 'racha-7', 'sellos-100', 'madrugador'];
    NOMBRES.forEach((nombre, i) => {
      const sf = (i * 7) % 15, dias = 6 + (i * 5) % 40, agendas = Math.round(dias * 1.8);
      miembros.push({ id: 300 + i, legajo: 7100 + i * 13, nombre, avatar: humanoDeSemilla(nombre), marco: ['junior', 'ninguno', 'semi-senior', 'ninguno', 'senior', 'gerente', 'ninguno', 'director', 'ninguno', 'directorio'][i % 10], puntos: Math.max(20, 600 - i * 22), propio: true, puesto: PUESTOS[i % PUESTOS.length],
        ficha: { sinFaltar: sf, semana: semana([6, 5, 4, 3, 2, 1, 0].filter(k => k < sf || (i + k) % 3)), dias, sellos: Math.round(agendas * 2.5), agendas, kpi: agendas * 120, division: 'pasante', desde: claveDe(dias + 3), hoy: i % 3 !== 1,
          logros: IDS.slice(0, 1 + (i % IDS.length)) } });
    });
    miembros.sort((a, b) => b.puntos - a.puntos);
    const total = miembros.reduce((a, m) => a + m.puntos, 0);
    const oficina = { id: 900, nivel: 2, miembros, total, meta: 12000, activos: miembros.length, cierre: Date.now() + 4 * 864e5, resultado: null, gerente: 'yo', completa: 3, corto: { nombre: 'Paula', fecha: claveDe(4) },
      cafes: [{ id: 'c7', de: 101, nombre: 'LeopC', avatar: humanoDeSemilla('LeopC'), marco: 'junior' }],
      bonos: { lista: [{ nombre: 'Taza con logo', puntos: 2500, ok: true }, { nombre: 'Silla ergonómica (decorativa)', puntos: 5000, ok: true },
        { nombre: 'Foto en el muro', puntos: 8000, ok: true }, { nombre: 'Viernes de vestimenta casual', puntos: 11000, ok: false }, { nombre: 'Ascenso de piso', puntos: 14000, ok: false }] } };
    localStorage.setItem(CLAVE_OFICINA, JSON.stringify({ datos: { codigo: '003186', oficina }, vistos: miembros.map(m => m.id) }));
  } catch (e) { /* nada */ }
}

// Meses 1 a 5 hechos y mes 6 hasta el día 24, todo con 3 sellos; tutorial y memos vistos; sin sonido.
export function sembrarDemo(datos) {
  // #demo-inicio: jugador nuevo de verdad (la página borra lo guardado al abrirse): bienvenida, tutorial, primera agenda…
  if (location.hash === '#demo-inicio') return;
  if (location.hash === '#demo-oficina') { sembrarOficina(datos); return; }
  // #demo-premios: la misma oficina, recién sembrada cada vez, y gana la agenda del día 7 sola (victoria → liga → premios)
  if (location.hash === '#demo-premios') { try { localStorage.removeItem('human.demoOficina.v9'); } catch (e) { /* nada */ } sembrarOficina(datos); return; }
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

export function ejecutarDemo({ pantallaMapa, entrarANivel, abrirGuardar }) {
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
    if (modo === 'cuenta') { demoCuenta(abrirGuardar); listo(); return; }
    if (modo === 'intro') entrarANivel(MES6, DIA28);
    else if (modo === 'premios') {
      setTimeout(() => {
        document.querySelectorAll('.capa .ok').forEach(b => b.click()); // café / novedades
        setTimeout(() => {
          entrarANivel(0, 6);
          setTimeout(() => { const ok = document.querySelector('.capa-modal .ok, .capa .ok'); if (ok) ok.click(); setTimeout(() => { if (window.__human) window.__human.ganar(); listo(); }, 400); }, 700);
        }, 500);
      }, 900);
      return;
    } else if (modo === 'win') {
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

// #demo-cuenta: Guardar progreso con un selector arriba para ver "sin cuenta" y "con cuenta" (Google).
function demoCuenta(abrirGuardar) {
  const barra = document.createElement('div');
  barra.className = 'demo-barra';
  barra.innerHTML = '<button data-v="">Sin cuenta</button><button data-v="google">Con cuenta</button>';
  document.body.appendChild(barra);
  const mostrar = v => {
    window.__demoCuenta = v;
    barra.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === v));
    document.querySelectorAll('.capa').forEach(c => c.remove());
    setTimeout(abrirGuardar, 60);
  };
  barra.addEventListener('click', e => { const b = e.target.closest('button'); if (b) mostrar(b.dataset.v); });
  setTimeout(() => { document.querySelectorAll('.capa .ok').forEach(b => b.click()); mostrar(''); }, 700);
}

// Demo: la oficina sube de piso al cerrar la semana (solo local, para ver los cargos nuevos)
export function subirPisoDemo(nivel) {
  try {
    const d = JSON.parse(localStorage.getItem(CLAVE_OFICINA));
    if (d && d.datos && d.datos.oficina) { d.datos.oficina.nivel = nivel; localStorage.setItem(CLAVE_OFICINA, JSON.stringify(d)); }
  } catch (e) { /* nada */ }
}
