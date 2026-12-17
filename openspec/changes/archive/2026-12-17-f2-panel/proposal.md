## Why

La consigna pide que el panel de administración funcione igual que en el TP4, pero hablando solo con GraphQL. El panel usa operaciones que el esquema de referencia no trae: alta, edición y baja de productos, cambio de contraseña e indicadores de ventas. La pieza 0.B las agregó al esquema; esta spec las implementa. **Si el grupo o la cátedra deciden sacarlas, este cambio se descarta.**

## What Changes

- Se implementan `crearProducto`, `actualizarProducto` y `eliminarProducto` en `src/graphql/resolvers/producto.resolvers.ts`.
- Se implementa `cambiarContrasena` en `src/graphql/resolvers/usuario.resolvers.ts`.
- Se implementa `resumenVentas` en `src/graphql/resolvers/admin.resolvers.ts`.
- La entrada se valida con Zod (`validaciones/catalogo.ts` y `validaciones/admin.ts`).
- Se reutilizan `catalogo.service` (`crear`, `actualizar`, `eliminar`) y `usuarios.cambiarPassword`. Se **extiende** `reportes.service` con `resumenVentas()`.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `catalogo`: agrega el ABM de productos.
- `administracion`: agrega el cambio de contraseña y el resumen de ventas.

## Impact

- **Responsable**: Gian (Fase 2). Revisa Alejo.
- **Depende de**: `f2-catalogo`, `f2-precio`, `f2-sesion` y `f2-admin`. Es lo último de la Fase 2.
- **Desbloquea**: las pantallas de productos, contraseña e indicadores del panel (Naza).
- **Comportamiento del TP4 que se conserva**: la baja de productos es lógica (`activo = false`), los nombres de producto no se repiten, la contraseña se guarda con bcrypt y todo exige el rol admin.
- **Comportamiento que se corrige**: los datos del producto se validan en el servidor (antes llegaban sin validar) y la contraseña nueva tiene un largo mínimo.
- **Archivos nuevos**: `tests/unit/panel-zod.test.ts`, `tests/resolvers/panel.test.ts`, `tests/seguridad/tp4-panel.test.ts`.
- **Archivos modificados**: `producto.resolvers.ts`, `usuario.resolvers.ts`, `admin.resolvers.ts`, `validaciones/catalogo.ts`, `validaciones/admin.ts` y `reportes.service.ts`.
