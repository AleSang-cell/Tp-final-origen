# cliente-graphql Specification

## Purpose

Dar al frontend un cliente común que preserve la sesión de la cafetería y distinga los resultados de GraphQL de los fallos de la operación o de la comunicación.

## Requirements

### Requirement: Transporte de operaciones con sesión

El cliente SHALL enviar una sola operación nombrada por `POST /graphql` con `Content-Type: application/json` y `credentials: 'same-origin'`. El cuerpo MUST llevar `query`, `operationName` y `variables` con los valores separados del documento. Si se omiten las variables, el cliente MUST enviar `{}` en `variables`.

#### Scenario: CA-1 · Envía el documento, el nombre y las variables con la sesión

- **GIVEN** Dado un documento fijo `query Sesion($incluir: Boolean!) { yo @include(if: $incluir) { usuario } }`, el nombre `Sesion` y las variables `{ incluir: false }`.
- **WHEN** Cuando la pantalla ejecuta esa operación mediante el cliente.
- **THEN** Entonces se realiza un único `POST /graphql` con `Content-Type: application/json` y `credentials: 'same-origin'`. El cuerpo JSON tiene el documento intacto en `query`, `"Sesion"` en `operationName` y `{ incluir: false }` en `variables`.

### Requirement: Entrega de datos de éxito

Ante una respuesta HTTP exitosa con un objeto `data` y sin errores GraphQL, el cliente SHALL resolver con ese objeto y conservar sus valores nulos.

#### Scenario: CA-2 · Devuelve data y permite consultar sin variables

- **GIVEN** Dada una consulta nombrada a `yo` sin variables y una respuesta HTTP 200 con `{ "data": { "yo": null } }`.
- **WHEN** Cuando el cliente envía la consulta sin pasar el argumento de variables y recibe la respuesta.
- **THEN** Entonces envía `variables: {}` y resuelve con `{ "yo": null }`.

### Requirement: Errores GraphQL en respuestas exitosas de HTTP

Ante una respuesta HTTP exitosa con un arreglo `errors` no vacío, el cliente MUST rechazar con `tipo: 'graphql'`, el `status` HTTP, el primer `message` y la lista `errores` en el orden recibido. Cada elemento SHALL conservar `message`, `extensions.code` y `path` cuando el servidor los envíe. El cliente MUST tratar la presencia de esos errores como un rechazo aun si la respuesta incluye `data` parcial.

#### Scenario: CA-3 · Conserva los códigos y los mensajes del contrato 0.B

- **GIVEN** Dadas respuestas HTTP 200 con un error de GraphQL con `message` y, en cada caso, uno de `BAD_USER_INPUT`, `NOT_FOUND`, `UNAUTHENTICATED`, `FORBIDDEN` y `TOO_MANY_REQUESTS` en `extensions.code`.
- **WHEN** Cuando el cliente recibe cada respuesta.
- **THEN** Entonces rechaza con `tipo: 'graphql'`, `status: 200`, el mensaje recibido y el mismo código en `errores[0].extensions.code`.

#### Scenario: CA-4 · Rechaza resultados parciales y conserva los errores en orden

- **GIVEN** Dada una respuesta HTTP 200 con `data` parcial y dos errores en distintos campos. Uno trae `path` y `extensions.code`. El otro carece de `extensions.code`.
- **WHEN** Cuando el cliente procesa la respuesta.
- **THEN** Entonces rechaza con `tipo: 'graphql'` y los dos errores en el orden recibido. Conserva sus mensajes, el `path` y el código presentes. El error al que le faltaba código sigue sin código.

### Requirement: Errores de estado HTTP

Ante una respuesta fuera de 2xx, el cliente MUST rechazar con `tipo: 'http'` y conservar el `status`. SHALL priorizar el primer `message` de `errors` y conservar la lista como en GraphQL, o usar el texto de `error` si llega en un JSON de Express. Si carece de un mensaje en esos formatos, SHALL devolver `Error HTTP <status>.`.

#### Scenario: CA-5 · Conserva el estado HTTP y el mensaje JSON

- **GIVEN** Dadas dos respuestas HTTP no exitosas, una de Apollo con `errors` y `GRAPHQL_PARSE_FAILED`, y una de Express con `{ "error": "Solicitud inválida." }`.
- **WHEN** Cuando el cliente recibe cada respuesta.
- **THEN** Entonces ambas se rechazan con `tipo: 'http'`, el `status` y el mensaje recibido. En la de Apollo también queda el código en `errores[0].extensions.code`.

#### Scenario: CA-6 · Maneja una respuesta de error con cuerpo HTML

- **GIVEN** Dada una respuesta HTTP 502 con una página HTML en el cuerpo.
- **WHEN** Cuando el cliente procesa la respuesta.
- **THEN** Entonces rechaza con `tipo: 'http'`, `status: 502`, `message: 'Error HTTP 502.'` y `errores: []`.

### Requirement: Fallos de conexión y respuestas inválidas

El cliente SHALL identificar si la petición falló antes de recibir respuesta o si recibió un HTTP exitoso con un cuerpo que no se puede interpretar como una respuesta GraphQL. MUST entregar un mensaje en español y dejar el siguiente intento a cargo de la pantalla.

#### Scenario: CA-7 · Informa la falla de red sin repetir la operación

- **GIVEN** Dada una operación nombrada y un fallo de conexión que impide recibir una respuesta HTTP.
- **WHEN** Cuando la llamada del navegador falla.
- **THEN** Entonces el cliente rechaza con `tipo: 'red'`, `status: null`, `message: 'No pudimos conectarnos al servidor.'` y `errores: []`. Se intentó enviar la operación una sola vez.

#### Scenario: CA-8 · Informa una respuesta 200 que el cliente no puede interpretar

- **GIVEN** Dadas dos respuestas HTTP 200, una con cuerpo que no se puede leer como JSON y otra con JSON que carece de `data` y `errors`.
- **WHEN** Cuando el cliente recibe cada respuesta.
- **THEN** Entonces rechaza con `tipo: 'respuesta-invalida'`, `status: 200`, `message: 'La respuesta del servidor no es válida.'` y `errores: []`.
