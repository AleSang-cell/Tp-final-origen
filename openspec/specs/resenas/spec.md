# resenas Specification

## Purpose

Reseñas por GraphQL: listado público de las más nuevas, con tope, y alta de reseñas con sesión, guardando el texto como dato y sin reflejarlo en los errores.

## Requirements

### Requirement: Listar reseñas

`resenas` SHALL responder sin sesión, de la más nueva a la más vieja, con `autor`, `texto`, `puntaje` y `creadaEn` en ISO 8601.

SDL de referencia (ya está en el esquema, no cambia):

```graphql
type Resena { id: ID! autor: String! texto: String! puntaje: Int! creadaEn: String! }
type Query { resenas: [Resena!]! }
type Mutation { crearResena(texto: String!, puntaje: Int!): Resena! }
```

#### Scenario: CA-1 listado público ordenado

- **GIVEN** Dado dos reseñas creadas una después de la otra
- **WHEN** Cuando un cliente sin sesión ejecuta `resenas`
- **THEN** Entonces recibe primero la más nueva, y cada una trae `autor`, `texto`, `puntaje` y `creadaEn` en formato ISO 8601

### Requirement: Tope de reseñas en el listado

`resenas` MUST devolver como máximo las 50 reseñas más recientes, sin agregar argumentos al esquema (parte de la falla 28, igual que `Mesa.pedidos`).

#### Scenario: CA-10 tope de 50 reseñas

- **GIVEN** Dado 55 reseñas guardadas
- **WHEN** Cuando un cliente sin sesión ejecuta `resenas`
- **THEN** Entonces recibe 50 reseñas, empezando por la más nueva

### Requirement: Crear una reseña

`crearResena` SHALL exigir sesión. El autor MUST salir del nombre del usuario de la sesión. El texto se recorta y MUST tener entre 1 y 500 caracteres; el puntaje MUST ser un entero entre 1 y 5. Si no cumple, MUST responder `BAD_USER_INPUT` sin crear nada.

#### Scenario: CA-2 un cliente crea una reseña

- **GIVEN** Dado una sesión del usuario `cliente` (nombre «Cliente»)
- **WHEN** Cuando ejecuta `crearResena(texto: "Muy rico", puntaje: 5)`
- **THEN** Entonces recibe una `Resena` con `autor` «Cliente», `texto` «Muy rico» y `puntaje` 5, y la reseña aparece primera en `resenas`

#### Scenario: CA-3 sin sesión

- **GIVEN** Dado un cliente sin sesión
- **WHEN** Cuando ejecuta `crearResena`
- **THEN** Entonces recibe `UNAUTHENTICATED` y no se crea ninguna reseña

#### Scenario: CA-4 texto vacío

- **GIVEN** Dado una sesión del usuario `cliente`
- **WHEN** Cuando ejecuta `crearResena` con un texto vacío o solo con espacios
- **THEN** Entonces recibe `BAD_USER_INPUT` con el mensaje `La reseña debe tener entre 1 y 500 caracteres.`

#### Scenario: CA-5 límite de 500 caracteres

- **GIVEN** Dado una sesión del usuario `cliente`
- **WHEN** Cuando ejecuta `crearResena` con 500 caracteres y después con 501
- **THEN** Entonces la de 500 se crea y la de 501 recibe `BAD_USER_INPUT` con el mensaje `La reseña debe tener entre 1 y 500 caracteres.`

#### Scenario: CA-6 puntaje fuera de rango

- **GIVEN** Dado una sesión del usuario `cliente`
- **WHEN** Cuando ejecuta `crearResena` con `puntaje` 0 y después con 6
- **THEN** Entonces las dos reciben `BAD_USER_INPUT` con el mensaje `El puntaje debe ser un entero entre 1 y 5.`

#### Scenario: CA-7 el autor no se puede elegir

- **GIVEN** Dado una sesión del usuario `cliente`
- **WHEN** Cuando ejecuta `crearResena` con un argumento `autor`
- **THEN** Entonces recibe un error con `extensions.code` `GRAPHQL_VALIDATION_FAILED`

### Requirement: Seguridad de las reseñas

La API MUST guardar y devolver el texto tal como llegó (recortado), como dato JSON. Pintarlo como texto es responsabilidad del front. Los mensajes de error MUST NOT incluir el texto enviado.

#### Scenario: CA-8 el HTML se guarda como dato

- **GIVEN** Dado una sesión del usuario `cliente`
- **WHEN** Cuando crea una reseña con el texto `<img src=x onerror=alert(1)>`
- **THEN** Entonces `resenas` devuelve ese mismo texto en el campo `texto`, sin ejecutar ni transformar nada

#### Scenario: CA-9 el error no refleja el texto

- **GIVEN** Dado una sesión del usuario `cliente`
- **WHEN** Cuando ejecuta `crearResena` con 501 caracteres que empiezan con `<script>`
- **THEN** Entonces el mensaje de error no contiene `<script>`
