# profundidad-graphql Specification

## Purpose

Limitar cuántos niveles de anidamiento puede tener una operación de la API GraphQL de Cafetería Origen (falla 27), para que nadie aproveche el ciclo `Pedido.mesa` → `Mesa.pedidos` y agote la base con un documento chico. No agrega ni cambia SDL.

## Requirements

### Requirement: Cómo se mide la profundidad

La profundidad de un campo MUST ser la cantidad de selecciones `{ }` que lo rodean: en `pedido(id: "1") { id }`, `pedido` está en el nivel 0 e `id` en el nivel 1. Los fragmentos con nombre y los fragmentos inline MUST NOT sumar un nivel por sí mismos: sus campos cuentan como si estuvieran escritos donde se usa el fragmento. Los campos de introspección, los que empiezan con `__`, MUST NOT contar.

#### Scenario: CA-1 · Seis niveles se aceptan

- **WHEN** (Dado un cliente sin sesión, Cuando ejecuta `query Prof { pedido(id: "1") { mesa { pedidos { mesa { pedidos { mesa { id } } } } } } }`, con `id` en el nivel 6)
- **THEN** (Entonces ningún error de la respuesta tiene `extensions.code` igual a `GRAPHQL_VALIDATION_FAILED`)

#### Scenario: CA-2 · Un fragmento cuenta donde se usa

- **WHEN** (Dado un cliente sin sesión, Cuando ejecuta `query Prof { pedido(id: "1") { ...Hondo } }` con `fragment Hondo on Pedido { mesa { pedidos { mesa { pedidos { mesa { pedidos { id } } } } } } }`, que deja `id` en el nivel 7)
- **THEN** (Entonces recibe `extensions.code` igual a `GRAPHQL_VALIDATION_FAILED`)

#### Scenario: CA-3 · Un fragmento inline no agrega un nivel

- **WHEN** (Dado un cliente sin sesión, Cuando ejecuta la operación del CA-1 envolviendo la selección de `pedido` en `... on Pedido { }`)
- **THEN** (Entonces ningún error de la respuesta tiene `extensions.code` igual a `GRAPHQL_VALIDATION_FAILED`, porque `id` sigue en el nivel 6)

### Requirement: Una operación de más de 6 niveles se rechaza

Si algún campo de una operación del documento está en un nivel mayor que 6, el sistema MUST rechazar el documento en la validación, antes de ejecutar cualquier campo, con HTTP 400 y `extensions.code` igual a `GRAPHQL_VALIDATION_FAILED`. La respuesta MUST NOT traer `data` y MUST NOT ejecutar ninguna consulta a la base.

#### Scenario: CA-4 · Siete niveles se rechazan sin tocar la base

- **WHEN** (Dado un cliente sin sesión, Cuando envía `POST /graphql` con `query Prof { pedido(id: "1") { mesa { pedidos { mesa { pedidos { mesa { pedidos { id } } } } } } } }`, con `id` en el nivel 7)
- **THEN** (Entonces recibe HTTP 400, `extensions.code` igual a `GRAPHQL_VALIDATION_FAILED`, sin `data`, y el contador de consultas de `db.ts` no aumenta)

#### Scenario: CA-5 · Una anidación muy honda se rechaza igual

- **WHEN** (Dado una sesión de la barista, Cuando ejecuta una consulta que alterna `mesa` y `pedidos` hasta el nivel 50)
- **THEN** (Entonces recibe `extensions.code` igual a `GRAPHQL_VALIDATION_FAILED` y sin `data`, aunque su rol puede leer `Mesa.pedidos`)

#### Scenario: CA-6 · Un fragmento que se usa a sí mismo no cuelga el servidor

- **WHEN** (Dado un cliente sin sesión, Cuando ejecuta `query Ciclo { pedido(id: "1") { mesa { ...Vuelta } } }` con `fragment Vuelta on Mesa { pedidos { mesa { ...Vuelta } } }`)
- **THEN** (Entonces la respuesta llega, con `extensions.code` igual a `GRAPHQL_VALIDATION_FAILED`)

### Requirement: El rechazo no expone detalle interno

El error del rechazo MUST llevar en `extensions` solo la clave `code`, y su mensaje MUST NOT repetir el nombre de la operación.

#### Scenario: CA-7 · El mensaje no refleja la operación

- **WHEN** (Dado un cliente sin sesión, Cuando ejecuta la consulta del CA-4 con el nombre de operación `Atacante`)
- **THEN** (Entonces el cuerpo de la respuesta no contiene `Atacante` ni `exceeds`, y `errors[0].extensions` tiene una sola clave, `code`)

### Requirement: Las operaciones del front no se ven afectadas

Una operación de pocos niveles MUST validarse sin errores de profundidad.

#### Scenario: CA-8 · La consulta de la barra pasa la validación

- **WHEN** (Dada una sesión de la barista, Cuando ejecuta `query ColaBarra { pendientes: pedidos(estado: PENDIENTE) { id estado mesa { numero } items { cantidad producto { nombre } } } }`)
- **THEN** (Entonces ningún error de la respuesta tiene `extensions.code` igual a `GRAPHQL_VALIDATION_FAILED`)
