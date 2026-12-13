# Design

## Context

`montarGraphQL()` usa `express.json()` sin opciones, así que rige su valor por defecto de 100 KB. Cuando ese parser rechaza un cuerpo, llama a `next(err)`. Apollo no lo ve: el error recorre la app hasta `manejadorErrores` de `src/middleware/errores.ts`, el manejador de REST del TP4.

Se probó a mano contra `src/app.ts` real (`NODE_ENV=test`):

| Caso | Respuesta actual |
|---|---|
| 90 KB | 200 |
| 200 KB y 5 MB | 413 `{"error":"Solicitud inválida."}` |
| gzip de 274 bytes que se expande a 200 KB | 413 `{"error":"Solicitud inválida."}` |
| deflate de 200 KB | 413 `{"error":"Solicitud inválida."}` |
| JSON roto | 400 `{"error":"Solicitud inválida."}` |
| `Content-Encoding: br` | 415 `{"error":"Solicitud inválida."}` |

Un primer intento con Supertest dio 400 en el caso gzip. Supertest serializa el `Buffer` comprimido como JSON y el descompresor falla. Con `http` puro se obtuvo el 413 correcto. Ver proposal.md (Why) para la motivación.

## Goals / Non-Goals

**Goals:**

- El límite explícito en una constante.
- Rechazos del cuerpo con formato GraphQL y mensajes fijos.

**Non-Goals:**

- El límite de 1 MB de `/api` (REST), que desaparece en la limpieza.
- Limitar la cantidad de tokens o la complejidad del documento: lo cubren la profundidad, el costo y los alias (fallas 26 a 28).
- Rate limiting global por IP.

## Decisions

**Constante `LIMITE_CUERPO_GRAPHQL = '100kb'`** en `seguridad.ts`. `montarGraphQL()` usa `express.json({ limit: LIMITE_CUERPO_GRAPHQL })`. El número queda en un solo lugar, cerca de los demás límites de seguridad, y lo cita el mensaje del CA-1.

Se deja `inflate` en su valor por defecto (`true`). Rechazar los cuerpos comprimidos no hace falta, porque el límite ya cuenta el tamaño descomprimido (CA-3), y no hay razón para romper a un cliente que comprima.

**Manejador de errores del cuerpo en la cadena de `/graphql`.** `seguridad.ts` exporta `manejarErroresCuerpo(err, req, res, next)`, con cuatro parámetros, para que Express lo reconozca como manejador de errores. Se agrega al final de la cadena de `app.use('/graphql', …)`. Así atrapa lo que lanza `express.json()` antes de que llegue a `manejadorErrores` de REST.

- Reconoce los errores del parser por su propiedad `type` (los de body-parser traen `type` y `status`), comprobada sin `any` con un type guard.
  - `entity.too.large` → 413 con el mensaje del límite.
  - `entity.parse.failed` → 400 con el mensaje de JSON inválido.
  - Cualquier otro `type` con `status` 4xx → ese status y «Solicitud inválida.».
- Lo que no sea un error del parser se pasa con `next(err)` al manejador global, que sigue respondiendo un 500 genérico.
- Responde con `responderErrorGraphQL` (de `f3-falla-29`), así todos los rechazos fuera de Apollo tienen el mismo formato.
- Registra en el log solo `type` y `status`, sin el cuerpo.

Alternativas descartadas:
- Manejar estos errores dentro de `manejadorErrores` de REST. Ese archivo se va con la limpieza, y mezclaría formatos de dos APIs.
- Usar un plugin de Apollo. Estos errores ocurren antes de que Apollo reciba la petición.

**Tests.** `tests/integracion/tamano.test.ts` usa Supertest contra la app real para CA-1, CA-2 y CA-4 a CA-8.

- Para el CA-3, el cuerpo comprimido se manda crudo, con `.serialize((cuerpo) => cuerpo)` en Supertest o con `node:http`, para que no se convierta a JSON.
- Los cuerpos se arman con un comentario GraphQL (`# xxx…`), que el parser ignora, así el tamaño no depende de campos del esquema.

**Validaciones con Zod.** No aplica: no hay argumentos nuevos.

## Risks / Trade-offs

- **[Riesgo] Un documento legítimo supera los 100 KB.** → Las operaciones del front son constantes de pocos cientos de bytes. Las variables también viajan en el cuerpo: una reseña de 500 caracteres o un pedido de 20 ítems quedan muy por debajo.
- **[Riesgo] El manejador atrapa un error que no es del parser y lo responde como 4xx.** → Solo actúa si el error trae un `type` de body-parser y un `status` 4xx. Todo lo demás sigue al manejador global.
- **[Dependencia] `responderErrorGraphQL` viene de `f3-falla-29`.** → Si esta falla se implementa antes, el helper se crea acá con la misma firma, y la 29 lo reusa.
