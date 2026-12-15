# costo-graphql Specification

## Purpose

Limitar cuánto trabajo puede pedir una sola operación de la API GraphQL de Cafetería Origen (falla 28), para que nadie agote la base con una consulta que multiplica listas aunque respete la profundidad y los alias. No agrega ni cambia SDL.

## Requirements

### Requirement: El costo suma cada campo de la operación

El costo de una operación MUST calcularse sobre la operación que se va a ejecutar, con sus fragmentos y sus variables. Un campo escalar MUST costar 1, un campo que devuelve un objeto MUST costar 1 más el costo de su selección, y los campos de introspección, los que empiezan con `__`, MUST costar 0.

#### Scenario: CA-1 · Un objeto suma sus campos

- **WHEN** (Dada la operación `query S { pedido(id: "1") { id mesa { numero } } }`, Cuando se calcula su costo)
- **THEN** (Entonces el costo es 4: 1 de `pedido`, 1 de `id` y 2 de `mesa { numero }`)

#### Scenario: CA-2 · La introspección no cuesta

- **WHEN** (Dada la operación `query I { __schema { types { name fields { name } } } }`, Cuando se calcula su costo)
- **THEN** (Entonces el costo es 0)

#### Scenario: CA-3 · Los fragmentos cuentan donde se usan

- **WHEN** (Dada la operación `query A { a: pedidos { ...P } b: pedidos { ...P } c: pedidos { ...P } d: pedidos { ...P } }` con `fragment P on Pedido { id estado creadoEn mesa { numero } items { cantidad producto { nombre } } }`, Cuando se calcula su costo)
- **THEN** (Entonces el costo es 17 200, el mismo que escribiendo los campos en cada alias)

### Requirement: Las listas multiplican por su tamaño posible

Un campo que devuelve una lista MUST costar `n` por (1 más el costo de su selección). `n` MUST ser el `limite` pedido si es un entero entre 1 y 50, 20 para `Pedido.items` y 50 para cualquier otra lista.

#### Scenario: CA-4 · Una lista sin limite cuenta 50

- **WHEN** (Dada la operación `query M { productos { id nombre } }`, Cuando se calcula su costo)
- **THEN** (Entonces el costo es 150: 50 por (1 + 2))

#### Scenario: CA-5 · El limite baja el costo, también desde las variables

- **WHEN** (Dada la operación `query M($l: Int) { productos(limite: $l) { id nombre } }` con las variables `{ "l": 5 }`, Cuando se calcula su costo)
- **THEN** (Entonces el costo es 15)

#### Scenario: CA-6 · Un limite fuera de rango cuenta 50

- **WHEN** (Dada la operación `query M { productos(limite: 1000000) { id nombre } }`, Cuando se calcula su costo)
- **THEN** (Entonces el costo es 150, el mismo que sin `limite`, y la validación del `limite` queda a cargo del resolver)

#### Scenario: CA-7 · Los ítems de un pedido cuentan 20

- **WHEN** (Dada la operación `query S { pedido(id: "1") { items { cantidad } } }`, Cuando se calcula su costo)
- **THEN** (Entonces el costo es 41: 1 de `pedido` más 20 por (1 + 1))

### Requirement: Una operación de costo mayor a 15 000 se rechaza

Si el costo de la operación supera 15 000, el sistema MUST rechazarla antes de ejecutar cualquier campo, con HTTP 400 y un único error de `message` «La operación es demasiado costosa.» y `extensions.code` igual a `TOO_MANY_REQUESTS`. La respuesta MUST NOT traer `data` y MUST NOT ejecutar ninguna consulta a la base.

#### Scenario: CA-8 · Una lista dentro de otra se rechaza sin tocar la base

- **WHEN** (Dado un cliente sin sesión, Cuando envía `POST /graphql` con `query Caro { pedidos { mesa { pedidos { items { producto { nombre } } } } } }`, de costo 152 600)
- **THEN** (Entonces recibe HTTP 400, un único error con `message` «La operación es demasiado costosa.» y `extensions.code` igual a `TOO_MANY_REQUESTS`, sin `data`, y el contador de consultas de `db.ts` no aumenta)

#### Scenario: CA-9 · Muchas listas completas con alias se rechazan

- **WHEN** (Dada una sesión de la barista, Cuando ejecuta la operación del CA-3, de costo 17 200)
- **THEN** (Entonces recibe `extensions.code` igual a `TOO_MANY_REQUESTS` y sin `data`, aunque su rol puede leer `pedidos`)

#### Scenario: CA-10 · El mensaje no expone el cálculo

- **WHEN** (Dado el rechazo del CA-8, Cuando se inspecciona el cuerpo de la respuesta)
- **THEN** (Entonces el cuerpo no contiene el costo calculado (`152600`), el máximo (`15000`) ni nombres de campos, y `errors[0].extensions` tiene una sola clave, `code`)

### Requirement: Una operación de costo de hasta 15 000 se acepta

El sistema MUST ejecutar con normalidad una operación de costo 15 000 o menor. El tope MUST NOT afectar a las pantallas del front.

#### Scenario: CA-11 · La consulta de la barra no se rechaza

- **WHEN** (Dada una sesión de la barista, Cuando ejecuta `query ColaBarra { pendientes: pedidos(estado: PENDIENTE) { id estado creadoEn mesa { numero } items { cantidad producto { nombre } } } enPreparacion: pedidos(estado: EN_PREPARACION) { id estado creadoEn mesa { numero } items { cantidad producto { nombre } } } }`, de costo 8 600)
- **THEN** (Entonces ningún error de la respuesta tiene `extensions.code` igual a `TOO_MANY_REQUESTS`)

#### Scenario: CA-12 · Paginar hace entrar una operación que sin limite se rechaza

- **WHEN** (Dada una sesión de la barista, Cuando ejecuta la operación del CA-3 con `limite: $l` en cada alias de `pedidos` y las variables `{ "l": 5 }`, de costo 1 720)
- **THEN** (Entonces ningún error de la respuesta tiene `extensions.code` igual a `TOO_MANY_REQUESTS`)

#### Scenario: CA-13 · Un limite fuera de rango sigue llegando al resolver

- **WHEN** (Dada una sesión de la barista, Cuando ejecuta `query P { pedidos(limite: 51) { id } }`)
- **THEN** (Entonces ningún error de la respuesta tiene `extensions.code` igual a `TOO_MANY_REQUESTS`: el rechazo del `limite` es el `BAD_USER_INPUT` de `f1-cola-barra`)
