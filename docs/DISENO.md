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
  - si es incorrecta: se pone roja, tiembla, se vacía y el jugador recibe **una marca en su legajo**.
- **Legajo = marcas, no vidas (v3, dic 2026).** Los 3 puntos del legajo arrancan **vacíos (grises)**; cada error agrega una **marca roja**. Con **3 marcas**, afuera (suspensión: mismo flujo de "Legajo lleno"). Las marcas NO se reinician entre agendas; se arrastran. Formas de borrarlas: el video "Programa de Reeducación Laboral" (anuncio simulado, borra las 3) o la prescripción: se borra 1 cada 30 minutos (cuenta regresiva junto a los puntos). Con el legajo lleno no se puede empezar una agenda. (Internamente `legajo.js` sigue guardando `vidas` = 3 − marcas, para no romper el progreso guardado; `info()` devuelve `marcas`.)
- **−1 MARCA** (tercer botón del juego, junto a Reiniciar y Pista): video con recompensa que borra 1 marca del legajo. Deshabilitado si no hay marcas.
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
- **Mapa calendario**: cada piso es un calendario, una agenda por día y una semana por fila (el largo de la semana es tema del piso, no depende del tablero). Las casillas muestran solo el número de agenda (las hechas, sus sellos): **el tamaño del tablero es sorpresa** y tampoco se muestra el rango del piso.
- **Mapa horizontal (v5)**: cada piso es una página de ancho completo (tarjeta + calendario + línea de MAIA) y se pasa de piso deslizando de costado (scroll-snap). Indicador de puntos y flechas bajo el encabezado; abre en el piso de la agenda actual. **Carrusel infinito**: después del último piso sigue el primero (y antes del primero, el último): hay un clon de cada extremo y, al asentarse el scroll en un clon, se salta sin animación a la página real. Solo se pinta la página visible y sus vecinas, así que sumar pisos no encarece el mapa (con más de 12 pisos los puntos pasan a "PISO n / N"). Encabezado (v6): engranaje de Ajustes a la izquierda y legajo con sus marcas a la derecha (racha y sellos ya no van arriba: están en las pestañas Asistencia y Legajo). Ver §10.
- **Serrucho por semana**: el lunes es un respiro, sube hasta el último día de la fila, y el valle y el pico de cada semana quedan un poco más arriba que los de la anterior. El tamaño es parte del serrucho (los primeros días tienden a tableros chicos, el último al más grande del rango) pero con azar sembrado: a veces un tablero grande temprano (**sorpresa**, con deducción más suave), a veces uno chico tarde (**respiro**), y una vez por piso la **Evaluación de desempeño** (`evento: "evaluacion"`, día 28, domingo): 7×7 en los meses 1–3, 8×8 en 4–5 y 9×9 en 6–12. El 9×9 solo existe ahí; fuera del evento el tope es 8×8, y en los meses avanzados (6–12) los tableros son 6×6–7×7 con como mucho dos 8×8 por semana. La evaluación vale ×2 puntos de liga (el servidor lo deriva del nivel). Para cambiar el plan sin tocar el resto: `node tools/generar-niveles.mjs --replan`.
- Tamaño mínimo: 5×5 (no hay 4×4). Piso 1: el nivel 1 es un 5×5 tutorial sin cupo y el 2 un 5×5 que ya usa cupo.
- **Escala**: `planNivel(piso, posición)` y `generarNivel(piso, posición, intento)` son funciones puras (semilla FNV de "piso-nivel"); agregar pisos es agregar filas a la tabla `MUNDOS` del generador (los pisos sin fila usan `configMundo()` por defecto). `node tools/generar-niveles.mjs 7` genera 7 pisos. Los ids "m-n" se conservan, así que el progreso guardado sigue valiendo.

## 5. Onboarding (como Meowdoku)

Tres tarjetas de reglas siempre visibles arriba del tablero (ver `referencias/meowdoku-nivel.jpg`), cada una con un mini dibujo:
1. **"La hora de después no repite a la de antes"** — mini fila de 3 casillas con una flecha →, mostrando un par inválido (✗) y uno válido.
2. **"El día siguiente tampoco"** — mini columna con flecha ↓.
3. **"Respetá el cupo de Reuniones"** — mini fila con el número 2 y dos Reuniones no pegadas.

