## 1. Spec

- [x] 1.1 PR de esta spec aprobado por Alejo antes del primer test.

## 2. Tests en rojo

- [x] 2.1 `tests/unit/resenas-zod.test.ts`: CA-4 a CA-6. Commit `test: reseñas (rojo)`.
- [x] 2.2 `tests/resolvers/resenas.test.ts`: CA-1 a CA-3, CA-7 y CA-10. Mismo commit.
- [x] 2.3 `tests/seguridad/tp4-resenas.test.ts`: CA-8 y CA-9. Mismo commit.

## 3. Implementación en verde

- [x] 3.1 `src/graphql/validaciones/resenas.ts` (CA-4 a CA-6, CA-9).
- [x] 3.2 `listarRecientes()` en `src/services/comentarios.service.ts` (CA-10).
- [x] 3.3 `resenas`, `crearResena` y campos de `Resena` en `src/graphql/resolvers/resena.resolvers.ts` (CA-1 a CA-8 y CA-10). Commit `feat: reseñas (verde)`.

## 4. Cierre

- [x] 4.1 `npm test`, `npm run test:seguridad` y `npm run typecheck` en verde.
- [x] 4.2 Ejemplo de `crearResena` en la fila del README de catálogo, sesión y administración. Hecho en `docs/operaciones/catalogo-sesion-admin.md` (PR #24); la fila del README enlaza ahí.
- [x] 4.3 PR revisado por Alejo; archivar el cambio de OpenSpec al mergear. Hecho: PR #18.
