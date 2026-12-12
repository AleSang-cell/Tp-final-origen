# Spec Delta

## Purpose

Permitir que cualquier persona que conozca el id de un pedido vea su estado, sus ítems y su total, sin sesión.

## ADDED Requirements

### SDL

El esquema ya declara estas piezas (pieza 0.B). Esta funcionalidad **no agrega ni cambia SDL**; se transcribe como referencia:

```graphql
type Query {
  pedido(id: ID!): Pedido
}
```

### Requirement: Consultar un pedido por id sin sesión

El sistema MUST devolver el estado, los ítems (con producto, cantidad y subtotal) y el total de un pedido existente a cualquier cliente, con o sin sesión. Los estados MUST salir con los nombres del esquema (`PENDIENTE`, no `abierto`).

#### Scenario: CA-1 · Un anónimo ve su pedido recién creado

- **WHEN** (Dado un pedido creado con dos expresos medianos de Colombia y un muffin, Cuando un cliente sin sesión ejecuta `pedido(id)` con ese id)
- **THEN** (Entonces recibe `estado` `PENDIENTE`, `total` igual a 17220 y dos ítems con sus cantidades)

#### Scenario: CA-2 · Los ítems traen producto, cantidad y subtotal

- **WHEN** (Dado ese pedido, Cuando se piden `items { producto { nombre precio } cantidad subtotal }`)
- **THEN** (Entonces el ítem de los expresos tiene `cantidad` 2, `producto.precio` 7360 y `subtotal` 14720)

#### Scenario: CA-3 · El estado se muestra con el nombre del esquema

- **WHEN** (Dado un pedido cuyo estado interno en la base es `preparando`, Cuando se consulta `estado`)
- **THEN** (Entonces el valor es `EN_PREPARACION`)

#### Scenario: CA-4 · Un usuario con rol también puede consultarlo

- **WHEN** (Dados un cliente, un mozo, un barista y un admin con sesión, Cuando cada uno ejecuta `pedido(id)` de un pedido existente)
- **THEN** (Entonces los cuatro reciben el mismo pedido)

### Requirement: Pedido inexistente

El sistema MUST devolver `null` cuando el id no corresponde a ningún pedido, sin error y sin revelar detalles internos.

#### Scenario: CA-5 · Id inexistente devuelve null

- **WHEN** (Dado un id que no existe, Cuando un cliente ejecuta `pedido(id)`)
- **THEN** (Entonces `data.pedido` es `null` y la respuesta no trae `errors`)

#### Scenario: CA-6 · Un id con formato inválido devuelve null y no un error interno

- **WHEN** (Dado `id: "abc"`, Cuando un cliente ejecuta `pedido(id)`)
- **THEN** (Entonces `data.pedido` es `null` y el código de error, si lo hubiera, no es `INTERNAL_SERVER_ERROR`)

### Requirement: Seguridad de la consulta (fallas 1 a 4 del TP4)

El `id` MUST llegar a SQL solo como parámetro.

#### Scenario: CA-7 · Una cadena maliciosa como id no ejecuta SQL

- **WHEN** (Dado `id: "1 OR 1=1"`, Cuando un cliente ejecuta `pedido(id)`)
- **THEN** (Entonces `data.pedido` es `null`, no se devuelve ningún otro pedido y la tabla `pedidos` conserva sus filas)
