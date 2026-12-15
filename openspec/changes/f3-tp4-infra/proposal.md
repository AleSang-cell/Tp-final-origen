# Proposal

## Why

Al cierre se borran REST y `tests/legacy/`. Casi todas las fallas del TP4 ya tienen su test nuevo, pero los controles de **infraestructura** solo están en `tests/legacy/seguridad/seguridad.test.ts`. Si se borra sin reemplazo, nadie avisa si se quita helmet o si la app vuelve a conectarse como `postgres`.

Qué cubre hoy cada control y qué falta:

| Control del TP4 | Ya cubierto por tests nuevos | Falta |
|---|---|---|
| Cabeceras y CSP | nada | todo |
| Diagnóstico | `tests/unit/esquema.test.ts` (CA-4): ninguna query ni mutación se llama `diagnostico` | los demás tipos del esquema y la respuesta del servidor de producción |
| Errores sin stack ni SQL | `tests/unit/format-error.test.ts` prueba `formatError` aislada, con errores armados a mano | un error real de la base que llegue por HTTP |
| Errores sin HTML | `tests/integracion/errores.test.ts` (sintaxis, campo, variables y método en `/graphql`) y `tamano.test.ts` (CA-8) | las respuestas de Express fuera de `/graphql` |
| Cookie `Secure` | `sesion-cookie.test.ts` (CA-1) solo ve `HttpOnly` y `SameSite`; el legacy busca `secure:` en el archivo | la cookie real en producción |
| Id de sesión aleatorio | nada | todo |
| La app no es superusuario | `check:security` (SQLI-05) solo busca `DB_USER: postgres` | el rol que crea el SQL y los permisos reales en PostgreSQL |

El test legacy del superusuario falla sin Docker: `relation "pg_roles" does not exist`, porque pg-mem no tiene ese catálogo. Es el único de los 29 que falla hoy.

**Responsable:** Alejo (Fase 3). **Revisa:** Gian.

## What Changes

- Test nuevo `tests/seguridad/tp4-infra.test.ts` con los controles de la columna «Falta». No repite lo ya cubierto.
- El control del superusuario se parte en dos: la configuración se revisa siempre, y los permisos reales en `pg_roles` solo con `DB_EN_MEMORIA=0`.
- `docker/initdb` pasa a estar disponible dentro del contenedor de la app (`Dockerfile` y `docker-compose.yml`). Hoy no está, y sin eso el control contra PostgreSQL no se puede correr: la base no publica su puerto, así que hay que correrlo desde el contenedor.

**Comportamiento del TP4 que se conserva:** todo. Este cambio no modifica `src/`.

## Capabilities

### New Capabilities

- `infraestructura-segura`: cabeceras HTTP, ausencia de diagnóstico, errores sin detalle interno fuera de los casos de `errores-graphql`, cookie de sesión en producción y cuenta de base de datos sin privilegios.

### Modified Capabilities

Ninguna.

## Impact

- **Test nuevo:** `tests/seguridad/tp4-infra.test.ts`. Lo toma `npm run test:seguridad`.
- **Archivos compartidos:** `Dockerfile` (un `COPY`) y `docker-compose.yml` (un montaje de solo lectura). Se avisa al grupo, porque hay que reconstruir la imagen.
- **Sin cambios** en `src/`, en el esquema ni en las dependencias.
- **Limpieza de REST:** este cambio se mergea antes de borrar `tests/legacy/seguridad/`.