Primer arranque: tutorial de 3 pasos con esas mismas tarjetas, presentado por ALMA. Nivel 1 de muy fácil arranque.

**Flujo de arranque (v3, dic 2026):** la bienvenida amarilla (MAIA + puntos de carga) sale siempre. La **pantalla de título** (HUMAIA Inc. · "Un puzzle de agendas. Tu jefa es una IA." con EMPEZAR / YA TENGO LEGAJO) aparece **solo la primera vez**, como puerta al onboarding. En los arranques siguientes: bienvenida → **directo al mapa** (pestaña Agendas), y las casillas del calendario entran escalonadas al irse la bienvenida. Bandera persistente: `inicioVisto` en `human.progreso.v1` (también cuenta como visto quien ya hizo el tutorial). Las reglas se pueden volver a ver desde Ajustes → Cómo se juega. Depuración: `?inicio` fuerza la pantalla de título, `?marcas=0..3` fija las marcas del legajo.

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
      "dificultad": "facil", "evento": "evaluacion | sorpresa | respiro (opcional)",
      "dadas": [[0,2,"T"], [3,1,"R"]],
      "solucion": ["TRPTR", "..."],
      "cupoFilas": [2,1,0,2,1], "cupoCols": [1,2,1,0,2],
      "pasos": [{"r":1,"c":2,"v":"P","porque":"El martes tiene cupo 0: no lleva Reuniones. Arriba y abajo hay Trabajo, y no se repite: queda Pausa."}]
    }]
  }]
}
```
`dificultad` ∈ `facil | medio | dificil` (terciles del piso, combinando tamaño y deducción). `tamRango` es el rango configurado (el que muestra el mapa); `tamMin/tamMax` incluyen a la evaluación. La UI acepta también datos viejos con `tamano/dias/horas` en el mundo. `pasos` cubre todas las casillas vacías en un orden resoluble por humanos; `porque` en rioplatense, explicando qué casillas se descartan y por qué.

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

## 9. Tabla de productividad (liga semanal)

Liga semanal al estilo Duolingo, dentro de la ficción. **Una sola liga por jugador**, sin importar en qué piso juegue (no hay tablas por piso).

- **Tabla de productividad** de **30 compañeros**. Los puntos son **puntos de productividad** (KPI). Período: una **semana laboral** (lunes 00:00 → lunes 00:00 local). Encabezado: escalera de divisiones (insignias 1–7) y "Liga Junior · Cierre de semana en 2 d 3 h".
- **Divisiones** (de abajo hacia arriba): Pasante → Junior → Semi Senior → Senior → Gerente → Director → Directorio. Todos empiezan en Pasante.
- Zonas: **5 primeros** = "Candidatos a ascenso" (verde) → la semana siguiente suben una división; **5 últimos** = "Zona de reestructuración" (rojo) → bajan una. Pasante no tiene zona de reestructuración y Directorio no tiene zona de ascenso. Quien no sumó puntos en la semana no se evalúa (ni sube ni baja). La fila del jugador va en amarillo MAIA con el mismo halo que la agenda actual del mapa (pseudo-elemento que anima solo `transform` y `opacity`, 2 s ease-in-out; estático con movimiento reducido).
- **Cierre de semana**: al abrir la tabla después del cambio de semana, un aviso único de MAIA con la insignia nueva ("Te ascendieron a Junior. Mismo sueldo.", "Reestructuración: volvés a Pasante…", "Seguís en Senior…"). Frases en `frases.json → ranking.resultado.{ascenso,descenso,permanece}` con `{div}`.
- **Puntos por agenda** (`calcularPuntos` en `src/js/ranking.js`, pura): base por tamaño (5×5 100, 6×6 150, 7×7 220, 8×8 300, 9×9 400) + 10 % de la base por sello + hasta 50 % por tiempo (completo si se termina en ≤ 3 s por casilla, baja a 0 en el doble) − 10 % por error − 20 % por pista. Mínimo: 10 % de la base.
- **Victoria** (estilo "lección completa" de Duolingo; v3 vuelve al diseño anterior, preferido por el cliente): MAIA (cabeza con auricular + cuerpito) con destellos, "¡Agenda aprobada!", la línea de MAIA debajo, la **fila de 3 sellos** (ganados en amarillo, faltantes en gris), **tres tarjetas** con ícono: PRODUCTIVIDAD (rayo, puntos, amarillo), PRECISIÓN (diana, % de casillas resueltas a mano sin error, verde) y TIEMPO (reloj, m:ss, violeta), y una **nota** corta debajo ("Sin errores. Sospechoso." / "1 error. Quedó en tu legajo." / "N errores. Quedaron en tu legajo."). Un solo botón: **FICHAR** (nunca "reportar").
- **Flujo**: victoria → FICHAR → (Asistencia si es la primera agenda del día: el número sube con estallido) → tabla: aparece con el jugador en su puesto anterior, salta "+N", cuenta los puntos y la fila se levanta y sube a su puesto nuevo (FLIP con Web Animations) y MAIA comenta en un aviso → **SIGUIENTE** (entra directo a la próxima pendiente) o **VOLVER AL MAPA** (botón fantasma). La pestaña **Liga** muestra la misma tabla sin animación. Encabezado: "LIGA JUNIOR · GRUPO n", título y "Cierre de semana en … · 30 compañeros" (grupo real del servidor, §14).

### Servicio (`src/js/ranking.js`)

La UI solo llama a estas funciones; desde dic 2026 las implementa el **servidor real** (§14). `ranking.js` es **compartido**: el servidor importa sus funciones puras (`calcularPuntos`, `semanaDe`, `botsDe`, `ordenarTabla`, `zonasDe`, `DIVISIONES`), así la fórmula, la semana y los bots son idénticos en los dos lados.

```
obtenerLiga()                    → Liga
registrarPuntos(nivelId, puntos) → { antes: {puesto, puntos}, despues: {puesto, puntos}, liga: Liga }
marcarResultadoVisto()           → void

