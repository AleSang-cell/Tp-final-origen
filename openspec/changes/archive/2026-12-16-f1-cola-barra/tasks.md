# Tasks

## 1. Tests en rojo

- [x] 1.1 `tests/unit/transiciones.test.ts`: CA-11 a CA-15 sobre la función pura (las 25 combinaciones)
- [x] 1.2 `tests/resolvers/pedidos-cola.test.ts`: CA-1 a CA-10 y CA-16 a CA-19 con anónimo, cliente, mozo, barista y admin
- [x] 1.3 `tests/seguridad/tp4-pedidos.test.ts`: CA-20

## 2. Implementación en verde

- [x] 2.1 `src/services/transiciones.ts` (CA-11 a CA-15)
- [x] 2.2 `pedidos.service.ts`: `listarCola` y `cambiarEstadoValidando` (CA-1 a CA-4, CA-10, CA-19, CA-20)
- [x] 2.3 `pedido.resolvers.ts`: query y mutación con `requiereRol` y límite con Zod (CA-5 a CA-9, CA-16 a CA-18)

## 3. Cierre

- [x] 3.1 `npm test`, `npm run test:seguridad` y `npm run typecheck` en verde (queda en rojo solo el test legacy de `pg_roles`, anterior a esta fase; se avisa a Alejo)
- [x] 3.2 Avisar a Naza que `barra.html` puede usar datos reales (hecho: `barra.js` ya usa `pedidos` y `cambiarEstadoPedido`)
- [x] 3.3 Archivar el cambio de OpenSpec al mergear
