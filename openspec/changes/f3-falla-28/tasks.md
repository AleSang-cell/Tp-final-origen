# Tasks

Orden: spec aprobada por Naza y mergeada → rama `feat/f3-falla-28` desde `main` actualizado → commit `test: falla 28, costo (rojo)` → commit `feat: falla 28, costo (verde)` → `refactor:` si hace falta. Ningún commit `feat` toca `tests/`.

## 1. Tests en rojo

- [x] 1.1 `tests/unit/costo.test.ts`: CA-1 a CA-7 contra `calcularCosto` de `src/graphql/seguridad.ts`, con `buildSchema(leerEsquema())` y `parse()`. Verificar que `npm exec -- vitest run tests/unit/costo.test.ts` falla porque la función no existe.
- [x] 1.2 `tests/seguridad/falla-28-costo.test.ts`: CA-8 a CA-13. CA-8 por HTTP con `agenteGraphQL()` y `contadorConsultas`; el resto con `ejecutar()` como barista. Verificar que `npm exec -- vitest run tests/seguridad/falla-28-costo.test.ts` falla en CA-8, CA-9 y CA-10, porque hoy no hay tope, y que CA-11 a CA-13 pasan.
- [x] 1.3 Commit `test: falla 28, costo (rojo)` con el trailer `Co-Authored-By`.

## 2. Implementación en verde

- [x] 2.1 `src/graphql/seguridad.ts`: `LIMITE_COSTO`, `estimadorCosto` y `calcularCosto`, con los tipos de `graphql-query-complexity` y sin `any`. Verificar CA-1 a CA-7 en verde con el test de la tarea 1.1.
- [x] 2.2 `src/graphql/seguridad.ts`: `pluginLimiteCosto`, tipado como `ApolloServerPlugin<Contexto>`.
- [x] 2.3 `src/graphql/servidor.ts`: sumar `pluginLimiteCosto` a `plugins` en `crearServidorApollo()`, después de `pluginLimiteAlias`. Verificar CA-8 a CA-13 en verde con el test de la tarea 1.2.
- [x] 2.4 Commit `feat: falla 28, costo (verde)` sin cambios en `tests/`.

## 3. Verificación y documentación

- [x] 3.1 `npm test`, `npm run test:seguridad`, `npm run typecheck` y `npm run check:security` en verde.
- [x] 3.2 Con los resolvers de Kloster mergeados, observar la falla a mano en localhost con `curl` y una sesión de barista. Antes del fix, `pedidos { mesa { pedidos { items { producto { nombre } } } } }` se ejecuta y devuelve las mismas filas repetidas por cada pedido. Después del fix, se rechaza con HTTP 400 y `TOO_MANY_REQUESTS`. Confirmar también que la barra de Naza sigue funcionando. Guardar la evidencia.
- [x] 3.3 Sección 28 de SEGURIDAD-GRAPHQL.md: qué es, cómo se observó, cómo se corrigió (el modelo de costo, el máximo de 15 000 y el `limite` de 1 a 50 de Gian y Kloster), qué test la cubre y la reflexión para un proyecto real. Verificar que la sección ya no dice «Pendiente».
- [ ] 3.4 Avisar a Naza el costo de la barra (8 600) en el PR de `f4-barra`, que pide contrastarlo.

## Workflow follow-up

- Abrir el PR de `feat/f3-falla-28` a `main` para que lo revise Naza.
- Al mergear, archivar el cambio con `openspec archive f3-falla-28`.
