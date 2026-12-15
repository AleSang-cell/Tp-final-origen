# Tasks

Orden: spec aprobada por Naza y mergeada → rama `feat/f3-falla-27` desde `main` actualizado → commit `test: falla 27, profundidad (rojo)` → commit `feat: falla 27, profundidad (verde)` → `refactor:` si hace falta. Ningún commit `feat` toca `tests/`.

## 1. Tests en rojo

- [x] 1.1 `tests/seguridad/falla-27-profundidad.test.ts`: CA-1 a CA-8. CA-4 por HTTP con `agenteGraphQL()` y `contadorConsultas`; CA-5 y CA-8 con `ejecutar()` como barista; el resto con `ejecutar()` como anónimo. Verificar que `npm exec -- vitest run tests/seguridad/falla-27-profundidad.test.ts` falla en CA-2, CA-4 y CA-5, porque hoy no hay tope, y que CA-1, CA-3 y CA-8 pasan. El rojo lo garantizan CA-2, CA-4 y CA-5. Anotar en el PR:
  - CA-6 pasa en rojo: la regla estándar `NoFragmentCycles` de graphql-js ya rechaza el fragmento cíclico con `GRAPHQL_VALIDATION_FAILED`. Queda como test de regresión: comprueba que la regla de profundidad, que corre junto con `NoFragmentCycles`, no cuelga el servidor con un ciclo.
  - CA-7 falla en rojo: `pedido(id: "1")` es público y en la base de prueba devuelve `null` sin errores, así que `errors[0].extensions` no tiene `code`. Pasa en verde con el rechazo por profundidad.
- [x] 1.2 Commit `test: falla 27, profundidad (rojo)` con el trailer `Co-Authored-By`.

## 2. Implementación en verde

- [x] 2.1 `src/graphql/graphql-depth-limit.d.ts`: declarar el módulo con su firma, sin `any`. Verificar con `npm run typecheck`.
- [x] 2.2 `src/graphql/seguridad.ts`: `LIMITE_PROFUNDIDAD` y `reglaProfundidad`.
- [x] 2.3 `src/graphql/servidor.ts`: `validationRules: [reglaProfundidad]` en `crearServidorApollo()`. Verificar CA-1 a CA-8 en verde con el test de la tarea 1.1.
- [x] 2.4 Commit `feat: falla 27, profundidad (verde)` sin cambios en `tests/`.

## 3. Verificación y documentación

- [x] 3.1 `npm test`, `npm run test:seguridad`, `npm run typecheck` y `npm run check:security` en verde.
- [x] 3.2 Con los field resolvers de Kloster mergeados, observar la falla a mano en localhost con `curl` y una sesión de barista. Antes del fix, una consulta `pedidos { mesa { pedidos { mesa { pedidos … } } } }` de 10 niveles se ejecuta y devuelve filas repetidas en cada nivel. Después del fix, se rechaza con HTTP 400. Guardar la evidencia.
- [x] 3.3 Sección 27 de SEGURIDAD-GRAPHQL.md: qué es, cómo se observó, cómo se corrigió, qué test la cubre y la reflexión para un proyecto real. Verificar que la sección ya no dice «Pendiente».

## Workflow follow-up

- Abrir el PR de `feat/f3-falla-27` a `main` para que lo revise Naza.
- Al mergear, archivar el cambio con `openspec archive f3-falla-27`.
