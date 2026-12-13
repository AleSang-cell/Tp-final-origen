# Proposal

## Why

Falla 29 · Batching sin límite. Si el servidor acepta un arreglo de operaciones en un solo `POST`, un atacante manda 500 operaciones de una vez. Así multiplica el trabajo del servidor con una sola petición HTTP y esquiva los límites que cuentan peticiones, por ejemplo intentar 500 contraseñas con 500 `login`. La consigna pide deshabilitar el batching o permitir como máximo 5 operaciones por petición, y el grupo eligió deshabilitarlo (AGENTS.md).

Una prueba a mano con Apollo 4.13 mostró que:

- Apollo ya rechaza los arreglos por defecto, con «Operation batching disabled.» en inglés, pero nada en el código lo fija.
- Con `allowBatchedHttpRequests: true`, los 500 `login` se ejecutan en un solo `POST`.

La protección depende entonces de un valor por defecto y de una sola opción que cualquiera puede cambiar.

**Responsable:** Alejo (Fase 3). **Revisa:** Naza.

## What Changes

- `POST /graphql` acepta **una sola operación por petición**. Un cuerpo JSON que sea un arreglo se rechaza con HTTP 400, `BAD_REQUEST` y un mensaje propio en castellano, antes de llegar a Apollo. No se ejecuta ninguna operación del arreglo.
- `allowBatchedHttpRequests: false` queda explícito en la configuración de Apollo, como segunda capa.
- Se agrega en `seguridad.ts` una forma común de responder errores con formato GraphQL desde Express. La usan este rechazo y el control de `Origin` de `f3-csrf`.

**Comportamiento del TP4 que se conserva:** el TP4 limitaba los intentos de login por petición (falla 12). Al no aceptar lotes, cada intento de login necesita su propia petición. Los intentos dentro de una misma operación con alias son la falla 26.

## Capabilities

### New Capabilities

- `batching-graphql`: cuántas operaciones GraphQL acepta el servidor en una misma petición HTTP y cómo rechaza las que traen más de una.

### Modified Capabilities

Ninguna.

## Impact

- **Archivos modificados (de Alejo):**
  - `src/graphql/seguridad.ts`: el middleware que rechaza lotes y el helper de respuesta de error.
  - `src/graphql/servidor.ts`: `allowBatchedHttpRequests: false` y el middleware entre `express.json()` y Apollo.
- **Test nuevo:** `tests/integracion/batching.test.ts`.
- **Sin dependencias nuevas** y sin cambios en el esquema.
- **Otros integrantes:** el cliente de Naza (`f4-cliente`) manda una sola operación por `POST`. La barra usa dos alias dentro de **una** operación, que no es batching. Nadie más se ve afectado.
- **Documentación:** sección 29 de SEGURIDAD-GRAPHQL.md, en el PR del código.
