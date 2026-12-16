# Tasks

## 1. Tests en rojo

- [x] 1.1 `tests/seguridad/falla-30.test.ts`: CA-1 a CA-5

## 2. Implementación en verde

- [x] 2.1 `mesa.resolvers.ts`: `requiereRol` en `Mesa.pedidos` antes del loader (CA-1 a CA-4, sin afectar CA-5)

## 3. Cierre

- [x] 3.1 `npm test`, `npm run test:seguridad` y `npm run typecheck` en verde (queda en rojo solo el test legacy de `pg_roles`, anterior a esta fase; se avisa a Alejo)
- [x] 3.2 Observar la falla a mano en localhost y completar la sección 30 de `SEGURIDAD-GRAPHQL.md`
- [x] 3.3 Archivar el cambio de OpenSpec al mergear
