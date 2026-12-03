// Datos de ejemplo con la misma forma que data/niveles.json y data/frases.json.
// Solo se usan si los archivos reales no están (ver js/datos.js).

const NOMBRE_ACT = { T: 'Trabajo', R: 'Reunión', P: 'Pausa' };

function pasosEjemplo(sol, dadas) {
  const n = sol.length;
  const fijas = new Set(dadas.map(([r, c]) => r + ',' + c));
  const pasos = [];
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (fijas.has(r + ',' + c)) continue;
      const v = sol[r][c];
      pasos.push({
        r, c, v,
        porque: 'Ejemplo: acá va ' + NOMBRE_ACT[v] + '. Mirá las vecinas y el cupo de la fila y la columna.'
      });
    }
  }
  return pasos;
}

const SOL_A = ['TRTPR', 'PTPTP', 'TRTPT', 'PTRTR', 'TPTPT'];
const SOL_B = SOL_A.map((_, i) => SOL_A.map(f => f[i]).join(''));
const DADAS_A = [[0, 2, 'T'], [2, 2, 'T']];
const DADAS_B = [[2, 0, 'T'], [2, 2, 'T']];

export const nivelesEjemplo = {
  version: 1,
  mundos: [{
    id: 1, nombre: 'Inducción', tamano: 5,
    dias: ['Lun', 'Mar', 'Mié', 'Jue', 'Vie'], horas: ['9', '10', '11', '12', '13'],
    niveles: [
      { id: '1-1', n: 1, dificultad: 'facil', dadas: DADAS_A, solucion: SOL_A,
        cupoFilas: [2, 0, 1, 2, 0], cupoCols: [0, 2, 1, 0, 2], pasos: pasosEjemplo(SOL_A, DADAS_A) },
      { id: '1-2', n: 2, dificultad: 'medio', dadas: DADAS_B, solucion: SOL_B,
        cupoFilas: [0, 2, 1, 0, 2], cupoCols: [2, 0, 1, 2, 0], pasos: pasosEjemplo(SOL_B, DADAS_B) }
    ]
  }]
};

export const frasesEjemplo = {
  ia: { nombre: 'MAIA', sigla: 'Módulo Automatizado de Inteligencia Administrativa' },
  tutorial: [
    { titulo: 'La hora de después no repite la de antes', texto: 'Leé cada día de izquierda a derecha: la hora que viene después nunca repite la actividad de la hora de antes.' },
    { titulo: 'El día siguiente tampoco', texto: 'Leé cada hora de arriba hacia abajo: el día siguiente no repite lo del día anterior.' },
    { titulo: 'Respetá el cupo de Reuniones', texto: 'El número de cada día y de cada hora dice cuántas Reuniones lleva. Se pone verde cuando lo cumplís.' }
  ],
  memoMundo: {
    '1': 'Bienvenido a la Inducción. Tu agenda es de lunes a viernes. Es solo un ensayo, aunque ya estés en tu legajo.',
    '2': 'Los sábados ahora son desarrollo personal. Tu desarrollo personal será trabajar.',
    '3': 'Abolimos el fin de semana. De nada.'
  },
  inicioNivel: ['Tu agenda de hoy está lista. Completala con alegría obligatoria.'],
  error: ['No es un error, es una oportunidad de mejora. Igual queda en tu legajo.', 'Detectamos un error. También detectamos que suspiraste.'],
  victoria: {
    '3': ['Agenda perfecta. Te felicitamos con otra agenda.'],
    '2': ['Bien. Casi perfecto, que es una forma amable de decir imperfecto.'],
    '1': ['Aprobado. Raspando, pero el algoritmo no distingue raspones.']
  },
  despido: ['Fue una decisión difícil para el algoritmo. Tardó 0,003 segundos.'],
  reincorporacion: ['Bienvenido de vuelta. Nadie notó que te fuiste.'],
  pista: ['Te asignamos un video de capacitación.'],
  pausaPublicitaria: ['Pausa publicitaria obligatoria. Es tu descanso, pero con marca.'],
  racha: ['Tres agendas seguidas. Ya no sos un colaborador, sos un hábito.'],
  sinPistas: ['Sin video de capacitación. Tu autonomía fue registrada.']
};
