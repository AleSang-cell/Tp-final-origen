## ADDED Requirements

### Requirement: Precio calculado por el dominio

`Producto.precio` SHALL valer `calcularPrecio()` de la fila del producto, como entero en pesos. El precio MUST calcularse en cada consulta a partir de las columnas de la base y MUST ser el mismo en `productos` y en `producto(id)`.

#### Scenario: CA-1 precio de un expreso

- **GIVEN** Dado «Espresso Mediano Colombia» (27 g, 180 por gramo, base 2500)
- **WHEN** Cuando se consulta su `precio`
- **THEN** Entonces vale 7360

#### Scenario: CA-2 precio de un filtrado

- **GIVEN** Dado «Filtrado Taza grande Etiopía» (25 g, 240 por gramo, base 3200)
- **WHEN** Cuando se consulta su `precio`
- **THEN** Entonces vale 9200

#### Scenario: CA-3 precio de la pastelería

- **GIVEN** Dado «Muffin de chocolate» y «Porción de torta selva negra»
- **WHEN** Cuando se consulta su `precio`
- **THEN** Entonces valen 2500 y 4200

#### Scenario: CA-4 el precio es el mismo en las dos queries

- **GIVEN** Dado «Espresso Mediano Colombia»
- **WHEN** Cuando se consulta su `precio` con `productos` y con `producto(id)`
- **THEN** Entonces las dos respuestas traen el mismo valor

#### Scenario: CA-5 el precio es un entero aunque la base guarde NUMERIC

- **GIVEN** Dado la base devuelve `precio_base` como texto `"2500.00"`
- **WHEN** Cuando se consulta el `precio` del muffin
- **THEN** Entonces la respuesta trae el número entero 2500

#### Scenario: CA-6 el precio sigue a la base

- **GIVEN** Dado el `precio_base` del muffin cambiado a 3000 en la base
- **WHEN** Cuando se consulta su `precio`
- **THEN** Entonces vale 3000

