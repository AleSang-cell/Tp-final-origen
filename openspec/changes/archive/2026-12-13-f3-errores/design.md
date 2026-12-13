# Design

## Context

`crearServidorApollo()` (`src/graphql/servidor.ts`) arma el `ApolloServer` que usan `montarGraphQL` y el helper `ejecutar()` de los tests. Hoy solo fija `includeStacktraceInErrorResponses: false`, y no hay `formatError`. `src/graphql/errores.ts` (pieza 0.B, congelado) define los cinco constructores de errores esperados y documenta que `INTERNAL_SERVER_ERROR` lo asigna `formatError`.

Se probó a mano con Apollo 4.13 y graphql 16.15, tal como están instalados:

| Caso | Código | Mensaje actual |
|---|---|---|
| documento con un string | `GRAPHQL_PARSE_FAILED` (HTTP 400) | `Syntax Error: Expected Name, found String "<script>alert(1)</script>".` |
| campo inexistente | `GRAPHQL_VALIDATION_FAILED` (HTTP 400) | `Cannot query field "productoz" on type "Query". Did you mean "producto"?` |
| variable mal tipada | `BAD_USER_INPUT` (HTTP 200, **sin `path`**) | `Variable "$id" got invalid value { <img src=x>: 1 }; …` |
| mutación por GET | `BAD_REQUEST` (HTTP 405) | `GET requests only support query operations, …` |
| `Error` común en un resolver | `INTERNAL_SERVER_ERROR` (con `path`) | `relation "pedidos_x" does not exist` |

Los cinco casos pasan por `formatError`, incluido el 405.

**Tabla de mensajes** (lo que recibe el cliente después de este cambio):

| `extensions.code` | Origen | `message` que recibe el cliente |
|---|---|---|
| `BAD_USER_INPUT` | resolver (validación con Zod, transición inválida, mesa inexistente…) | el del resolver, sin cambios |
| `NOT_FOUND`, `UNAUTHENTICATED`, `FORBIDDEN`, `TOO_MANY_REQUESTS` | resolver o regla de seguridad propia | el del error, sin cambios |
| `BAD_USER_INPUT` | variables que no respetan el tipo declarado | «Las variables de la operación no son válidas.» |
| `GRAPHQL_PARSE_FAILED` | documento que no se puede parsear | «La operación no tiene una sintaxis válida.» |
| `GRAPHQL_VALIDATION_FAILED` | documento que no respeta el esquema | «La operación no es válida para el esquema.» |
| `BAD_REQUEST` y otros errores de petición de Apollo | petición HTTP mal formada | «Solicitud inválida.» |
| `INTERNAL_SERVER_ERROR` | cualquier otro error | «Error interno del servidor.» |
 Ver proposal.md (Why) para la motivación.

## Goals / Non-Goals

**Goals:**

- Una función pura `formatError(formateado, error)` con test unitario, registrada en `crearServidorApollo()`.
- Mensajes fijos en castellano para todo lo que no sea un error esperado.

**Non-Goals:**

- La introspección, las sugerencias en producción (falla 31), el CSRF, los alias, la profundidad, el costo, el batching y el tamaño: cada uno tiene su spec de la Fase 3.
- Los mensajes de los errores esperados. Cada dueño garantiza que no incluyan la entrada del usuario, según el contrato de `errores.ts`.
- Cambiar el código HTTP de las respuestas: Apollo lo sigue decidiendo.

## Decisions

**Dónde vive.** `src/graphql/seguridad.ts` exporta `formatError` y las constantes de mensajes fijos. La consigna pone `formatError` en `seguridad.ts`, y el archivo es de Alejo, igual que `servidor.ts`, donde se agrega una sola línea (`formatError`). Alternativa descartada: ponerlo en `errores.ts`, que está congelado y es de Gian.

**Cómo clasifica un error.** La función recibe el error ya formateado (`GraphQLFormattedError`) y decide por `extensions.code` y `path`, en este orden:

1. Si el código es `BAD_USER_INPUT` y **no hay `path`**, el error vino de la coerción de variables, antes de ejecutar → mensaje fijo de variables. Con `path` lo lanzó un resolver → se conserva.
2. Si el código es uno de los cinco esperados (`CODIGOS` de `errores.ts`) → se conserva el `message`.
3. Si es un código de petición de Apollo (`GRAPHQL_PARSE_FAILED`, `GRAPHQL_VALIDATION_FAILED`, `BAD_REQUEST`, `OPERATION_RESOLUTION_FAILURE`, `PERSISTED_QUERY_NOT_FOUND`, `PERSISTED_QUERY_NOT_SUPPORTED`) → se conserva el código y se usa su mensaje fijo de la tabla de mensajes (los tres últimos, «Solicitud inválida.»).
4. Cualquier otro caso → `INTERNAL_SERVER_ERROR` con «Error interno del servidor.».

Los códigos se comparan con las constantes de `ApolloServerErrorCode` (`@apollo/server/errors`) y de `CODIGOS`, no con textos sueltos. Alternativa descartada: distinguir por el texto del mensaje (por ejemplo, `startsWith('Variable "$')`). Depende de la redacción interna de graphql-js y se rompe con una actualización.

**Qué devuelve.** Un objeto nuevo con `message`, `locations` y `path` (si existen) y `extensions: { code }`. Así se cumple el «solo `code`» (CA-10 y CA-11) aunque una librería agregue claves. `locations` se conserva porque solo indica línea y columna del documento del propio cliente.

**Log.** Solo el caso 4 (no previsto) se registra con `console.error('[graphql]', …)`, con el error original (`unwrapResolverError(error)`), igual que `manejadorErrores` del TP4. Los errores de petición son errores del cliente y no se registran, para no llenar el log con ruido. El test del CA-5 espía `console.error`.

**Tipos.** `formatError` tiene el tipo `NonNullable<ApolloServerOptions<Contexto>['formatError']>`, sin `any` y con `import type` para `GraphQLFormattedError`.

**Validaciones con Zod.** No aplica: esta funcionalidad no recibe argumentos.

## Risks / Trade-offs

- **[Riesgo] Una regla de seguridad futura (por ejemplo, la profundidad, falla 27) que use `GRAPHQL_VALIDATION_FAILED` va a mostrar el mensaje genérico de validación.** → Si esa spec necesita un mensaje propio, usará `TOO_MANY_REQUESTS` (que se conserva) o se agregará su mensaje fijo a la tabla en un cambio de spec.
- **[Riesgo] Un resolver lanza `errorEntrada(...)` con la entrada del usuario dentro del mensaje.** → `formatError` no lo puede detectar. Lo cubren el contrato de `errores.ts`, la revisión de PR y `tests/seguridad/tp4-infra.test.ts` (errores sin HTML sin escapar).
- **[Trade-off] En desarrollo se pierde el mensaje detallado de graphql-js para depurar documentos mal escritos.** → Se acepta: el front usa operaciones constantes ya probadas, y los tests de resolvers verifican `extensions.code`, no el texto.
- **[Riesgo] Tests existentes que comparen el texto de un error de petición.** → Se revisó `tests/integracion/endpoint.test.ts`: CA-2 y CA-3 verifican solo el código y el HTTP, que no cambian.