Liga = { semana: { id: "2026-W49", cierre: <ms epoch> },
         division: { id: "junior", nombre: "Junior", nivel: 1, total: 7 },
         grupo: { numero }, inscripto,                          // inscripto = ya sumó esta semana
         zonas: { ascenso: 5, reestructuracion: 5 },          // 0 en los extremos
         jugadores: [{ id, nombre, iniciales, color, avatar, marco, puntos, esVos, bot }],   // ordenados, 1° primero
         resultadoAnterior: null | { semana, puesto, tipo: "ascenso"|"descenso"|"permanece", de, a } }
```

- `registrarPuntos` manda al servidor el **desglose** de la partida (el último `calcularPuntos()` que hizo la UI), no el total.
- **Puntos de la semana = suma del mejor puntaje de cada agenda**: repetir una agenda solo suma si mejora (el "+N" de la tabla muestra lo ganado en la partida; el contador sube solo lo que mejoró).
- **Sin red**: muestra la última tabla guardada (`human.liga.v3`), encola la partida (máx. 50, solo de la semana en curso) y la reenvía antes del próximo pedido. Si nunca hubo conexión arma una tabla local con los mismos bots.
- **Identidad**: al arrancar (y antes de cada pedido) registra al jugador con `POST /jugador` y, si cambiaron nombre/foto/marco del Legajo, los manda (compara con lo último sincronizado).
- Base de la API: `/api/v1` en la web (mismo origen); `https://human-ecru.vercel.app/api/v1` dentro de Capacitor (`window.Capacitor`).

## 10. Navegación (v6, dic 2026)

Diseño aprobado tal cual (canvas "Navegación simple"): **arriba, ajustes y legajo; abajo, cuatro pestañas. Nada más.**

