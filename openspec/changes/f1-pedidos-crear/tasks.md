# Tasks

## 1. Tests en rojo

- [ ] 1.1 `tests/unit/pedidos-zod.test.ts`: CA-5, CA-6, CA-7, CA-8, CA-9 contra `nuevoPedidoSchema` y `validar()`
- [ ] 1.2 `tests/resolvers/pedidos-crear.test.ts`: CA-1, CA-2, CA-3, CA-4, CA-10, CA-11, CA-12, CA-13 y CA-14 con `ejecutar()` como anónimo
- [ ] 1.3 `tests/seguridad/tp4-pedidos.test.ts`: CA-15 y CA-16 (inyección SQL y mensajes sin eco de la entrada)
- [ ] 1.4 `tests/unit/mesas.test.ts`: CA-17 (12 mesas) y CA-18 (REST sigue creando con `mesa` en texto)

## 2. Implementación en verde

- [ ] 2.1 `docker/initdb/01-esquema.sql`: tabla `mesas` (1 a 12) y `pedidos.mesa_id` nullable (CA-17, CA-18)
- [ ] 2.2 `src/graphql/validaciones/pedidos.ts`: `nuevoPedidoSchema` (CA-5 a CA-9)
- [ ] 2.3 `src/services/mesas.service.ts` y `crearDesdeGraphQL` en `pedidos.service.ts`, con transacción (CA-1 a CA-4, CA-11 a CA-16)
- [ ] 2.4 `pedido.resolvers.ts` (`crearPedido`) y `mesa.resolvers.ts` (`Pedido.mesa`) (CA-1, CA-3)

## 3. Cierre

- [ ] 3.1 `npm test`, `npm run test:seguridad` y `npm run typecheck` en verde
- [ ] 3.2 Archivar el cambio de OpenSpec al mergear el PR de la funcionalidad
- [ ] 3.3 Anotar en el PR si `BEGIN`/`ROLLBACK` o `ADD COLUMN IF NOT EXISTS` no funcionan en pg-mem
