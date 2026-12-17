## Why

La funcionalidad 9 de la consigna pide las operaciones de administración en GraphQL, solo para el rol ADMIN: `usuarios`, `cambiarRol`, `reportePorOrigen` y `probarConexion`. Son las que más fallas tuvieron en el TP4 (escalada de privilegios, inyección SQL con UNION en el reporte e inyección de comandos en la prueba de conexión), así que la versión GraphQL tiene que conservar todas esas correcciones.

## What Changes

- Se implementan `Query.usuarios`, `Query.reportePorOrigen`, `Mutation.cambiarRol` y `Mutation.probarConexion` en `src/graphql/resolvers/admin.resolvers.ts`. Las cuatro exigen el rol ADMIN con `requiereRol`.
- Se agrega `src/services/conexion.service.ts` con la prueba de conexión del TP4 (lista blanca y `spawn` sin shell), que hoy vive dentro de `admin.routes.ts`. La ruta REST queda igual hasta el cierre.
- Se **extiende** `src/services/reportes.service.ts` con `ventasPorOrigen({ desde, hasta })`. Las funciones que usa REST no cambian.
- La entrada se valida con Zod en `src/graphql/validaciones/admin.ts`. El esquema no cambia.

## Capabilities

### New Capabilities

- `administracion`: operaciones de administración por GraphQL. La spec `f2-panel` agrega requisitos a la misma capacidad.

### Modified Capabilities

Ninguna.

## Impact

- **Responsable**: Gian (Fase 2). Revisa Alejo.
- **Depende de**: `f2-sesion` (para iniciar sesión en los tests de integración).
- **Desbloquea**: el panel de administración (Naza).
- **Comportamiento del TP4 que se conserva**: rol admin obligatorio (falla 18), nadie cambia su propio rol (falla 19), roles validados contra la lista de roles, reporte con consulta parametrizada (falla 3), y prueba de conexión con lista blanca y sin shell (fallas 22 y 23).
- **Comportamiento que cambia**: el reporte pasa a agrupar por origen con un rango de fechas, como pide el esquema, y deja de contar los pedidos cancelados.
- **Archivos nuevos**: `src/services/conexion.service.ts`, `src/graphql/validaciones/admin.ts`, `tests/unit/admin-zod.test.ts`, `tests/unit/conexion.test.ts`, `tests/resolvers/admin.test.ts`, `tests/seguridad/tp4-admin.test.ts`.
- **Archivos modificados**: `src/graphql/resolvers/admin.resolvers.ts`, `src/services/reportes.service.ts`.
