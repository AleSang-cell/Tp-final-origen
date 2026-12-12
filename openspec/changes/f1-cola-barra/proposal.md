# Proposal

## Why

La funcionalidad 6 de la consigna reserva la cola de la barra al personal: listar los pedidos por estado y hacerlos avanzar solo con transiciones válidas. Es lo que necesita Naza para `barra.html` (pedidos `PENDIENTE` y `EN_PREPARACION` en una sola consulta, con botones para avanzar).

**Responsable:** Kloster (Fase 1).

## What Changes

- Se implementa `pedidos(mesaId, estado, limite)` (BARISTA, MOZO, ADMIN) y `cambiarEstadoPedido(id, estado)` (BARISTA, ADMIN). El esquema ya las declara (pieza 0.B): `schema.graphql` **no cambia**.
- Las transiciones válidas viven en el service: `PENDIENTE → EN_PREPARACION → LISTO → ENTREGADO`, y `CANCELADO` solo desde `PENDIENTE`.
- `limite` tiene máximo 50 (parte de la falla 28, cuyo costo documenta Alejo).

## Capabilities

### New Capabilities

- `pedidos`: esta spec agrega los requisitos de la cola y de las transiciones de estado.

### Modified Capabilities

Ninguna.

## Impact

- Archivos nuevos: `src/services/transiciones.ts`, `tests/unit/transiciones.test.ts`, `tests/resolvers/pedidos-cola.test.ts`.
- Archivos modificados (de Kloster): `pedido.resolvers.ts`, `pedidos.service.ts`, `validaciones/pedidos.ts`.
- Depende de `f1-pedidos-crear` (tabla de mesas y archivo de validaciones).
- Sin dependencias nuevas ni cambios de SDL.
