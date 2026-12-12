# Proposal

## Why

La funcionalidad 5 de la consigna pide que un cliente pueda seguir su pedido sin estar logueado: conocer el id alcanza. Naza lo necesita para la pantalla de seguimiento del sitio.

**Responsable:** Kloster (Fase 1).

## What Changes

- Se implementa la query `pedido(id: ID!): Pedido` en `src/graphql/resolvers/pedido.resolvers.ts`. El esquema ya la declara (pieza 0.B): `schema.graphql` **no cambia**.
- Se resuelven los campos `Pedido.estado`, `Pedido.items`, `Pedido.total` y `Pedido.creadoEn`, con la traducción de estados de `resolvers/enums.ts`.
- Se agrega en `pedidos.service.ts` una función de lectura nueva; `obtenerConItems()` de REST no cambia.

## Capabilities

### New Capabilities

- `pedidos`: esta spec agrega los requisitos de consulta de un pedido por id.

### Modified Capabilities

Ninguna.

## Impact

- Archivos nuevos: `tests/resolvers/pedidos-seguir.test.ts`.
- Archivos modificados (de Kloster): `src/graphql/resolvers/pedido.resolvers.ts`, `src/services/pedidos.service.ts`.
- Sin dependencias nuevas ni cambios de SDL.
