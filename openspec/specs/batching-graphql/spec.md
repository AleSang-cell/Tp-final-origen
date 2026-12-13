# batching-graphql Specification

## Purpose

Evitar que una sola petición HTTP a la API GraphQL de Cafetería Origen lleve varias operaciones (falla 29), para que nadie multiplique el trabajo del servidor ni esquive los límites por petición con un arreglo de operaciones. No agrega ni cambia SDL.

## Requirements

### Requirement: Un arreglo de operaciones se rechaza

Si el cuerpo JSON de `POST /graphql` es un arreglo, con cualquier cantidad de elementos, el sistema MUST responder HTTP 400 con un único error de `message` «Se permite una sola operación por petición.» y `extensions.code` igual a `BAD_REQUEST`. La respuesta MUST ser un objeto con `errors`, no un arreglo de resultados, MUST NOT traer `data`, y ninguna operación del arreglo MUST ejecutarse.

#### Scenario: CA-1 · Quinientos login en un solo POST se rechazan

- **WHEN** (Dado un cliente sin sesión, Cuando envía `POST /graphql` con `Content-Type: application/json` y un cuerpo que es un arreglo de 500 operaciones `mutation Entrar { login(usuario: "admin", contrasena: "x") { id } }`)
- **THEN** (Entonces recibe HTTP 400 y un objeto, no un arreglo, cuyo `errors` tiene un solo elemento con `message` «Se permite una sola operación por petición.» y `extensions.code` igual a `BAD_REQUEST`, sin `data`)

#### Scenario: CA-2 · Un arreglo con una sola operación también se rechaza

- **WHEN** (Dado un cliente sin sesión, Cuando envía `POST /graphql` con el cuerpo `[{ "query": "query Salud { __typename }" }]`)
- **THEN** (Entonces recibe HTTP 400, `errors[0].message` igual a «Se permite una sola operación por petición.» y `errors[0].extensions.code` igual a `BAD_REQUEST`)

#### Scenario: CA-3 · Un arreglo vacío se rechaza

- **WHEN** (Dado un cliente sin sesión, Cuando envía `POST /graphql` con el cuerpo `[]`)
- **THEN** (Entonces recibe HTTP 400, `errors[0].message` igual a «Se permite una sola operación por petición.» y `errors[0].extensions.code` igual a `BAD_REQUEST`)

### Requirement: Una operación por petición se acepta

El sistema MUST seguir atendiendo un cuerpo JSON que sea un objeto con una sola operación, que es como el front llama a la API.

#### Scenario: CA-4 · Una operación sola se ejecuta

- **WHEN** (Dado un cliente sin sesión, Cuando envía `POST /graphql` con el cuerpo `{ "query": "query Salud { __typename }" }`)
- **THEN** (Entonces recibe HTTP 200, `data.__typename` igual a `"Query"` y la respuesta no trae `errors`)

### Requirement: El rechazo no expone detalle interno

El error del rechazo MUST llevar en `extensions` solo la clave `code`, sin `stacktrace` ni nombres de clases internas.

#### Scenario: CA-5 · Sin stacktrace en el rechazo

- **WHEN** (Dado el rechazo del CA-1, Cuando se inspecciona el cuerpo de la respuesta)
- **THEN** (Entonces `errors[0].extensions` tiene una sola clave, `code`, y el cuerpo no contiene `stacktrace` ni `BadRequestError`)
