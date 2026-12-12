## 1. Spec

- [ ] 1.1 PR de esta spec aprobado por Alejo antes del primer test, con la decisión del grupo sobre estas operaciones.

## 2. Tests en rojo

- [ ] 2.1 `tests/unit/panel-zod.test.ts`: CA-4 a CA-6 y CA-12. Commit `test: operaciones del panel (rojo)`.
- [ ] 2.2 `tests/resolvers/panel.test.ts`: CA-2, CA-3, CA-7 a CA-11 y CA-15 a CA-17. Mismo commit.
- [ ] 2.3 `tests/seguridad/tp4-panel.test.ts`: CA-1, CA-13, CA-14 y CA-18. Mismo commit.

## 3. Implementación en verde

- [ ] 3.1 Validaciones de producto y contraseña (CA-4 a CA-6, CA-12).
- [ ] 3.2 `crearProducto`, `actualizarProducto` y `eliminarProducto` en `producto.resolvers.ts` (CA-1 a CA-10).
- [ ] 3.3 `cambiarContrasena` en `usuario.resolvers.ts` (CA-11 a CA-14).
- [ ] 3.4 `resumenVentas` en `reportes.service.ts` y `admin.resolvers.ts` (CA-15 a CA-18). Commit `feat: operaciones del panel (verde)`.

## 4. Cierre

- [ ] 4.1 `npm test`, `npm run test:seguridad`, `npm run typecheck` y `npm run check:security` en verde.
- [ ] 4.2 PR revisado por Alejo; archivar el cambio de OpenSpec al mergear.
