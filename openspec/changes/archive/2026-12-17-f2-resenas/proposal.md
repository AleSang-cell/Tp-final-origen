## Why

La funcionalidad 7 de la consigna pide `resenas` público y `crearResena` para usuarios logueados, con texto de 1 a 500 caracteres y puntaje de 1 a 5. En el TP4 el autor era un campo libre del formulario; ahora sale de la sesión, así nadie puede firmar una reseña con el nombre de otro.

## What Changes

- Se implementan `Query.resenas`, `Mutation.crearResena` y los campos de `Resena` en `src/graphql/resolvers/resena.resolvers.ts`.
- La entrada se valida con Zod en `src/graphql/validaciones/resenas.ts`.
- Se **extiende** `comentarios.service` con `listarRecientes()`, que devuelve como máximo las 50 reseñas más nuevas (parte de la falla 28, pedido de Alejo). `listar` y `crear` no cambian, así que REST sigue igual. El esquema no cambia.

## Capabilities

### New Capabilities

- `resenas`: listado y alta de reseñas por GraphQL.

### Modified Capabilities

Ninguna.

## Impact

- **Responsable**: Gian (Fase 2). Revisa Alejo.
- **Depende de**: `f2-sesion` (para iniciar sesión en los tests).
- **Desbloquea**: la sección de reseñas del sitio (Naza).
- **Comportamiento del TP4 que se conserva**: las reseñas se guardan como texto y el sitio las pinta con `textContent` (falla de XSS almacenado corregida en el front); los límites se validan en el servidor.
- **Comportamiento que cambia**: el autor ya no lo elige el cliente, y el texto admite hasta 500 caracteres (antes 280), como pide la consigna.
- **Archivos nuevos**: `src/graphql/validaciones/resenas.ts`, `tests/unit/resenas-zod.test.ts`, `tests/resolvers/resenas.test.ts`, `tests/seguridad/tp4-resenas.test.ts`.
- **Archivos modificados**: `src/graphql/resolvers/resena.resolvers.ts` y `src/services/comentarios.service.ts`.
