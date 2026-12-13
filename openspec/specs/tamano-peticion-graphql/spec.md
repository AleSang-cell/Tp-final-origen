# tamano-peticion-graphql Specification

## Purpose

Limitar el tamaño del cuerpo de las peticiones a la API GraphQL de Cafetería Origen (falla 32), para que un documento enorme no sature al parser, y responder los cuerpos inválidos con el mismo formato GraphQL que el resto de la API. No agrega ni cambia SDL.

## Requirements

### Requirement: Un cuerpo de más de 100 KB se rechaza

Si el cuerpo de `POST /graphql` mide más de 100 KB, medido después de descomprimirlo, el sistema MUST responder HTTP 413 con un único error de `message` «La petición supera el tamaño máximo de 100 KB.» y `extensions.code` igual a `BAD_REQUEST`, sin `data` y sin ejecutar la operación.

#### Scenario: CA-1 · Un documento de 200 KB se rechaza

- **WHEN** (Dado un cliente sin sesión, Cuando envía `POST /graphql` con `Content-Type: application/json` y una operación `query Salud { __typename }` seguida de un comentario que lleva el cuerpo a 200 KB)
- **THEN** (Entonces recibe HTTP 413, un objeto cuyo `errors` tiene un solo elemento con `message` «La petición supera el tamaño máximo de 100 KB.» y `extensions.code` igual a `BAD_REQUEST`, sin `data`)

#### Scenario: CA-2 · Un documento de 5 MB se rechaza

- **WHEN** (Dado un cliente sin sesión, Cuando envía `POST /graphql` con un cuerpo JSON de 5 MB)
- **THEN** (Entonces recibe HTTP 413 y `errors[0].extensions.code` igual a `BAD_REQUEST`)

#### Scenario: CA-3 · Un cuerpo comprimido se mide descomprimido

- **WHEN** (Dado un cliente sin sesión, Cuando envía `POST /graphql` con `Content-Encoding: gzip` y un cuerpo de menos de 1 KB que, al descomprimirse, mide 200 KB)
- **THEN** (Entonces recibe HTTP 413, `errors[0].message` igual a «La petición supera el tamaño máximo de 100 KB.» y `errors[0].extensions.code` igual a `BAD_REQUEST`)

### Requirement: Un cuerpo dentro del límite se atiende

El sistema MUST atender las peticiones cuyo cuerpo mide hasta 100 KB, y MUST seguir atendiendo peticiones después de rechazar un cuerpo grande.

#### Scenario: CA-4 · Un documento de 90 KB se ejecuta

- **WHEN** (Dado un cliente sin sesión, Cuando envía `POST /graphql` con `query Salud { __typename }` seguida de un comentario que lleva el cuerpo a 90 KB)
- **THEN** (Entonces recibe HTTP 200 y `data.__typename` igual a `"Query"`)

#### Scenario: CA-5 · El servidor sigue respondiendo después de un rechazo

- **WHEN** (Dado que un cliente acaba de recibir el 413 del CA-2, Cuando envía `POST /graphql` con `{ "query": "query Salud { __typename }" }`)
- **THEN** (Entonces recibe HTTP 200 y `data.__typename` igual a `"Query"`)

### Requirement: Los cuerpos ilegibles se responden con formato GraphQL

Si el cuerpo de `POST /graphql` no se puede leer, el sistema MUST responder con formato GraphQL, es decir, un objeto con un único error que solo lleva `code` en `extensions`.

- Un JSON mal formado MUST recibir HTTP 400, `message` «El cuerpo de la petición no es un JSON válido.» y `BAD_REQUEST`.
- Cualquier otro error al leer el cuerpo MUST conservar su HTTP 4xx, con `message` «Solicitud inválida.» y `BAD_REQUEST`.

#### Scenario: CA-6 · Un JSON mal formado se rechaza con formato GraphQL

- **WHEN** (Dado un cliente sin sesión, Cuando envía `POST /graphql` con `Content-Type: application/json` y el cuerpo `{"query": `)
- **THEN** (Entonces recibe HTTP 400, `errors[0].message` igual a «El cuerpo de la petición no es un JSON válido.» y `errors[0].extensions.code` igual a `BAD_REQUEST`)

#### Scenario: CA-7 · Una codificación no soportada se rechaza con formato GraphQL

- **WHEN** (Dado un cliente sin sesión, Cuando envía `POST /graphql` con `Content-Type: application/json` y `Content-Encoding: br`)
- **THEN** (Entonces recibe HTTP 415, `errors[0].message` igual a «Solicitud inválida.» y `errors[0].extensions.code` igual a `BAD_REQUEST`)

### Requirement: Los rechazos del cuerpo no exponen detalle interno

Las respuestas de los rechazos del cuerpo MUST NOT incluir el nombre interno del error, su tipo, el límite en bytes ni fragmentos del cuerpo recibido. `extensions` MUST tener solo la clave `code`.

#### Scenario: CA-8 · Sin nombres internos ni eco del cuerpo

- **WHEN** (Dados los rechazos del CA-1 y del CA-6, Cuando se inspecciona el cuerpo de cada respuesta)
- **THEN** (Entonces ninguno contiene `PayloadTooLargeError`, `entity.too.large`, `SyntaxError`, `102400` ni `{"query":`, y `errors[0].extensions` tiene una sola clave, `code`)
