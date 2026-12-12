## Why

La funcionalidad 3 de la consigna pide que `Producto.precio` salga de la regla de dominio `calcularPrecio()` (gramos por precio por gramo, más precio base) y no de un valor guardado ni de la entrada del cliente. El precio lo muestran el menú, el carrito y el panel, y el pedido lo usa para calcular los subtotales.

## What Changes

- Se implementa el field resolver `Producto.precio` en `src/graphql/resolvers/producto.resolvers.ts`, que llama a `calcularPrecio()` con la fila del producto y devuelve un entero.
- Se agregan tests unitarios de `calcularPrecio()` con los precios de la consigna.
- No cambian `src/catalogo.ts`, los services ni el esquema.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `catalogo`: agrega el requisito del precio de dominio (la capacidad la crea `f2-catalogo`).

## Impact

- **Responsable**: Gian (Fase 2). Revisa Alejo.
- **Depende de**: `f2-catalogo` (mismo archivo de resolvers).
- **Comportamiento del TP4 que se conserva**: la misma regla de precio de `src/catalogo.ts`.
- **Archivos nuevos**: `tests/unit/precio.test.ts`, `tests/resolvers/productos-precio.test.ts`.
- **Archivos modificados**: `src/graphql/resolvers/producto.resolvers.ts`.
