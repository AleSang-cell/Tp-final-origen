# Proposal

## Why

Falla 30 de la consigna (autorización por campo ausente): `pedido(id)` es público y `Pedido.mesa` también, así que por la relación `pedido { mesa { pedidos } }` un anónimo llegaría a los pedidos de toda la mesa, que en la query raíz `pedidos` están reservados al personal.

**Responsable:** Kloster (Fase 1).

## What Changes

- El field resolver `Mesa.pedidos` exige rol BARISTA, MOZO o ADMIN, antes de tocar el loader.
- `Pedido.mesa` sigue público (el cliente ve su número de mesa).
- Se completa la sección de la falla 30 en `SEGURIDAD-GRAPHQL.md`.

## Capabilities

### New Capabilities

- `pedidos`: esta spec agrega el requisito de autorización por campo.

### Modified Capabilities

Ninguna.

## Impact

- Archivos nuevos: `tests/seguridad/falla-30.test.ts`.
- Archivos modificados: `mesa.resolvers.ts` (de Kloster) y `SEGURIDAD-GRAPHQL.md` (solo la sección 30).
- Depende de `f1-pedidos-seguir` y `f1-sin-n-mas-1`. Sin cambios de SDL.