- **Encabezado del mapa**: engranaje (abre la hoja de Ajustes) a la izquierda; legajo con los 3 puntos (grises; cada marca, roja) a la derecha.
- **Barra inferior fija** (`.barra-nav`): **Agendas** (el mapa, por defecto) · **Liga** (insignia amarilla con tu puesto, p. ej. "15°") · **Asistencia** (racha; insignia verde con los días) · **Legajo** (credencial de empleado, datos y logros; ver §13). Pestaña activa: píldora niebla que se desliza y texto tinta; el ícono rebota. Respeta `env(safe-area-inset-bottom)`.
- Se ve en mapa, liga, asistencia y legajo; se oculta (se desliza hacia abajo) en inicio, onboarding, juego, victoria, asistencia tras la victoria y la tabla animada.
- **Mapa = versión A**: carrusel horizontal infinito, tarjeta del piso, calendario y la línea de MAIA debajo, todo encima de la barra.
- **Ajustes** (hoja inferior con asa; cierra tocando el fondo o deslizando hacia abajo): MAIA + "Ajustes" + "Cambiá lo que quieras. Nosotros también."; interruptores **Música / Sonidos / Vibración** (`localStorage` `human.ajustes.v1`; música apagada por defecto); fila **Guardar progreso** (insignia roja "Sin guardar" mientras no haya cuenta vinculada; abre la hoja de §13), filas Idioma (Español, fijo por ahora), Cómo se juega (abre las reglas), Soporte (`mailto:support@chaccal.com`); enlaces Privacidad y Términos (`https://humaia.chaccal.com/privacidad.html`, `.../terminos.html`, pestaña nueva); "HUMAIA Inc. · versión 0.9".
- **Textos**: la victoria cierra con **FICHAR**; la tabla con **SIGUIENTE** y debajo **VOLVER AL MAPA**.

## 11. Movimiento ("juice")

Regla: todo anima solo `transform` y `opacity` (GPU, 60 fps), con resortes cortos (`--resorte: cubic-bezier(.3,1.6,.5,1)`), y todo respeta `prefers-reduced-motion` (CSS global + chequeo en JS para las Web Animations).

- **Botones**: al apretar bajan y el labio inferior se achica; al soltar vuelven con resorte. El botón principal late suave cuando ya se puede seguir (victoria).
- **Pantallas**: fundido/deslizamiento entre pantallas; entre pestañas se desliza hacia el lado de la pestaña elegida (`montar(html, clase, { pestana })`).
- **Tablero**: ficha puesta con pop y rebote; día u hora completos → brillo que cruza la fila/columna desde la casilla fijada; error → temblor rojo; pista → halo amarillo; tablero completo → ola diagonal (salto + brillo) antes de la victoria. Cupo que se completa → pop.
- **Victoria**: MAIA entra de un salto (estira, se aplasta, rebota) con destellos; los sellos caen uno por uno (golpe de estampa) con un "ding" cada uno, cada vez más agudo (los faltantes, pop gris y golpe sordo); después las tres tarjetas entran escalonadas y sus números cuentan con tic; la nota aparece al final; confeti detrás de todo; FICHAR late al terminar los contadores.
- **Tabla (tras ganar, ~2–3 s, tocar = saltar al final)**: la lista aparece con tu fila un poco abajo del centro; tu fila se levanta (escala + sombra), salta "+N" y los puntos giran como un cuentakilómetros (dígitos en tiras, con tic); después sube con resorte (FLIP + `resorteKF`, la cámara acompaña con scroll) pasando a los superados, que se quedan quietos hasta que los pasás y entonces bajan un lugar, se agachan, destellan y suman una nota (`paso`, pentatónica que sube); tu puesto gira al número nuevo y remata con pop, el avatar rebota. Encabezado: "¡Subiste 3 puestos!" + frase de MAIA (`.rk-reaccion`, espacio reservado). Zona de ascenso: el divisor brilla, ráfaga de confeti y `ascenso`. Sin cambio: se asienta con rebote.
- **Logros**: tarjeta que cae con resorte, la insignia entra volando con rebote, brillo que cruza y chispas (~1,1 s). Varios: se encadenan cada ~0,6 s y la anterior se va hacia atrás. Tocar la tarjeta la adelanta. En la victoria entran en cuanto caen los sellos.
- **Victoria**: FICHAR aparece a los ~1,15 s (nunca espera más); tocar en cualquier lado adelanta sellos, tarjetas y números.
- **Tokens**: `--dur-1/2/3` (180/240/320 ms), `--suave` (entrada), `--sale` (salida), `--resorte` y `--resorte-suave` (premios, hojas). Pantallas, hojas, avisos y barra usan los mismos.
- **Mapa**: casillas que aparecen escalonadas; halo de la agenda actual; al volver tras aprobar una agenda nueva, la casilla pasa de amarillo a verde con golpe de sello y caen los sellos; la siguiente salta. Al deslizar de piso, paralaje en la tarjeta y la línea de MAIA.
- **Asistencia**: tras la primera agenda del día, el número sube y la insignia de check estalla en chispas.
- **Marcas del legajo**: marca nueva → el punto se llena de rojo con un pop, el legajo tiembla y suena `marca`; marca borrada (video o prescripción) → el rojo se apaga a gris con un rebote y suena `borraMarca`.

