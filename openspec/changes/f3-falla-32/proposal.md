# Proposal

## Why

Falla 32 · Tamaño de petición sin límite. Un documento GraphQL de varios MB satura al parser antes de que actúe cualquier otro control: la profundidad, el costo y los alias se miden recién después de parsear. La consigna pide un límite al tamaño del cuerpo, por ejemplo 100 KB, y el grupo fijó 100 KB (AGENTS.md).

Una prueba a mano contra la app real mostró que:

- El límite ya existe, pero solo porque es el valor por defecto de `express.json()`. Nada en el código lo fija ni lo prueba.
- El límite cuenta el tamaño descomprimido: un gzip de 274 bytes que se expande a 200 KB se rechaza con 413.
- Los rechazos del cuerpo (413 por tamaño, 400 por JSON roto y 415 por codificación no soportada) **no tienen formato GraphQL**. Los atiende el manejador de errores de REST del TP4 y responden `{ "error": "Solicitud inválida." }`, distinto de los demás rechazos de `/graphql`.

**Responsable:** Alejo (Fase 3). **Revisa:** Naza.

## What Changes

- El límite de 100 KB para el cuerpo de `/graphql` queda explícito en una constante de `seguridad.ts`.
- Un cuerpo de más de 100 KB, comprimido o no, se rechaza con HTTP 413 y un error con formato GraphQL: mensaje fijo en castellano y `BAD_REQUEST`.
- Un JSON mal formado se rechaza con HTTP 400 y formato GraphQL. Cualquier otro error del parser del cuerpo (por ejemplo, una codificación no soportada) conserva su HTTP 4xx, con formato GraphQL y «Solicitud inválida.».
- Las respuestas no exponen el nombre interno del error ni repiten el cuerpo recibido.

**Comportamiento del TP4 que se conserva:** el límite de 1 MB de `express.json` global para `/api` no cambia mientras exista REST. Los mensajes siguen siendo fijos y sin detalle interno, como en el `manejadorErrores` del TP4.

## Capabilities

### New Capabilities

- `tamano-peticion-graphql`: cuánto puede medir el cuerpo de una petición a `/graphql` y cómo se responden los cuerpos que no se pueden leer.

### Modified Capabilities

Ninguna.

## Impact

- **Archivos modificados (de Alejo):**
  - `src/graphql/seguridad.ts`: la constante del límite y el manejador de errores del cuerpo.
  - `src/graphql/servidor.ts`: `express.json({ limit })` con la constante, y el manejador en la cadena de `/graphql`.
- **Test nuevo:** `tests/integracion/tamano.test.ts`.
- **Depende de `f3-falla-29`:** reusa su helper `responderErrorGraphQL`. Si esta falla se implementa antes, el helper se crea acá.
- **Sin dependencias nuevas** y sin cambios en el esquema.
- **Otros integrantes:** el cliente de Naza (`f4-cliente`) ya trata respuestas no exitosas con `errors`. Ahora todos los rechazos de `/graphql` llegan con ese formato.
- **Documentación:** sección 32 de SEGURIDAD-GRAPHQL.md, en el PR del código.
