# Tasks

Orden: spec aprobada por Naza y mergeada → rama `feat/f3-falla-25` desde `main` actualizado → commit `test: falla 25, introspección (rojo)` → commit `feat: falla 25, introspección (verde)` → `refactor:` si hace falta. Ningún commit `feat` toca `tests/`.

## 1. Tests en rojo

- [ ] 1.1 `tests/seguridad/falla-25-introspeccion.test.ts`:
  - CA-1 a CA-4 con `crearServidorApollo('production')` y `crearServidorApollo('development')` más `executeOperation`.
  - CA-5 y CA-6 por HTTP, montando `montarGraphQL(express(), entorno)` en una app de prueba con Supertest.
  - Verificar que `npm exec -- vitest run tests/seguridad/falla-25-introspeccion.test.ts` falla: hoy las funciones no aceptan el entorno y la landing page devuelve HTML.
- [ ] 1.2 Commit `test: falla 25, introspección (rojo)` con el trailer `Co-Authored-By`.

## 2. Implementación en verde

- [ ] 2.1 `src/graphql/servidor.ts`:
  - parámetro `entorno` opcional en `leerEsquema()`, `crearServidorApollo()` y `montarGraphQL()`, por defecto `config.nodeEnv`;
  - `introspection: entorno !== 'production'`;
  - plugin `ApolloServerPluginLandingPageDisabled()`.

  Verificar CA-1 a CA-6 en verde con el test de la tarea 1.1.
- [ ] 2.2 Commit `feat: falla 25, introspección (verde)` sin cambios en `tests/`.

## 3. Verificación y documentación

- [ ] 3.1 `npm test`, `npm run test:seguridad`, `npm run typecheck` y `npm run check:security` en verde. Verificar que `tests/integracion/endpoint.test.ts` y los tests de resolvers con `ejecutar()` siguen pasando sin cambios.
- [ ] 3.2 Observar la falla a mano en localhost:
  - Antes del fix, con la app en `NODE_ENV=production`: `GET /graphql` con `Accept: text/html` devuelve el Sandbox. `curl` con `__schema` ya se rechaza con `GRAPHQL_VALIDATION_FAILED`, pero solo por el valor por defecto de Apollo (ver design.md); para ver las mutaciones expuestas, repetir el `curl` con la app fuera de producción.
  - Después del fix, en producción las dos cosas quedan rechazadas por configuración explícita, y fuera de producción `GET /graphql` tampoco devuelve HTML.
  - Guardar los comandos y las respuestas como evidencia.
- [ ] 3.3 Sección 25 de SEGURIDAD-GRAPHQL.md: qué es, cómo se observó (tarea 3.2), cómo se corrigió, qué test la cubre y la reflexión sobre qué cambiaría en un proyecto real (por ejemplo, Docker en `production` detrás de HTTPS). Verificar que la sección ya no dice «Pendiente».

## Workflow follow-up

- Abrir el PR de `feat/f3-falla-25` a `main` para que lo revise Naza.
- Al mergear, archivar el cambio con `openspec archive f3-falla-25`.
