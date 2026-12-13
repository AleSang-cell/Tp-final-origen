# Proposal

## Why

Quien compra en el sitio necesita encontrar productos, enviar el carrito sin perderlo ante un error y volver a consultar el pedido. El TP4 ya conserva el carrito local y permite leer reseñas.

## What Changes

- Migrar primero menú y filtros, sesión y reseñas. Mantener el carrito y el envío del TP4 hasta integrar las operaciones de pedidos de Kloster.
- Incorporar sesión y publicar reseñas con el autor de la sesión. Mantener el catálogo, la compra y la lectura de reseñas abiertos al público.
- Usar operaciones nombradas del cliente del PR #14, con variables y mensajes como texto.

## Capabilities

### New Capabilities

- `sitio-publico` — Compra, seguimiento y reseñas desde la página pública.

### Modified Capabilities

Ninguna.

## Impact

Naza trabaja en `src/public/index.html`, `src/public/js/app.js`, estilos de la página y `tests/unit/front/sitio.test.ts`. Alejo revisa. Con el cliente #14 ya integrado, el catálogo (#16 y #23), la sesión (#17) y las reseñas (#18) se pueden migrar tras aprobar e integrar esta spec. El alta y el seguimiento dependen de los resolvers de Kloster para #7 y #8.