## 12. Sonido y hápticos

- `src/js/sonido.js`: efectos diseñados con síntesis por capas **renderizada fuera de línea** (`node tools/audio/generar-audio.mjs [carpeta-wav]`, requiere ffmpeg solo para regenerar): marimba/kalimba/vibráfono modales, campanas FM con coro, transitorios de ruido filtrado, reverb por convolución con respuesta generada, nivel por categoría y techo de −4 dBFS. Todo en Do pentatónico (entra en Fa mayor, la tonalidad de la música). Salen como MP3 base64 en `src/js/audio-datos.js` (~135 KB). En la app: bus de efectos + música con atenuación bajo los premios → compresor suave → limitador. El `AudioContext` se crea/reanuda en el primer gesto (iOS) y se suspende en segundo plano. Respeta **Sonidos**.
- **Música**: loop lounge de oficina (bossa suave, 120 bpm, 16 compases, Fa mayor: Rhodes, bajo, shaker/escobilla/aro, vibráfono), 32 s, en `src/publico/musica.mp3` (~256 KB, se descarga solo al encender **Música**, apagada por defecto). Loop sin costura (render circular + `loopStart/loopEnd`), entra con fundido.
- Sonidos: `tap`, `boton`, `pestana`, `hojaAbre`/`hojaCierra`, `interruptor`, `colocar` (altura según actividad: Trabajo C5, Reunión E5, Pausa G5), `vaciar`, `fija`, `linea` (dos notas que suben), `error` (zumbido grave suave), `pista` (destellos), `nivel` (arpegio alegre), `tic` (contadores, limitado a uno cada 55 ms), `sube` (soplido + arpegio que sube), `ascenso` (fanfarria corta), `paso` (una nota por compañero superado), `logro` (campanita de 3 notas), `sello`, `selloDing` (un ding por sello de la victoria, sube de altura), `selloVacio`, `racha`, `marca`, `borraMarca`.
- `src/js/haptica.js`: `vibrar('tap'|'medio'|'exito'|'error'|'sello')`. Usa `window.Capacitor.Plugins.Haptics` si existe (impact / notification) y si no `navigator.vibrate` (tap 8 ms, éxito [12,40,12], error [30,30,30]). Respeta **Vibración**.

## 13. Legajo, credencial, logros y cuenta (v7, dic 2026)

Diseño aprobado tal cual (canvas "Legajo y ajustes").

### Pestaña Legajo
- Encabezado "RECURSOS HUMANOS · EXPEDIENTE / Tu legajo".
- **Credencial** con clip arriba: foto (avatar + marco), "LEGAJO N° 00xxxx" (número al azar generado una sola vez, `human.perfil.v1`), nombre + lápiz (abre *Editar credencial*), chip de liga ("Liga Junior", de `obtenerLiga()`), "Ingreso: <primer día con presente>" (o la fecha de creación del perfil) y un código de barras determinístico a partir del número.
- 2×2: sellos, agendas, mejor racha, productividad.
- **Logros · x de 12** + VER TODOS (hoja con los 12, descripción y barra de progreso). En la pestaña se ven 6: primero los ganados (color) y después los bloqueados más cercanos (gris, con "actual/meta").
- El registro de asistencia ya no está acá: vive en la pestaña Asistencia.

