# Tasks

Orden: spec aprobada por Naza y mergeada → rama `feat/f3-falla-29` desde `main` actualizado → commit `test: falla 29, batching (rojo)` → commit `feat: falla 29, batching (verde)` → `refactor:` si hace falta. Ningún commit `feat` toca `tests/`.

## 1. Tests en rojo

- [x] 1.1 `tests/integracion/batching.test.ts`: CA-1 a CA-5 por HTTP con `agenteGraphQL()`. Verificar que `npm exec -- vitest run tests/integracion/batching.test.ts` falla en CA-1, CA-2 y CA-3, porque hoy el mensaje es «Solicitud inválida.» (el `formatError` de `f3-errores` reemplaza el «Operation batching disabled.» de Apollo), y que CA-4 y CA-5 pasan.
- [x] 1.2 Commit `test: falla 29, batching (rojo)` con el trailer `Co-Authored-By`.

## 2. Implementación en verde

- [x] 2.1 `src/graphql/seguridad.ts`: `responderErrorGraphQL` y `rechazarLotes`. Si `verificarOrigenGraphQL` ya existe, se pasa a usar el helper en un commit `refactor:` aparte, sin cambiar su comportamiento: los tests de `f3-csrf` tienen que seguir en verde.
- [x] 2.2 `src/graphql/servidor.ts`: `allowBatchedHttpRequests: false` en `crearServidorApollo()` y `rechazarLotes` entre `express.json()` y `expressMiddleware` en `montarGraphQL()`. Verificar CA-1 a CA-5 en verde con el test de la tarea 1.1.
- [x] 2.3 Commit `feat: falla 29, batching (verde)` sin cambios en `tests/`.

## 3. Verificación y documentación

- [ ] 3.1 `npm test`, `npm run test:seguridad`, `npm run typecheck` y `npm run check:security` en verde.
- [x] 3.2 Observar la falla a mano en localhost con `curl`, mandando un arreglo de operaciones a `/graphql`. Antes del fix, con `allowBatchedHttpRequests: true` en una prueba local que no se commitea, se ejecutan todas. Después del fix, se rechaza con el mensaje propio. Guardar la evidencia.
- [x] 3.3 Sección 29 de SEGURIDAD-GRAPHQL.md: qué es, cómo se observó, cómo se corrigió (las dos capas), qué test la cubre y la reflexión para un proyecto real. Verificar que la sección ya no dice «Pendiente».

## Workflow follow-up

- Abrir el PR de `feat/f3-falla-29` a `main` para que lo revise Naza.
- Al mergear, archivar el cambio con `openspec archive f3-falla-29`.
