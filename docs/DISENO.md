# HUMAN — Documento de diseño (fuente de verdad)

Juego de puzzles para celular. Fuente de verdad para todo el equipo: si algo no está acá, preguntar antes de inventar.

## 1. Universo

Una empresa donde **la IA es el Departamento de Recursos Humanos**. Se llama **ALMA** (*Algoritmo de Liderazgo y Manejo de Activos*). ALMA no trabaja: arma las jornadas laborales de los humanos con políticas absurdas, y el jugador es el humano que completa las agendas a mano para cumplirlas.

- Tono: **distopía absurda, simpática y divertida**. El contraste es la clave: la explotación laboral dicha con lenguaje de bienestar corporativo, con una estética alegre, colorida y caricaturesca.
- ALMA habla como un memo de RRHH: cálida en la forma, terrible en el fondo. Ejemplos del tono aprobado por el cliente:
  - "Abolimos el fin de semana. De nada."
  - "No es un error, es una oportunidad de mejora. Igual queda en tu legajo."
  - "Fue una decisión difícil para el algoritmo. Tardó 0,003 segundos."
  - "Tres Reuniones el lunes y ninguna pegada a otra. Te felicitamos con una Reunión."
  - "Exceder el cupo constituye entusiasmo no autorizado."
  - "Detectamos un error. También detectamos que suspiraste."
- Español rioplatense (voseo). Nunca nombrar empresas o personas reales.

## 2. Reglas del puzzle (no cambian nunca)

El tablero es la **agenda** de un empleado: **filas = días** (de arriba hacia abajo), **columnas = horas** (de izquierda a derecha). Cada casilla tiene una de tres actividades:

| Código | Actividad | Rol visual |
|---|---|---|
| `T` | Trabajo | verde azulado |
| `R` | Reunión | lila |
| `P` | Pausa | durazno |

**Regla 1 — Política Anti-Monotonía: nunca dos iguales seguidas.**
- Leyendo un día de izquierda a derecha, la hora que viene **después** no puede repetir la actividad de la hora de **antes**.
- Leyendo una hora de arriba hacia abajo, el **día siguiente** no puede repetir lo del día **anterior**.
- (Es simétrico: dos casillas vecinas de costado o arriba/abajo nunca son iguales. Diagonales no cuentan.)
- El cliente pidió que quede MUY claro el sentido de lectura (→ y ↓) con el lenguaje "antes / después".

**Regla 2 — Cupo de Reuniones.** El número al costado de cada día y arriba de cada hora indica cuántas Reuniones tiene esa fila/columna. Se pone verde cuando se completa.

Cada nivel tiene **una sola solución** y se resuelve **sin adivinar**, con tres tipos de razonamiento:
- *Trivial (vecinas)*: si una casilla tiene al lado dos actividades distintas, va la tercera.
- *Cupo*: si un día ya completó su cupo, no lleva más Reuniones; si le faltan N y quedan exactamente N lugares posibles, van ahí.
- *Cadena*: suponer un valor y ver que, con las reglas anteriores, en a lo sumo 2 rondas se llega a un absurdo (una casilla sin opción, un cupo que se pasa o no llega, dos iguales pegadas). Ej.: "Si acá fuera Reunión, la de abajo tendría que ser Pausa y el martes se pasaría de su cupo. Trabajo no, porque tiene Trabajo al lado. Queda Pausa."

Dificultad (dic 2026): el generador arma las dadas evitando casillas "sandwich" (vacías entre dos colores distintos al arrancar), minimiza dadas y mide cada nivel por sus pasos (trivial / cupo / cadena). `verificar-niveles.mjs` imprime esas estadísticas por mundo y la curva por nivel.

## 3. Mecánica de juego

- **Tocar** una casilla vacía cicla: vacía → Trabajo → Reunión → Pausa → vacía.
- **Titileo de confirmación**: al dejar una actividad, el borde de la casilla titila (lento → rápido) durante **2,6 s**. Mientras titila se puede cambiar sin penalidad (cambiar reinicia el conteo). Al terminar, la casilla se **cierra**:
  - si es correcta: queda fija (brillo verde breve);
  - si es incorrecta: se pone roja, tiembla, se vacía y el jugador recibe un **llamado de atención**.