### Logros (`src/js/logros.js`)
Se calculan con el progreso guardado; `revisarLogros()` devuelve los recién desbloqueados (la primera vez solo toma la línea base, para no festejar lo ya ganado). Al desbloquear: toast "¡LOGRO DESBLOQUEADO!" arriba, con estallido de chispas, sonido `logro` y háptico de éxito (se revisa en la victoria, en la Liga y al abrir el Legajo).

| Logro | Condición |
|---|---|
| Primer fichaje | 1 agenda aprobada |
| Cero errores | 1 agenda con 3 sellos |
| Semana completa | una fila (semana) entera del calendario de un piso |
| Ascenso | llegar a Junior o más (división máxima, `perfil.divisionMax`) |
| Evaluación aprobada (id `jefe-vencido`) | aprobar una agenda `evento: "evaluacion"` |
| Empleado del mes | 30 días distintos con presente |
| Racha de 7 | mejor racha ≥ 7 |
| 100 sellos | 100 sellos |
| Piso completo | todas las agendas de un piso |
| Sin pistas | aprobar una agenda sin pista |
| Madrugador | aprobar una agenda antes de las 9 |
| Horas extra | aprobar una agenda a partir de las 22 |

Los tres últimos son hitos de partida que guarda `perfil.registrarPartida()` al aprobar.

### Editar credencial (hoja)
Vista previa + NOMBRE (máx. 16; vacío = "Empleado"), pestañas **Foto / Marco** (píldora deslizante), grilla 4×2 con anillo verde y check en la elegida, nota "Los marcos se desbloquean con cada ascenso de liga." y GUARDAR. **Fotos** (`src/js/avatares.js`, arte de cuerpo entero portado del canvas): MAIA, MAIA sospechosa, Don Puntual (reloj), Doña Pausa (cafetera), Lic. Sinergia (impresora), Don Bidón, Sra. Archivo, MAIA con auricular. **Marcos**: uno por división (Sin marco, Junior verde, Semi Senior violeta, Senior durazno, Gerente tinta, Director dorado, Directorio doble); los no alcanzados se ven grises con candado y, al tocarlos, tiemblan. La fila "Vos" de la Liga muestra la foto con su marco y el nombre (+ etiqueta VOS).

### Guardar progreso y eliminar cuenta (`src/js/cuenta.js`)
Hoja desde Ajustes: MAIA sospechosa, "Si cambiás de teléfono, tu legajo viene con vos. Todo. Absolutamente todo.", **Continuar con Apple** (negro) y **Continuar con Google** (blanco con la G). Hoy, en la web, responden "Disponible en la app" (stub: `API_BASE = null`). Abajo **Eliminar cuenta** (rojo) → confirmación → borra todas las claves `human.*` de `localStorage` y recarga: arranca como la primera vez (pantalla de título). Apple exige ofrecer la eliminación si hay inicio de sesión.

En la app (Capacitor) se enchufan `SignInWithApple` (`@capacitor-community/apple-sign-in`) y `GoogleAuth` (`@codetrix-studio/capacitor-google-auth`); `iniciarSesion(proveedor)` ya obtiene el `idToken` y llama al servidor.

**Endpoints previstos (REST):**
- `POST /api/v1/cuenta/vincular` `{ proveedor: "apple"|"google", idToken, progreso: { "human.progreso.v1": "...", ... } }` → `{ token, progreso }`. El servidor valida el token con Apple/Google, crea o recupera la cuenta, fusiona el progreso (por agenda, el mejor resultado; días de asistencia: unión; KPI y liga: los del servidor) y devuelve el fusionado más un token de sesión. El token anónimo de dispositivo de §9 pasa a apuntar a la cuenta.
- `GET /api/v1/cuenta/progreso` (Bearer) → progreso guardado (restaurar en un teléfono nuevo).
- `PUT /api/v1/cuenta/progreso` (Bearer) `{ progreso, version }` → `{ version }` (sincronización; conflicto 409 → el cliente pide y fusiona).
- `PUT /api/v1/cuenta/credencial` (Bearer) `{ nombre, avatar, marco }` → `204` (el nombre se modera; el marco se valida contra la división máxima).
- `DELETE /api/v1/cuenta` (Bearer) → `204`: borra cuenta, progreso, credencial y lo saca de la liga (grupos de la semana: queda como bot anónimo hasta el cierre). Revoca el token de Apple (`/auth/revoke`) cuando corresponda.

