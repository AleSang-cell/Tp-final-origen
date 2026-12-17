## ADDED Requirements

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

