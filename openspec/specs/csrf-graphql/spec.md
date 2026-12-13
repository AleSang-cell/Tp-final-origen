# csrf-graphql Specification

## Purpose

Proteger el endpoint GraphQL de Cafetería Origen frente a peticiones forjadas desde otros sitios (falla 8 del TP4), para que una página ajena no pueda ejecutar operaciones con la cookie de sesión de quien la visita. No agrega ni cambia SDL.

## Requirements

### Requirement: Las peticiones simples se rechazan antes de ejecutarse

El sistema MUST rechazar con HTTP 400 y `extensions.code` igual a `BAD_REQUEST` toda petición a `/graphql` que un navegador pueda enviar sin preflight: `Content-Type` igual a `text/plain`, `application/x-www-form-urlencoded` o `multipart/form-data`, o un `GET` sin cabecera propia, salvo que traiga `apollo-require-preflight` o `x-apollo-operation-name` no vacías. La operación MUST NOT ejecutarse y la respuesta MUST NOT traer `data`.

#### Scenario: CA-1 · Una mutación enviada como text/plain se rechaza

- **WHEN** (Dado un cliente sin sesión, Cuando envía `POST /graphql` con `Content-Type: text/plain` y el cuerpo `{"query":"mutation Salir { logout }"}`)
- **THEN** (Entonces recibe HTTP 400, `errors[0].extensions.code` igual a `BAD_REQUEST` y la respuesta no trae `data`)

#### Scenario: CA-2 · Una mutación enviada como formulario se rechaza

- **WHEN** (Dado un cliente sin sesión, Cuando envía `POST /graphql` con `Content-Type: application/x-www-form-urlencoded` y `query=mutation Salir { logout }`)
- **THEN** (Entonces recibe HTTP 400, `errors[0].extensions.code` igual a `BAD_REQUEST` y la respuesta no trae `data`)

#### Scenario: CA-3 · Una mutación enviada como multipart se rechaza

- **WHEN** (Dado un cliente sin sesión, Cuando envía `POST /graphql` como `multipart/form-data` con el campo `query` igual a `mutation Salir { logout }`)
- **THEN** (Entonces recibe HTTP 400, `errors[0].extensions.code` igual a `BAD_REQUEST` y la respuesta no trae `data`)

#### Scenario: CA-4 · Un GET sin cabecera propia se rechaza

- **WHEN** (Dado un cliente sin sesión, Cuando envía `GET /graphql?query={__typename}` sin `apollo-require-preflight` ni `x-apollo-operation-name`)
- **THEN** (Entonces recibe HTTP 400, `errors[0].extensions.code` igual a `BAD_REQUEST` y la respuesta no trae `data`)

### Requirement: Las peticiones del propio sitio se aceptan

El sistema MUST aceptar las peticiones que no pueden forjarse sin preflight: `POST /graphql` con `Content-Type: application/json`, y `GET` de consultas con la cabecera `apollo-require-preflight`.

#### Scenario: CA-5 · El POST con JSON del front se acepta

- **WHEN** (Dado un cliente sin sesión, Cuando envía `POST /graphql` con `Content-Type: application/json`, sin cabecera `Origin`, y el cuerpo `{ "query": "query Salud { __typename }" }`)
- **THEN** (Entonces recibe HTTP 200, `data.__typename` igual a `"Query"` y la respuesta no trae `errors`)

#### Scenario: CA-6 · Un POST con JSON del mismo origen se acepta

- **WHEN** (Dado un cliente, Cuando envía `POST /graphql` con `Content-Type: application/json` y una cabecera `Origin` cuyo host es igual a la cabecera `Host` de la petición)
- **THEN** (Entonces recibe HTTP 200 y `data.__typename` igual a `"Query"`)

#### Scenario: CA-7 · Un GET de consulta con cabecera propia se acepta

- **WHEN** (Dado un cliente, Cuando envía `GET /graphql?query={__typename}` con la cabecera `apollo-require-preflight: true`)
- **THEN** (Entonces recibe HTTP 200 y `data.__typename` igual a `"Query"`)

### Requirement: Un Origin de otro sitio se rechaza

Si una petición a `/graphql` trae la cabecera `Origin`, su host MUST ser igual a la cabecera `Host` de la petición. Si no lo es, o si vale `null` o no es una URL válida, el sistema MUST responder HTTP 403 con un único error de `message` «Origen no permitido.» y `extensions.code` igual a `FORBIDDEN`, sin ejecutar la operación. Sin cabecera `Origin`, la petición sigue las reglas anteriores.

#### Scenario: CA-8 · Un POST con JSON desde otro sitio se rechaza

- **WHEN** (Dado un cliente, Cuando envía `POST /graphql` con `Content-Type: application/json`, la cabecera `Origin: https://sitio-malicioso.example` y el cuerpo `{ "query": "mutation Salir { logout }" }`)
- **THEN** (Entonces recibe HTTP 403, `errors` tiene un solo elemento con `message` «Origen no permitido.» y `extensions.code` igual a `FORBIDDEN`, y la respuesta no trae `data`)

#### Scenario: CA-9 · Un Origin null se rechaza

- **WHEN** (Dado un cliente, Cuando envía `POST /graphql` con `Content-Type: application/json` y la cabecera `Origin: null`, como la mandan un iframe sandbox o un archivo local)
- **THEN** (Entonces recibe HTTP 403 y `extensions.code` igual a `FORBIDDEN`)

### Requirement: El endpoint no habilita CORS para otros orígenes

El sistema MUST NOT responder la cabecera `Access-Control-Allow-Origin` a peticiones de `/graphql` que vengan de otro origen, incluido el preflight `OPTIONS`. Así, un navegador nunca deja que una página ajena envíe un `POST` con JSON ni lea la respuesta.

#### Scenario: CA-10 · El preflight desde otro sitio no recibe permiso

- **WHEN** (Dado un cliente, Cuando envía `OPTIONS /graphql` con `Origin: https://sitio-malicioso.example`, `Access-Control-Request-Method: POST` y `Access-Control-Request-Headers: content-type`)
- **THEN** (Entonces la respuesta no trae la cabecera `Access-Control-Allow-Origin`)