- **Legajo persistente (v2):** los 3 llamados de atención NO se reinician entre agendas; se arrastran. Formas de recuperarlos: ver el video "Programa de Reeducación Laboral" (anuncio simulado, devuelve las 3) o la prescripción: se recupera 1 cada 30 minutos (mostrar cuenta regresiva). Con el legajo lleno no se puede empezar una agenda.
- **3 llamados de atención** como máximo. Al tercero: **despido**. Opciones: "Reincorporarme" (ver video = anuncio simulado, devuelve 1 oportunidad) o reiniciar.
- **Pista** = "Ver video de capacitación" (anuncio simulado). Coloca la siguiente casilla deducible y muestra el porqué (texto del nivel).
- **Estrellas** (sellos de aprobación): 0 errores = 3, 1 error = 2, 2 errores = 1. Usar pista no quita estrellas en el prototipo.
- Los anuncios son simulados: una pantalla "Pausa publicitaria obligatoria" de ~3 s con un botón para continuar. Dentro de la ficción.

## 4. Progresión del prototipo

**Tamaño por nivel, no por mundo (v4, dic 2026).** Como en Meowdoku, cada agenda trae su propio tamaño; cada piso define un **rango** que se va abriendo:

| Piso | Nombre | Rango | Semana del mapa | Niveles |
|---|---|---|---|---|
| 1 | Inducción | 5×5 a 6×6 | L–V (5) | 30 |
| 2 | Sábados de desarrollo personal | 5×5 a 7×7 | L–S (6) | 30 |
| 3 | Abolimos el fin de semana | 5×5 a 7×7 | L–D (7) | 30 |
| 4 | Sprint continuo | 6×6 a 8×8 | L–D (7) | 30 |
| 5 | Jornada completa | 6×6 a 9×9 | L–D (7) | 30 |

- Un tablero N×N tiene N días desde el lunes (más de 7: "…Dom, Lun, Mar") y N horas desde las 9.
- **Mapa calendario**: cada piso es un calendario, una agenda por día y una semana por fila (el largo de la semana es tema del piso, no depende del tablero). Cada casilla sin hacer muestra el tamaño de su tablero ("6×6") para anticipar las grandes; las hechas muestran sus sellos.
- **Serrucho por semana**: el lunes es un respiro, sube hasta el último día de la fila, y el valle y el pico de cada semana quedan un poco más arriba que los de la anterior. El tamaño es parte del serrucho (los primeros días tienden a tableros chicos, el último al más grande del rango) pero con azar sembrado: a veces un tablero grande temprano (**sorpresa**, con deducción más suave), a veces uno chico tarde (**respiro**), y una vez por piso un **jefe** un tamaño por encima del rango al cierre del "mes" (último día de la 4ª semana). Tope actual: 9×9 (`TAM_MAX`).
- Tamaño mínimo: 5×5 (no hay 4×4). Piso 1: el nivel 1 es un 5×5 tutorial sin cupo y el 2 un 5×5 que ya usa cupo.
- **Escala**: `planNivel(piso, posición)` y `generarNivel(piso, posición, intento)` son funciones puras (semilla FNV de "piso-nivel"); agregar pisos es agregar filas a la tabla `MUNDOS` del generador (los pisos sin fila usan `configMundo()` por defecto). `node tools/generar-niveles.mjs 7` genera 7 pisos. Los ids "m-n" se conservan, así que el progreso guardado sigue valiendo.

## 5. Onboarding (como Meowdoku)

Tres tarjetas de reglas siempre visibles arriba del tablero (ver `referencias/meowdoku-nivel.jpg`), cada una con un mini dibujo:
1. **"La hora de después no repite a la de antes"** — mini fila de 3 casillas con una flecha →, mostrando un par inválido (✗) y uno válido.
2. **"El día siguiente tampoco"** — mini columna con flecha ↓.
3. **"Respetá el cupo de Reuniones"** — mini fila con el número 2 y dos Reuniones no pegadas.

Primer arranque: tutorial de 3 pasos con esas mismas tarjetas, presentado por ALMA. Nivel 1 de muy fácil arranque.

## 6. Identidad visual (MUY importante)

