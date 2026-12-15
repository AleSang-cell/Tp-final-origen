# Tasks

Orden: spec aprobada por Naza y mergeada → rama `feat/f3-csrf` desde `main` actualizado → commit `test: csrf en graphql (rojo)` → commit `feat: csrf en graphql (verde)` → `refactor:` si hace falta. Ningún commit `feat` toca `tests/`.

## 1. Tests en rojo

- [x] 1.1 `tests/integracion/csrf.test.ts`: CA-1 a CA-10 por HTTP contra la app, con las cabeceras de cada caso armadas a mano. Verificar que `npm exec -- vitest run tests/integracion/csrf.test.ts` falla en CA-8 y CA-9, porque hoy un `Origin` ajeno se acepta. Anotar en el PR que CA-1 a CA-7 y CA-10 ya pasan por el valor por defecto de Apollo y que el test los fija como regresión.
- [x] 1.2 Commit `test: csrf en graphql (rojo)` con el trailer `Co-Authored-By`.

## 2. Implementación en verde

- [x] 2.1 `src/middleware/csrf.ts`: exportar `origenPermitido` sin cambiar su lógica. Verificar que el test CSRF de `tests/legacy/seguridad/seguridad.test.ts` sigue en verde con `npm run test:seguridad`.
- [x] 2.2 `src/graphql/seguridad.ts`: `verificarOrigenGraphQL`, que responde 403 con el error `FORBIDDEN` y el mensaje fijo. Verificar CA-8 y CA-9 en verde después de la tarea 2.3.
- [x] 2.3 `src/graphql/servidor.ts`: `csrfPrevention: true` en `crearServidorApollo()` y `verificarOrigenGraphQL` antes de `express.json()` en `montarGraphQL()`. Verificar CA-1 a CA-10 en verde con `npm exec -- vitest run tests/integracion/csrf.test.ts`.
- [x] 2.4 Commit `feat: csrf en graphql (verde)` sin cambios en `tests/`.

## 3. Verificación

- [x] 3.1 `npm test`, `npm run test:seguridad`, `npm run typecheck` y `npm run check:security` en verde. Verificar en especial `tests/integracion/endpoint.test.ts` (CA-3 usa `apollo-require-preflight`) y los tests de resolvers que usan `ejecutar()`.
- [x] 3.2 Probar a mano en localhost (`docker compose up -d --build`) que el sitio sigue cargando por `/graphql`. Desde otra página o desde `curl` con `Origin` ajeno, verificar el 403. Guardar la evidencia para la sección de CSRF de SEGURIDAD-GRAPHQL.md. Cierre (15/12): SEGURIDAD-GRAPHQL.md cubre solo las fallas 25 a 32 y no tiene sección de CSRF, así que la evidencia va en el PR.

## Workflow follow-up

- Abrir el PR de `feat/f3-csrf` a `main` para que lo revise Naza.
- Al mergear, archivar el cambio con `openspec archive f3-csrf`.
- En el PR de limpieza de REST, anotar que el test CSRF legacy queda reemplazado por `tests/integracion/csrf.test.ts`.
