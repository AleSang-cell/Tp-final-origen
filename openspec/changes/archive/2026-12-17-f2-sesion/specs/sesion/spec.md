# Spec Delta

## Purpose

Sesión por GraphQL con la cookie `sid` del TP4: iniciar sesión, límite de intentos por cuenta y por IP, usuario de la sesión y cierre de sesión.

## ADDED Requirements

### Requirement: Iniciar sesión

`login` SHALL validar las credenciales con bcrypt (`usuarios.autenticar`) y, si son correctas, crear la sesión del TP4 y devolver el `Usuario`. Con credenciales incorrectas MUST responder `UNAUTHENTICATED` con el mensaje `Usuario o contraseña incorrectos.`, igual para un usuario inexistente que para una contraseña equivocada.

SDL de referencia (ya está en el esquema, no cambia):

```graphql
type Usuario { id: ID! usuario: String! rol: Rol! }
type Query { yo: Usuario }
type Mutation {
  login(usuario: String!, contrasena: String!): Usuario!
  logout: Boolean!
}
```

#### Scenario: CA-1 login correcto con cookie de sesión

- **GIVEN** Dado el usuario `valentina` de la carga inicial
- **WHEN** Cuando hace `login` por `POST /graphql` con su contraseña
- **THEN** Entonces recibe `usuario` `valentina` y `rol` `ADMIN`, y la respuesta trae la cookie `sid` con `HttpOnly` y `SameSite=Lax`

#### Scenario: CA-2 contraseña incorrecta

- **GIVEN** Dado el usuario `valentina`
- **WHEN** Cuando hace `login` con una contraseña equivocada
- **THEN** Entonces recibe `UNAUTHENTICATED` con el mensaje `Usuario o contraseña incorrectos.` y no se crea ninguna sesión

#### Scenario: CA-3 usuario inexistente con el mismo mensaje

- **GIVEN** Dado un usuario que no existe
- **WHEN** Cuando hace `login`
- **THEN** Entonces recibe `UNAUTHENTICATED` con el mismo mensaje que en CA-2

#### Scenario: CA-4 faltan datos

- **GIVEN** Dado un cliente sin sesión
- **WHEN** Cuando hace `login` con `usuario` vacío o `contrasena` vacía
- **THEN** Entonces recibe `BAD_USER_INPUT` con el mensaje `Falta usuario o contraseña.`

#### Scenario: CA-5 el mensaje no refleja la entrada

- **GIVEN** Dado un cliente sin sesión
- **WHEN** Cuando hace `login` con `usuario` igual a `<script>alert(1)</script>`
- **THEN** Entonces el mensaje de error no contiene `<script>` ni ningún fragmento del usuario enviado


### Requirement: Límite de intentos por intento de login

El sistema MUST contar cada ejecución de `login` como un intento, también cuando llega con alias. Después de 5 intentos fallidos de una cuenta desde la misma IP, o de 30 intentos fallidos desde la misma IP, MUST responder `TOO_MANY_REQUESTS` con el mensaje `Demasiados intentos. Probá de nuevo más tarde.` durante 15 minutos. Un login correcto MUST NOT consumir cupo.

#### Scenario: CA-6 bloqueo por cuenta

- **GIVEN** Dado 5 logins fallidos de `valentina` desde la misma IP
- **WHEN** Cuando se hace un sexto `login`, incluso con la contraseña correcta
- **THEN** Entonces recibe `TOO_MANY_REQUESTS` con el mensaje `Demasiados intentos. Probá de nuevo más tarde.`

#### Scenario: CA-7 con alias, cada login ejecutado cuenta

- **GIVEN** Dado 5 operaciones, cada una con 2 `login` con alias contra `valentina` y contraseñas equivocadas
- **WHEN** Cuando se ejecutan una después de la otra y después se hace un `login` más
- **THEN** Entonces cada operación devuelve un solo error `UNAUTHENTICATED` (GraphQL corta la mutación en el primer error de un campo no nulo, así que el segundo alias no se ejecuta), y el `login` siguiente recibe `TOO_MANY_REQUESTS` porque se contaron 5 intentos fallidos

#### Scenario: CA-8 el login correcto no consume cupo

- **GIVEN** Dado el usuario `valentina`
- **WHEN** Cuando hace 10 logins correctos seguidos
- **THEN** Entonces ninguno recibe `TOO_MANY_REQUESTS`

#### Scenario: CA-9 bloqueo por IP

- **GIVEN** Dado 30 logins fallidos desde una misma IP con usuarios distintos
- **WHEN** Cuando se hace un login más desde esa IP
- **THEN** Entonces recibe `TOO_MANY_REQUESTS`

#### Scenario: CA-10 el bloqueo vence

- **GIVEN** Dado una cuenta bloqueada
- **WHEN** Cuando pasan 15 minutos
- **THEN** Entonces la cuenta puede volver a iniciar sesión


### Requirement: Usuario de la sesión

`yo` SHALL devolver el usuario de la sesión o `null` si no hay sesión, sin errores. El tipo `Usuario` MUST NOT exponer la contraseña ni su hash.

#### Scenario: CA-11 yo sin sesión

- **GIVEN** Dado un cliente sin sesión
- **WHEN** Cuando ejecuta `yo`
- **THEN** Entonces recibe `null` y la respuesta no trae `errors`

#### Scenario: CA-12 yo con sesión

- **GIVEN** Dado una sesión de la barista
- **WHEN** Cuando ejecuta `yo {{ usuario rol }}`
- **THEN** Entonces recibe `barista` y `BARISTA`

#### Scenario: CA-13 la contraseña no existe en el tipo

- **GIVEN** Dado una sesión de admin
- **WHEN** Cuando ejecuta `yo {{ password }}`
- **THEN** Entonces recibe un error con `extensions.code` `GRAPHQL_VALIDATION_FAILED`


### Requirement: Cerrar sesión

`logout` SHALL invalidar la sesión en el servidor, borrar la cookie y devolver `true`. Sin sesión MUST devolver `true` igual.

#### Scenario: CA-14 logout cierra la sesión

- **GIVEN** Dado una sesión iniciada con `login` por HTTP
- **WHEN** Cuando se ejecuta `logout` y después `yo` con el mismo agente
- **THEN** Entonces `logout` devuelve `true` y `yo` devuelve `null`

#### Scenario: CA-15 la cookie vieja no recupera la sesión

- **GIVEN** Dado la cookie `sid` guardada antes del `logout`
- **WHEN** Cuando se ejecuta `yo` enviando esa cookie
- **THEN** Entonces recibe `null`

#### Scenario: CA-16 logout sin sesión

- **GIVEN** Dado un cliente sin sesión
- **WHEN** Cuando ejecuta `logout`
- **THEN** Entonces recibe `true`

