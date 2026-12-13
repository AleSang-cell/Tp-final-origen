## 1. Spec

- [ ] 1.1 PR de esta spec aprobado por Alejo antes del primer test.

## 2. Tests en rojo

- [ ] 2.1 `tests/unit/precio.test.ts`: CA-1, CA-2, CA-3, CA-5 y CA-6, sobre `calcularPrecio()` y el resolver `Producto.precio`. Commit `test: precio del dominio (rojo)`.
- [ ] 2.2 `tests/resolvers/productos-precio.test.ts`: CA-1, CA-4 y CA-6. Mismo commit.

## 3. Implementación en verde

- [ ] 3.1 `Producto.precio` en `src/graphql/resolvers/producto.resolvers.ts`. Commit `feat: precio del dominio (verde)`.

## 4. Cierre

- [ ] 4.1 `npm test` y `npm run typecheck` en verde.
- [ ] 4.2 PR revisado por Alejo; archivar el cambio de OpenSpec al mergear.
