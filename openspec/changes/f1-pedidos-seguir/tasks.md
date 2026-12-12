# Tasks

## 1. Tests en rojo

- [ ] 1.1 `tests/resolvers/pedidos-seguir.test.ts`: CA-1 a CA-7 con `ejecutar()` como anónimo, cliente, mozo, barista y admin

## 2. Implementación en verde

- [ ] 2.1 `pedidos.service.ts`: `obtenerParaSeguimiento(id)` con consulta parametrizada (CA-1, CA-5, CA-6, CA-7)
- [ ] 2.2 `pedido.resolvers.ts`: `Query.pedido` y campos de `Pedido` con traducción de estados (CA-1 a CA-4)

## 3. Cierre

- [ ] 3.1 `npm test`, `npm run test:seguridad` y `npm run typecheck` en verde
- [ ] 3.2 Archivar el cambio de OpenSpec al mergear el PR de la funcionalidad
