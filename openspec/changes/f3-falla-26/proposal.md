# Proposal

## Why

Falla 26 · Abuso de alias. En GraphQL un mismo campo se puede pedir muchas veces en una sola operación si cada aparición lleva un alias distinto: `l1: login(…) l2: login(…) … l100: login(…)`. Con una sola petición HTTP, un atacante prueba 100 contraseñas, y el límite de intentos del TP4 (falla 12), que contaba peticiones, deja de servir. Lo mismo vale para cualquier campo caro: cien `reportePorOrigen` con alias multiplican el trabajo de la base.

Una prueba a mano con Apollo 4.13 y el esquema actual mostró que:

- Sin ningún límite, una mutación con 100 `login` con alias ejecuta los 100 resolvers.
- Una regla de validación (`validationRules`) que rechaza la operación pierde su código: Apollo envuelve el error como `GRAPHQL_VALIDATION_FAILED` y pisa `extensions.code`. Con `f3-errores`, el cliente recibiría el mensaje genérico «La operación no es válida para el esquema.».
- Un plugin que rechaza en `didResolveOperation` conserva `TOO_MANY_REQUESTS` y no ejecuta ningún resolver, pero Apollo responde HTTP 500 si el error no fija su estado.

La consigna pide un límite de alias por operación y que el límite de intentos cuente por intento. El grupo fijó el tope en 10 alias (AGENTS.md). La barra de Naza usa 2.

**Responsable:** Alejo (Fase 3). **Revisa:** Naza. **Se coordina con:** Gian, que cuenta cada `login` como un intento (`f2-sesion`, CA-7).

## What Changes

- Una operación con **más de 10 alias** se rechaza antes de ejecutar cualquier campo, con HTTP 400, `extensions.code` igual a `TOO_MANY_REQUESTS` y un mensaje fijo en castellano.
- Los alias se cuentan en la operación que se ejecuta, incluidos los fragmentos que usa: cada vez que se usa un fragmento, sus alias se cuentan de nuevo.
- Se agrega en `seguridad.ts` una función pura que cuenta los alias y un plugin de Apollo que aplica el tope.

**Comportamiento del TP4 que se conserva:** el límite de intentos de login (falla 12). Las dos piezas juntas cierran la falla: este tope acota cuántos `login` entran en una operación, y el contador de Gian hace que cada uno de ellos consuma un intento.

## Capabilities

### New Capabilities

- `alias-graphql`: cuántos alias acepta el servidor en una operación GraphQL, cómo se cuentan y cómo rechaza las operaciones que se pasan del tope.

### Modified Capabilities

Ninguna.

## Impact

- **Archivos modificados (de Alejo):**
  - `src/graphql/seguridad.ts`: `LIMITE_ALIAS`, `contarAlias` y `pluginLimiteAlias`.
  - `src/graphql/servidor.ts`: el plugin en `crearServidorApollo()`.
- **Tests nuevos:** `tests/unit/contar-alias.test.ts` y `tests/seguridad/falla-26-alias.test.ts`.
- **Sin dependencias nuevas** y sin cambios en el esquema.
- **Otros integrantes:**
  - Gian: ningún cambio en su código. El conteo por intento sigue siendo su CA-7 de `f2-sesion`.
  - Naza: la barra (`f4-barra`, CA-3) usa 2 alias y queda dentro del tope. El cliente ya muestra `errors[0].message` cuando la respuesta no es 200.
  - Kloster: ningún cambio.
- **Documentación:** sección 26 de SEGURIDAD-GRAPHQL.md, en el PR del código.
