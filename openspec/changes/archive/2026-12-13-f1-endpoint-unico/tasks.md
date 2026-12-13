# Tasks

## 1. Tests en rojo

- [x] 1.1 `tests/integracion/endpoint.test.ts`: CA-1, CA-2, CA-3 y CA-4 con `agenteGraphQL()`
- [x] 1.2 `tests/unit/contexto.test.ts`: CA-5, CA-6 y CA-7
- [x] 1.3 `tests/unit/db.test.ts`: CA-8 y CA-9
- [x] 1.4 Helpers `tests/helpers/graphql.ts` (`ejecutar`, `agenteGraphQL`) y `tests/helpers/base.ts` (`prepararBase`)

## 2. Implementación en verde

- [x] 2.1 `src/db.ts`: pg-mem con `NODE_ENV=test`, contador y `query()` sin `any` (CA-8, CA-9)
- [x] 2.2 `src/graphql/loaders.ts` y `src/graphql/contexto.ts` (CA-5, CA-6, CA-7)
- [x] 2.3 `src/graphql/resolvers/` con un archivo vacío por dominio e `index.ts`
- [x] 2.4 `src/graphql/servidor.ts` con `crearServidorApollo()` y `montarGraphQL(app)`, y la línea en `app.ts` (CA-1, CA-2, CA-3, CA-4)

## 3. Cierre

- [x] 3.1 `npm test` y `npm run typecheck` en verde, sin Docker
- [x] 3.2 Anotar en el PR qué tests legacy fallan con pg-mem, si alguno, y a qué dueño se avisa

Nota de cierre (3.2): el PR #3 no lo anotó. Con pg-mem falla un test legacy de
`tests/legacy/seguridad`, «la aplicación NO se conecta con un superusuario de la base»
(`relation "pg_roles" does not exist`). Se avisa a Alejo.
