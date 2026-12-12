# Proposal

## Why

Para comparar la carga del listado y el cambio de estado se necesita repetir en el panel migrado las mismas acciones que se midieron en el TP4, con evidencia separada por acción.

## What Changes

- Definir dos registros reproducibles con rol ADMIN, sesión previa y caché deshabilitada.
- Validar los conteos contra las capturas y conservar intacta la referencia REST de `431a478`.
- Comparar caché, códigos HTTP y GraphQL, archivos y peticiones por acción.

## Capabilities

### New Capabilities

- `medicion-de-pedidos` — Comparación reproducible de solicitudes de la pantalla de pedidos.

### Modified Capabilities

Ninguna.

## Impact

Naza mantiene `REST-VS-GRAPHQL.md`, `docs/mediciones/` y la verificación de evidencia en `tests/unit/front/medicion.test.ts`. Alejo revisa. El PR de esta spec no registra resultados anticipados.
