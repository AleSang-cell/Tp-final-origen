# Design

## Context

`loaders.ts` es un stub vacío y `contexto.ts` ya llama a `crearLoaders()` en cada petición. `db.ts` cuenta las consultas (pieza 0.C).

## Goals / Non-Goals

**Goals:** a lo sumo 4 consultas para pedidos con ítems, productos y mesas.

**Non-Goals:** caché entre peticiones, límites de profundidad y costo (Alejo), autorización (`f1-falla-30`).

## Decisions

**Cuatro loaders:**

| Loader | Clave | Consulta |
|---|---|---|
| `itemsPorPedido` | id de pedido | `pedido_items WHERE pedido_id = ANY($1)` |
| `productoPorId` | id de producto | `productos WHERE id = ANY($1)` |
| `mesaPorId` | id de mesa | `mesas WHERE id = ANY($1)` |
| `pedidosPorMesa` | id de mesa | `pedidos WHERE mesa_id = ANY($1)` |

**El filtro `estado` de `Mesa.pedidos`** se aplica en memoria sobre el resultado del lote: una sola consulta aunque haya alias con estados distintos.

**Las consultas van en `lotes.service.ts`**, no en `catalogo.service.ts` (es de Gian). Los resolvers no escriben SQL.

**Orden.** Cada loader reordena las filas según las claves; si falta una, devuelve `null` o lista vacía.

**Máximo por mesa.** `Mesa.pedidos` devuelve a lo sumo 50 por mesa (falla 28), recortado después del filtro.

**El test cuenta** reiniciando `contadorConsultas` justo antes de la operación, para que los datos de prueba no sumen.

## Risks / Trade-offs

- **`= ANY($1)` en pg-mem** devuelve vacío sobre columnas indexadas. Se usa `(col = ANY($1::int[])) IS TRUE`, que es SQL válido en ambos; en PostgreSQL real esa forma no usa el índice, aceptable con este volumen. No se arman listas `IN (...)` porque `check:security` prohíbe `${...}` en SQL.
- `pedidosPorMesa` trae todos los pedidos de la mesa y recorta en memoria: con mucho historial conviene paginar en SQL.
- El «4 o menos» supone que la sesión no consulta la base; si lo hiciera, el test lo mostraría y habría que corregir esta spec antes que el test.
