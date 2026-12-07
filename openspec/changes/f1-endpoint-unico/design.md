# Design

## Context

El TP4 es una app Express con rutas REST en `src/routes/`, sesión propia con cookie `sid` (`src/middleware/sesion.ts`) y PostgreSQL vía `pg`. La pieza 0.A ya instaló Apollo Server 4.13, graphql 16, pg-mem y Vitest. El esquema SDL completo y los helpers de errores y de rol son de la pieza 0.B (Gian).

## Goals / Non-Goals

**Goals:**

- `POST /graphql` funcionando, con mutaciones por `GET` rechazadas (funcionalidad 1).
- Un único punto de montaje (`montarGraphQL(app)`) que Alejo pueda extender con sus límites de seguridad sin tocar `app.ts`.
- Contexto tipado con el usuario de la sesión y los loaders.
- `npm test` sin Docker y un contador de consultas para el test de N+1.

**Non-Goals:**

- El esquema de dominio y los resolvers (fases 1 y 2).
- Los límites de profundidad, costo, alias, tamaño, introspección y `formatError` (Fase 3, Alejo, en `seguridad.ts`).
- Las mutaciones `resetear` y `sembrar` (Fase 4, Naza): acá solo se deja la carga de `schema.test.graphql`.

## Decisions

**Resolvers.** `resolvers/index.ts` une un archivo por dominio (`pedido`, `mesa`, `producto`, `usuario`, `resena`, `admin`, `enums`, `test`). Cada archivo exporta un objeto con sus pedazos de `Query`, `Mutation` y de su tipo. La unión omite los tipos vacíos, porque Apollo rechaza un tipo de resolvers que no existe en el esquema. `test.resolvers.ts` solo se suma con `NODE_ENV=test`. El índice no se vuelve a tocar: cada dueño edita su archivo.

**Servidor.** `crearServidorApollo()` arma el `ApolloServer` (esquema + resolvers) y lo usan tanto `montarGraphQL` como el helper `ejecutar()`, así los tests de resolvers prueban la misma configuración que producción. `montarGraphQL` arranca el servidor con `startInBackgroundHandlingStartupErrorsByLoggingAndFailingAllRequests()`, que permite montarlo de forma síncrona: `app.ts` exporta la app sin `await` y los tests existentes que la importan no cambian. Se monta antes del `express.json` global con su propio `express.json()`, para que Alejo fije ahí el límite de 100 KB (falla 32).

**Mutaciones por GET.** Apollo Server 4 ya responde 405 a una mutación por `GET`. El test envía la cabecera `apollo-require-preflight` para que el rechazo sea por el método y no por `csrfPrevention`; si no, el test pasaría por el motivo equivocado.

**Contexto.** `crearContexto({ req, res })` usa `obtenerSesion(req)` del TP4 (no se duplica la lógica de vencimiento) y llama a `crearLoaders()` en cada petición. `loaders.ts` queda como un objeto vacío tipado que Kloster completa en la Fase 1.

**Base en memoria.** Con `NODE_ENV=test` (y salvo que `DB_EN_MEMORIA=0`), `db.ts` crea una base pg-mem, ejecuta `docker/initdb/01-esquema.sql` y usa el adaptador de `pg` de pg-mem. Así el esquema de test es siempre el mismo archivo que usa Docker. Se guarda un backup del esquema vacío y `restaurarBaseEnMemoria()` vuelve a ese estado (útil para `resetear` de Naza). `DB_EN_MEMORIA=0` permite correr la batería contra el PostgreSQL real de Docker.

**Contador.** `query()` incrementa un contador antes de delegar en el pool. `contadorConsultas.valor()` y `contadorConsultas.reiniciar()` se usan en el test de N+1. Se saca el `any` del genérico de `query()` (regla del TP: sin `any`).

**Validaciones con Zod.** No aplica: esta funcionalidad no recibe argumentos.

## Risks / Trade-offs

- **pg-mem no soporta todo el SQL de PostgreSQL** (por ejemplo, algunos casts sobre parámetros, `CREATE ROLE` o `GRANT`). Por eso solo se carga `01-esquema.sql`. Si un service falla en pg-mem, se anota y se avisa al dueño, o se corre ese test con `DB_EN_MEMORIA=0`.
- **Esquema provisorio.** Hasta que se mergee 0.B, `schema.graphql` es un mínimo en un commit propio. Al traer el de Gian se queda el suyo completo.
- **Seguridad.** El contexto nunca confía en datos del cliente: el usuario sale solo de la sesión del servidor. Los loaders se crean por petición para no filtrar datos entre usuarios por caché. El rechazo de mutaciones por `GET` evita que un enlace o una imagen dispare una mutación.
