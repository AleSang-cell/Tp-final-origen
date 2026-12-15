# Tasks

Orden: spec aprobada por Naza y mergeada → rama `feat/f3-falla-26` desde `main` actualizado → commit `test: falla 26, alias (rojo)` → commit `feat: falla 26, alias (verde)` → `refactor:` si hace falta. Ningún commit `feat` toca `tests/`.

## 1. Tests en rojo

- [x] 1.1 `tests/unit/contar-alias.test.ts`: CA-10, CA-11 y CA-12 contra `contarAlias` de `src/graphql/seguridad.ts`, con operaciones armadas con `parse()`. Verificar que `npm exec -- vitest run tests/unit/contar-alias.test.ts` falla porque la función no existe.
- [x] 1.2 `tests/seguridad/falla-26-alias.test.ts`: CA-1 a CA-9. CA-1 por HTTP con `agenteGraphQL()` y `vi.spyOn` sobre `autenticar`; CA-8 con `agente.http.post('/graphql')` y `operationName`; el resto con `ejecutar()`. Verificar que `npm exec -- vitest run tests/seguridad/falla-26-alias.test.ts` falla en CA-1 a CA-5 y CA-9, porque hoy no hay tope, y que CA-6 a CA-8 pasan.
- [x] 1.3 Commit `test: falla 26, alias (rojo)` con el trailer `Co-Authored-By`.

## 2. Implementación en verde

- [x] 2.1 `src/graphql/seguridad.ts`: `LIMITE_ALIAS`, `contarAlias` y `pluginLimiteAlias`, tipados sin `any` (`OperationDefinitionNode`, `FragmentDefinitionNode`, `SelectionSetNode` y `ApolloServerPlugin<Contexto>`). Verificar CA-10 a CA-12 en verde con el test de la tarea 1.1.
- [x] 2.2 `src/graphql/servidor.ts`: sumar `pluginLimiteAlias` a `plugins` en `crearServidorApollo()`. Verificar CA-1 a CA-9 en verde con el test de la tarea 1.2.
- [x] 2.3 Commit `feat: falla 26, alias (verde)` sin cambios en `tests/`.

## 3. Verificación y documentación

- [x] 3.1 `npm test`, `npm run test:seguridad`, `npm run typecheck` y `npm run check:security` en verde.
- [x] 3.2 Con el `login` de Gian mergeado, observar la falla a mano en localhost con `curl`. Antes del fix, una consulta anónima con 100 `productos` con alias se ejecuta entera (HTTP 200, 100 claves en `data`), y una mutación con 100 `login` con alias responde un único `UNAUTHENTICATED` con `data: null`, porque `login` no admite nulo y el primer fallo corta la mutación. Después del fix, las dos se rechazan con HTTP 400 y `TOO_MANY_REQUESTS` sin ejecutar nada. Para el contador de Gian (`f2-sesion`, CA-7), mandar 6 peticiones separadas con un `login` incorrecto cada una y confirmar que la sexta recibe `TOO_MANY_REQUESTS`: dentro de una sola mutación no se llega al sexto `login`. Guardar la evidencia.
- [x] 3.3 Sección 26 de SEGURIDAD-GRAPHQL.md: qué es, cómo se observó, cómo se corrigió (el tope y el conteo por intento de Gian), qué test la cubre y la reflexión para un proyecto real. Verificar que la sección ya no dice «Pendiente».

## Workflow follow-up

- Abrir el PR de `feat/f3-falla-26` a `main` para que lo revise Naza.
- Al mergear, archivar el cambio con `openspec archive f3-falla-26`.
