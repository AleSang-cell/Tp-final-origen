## 1. Spec

- [x] 1.1 PR de esta spec aprobado por Alejo antes del primer test.

## 2. Tests en rojo

- [x] 2.1 `tests/unit/admin-zod.test.ts`: CA-7, CA-11 y CA-12. Commit `test: administración (rojo)`.
- [x] 2.2 `tests/unit/conexion.test.ts`: CA-13 a CA-15. Mismo commit.
- [x] 2.3 `tests/resolvers/admin.test.ts`: CA-3 a CA-6 y CA-8 a CA-10. Mismo commit.
- [x] 2.4 `tests/seguridad/tp4-admin.test.ts`: CA-1, CA-2, CA-13 y CA-14. Mismo commit.

## 3. Implementación en verde

- [x] 3.1 `src/graphql/validaciones/admin.ts` (CA-7, CA-11, CA-12).
- [x] 3.2 `src/services/conexion.service.ts` (CA-13 a CA-15).
- [x] 3.3 `ventasPorOrigen` en `src/services/reportes.service.ts` (CA-8 a CA-10).
- [x] 3.4 Las cuatro operaciones en `src/graphql/resolvers/admin.resolvers.ts` (CA-1 a CA-14). Commit `feat: administración (verde)`.

## 4. Cierre

- [x] 4.1 `npm test`, `npm run test:seguridad`, `npm run typecheck` y `npm run check:security` en verde.
- [x] 4.2 Ejemplos de `usuarios`, `cambiarRol` y `reportePorOrigen` en la fila del README de catálogo, sesión y administración. Hecho en `docs/operaciones/catalogo-sesion-admin.md` (PR #24); la fila del README enlaza ahí.
- [x] 4.3 PR revisado por Alejo; archivar el cambio de OpenSpec al mergear. Hecho: PR #20.
