## Why

La funcionalidad 8 de la consigna pide `login`, `logout` y `yo` en GraphQL con la misma cookie de sesión del TP4. El sitio, el panel y la barra dependen de la sesión, y los tests de integración de los demás usan `login` para iniciar sesión. Además, en GraphQL una sola petición puede traer muchos `login` con alias (falla 26): el límite de intentos del TP4 (falla 12) tiene que contar cada intento de login, no cada petición HTTP.

## What Changes

- Se implementan `Mutation.login`, `Mutation.logout`, `Query.yo` y el campo `Usuario.usuario` en `src/graphql/resolvers/usuario.resolvers.ts`.
- La sesión se crea y se destruye con las mismas funciones del TP4 (`crearSesion`, `destruirSesion` y `limpiarCookieSesion` de `src/middleware/sesion.ts`), usando `ctx.req` y `ctx.res`.
- Se agrega `src/services/intentos.service.ts`, que cuenta los intentos fallidos por cuenta y por IP dentro del resolver de `login`.
- La entrada se valida con Zod en `src/graphql/validaciones/sesion.ts`.
- No cambian el esquema ni las rutas REST de autenticación, que siguen funcionando hasta el cierre.

## Capabilities

### New Capabilities

- `sesion`: inicio y cierre de sesión y usuario actual por GraphQL, con límite de intentos por intento.

### Modified Capabilities

Ninguna.

## Impact

- **Responsable**: Gian (Fase 2). Revisa Alejo.
- **Desbloquea**: el login del sitio, del panel y de la barra (Naza), y el helper `agenteGraphQL().iniciarSesion()` que ya usan los tests de integración.
- **Coordinación**: el tope de alias por operación (falla 26) es de Alejo en `seguridad.ts`. Esta spec asegura que cada alias de `login` cuente como un intento.
- **Comportamiento del TP4 que se conserva**: la cookie `sid` HttpOnly, SameSite=Lax y Secure en producción; la invalidación de la sesión en el servidor al salir; el mismo mensaje para usuario inexistente y contraseña incorrecta (falla 17); y los límites de 5 fallos por cuenta y 30 por IP en 15 minutos.
- **Archivos nuevos**: `src/services/intentos.service.ts`, `src/graphql/validaciones/sesion.ts`, `tests/unit/intentos.test.ts`, `tests/resolvers/sesion.test.ts`, `tests/integracion/sesion-cookie.test.ts`, `tests/seguridad/tp4-sesion.test.ts`.
- **Archivos modificados**: `src/graphql/resolvers/usuario.resolvers.ts`.
