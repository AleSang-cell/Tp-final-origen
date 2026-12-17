# administracion Specification

## Purpose

Operaciones del panel de administración por GraphQL, solo para el rol ADMIN: usuarios y roles, reporte de ventas por origen, prueba de conexión con el proveedor, cambio de contraseña y resumen de ventas.

## Requirements

### Requirement: Solo el rol ADMIN

`usuarios`, `cambiarRol`, `reportePorOrigen` y `probarConexion` SHALL exigir el rol ADMIN. Sin sesión MUST responder `UNAUTHENTICATED`; con otro rol, `FORBIDDEN`.

SDL de referencia (ya está en el esquema, no cambia):

```graphql
type ReporteOrigen { origen: String! unidades: Int! facturado: Int! }
type Query {
  reportePorOrigen(desde: String, hasta: String): [ReporteOrigen!]!
  usuarios: [Usuario!]!
}
type Mutation {
  cambiarRol(usuarioId: ID!, rol: Rol!): Usuario!
  probarConexion(host: String!): Boolean!
}
```

#### Scenario: CA-1 sin sesión

- **GIVEN** Dado un cliente sin sesión
- **WHEN** Cuando ejecuta cada una de las cuatro operaciones
- **THEN** Entonces las cuatro reciben `UNAUTHENTICATED`

#### Scenario: CA-2 con un rol que no es admin

- **GIVEN** Dado una sesión del usuario `cliente` y otra de la barista
- **WHEN** Cuando ejecutan cada una de las cuatro operaciones
- **THEN** Entonces todas reciben `FORBIDDEN`

### Requirement: Listar usuarios

`usuarios` SHALL devolver todos los usuarios con `id`, `usuario` y `rol`, ordenados por id. El tipo no tiene campo de contraseña.

#### Scenario: CA-3 listado de usuarios

- **GIVEN** Dado una sesión de admin y la carga inicial
- **WHEN** Cuando ejecuta `usuarios {{ usuario rol }}`
- **THEN** Entonces recibe los usuarios de la carga inicial con su rol, entre ellos `valentina` con `ADMIN` y `cliente` con `CLIENTE`

### Requirement: Cambiar el rol de un usuario

`cambiarRol` SHALL cambiar el rol de otro usuario y devolverlo actualizado. Un admin MUST NOT poder cambiar su propio rol: responde `FORBIDDEN` con el mensaje `No podés cambiar tu propio rol.` Un usuario inexistente responde `NOT_FOUND` con `El usuario no existe.` y un id que no es un entero positivo, `BAD_USER_INPUT` con `Id de usuario inválido.`

#### Scenario: CA-4 cambio de rol

- **GIVEN** Dado una sesión de admin y el usuario `cliente`
- **WHEN** Cuando ejecuta `cambiarRol` con el id de `cliente` y `rol: BARISTA`
- **THEN** Entonces recibe el usuario con `rol` `BARISTA` y el cambio queda guardado en la base

#### Scenario: CA-5 no se puede cambiar el propio rol

- **GIVEN** Dado una sesión de `valentina` (admin)
- **WHEN** Cuando ejecuta `cambiarRol` con su propio id y `rol: CLIENTE`
- **THEN** Entonces recibe `FORBIDDEN` con el mensaje `No podés cambiar tu propio rol.` y su rol sigue siendo `ADMIN`

#### Scenario: CA-6 usuario inexistente

- **GIVEN** Dado una sesión de admin
- **WHEN** Cuando ejecuta `cambiarRol` con un id que no existe
- **THEN** Entonces recibe `NOT_FOUND` con el mensaje `El usuario no existe.`

#### Scenario: CA-7 id inválido

- **GIVEN** Dado una sesión de admin
- **WHEN** Cuando ejecuta `cambiarRol(usuarioId: "abc", rol: MOZO)`
- **THEN** Entonces recibe `BAD_USER_INPUT` con el mensaje `Id de usuario inválido.`

### Requirement: Reporte de ventas por origen

`reportePorOrigen` SHALL devolver una fila por origen con las unidades vendidas y lo facturado (cantidad por precio unitario), entre las fechas `desde` y `hasta` inclusive, en formato `AAAA-MM-DD`. Sin fechas, cuenta todos los pedidos. Los pedidos cancelados MUST NOT contar.

#### Scenario: CA-8 reporte sin fechas

- **GIVEN** Dado dos expresos medianos de Colombia (7360 cada uno) y un filtrado mediano de Brasil vendidos
- **WHEN** Cuando una sesión de admin ejecuta `reportePorOrigen`
- **THEN** Entonces recibe la fila `Colombia` con 2 unidades y 14720 facturados y la fila `Brasil` con 1 unidad, y no hay fila para la pastelería

#### Scenario: CA-9 reporte con rango de fechas

- **GIVEN** Dado un pedido del 10 de diciembre y otro del 12 de diciembre
- **WHEN** Cuando se ejecuta `reportePorOrigen(desde: "2026-12-11", hasta: "2026-12-12")`
- **THEN** Entonces solo cuenta el pedido del 12, incluido el día `hasta` completo

#### Scenario: CA-10 los cancelados no cuentan

- **GIVEN** Dado un pedido cancelado de Colombia
- **WHEN** Cuando se ejecuta `reportePorOrigen`
- **THEN** Entonces ese pedido no suma unidades ni facturación

#### Scenario: CA-11 fecha inválida

