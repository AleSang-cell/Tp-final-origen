# alias-graphql Specification

## Purpose

Limitar la cantidad de alias que puede traer una operación de la API GraphQL de Cafetería Origen (falla 26), para que nadie ejecute el mismo campo decenas de veces en una sola petición, por ejemplo cien `login` para probar contraseñas. No agrega ni cambia SDL.

## Requirements

### Requirement: Una operación con más de 10 alias se rechaza

El sistema MUST contar los alias de la operación que se va a ejecutar. Si son más de 10, MUST rechazarla antes de ejecutar cualquier campo, con HTTP 400 y un único error de `message` «La operación tiene demasiados alias.» y `extensions.code` igual a `TOO_MANY_REQUESTS`. La respuesta MUST NOT traer `data`.

#### Scenario: CA-1 · Cien login con alias se rechazan sin ejecutarse

- **WHEN** (Dado un cliente sin sesión, Cuando envía `POST /graphql` con una sola operación `mutation Entrar { l1: login(usuario: "valentina", contrasena: "x") { id } … l100: login(usuario: "valentina", contrasena: "x") { id } }`)
- **THEN** (Entonces recibe HTTP 400, un único error con `message` «La operación tiene demasiados alias.» y `extensions.code` igual a `TOO_MANY_REQUESTS`, sin `data`, y el servicio de autenticación no se llama ninguna vez)

#### Scenario: CA-2 · Once alias se rechazan

- **WHEN** (Dado un cliente sin sesión, Cuando ejecuta `query Muchos { a1: __typename … a11: __typename }`, con 11 alias)
- **THEN** (Entonces recibe `extensions.code` igual a `TOO_MANY_REQUESTS` y `message` igual a «La operación tiene demasiados alias.»)

#### Scenario: CA-3 · Los alias escondidos en un fragmento también cuentan

- **WHEN** (Dado un cliente sin sesión, Cuando ejecuta `mutation Entrar { ...Intentos ...Intentos2 }` con `fragment Intentos on Mutation` de 6 `login` con alias y `fragment Intentos2 on Mutation` de otros 6)
- **THEN** (Entonces recibe `TOO_MANY_REQUESTS`, porque la operación suma 12 alias)

#### Scenario: CA-4 · Los alias de un fragmento inline cuentan

- **WHEN** (Dado un cliente sin sesión, Cuando ejecuta `query Muchos { ... on Query { a1: __typename … a11: __typename } }`)
- **THEN** (Entonces recibe `TOO_MANY_REQUESTS`)

#### Scenario: CA-5 · Los alias anidados en un subcampo también cuentan

- **WHEN** (Dado un cliente sin sesión, Cuando ejecuta `query Muchos { producto(id: "1") { a1: nombre … a11: nombre } }`, con los 11 alias dentro de `producto`)
- **THEN** (Entonces recibe `TOO_MANY_REQUESTS`)

### Requirement: Una operación con hasta 10 alias se acepta

El sistema MUST ejecutar con normalidad una operación con 10 alias o menos. El tope MUST NOT afectar a las operaciones del front.

#### Scenario: CA-6 · Diez alias se aceptan

- **WHEN** (Dado un cliente sin sesión, Cuando ejecuta `query Diez { a1: __typename … a10: __typename }`)
- **THEN** (Entonces recibe `data` con los 10 alias iguales a `"Query"` y la respuesta no trae `errors`)

#### Scenario: CA-7 · La consulta de la barra no se rechaza

- **WHEN** (Dada una sesión de la barista, Cuando ejecuta `query ColaBarra { pendientes: pedidos(estado: PENDIENTE) { id } enPreparacion: pedidos(estado: EN_PREPARACION) { id } }`)
- **THEN** (Entonces ningún error de la respuesta tiene `extensions.code` igual a `TOO_MANY_REQUESTS`)

#### Scenario: CA-8 · Solo cuenta la operación que se ejecuta

- **WHEN** (Dado un cliente sin sesión, Cuando envía un documento con `query Una { a1: __typename … a8: __typename }` y `query Otra { b1: __typename … b8: __typename }` y `operationName` igual a `Una`)
- **THEN** (Entonces recibe `data` de `Una` sin `errors`, porque se cuentan 8 alias y no 16)

### Requirement: El rechazo no expone detalle interno

El mensaje del rechazo MUST ser fijo: no repite los alias ni los campos de la operación. El error MUST llevar en `extensions` solo la clave `code`.

#### Scenario: CA-9 · El mensaje no refleja la entrada

- **WHEN** (Dado un cliente sin sesión, Cuando ejecuta una operación con 11 alias llamados `xss1` a `xss11` sobre `__typename`)
- **THEN** (Entonces el cuerpo de la respuesta no contiene `xss` ni `__typename`, y `errors[0].extensions` tiene una sola clave, `code`)

### Requirement: Conteo de alias

`contarAlias` MUST devolver cuántos campos con alias tiene una operación, sumando los de sus subcampos, los de sus fragmentos inline y los de cada uso de un fragmento con nombre. Un campo sin alias MUST NOT contar.

#### Scenario: CA-10 · Una operación sin alias cuenta cero

- **WHEN** (Dada la operación `query Menu { productos { id nombre precio } }`, Cuando se cuentan sus alias)
- **THEN** (Entonces el resultado es 0)

#### Scenario: CA-11 · Cuenta alias en todos los niveles

- **WHEN** (Dada la operación `query A { p: producto(id: "1") { n: nombre precio } q: producto(id: "2") { id } }`, Cuando se cuentan sus alias)
- **THEN** (Entonces el resultado es 3)

#### Scenario: CA-12 · Un fragmento usado dos veces cuenta dos veces

- **WHEN** (Dada la operación `query A { p: producto(id: "1") { ...Datos } q: producto(id: "2") { ...Datos } }` con `fragment Datos on Producto { n: nombre v: precio }`, Cuando se cuentan sus alias)
- **THEN** (Entonces el resultado es 6: 2 de la operación y 2 por cada uso del fragmento)
