# Tasks

Orden: spec aprobada por Naza y mergeada, con `f3-falla-25` ya implementada → rama `feat/f3-falla-31` desde `main` actualizado → commit `test: falla 31, sugerencias (rojo)` → commit `feat: falla 31, sugerencias (verde)` → `refactor:` si hace falta. Ningún commit `feat` toca `tests/`.

## 1. Tests en rojo

- [x] 1.1 `tests/unit/quitar-sugerencias.test.ts`: CA-9, CA-10 y CA-11 contra `quitarSugerencias` de `src/graphql/seguridad.ts`. Verificar que `npm exec -- vitest run tests/unit/quitar-sugerencias.test.ts` falla porque la función no existe.
- [x] 1.2 `tests/seguridad/falla-31-sugerencias.test.ts`: CA-1 a CA-8 con `crearServidorApollo('production')`, `crearServidorApollo('development')` y `executeOperation`. Verificar que `npm exec -- vitest run tests/seguridad/falla-31-sugerencias.test.ts` falla por las sugerencias. Si `f3-errores` ya está mergeada, esos CA pueden pasar por los mensajes fijos: anotarlo en el PR. El rojo de esta falla lo garantiza el test de la tarea 1.1.
- [x] 1.3 Commit `test: falla 31, sugerencias (rojo)` con el trailer `Co-Authored-By`.

## 2. Implementación en verde

- [x] 2.1 `src/graphql/seguridad.ts`: `quitarSugerencias` y `pluginSinSugerencias`, tipado como `ApolloServerPlugin<Contexto>` y sin `any`. Verificar CA-9 a CA-11 en verde con el test de la tarea 1.1.
- [x] 2.2 `src/graphql/servidor.ts`: `hideSchemaDetailsFromClientErrors: true` y `pluginSinSugerencias` en los `plugins` de `crearServidorApollo()`, junto al de la landing page de la falla 25. Verificar CA-1 a CA-8 en verde con el test de la tarea 1.2.
- [x] 2.3 Commit `feat: falla 31, sugerencias (verde)` sin cambios en `tests/`.

## 3. Verificación y documentación

- [x] 3.1 `npm test`, `npm run test:seguridad`, `npm run typecheck` y `npm run check:security` en verde.
- [x] 3.2 Observar la falla a mano en localhost con `curl`. Antes del fix, `mutation { cambiarRo }` devuelve «Did you mean "cambiarRol"?» y una variable de enum mal escrita sugiere el valor correcto. Después del fix, ninguna de las dos sugiere nada. Guardar la evidencia.
- [x] 3.3 Sección 31 de SEGURIDAD-GRAPHQL.md: qué es, cómo se observó (incluido que la opción de Apollo sola no alcanza para las variables), cómo se corrigió, qué test la cubre y la reflexión para un proyecto real. Verificar que la sección ya no dice «Pendiente».

## Workflow follow-up

- Abrir el PR de `feat/f3-falla-31` a `main` para que lo revise Naza.
- Al mergear, archivar el cambio con `openspec archive f3-falla-31`.
- Este hallazgo (la opción de Apollo no cubre las variables) es buen material para una entrada de USO-DE-IA.md sobre las fallas 25 a 32.
