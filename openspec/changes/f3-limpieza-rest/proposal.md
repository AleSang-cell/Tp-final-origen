## Why

El sitio, el panel y la barra ya usan solo GraphQL, pero la API REST del TP4 sigue montada. Son dos entradas a los mismos datos, y la vieja no controla roles en pedidos, reseñas ni reportes: cualquiera puede listar los pedidos de todas las mesas o borrar una reseña. La consigna pide que quede una sola API.

Los reemplazos que faltaban ya están en `main`: `f3-tp4-infra` (#59) y `f3-check-security` (#60).

## What Changes

- **BREAKING**: se borran las siete rutas REST (`admin`, `auth`, `comentarios`, `debug`, `pedidos`, `productos` y `reportes`). Quedan `GET /api/salud`, `GET /api/csrf-token` y `POST /api/admin/imagenes`. El resto de `/api` responde 404 con cualquier método.
- El token anti-CSRF se acepta solo en la cabecera `X-CSRF-Token`. El campo `_csrf` del cuerpo y de la URL lo usaban solo los tests legacy.
- **Se corrige el límite de intentos de `login`**: con peticiones simultáneas deja pasar más de 5 contraseñas por cuenta. El de REST no tenía ese problema, así que borrarlo sin corregir esto debilitaría la falla 12.
- Se borra `tests/legacy/`. Diez de sus 57 tests no tenían un equivalente completo: se migran antes de borrar.
- Se quitan `src/validacion.ts`, los parsers globales de `app.ts` y la dependencia `express-rate-limit`.

## Capabilities

### New Capabilities

- `rutas-rest`: qué rutas REST existen, qué responde el resto de `/api` y qué comportamiento del TP4 se conserva sin ellas.
- `limite-login`: el límite de intentos de `login` también vale con peticiones simultáneas.

### Modified Capabilities

Ninguna en `openspec/specs/`. `f2-imagenes` se corrigió en un commit propio: su test inicia sesión con la mutación `login`.

## Impact

- **Responsable**: Alejo (Fase 3). Revisa Gian.
- **Comportamiento del TP4 que se conserva**: precios de la consigna, filtro de pastelería, facturación, login sin inyección SQL, contraseñas con bcrypt, páginas del sitio, y el límite de 5 intentos por cuenta y 30 por IP en 15 minutos.
- **Comportamiento que se pierde a propósito**: ver pedidos y reportes sin sesión, borrar reseñas, editar el nombre o la contraseña de otro usuario (`PUT /api/admin/usuarios/:id`), el diagnóstico y las cabeceras `RateLimit-*`. Ninguno lo usa el front, y los que exponían datos sin rol eran fallas.
- **Archivos compartidos para coordinar**:
  - `package.json` y `package-lock.json` (todo el grupo): cambian `test` y `test:seguridad`, y sale `express-rate-limit`.
  - `src/services/intentos.service.ts`, `src/graphql/resolvers/usuario.resolvers.ts` y `tests/integracion/imagenes.test.ts` (Gian).
  - `README.md` (todo el grupo).
- **Archivos borrados**: siete de `src/routes/`, `src/validacion.ts` y `tests/legacy/`.
- **Archivos modificados**: `src/app.ts`, `src/middleware/csrf.ts`, `src/middleware/auth.ts`, `src/tipos.ts`, `src/routes/imagenes.routes.ts` (comentario), `scripts/check-security.ts` (texto de AUTH-16) y los compartidos de arriba.
- **Archivos nuevos**: `tests/integracion/rutas-rest.test.ts`, `tests/seguridad/tp4-login.test.ts`, `tests/resolvers/reglas-tp4.test.ts` y `tests/unit/intentos-devolucion.test.ts`.
- **No se tocan** las funciones de `services/` que quedan sin uso: la lista para Kloster y Gian está en design.md.
