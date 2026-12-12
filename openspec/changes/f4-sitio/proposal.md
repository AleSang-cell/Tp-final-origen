# Proposal

## Why

Quien compra en el sitio necesita encontrar productos, enviar el carrito sin perderlo ante un error y volver a consultar el pedido. El TP4 ya conserva el carrito local y permite leer reseñas.

## What Changes

- Migrar menú y filtros, pedido y seguimiento por número en etapas independientes.
- Incorporar sesión y publicar reseñas con el autor de la sesión. Mantener el catálogo, la compra y la lectura de reseñas abiertos al público.
- Usar operaciones nombradas del cliente del PR #14, con variables y mensajes como texto.

## Capabilities

### New Capabilities

- `sitio-publico` — Compra, seguimiento y reseñas desde la página pública.

### Modified Capabilities

Ninguna.

## Impact

Naza trabaja en `src/public/index.html`, `src/public/js/app.js`, estilos de la página y `tests/unit/front/sitio.test.ts`. Alejo revisa. Gian provee catálogo, sesión y reseñas (#12). Kloster provee alta y consulta de pedidos (#7 y #8).