## 14. Servidor de la liga (dic 2026)

**Infra gratuita**: Vercel Hobby (Functions en `api/`, Node ESM, región `gru1` São Paulo) + Neon Postgres free (proyecto `humaia`, `aws-sa-east-1`). Variables en Vercel (production/preview/development): `DATABASE_URL`, `CRON_SECRET`. Esquema: `api/_lib/esquema.sql`. Código común: `api/_lib/comun.js`.

### Endpoints (`/api/v1`, JSON, CORS para `human-*.vercel.app`, `capacitor://localhost`, `https://localhost`, `http://localhost:*`)
| Método y ruta | Auth | Qué hace |
|---|---|---|
| `POST /jugador` `{ id, nombre, avatar, marco, legajo? }` | sin token → alta (201 `{ token, legajo, division }`); con Bearer → actualiza credencial (200) | `id` = uuid del dispositivo. Nombre limpio (máx. 16, vacío = "Empleado"); avatar validado; marco validado contra `division_max`. El legajo sugerido por el cliente se respeta si está libre; si no, se asigna desde 10000. Id ya usado sin token → 409 (el cliente genera otro). |
| `GET /liga/actual` | Bearer | `Liga` (ver §9). Si todavía no jugó en la semana, muestra el grupo al que entraría, con él en 0. |
| `POST /liga/puntos` `{ nivelId, tamano, sellos, seg, fallos, pistas, semana? }` | Bearer | Valida (agenda existente en `niveles.json` y su tamaño; sellos 0–3; tope de 1 s por casilla), **recalcula** con `calcularPuntos` y guarda el **mejor por (jugador, agenda, semana)** (idempotente). → `{ antes, despues, liga, partida: { puntos, mejora } }`. Partida de una semana ya cerrada → 409. |
| `POST /liga/resultado-anterior/visto` | Bearer | Apaga el aviso de cierre → 204. |
| `GET /cron/cierre` | `Bearer $CRON_SECRET` | Respaldo diario del cierre (Vercel Cron 03:30 UTC) + limpieza de límites. |

- **Identidad**: uuid del dispositivo + token secreto de 32 bytes emitido en el alta; en la base solo se guarda su SHA-256. **Gancho Apple/Google**: columnas `jugadores.proveedor` / `proveedor_sub` para `POST /cuenta/vincular` (§13), comentado en `comun.js`.
- **Límites**: 20 partidas/min por jugador, 20 cambios de credencial/min, 10 altas/min por IP (tabla `limites`).

### Grupos y semana
- Semana: lunes 00:00 America/Montevideo (= 03:00 UTC, sin horario de verano) → id ISO `2026-W49`.
- El jugador entra al grupo de su división **con su primera partida de la semana**: primer grupo con lugar (máx. 30 reales); si están todos llenos se crea uno nuevo (bajo `pg_advisory_xact_lock` por semana+división).
- **Bots de relleno**: mientras falten jugadores reales, la tabla se completa hasta 30 con bots ("Legajo 0417", avatar y color al azar) determinísticos por (semana, división, n° de grupo), cuyos puntos crecen durante la semana a distinto ritmo y son más exigentes en divisiones altas (`botsDe`). Salen marcados `bot: true` en la API (la UI no los distingue). A medida que entran reales, se retiran bots (siempre suman 30). Los reales compiten contra ellos en el puesto, pero los bots nunca suben ni bajan.

