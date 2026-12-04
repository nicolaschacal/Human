# HUMAIA Inc.

Puzzle para celular. **MAIA**, la IA que es el Departamento de Recursos Humanos, arma tu agenda con políticas absurdas; vos la completás.

- Regla 1: nunca dos actividades iguales seguidas (la hora de después no repite la de antes, y el día siguiente tampoco).
- Regla 2: cada día y cada hora tienen su cupo de Reuniones.

## Desarrollo

```bash
node tools/generar-niveles.mjs     # genera data/niveles.json (determinístico)
node tools/verificar-niveles.mjs   # verifica solución única y deducción humana
node tools/build.mjs               # arma dist/index.html autocontenido
```

Abrí `dist/index.html` en el navegador. Agregá `?todo` a la URL para desbloquear todos los mundos.

Diseño completo: [`docs/DISENO.md`](docs/DISENO.md).

## Diseño visual (dic 2026)

Estilo "Tinta y papel": interfaz blanca y azul tinta (#1E2140), tipografía Nunito, y el color reservado para el tablero
(Trabajo #1FB59A, Reunión #8B6CF6, Pausa #FF8A5B) y para MAIA (#FFC83D). Pantallas: inicio, onboarding de 6 pasos,
barra inferior con 4 pestañas (Agendas, Liga, Asistencia, Legajo) y hoja de Ajustes, mapa (pisos deslizables de costado), juego (Reiniciar / Pista / −1 Marca), victoria estilo "lección completa" (productividad, precisión, tiempo),
Tabla de productividad: una liga semanal con divisiones de Pasante a Directorio (`src/js/ranking.js`, simulada en local; contrato de servidor en DISENO.md §9) y racha ("días sin faltar"). Desde 8×8 las fichas van solo con color (la Reunión conserva un punto).

Sonido sintetizado (WebAudio, `src/js/sonido.js`), hápticos (`src/js/haptica.js`) y ajustes persistentes (`src/js/ajustes.js`). Navegación, movimiento y sonidos: DISENO.md §10–12.
