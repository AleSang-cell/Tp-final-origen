# Tasks

Orden: spec aprobada por Gian y mergeada → rama `feat/f3-check-security` desde `main` actualizado → commit `test: check-security sin REST (rojo)` → commit `feat: check-security sin REST (verde)` → `refactor:` si hace falta. Ningún commit `feat` toca `tests/`. Todo se mergea **antes** de la limpieza de REST.

## 1. Tests en rojo

- [x] 1.1 `tests/unit/check-security.test.ts`: las funciones que copian el proyecto, aplican la limpieza y borran la copia, más CA-1 a CA-4 (importación, ejecución y archivos faltantes).
- [x] 1.2 Mismo archivo: CA-5 a CA-8 (controles después de REST), con CA-7 como `it.each` sobre los 12 controles de su tabla.
- [x] 1.3 Mismo archivo: CA-9 a CA-13 (diagnóstico).
- [x] 1.4 Mismo archivo: CA-14 a CA-17 (controles de GraphQL).
- [x] 1.5 Verificar que `npm exec -- vitest run tests/unit/check-security.test.ts` falla porque el script no exporta nada y se ejecuta al importarse. CA-2 ya pasa y queda como regresión.
- [x] 1.6 Commit `test: check-security sin REST (rojo)` con el trailer `Co-Authored-By`.

## 2. Implementación en verde

- [x] 2.1 `scripts/check-security.ts`: exportar `CONTROLES`, `evaluar(control, raiz)` y `ejecutar(raiz)`, ejecutar solo como programa y fallar si falta cualquier ruta. Verificar CA-1 a CA-4.
- [x] 2.2 Opciones `enCadaUno` y `excluir`, y los 12 controles de la tabla de CA-7 con los patrones de design.md. Verificar CA-7 y CA-8.
- [x] 2.3 CFG-03 con `evaluarPropio` y CFG-04 sobre GraphQL. Verificar CA-9 a CA-13.
- [x] 2.4 GQL-01, GQL-02 y GQL-03, en la categoría nueva «GraphQL». Verificar CA-14 a CA-17, y CA-5 y CA-6 con la lista completa.
- [x] 2.5 Commit `feat: check-security sin REST (verde)` sin cambios en `tests/`.

## 3. Verificación y documentación

- [ ] 3.1 `npm test`, `npm run typecheck` y `npm run check:security` en verde. Verificar que el checklist muestra 41 de 41 controles críticos y el aviso de CFG-03. En `npm run test:seguridad`, el único rojo admitido sin Docker es el test legacy de `pg_roles`.
- [ ] 3.2 Sección 25 de SEGURIDAD-GRAPHQL.md: pasar el control de introspección de mejora futura a hecho, con su id GQL-01.

## Workflow follow-up

- Abrir el PR de `feat/f3-check-security` a `main` para que lo revise Gian.
- Al mergear, archivar el cambio con `openspec archive f3-check-security`.
- En el PR de limpieza de REST: borrar `debug.routes.ts` y su montaje junto con las demás rutas, y verificar que `npm run check:security` sigue en verde y ya no muestra el aviso de CFG-03.
