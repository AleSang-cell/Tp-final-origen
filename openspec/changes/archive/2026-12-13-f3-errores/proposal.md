# Proposal

## Why

Hoy Apollo devuelve los errores tal como los arma quien los lanza. Si un service falla con un error de PostgreSQL, el `message` puede llevar SQL, nombres de tablas o rutas internas al cliente (fallas 21 y 22 del TP4). Además, los mensajes que arman graphql-js y Apollo para documentos mal escritos o variables mal tipadas están en inglés y pueden repetir texto enviado por el usuario, por ejemplo `Unexpected string "<script>…"` (fallas 5 a 7 del TP4). La consigna pide un `formatError` que oculte el detalle interno, mensajes en castellano aptos para mostrarse tal cual, y un test unitario que lo cubra.

**Responsable:** Alejo (Fase 3). **Revisa:** Naza.

## What Changes

- Se agrega un `formatError` a la configuración de Apollo, que se aplica a todas las respuestas de `/graphql` y también a los tests de resolvers.
- Los cinco errores esperados del contrato (`BAD_USER_INPUT`, `NOT_FOUND`, `UNAUTHENTICATED`, `FORBIDDEN` y `TOO_MANY_REQUESTS`) llegan al cliente con su mensaje y su código, sin cambios.
- Todo error no previsto (una excepción de un service, un error de la base o un código desconocido) sale como `INTERNAL_SERVER_ERROR` con un mensaje genérico en castellano. El detalle real queda solo en el log del servidor.
- Los errores de la petición que arman graphql-js y Apollo (parseo, validación contra el esquema, variables inválidas y petición mal formada) conservan su código, pero su mensaje se reemplaza **en todos los entornos** por un texto fijo en castellano que no repite la entrada.
- Ningún error expone `stacktrace` ni otras claves en `extensions`: solo `code`.

**Comportamiento del TP4 que se conserva:** el middleware `manejadorErrores` de REST ya respondía con mensajes fijos («Solicitud inválida.», «Error interno del servidor.») y registraba el detalle en el log. GraphQL adopta la misma regla. Las rutas REST no cambian.

## Capabilities

### New Capabilities

- `errores-graphql`: cómo la API GraphQL presenta sus errores al cliente. Cubre qué mensajes y códigos llegan, qué se oculta y qué queda en el log.

### Modified Capabilities

Ninguna.

## Impact

- **Archivo nuevo:** `src/graphql/seguridad.ts` (de Alejo), con `formatError` y los mensajes fijos.
- **Archivo modificado:** `src/graphql/servidor.ts` (de Alejo desde la pieza 0.C). Registra `formatError` en `crearServidorApollo()`.
- **Tests nuevos:** `tests/unit/format-error.test.ts` (unitario) y `tests/integracion/errores.test.ts` (por HTTP).
- **Sin dependencias nuevas** y sin cambios en `schema.graphql` ni en `errores.ts`, que siguen congelados.
- **Otros integrantes:** los mensajes de los errores esperados no cambian, así que los tests de Kloster y Gian no se ven afectados. El cliente de Naza (`f4-cliente`) recibe siempre mensajes en castellano y aptos para `textContent`. La falla 31 («Did you mean…») queda cubierta en la práctica, porque los mensajes de validación pasan a ser fijos; su spec solo verificará el comportamiento con `NODE_ENV=production`.
