# errores-graphql Specification

## Purpose

Definir cómo la API GraphQL de Cafetería Origen presenta sus errores al cliente: mensajes en castellano aptos para mostrarse tal cual, el código en `extensions.code` y ningún detalle interno (stack, SQL ni la entrada del usuario). No agrega ni cambia SDL: actúa sobre el arreglo `errors[]` de todas las operaciones.

## Requirements

### Requirement: Los errores esperados llegan al cliente sin cambios

Cuando un resolver o una regla de seguridad propia lanza un error con alguno de los cinco códigos del contrato (`BAD_USER_INPUT`, `NOT_FOUND`, `UNAUTHENTICATED`, `FORBIDDEN` o `TOO_MANY_REQUESTS`), el sistema MUST entregar al cliente el mismo `message` y el mismo `extensions.code`. Un error esperado MUST NOT terminar como `INTERNAL_SERVER_ERROR`.

#### Scenario: CA-1 · Los cinco códigos del contrato se conservan

- **WHEN** (Dado un error creado con cada constructor de `errores.ts` y lanzado desde un resolver, Cuando pasa por el formateo de errores)
- **THEN** (Entonces cada uno conserva su `message` y su `extensions.code`: `BAD_USER_INPUT`, `NOT_FOUND`, `UNAUTHENTICATED`, `FORBIDDEN` y `TOO_MANY_REQUESTS`)

#### Scenario: CA-2 · Un límite de seguridad fuera de un resolver también se conserva

- **WHEN** (Dado un error `TOO_MANY_REQUESTS` con el mensaje «Demasiados intentos. Probá de nuevo más tarde.» que se produce antes de ejecutar la operación, sin `path`, Cuando pasa por el formateo de errores)
- **THEN** (Entonces el cliente recibe ese mismo mensaje y `extensions.code` igual a `TOO_MANY_REQUESTS`)

### Requirement: Un error no previsto sale como INTERNAL_SERVER_ERROR genérico

Todo error que no tenga uno de los códigos esperados ni sea un error de petición de graphql-js o Apollo MUST llegar al cliente con `extensions.code` igual a `INTERNAL_SERVER_ERROR` y el mensaje fijo «Error interno del servidor.». El mensaje original, el stack y cualquier fragmento de SQL MUST NOT aparecer en la respuesta.

#### Scenario: CA-3 · Un error de la base no filtra SQL

- **WHEN** (Dado un resolver que falla con un `Error` común cuyo mensaje es `relation "pedidos_x" does not exist` y cuyo stack menciona `src/services/pedidos.service.ts`, Cuando pasa por el formateo de errores)
- **THEN** (Entonces el cliente recibe `message` igual a «Error interno del servidor.», `extensions.code` igual a `INTERNAL_SERVER_ERROR`, y la respuesta no contiene `pedidos_x`, `relation`, `.ts` ni `stacktrace`)

#### Scenario: CA-4 · Un código desconocido se trata como no previsto

- **WHEN** (Dado un resolver que lanza un `GraphQLError` con `extensions.code` igual a `ECONNREFUSED`, Cuando pasa por el formateo de errores)
- **THEN** (Entonces el cliente recibe `INTERNAL_SERVER_ERROR` con el mensaje «Error interno del servidor.»)

#### Scenario: CA-5 · El detalle del error no previsto queda en el log del servidor

- **WHEN** (Dado el error de la base del CA-3, Cuando pasa por el formateo de errores)
- **THEN** (Entonces el servidor registra en su log de errores el mensaje original `relation "pedidos_x" does not exist`, y ese texto no llega al cliente)

### Requirement: Los errores de la petición usan mensajes fijos en castellano

Los errores que arman graphql-js y Apollo antes de ejecutar la operación (parseo, validación contra el esquema, variables inválidas y petición mal formada) MUST conservar su `extensions.code`, pero su `message` MUST reemplazarse por el texto fijo de la tabla en todos los entornos. El mensaje MUST NOT repetir la entrada del usuario ni sugerir nombres del esquema.

#### Scenario: CA-6 · Un documento con un string malicioso no se refleja

- **WHEN** (Dado un cliente sin sesión, Cuando envía `POST /graphql` con el documento `query { "<script>alert(1)</script>" }`)
- **THEN** (Entonces recibe `extensions.code` igual a `GRAPHQL_PARSE_FAILED`, `message` igual a «La operación no tiene una sintaxis válida.», y el cuerpo de la respuesta no contiene `<script>`)

#### Scenario: CA-7 · Un campo inexistente no revela sugerencias

- **WHEN** (Dado un cliente sin sesión, Cuando envía `POST /graphql` con `query Prueba { productoz { id } }`)
- **THEN** (Entonces recibe `extensions.code` igual a `GRAPHQL_VALIDATION_FAILED`, `message` igual a «La operación no es válida para el esquema.», y el cuerpo no contiene `productoz` ni `Did you mean`)

#### Scenario: CA-8 · Variables mal tipadas no reflejan su valor

- **WHEN** (Dado un cliente sin sesión, Cuando envía `query Producto($id: ID!) { producto(id: $id) { id } }` con las variables `{ "id": { "<img src=x>": 1 } }`)
- **THEN** (Entonces recibe `extensions.code` igual a `BAD_USER_INPUT`, `message` igual a «Las variables de la operación no son válidas.», y el cuerpo no contiene `<img`)

#### Scenario: CA-9 · Una petición mal formada conserva su código HTTP

- **WHEN** (Dado un cliente, Cuando envía una mutación por `GET /graphql` con la cabecera `apollo-require-preflight`)
- **THEN** (Entonces recibe HTTP 405, `extensions.code` igual a `BAD_REQUEST` y `message` igual a «Solicitud inválida.»)

### Requirement: Los errores no exponen detalle interno en extensions

Cada elemento de `errors[]` MUST llevar en `extensions` únicamente la clave `code`. Las claves `stacktrace`, `exception` u otras que agregue una librería MUST NOT llegar al cliente, en ningún entorno.

#### Scenario: CA-10 · Solo queda extensions.code

- **WHEN** (Dado un error no previsto que trae en `extensions` las claves `code`, `stacktrace` y `sql`, Cuando pasa por el formateo de errores)
- **THEN** (Entonces `extensions` tiene una sola clave, `code`, igual a `INTERNAL_SERVER_ERROR`)

#### Scenario: CA-11 · Un error esperado tampoco arrastra claves extra

- **WHEN** (Dado un error `FORBIDDEN` que trae además `extensions.detalle`, Cuando pasa por el formateo de errores)
- **THEN** (Entonces `extensions` tiene una sola clave, `code`, igual a `FORBIDDEN`, y el `message` se conserva)
