# Tasks

Orden: spec aprobada por Naza y mergeada → rama `feat/f3-errores` desde `main` actualizado → commit `test: errores y formatError (rojo)` → commit `feat: errores y formatError (verde)` → `refactor:` si hace falta. Ningún commit `feat` toca `tests/`.

## 1. Tests en rojo

- [x] 1.1 `tests/unit/format-error.test.ts`: CA-1, CA-2, CA-3, CA-4, CA-5, CA-10 y CA-11, llamando a `formatError` de `src/graphql/seguridad.ts` con errores armados a mano. Para CA-5, espiar `console.error`. Verificar que `npm exec -- vitest run tests/unit/format-error.test.ts` falla porque `seguridad.ts` todavía no existe.
- [x] 1.2 `tests/integracion/errores.test.ts`: CA-6, CA-7, CA-8 y CA-9 por HTTP con `agenteGraphQL()`. Verificar que `npm exec -- vitest run tests/integracion/errores.test.ts` falla por los mensajes actuales en inglés, y no por un error de configuración.
- [x] 1.3 Commit `test: errores y formatError (rojo)` con los dos archivos y el trailer `Co-Authored-By`.

## 2. Implementación en verde

- [x] 2.1 `src/graphql/seguridad.ts`: constantes de mensajes fijos y `formatError` con la clasificación del design (esperados, variables, petición, no previsto). Devuelve solo `message`, `locations`, `path` y `extensions.code`, y registra en el log únicamente el caso no previsto. Verificar CA-1 a CA-5, CA-10 y CA-11 en verde con el test de la tarea 1.1.
- [x] 2.2 `src/graphql/servidor.ts`: registrar `formatError` en `crearServidorApollo()`. Verificar CA-6 a CA-9 en verde con el test de la tarea 1.2.
- [x] 2.3 Commit `feat: errores y formatError (verde)` sin cambios en `tests/`.

## 3. Verificación

- [ ] 3.1 `npm test`, `npm run test:seguridad`, `npm run typecheck` y `npm run check:security` en verde. Verificar en especial que siguen pasando los CA-2 y CA-3 de `tests/integracion/endpoint.test.ts` y los tests de errores de la pieza 0.B.
- [ ] 3.2 Revisar a mano en localhost (`docker compose up -d --build`) una consulta mal escrita y una con variables inválidas, y comprobar en las DevTools que los mensajes son los fijos. Guardar el resultado para el PR.

## Workflow follow-up

- Abrir el PR de `feat/f3-errores` a `main` para que lo revise Naza, con la checklist del template.
- Al mergear, archivar el cambio con `openspec archive f3-errores`.
- Avisar a Gian, Kloster y Naza que los errores de petición ahora tienen mensajes fijos.