### Cierre semanal
- **Perezoso**: cada pedido verifica si quedan grupos abiertos de semanas anteriores y los cierra antes de responder (una consulta por instancia y semana).
- Por grupo, la tabla final (bots con la semana completa) define: top 5 sube, últimos 5 bajan (Pasante no baja, Directorio no sube), sin puntos no se evalúa. Se guarda `resultados` (puesto, tipo, de, a) para el aviso de MAIA y se actualiza `division` / `division_max`.
- Cada grupo se cierra en **una sola sentencia** (marca `cerrado`, inserta resultados y mueve divisiones) que solo tiene efecto si el grupo seguía abierto: idempotente y segura con pedidos concurrentes o con el cron.
- **Cron de respaldo** (`vercel.json`): `30 3 * * *` → `/api/v1/cron/cierre` (Hobby solo permite crons diarios).

### Pendiente
- Moderación de nombres (hoy solo se limpian), `DELETE /cuenta` y `/cuenta/vincular` (§13).
- El número de legajo que muestra la credencial es el local; el servidor respeta el sugerido salvo choque (en ese caso asigna otro ≥ 10000 que hoy la app no muestra).


## 15. Año 2 y días con plazo de entrega (dic 2026)

**Meses 13 a 24** (`data/niveles.json`, ids `13-1`…`24-31`): mismos tamaños y dificultad que los meses avanzados. En el mapa se ven como «AÑO 2 · MES n»; los puntos del mapa siguen siendo 12 y pasan a ser los meses del año que se está mirando. Se generan con `node tools/generar-niveles.mjs --agregar 24` (no toca los meses que ya existen). Nombres y memo del mes 13 en `data/i18n/*.json` (`mundo.13.nombre`…, `frases.memoMundo.13`).

**Días con plazo** (`plazos: [{ eje: 'f'|'c', i, s }]` en el nivel: fila o columna y segundos). No cambian la solución ni las pistas.
- En el calendario, la agenda con plazo lleva un relojito amarillo (mientras no está hecha). Los días cambian de semana a semana para no caer siempre en la misma columna. Mes 1 del año 2: una por semana, la primera el día 3; desde el mes 2, dos por semana; desde el mes 4, también horas (columnas) y a veces dos plazos por agenda; desde el mes 7, tres por semana con dos plazos. Para recalcularlos sin tocar los tableros: `node tools/generar-niveles.mjs --plazos`.
- En el juego: el cupo de esa línea tiene un aro amarillo que se vacía (rojo los últimos 15 %) y un relojito; las casillas vacías de la línea, un borde amarillo. El reloj arranca con el primer toque y se pausa con anuncios, modales o la app en segundo plano.
- Completar la línea antes de que se vacíe: sello «ENTREGADO», candado en el cupo y +50 de productividad (`BONO_PLAZO`, el servidor lo topea con los plazos del nivel).
- Si se vence: las fichas puestas a mano en esa línea se desarman (las dadas quedan), **no suma marcas**, MAIA tira una frase de «sesión expirada / borrador descartado» (rotan) y el reloj vuelve a correr (puede repetirse). Entregarla después ya no da el bono.
- Victoria: la tercera tarjeta pasa a «PLAZOS ok/total».
- **Política de entregas**: la primera vez que se entra a una agenda con plazo (día 3 del año 2) se explica en 3 pasos con el formato del tutorial. Es obligatoria en el año 2; el año 1 sigue sin plazos.

**Hitos del contrato** (hoja al volver al mapa; también la reciben quienes ya habían terminado esos meses):
- Mes 3 completo — «Pasaste el período de prueba»: título «Personal contratado», 1 día de franco, 1 pista.
- Mes 12 completo — «Contrato efectivo»: licencia anual (7 días de franco), aguinaldo (3 pistas), título «Personal efectivo».
- Los títulos son `h:prueba` / `h:efectivo` (Legajo → Título; el servidor los acepta).
- **Días de franco**: cubren días sin fichar para que la racha no se corte. Se usan solos al abrir el mapa o al fichar, solo para días pasados y solo si alcanzan para todo el hueco. En Asistencia, el día cubierto se ve como «franco».
