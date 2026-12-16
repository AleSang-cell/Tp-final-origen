# Tasks

## 1. Tests en rojo

- [x] 1.1 `tests/resolvers/pedidos-seguir.test.ts`: CA-1 a CA-7 con `ejecutar()` como anónimo, cliente, mozo, barista y admin

## 2. Implementación en verde

- [x] 2.1 `pedidos.service.ts`: `obtenerParaSeguimiento(id)` con consulta parametrizada (CA-1, CA-5, CA-6, CA-7)
- [x] 2.2 `pedido.resolvers.ts`: `Query.pedido` y campos de `Pedido` con traducción de estados (CA-1 a CA-4)

## 3. Cierre

- [x] 3.1 `npm test`, `npm run test:seguridad` y `npm run typecheck` en verde (queda en rojo solo el test legacy de `pg_roles`, anterior a esta fase; se avisa a Alejo)
- [x] 3.2 Archivar el cambio de OpenSpec al mergear el PR de la funcionalidad
