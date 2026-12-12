# Proposal

## Why

En el TP4, la falla 8 (CSRF) se corrigió con un token anti-CSRF y un control de `Origin`. Ese middleware solo cubre `/api`, así que `POST /graphql` queda afuera. La migración no puede reabrir la falla. La consigna pide para GraphQL `csrfPrevention` de Apollo, que exige `Content-Type: application/json` o una cabecera propia, y mantener la cookie `SameSite`.

Apollo 4.13 ya trae `csrfPrevention` activo por defecto, pero nada en el código lo fija ni lo prueba: un cambio de configuración o de versión lo podría apagar sin que nadie lo note. Además, una prueba a mano mostró que un `POST /graphql` con `Origin` de otro sitio se ejecuta, porque el control de origen del TP4 no llega a `/graphql`.

**Responsable:** Alejo (Fase 3). **Revisa:** Naza.

## What Changes

- `csrfPrevention: true` queda explícito en la configuración de Apollo, con tests de integración que cubren cada tipo de petición «simple» que tiene que rechazarse.
- Se suma a `/graphql` la capa extra del TP4: si la petición trae cabecera `Origin`, tiene que ser la del propio sitio. Si no, se responde HTTP 403 con un error GraphQL `FORBIDDEN` y la operación no se ejecuta.
- No se agrega CORS: `/graphql` no responde `Access-Control-Allow-Origin` a otros orígenes, y un test lo deja asentado.
- `/graphql` **no** exige el token `X-CSRF-Token` del TP4. El cliente de la Fase 4 (`f4-cliente`) manda `POST` con JSON y sin token, y la consigna resuelve el CSRF de GraphQL con `csrfPrevention` y la cookie `SameSite`.

**Comportamiento del TP4 que se conserva:** el token y el control de origen de `/api` no cambian mientras exista REST. Las cookies `sid` (`SameSite=Lax`) y `csrf` (`SameSite=Strict`) no cambian. La regla «si viene `Origin`, tiene que ser el propio sitio» es la misma función del TP4, ahora aplicada también a `/graphql`.

## Capabilities

### New Capabilities

- `csrf-graphql`: protección del endpoint GraphQL frente a peticiones forjadas desde otros sitios. Cubre qué peticiones se aceptan según el método, el `Content-Type`, las cabeceras y el `Origin`.

### Modified Capabilities

Ninguna.

## Impact

- **Archivos modificados (de Alejo):**
  - `src/graphql/servidor.ts`: `csrfPrevention: true` en `crearServidorApollo()` y el control de origen antes de Apollo en `montarGraphQL()`.
  - `src/graphql/seguridad.ts`: el middleware de origen para `/graphql`.
  - `src/middleware/csrf.ts`: exporta la función `origenPermitido`, que hoy es privada, para no duplicarla.
- **Test nuevo:** `tests/integracion/csrf.test.ts`.
- **Sin dependencias nuevas** y sin cambios en el esquema.
- **Otros integrantes:**
  - El cliente de Naza ya cumple: hace `POST` del mismo origen con `application/json`.
  - Los tests que usan `agenteGraphQL()` no mandan `Origin`, así que no se ven afectados.
  - El test de `GET` de `endpoint.test.ts` ya envía `apollo-require-preflight`.
- **Cierre:** cuando Alejo borre REST, el test CSRF de `tests/legacy/seguridad/seguridad.test.ts` queda reemplazado por `tests/integracion/csrf.test.ts`, y eso se anota en la tabla del PR de limpieza.
