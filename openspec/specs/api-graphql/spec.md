# api-graphql Specification

## Purpose

Exponer toda la API de Cafetería Origen en un único endpoint GraphQL, con un contexto por petición que conoce al usuario de la sesión, sin romper la API REST mientras dura la migración.

## Requirements

### Requirement: Endpoint GraphQL único

El sistema MUST atender las operaciones GraphQL en `POST /graphql` con cuerpo `application/json`.

Esta funcionalidad no agrega SDL propio: los criterios usan el campo `__typename`, que existe en cualquier esquema GraphQL, para no depender de los campos de los demás dominios.

#### Scenario: CA-1 · Una consulta por POST responde

- **WHEN** (Dado el servidor levantado, Cuando un cliente sin sesión envía `POST /graphql` con `Content-Type: application/json` y el cuerpo `{ "query": "query Salud { __typename }" }`)
- **THEN** (Entonces recibe HTTP 200, `data.__typename` vale `"Query"` y la respuesta no trae `errors`)

#### Scenario: CA-2 · Un documento inválido devuelve errores de GraphQL, no un 404 ni HTML

- **WHEN** (Dado el servidor levantado, Cuando un cliente envía `POST /graphql` con un documento que no se puede parsear)
- **THEN** (Entonces la respuesta es JSON, trae un arreglo `errors` con `extensions.code` igual a `GRAPHQL_PARSE_FAILED` y no incluye stack trace)

### Requirement: Las mutaciones nunca se aceptan por GET

El sistema SHALL rechazar cualquier mutación recibida por `GET /graphql`, aunque la petición pase la protección CSRF de Apollo.

#### Scenario: CA-3 · Mutación por GET rechazada

- **WHEN** (Dado el servidor levantado, Cuando un cliente envía `GET /graphql?query=mutation Prueba { __typename }` con la cabecera `apollo-require-preflight: true`)
- **THEN** (Entonces recibe HTTP 405, la respuesta trae `errors` y no trae `data` con resultados)

### Requirement: La API REST sigue viva durante la migración

El sistema MUST seguir respondiendo las rutas REST del TP4 hasta el PR de limpieza del cierre.

#### Scenario: CA-4 · El healthcheck REST sigue respondiendo

- **WHEN** (Dado el servidor con GraphQL montado, Cuando un cliente pide `GET /api/salud`)
- **THEN** (Entonces recibe HTTP 200 con `ok: true`)

### Requirement: Contexto por petición con el usuario de la sesión

El sistema MUST construir, en cada petición GraphQL, un contexto con el usuario de la sesión (o `null`) y loaders nuevos.

#### Scenario: CA-5 · Sin cookie de sesión el usuario es null

- **WHEN** (Dada una petición sin cookie `sid`, Cuando se arma el contexto)
- **THEN** (Entonces `usuario` es `null` y `loaders` es un objeto)

#### Scenario: CA-6 · Con una sesión válida el contexto trae al usuario

- **WHEN** (Dada una petición con la cookie `sid` de una sesión válida del TP4, Cuando se arma el contexto)
- **THEN** (Entonces `usuario` tiene el `id`, el `username` y el `rol` de esa sesión)

#### Scenario: CA-7 · Cada petición recibe loaders nuevos

- **WHEN** (Dadas dos peticiones distintas, Cuando se arma el contexto de cada una)
- **THEN** (Entonces los dos objetos `loaders` son instancias distintas, para que la caché de DataLoader no se comparta entre usuarios)

### Requirement: Entorno de tests sin Docker con contador de consultas

Con `NODE_ENV=test`, el sistema MUST usar una base PostgreSQL en memoria con el esquema de `docker/initdb/01-esquema.sql` y MUST contar las consultas SQL que ejecuta.

#### Scenario: CA-8 · La base en memoria tiene el esquema

- **WHEN** (Dado `NODE_ENV=test`, Cuando se consulta la tabla `productos`)
- **THEN** (Entonces la consulta responde sin conexión a un servidor PostgreSQL)

#### Scenario: CA-9 · El contador cuenta cada consulta

- **WHEN** (Dado el contador reiniciado, Cuando se ejecutan tres consultas con `query()`)
- **THEN** (Entonces el contador vale 3, y vuelve a 0 al reiniciarlo)
