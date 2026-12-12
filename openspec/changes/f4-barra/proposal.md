# Proposal

## Why

La barista necesita ver qué preparar primero sin cambiar de pestaña ni perder la posición de los pedidos en curso. El panel del TP4 no ofrece una cola con ítems y refresco automático.

## What Changes

- Agregar `/barra.html` para personal con una única consulta de pendientes y en preparación.
- Ordenar el conjunto por antigüedad, refrescar cada diez segundos y avanzar hasta LISTO según permisos.
- Reutilizar la sesión del TP4 y el cliente común de #14.

## Capabilities

### New Capabilities

- `cola-de-barra` — Consulta y avance de los pedidos activos desde la barra.

### Modified Capabilities

Ninguna.

## Impact

Naza se ocupa de `src/public/barra.html`, `src/public/js/barra.js`, los estilos y `tests/unit/front/barra.test.ts`. Alejo revisa y verifica los límites de la consulta. Kloster confirma #9 y los campos de pedidos. La sesión corresponde a Gian (#12).
