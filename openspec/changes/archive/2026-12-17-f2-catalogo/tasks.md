## 1. Spec

- [x] 1.1 PR de esta spec aprobado por Alejo antes del primer test.

## 2. Tests en rojo

- [x] 2.1 `tests/unit/catalogo-zod.test.ts`: CA-9 a CA-12 y CA-16. Commit `test: catálogo con filtros (rojo)`.
- [x] 2.2 `tests/resolvers/productos.test.ts`: CA-1 a CA-8, CA-13 a CA-15, CA-17 y CA-18. Mismo commit.
- [x] 2.3 `tests/seguridad/tp4-catalogo.test.ts`: CA-19 y CA-20. Mismo commit.

## 3. Implementación en verde

- [x] 3.1 `src/graphql/validaciones/catalogo.ts` (CA-9 a CA-12, CA-16).
- [x] 3.2 `precioMax`, `limite` y `obtenerActivo` en `src/services/catalogo.service.ts` (CA-5, CA-8, CA-15).
- [x] 3.3 `Query.productos`, `Query.producto` y campos de `Producto` en `src/graphql/resolvers/producto.resolvers.ts` (CA-1 a CA-20). Commit `feat: catálogo con filtros (verde)`.

## 4. Cierre

- [x] 4.1 `npm test`, `npm run test:seguridad`, `npm run typecheck` y `npm run check:security` en verde.
- [x] 4.2 Ejemplo de `productos` con filtros en la fila del README «Ejemplos de operaciones de catálogo, sesión y administración».
- [x] 4.3 PR revisado por Alejo; archivar el cambio de OpenSpec al mergear. Hecho: PR #16.