Referencia de estilo: `referencias/estilo-ilustracion.jpg`. Fábrica alegre, robots tiernos con ojos grandes, cintas transportadoras.

- **Paleta**: cielo celeste pastel (#CFE8EF aprox.), nubes crema, robots amarillo manteca (#F5D35C), cintas naranja durazno (#EE8F57) con borde violeta (#6E5FA8), verde azulado (#4DAE97), coral suave (#EF7A6A), lila (#B9A8EE), tinta azul marino suave para contornos (#2F3A66).
- Ilustración: **contornos finos azul marino (~2px), formas redondeadas, ojos grandes, cachetes rosados**. Personajes en SVG inline.
- **PROHIBIDO** (el cliente lo identifica como "estilo Claude"): bordes gruesos negros con sombra dura desplazada, bloques de colores planos primarios (rojo/amarillo/azul puros), estética neo-brutalista. Las sombras deben ser suaves y difusas; los volúmenes con degradados sutiles y brillos.
- Tipografía redondeada y amigable (p. ej. Fredoka para títulos/números, Nunito para texto), con fallback.
- Personajes: **ALMA** (robot de RRHH: pantalla-cabeza amarilla, auricular de call center, antena con corazón, sonrisa amable inquietante; estados: feliz, decepcionada, sospechosa). **El humano** (blob celeste como el de la referencia, cara cansada pero simpática).
- Las casillas de actividad son fichas tiernas: Trabajo (laptop/maletín), Reunión (dos globos de diálogo), Pausa (taza humeante). Deben distinguirse por color y forma incluso a 40 px.

## 7. Contratos de datos

### `data/niveles.json`
```json
{
  "version": 2,
  "mundos": [{
    "id": 1, "nombre": "Inducción", "sub": "Lunes a viernes. Como corresponde.", "cols": 5,
    "tamRango": [5, 6], "tamMin": 5, "tamMax": 7,
    "niveles": [{
      "id": "1-1", "n": 1, "tamano": 5, "dias": ["Lun","Mar","Mié","Jue","Vie"], "horas": ["9","10","11","12","13"],
      "dificultad": "facil", "evento": "jefe | sorpresa | respiro (opcional)",
      "dadas": [[0,2,"T"], [3,1,"R"]],
      "solucion": ["TRPTR", "..."],
      "cupoFilas": [2,1,0,2,1], "cupoCols": [1,2,1,0,2],
      "pasos": [{"r":1,"c":2,"v":"P","porque":"El martes tiene cupo 0: no lleva Reuniones. Arriba y abajo hay Trabajo, y no se repite: queda Pausa."}]
    }]
  }]
}
```
`dificultad` ∈ `facil | medio | dificil` (terciles del piso, combinando tamaño y deducción). `tamRango` es el rango configurado (el que muestra el mapa); `tamMin/tamMax` incluyen al jefe. La UI acepta también datos viejos con `tamano/dias/horas` en el mundo. `pasos` cubre todas las casillas vacías en un orden resoluble por humanos; `porque` en rioplatense, explicando qué casillas se descartan y por qué.

### `data/frases.json`
```json
{
  "ia": {"nombre": "ALMA", "sigla": "Algoritmo de Liderazgo y Manejo de Activos"},
  "tutorial": [{"titulo": "...", "texto": "..."}],
  "memoMundo": {"1": "...", "2": "...", "3": "..."},
  "inicioNivel": ["..."],
  "error": ["..."],
  "victoria": {"3": ["..."], "2": ["..."], "1": ["..."]},
  "despido": ["..."],
  "reincorporacion": ["..."],
  "pista": ["..."],
  "pausaPublicitaria": ["..."],
  "racha": ["..."],
  "sinPistas": ["..."],
  "legajoLleno": ["..."], "reeducacion": ["..."], "prescripcion": ["..."]
}
```

## 8. Técnica

- Web mobile-first, **sin dependencias de runtime ni frameworks**: HTML + CSS + JS (módulos ES) en `src/`.
- `node tools/build.mjs` genera `dist/index.html` autocontenido (CSS, JS, datos y SVG inline; solo puede cargar Google Fonts).
- Progreso en `localStorage` (con try/catch).
- Debe verse perfecto a 390×844 (iPhone) y funcionar a 360 px de ancho.
