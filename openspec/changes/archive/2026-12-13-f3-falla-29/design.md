# Design

## Context

`montarGraphQL()` arma la cadena `express.json()` → `expressMiddleware(servidor)`. Con `f3-csrf`, antes de esa cadena se suma `verificarOrigenGraphQL`. `crearServidorApollo()` no fija `allowBatchedHttpRequests`.

Se probó a mano con Apollo 4.13:

| Configuración | 500 `login` en un arreglo | `[{…}]` (1 operación) | `[]` | objeto |
|---|---|---|---|---|
| por defecto | 400 «Operation batching disabled.» | 400 | 400 | 200 |
| `allowBatchedHttpRequests: true` | **200, 500 ejecuciones** | 200 | 400 | 200 |

Sin `includeStacktraceInErrorResponses: false`, el rechazo de Apollo traía `stacktrace` con `BadRequestError`. El proyecto ya lo fija en `false`, y `f3-errores` deja solo `code`. Ver proposal.md (Why) para la motivación.

## Goals / Non-Goals

**Goals:**

- Rechazo propio de lotes, independiente de Apollo y con mensaje en castellano.
- `allowBatchedHttpRequests: false` explícito.

**Non-Goals:**

- El límite de alias por operación y el conteo de `login` por intento (falla 26).
- Un máximo de 5 operaciones por lote: el grupo eligió deshabilitar el batching.
- Los lotes enviados por `GET`: no existen. Un `GET` lleva una sola consulta en la URL.

## Decisions

**Middleware propio antes de Apollo.** `seguridad.ts` exporta `rechazarLotes(req, res, next)`. Si `Array.isArray(req.body)`, responde 400 con el error de la spec y no llama a `next()`. Si no, sigue. En `montarGraphQL()` la cadena queda `verificarOrigenGraphQL`, `express.json()`, `rechazarLotes` y `expressMiddleware`.

- Va después de `express.json()` porque necesita el cuerpo ya parseado.
- Un cuerpo `text/plain` con un arreglo no se parsea, así que llega a Apollo como objeto vacío y lo rechaza `csrfPrevention`.

Por qué un middleware además de la opción de Apollo:
- El rechazo y su mensaje quedan en código del grupo, con un test que falla hasta que se escribe (TDD real).
- Si alguien activa `allowBatchedHttpRequests` para probar algo, el middleware sigue cortando.
- No depende de la redacción en inglés de Apollo.

Alternativa descartada: solo `allowBatchedHttpRequests: false` más tests de regresión. Funciona igual, pero no tiene un commit en rojo, y la protección queda en una sola opción.

**`allowBatchedHttpRequests: false` explícito.** Una línea en `crearServidorApollo()`. Es la segunda capa y deja la intención escrita donde un lector de Apollo la busca.

**Helper de respuesta común.** `seguridad.ts` exporta `responderErrorGraphQL(res, status, mensaje, codigo)`, que escribe `{ errors: [{ message, extensions: { code } }] }`. Lo usan `rechazarLotes` y `verificarOrigenGraphQL` (`f3-csrf`), así las dos respuestas tienen exactamente el formato que lee el cliente de Naza. Como estas respuestas no pasan por Apollo, tampoco pasan por `formatError`: el mensaje ya es fijo y en castellano, y `extensions` solo tiene `code`.

Si `f3-csrf` se implementa antes, este cambio reemplaza su `res.status().json()` por el helper en el commit `refactor:`. Si se implementa después, lo usa directamente.

**Tests.** `tests/integracion/batching.test.ts` usa Supertest contra la app real (`agenteGraphQL()`). CA-1 a CA-3 fallan en rojo, porque hoy el mensaje es el de Apollo en inglés. CA-4 y CA-5 cubren que no se rompa nada.

**Validaciones con Zod.** No aplica: el middleware solo mira si el cuerpo es un arreglo. Validar la forma de la operación es trabajo de Apollo.

## Risks / Trade-offs

- **[Riesgo] Un cliente futuro (por ejemplo, Apollo Client con `BatchHttpLink`) espera poder mandar lotes.** → El front del proyecto no lo hace. Si se necesitara, se cambia esta spec con un máximo explícito.
- **[Trade-off] Dos lugares rechazan lo mismo (el middleware y Apollo).** → Es intencional, como defensa en profundidad. El test cubre el middleware, que es el primero en actuar.
- **[Riesgo] Un arreglo enorme se parsea antes de rechazarse.** → Lo acota el límite de 100 KB del cuerpo (falla 32), que actúa en `express.json()`.