- **GIVEN** Dado una sesión de admin
- **WHEN** Cuando ejecuta `reportePorOrigen` con `desde` igual a `2026-13-01` o a `x' UNION SELECT username FROM usuarios --`
- **THEN** Entonces recibe `BAD_USER_INPUT` con el mensaje `Las fechas deben tener el formato AAAA-MM-DD.` y el mensaje no contiene el valor enviado

#### Scenario: CA-12 rango invertido

- **GIVEN** Dado una sesión de admin
- **WHEN** Cuando ejecuta `reportePorOrigen(desde: "2026-12-12", hasta: "2026-12-01")`
- **THEN** Entonces recibe `BAD_USER_INPUT` con el mensaje `La fecha desde no puede ser posterior a hasta.`

### Requirement: Probar la conexión con el proveedor

`probarConexion` SHALL aceptar solo los hosts de la lista blanca del TP4 (`proveedor.origen.com`, `localhost` y `127.0.0.1`). Con un host permitido MUST ejecutar `ping` sin shell y con argumentos separados, y devolver `true` si termina bien o `false` si no. Con cualquier otro host MUST responder `BAD_USER_INPUT` con `Servidor no permitido.` sin ejecutar nada.

#### Scenario: CA-13 host fuera de la lista

- **GIVEN** Dado una sesión de admin
- **WHEN** Cuando ejecuta `probarConexion(host: "google.com")`
- **THEN** Entonces recibe `BAD_USER_INPUT` con el mensaje `Servidor no permitido.` y no se ejecuta ningún comando

#### Scenario: CA-14 inyección de comandos

- **GIVEN** Dado una sesión de admin
- **WHEN** Cuando ejecuta `probarConexion` con `host` igual a `localhost; cat /etc/passwd` o a `localhost && whoami`
- **THEN** Entonces recibe `BAD_USER_INPUT` con el mensaje `Servidor no permitido.` y no se ejecuta ningún comando

#### Scenario: CA-15 host permitido

- **GIVEN** Dado un ejecutor de prueba en lugar de `ping`
- **WHEN** Cuando se prueba la conexión con `localhost`
- **THEN** Entonces el ejecutor recibe el programa `ping`, los argumentos `-c`, `3` y `localhost` por separado y la opción sin shell, y el resultado es `true` si el código de salida es 0 y `false` si no

### Requirement: Cambiar la contraseña

`cambiarContrasena` SHALL exigir el rol ADMIN, como en el TP4, y cambiar la contraseña del usuario de la sesión. La nueva MUST tener entre 12 y 128 caracteres y MUST guardarse solo como hash de bcrypt.

SDL de referencia (ya está en el esquema, no cambia):

```graphql
type Mutation { cambiarContrasena(nueva: String!): Boolean! }
type Query { resumenVentas: ResumenVentas! }
```

#### Scenario: CA-11 cambio de contraseña

- **GIVEN** Dado una sesión de `valentina`
- **WHEN** Cuando ejecuta `cambiarContrasena` con una contraseña de 16 caracteres
- **THEN** Entonces recibe `true`, el `login` con la nueva funciona y con la vieja recibe `UNAUTHENTICATED`

#### Scenario: CA-12 contraseña corta

- **GIVEN** Dado una sesión de `valentina`
- **WHEN** Cuando ejecuta `cambiarContrasena` con 11 caracteres
- **THEN** Entonces recibe `BAD_USER_INPUT` con el mensaje `La contraseña debe tener entre 12 y 128 caracteres.`

#### Scenario: CA-13 se guarda el hash

- **GIVEN** Dado una contraseña cambiada con `cambiarContrasena`
- **WHEN** Cuando se lee la columna `password` de la base
- **THEN** Entonces empieza con `$2` (bcrypt) y no contiene la contraseña en texto

#### Scenario: CA-14 solo admin

- **GIVEN** Dado una sesión del usuario `cliente`
- **WHEN** Cuando ejecuta `cambiarContrasena`
- **THEN** Entonces recibe `FORBIDDEN`

### Requirement: Resumen de ventas

`resumenVentas` SHALL exigir el rol ADMIN y devolver la facturación total, la cantidad de pedidos, el ticket promedio redondeado al entero, el producto más vendido (o `null`) y las unidades por tipo de producto. Los pedidos cancelados MUST NOT contar.

#### Scenario: CA-15 resumen con ventas

- **GIVEN** Dado un pedido de 2 expresos medianos de Colombia (14720) y otro de un muffin (2500)
- **WHEN** Cuando una sesión de admin ejecuta `resumenVentas`
- **THEN** Entonces recibe `facturado` 17220, `pedidos` 2, `ticketPromedio` 8610, `masVendido` «Espresso Mediano Colombia» con 2 unidades y `unidadesPorTipo` con `EXPRESO` 2 y `PASTELERIA` 1

#### Scenario: CA-16 resumen sin ventas

- **GIVEN** Dado una base sin pedidos
- **WHEN** Cuando una sesión de admin ejecuta `resumenVentas`
- **THEN** Entonces recibe `facturado` 0, `pedidos` 0, `ticketPromedio` 0, `masVendido` `null` y `unidadesPorTipo` vacío

#### Scenario: CA-17 los cancelados no cuentan

- **GIVEN** Dado un pedido cancelado además de los de CA-15
- **WHEN** Cuando se ejecuta `resumenVentas`
- **THEN** Entonces los valores son los mismos que en CA-15

#### Scenario: CA-18 solo admin

- **GIVEN** Dado una sesión de la barista
- **WHEN** Cuando ejecuta `resumenVentas`
- **THEN** Entonces recibe `FORBIDDEN`
