# HUMAN

Puzzle para celular. **ALMA**, la IA que es el Departamento de Recursos Humanos, arma tu agenda con políticas absurdas; vos la completás.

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
