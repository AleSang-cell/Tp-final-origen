# Proposal

## Why

La API REST del TP4 se reemplaza por una API GraphQL con un único endpoint (funcionalidad 1 de la consigna). Antes de que cada integrante implemente su dominio hace falta la base común del servidor: Apollo montado sobre el Express del TP4, el contexto con el usuario de la sesión y un entorno de tests que corra sin Docker. Es la pieza 0.C del plan de trabajo y bloquea las fases 1 a 4.

**Responsable:** Kloster (pieza 0.C de la Fase 0).

## What Changes

- Se monta Apollo Server 4 en `POST /graphql` con `expressMiddleware`, a través de una única función `montarGraphQL(app)` en `src/graphql/servidor.ts`.
- Las mutaciones enviadas por `GET` se rechazan.
- Se agrega `src/graphql/contexto.ts`, que lee el usuario desde la cookie de sesión del TP4 y crea los loaders de la petición.
- Se agregan los esqueletos de `src/graphql/loaders.ts` y de `src/graphql/resolvers/` (un archivo por dominio, unidos en `index.ts`).
- `src/db.ts` cuenta las consultas (para el test de N+1 de la Fase 1) y usa una base PostgreSQL en memoria (pg-mem) cuando `NODE_ENV=test`, para que `npm test` no necesite Docker.
- Se agregan los helpers de test `ejecutar()` (con `server.executeOperation`) y `agenteGraphQL()` (con Supertest).

**Comportamiento del TP4 que se conserva:** todas las rutas REST siguen funcionando durante las fases (estrategia «expandir, no romper»), la sesión con cookie y `GET /api/salud` no cambian.

## Capabilities

### New Capabilities

- `api-graphql`: el endpoint GraphQL único, su contexto por petición y las reglas de transporte (método HTTP permitido para cada tipo de operación).

### Modified Capabilities

Ninguna.

## Impact

- Archivos nuevos: `src/graphql/servidor.ts`, `contexto.ts`, `loaders.ts`, `resolvers/*.ts`, `schema.test.graphql`, `tests/helpers/*`.
- Archivos modificados: `src/db.ts` (contador y pg-mem) y `src/app.ts` (una línea: `montarGraphQL(app)`).
- Sin dependencias nuevas: todas vienen de la pieza 0.A.
- `src/graphql/schema.graphql` es de la pieza 0.B (Gian). Mientras no se mergee, se usa un esquema provisorio mínimo en un commit propio, que se descarta al traer el definitivo.
