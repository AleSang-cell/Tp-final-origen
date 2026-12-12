# Proposal

## Why

La funcionalidad 10 de la consigna exige que una consulta de 20 pedidos con sus productos y sus mesas no haga una consulta SQL por ítem. Se resuelve con DataLoader y se demuestra con un test que cuenta las consultas.

**Responsable:** Kloster (Fase 1).

## What Changes

- `src/graphql/loaders.ts` deja de ser un stub: `productoPorId`, `mesaPorId`, `itemsPorPedido` y `pedidosPorMesa`, creados en cada petición.
- `src/services/lotes.service.ts` (nuevo): consultas por lote parametrizadas.
- Los field resolvers de `Pedido`, `ItemPedido` y `Mesa` usan los loaders. El contrato no cambia.

## Capabilities

### New Capabilities

- `pedidos`: esta spec agrega el requisito de rendimiento.

### Modified Capabilities

Ninguna.

## Impact

- Archivos nuevos: `src/services/lotes.service.ts`, `tests/integracion/n-mas-1.test.ts`.
- Archivos modificados (de Kloster): `loaders.ts`, `pedido.resolvers.ts`, `mesa.resolvers.ts`.
- Depende de `f1-pedidos-crear` y `f1-cola-barra`.
- `dataloader` ya está instalado por la pieza 0.A. Sin cambios de SDL.
