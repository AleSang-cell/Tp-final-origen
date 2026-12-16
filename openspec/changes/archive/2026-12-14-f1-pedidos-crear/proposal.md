# Proposal

## Why

Hoy un pedido se crea por una ruta REST sin validación de entrada (falla 9 del TP4 corregida solo en la capa de rutas). La funcionalidad 4 de la consigna pide `crearPedido` en GraphQL: `mesaId` opcional, entre 1 y 20 ítems, cantidades de 1 a 20, total calculado en el servidor y estado inicial `PENDIENTE`. Es lo primero que necesita Naza para el carrito y para la pantalla de la barra, y es la base de las demás funcionalidades de la Fase 1.

**Responsable:** Kloster (Fase 1).

## What Changes

- Se implementa la mutación `crearPedido(input: NuevoPedidoInput!): Pedido!` en `src/graphql/resolvers/pedido.resolvers.ts`. El esquema ya la declara (pieza 0.B): no se modifica `schema.graphql`.
- La entrada se valida con Zod en `src/graphql/validaciones/pedidos.ts`; un error de Zod se convierte en `BAD_USER_INPUT` con `validar()`.
- El resolver delega en `services/pedidos.service.ts` (se **extiende** con una función nueva; la firma que usa REST no cambia).
- Se agrega la tabla `mesas` (1 a 12) y la columna `pedidos.mesa_id` nullable con clave foránea. La columna vieja `pedidos.mesa` (texto) se conserva hasta el cierre, para que REST siga funcionando («expandir, no romper»).
- Se agrega `src/graphql/resolvers/mesa.resolvers.ts` solo lo mínimo para resolver `Pedido.mesa` con la mesa asociada (`numero`). La autorización de `Mesa.pedidos` es de la spec de la falla 30.

## Capabilities

### New Capabilities

- `pedidos`: creación de pedidos por GraphQL (esta spec). Las specs de seguimiento, cola de la barra, N+1 y falla 30 agregan requisitos a la misma capacidad.

### Modified Capabilities

Ninguna.

## Impact

- Archivos nuevos: `src/graphql/validaciones/pedidos.ts`, `src/services/mesas.service.ts`, `tests/unit/pedidos-zod.test.ts`, `tests/resolvers/pedidos-crear.test.ts`, `tests/seguridad/tp4-pedidos.test.ts` (la parte de `crearPedido`).
- Archivos modificados (todos del dueño Kloster): `src/graphql/resolvers/pedido.resolvers.ts`, `src/graphql/resolvers/mesa.resolvers.ts`, `src/services/pedidos.service.ts`, `docker/initdb/01-esquema.sql`.
- Sin dependencias nuevas.
- `src/graphql/schema.graphql` **no cambia**.
