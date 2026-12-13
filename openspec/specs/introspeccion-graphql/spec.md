# introspeccion-graphql Specification

## Purpose

Evitar que la API GraphQL de Cafetería Origen entregue su propio esquema a cualquiera en producción (falla 25), para no revelar las operaciones de administración ni ofrecer una herramienta de exploración. No agrega ni cambia SDL.

## Requirements

### Requirement: Sin introspección en producción

Con `NODE_ENV=production`, el sistema MUST rechazar toda operación que use `__schema` o `__type` con `extensions.code` igual a `GRAPHQL_VALIDATION_FAILED`, sin `data` y sin revelar nombres del esquema en la respuesta.

#### Scenario: CA-1 · Una consulta __schema en producción se rechaza

- **WHEN** (Dado el servidor creado para `production`, Cuando un cliente sin sesión envía `query Esquema { __schema { mutationType { fields { name } } } }`)
- **THEN** (Entonces recibe `errors[0].extensions.code` igual a `GRAPHQL_VALIDATION_FAILED`, la respuesta no trae `data` y su cuerpo no contiene `cambiarRol`)

#### Scenario: CA-2 · Una consulta __type en producción se rechaza

- **WHEN** (Dado el servidor creado para `production`, Cuando un cliente sin sesión envía `query Tipo { __type(name: "Mutation") { fields { name } } }`)
- **THEN** (Entonces recibe `errors[0].extensions.code` igual a `GRAPHQL_VALIDATION_FAILED`, la respuesta no trae `data` y su cuerpo no contiene `cambiarRol`)

### Requirement: __typename sigue disponible en producción

Con `NODE_ENV=production`, el sistema MUST seguir respondiendo `__typename`, porque no expone el esquema y lo usan el health-check de `/graphql` y el cliente.

#### Scenario: CA-3 · El health-check funciona en producción

- **WHEN** (Dado el servidor creado para `production`, Cuando un cliente sin sesión envía `query Salud { __typename }`)
- **THEN** (Entonces recibe `data.__typename` igual a `"Query"` y la respuesta no trae `errors`)

### Requirement: Introspección disponible fuera de producción

Con `NODE_ENV` distinto de `production` (desarrollo o test), el sistema MUST responder la introspección, para que el grupo pueda inspeccionar el esquema mientras desarrolla.

#### Scenario: CA-4 · En desarrollo la introspección responde

- **WHEN** (Dado el servidor creado para `development`, Cuando un cliente envía `query Esquema { __schema { queryType { name } } }`)
- **THEN** (Entonces recibe `data.__schema.queryType.name` igual a `"Query"` y la respuesta no trae `errors`)

### Requirement: Sin páginas de exploración

En ningún entorno el sistema MUST servir una página de exploración (Apollo Sandbox, Playground o landing page). Un `GET /graphql` que pide HTML MUST NOT recibir `text/html`.

#### Scenario: CA-5 · En producción GET /graphql no devuelve HTML

- **WHEN** (Dado el servidor montado para `production`, Cuando un navegador envía `GET /graphql` con `Accept: text/html`)
- **THEN** (Entonces la respuesta no tiene `Content-Type` `text/html` y su cuerpo no contiene `sandbox` ni `playground`, sin distinguir mayúsculas)

#### Scenario: CA-6 · En desarrollo tampoco hay Sandbox

- **WHEN** (Dado el servidor montado para `development`, Cuando un navegador envía `GET /graphql` con `Accept: text/html`)
- **THEN** (Entonces la respuesta no tiene `Content-Type` `text/html` y su cuerpo no contiene `sandbox` ni `playground`, sin distinguir mayúsculas)
